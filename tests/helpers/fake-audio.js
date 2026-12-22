// Kleiner Ersatz für Web Audio in Node: zeichnet AudioParam-Ereignisse auf und rechnet den Wert zu jeder Zeit aus.
// Nur so viel, wie js/audio.js braucht. Keine echte Klangberechnung.
export class FakeParam {
  constructor(ctx, v = 1) { this.ctx = ctx; this.base = v; this.events = []; }
  get value() { return this.at(this.ctx.currentTime); }
  set value(v) { this.base = v; this.events = []; }
  setValueAtTime(v, t) { return this.add({ type: 'set', v, t }); }
  linearRampToValueAtTime(v, t) { return this.add({ type: 'ramp', v, t }); }
  cancelScheduledValues(t) { this.events = this.events.filter((e) => e.t < t); return this; }
  add(e) { this.events.push(e); this.events.sort((a, b) => a.t - b.t); return this; }
  // Wert zur Zeit t (Sprünge und lineare Rampen wie in Web Audio)
  at(t) {
    let v = this.base;
    let t0 = 0;
    for (const e of this.events) {
      if (e.t <= t) { v = e.v; t0 = e.t; continue; }
      if (e.type === 'ramp') return v + (e.v - v) * ((t - t0) / (e.t - t0));
      break;
    }
    return v;
  }
}

class FakeNode {
  constructor(ctx) { this.ctx = ctx; this.outputs = []; }
  connect(n) { this.outputs.push(n); return n; }
  disconnect() { this.outputs = []; }
}

export class FakeBuffer {
  // tail: bis hierhin (s) ist das Signal hörbar (0,5), danach Stille
  constructor({ duration = 1, channels = 1, sampleRate = 8000, tail = duration } = {}) {
    this.duration = duration;
    this.numberOfChannels = channels;
    this.sampleRate = sampleRate;
    this.length = Math.round(duration * sampleRate);
    this.tailAt = tail;
    this.data = null;
  }
  getChannelData() {
    if (!this.data) {
      this.data = new Float32Array(this.length);
      this.data.fill(0.5, 0, Math.round(this.tailAt * this.sampleRate));
    }
    return this.data;
  }
}

export class FakeSource extends FakeNode {
  constructor(ctx) {
    super(ctx);
    this.buffer = null;
    this.loop = false;
    this.playbackRate = new FakeParam(ctx, 1);
    this.onended = null;
    this.startedAt = null;
    this.offset = 0;
    this.stopAt = null;
  }
  start(when = 0, offset = 0) { this.startedAt = Math.max(when, this.ctx.currentTime); this.offset = offset; this.ctx.started.push(this); }
  stop(when = 0) { this.stopAt = Math.max(when, this.ctx.currentTime); }
  get name() { return this.buffer?.name ?? null; }
  end() { this.stopAt ??= this.ctx.currentTime; this.onended?.(); }
}

export class FakeCtx {
  constructor() {
    this.currentTime = 0;
    this.state = 'running';
    this.sampleRate = 8000;
    this.outputLatency = 0;
    this.destination = new FakeNode(this);
    this.started = [];
    this.listeners = {};
  }
  createGain() { const n = new FakeNode(this); n.gain = new FakeParam(this, 1); return n; }
  createStereoPanner() { const n = new FakeNode(this); n.pan = new FakeParam(this, 0); return n; }
  createBiquadFilter() {
    const n = new FakeNode(this);
    n.type = 'lowpass';
    n.frequency = new FakeParam(this, 350);
    n.Q = new FakeParam(this, 1);
    n.gain = new FakeParam(this, 0);
    return n;
  }
  createBufferSource() { return new FakeSource(this); }
  createBuffer(ch, len, sr) { return new FakeBuffer({ duration: len / sr, channels: ch, sampleRate: sr }); }
  decodeAudioData(data) { return Promise.resolve(Object.assign(new FakeBuffer(data.__spec), { name: data.__name })); }
  resume() { return this.setState('running'); }
  suspend() { return this.setState('suspended'); }
  setState(s) {
    if (this.state !== s) { this.state = s; for (const f of this.listeners.statechange ?? []) f(); }
    return Promise.resolve();
  }
  addEventListener(type, f) { (this.listeners[type] ??= []).push(f); }
  advance(dt) { this.currentTime += dt; }
}

// Installiert den Ersatz global. files: Name → { duration, channels, tail }; fehlende Namen antworten mit 404.
// hold(name) hält das Laden einer Datei an, bis die zurückgegebene Funktion aufgerufen wird.
export function installFakeAudio(files = {}) {
  const ctxs = [];
  const fetched = [];
  const gates = new Map();
  class Ctx extends FakeCtx { constructor() { super(); ctxs.push(this); } }
  globalThis.window = { AudioContext: Ctx };
  globalThis.fetch = async (url) => {
    const name = String(url).split('/').pop().replace(/\.mp3$/, '');
    fetched.push(name);
    if (gates.has(name)) await gates.get(name);
    const spec = files[name];
    if (!spec) return { ok: false, status: 404 };
    return { ok: true, arrayBuffer: async () => ({ __name: name, __spec: spec }) };
  };
  const hold = (name) => {
    let release;
    gates.set(name, new Promise((r) => { release = r; }));
    return () => { gates.delete(name); release(); };
  };
  return { ctxs, fetched, hold };
}

// Wartet, bis alle anstehenden Promise-Fortsetzungen gelaufen sind (setImmediate wird von mock.timers nicht ersetzt).
export const flush = () => new Promise((r) => setImmediate(r));
