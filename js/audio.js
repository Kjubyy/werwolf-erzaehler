// Effekt-Sounds, Atmo-Schleifen, Spannungs-Betten und zufällige Atmo-Ereignisse über Web Audio.
// play() liefert false, wenn die Datei fehlt oder nicht dekodiert werden kann. Der Ablauf läuft dann ohne Ton weiter.
//
// Signalweg (vier Ebenen mit eigenem Regler):
//   Rollen-Sound → fx ───────────────────────────────┐
//   Atmo-Schleife → atmo → duckAtmo ┐                 │
//   Bett/Musik → bed → duckBed ─────┼────────────────┴→ master → Ausgang
//   Umgebungs-Ereignis → ev → duckEv ┘
//   duckAtmo, duckBed, duckEv → bgEQ (Hochpass 60 Hz · −4 dB bei 2,5 kHz · Nebel-Tiefpass) → master
// Die duck-Knoten senken Musik, Atmo und Umgebung je Ebene ab, solange ein Rollen-Sound läuft.
const FADE = 5; // Sekunden Überblendung der Atmo-Schichten, wenn der Aufrufer nichts vorgibt
export const PHASE_FADE = { night: 3.5, day: 5 }; // passend zum Bild: Nacht wird in 2,6 s dunkel, der Morgen dauert 4,4 s
const BED_FADE = 4; // Sekunden Überblendung des Spannungs-Betts
const SWELL = [6, 14]; // Sekunden je Wind-Welle der Bäume (träge an- und abschwellen)
const SWELL_RANGE = [0.3, 1]; // Lautstärke-Bereich der Wellen
const ATMO_LEVEL = 0.5; // Pegel der Atmo-Schleife innerhalb ihrer Ebene
const BED_LEVEL = 0.7; // Pegel des Spannungs-Betts innerhalb seiner Ebene
// Absenkung je Ebene, solange ein Rollen-Sound läuft (Faktor), Anlauf bis zum Hit und Rückkehr in s.
export const DUCK = {
  stinger: { bed: 0.4, atmo: 0.56, ev: 0.32, attack: 0.2, release: 2.5 }, // Musik −8 dB, Atmo −5 dB, Umgebung −10 dB
  button: { bed: 0.5, atmo: 0.63, ev: 0.32, attack: 0.05, release: 2 }, // Musik −6 dB, Atmo −4 dB, Umgebung −10 dB
};
const DUCKED = ['bed', 'atmo', 'ev'];
const SILENCE = 10 ** (-50 / 20); // −50 dBFS: darunter zählt ein Sample als Ausklang

// Zeitpunkt (s), ab dem ein Puffer nur noch Ausklang unter −50 dBFS enthält. Sucht von hinten, also schnell.
export function tailOf(buf) {
  let last = -1;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = d.length - 1; i > last; i--) if (Math.abs(d[i]) > SILENCE) { last = i; break; }
  }
  return last < 0 ? buf.duration : Math.min(buf.duration, (last + 1) / buf.sampleRate);
}
const FX_FADE = 0.25; // Sekunden Ausblenden, wenn ein Rollen-Sound abgebrochen wird
export const BACKGROUND_GRACE = 30; // s im Hintergrund, bevor der Ton ausblendet und pausiert (kurzer App-Wechsel bleibt hörbar)
// Regler 0…1 → Verstärkung. Quadratisch, damit die untere Reglerhälfte nicht fast den ganzen leisen Bereich abdeckt.
export const gainFor = (v) => v * v;
export const TEST_TONE = 'nacht'; // Testton: Stinger auf −16 LUFS (Seherin ist bewusst 3,5 LU leiser)
export const DEFAULT_VOLUME = 0.9; // Gesamt-Lautstärke ohne gespeicherte Wahl
export const VOLUME_CURVE = 2; // Marke im Spielstand: Die Lautstärke wurde schon für die quadratische Kurve gespeichert
// Gespeicherte Gesamt-Lautstärke lesen. Ohne Marke stammt sie aus der Zeit der linearen Regler:
// Der damalige Standard 0,8 wird dann einmalig zum neuen Standard.
export function storedVolume({ volume, curve } = {}) {
  if (!(typeof volume === 'number' && volume >= 0 && volume <= 1)) return DEFAULT_VOLUME;
  return curve !== VOLUME_CURVE && volume === 0.8 ? DEFAULT_VOLUME : volume;
}
export const RETRY_MISSING = 60; // s, bis eine fehlende Datei erneut angefragt wird
const KILL_PAD = 0.1; // s nach dem Ausblenden, dann wird die Quelle gestoppt
// Bytes dekodiertes PCM; darüber werden die ältesten Einmal-Sounds verworfen. Laufendes und Vorgemerktes verwirft
// evict() nie: Mit Musik-Stems darf die geschützte Menge das Budget kurz überschreiten (Wechsel Tag → Nacht ab Runde 4).
export const BUFFER_BUDGET = 96 * 1024 * 1024;
export const bufferBytes = (b) => b.length * b.numberOfChannels * 4;

// decodeAudioData mit Callback-Fallback: ältere Safari (webkitAudioContext) liefern kein Promise.
export function decode(ctx, data) {
  return new Promise((resolve, reject) => {
    const p = ctx.decodeAudioData(data, resolve, reject);
    if (p && typeof p.then === 'function') p.then(resolve, reject);
  });
}

export const EVENT_GAP = { night: [6, 18], day: [9, 26] }; // Sekunden zwischen zwei Umgebungs-Ereignissen (zufällig)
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

