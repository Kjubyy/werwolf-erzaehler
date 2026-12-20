// Effekt-Sounds, Atmo-Schleifen, Spannungs-Betten und zufällige Atmo-Ereignisse über Web Audio.
// play() liefert false, wenn die Datei fehlt oder nicht dekodiert werden kann. Der Ablauf läuft dann ohne Ton weiter.
//
// Signalweg:  Effekt ──────────────────────────────┐
//             Atmo + Bett + Ereignisse → amb → duck ┴→ master → Ausgang
// „duck“ senkt die Atmo ab, solange ein Effekt läuft, damit der Rollen-Sound im Vordergrund steht.
const FADE = 2; // Sekunden Überblendung zwischen Schleifen
const ATMO_LEVEL = 0.5; // Pegel der Atmo-Schleife innerhalb der Atmo-Ebene
const BED_LEVEL = 0.7; // Pegel des Spannungs-Betts innerhalb der Atmo-Ebene
const DUCK = 0.35; // Atmo-Pegel während ein Effekt läuft
const EVENT_GAP = [9, 26]; // Sekunden zwischen zwei Atmo-Ereignissen (zufällig)

// Eine Schleife (Atmo oder Bett), die bei Wechseln weich überblendet.
class LoopSlot {
  constructor(board, level) {
    this.board = board;
    this.level = level;
    this.name = null;
    this.req = 0;
    this.node = null;
  }

  async set(name) {
    const b = this.board;
    if (!b.ctx || name === this.name) return;
    this.name = name;
    const req = ++this.req;
    this.fadeOut();
    if (!name) return;
    const buf = await b.load(name);
    if (!buf || req !== this.req) return;
    this.fadeOut();
    const src = b.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = b.ctx.createGain();
    const t = b.ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(this.level, t + FADE);
    src.connect(gain).connect(b.amb);
    src.start(0, Math.random() * buf.duration); // zufälliger Einstieg: klingt nicht jedes Mal gleich
    this.node = { src, gain };
  }

  fadeOut() {
    if (!this.node) return;
    const { src, gain } = this.node;
    const t = this.board.ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + FADE);
    src.stop(t + FADE);
    this.node = null;
  }

  stop() {
    this.name = null;
    this.req++;
    this.fadeOut();
  }
}

export class SoundBoard {
  constructor(base = 'sounds/') {
    this.base = base;
    this.ctx = null;
    this.master = null;
    this.amb = null;
    this.duck = null;
    this.volume = 0.8;
    this.atmoVolume = 0.7;
    this.buffers = new Map();
    this.fx = null;
    this.fxGen = 0;
    this.lastVariant = new Map();
    this.atmoSlot = new LoopSlot(this, ATMO_LEVEL);
    this.bedSlot = new LoopSlot(this, BED_LEVEL);
    this.events = [];
    this.eventTimer = null;
    this.onPlaying = null; // Rückmeldung: Effekt läuft (true) / ist zu Ende (false)
    this.lastFail = null; // 'blocked' (Browser sperrt Ton) oder 'missing' (Datei fehlt)
  }

  get atmoName() {
    return this.atmoSlot.name;
  }

