// Effekt-Sounds, Atmo-Schleifen, Spannungs-Betten und zufällige Atmo-Ereignisse über Web Audio.
// play() liefert false, wenn die Datei fehlt oder nicht dekodiert werden kann. Der Ablauf läuft dann ohne Ton weiter.
//
// Signalweg (vier Ebenen mit eigenem Regler):
//   Rollen-Sound → fx ──────────────────────────┐
//   Atmo-Schleife → atmo ┐                       │
//   Spannungs-Bett → bed ├→ duck ────────────────┴→ master → Ausgang
//   Umgebungs-Ereignis → ev ┘
// „duck“ senkt Atmo, Bett und Ereignisse ab, solange ein Rollen-Sound läuft.
const FADE = 2; // Sekunden Überblendung zwischen Schleifen
const ATMO_LEVEL = 0.5; // Pegel der Atmo-Schleife innerhalb ihrer Ebene
const BED_LEVEL = 0.7; // Pegel des Spannungs-Betts innerhalb seiner Ebene
const DUCK = 0.35; // Hintergrund-Pegel während ein Rollen-Sound läuft
const FX_FADE = 0.25; // Sekunden Ausblenden, wenn ein Rollen-Sound abgebrochen wird
const EVENT_GAP = [9, 26]; // Sekunden zwischen zwei Umgebungs-Ereignissen (zufällig)
export const EVENT_COOLDOWN = 60; // dasselbe Ereignis frühestens nach so vielen Sekunden wieder
export const EVENT_AFTER_FX = 4; // so lange nach einem Rollen-Sound kein Ereignis
export const LEVELS = ['fx', 'atmo', 'bed', 'ev'];
export const DEFAULT_LEVELS = { fx: 1, atmo: 0.7, bed: 0.7, ev: 0.7 };

// Wählt ein Umgebungs-Ereignis, das nicht in der Abklingzeit ist; null, wenn gerade keins passt.
// last: Map Name → Zeitpunkt (s) des letzten Abspielens; fxEnd: Ende des letzten Rollen-Sounds (s).
export function pickEvent(names, last, now, { fxEnd = -Infinity, random = Math.random } = {}) {
  if (!names.length || now - fxEnd < EVENT_AFTER_FX) return null;
  const free = names.filter((n) => !(now - (last.get(n) ?? -Infinity) < EVENT_COOLDOWN));
  if (!free.length) return null;
  return free[Math.floor(random() * free.length)];
}

// Eine Schleife (Atmo oder Bett), die bei Wechseln weich überblendet.
class LoopSlot {
  constructor(board, level, kind) {
    this.board = board;
    this.level = level;
    this.kind = kind;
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
    src.connect(gain).connect(this.bus());
    src.start(0, Math.random() * buf.duration); // zufälliger Einstieg: klingt nicht jedes Mal gleich
    this.node = { src, gain };
  }

  bus() {
    return this.board.bus[this.kind];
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
    this.bus = {};
    this.duck = null;
    this.volume = 0.8;
    this.levels = { ...DEFAULT_LEVELS };
    this.buffers = new Map();
    this.fx = null;
    this.fxGen = 0;
    this.lastVariant = new Map();
    this.atmoSlot = new LoopSlot(this, ATMO_LEVEL, 'atmo');
    this.bedSlot = new LoopSlot(this, BED_LEVEL, 'bed');
    this.events = [];
    this.eventTimer = null;
    this.eventLast = new Map();
    this.fxEnd = -Infinity;
    this.previewNode = null;
    this.onPlaying = null; // Rückmeldung: Effekt läuft (true) / ist zu Ende (false)
    this.lastFail = null; // 'blocked' (Browser sperrt Ton) oder 'missing' (Datei fehlt)
  }

  get atmoName() {
    return this.atmoSlot.name;
  }

