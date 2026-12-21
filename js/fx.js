// Effekt-Ebene (Three.js) hinter der Oberfläche: Himmel mit Mond, Wolken, Nebel und Morgenlicht,
// dazu ein Partikel-Pool für Aufdecken, Ereigniskarte und Sieg.
// Liest nur Ereignisse aus fxevents.js, verändert nie den Spielzustand, blockiert nie die Bedienung.
// Qualität: 'aus' | 'sparsam' | 'voll'. Bei „Bewegung reduzieren“ gibt es keine Partikel und nur kurze Überblendungen.

export const QUALITIES = ['aus', 'sparsam', 'voll'];
const CAPACITY = { sparsam: 90, voll: 260 };
const DPR = { sparsam: 1, voll: 1.5 };
const AMBIENT_FPS = 10; // Wolken- und Nebeldrift im Ruhezustand (nur „voll“): langsam genug, schont den Akku

// Zeiten in Sekunden (gleich bei normaler und Zeitlupe-Prüfung über speed)
export const TIMING = {
  night: 2.6, // Abdunkeln, Mond geht auf, Nebel zieht auf
  day: 4.4, // Mond sinkt und verblasst, Sonne geht auf, Morgenrot, Lichtstrahlen, Nebel löst sich
  reveal: 0.25, // Funken, wenn die Karte aufgedeckt ist (Kartendrehung 0,6 s)
};

const PALETTE = {
  night: [0.89, 0.71, 0.35],
  day: [0.94, 0.68, 0.43],
  event: [0.62, 0.52, 0.95],
  dorf: [0.95, 0.78, 0.42],
  werwoelfe: [0.86, 0.2, 0.18],
  verliebte: [0.95, 0.45, 0.65],
  floete: [0.45, 0.7, 0.98],
};