// Gleiche-Leistung-Kurve von a nach b (Sinus/Kosinus): kein Loch in der Mitte einer Überblendung.
export function fadeCurve(a, b, n = 64) {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    c[i] = a + (b - a) * (b > a ? Math.sin((k * Math.PI) / 2) : 1 - Math.cos((k * Math.PI) / 2));
  }
  return c;
}

// Weiche Überblendung als Kette kurzer linearer Stücke entlang der Gleiche-Leistung-Kurve.
// (Kein setValueCurveAtTime: das bricht ab, wenn eine neue Überblendung eine laufende unterbricht.)
// from: Startwert. Muss beim Einblenden ausdrücklich 0 sein, weil cancelScheduledValues(t) ein setValueAtTime(…, t) mitlöscht.
function glide(param, to, t, secs, from = param.value) {
  param.cancelScheduledValues(t);
  param.setValueAtTime(from, t);
  const c = fadeCurve(from, to, 9);
  for (let i = 1; i < c.length; i++) param.linearRampToValueAtTime(c[i], t + (secs * i) / (c.length - 1));
}

// Eine Schleife (Atmo-Schicht oder Bett), die bei Wechseln weich überblendet.
// swell: Lautstärke wandert träge in zufälligen Wellen (Wind in den Bäumen).
// Je Platz klingen höchstens zwei Quellen: die aktuelle und eine auslaufende.
class LoopSlot {
  constructor(board, level, kind, fade = FADE) {
    this.board = board;
    this.level = level;
    this.kind = kind;
    this.fade = fade;
    this.swell = false;
    this.name = null;
    this.req = 0;
    this.node = null;
    this.fading = null;
    this.loading = null;
  }

  async set(name, { level = this.level, swell = false, fade = this.fade } = {}) {
    const b = this.board;
    if (!b.ctx) return;
    this.fade = fade;
    if (name === this.name && (this.node || this.loading === name)) {
      if (level === this.level && swell === this.swell) return;
      this.level = level; // gleiche Datei, nur Pegel/Wellen ändern: sanft nachführen
      this.swell = swell;
      if (this.node) { glide(this.node.gain.gain, level, b.ctx.currentTime, this.fade); this.startSwell(); }
      return;
    }
    this.name = name;
    this.level = level;
    this.swell = swell;
    const req = ++this.req;
    const back = name && this.fading?.name === name ? this.fading : null; // dieselbe Datei läuft gerade noch aus
    if (back) { clearTimeout(back.kill); this.fading = null; }
    this.fadeOut();
    if (!name || b.silent) { if (back) this.kill(back, 0.3); return; } // Ohne Ton: Namen merken, nichts laden
    if (back) { this.revive(back); return; }
    this.loading = name;
    await b.fxSettled(); // der Rollen-Sound wird zuerst dekodiert
    if (req !== this.req) return;
    const buf = await b.load(name);
    if (req !== this.req) return;
    this.loading = null;
    if (b.silent) return; // inzwischen „Ohne Ton“: Name bleibt gemerkt
    if (!buf) { this.name = null; return; } // fehlt: load() fragt erst nach RETRY_MISSING erneut
    const src = b.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = b.ctx.createGain();
    gain.gain.value = 0; // value folgt Ereignissen erst nach dem nächsten Render-Schritt: sonst blendet ein sofortiger Wechsel von 1 aus
    const wave = b.ctx.createGain(); // eigene Stufe für die Wellen, damit Überblendung und Wellen sich nicht stören
    glide(gain.gain, this.level, b.ctx.currentTime, this.fade, 0); // ab 0 einblenden
    src.connect(wave).connect(gain).connect(this.bus());
    src.start(0, Math.random() * buf.duration); // zufälliger Einstieg: klingt nicht jedes Mal gleich
    b.note('loop', name);
    this.node = { src, gain, wave, name };
    this.startSwell();
  }

  // Dieselbe Datei lief gerade aus: wieder hochblenden statt eine zweite Quelle zu starten.
  revive(node) {
    glide(node.gain.gain, this.level, this.board.ctx.currentTime, this.fade);
    this.node = node;
    this.startSwell();
    this.board.note('revive', node.name);
  }

  startSwell() {
    clearTimeout(this.swellTimer);
    const node = this.node;
    if (!node) return;
    const ctx = this.board.ctx;
    if (!this.swell) { glide(node.wave.gain, 1, ctx.currentTime, 3); return; }
    const step = () => {
      if (this.node !== node || !this.swell) return;
      const secs = SWELL[0] + Math.random() * (SWELL[1] - SWELL[0]);
      const to = SWELL_RANGE[0] + Math.random() * (SWELL_RANGE[1] - SWELL_RANGE[0]);
      glide(node.wave.gain, to, ctx.currentTime, secs);
      this.swellTimer = setTimeout(step, secs * 1000);
    };
    step();
  }

  bus() {
    return this.board.bus[this.kind];
  }

  fadeOut() {
    if (!this.node) return;
    clearTimeout(this.swellTimer);
    if (this.fading) this.kill(this.fading, 0.3); // höchstens eine auslaufende Quelle je Platz
    const node = this.node;
    const t = this.board.ctx.currentTime;
    glide(node.gain.gain, 0, t, this.fade);
    this.stopLater(node, t + this.fade);
    this.fading = node;
    this.node = null;
  }