  get atmoVolume() {
    return this.levels.atmo;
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
      for (const k of LEVELS) {
        const g = this.ctx.createGain();
        g.gain.value = this.levels[k];
        g.connect(k === 'fx' ? this.master : this.duck);
        this.bus[k] = g;
      }
      // iOS entsperrt den Ton erst, wenn innerhalb der Geste wirklich etwas abgespielt wird: ein stiller Puffer reicht.
      const silent = this.ctx.createBufferSource();
      silent.buffer = this.ctx.createBuffer(1, 1, 22050);
      silent.connect(this.ctx.destination);
      silent.start(0);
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
    this.ramp(this.master, v);
  }

  // Lautstärke einer Ebene: 'fx' Rollen-Sounds, 'atmo' Atmosphäre, 'bed' Spannung, 'ev' Umgebung.
  setLevel(kind, v) {
    if (!LEVELS.includes(kind)) return;
    this.levels[kind] = v;
    this.ramp(this.bus[kind], v);
  }

  setAtmoVolume(v) {
    this.setLevel('atmo', v);
  }

  // Kurze Rampe statt Sprung: Regler-Bewegungen knacken nicht.
  ramp(node, v) {
    if (!node) return;
    const t = this.ctx.currentTime;
    node.gain.cancelScheduledValues(t);
    node.gain.setValueAtTime(node.gain.value, t);
    node.gain.linearRampToValueAtTime(v, t + 0.05);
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
    const gain = this.ctx.createGain();
    src.connect(gain).connect(this.bus.fx);
    const node = { src, gain };
    src.onended = () => {
      if (this.fx !== node) return;
      this.fx = null;
      this.fxEnd = this.ctx.currentTime;
      this.setDuck(false);
      this.onPlaying?.(false);
    };
    this.stopPreview();
    this.setDuck(true);
    src.start();
    this.fx = node;
    this.lastFail = null;
    this.onPlaying?.(true);
    return true;
  }

  // Beendet den laufenden Effekt und verwirft noch ladende Effekt-Anfragen.
  // Weich ausblenden statt hart abschneiden, damit kein Knacken entsteht.
  stopFx() {
    this.fxGen++;
    const had = !!this.fx;
    if (this.fx) this.fadeNode(this.fx, FX_FADE);
    this.fx = null;
    if (had) {
      this.fxEnd = this.ctx.currentTime;
      this.setDuck(false);
      this.onPlaying?.(false);
    }
  }

  fadeNode({ src, gain }, secs) {
    const t = this.ctx.currentTime;
    try {
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      gain.gain.linearRampToValueAtTime(0, t + secs);
      src.stop(t + secs);
    } catch { /* bereits beendet */ }
  }

  // Probehören einer Ebene in den Einstellungen: kurzer Ausschnitt mit Ein- und Ausblenden.
  async preview(kind, name, secs = 4) {
    if (!this.ctx || !LEVELS.includes(kind) || !name) return false;
    await this.resume();
    this.stopPreview();
    const buf = await this.load(this.pick(name));
    if (!buf || this.ctx.state !== 'running') return false;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    const level = kind === 'atmo' ? ATMO_LEVEL : kind === 'bed' ? BED_LEVEL : 1;
    const len = Math.min(secs, buf.duration);
    const t = this.ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + 0.3);
    gain.gain.setValueAtTime(level, t + Math.max(0.3, len - 0.6));
    gain.gain.linearRampToValueAtTime(0, t + len);
    src.connect(gain).connect(this.bus[kind]);
    src.start(t, kind === 'fx' || kind === 'ev' ? 0 : Math.random() * Math.max(0, buf.duration - len));
    src.stop(t + len + 0.05);
    this.previewNode = { src, gain };
    return true;
  }

  stopPreview() {
    if (this.previewNode) this.fadeNode(this.previewNode, 0.2);
    this.previewNode = null;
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
    if (!this.ctx || this.ctx.state !== 'running' || this.fx || this.previewNode) return; // nie über einen Rollen-Sound legen
    const now = this.ctx.currentTime;
    const name = pickEvent(this.events, this.eventLast, now, { fxEnd: this.fxEnd });
    if (!name) return;
    this.eventLast.set(name, now);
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
    node.connect(this.bus.ev);
    src.start();
  }

  // Atmo, Bett und Ereignisse beenden.
  stopAtmo() {
    this.atmoSlot.stop();
    this.bedSlot.stop();
    this.ambience([]);
  }
}