const SKY_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// Ein Vollbild-Shader statt vieler Objekte: billig, skaliert mit der Auflösung (DPR je Qualität).
const SKY_FRAG = /* glsl */ `
precision mediump float;
varying vec2 vUv;
uniform vec2 uRes, uMoonPos;
uniform float uSunX;
uniform float uMoonR, uTime, uNight, uMoon, uDawn, uFog, uDrift, uTintAmt, uDisc, uVeil;
uniform vec3 uTint;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
void main() {
  float aspect = uRes.x / uRes.y;
  vec2 p = vec2(vUv.x * aspect, vUv.y);
  // Mond an einer freien Stelle (von JS aus dem Layout bestimmt); geht beim Abdunkeln ein Stück auf
  float r = uMoonR / uRes.y;
  vec2 moonC = uMoonPos / uRes.y + vec2(0.6, -7.0) * (1.0 - uMoon) * r; // geht unter: sinkt schräg ab
  float d = length(p - moonC);
  float disc = smoothstep(r, r - 0.004, d) * uDisc; // ohne freien Platz nur der Schein
  float crater = smoothstep(0.35, 0.75, fbm((p - moonC) / r * 1.8 + 3.1));
  float limb = 0.72 + 0.28 * sqrt(max(0.0, 1.0 - (d / r) * (d / r))); // Rand dunkler: wirkt rund
  vec3 moonCol = mix(vec3(0.86, 0.81, 0.69), vec3(0.58, 0.54, 0.48), crater * 0.8) * limb;
  moonCol = mix(moonCol, moonCol * uTint * 1.6, uTintAmt * 0.6); // eingefärbt, Krater bleiben sichtbar (Blutmond statt Scheibe)
  float halo = exp(-d / (r * 3.2)) * 0.55 + exp(-d / (r * 9.0)) * 0.18;
  // Mondlicht-Strahlen: radiale Streifen durch Rauschen, langsam drehend
  vec2 dir = p - moonC; float ang = atan(dir.y, dir.x);
  float rays = smoothstep(0.55, 1.0, noise(vec2(ang * 7.0 + uTime * 0.03, 1.0))) * exp(-d / (r * 6.0)) * 0.22;
  // Wolken: zwei Schichten Rauschen, driften nach rechts, Ränder vom Mond beleuchtet
  vec2 cp = p * vec2(1.6, 3.2) + vec2(uDrift * 0.012, 0.0);
  float cloud = smoothstep(0.52, 0.85, fbm(cp + fbm(cp * 0.6 + uDrift * 0.004)));
  cloud *= smoothstep(0.35, 0.75, vUv.y);
  float lit = exp(-d / (r * 5.0));
  vec3 cloudCol = mix(vec3(0.06, 0.08, 0.14), vec3(0.55, 0.52, 0.48), lit * 0.8);
  // Nebel am Boden
  float fogN = fbm(vec2(p.x * 2.4 + uDrift * 0.02, vUv.y * 6.0 - uDrift * 0.005));
  float fog = uFog * smoothstep(0.42, 0.0, vUv.y) * (0.45 + 0.55 * fogN);
  // Morgen: Sonne steigt an einer freien Stelle über den Horizont, warmer Schein und Strahlen
  vec2 sunC = vec2(aspect * uSunX, -0.16 + 0.3 * uDawn);
  vec2 sd = p - sunC; float sl = length(sd); float sang = atan(sd.y, sd.x);
  float sunRays = smoothstep(0.45, 1.0, noise(vec2(sang * 9.0, uTime * 0.05))) * exp(-sl * 1.6);
  float sunDisc = smoothstep(0.075, 0.068, sl);
  float sunHalo = exp(-sl * 7.0) * 0.9 + exp(-sl * 2.2) * 0.35;
  float glow = smoothstep(0.75, 0.0, vUv.y) * (0.6 + 0.4 * exp(-abs(p.x - sunC.x) * 1.2));
  vec3 dawnCol = vec3(0.98, 0.58, 0.32);

  vec3 col = vec3(0.0); float a = 0.0;
  // Nacht-Abdunkelung als Schleier über dem CSS-Hintergrund
  a += uNight * 0.28 * smoothstep(0.0, 1.0, vUv.y);
  // Mond, Halo, Strahlen
  float moonA = uMoon * (1.0 - uVeil); // ausgeblendet, solange ein Dialog offen ist oder er umzieht
  col += moonCol * disc * moonA; a = max(a, disc * moonA);
  vec3 haloCol = mix(vec3(0.75, 0.78, 0.95), uTint, uTintAmt);
  col += haloCol * (halo + rays) * moonA * 0.45; a += (halo + rays) * moonA * 0.28;
  // Wolken (nachts dunkel mit Lichtrand, morgens rosa)
  vec3 cc = mix(cloudCol, vec3(0.75, 0.5, 0.45), uDawn);
  float ca = cloud * mix(0.18, 0.55, uNight) * (1.0 - disc * moonA);
  col = mix(col, cc, ca); a = max(a, ca);
  // Morgenrot und Strahlen
  col += dawnCol * (glow * 0.45 + sunRays * 0.5 + sunHalo * 0.6) * uDawn; a += (glow * 0.34 + sunRays * 0.32 + sunHalo * 0.45) * uDawn;
  col = mix(col, vec3(1.0, 0.86, 0.6), sunDisc * uDawn); a = max(a, sunDisc * uDawn * 0.95);
  // Nebel
  vec3 fogCol = mix(vec3(0.55, 0.6, 0.75), vec3(0.95, 0.75, 0.6), uDawn);
  col = mix(col, fogCol, fog * 0.5); a = max(a, fog * 0.42);
  // Siegesfarbe als leichter Schleier
  col += uTint * uTintAmt * 0.12 * glow; a += uTintAmt * 0.06 * glow;
  a = clamp(a, 0.0, 0.92);
  gl_FragColor = vec4(min(col, vec3(1.0)), a);
}`;