  // Stoppt die Quelle nach der Ausblendung. Bei angehaltenem Kontext steht die Audio-Uhr, die Ausblendung also auch:
  // dann neu planen, statt mitten darin abzubrechen.
  stopLater(node, end) {
    const left = Math.max(0, end - this.board.ctx.currentTime);
    node.kill = setTimeout(() => {
      if (this.board.ctx.currentTime < end) { this.stopLater(node, end); return; }
      if (this.fading === node) this.fading = null;
      try { node.src.stop(); } catch { /* schon beendet */ }
    }, (left + KILL_PAD) * 1000);
  }

  kill(node, secs) {
    clearTimeout(node.kill);
    const t = this.board.ctx.currentTime;
    glide(node.gain.gain, 0, t, secs);
    try { node.src.stop(t + secs); } catch { /* schon beendet */ }
    if (this.fading === node) this.fading = null;
  }

  stop() {
    this.name = null;
    this.loading = null;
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
    this.duckNodes = {};
    this.volume = DEFAULT_VOLUME;
    this.levels = { ...DEFAULT_LEVELS };
    this.buffers = new Map();
    this.failedAt = new Map(); // Name → Zeitpunkt (s) des letzten Fehlschlags
    this.budget = BUFFER_BUDGET;
    this.bytes = 0; // belegte Bytes aller dekodierten Puffer
    this.keep = new Set(); // vorgemerkte Namen (Vorladen), werden nicht verworfen
    this.fxLoading = Promise.resolve(); // erfüllt, sobald der laufende Rollen-Sound geladen ist
    this.fxReady = null; // erfüllt fxLoading vorzeitig, wenn der Rollen-Sound abgebrochen oder abgelöst wird
    this.preloadJob = 0;
    this.fx = null;
    this.fxGen = 0;
    this.lastVariant = new Map();
    this.planned = new Map(); // beim Vorladen gewählte nächste Fassung je Varianten-Liste
    this.lastPreview = new Map(); // eigene Merkliste: Probehören lässt die Fassungen des Spiels unberührt
    this.atmoSlot = new LoopSlot(this, ATMO_LEVEL, 'atmo');
    // Natur-Schichten: höchstens vier zugleich (Abstimmung mit Regen: Bäume, Bach, Grillen, Regen)
    this.layerSlots = Array.from({ length: 4 }, () => new LoopSlot(this, ATMO_LEVEL, 'atmo'));
    this.bedSlot = new LoopSlot(this, BED_LEVEL, 'bed', BED_FADE);
    this.eventGap = EVENT_GAP.day;
    this.events = [];
    this.eventTimer = null;
    this.eventLast = new Map();
    this.fxEnd = -Infinity;
    this.previewNode = null;
    this.previewGen = 0; // jede neue Probe und jeder Rollen-Sound macht ältere, noch ladende Proben ungültig
    this.music = new MusicPlayer(this); // Musik-Stems im Bus „bed“ (Regler „Musik“)
    this.accentList = [];
    this.accentTimer = null;
    this.accentNode = null; // klingender Akzent
    this.lastScene = null;
    this.fogNode = null;
    this.fogHz = OPEN_HZ;
    this.onPlaying = null; // Rückmeldung: Effekt läuft (true) / ist zu Ende (false)
    this.silent = false; // „Ohne Ton spielen“: nichts laden, nichts abspielen
    this.ownMusic = false; // „Eigene Musik weiterlaufen lassen“: andere Apps nicht pausieren
    this.hidden = false;
    this.asleep = false;
    this.grace = BACKGROUND_GRACE;
    this.onState = null; // Rückmeldung: Zustand des AudioContext ('running', 'suspended', 'interrupted')
    this.lastFail = null; // 'blocked' (Browser sperrt Ton) oder 'missing' (Datei fehlt)
    this.log = []; // die letzten 200 Klang-Ereignisse (Messung, Hörprobe)
  }

  note(kind, name) {
    this.log.push({ t: this.ctx ? Number(this.ctx.currentTime.toFixed(3)) : 0, kind, name });
    if (this.log.length > 200) this.log.shift();
  }

  // Uhr für Wartezeiten (s); in Tests ersetzbar.
  clock() {
    return Date.now() / 1000;
  }

  get atmoName() {
    return this.atmoSlot.name;
  }

  get atmoVolume() {
    return this.levels.atmo;
  }

