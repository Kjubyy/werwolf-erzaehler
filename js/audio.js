// Effekt-Sounds und Atmo-Schleifen über Web Audio.
// play() liefert false, wenn die Datei fehlt oder nicht dekodiert werden kann. Der Ablauf läuft dann ohne Ton weiter.
const FADE = 2; // Sekunden Überblendung zwischen Atmo-Schleifen
const ATMO_LEVEL = 0.5; // Atmo-Pegel relativ zur Hauptlautstärke

export class SoundBoard {
  constructor(base = 'sounds/') {
    this.base = base;
    this.ctx = null;
    this.master = null;
    this.volume = 0.8;
    this.buffers = new Map();
    this.fx = null;
    this.fxGen = 0;
    this.atmoReq = 0;
    this.atmoName = null;
    this.atmoNode = null;
    this.onPlaying = null; // Rückmeldung: Effekt läuft (true) / ist zu Ende (false)
    this.lastFail = null; // 'blocked' (Browser sperrt Ton) oder 'missing' (Datei fehlt)
  }

  // Muss aus einer Nutzergeste (Tippen) heraus aufgerufen werden, sonst blockiert der Browser den Ton.
  async unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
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

  async play(name) {
    if (!this.ctx || !name) return false;
    this.stopFx();
    const gen = this.fxGen;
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
      this.onPlaying?.(false);
    };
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
    if (had) this.onPlaying?.(false);
  }

  async atmo(name) {
    if (!this.ctx || name === this.atmoName) return;
    this.atmoName = name;
    const req = ++this.atmoReq;
    this.fadeOut();
    const buf = await this.load(name);
    if (!buf || req !== this.atmoReq) return;
    this.fadeOut();
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = this.ctx.createGain();
    const t = this.ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(ATMO_LEVEL, t + FADE);
    src.connect(gain).connect(this.master);
    src.start();
    this.atmoNode = { src, gain };
  }

  fadeOut() {
    if (!this.atmoNode) return;
    const { src, gain } = this.atmoNode;
    const t = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + FADE);
    src.stop(t + FADE);
    this.atmoNode = null;
  }

  stopAtmo() {
    this.atmoName = null;
    this.atmoReq++;
    this.fadeOut();
  }
}