// Partikel: Position im Shader aus Start, Geschwindigkeit und Alter, also kein Rechnen pro Frame in JS.
const PART_VERT = /* glsl */ `
attribute vec3 vel; attribute vec4 meta; attribute vec3 tint;
uniform float uTime, uDpr; uniform vec2 uRes;
varying float vA; varying vec3 vC;
void main() {
  float t = uTime - meta.x; float life = meta.y;
  float k = clamp(t / life, 0.0, 1.0);
  vec3 p = position + vel * t + vec3(sin(t * 2.0 + meta.w * 6.28) * meta.w * 14.0, -0.5 * vel.z * t * t, 0.0);
  vA = (t < 0.0 || t > life) ? 0.0 : smoothstep(0.0, 0.12, k) * (1.0 - smoothstep(0.55, 1.0, k));
  vC = tint;
  gl_PointSize = meta.z * uDpr * (1.0 - 0.4 * k);
  gl_Position = vec4(p.xy / uRes * 2.0 - 1.0, 0.0, 1.0);
}`;
const PART_FRAG = /* glsl */ `
precision mediump float;
varying float vA; varying vec3 vC;
void main() {
  vec2 q = gl_PointCoord - 0.5; float d = length(q);
  float s = smoothstep(0.5, 0.0, d); s *= s;
  if (vA * s < 0.004) discard;
  gl_FragColor = vec4(min(vec3(1.0), vC * (1.2 + 0.8 * s)) * s * vA, s * vA);
}`;