  // Muss aus einer Nutzergeste (Tippen) heraus aufgerufen werden, sonst blockiert der Browser den Ton.
  async unlock() {
    this.applySession();
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.ctx.addEventListener?.('statechange', () => this.onState?.(this.ctx.state));
      this.master = this.ctx.createGain();
      this.master.gain.value = this.masterGain();
      this.master.connect(this.ctx.destination);
      const bg = this.makeBgEq();
      for (const k of LEVELS) {
        const g = this.ctx.createGain();
        g.gain.value = gainFor(this.levels[k]);
        if (k === 'fx') g.connect(this.master);
        else {
          const d = this.ctx.createGain();
          d.connect(bg); // Musik, Atmo und Umgebung laufen durch den Hintergrund-EQ
          g.connect(d);
          this.duckNodes[k] = d;
        }
        this.bus[k] = g;
      }
      // iOS entsperrt den Ton erst, wenn innerhalb der Geste wirklich etwas abgespielt wird: ein stiller Puffer reicht.
      const silent = this.ctx.createBufferSource();
      silent.buffer = this.ctx.createBuffer(1, 1, 22050);
      silent.connect(this.ctx.destination);
      silent.start(0);
    }
    if (this.silent) { await this.ctx.suspend(); return; } // ohne Ton: fremde Musik nicht stören
    await this.ctx.resume();
  }

  // Kategorie der iOS-Audio-Sitzung (Safari 16.4+):
  // „playback“: Web Audio klingt auch bei Stummschalter, Musik anderer Apps pausiert.
  // „ambient“: eigene Musik läuft weiter, dafür ist die App bei Stummschalter stumm.
  // „auto“: ohne Ton beansprucht die App nichts.
  applySession() {
    const type = this.silent ? 'auto' : this.ownMusic ? 'ambient' : 'playback';
    const session = globalThis.navigator?.audioSession;
    if (!session || session.type === type) return;
    try { session.type = type; } catch { /* nicht änderbar */ }
  }

  setOwnMusic(on) {
    this.ownMusic = on;
    this.applySession();
  }

  // iOS/Safari setzen den Kontext bei Unterbrechungen auf 'suspended'/'interrupted'; hier wieder anstoßen.
  resume() {
    if (this.ctx && !this.silent && this.ctx.state !== 'running') return this.ctx.resume().catch(() => {});
    return Promise.resolve();
  }

  masterGain() {
    return this.silent ? 0 : gainFor(this.volume);
  }

  setVolume(v) {
    this.volume = v;
    this.ramp(this.master, this.masterGain());
  }

  // Lautstärke einer Ebene: 'fx' Rollen-Sounds, 'atmo' Atmosphäre, 'bed' Musik, 'ev' Umgebung.
  setLevel(kind, v) {
    if (!LEVELS.includes(kind)) return;
    this.levels[kind] = v;
    this.ramp(this.bus[kind], gainFor(v));
  }

  // Ohne-Ton-Modus: Ausgabe aus, laufende Schleifen stoppen, nichts mehr laden, Kontext anhalten.
  // Aus: Kontext fortsetzen (aus einer Nutzergeste heraus) und die Schleifen der Szene wieder laden.
  setSilent(on) {
    this.silent = on;
    this.applySession();
    this.ramp(this.master, this.masterGain());
    clearTimeout(this.muteTimer);
    if (!this.ctx) return;
    if (on) {
      this.stopFx();
      this.stopPreview();
      for (const s of this.slots()) {
        s.fadeOut();
        if (s.fading) s.kill(s.fading, 0.2); // kurz: gleich wird angehalten
      }
      this.music.play(null, { fade: 0.3 });
      this.stopAccent();
      this.muteTimer = setTimeout(() => { if (this.silent) this.ctx.suspend().catch(() => {}); }, 300); // erst ausblenden
      return;
    }
    this.ctx.resume().catch(() => {});
    for (const s of this.slots()) {
      const name = s.name;
      if (!name || s.node) continue;
      s.name = null;
      s.set(name, { level: s.level, swell: s.swell });
    }
    const music = this.lastScene?.music;
    if (music) this.music.play({ ...music, delay: 0 }); // sofort: die Pause des Morgens ist längst vorbei
  }

  setAtmoVolume(v) {
    this.setLevel('atmo', v);
  }

  // Kurze Rampe statt Sprung: Regler-Bewegungen knacken nicht.
  ramp(node, v, secs = 0.05) {
    if (!node) return;
    const t = this.ctx.currentTime;
    node.gain.cancelScheduledValues(t);
    node.gain.setValueAtTime(node.gain.value, t);
    node.gain.linearRampToValueAtTime(v, t + secs);
  }

  slots() {
    return [this.atmoSlot, ...this.layerSlots, this.bedSlot];
  }

  // App im Hintergrund: sofort keine neuen Ereignisse; nach der Gnadenfrist ausblenden und pausieren.
  // Zurück im Vordergrund: fortsetzen, einblenden, Ereignisse und Wind-Wellen wieder an. Nichts wird nachgeholt.
  background(hidden) {
    this.hidden = hidden;
    clearTimeout(this.graceTimer);
    clearTimeout(this.sleepTimer);
    if (!this.ctx) return;
    if (hidden) {
      clearTimeout(this.eventTimer);
      this.eventTimer = null;
      clearTimeout(this.accentTimer);
      this.accentTimer = null;
      this.graceTimer = setTimeout(() => this.sleep(), this.grace * 1000);
      return;
    }
    if (this.asleep) {
      this.asleep = false;
      if (!this.silent) this.ctx.resume().catch(() => {});
      this.ramp(this.master, this.masterGain(), 1);
      for (const s of this.slots()) s.startSwell();
    }
    if (this.events.length && !this.eventTimer) this.scheduleEvent();
    if (this.accentList.length && !this.accentTimer) this.scheduleAccent();
  }

  sleep() {
    this.asleep = true;
    for (const s of this.slots()) clearTimeout(s.swellTimer);
    this.ramp(this.master, 0, 1);
    this.sleepTimer = setTimeout(() => { if (this.asleep) this.ctx.suspend().catch(() => {}); }, 1100);
  }

  load(name) {
    const hit = this.buffers.get(name);
    if (hit) { // zuletzt benutzt: ans Ende der Reihenfolge
      this.buffers.delete(name);
      this.buffers.set(name, hit);
      return hit.promise;
    }
    const failed = this.failedAt.get(name);
    if (failed !== undefined && this.clock() - failed < RETRY_MISSING) return Promise.resolve(null);
    const entry = { bytes: 0, promise: null };
    entry.promise = fetch(`${this.base}${name}.mp3`)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.arrayBuffer();
      })
      .then((data) => decode(this.ctx, data))
      .then((buf) => {
        if (this.buffers.get(name) === entry) {
          entry.bytes = bufferBytes(buf);
          this.bytes += entry.bytes;
          this.evict(name);
        }
        return buf;
      })
      .catch(() => {
        if (this.buffers.get(name) === entry) this.buffers.delete(name);
        this.failedAt.set(name, this.clock()); // erst nach RETRY_MISSING erneut versuchen
        return null;
      });
    this.buffers.set(name, entry);
    return entry.promise;
  }

  // Wirft die am längsten nicht benutzten Puffer weg, bis das Budget passt. Laufende und vorgemerkte bleiben,
  // ebenso der gerade geladene (loaded): Er wird gleich gebraucht.
  evict(loaded) {
    if (this.bytes <= this.budget) return;
    const keep = this.pinned();
    for (const [name, e] of this.buffers) {
      if (this.bytes <= this.budget) break;
      if (!e.bytes || name === loaded || keep.has(name)) continue;
      this.buffers.delete(name);
      this.bytes -= e.bytes;
    }
  }

  pinned() {
    const slots = [this.atmoSlot, ...this.layerSlots, this.bedSlot];
    const names = slots.flatMap((s) => [s.name, s.fading?.name]);
    names.push(this.fx?.name, this.previewNode?.name, ...this.music.voices.keys());
    return new Set([...names, ...this.keep].filter(Boolean));
  }

  // Aus mehreren Varianten zufällig eine wählen, aber nicht zweimal hintereinander dieselbe.
  // memory: Merkliste des Aufrufers (Spiel oder Probehören), damit „Nochmal“ die Fassung des Schritts behält.
  pick(name, memory = this.lastVariant) {
    if (!Array.isArray(name)) return name;
    if (name.length < 2) return name[0];
    const key = name.join('|');
    const options = name.filter((n) => n !== memory.get(key));
    const chosen = options[Math.floor(Math.random() * options.length)];
    memory.set(key, chosen);
    return chosen;
  }

  // Wählt schon beim Vorladen die nächste Fassung: so wird nur sie dekodiert (Speicher), und play() spielt genau diese.
  plan(list) {
    if (list.length < 2) return list[0];
    const key = list.join('|');
    if (!this.planned.has(key)) {
      const options = list.filter((n) => n !== this.lastVariant.get(key));
      this.planned.set(key, options[Math.floor(Math.random() * options.length)]);
    }
    return this.planned.get(key);
  }

  // Die nächste Fassung zum Abspielen: die vorgeladene, sonst eine neue.
  nextVariant(sound) {
    if (!Array.isArray(sound)) return sound;
    const key = sound.join('|');
    const planned = this.planned.get(key);
    if (planned === undefined) return this.pick(sound);
    this.planned.delete(key);
    this.lastVariant.set(key, planned);
    return planned;
  }

  // Senkt Musik, Atmo und Umgebung ab: fertig zum Hit (attack), zurück ab dem Ausklang (start + tail).
  duckFor(p, start, tail) {
    const t = this.ctx.currentTime;
    for (const k of DUCKED) {
      const g = this.duckNodes[k].gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(p[k], t + p.attack);
      const back = Math.max(t + p.attack, start + tail);
      g.setValueAtTime(p[k], back);
      g.linearRampToValueAtTime(1, back + p.release);
    }
  }

  unduck(release = DUCK.stinger.release) {
    if (!this.duckNodes.bed) return;
    const t = this.ctx.currentTime;
    for (const k of DUCKED) {
      const g = this.duckNodes[k].gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(1, t + release);
    }
  }

  async play(sound, { again = false, profile = 'stinger' } = {}) {
    if (!this.ctx || !sound) return false;
    this.previewGen++;
    this.stopFx();
    if (this.silent) { this.lastFail = 'silent'; return false; }
    const gen = this.fxGen;
    const key = Array.isArray(sound) ? sound.join('|') : null;
    // „Nochmal“: dieselbe Fassung wie zuletzt; sonst eine neue, nie zweimal hintereinander dieselbe
    const name = again && key && this.lastVariant.has(key) ? this.lastVariant.get(key) : this.nextVariant(sound);
    let ready;
    this.fxLoading = new Promise((r) => { ready = r; }); // Schleifen und Vorladen warten, bis der Rollen-Sound dekodiert ist
    this.fxReady = ready;
    try {
      await this.resume();
      if (this.ctx.state !== 'running') { this.lastFail = 'blocked'; return false; } // Browser sperrt den Ton weiterhin
      if (gen !== this.fxGen) return false;
      this.failedAt.delete(name); // ausdrücklicher Tap: auch innerhalb der Wartezeit genau einmal neu anfragen
      const buf = await this.load(name);
      if (!buf && gen === this.fxGen) this.lastFail = 'missing';
      if (!buf || gen !== this.fxGen) return false; // fehlt oder inzwischen überholt
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const gain = this.ctx.createGain();
      src.connect(gain).connect(this.bus.fx);
      const node = { src, gain, name, endTimer: null };
      const tail = tailOf(buf);
      src.onended = () => {
        if (this.fx !== node) return;
        clearTimeout(node.endTimer);
        this.fx = null;
        this.fxEnd = this.ctx.currentTime;
        this.onPlaying?.(false);
      };
      this.stopPreview();
      if (this.levels.fx > 0) this.duckFor(DUCK[profile] ?? DUCK.stinger, this.ctx.currentTime, tail);
      src.start();
      this.note('fx', name);
      this.fx = node;
      this.lastFail = null;
      this.onPlaying?.(true);
      this.endLater(node, this.ctx.currentTime + tail);
      return true;
    } finally {
      ready();
    }
  }

  // Wartet, bis kein Rollen-Sound mehr lädt. Auch ein erst danach, im selben Zug gestartetes play() zählt
  // (render() setzt die Schleifen davor): deshalb warten, bis sich fxLoading nicht mehr ändert.
  async fxSettled() {
    let waited;
    do {
      waited = this.fxLoading;
      await waited;
    } while (waited !== this.fxLoading);
  }

  // Lädt und dekodiert Sounds im Voraus: nacheinander (nie mehrere Dekodierungen gleichzeitig)
  // und erst, wenn der laufende Rollen-Sound geladen ist. names: Namen oder Varianten-Listen (davon nur die gewählte).
  preload(names = []) {
    const list = [...new Set(names.map((n) => (Array.isArray(n) ? this.plan(n) : n)).filter(Boolean))];
    this.keep = new Set(list);
    const job = ++this.preloadJob;
    const run = async () => {
      for (const n of list) {
        if (job !== this.preloadJob || !this.ctx || this.silent) return;
        await this.fxSettled();
        if (job !== this.preloadJob) return; // während des Wartens überholt
        await this.load(n);
      }
    };
    return run();
  }

  // Ausklang erreicht: der Erzähler darf weitersprechen (Rest der Datei ist nur noch Hall).
  // Bei angehaltenem Kontext steht die Audio-Uhr: dann neu planen, wie beim Stopp-Zeitgeber der Schleifen.
  endLater(node, end, min = 0) {
    const left = Math.max(min, end - this.ctx.currentTime);
    node.endTimer = setTimeout(() => {
      if (this.fx !== node) return;
      if (this.ctx.currentTime < end - 0.05) this.endLater(node, end, 0.25); // Neuplanung nie in dichter Folge
      else this.onPlaying?.(false);
    }, left * 1000);
  }

  // Beendet den laufenden Effekt und verwirft noch ladende Effekt-Anfragen.
  // Weich ausblenden statt hart abschneiden, damit kein Knacken entsteht.
  stopFx() {
    this.fxGen++;
    this.fxReady?.(); // Wartende aufwecken: Ein überholter, noch ladender Rollen-Sound darf sie nicht festhalten
    const node = this.fx;
    this.fx = null;
    if (!node) return;
    clearTimeout(node.endTimer);
    this.fadeNode(node, FX_FADE);
    this.fxEnd = this.ctx.currentTime;
    this.unduck();
    this.onPlaying?.(false);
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
    if (!this.ctx || this.silent || !LEVELS.includes(kind) || !name) return false;
    const gen = ++this.previewGen;
    await this.resume();
    this.stopPreview(false);
    const pickName = this.pick(name, this.lastPreview);
    const buf = await this.load(pickName);
    if (gen !== this.previewGen || this.fx || !buf || this.ctx.state !== 'running') return false; // überholt
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    const level = kind === 'atmo' ? ATMO_LEVEL : kind === 'bed' ? BED_LEVEL : 1;
    const len = Math.min(secs, buf.duration);
    const t = this.ctx.currentTime;
    gain.gain.value = 0; // wie bei den Schleifen: ein sofortiges stopPreview darf nicht bei 1 beginnen
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + 0.3);
    gain.gain.setValueAtTime(level, t + Math.max(0.3, len - 0.6));
    gain.gain.linearRampToValueAtTime(0, t + len);
    src.connect(gain).connect(this.bus[kind]);
    src.start(t, kind === 'fx' || kind === 'ev' ? 0 : Math.random() * Math.max(0, buf.duration - len));
    src.stop(t + len + 0.05);
    this.note('preview', pickName);
    const node = { src, gain, name: pickName };
    src.onended = () => { if (this.previewNode === node) this.previewNode = null; }; // Ende der Probe gibt Ereignisse frei
    this.previewNode = node;
    return true;
  }

  stopPreview(bump = true) {
    if (bump) this.previewGen++;
    if (this.previewNode) this.fadeNode(this.previewNode, 0.2);
    this.previewNode = null;
  }

  atmo(name, opts = {}) {
    return this.atmoSlot.set(name, opts);
  }

  // Zusätzliche Natur-Schichten über der Atmo: [{ name, level, swell }]; fehlende Schichten blenden aus.
  // Schichten nach Namen zuordnen: Was in beiden Phasen läuft (Bäume), spielt in seinem Platz weiter.
  layers(list = [], { fade } = {}) {
    const free = [...this.layerSlots];
    const jobs = [];
    const take = (l, slot) => {
      free.splice(free.indexOf(slot), 1);
      jobs.push(slot.set(l.name, { level: ATMO_LEVEL * (l.level ?? 1), swell: !!l.swell, fade }));
    };
    const rest = [];
    for (const l of list) {
      const same = free.find((s) => s.name === l.name);
      if (same) take(l, same); else rest.push(l);
    }
    for (const l of rest) if (free.length) take(l, free[0]);
    for (const s of free) jobs.push(s.set(null, { fade }));
    return Promise.all(jobs);
  }

  // Spannungs-Bett über der Atmo (z. B. Bordun bei den Werwölfen); null blendet es aus.
  bed(name) {
    return this.bedSlot.set(name ?? null);
  }

  // Zufällige, leise Einzel-Ereignisse (Eule, ferner Hund …) streuen, damit die Atmo lebt.
  ambience(names = [], gap = EVENT_GAP.day) {
    if (names.join('|') === this.events.join('|') && gap.join() === this.eventGap.join()) return;
    this.events = names;
    this.eventGap = gap;
    clearTimeout(this.eventTimer);
    this.eventTimer = null;
    if (names.length) this.scheduleEvent();
  }

  scheduleEvent() {
    const [lo, hi] = this.eventGap;
    this.eventTimer = setTimeout(() => {
      this.playEvent();
      if (this.events.length) this.scheduleEvent();
    }, (lo + Math.random() * (hi - lo)) * 1000);
  }

  async playEvent() {
    if (!this.ctx || this.silent || this.hidden || this.ctx.state !== 'running' || this.fx || this.previewNode) return; // nie im Hintergrund, nie über einen Rollen-Sound
    const now = this.ctx.currentTime;
    const name = pickEvent(this.events, this.eventLast, now, { fxEnd: this.fxEnd });
    if (!name) return;
    this.eventLast.set(name, now);
    const list = this.events;
    const buf = await this.load(name);
    if (!buf || this.fx || this.previewNode || this.events !== list || this.hidden || this.silent) return; // inzwischen überholt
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
    this.note('ev', name);
  }

  // Hintergrund-EQ für Musik, Atmo und Umgebung: Hochpass 60 Hz, Sprachlücke −4 dB bei 2,5 kHz, Nebel-Tiefpass.
  makeBgEq() {
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 60;
    const peak = this.ctx.createBiquadFilter();
    peak.type = 'peaking';
    peak.frequency.value = 2500;
    peak.Q.value = 0.7;
    peak.gain.value = -4;
    const fog = this.ctx.createBiquadFilter();
    fog.type = 'lowpass';
    fog.frequency.value = OPEN_HZ;
    hp.connect(peak).connect(fog).connect(this.master);
    this.fogNode = fog;
    return hp;
  }

  // Nebel: Musik, Atmo und Umgebung dumpfer (hz) oder wieder offen (null), in 6 s wie das Bild.
  fog(hz) {
    const to = hz ?? OPEN_HZ;
    if (!this.fogNode || to === this.fogHz) return; // gleiches Ziel: die laufende Rampe nicht neu beginnen
    this.fogHz = to;
    const f = this.fogNode.frequency;
    const t = this.ctx.currentTime;
    const from = f.value;
    f.cancelScheduledValues(t);
    f.setValueAtTime(from, t);
    f.linearRampToValueAtTime(to, t + FOG_SECS);
  }

  accents(list = []) {
    if (list.join('|') === this.accentList.join('|')) return;
    this.accentList = list;
    clearTimeout(this.accentTimer);
    this.accentTimer = null;
    if (list.length) this.scheduleAccent();
    else this.stopAccent(); // Musik aus (Spielende, stopAtmo, Opfer): nichts nachklingen lassen
  }

  stopAccent() {
    if (this.accentNode) this.fadeNode(this.accentNode, 0.3);
    this.accentNode = null;
  }

  scheduleAccent() {
    const [lo, hi] = ACCENT_GAP;
    this.accentTimer = setTimeout(() => {
      this.playAccent();
      this.scheduleAccent();
    }, (lo + Math.random() * (hi - lo)) * 1000);
  }

  // Darf gerade ein Akzent erklingen? Nur in laufender Musik, nie im Hintergrund, ohne Ton, über Rollen-Sound oder Probe.
  accentAllowed() {
    return !!this.ctx && !this.hidden && !this.silent && !this.fx && !this.previewNode && !!this.music.set
      && this.ctx.state === 'running';
  }

  async playAccent() {
    if (!this.accentAllowed() || !this.accentList.length) return;
    const list = this.accentList;
    const name = this.pick(list);
    const buf = await this.load(name);
    if (!buf || this.accentList !== list || !this.accentAllowed()) return; // während des Ladens überholt
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.value = 0.8 * MUSIC_LEVEL;
    src.connect(g).connect(this.bus.bed);
    const node = { src, gain: g };
    src.onended = () => { if (this.accentNode === node) this.accentNode = null; };
    src.start();
    this.accentNode = node;
    this.note('accent', name);
  }

  // Wendet das Klangbild eines Schritts (js/soundscape.js) in einem Aufruf an.
  scene(s) {
    this.lastScene = s; // für „Ton an“ nach dem Ohne-Ton-Modus
    if (!this.ctx) return;
    const fade = s.fade ?? FADE;
    this.atmo(s.atmo, { fade, level: ATMO_LEVEL * (s.atmoLevel ?? 1) });
    this.layers(s.layers ?? [], { fade });
    this.bed(s.bed);
    this.ambience(s.events?.list ?? [], s.events?.gap);
    this.music.play(s.music, { fade: s.scene === 'end' ? 1.5 : 4 });
    this.accents(s.accents ?? []);
    this.fog(s.lowpass);
  }

  // Atmo, Bett, Ereignisse, Musik und Nebel beenden.
  stopAtmo() {
    this.atmoSlot.stop();
    this.layerSlots.forEach((s) => s.stop());
    this.bedSlot.stop();
    this.ambience([]);
    this.music.play(null, { fade: 1.5 });
    this.accents([]);
    this.fog(null);
    this.lastScene = null;
  }
}