  // Muss aus einer Nutzergeste (Tippen) heraus aufgerufen werden, sonst blockiert der Browser den Ton.
  async unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      this.duck = this.ctx.createGain();
      this.duck.connect(this.master);
      this.amb = this.ctx.createGain();
      this.amb.gain.value = this.atmoVolume;
      this.amb.connect(this.duck);
    }
    await this.ctx.resume();
  }

  // iOS/Safari setzen den Kontext bei Unterbrechungen auf 'suspended'/'interrupted'; hier wieder anstoßen.
  resume() {
    if (this.ctx && this.ctx.state !== 'running') return this.ctx.resume().catch(() => {});
    return Promise.resolve();
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  setAtmoVolume(v) {
    this.atmoVolume = v;
    if (this.amb) this.amb.gain.value = v;
  }

  load(name) {
    if (!this.buffers.has(name)) {
      const p = fetch(`${this.base}${name}.mp3`)
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.arrayBuffer();
        })
        .then((b) => this.ctx.decodeAudioData(b))
        .catch(() => null);
      this.buffers.set(name, p);
    }
    return this.buffers.get(name);
  }

  // Aus mehreren Varianten zufällig eine wählen, aber nicht zweimal hintereinander dieselbe.
  pick(name) {
    if (!Array.isArray(name)) return name;
    if (name.length < 2) return name[0];
    const key = name.join('|');
    const options = name.filter((n) => n !== this.lastVariant.get(key));
    const chosen = options[Math.floor(Math.random() * options.length)];
    this.lastVariant.set(key, chosen);
    return chosen;
  }

  setDuck(on) {
    if (!this.duck) return;
    const t = this.ctx.currentTime;
    const g = this.duck.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(on ? DUCK : 1, t + (on ? 0.4 : 1.8));
  }

  async play(sound) {
    if (!this.ctx || !sound) return false;
    this.stopFx();
    const gen = this.fxGen;
    const name = this.pick(sound);
    await this.resume();
    if (this.ctx.state !== 'running') { this.lastFail = 'blocked'; return false; } // Browser sperrt den Ton weiterhin
    if (gen !== this.fxGen) return false;
    const buf = await this.load(name);
    if (!buf && gen === this.fxGen) this.lastFail = 'missing';
    if (!buf || gen !== this.fxGen) return false; // fehlt oder inzwischen überholt
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.master);
    src.onended = () => {
      if (this.fx !== src) return;
      this.fx = null;
      this.setDuck(false);
      this.onPlaying?.(false);
    };
    this.setDuck(true);
    src.start();
    this.fx = src;
    this.lastFail = null;
    this.onPlaying?.(true);
    return true;
  }

  // Beendet den laufenden Effekt und verwirft noch ladende Effekt-Anfragen.
  stopFx() {
    this.fxGen++;
    const had = !!this.fx;
    try { this.fx?.stop(); } catch { /* bereits beendet */ }
    this.fx = null;
    if (had) {
      this.setDuck(false);
      this.onPlaying?.(false);
    }
  }

  atmo(name) {
    return this.atmoSlot.set(name);
  }

  // Spannungs-Bett über der Atmo (z. B. Bordun bei den Werwölfen); null blendet es aus.
  bed(name) {
    return this.bedSlot.set(name ?? null);
  }

  // Zufällige, leise Einzel-Ereignisse (Eule, ferner Hund …) streuen, damit die Atmo lebt.
  ambience(names = []) {
    if (names.join('|') === this.events.join('|')) return;
    this.events = names;
    clearTimeout(this.eventTimer);
    this.eventTimer = null;
    if (names.length) this.scheduleEvent();
  }

  scheduleEvent() {
    const [lo, hi] = EVENT_GAP;
    this.eventTimer = setTimeout(() => {
      this.playEvent();
      if (this.events.length) this.scheduleEvent();
    }, (lo + Math.random() * (hi - lo)) * 1000);
  }

  async playEvent() {
    if (!this.ctx || this.ctx.state !== 'running' || this.fx || !this.events.length) return; // nicht über einen Rollen-Sound legen
    const name = this.pick(this.events);
    const buf = await this.load(name);
    if (!buf || this.fx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = 0.94 + Math.random() * 0.12; // leicht verstimmt: jedes Mal etwas anders
    const gain = this.ctx.createGain();
    gain.gain.value = 0.35 + Math.random() * 0.45;
    let node = src.connect(gain);
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.random() * 1.6 - 0.8;
      node = node.connect(p);
    }
    node.connect(this.amb);
    src.start();
  }

  // Atmo, Bett und Ereignisse beenden.
  stopAtmo() {
    this.atmoSlot.stop();
    this.bedSlot.stop();
    this.ambience([]);
  }
}