// Inhalte, die der Mond nie verdecken darf (Text, Knöpfe, Bedienelemente, Karte)
const CONTENT = [
  'h1', 'h2', 'h3', 'p', 'button', 'label', 'input', 'select', 'textarea', 'summary', 'li', 'svg', '.flourish',
  '.playbar', '#dots', '#step-card', '.stage-text > *', '#controls', '#end-controls', '#round-list', '[role="status"]',
].join(',');

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export class FxLayer {
  constructor({ quality = 'voll', reduced = false, speed = 1 } = {}) {
    this.quality = QUALITIES.includes(quality) ? quality : 'voll';
    this.reduced = reduced;
    this.speed = speed; // < 1 = Zeitlupe zur Prüfung
    this.T = null; // geladenes three.js
    this.loading = null;
    this.state = { night: 0, moon: 0, dawn: 0, fog: 0, tintAmt: 0, tint: PALETTE.night, disc: 1, hide: 0, swap: 0 }; // ruhiger Ausgangshimmel
    this.moon = null; // aktuelle Mondstelle in CSS-Pixeln { x, y, r, disc } (auch für Tests: window.__fx.moon)
    this.tweens = [];
    this.clock = 0;
    this.last = 0;
    this.raf = 0;
    this.nextAmbient = 0;
    this.cursor = 0;
    this.alive = 0; // Zeitpunkt, bis zu dem Partikel sichtbar sind
    this.failed = false;
    this.scale = 1; // sinkt automatisch, wenn das Gerät die Bilder nicht schafft
    this.slow = 0; // gleitender Schnitt der Bildzeit (ms)
    this.frames = 0;
    this.onVisible = () => (document.hidden ? this.stop() : this.kick());
  }

  get enabled() {
    return this.quality !== 'aus' && !this.failed;
  }

  async setQuality(q) {
    if (!QUALITIES.includes(q) || q === this.quality) return;
    this.quality = q;
    if (q === 'aus') return this.dispose();
    if (this.renderer) { this.dispose(); await this.ensure(); }
  }

  // three.js erst laden, wenn Effekte wirklich gebraucht werden (Start eines Spiels)
  async ensure() {
    if (!this.enabled) return false;
    if (this.renderer) return true;
    this.loading ??= import('../vendor/three-fx.min.js').then((T) => (this.T = T)).catch(() => null);
    const T = await this.loading;
    this.loading = null;
    if (!T || !this.enabled || this.renderer) return !!this.renderer;
    try {
      this.build(T);
    } catch {
      this.failed = true; // kein WebGL: still ohne Effekte weiter
      this.dispose();
      return false;
    }
    return true;
  }

  build(T) {
    const canvas = document.createElement('canvas');
    canvas.id = 'fx';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.prepend(canvas);
    document.body.classList.add('fx');
    this.canvas = canvas;
    const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'low-power' });
    renderer.setClearColor(0x000000, 0);
    this.renderer = renderer;
    this.scene = new T.Scene();
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.skyMat = new T.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, transparent: true, depthTest: false, depthWrite: false,
      uniforms: {
        uRes: { value: new T.Vector2(1, 1) }, uMoonPos: { value: new T.Vector2(0, 0) }, uMoonR: { value: 30 }, uSunX: { value: 0.85 }, uTime: { value: 0 }, uNight: { value: 1 }, uMoon: { value: 1 }, uDawn: { value: 0 },
        uFog: { value: 0.5 }, uDrift: { value: 0 }, uTintAmt: { value: 0 }, uDisc: { value: 1 }, uVeil: { value: 0 }, uTint: { value: new T.Vector3(...PALETTE.night) },
      },
    });
    this.sky = new T.Mesh(new T.PlaneGeometry(2, 2), this.skyMat);
    this.scene.add(this.sky);
    { // bei „Bewegung reduzieren“ sanfter: halb so viele Partikel, langsamer Drift, aber Himmel wie immer
      const n = Math.round(CAPACITY[this.quality] * (this.reduced ? 0.5 : 1));
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('vel', new T.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('meta', new T.BufferAttribute(new Float32Array(n * 4).fill(-999), 4)); // Start, Dauer, Größe, Wirbel
      g.setAttribute('tint', new T.BufferAttribute(new Float32Array(n * 3), 3));
      this.partMat = new T.ShaderMaterial({
        vertexShader: PART_VERT, fragmentShader: PART_FRAG, transparent: true, depthTest: false, depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uDpr: { value: 1 }, uRes: { value: new T.Vector2(1, 1) } },
      });
      this.points = new T.Points(g, this.partMat);
      this.points.frustumCulled = false;
      this.scene.add(this.points);
    }
    this.resize = () => this.size();
    window.addEventListener('resize', this.resize);
    this.watchLayout();
    window.__fx = this; // für Tests: aktuelle Mondstelle unter window.__fx.moon
    document.addEventListener('visibilitychange', this.onVisible);
    this.size();
    this.apply();
  }

  size() {
    if (!this.renderer) return;
    const w = innerWidth, h = innerHeight;
    const dpr = Math.max(0.5, Math.min(devicePixelRatio || 1, DPR[this.quality] ?? 1) * this.scale);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.skyMat.uniforms.uRes.value.set(w, h);
    if (this.partMat) {
      this.partMat.uniforms.uRes.value.set(w, h);
      this.partMat.uniforms.uDpr.value = dpr;
    }
    this.placeMoon();
    this.kick();
  }

  // Rechtecke aller sichtbaren Inhalte (Text, Knöpfe, Karte) im aktiven Bildschirm.
  // Nur bei Größenänderung, Schrittwechsel und Dialog auf/zu gelesen, nie pro Bild.
  obstacles() {
    const w = innerWidth, h = innerHeight;
    const scope = document.querySelector('.screen.active') ?? document.body;
    const out = [];
    for (const el of scope.querySelectorAll(CONTENT)) {
      if (el.closest('#horizon')) continue;
      const b = el.getBoundingClientRect();
      if (b.width < 1 || b.height < 1 || b.right < 0 || b.bottom < 0 || b.left > w || b.top > h) continue;
      out.push(b);
    }
    return out;
  }

  // Freie Stelle für den Mond suchen: Kandidaten im oberen Teil gegen die Rechtecke der Inhalte prüfen.
  // Gibt es keine, bleibt nur der Schein am oberen Rand (ohne Mondscheibe).
  placeMoon() {
    if (!this.skyMat) return;
    const w = innerWidth, h = innerHeight;
    const r = Math.max(14, Math.min(60, Math.min(w, h) * 0.045));
    const gap = Math.max(10, r * 0.5); // Abstand der Scheibe zu jedem Inhalt
    const rects = this.obstacles();
    const clear = (x, y, rad) => rects.every((b) => {
      const dx = Math.max(b.left - x, 0, x - b.right), dy = Math.max(b.top - y, 0, y - b.bottom);
      return dx * dx + dy * dy > rad * rad;
    });
    const fits = (x, y) => x - r >= gap && x + r <= w - gap && y - r >= gap && y <= h * 0.55 && clear(x, y, r + gap);
    let pick = null;
    const cur = this.moon;
    if (cur?.disc && Math.abs(cur.r - r) < 1 && fits(cur.x, cur.y)) pick = [cur.x, cur.y]; // nicht unnötig umziehen
    else {
      // bevorzugt hoch oben und etwas rechts der Mitte
      const step = Math.max(12, r * 0.6);
      let best = Infinity;
      for (let y = r + gap; y <= h * 0.55; y += step) {
        for (let x = r + gap; x <= w - r - gap; x += step) {
          const score = y / h + Math.abs(x / w - 0.68) * 0.6;
          if (score < best && fits(x, y)) { best = score; pick = [x, y]; }
        }
      }
    }
    const big = Math.max(30, r * 1.4);
    const next = pick ? { x: pick[0], y: pick[1], r, disc: true } : { x: w * 0.72, y: -big * 1.1, r: big, disc: false };
    this.setMoon(next);
    // Sonne: über dem Horizont dort aufgehen lassen, wo unten am wenigsten Inhalt liegt
    const sx = [0.86, 0.14, 0.5, 0.7, 0.3].find((f) => [0.72, 0.6].every((fy) => clear(f * w, fy * h, 1)));
    this.skyMat.uniforms.uSunX.value = sx ?? 0.86;
  }

  // Platzieren erst, wenn die Oberfläche fertig aufgebaut ist (vor dem nächsten Bild, einmal je Bild)
  schedulePlace() {
    if (this.placing || !this.skyMat) return;
    this.placing = requestAnimationFrame(() => { this.placing = 0; this.placeMoon(); });
  }

  // Mond an die neue Stelle setzen; ist er gerade zu sehen, kurz aus- und an der neuen Stelle wieder einblenden
  setMoon(next) {
    const cur = this.moon;
    const same = cur && cur.disc === next.disc && Math.hypot(cur.x - next.x, cur.y - next.y) < 2 && Math.abs(cur.r - next.r) < 1;
    if (same) return;
    const shown = cur && this.state.moon > 0.05 && this.state.hide < 0.5;
    const commit = () => {
      this.moon = next;
      const u = this.skyMat?.uniforms;
      if (!u) return;
      u.uMoonPos.value.set(next.x, innerHeight - next.y);
      u.uMoonR.value = next.r;
      this.state.disc = next.disc ? 1 : 0;
      if (this.canvas) this.canvas.dataset.moon = `${Math.round(next.x)},${Math.round(next.y)},${Math.round(next.r)},${next.disc ? 'disc' : 'glow'}`;
    };
    if (!shown) { this.tweens = this.tweens.filter((t) => t.key !== 'swap'); this.state.swap = 0; commit(); return; }
    this.moon = next; // Ziel gilt sofort (für Tests und erneutes Platzieren), gezeichnet wird nach dem Ausblenden
    this.tween('swap', 1, 0.25, 0, () => { commit(); this.tween('swap', 0, 0.4); });
    this.kick();
  }

  // Dialoge und Bildschirmwechsel beobachten: offener Dialog blendet den Mond aus, danach neu platzieren
  watchLayout() {
    const onDialog = () => {
      const open = !!document.querySelector('dialog[open]');
      if (!open) this.schedulePlace();
      this.tween('hide', open ? 1 : 0, this.reduced ? 0.15 : 0.35);
      this.kick();
    };
    this.observer = new MutationObserver((list) => {
      if (list.some((m) => m.target.tagName === 'DIALOG')) onDialog();
      else if (list.some((m) => m.target.classList?.contains('screen'))) this.schedulePlace();
    });
    this.observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
    for (const el of document.querySelectorAll('.screen')) this.observer.observe(el, { attributes: true, attributeFilter: ['class'] });
    // Inhalt wächst oder schrumpft ohne Schrittwechsel (Stumm-Hinweis, Abhaken, Formular): Karte rückt, Mond prüft neu
    if (typeof ResizeObserver === 'function') {
      this.sizes = new ResizeObserver(() => this.schedulePlace());
      for (const el of document.querySelectorAll('.screen, .stage-text, .playbar, #step-card, #controls, #end-controls, #round-list')) this.sizes.observe(el);
    }
    this.state.hide = document.querySelector('dialog[open]') ? 1 : 0;
    this.state.swap = 0;
  }

  // --- Ereignisse --------------------------------------------------------
  // rect: Bildschirm-Rechteck der Schrittkarte (für Funken); optional.
  async handle(events, rect) {
    if (!events.length) { if (this.renderer) this.schedulePlace(); return; } // Schrittwechsel: Inhalt kann sich verschoben haben
    if (!(await this.ensure())) return;
    this.placeMoon(); // sofort, damit der Mond gleich an der richtigen Stelle aufgeht
    this.schedulePlace(); // und nach dem Aufbau der Oberfläche noch einmal prüfen
    for (const e of events) {
      if (e.type === 'night') this.toNight(e.instant);
      else if (e.type === 'day') this.toDay(e.instant);
      else if (e.type === 'reveal') this.burst(rect, PALETTE[document.body.classList.contains('day') ? 'day' : 'night'], 26, TIMING.reveal);
      else if (e.type === 'event-card') { this.ring(rect, PALETTE.event, 40); this.tintTo(PALETTE.event, 0.45, 1.2); }
      else if (e.type === 'victory') this.victory(e.winner, rect);
    }
    this.kick();
  }

  dur(secs) {
    return secs;
  }

  tween(key, to, secs, delay = 0, done = null) {
    this.tweens = this.tweens.filter((t) => t.key !== key); // unterbrochene Übergänge laufen vom aktuellen Wert weiter
    const from = this.state[key];
    if (secs <= 0) { this.state[key] = to; done?.(); return; }
    this.tweens.push({ key, from, to, start: this.clock + delay, secs, done });
  }

  tintTo(color, amt, secs) {
    if (color) this.state.tint = color;
    this.tween('tintAmt', amt, this.dur(secs));
  }

  toNight(instant) {
    const d = instant ? 0 : this.dur(TIMING.night);
    this.tween('night', 1, d);
    this.tween('moon', 1, d * 0.9, instant ? 0 : d * 0.1);
    this.tween('dawn', 0, d * 0.6);
    this.tween('fog', 0.55, d);
    this.tintTo(PALETTE.night, 0, d ? 1 : 0);
  }

  toDay(instant) {
    const d = instant ? 0 : this.dur(TIMING.day);
    this.tween('moon', 0, d * 0.55);
    this.tween('night', 0, d * 0.7, instant ? 0 : d * 0.3);
    this.tween('fog', 0.08, d);
    this.tintTo(PALETTE.day, 0, d ? 1 : 0);
    // Morgenrot schwillt an und klingt auf einen leichten Rest ab
    if (instant) this.tween('dawn', 0.35, d);
    else {
      this.tween('dawn', 1, d * 0.55, d * 0.2);
      this.tweens.push({ key: 'dawn', from: 1, to: 0.3, start: this.clock + d * 0.95, secs: d * 1.2 });
    }
  }

  victory(winner, rect) {
    const c = PALETTE[winner] ?? PALETTE.dorf;
    const d = this.dur(2.4);
    if (winner === 'dorf') { this.toDay(false); this.tintTo(c, 0.25, 2); } else {
      this.tween('night', 1, d);
      this.tween('moon', 1, d);
      this.tween('dawn', 0, d);
      this.tintTo(c, winner === 'werwoelfe' ? 0.85 : 0.6, 2.4); // Werwölfe: Blutmond
    }
    this.burst(rect, c, 50, 0.4, 1.6);
    // eigenes Finale je Partei
    if (winner === 'werwoelfe') this.embers(c, 70, 5, 1); // Glut steigt auf
    else if (winner === 'dorf') this.embers([1, 0.86, 0.55], 50, 5, 0.6); // Sonnenstaub
    else if (winner === 'verliebte') { this.heart(rect, c, 56, 0.9); this.embers([1, 0.7, 0.8], 30, 5, 0.5); }
    else if (winner === 'floete') this.spiral(rect, c, 70, 0.8);
  }

  // Funken, die über Sekunden vom unteren Rand aufsteigen (Glut, Sonnenstaub, Blüten)
  embers(color, n, secs, speed = 1) {
    if (!this.points) return;
    n = Math.round(n * (this.quality === 'voll' ? 1 : 0.4));
    const w = innerWidth, h = innerHeight;
    for (let k = 0; k < n; k++) {
      this.spawn(Math.random() * w, h + 10, (Math.random() - 0.5) * 30, -(60 + Math.random() * 90) * speed, -8, 3 + Math.random() * 2.5, 6 + Math.random() * 10, 0.4 + Math.random() * 0.6, color, Math.random() * secs);
    }
  }

  // Herzlinie um die Karte (Verliebte)
  heart(rect, color, n, delay = 0) {
    if (!this.points) return;
    n = Math.round(n * (this.quality === 'voll' ? 1 : 0.5));
    const [cx, cy, w] = this.center(rect);
    const s = (w * 0.75) / 32;
    for (let k = 0; k < n; k++) {
      const t = (k / n) * Math.PI * 2;
      const x = 16 * Math.sin(t) ** 3, y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      this.spawn(cx + x * s, cy + y * s, x * 0.8, y * 0.8 - 10, -6, 2.6 + Math.random(), 9 + Math.random() * 8, 0.2, color, delay + (k / n) * 0.8);
    }
  }

  // Spirale aus Funken, die sich wie eine Melodie ausbreitet (Flötenspieler)
  spiral(rect, color, n, delay = 0) {
    if (!this.points) return;
    n = Math.round(n * (this.quality === 'voll' ? 1 : 0.5));
    const [cx, cy, w] = this.center(rect);
    for (let k = 0; k < n; k++) {
      const a = k * 0.42, r = 20 + k * (w * 0.9) / n;
      this.spawn(cx + Math.cos(a) * r, cy + Math.sin(a) * r, -Math.sin(a) * 50, Math.cos(a) * 50 - 25, -10, 2.4 + Math.random(), 7 + Math.random() * 9, 0.9, color, delay + k * 0.03);
    }
  }

  // --- Partikel (fester Pool, Ringpuffer) ----------------------------------
  spawn(x, y, vx, vy, g, life, size, swirl, color, delay) {
    if (!this.points) return;
    const geo = this.points.geometry;
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % geo.attributes.meta.count;
    const H = innerHeight;
    geo.attributes.position.setXYZ(i, x, H - y, 0);
    geo.attributes.vel.setXYZ(i, vx, -vy, g);
    geo.attributes.meta.setXYZW(i, this.clock + delay, life, size, swirl);
    geo.attributes.tint.setXYZ(i, ...color);
    for (const k of ['position', 'vel', 'meta', 'tint']) geo.attributes[k].needsUpdate = true;
    this.alive = Math.max(this.alive, this.clock + delay + life);
  }

  center(rect) {
    if (rect && rect.width) return [rect.left + rect.width / 2, rect.top + rect.height / 2, rect.width, rect.height];
    return [innerWidth / 2, innerHeight * 0.4, 200, 280];
  }

  burst(rect, color, n, delay = 0, power = 1) {
    if (!this.points) return;
    n = Math.round(n * (this.quality === 'voll' ? 1 : 0.4));
    const [cx, cy, w, h] = this.center(rect);
    for (let k = 0; k < n; k++) {
      // vom Kartenrand nach außen und leicht nach oben
      const a = Math.random() * Math.PI * 2;
      const ex = cx + Math.cos(a) * w * 0.5, ey = cy + Math.sin(a) * h * 0.5;
      const sp = (30 + Math.random() * 70) * power;
      this.spawn(ex, ey, Math.cos(a) * sp, Math.sin(a) * sp - 40 * power, -25, 1.2 + Math.random() * 1.2, 8 + Math.random() * 12, Math.random(), color, delay + Math.random() * 0.15);
    }
  }

  ring(rect, color, n) {
    if (!this.points) return;
    n = Math.round(n * (this.quality === 'voll' ? 1 : 0.4));
    const [cx, cy, w, h] = this.center(rect);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const rx = w * 0.55, ry = h * 0.6;
      this.spawn(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, -Math.sin(a) * 40, Math.cos(a) * 40 - 20, 0, 2.2 + Math.random(), 7 + Math.random() * 9, 0.6, color, Math.random() * 0.4);
    }
  }

  // --- Schleife: nur aktiv, solange etwas läuft; Ruhezustand gedrosselt ---
  kick() {
    if (!this.renderer || this.raf || document.hidden) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  // Langsames Gerät: Auflösung der Effekte schrittweise senken (nur Optik, nie die Spiellogik)
  adapt(ms) {
    if (!this.wasBusy || ms > 250) return; // nur laufende Übergänge zählen, keine Ruhe-Bilder oder Pausen
    this.slow = this.frames ? this.slow * 0.9 + ms * 0.1 : ms;
    if (++this.frames < 30 || this.slow < 40 || this.scale <= 0.5) return;
    this.scale = Math.max(0.5, this.scale * 0.75);
    this.frames = 0;
    this.size();
  }

  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  frame(now) {
    this.raf = 0;
    if (!this.renderer) return;
    const real = now - this.last;
    const dt = Math.min(0.1, real / 1000) * this.speed;
    this.last = now;
    this.adapt(real);
    this.clock += dt;
    const finished = [];
    this.tweens = this.tweens.filter((t) => {
      const k = (this.clock - t.start) / t.secs;
      if (k < 0) return true;
      this.state[t.key] = t.from + (t.to - t.from) * ease(Math.min(1, k));
      if (k >= 1) finished.push(t);
      return k < 1;
    });
    for (const t of finished) t.done?.();
    this.apply();
    this.renderer.render(this.scene, this.camera);
    const busy = this.tweens.length > 0 || this.clock < this.alive;
    this.wasBusy = busy;
    if (busy) this.raf = requestAnimationFrame((t) => this.frame(t));
    else if (this.quality === 'voll') {
      // Ruhe: Wolken und Nebel driften mit wenigen Bildern pro Sekunde weiter
      this.idle = setTimeout(() => { this.idle = 0; this.kick(); }, 1000 / AMBIENT_FPS);
    }
  }

  apply() {
    const u = this.skyMat.uniforms;
    const s = this.state;
    u.uNight.value = s.night;
    u.uMoon.value = s.moon;
    u.uDawn.value = s.dawn;
    u.uFog.value = s.fog;
    u.uTintAmt.value = s.tintAmt;
    u.uDisc.value = s.disc;
    u.uVeil.value = Math.max(s.hide, s.swap);
    u.uTint.value.set(...s.tint);
    u.uTime.value = this.clock;
    u.uDrift.value = this.reduced ? this.clock * 0.4 : this.clock;
    if (this.partMat) this.partMat.uniforms.uTime.value = this.clock;
  }

  // Alles freigeben (Qualität „aus“, kein WebGL, Seite verlassen)
  dispose() {
    this.stop();
    clearTimeout(this.idle);
    this.idle = 0;
    this.tweens = [];
    if (this.resize) window.removeEventListener('resize', this.resize);
    this.observer?.disconnect();
    this.sizes?.disconnect();
    this.sizes = null;
    cancelAnimationFrame(this.placing);
    this.placing = 0;
    this.observer = null;
    this.moon = null;
    if (window.__fx === this) delete window.__fx;
    document.removeEventListener('visibilitychange', this.onVisible);
    this.sky?.geometry.dispose();
    this.skyMat?.dispose();
    this.points?.geometry.dispose();
    this.partMat?.dispose();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss?.();
    this.canvas?.remove();
    document.body.classList.remove('fx');
    this.renderer = this.scene = this.sky = this.skyMat = this.points = this.partMat = this.canvas = null;
  }
}