// --- Musik (Phase 7.25) ---------------------------------------------------------------------------------------------
export const MUSIC_PAD = 0.1; // s Polster an beiden Enden jeder Musik-Datei (tools/sound/dsp.py LOOP_PAD)
export const ACCENT_GAP = [25, 60]; // s zwischen zwei Musik-Akzenten
// Pegel der Musik innerhalb ihrer Ebene (−4 dB): Musik und Atmo liegen damit bei Standardreglern rund 12–15 LU unter
// den Stingern. Stereo-Stems zusätzlich × √2: Mono-Dateien klingen auf beiden Kanälen, also 3 dB lauter.
export const MUSIC_LEVEL = 0.63;
const FOG_SECS = 6; // wie LIVING_SECS.mist in js/fx.js
const OPEN_HZ = 20000;

// Nächste Taktgrenze eines Sets, das bei start begann (für Set-Wechsel auf den Takt).
export function nextBar(start, now, bar) {
  return start + Math.ceil((now - start) / bar - 1e-9) * bar;
}

// Musik-Set: alle Stems eines Sets laufen phasengleich (gemeinsamer Start und Versatz auf der AudioContext-Uhr).
// Neue Stems (höhere Stufe) steigen an der passenden Stelle ein; ein Set-Wechsel beginnt auf der nächsten Taktgrenze.
export class MusicPlayer {
  constructor(board) {
    this.board = board;
    this.set = null; // { name, bar, start, offset }
    this.voices = new Map(); // Stem-Name → { src, gain, out, when, trim, target }
    this.leaving = new Set(); // ausblendende Stems, noch nicht gestoppt
    this.req = 0;
  }

  async play(spec, { fade = 4 } = {}) {
    const b = this.board;
    if (!b.ctx) return;
    const req = ++this.req;
    if (!spec || b.silent) {
      this.stopAll(fade);
      for (const v of this.leaving) this.fadeAway(v, b.ctx.currentTime, fade); // vom Set-Wechsel noch klingend
      this.set = null;
      return;
    }
    const now = b.ctx.currentTime;
    if (this.set?.name !== spec.set) {
      const old = this.set;
      const at = Math.max(old ? nextBar(old.start, now + 0.05, old.bar) : now + 0.05, now + (spec.delay ?? 0));
      // Das alte Set endet an der Taktgrenze, an der das neue beginnt (kein Loch); vor einer Pause (delay) sofort.
      this.stopAll(Math.min(fade, 2), spec.delay ? undefined : Math.max(at, now + 1)); // kurz vor der Grenze: 1 s statt Schnitt
      this.set = { name: spec.set, bar: spec.bar, start: at, offset: Math.floor(Math.random() * 12) * spec.bar };
    }
    for (const [name, v] of this.voices) if (!(name in spec.stems)) this.stopVoice(name, v, fade);
    let first = true;
    for (const [name, gain] of Object.entries(spec.stems)) {
      const ok = await this.stem(name, gain, fade, req);
      // fehlt der erste Stem (Grundlage), bleiben auch die Aufbau-Stems weg; überholte Aufrufe hören auf
      if (req !== this.req || (first && !ok)) return;
      first = false;
    }
  }

  // Startet einen Stem oder führt seinen Pegel nach. false: nichts klingt (fehlt oder überholt).
  async stem(name, gain, fade, req) {
    const b = this.board;
    const v = this.voices.get(name);
    if (v) { this.level(v, gain, fade); return true; }
    const set = this.set;
    await b.fxSettled(); // der Rollen-Sound wird zuerst dekodiert
    if (req !== this.req) return false;
    const buf = await b.load(name);
    if (!buf || req !== this.req || b.silent) return false; // neuere Szene: deren Aufruf kümmert sich
    const len = buf.duration - 2 * MUSIC_PAD;
    const when = Math.max(b.ctx.currentTime + 0.05, set.start);
    const pos = (((set.offset + when - set.start) % len) + len) % len;
    const src = b.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = MUSIC_PAD;
    src.loopEnd = buf.duration - MUSIC_PAD;
    const g = b.ctx.createGain();
    g.gain.setValueAtTime(0, b.ctx.currentTime);
    const out = b.ctx.createGain(); // eigene Stufe fürs Ausblenden: stört eine laufende Pegel-Änderung nicht
    const trim = MUSIC_LEVEL * (buf.numberOfChannels > 1 ? Math.SQRT2 : 1);
    glide(g.gain, gain * trim, when, fade, 0);
    src.connect(g).connect(out).connect(b.bus.bed);
    src.start(when, MUSIC_PAD + pos);
    this.voices.set(name, { src, gain: g, out, when, trim, target: gain });
    b.note('music', name);
    return true;
  }

  // Pegel nur bei Änderung nachführen (dieselbe Szene kommt bei jedem Neuzeichnen wieder).
  // Hat der Stem noch nicht begonnen, blendet er auch mit neuem Pegel ab 0 ein.
  level(v, gain, fade) {
    if (v.target === gain) return;
    v.target = gain;
    const now = this.board.ctx.currentTime;
    if (v.when > now) glide(v.gain.gain, gain * v.trim, v.when, fade, 0);
    else glide(v.gain.gain, gain * v.trim, now, fade);
  }

  // end: Zeitpunkt (s), an dem der Stem verstummt sein soll; ohne end sofort ausblenden.
  stopVoice(name, v, fade, end) {
    const now = this.board.ctx.currentTime;
    this.voices.delete(name);
    if (v.when >= now) { try { v.src.stop(now); } catch { /* schon beendet */ } return; } // noch nicht begonnen: nie hörbar
    this.leaving.add(v);
    v.src.onended = () => this.leaving.delete(v);
    const from = end === undefined ? now : Math.max(now, end - fade);
    this.fadeAway(v, from, end === undefined ? fade : end - from);
  }

  fadeAway(v, t, secs) {
    glide(v.out.gain, 0, t, secs, t > this.board.ctx.currentTime ? 1 : v.out.gain.value);
    try { v.src.stop(t + secs + 0.1); } catch { /* schon beendet */ }
  }

  stopAll(fade, end) {
    for (const [name, v] of [...this.voices]) this.stopVoice(name, v, fade, end);
  }
}
