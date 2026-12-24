// Effekt-Ebene (Three.js) hinter der Oberfläche: dieselbe Düsterwald-Szene wie das Titelbild (title-scene.js),
// im Spielmodus ruhiger und mit dem Dorf klein am unteren Rand. Dazu Tag und Nacht (Mond geht unter, Sonne auf),
// der lebendige Hintergrund aus living.js (Mondlauf, Wetter, erlöschende Fenster, Himmel je Schritt)
// und ein Partikel-Pool für Aufdecken, Ereigniskarte und Sieg.
// Liest nur Ereignisse aus fxevents.js und den Zustand aus living.js, verändert nie den Spielzustand.
// Qualität: 'aus' | 'sparsam' | 'voll'. „Bewegung reduzieren“: halb so großer Partikelvorrat, Szene als Standbild,
// außer der Nutzer hat ausdrücklich „Voll“ gewählt (standsStill).
import { SCENE_VERT, sceneFrag, FLY_VERT, FLY_FRAG, fireflyData, fireflyDensity, FOCUS, adaptScale, adaptState, IDLE_MS, IDLE_FPS, planFor, standsStill, shootingStar, starUniform } from './title-scene.js';
export { adaptScale, adaptState }; // Tests prüfen die Anpassung über fx.js

export const QUALITIES = ['aus', 'sparsam', 'voll'];
const CAPACITY = { sparsam: 90, voll: 260 };
const DPR = { sparsam: 1, voll: 1.5 };
export const GAME_FPS = { sparsam: 20, voll: 30 }; // Szene läuft eine Stunde und länger: Bildrate gedeckelt
const FIREFLIES = { sparsam: 8, voll: 22 };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Größe der Landschaft im Spiel (Bildhöhen je Szeneneinheit): Dorf so hoch wie der SVG-Horizont
// (18,33vw, höchstens 22vh; quer auf dem Handy 14vh), Kirchturm bleibt unter dem Text.
export function gameScale(w, h) {
  const short = h <= 540 && w > h; // Handy quer: Text reicht weit nach unten, Dorf flacher
  const px = Math.min(0.1833 * w, (short ? 0.14 : 0.22) * h);
  return clamp(px / Math.max(1, h) / 0.3, 0.22, 0.72);
}

// Bevorzugte Mondstelle entlang der Bahn (Anteile von Breite und Höhe): Runde 1 tief rechts, dann höher und nach links
export function arcTarget(arc) {
  const a = clamp(Number.isFinite(arc) ? arc : 0.35, 0, 1);
  return { x: 0.8 - a * 0.55, y: 0.3 - Math.sin(a * Math.PI) * 0.24 };
}

// Abstand bis zum nächsten Bild in ms: 0 = nächster Bildschirmtakt, null = Schleife ruht bis kick().
// Funken flüssig; Übergänge im Takt der Stufe, bis sie im Endzustand sind; ohne Übergang ruht die Schleife unter offenem
// Dialog, bei „Bewegung reduzieren“ und bei „sparsam“ (Standbild); „voll“ fällt nach 15 s Ruhe auf 12 Bilder/s,
// außer bei Regen (rain): mit 12 Bildern/s springen die Striche (≈ 35 px je Bild).
export function frameGap({ quality, sparks = false, busy = false, idle = 0, rain = false, dialog = false, reduced = false }) {
  if (sparks) return 0;
  const fps = GAME_FPS[quality] ?? 20;
  if (busy) return 1000 / fps;
  if (dialog || reduced || quality === 'sparsam') return null; // Standbild: Dialog, „Bewegung reduzieren“, „sparsam“
  return idle >= IDLE_MS && !rain ? 1000 / IDLE_FPS : 1000 / fps;
}

// Sonne: eine freie Stelle suchen, an der die Scheibe samt hellem Hof keinen Inhalt berührt (Rechtecke in
// CSS-Pixeln). So nah über dem Horizont wie möglich, sonst höher; auf schmalen Geräten kleiner.
// keep: die bisherige Stelle, damit die Sonne nicht unnötig umzieht.
// Ergebnis in Szenenkoordinaten (x ab Bildmitte, y ab unterem Rand, alles in Bildhöhen); rise: Weg beim
// Aufgehen – von hinter den Hügeln, wenn darunter nichts liegt, sonst nur ein kurzes Stück innerhalb der freien
// Stelle. disc false: keine Scheibe, Morgenrot und Strahlen bleiben gedämpft (title-scene.js).
export function sunSpot(rects, w, h, scale, keep = null) {
  const rad = Math.min(0.055 * h, 0.06 * w);
  const reach = rad * 1.6;
  const low = h * (1 - (0.06 + 0.3 * scale)); // Horizonthöhe: tiefer verdecken die Hügel die Scheibe
  // ganz im Bild (eine mitgegebene Stelle kann nach Drehen oder Verkleinern außerhalb liegen)
  const clear = (x, y) => x >= rad && x <= w - rad && y >= reach && y <= low + 0.5 && rects.every((b) => {
    const dx = Math.max(b.left - x, 0, x - b.right), dy = Math.max(b.top - y, 0, y - b.bottom);
    return dx * dx + dy * dy > reach * reach;
  });
  const spot = (x, y, disc) => {
    const open = rects.every((b) => b.right < x - rad || b.left > x + rad || b.bottom < y - rad);
    const sy = 1 - y / h;
    return { x: (x / w - 0.5) * (w / h), y: sy, r: rad / h, rise: open ? sy + 0.1 : (0.6 * rad) / h, disc };
  };
  if (keep?.disc) {
    const x = w / 2 + keep.x * h, y = h * (1 - keep.y);
    if (clear(x, y)) return spot(x, y, true);
  }
  for (let y = low; y >= reach; y -= 8) {
    const k = [0.86, 0.14, 0.7, 0.3, 0.5, 0.9, 0.1].find((f) => clear(f * w, y)); // 0.9/0.1: neben der Karte
    if (k !== undefined) return spot(k * w, y, true);
  }
  return spot(0.86 * w, low, false);
}

// Zielwerte der Szene aus dem lebendigen Zustand (living.js)
export function livingTargets(l, { quality = 'voll', reduced = false } = {}) {
  return {
    phase: clamp(l?.moonPhase ?? 1, 0, 1),
    rain: l?.weather === 'regen' ? 1 : 0,
    mist: l?.weather === 'nebel' ? 1 : 0,
    gloom: clamp(l?.gloom ?? 0, 0, 1),
    shift: clamp(l?.skyShift ?? 0, -1, 1),
    dark: l?.neumond ? 1 : 0,
    // „sparsam“ und „Bewegung reduzieren“ stehen still: starre Regenstriche sähen wie Kratzer aus, dort regnet es nur
    // als Abdunklung
    rainLines: quality === 'voll' && !reduced ? 1 : 0,
  };
}
// Überblendzeiten der langsamen Änderungen (Sekunden)
const LIVING_SECS = { phase: 4, rain: 6, mist: 6, gloom: 3, shift: 4, dark: 4 };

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
    this.gen = 0; // zählt dispose(): ein ensure(), das über ein dispose() hinweg lädt, baut nicht mehr auf
    this.state = { night: 1, moon: 0, dawn: 0, fog: 0.55, tintAmt: 0, tint: PALETTE.night, disc: 1, hide: 0, swap: 0, sunDisc: 1, sunSwap: 0, // ruhiger Ausgangshimmel
      phase: 1, rain: 0, mist: 0, gloom: 0, shift: 0, dark: 0 };
    this.living = null; // letzter Zustand aus living.js (gilt auch, wenn die Szene erst später entsteht)
    this.livingKey = '';
    this.arc = null; // Mondbahn der aktuellen Runde
    this.sceneTime = 0; // Uhr der Szene (steht bei reduzierter Bewegung)
    this.sun = null; // aktuelle Sonnenstelle (sunSpot)
    this.moon = null; // aktuelle Mondstelle in CSS-Pixeln { x, y, r, disc } (auch für Tests: window.__fx.moon)
    this.tweens = [];
    this.clock = 0;
    this.last = 0;
    this.raf = 0;
    this.timer = 0; // wartender Zeitgeber bis zum nächsten Bild
    this.activeAt = 0; // letzte Änderung (Ereignis, Übergang, Funken, Größe)
    this.dialog = false; // offener Dialog: Standbild
    this.woke = 0; // Wanduhrzeit des letzten Bildaufrufs
    this.cursor = 0;
    this.alive = 0; // Zeitpunkt, bis zu dem Partikel sichtbar sind
    this.failed = false;
    this.scale = 1; // sinkt automatisch, wenn das Gerät die Bilder nicht schafft
    this.ad = adaptState(); // Messwerte der Auflösungs-Anpassung
    this.planned = 0; // geplanter Abstand des laufenden Bildes (0 = nicht messen)
    this.onVisible = () => (document.hidden ? this.stop() : this.kick());
  }

  // Standbild ohne Drift: „Bewegung reduzieren“ ohne ausdrückliche Wahl von „Voll“
  get still() {
    return standsStill(this.quality, this.reduced);
  }

  get enabled() {
    return this.quality !== 'aus' && !this.failed;
  }

  async setQuality(q) {
    if (!QUALITIES.includes(q) || q === this.quality) return;
    this.quality = q;
    this.scale = 1; // neue Stufe, neue Messung
    this.ad = adaptState();
    if (q === 'aus') return this.dispose();
    if (this.renderer) { this.dispose(); await this.ensure(); }
  }

  // three.js erst laden, wenn Effekte wirklich gebraucht werden (Start eines Spiels)
  async ensure() {
    if (!this.enabled) return false;
    if (this.renderer) return true;
    const gen = this.gen;
    this.loading ??= import('../vendor/three-fx.min.js').then((T) => (this.T = T)).catch(() => null);
    const T = await this.loading;
    this.loading = null;
    if (!T || !this.enabled || this.renderer || gen !== this.gen) return !!this.renderer;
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
    const renderer = new T.WebGLRenderer({ canvas, alpha: false, antialias: false, powerPreference: 'low-power' });
    renderer.setClearColor(0x0b1020, 1);
    this.renderer = renderer;
    this.scene = new T.Scene();
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    // Szene: derselbe Shader wie das Titelbild im Spielmodus
    this.skyMat = new T.ShaderMaterial({
      vertexShader: SCENE_VERT, fragmentShader: sceneFrag(true), depthTest: false, depthWrite: false,
      uniforms: {
        uRes: { value: new T.Vector2(1, 1) }, uPtr: { value: new T.Vector2(0, 0) }, uFocus: { value: new T.Vector2(...FOCUS) },
        uMoon: { value: new T.Vector3(0.3, 0.8, 0.04) }, uZoom: { value: new Float32Array([1, 1, 1, 1]) }, uPar: { value: new Float32Array(4) },
        uTime: { value: 0 }, uFog: { value: 1 }, uFade: { value: 0 }, uHalf: { value: 0.5 },
        uScale: { value: 0.5 }, uNight: { value: 1 }, uDawn: { value: 0 }, uSunX: { value: 0.4 }, uSunDisc: { value: 1 }, uSunY: { value: 0.2 }, uSunR: { value: 0.055 }, uSunRise: { value: 0.3 }, uSunA: { value: 1 }, uMoonA: { value: 0 }, uMoonSet: { value: 0 },
        uDisc: { value: 1 }, uPhase: { value: 1 }, uMist: { value: 0 }, uRain: { value: 0 }, uRainLines: { value: 1 }, uGloom: { value: 0 },
        uShift: { value: 0 }, uDark: { value: 0 }, uTintAmt: { value: 0 }, uTint: { value: new T.Vector3(...PALETTE.night) }, uStar: { value: new Float32Array(4) },
      },
    });
    this.sky = new T.Mesh(new T.PlaneGeometry(2, 2), this.skyMat);
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);
    { // Glühwürmchen beim Dorf, nur nachts und ohne Regen
      const { pos, aux } = fireflyData(FIREFLIES[this.quality] ?? 8);
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('aux', new T.BufferAttribute(aux, 3));
      this.flyMat = new T.ShaderMaterial({
        vertexShader: FLY_VERT, fragmentShader: FLY_FRAG, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 }, uDpr: { value: 1 }, uHalf: { value: 0.5 }, uDensity: { value: 1 }, uFade: { value: 1 }, uZoomN: { value: 1 }, uZoomV: { value: 1 },
          uPar: { value: 0 }, uScale: { value: 0.5 }, uPtr: { value: new T.Vector2(0, 0) }, uFocus: { value: new T.Vector2(...FOCUS) },
        },
      });
      this.flies = new T.Points(g, this.flyMat);
      this.flies.frustumCulled = false;
      this.flies.renderOrder = 1;
      this.scene.add(this.flies);
    }
    // gespeicherter lebendiger Zustand gilt sofort (Neuladen, Effekte eingeschaltet): kein Überblenden
    if (this.living) {
      Object.assign(this.state, livingTargets(this.living, { quality: this.quality, reduced: this.still }));
      this.arc = this.living.moonArc;
    }
    { // bei „Bewegung reduzieren“ halb so großer Partikelvorrat (große Effekte fallen kleiner aus); Himmel wie immer, als Standbild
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
      this.points.renderOrder = 2;
      this.scene.add(this.points);
    }
    this.resize = () => this.size();
    window.addEventListener('resize', this.resize);
    this.watchLayout();
    window.__fx = this; // für Tests: aktuelle Mondstelle unter window.__fx.moon
    document.addEventListener('visibilitychange', this.onVisible);
    this.size();
  }

  size() {
    if (!this.renderer) return;
    const w = innerWidth, h = innerHeight;
    const dpr = Math.max(0.5, Math.min(devicePixelRatio || 1, DPR[this.quality] ?? 1) * this.scale);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    const u = this.skyMat.uniforms, f = this.flyMat.uniforms;
    u.uRes.value.set(w * dpr, h * dpr);
    u.uHalf.value = f.uHalf.value = w / h / 2;
    u.uScale.value = f.uScale.value = gameScale(w, h);
    f.uDpr.value = dpr;
    f.uDensity.value = fireflyDensity(w, h);
    if (this.partMat) {
      this.partMat.uniforms.uRes.value.set(w, h);
      this.partMat.uniforms.uDpr.value = dpr;
    }
    this.placeMoon();
    this.activeAt = performance.now();
    this.draw(); // sofort neu zeichnen, kein leeres Bild nach dem Drehen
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

  // Karte und Textspalte über die volle Höhe der Bühne: Dort kann im nächsten Schritt Inhalt stehen (Tipp, Auswahl, Fälle)
  stageColumns() {
    const stage = document.querySelector('#play.active .stage')?.getBoundingClientRect();
    if (!stage) return [];
    return ['#step-card', '.stage-text'].map((sel) => document.querySelector(`#play ${sel}`).getBoundingClientRect())
      .map((b) => ({ left: b.left, right: b.right, top: stage.top, bottom: stage.bottom }));
  }

  // Freie Stelle für den Mond suchen: Kandidaten im oberen Teil gegen die Rechtecke der Inhalte prüfen.
  // Gibt es keine, bleibt nur der Schein am oberen Rand (ohne Mondscheibe).
  placeMoon() {
    if (!this.skyMat) return;
    const w = innerWidth, h = innerHeight;
    const r = Math.max(14, Math.min(60, Math.min(w, h) * 0.045));
    const gap = Math.max(10, r * 0.5); // Abstand der Scheibe zu jedem Inhalt
    const rects = this.obstacles();
    const free = (list, x, y, rad) => list.every((b) => {
      const dx = Math.max(b.left - x, 0, x - b.right), dy = Math.max(b.top - y, 0, y - b.bottom);
      return dx * dx + dy * dy > rad * rad;
    });
    const fits = (x, y) => x - r >= gap && x + r <= w - gap && y - r >= gap && y <= h * 0.55 && free(rects, x, y, r + gap);
    let pick = null;
    const roomy = [...rects, ...this.stageColumns()];
    const calm = (x, y) => fits(x, y) && free(roomy, x, y, r + gap);
    const cur = this.moon;
    const arc = this.arc ?? 0.35;
    if (cur?.disc && Math.abs(cur.r - r) < 1 && this.placedArc === arc && fits(cur.x, cur.y)) pick = [cur.x, cur.y]; // nicht unnötig umziehen
    else {
      // möglichst nah an der Stelle der Mondbahn für diese Runde (living.js), sonst die nächste freie
      // Zuerst eine Stelle, die in jedem Schritt frei bleibt (neben den Spalten der Bühne), dann springt er die ganze Nacht nicht.
      // Gibt es die nicht (Handy), bleibt er innerhalb der Nacht so nah wie möglich an seiner letzten Stelle.
      const t = this.placedArc === arc && this.moonHome ? { x: this.moonHome[0] / w, y: this.moonHome[1] / h } : arcTarget(arc);
      const step = Math.max(12, r * 0.6);
      for (const test of [calm, fits]) {
        let best = Infinity;
        for (let y = r + gap; y <= h * 0.55; y += step) {
          for (let x = r + gap; x <= w - r - gap; x += step) {
            const score = Math.abs(y / h - t.y) + Math.abs(x / w - t.x) * 0.6;
            if (score < best && test(x, y)) { best = score; pick = [x, y]; }
          }
        }
        if (pick) break;
      }
      if (pick) this.moonHome = pick;
    }
    this.placedArc = arc;
    const big = Math.max(30, r * 1.4);
    const next = pick ? { x: pick[0], y: pick[1], r, disc: true } : { x: w * 0.72, y: -big * 1.1, r: big, disc: false };
    this.setMoon(next);
    // Alte Stelle nur halten, solange die Sonne zu sehen ist; sonst so nah am Horizont wie möglich neu suchen
    this.setSun(sunSpot(rects, w, h, gameScale(w, h), this.state.dawn > 0.05 ? this.sun : null));
  }

  // Sonne an die neue Stelle setzen; ist sie gerade zu sehen, wie den Mond kurz aus- und wieder einblenden.
  // Ein kleiner Umzug (unter einem halben Sonnenradius, etwa wenn sich der Text beim Aufbau um ein paar Pixel setzt)
  // blinkt nicht, sondern gleitet: Die neue Stelle ist frei, der Weg ist kürzer als der helle Hof.
  setSun(next) {
    const cur = this.sun;
    const near = (k) => Math.abs(cur[k] - next[k]) < 0.003;
    if (cur && cur.disc === next.disc && near('x') && near('y') && near('r') && near('rise')) return;
    this.sun = next; // Ziel gilt sofort, gezeichnet wird nach dem Ausblenden
    const u = this.skyMat?.uniforms;
    const swapping = this.tweens.some((t) => t.key === 'sunSwap') || this.state.sunSwap > 0;
    if (u && cur?.disc && next.disc && !swapping && this.state.dawn > 0.05 && near('r') && Math.hypot(cur.x - next.x, cur.y - next.y) < 0.5 * cur.r) {
      this.state.sunX = u.uSunX.value;
      this.state.sunY = u.uSunY.value;
      u.uSunRise.value = next.rise;
      this.tween('sunX', next.x, 0.4);
      this.tween('sunY', next.y, 0.4, 0, () => { u.uSunX.value = next.x; u.uSunY.value = next.y; });
      this.kick();
      return;
    }
    this.tweens = this.tweens.filter((t) => t.key !== 'sunX' && t.key !== 'sunY'); // ein laufendes Gleiten endet hier
    const commit = () => {
      if (!u) return;
      u.uSunX.value = next.x;
      u.uSunY.value = next.y;
      u.uSunR.value = next.r;
      u.uSunRise.value = next.rise;
      this.state.sunDisc = next.disc ? 1 : 0;
    };
    if (!cur || this.state.dawn <= 0.05) { this.tweens = this.tweens.filter((t) => t.key !== 'sunSwap'); this.state.sunSwap = 0; commit(); return; }
    this.tween('sunSwap', 1, 0.25, 0, () => { commit(); this.tween('sunSwap', 0, 0.4); });
    this.kick();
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
      const H = innerHeight;
      u.uMoon.value.set((next.x - innerWidth / 2) / H, (H - next.y) / H, next.r / H); // Szenenkoordinaten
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
      this.ad.ignoreUntil = performance.now() + 500;
      const open = !!document.querySelector('dialog[open]');
      this.dialog = open;
      if (!open) this.schedulePlace();
      this.tween('hide', open ? 1 : 0, this.reduced ? 0.15 : 0.35); // läuft noch, danach ruht die Schleife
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
    // Auftritts-Animationen verschieben Inhalte, ohne ihre Größe zu ändern: danach noch einmal messen
    this.settled = (e) => { if (e.target.closest?.('.screen')) this.schedulePlace(); };
    document.addEventListener('animationend', this.settled);
    this.state.hide = document.querySelector('dialog[open]') ? 1 : 0;
    this.dialog = !!document.querySelector('dialog[open]');
    this.state.swap = 0;
  }

  // --- Ereignisse --------------------------------------------------------
  // rect: Bildschirm-Rechteck der Schrittkarte (für Funken); optional.
  async handle(events, rect) {
    this.lastRect = rect; // für Tests: wo Funken und Ring ansetzen
    this.ad.ignoreUntil = performance.now() + 500; // Aufbau der Oberfläche ist kein Messwert
    this.activeAt = performance.now();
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

  // --- Lebendiger Hintergrund (living.js) ---------------------------------
  // Wird bei jedem Rendern aufgerufen: gleicher Zustand kostet nichts. Ohne Szene nur merken.
  setLiving(l) {
    if (!l) return;
    const t = livingTargets(l, { quality: this.quality, reduced: this.still });
    const key = [t.phase, t.rain, t.mist, t.gloom.toFixed(3), t.shift.toFixed(3), t.dark, t.rainLines, l.moonArc].join('|');
    if (key === this.livingKey) return;
    this.livingKey = key;
    this.living = l;
    if (!this.renderer) return; // build() übernimmt ihn sofort
    for (const k of Object.keys(LIVING_SECS)) if (Math.abs(this.state[k] - t[k]) > 1e-4) this.tween(k, t[k], LIVING_SECS[k]);
    this.state.rainLines = t.rainLines;
    if (l.moonArc !== this.arc) {
      // neue Runde: der Mond zieht weiter (meist ist er da gerade untergegangen; sonst kurz aus- und wieder einblenden)
      this.arc = l.moonArc;
      this.schedulePlace();
    }
    this.activeAt = performance.now();
    this.kick();
  }

  // --- Schleife: läuft, solange die Szene sichtbar ist, mit gedeckelter Bildrate ---
  // Schleife anstoßen: zeichnet sofort; ein wartender Zeitgeber wird abgebrochen
  kick() {
    if (!this.renderer || this.raf || document.hidden) return;
    if (this.timer) { clearTimeout(this.timer); this.timer = 0; } else this.last = performance.now();
    this.planned = 0; // außer der Reihe: kein Messwert
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  // nächstes Bild planen: kurz vor Ablauf per Zeitgeber, dann im Bildschirmtakt zeichnen
  schedule(gap) {
    // schon geplant (z. B. kick() aus size(), wenn adaptScale die Auflösung ändert): keine zweite Schleife anlegen
    if (this.raf || this.timer || gap === null || !this.renderer || document.hidden) return;
    this.planned = planFor(gap, GAME_FPS[this.quality] ?? 20); // Maßstab für die Auflösungs-Anpassung (Leerlauf zählt nicht)
    const wait = gap - (performance.now() - this.woke) - 4; // Wanduhr gegen Wanduhr, siehe frame()
    // kein Zeitgeber, wenn das nächste Bild ohnehin beim nächsten Takt fällig ist (z. B. „voll“ im Titel: 60 Bilder/s)
    if (wait <= 0) { this.raf = requestAnimationFrame((t) => this.frame(t)); return; }
    this.timer = setTimeout(() => { this.timer = 0; this.raf = requestAnimationFrame((t) => this.frame(t)); }, wait);
  }

  // Sternschnuppe des Augenblicks: nur nachts, nur bei „voll“ („sparsam“ ruht, sie bliebe als Strich stehen)
  star() {
    return this.quality === 'voll' && !this.still && !this.dialog && this.state.night > 0.9 ? shootingStar(this.sceneTime) : null;
  }

  gap(now = performance.now()) {
    return frameGap({
      quality: this.quality, sparks: this.clock < this.alive, busy: this.tweens.length > 0,
      idle: this.star() ? 0 : now - this.activeAt, rain: this.state.rain > 0.01, dialog: this.dialog, reduced: this.still,
    });
  }

  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    clearTimeout(this.timer);
    this.raf = this.timer = 0;
  }

  frame(now) {
    this.raf = 0;
    // Aufwachzeit nach Wanduhr: der rAF-Zeitstempel kann deutlich vor dem Aufruf liegen (gemessen bis 13 ms)
    this.woke = performance.now();
    if (!this.renderer || document.hidden) return;
    // Außerhalb des Spiels nicht zeichnen und nicht nachsehen: das nächste handle() stößt wieder an
    if (!document.getElementById('play')?.classList.contains('active')) return;
    const real = now - this.last;
    const dt = Math.min(0.1, real / 1000) * this.speed;
    this.last = now;
    const s = adaptScale(this.ad, real, this.planned, now);
    if (s !== this.scale) { this.scale = s; this.size(); }
    this.clock += dt;
    if (!this.still) this.sceneTime += dt; // Standbild: Wolken, Nebel und Funkeln stehen still
    const finished = [];
    this.tweens = this.tweens.filter((t) => {
      const k = (this.clock - t.start) / t.secs;
      if (k < 0) return true;
      this.state[t.key] = t.from + (t.to - t.from) * ease(Math.min(1, k));
      if (k >= 1) finished.push(t);
      return k < 1;
    });
    for (const t of finished) t.done?.();
    if (this.tweens.length || this.clock < this.alive) this.activeAt = now;
    this.draw();
    this.schedule(this.gap(now));
  }

  draw() {
    if (!this.renderer) return;
    this.apply();
    // Nur zeichnen, was man sieht: Partikel nur mit lebenden Funken, Glühwürmchen nur in trockenen Nächten
    if (this.points) this.points.visible = this.clock < this.alive;
    this.flies.visible = this.flyMat.uniforms.uFade.value < 0.999;
    this.renderer.render(this.scene, this.camera);
  }

  apply() {
    const u = this.skyMat.uniforms;
    const s = this.state;
    u.uNight.value = s.night;
    u.uMoonSet.value = s.moon;
    u.uMoonA.value = s.moon * s.moon * (1 - Math.max(s.hide, s.swap)); // quadratisch: beim Auf- und Untergehen schon blass, bevor er Inhalte kreuzt; aus bei offenem Dialog oder Umzug
    u.uDisc.value = s.disc;
    u.uDawn.value = s.dawn;
    if (this.tweens.some((t) => t.key === 'sunY')) { u.uSunX.value = s.sunX; u.uSunY.value = s.sunY; } // kleiner Umzug: gleiten
    u.uSunA.value = 1 - s.sunSwap; // Umzug: die ganze Sonne kurz weg
    u.uSunDisc.value = s.sunDisc * (1 - s.sunSwap);
    const byDay = 0.3 + 0.7 * s.night; // am Morgen lichtet sich der Nebel deutlich, auch bei Nebelwetter und vielen Toten
    u.uFog.value = (0.45 + s.fog + 0.7 * s.gloom) * byDay; // Grundnebel, nachts dichter, mit jedem Toten dichter
    u.uTintAmt.value = s.tintAmt;
    u.uTint.value.set(...s.tint);
    u.uPhase.value = s.phase;
    u.uRain.value = s.rain;
    u.uMist.value = s.mist * byDay;
    starUniform(u.uStar.value, this.star(), u.uHalf.value);
    u.uRainLines.value = s.rainLines ?? 1;
    u.uGloom.value = s.gloom;
    u.uShift.value = s.shift;
    u.uDark.value = s.dark;
    u.uTime.value = this.sceneTime;
    const f = this.flyMat.uniforms;
    f.uTime.value = this.sceneTime;
    f.uFade.value = 1 - s.night * (1 - s.rain) * (1 - 0.6 * s.mist); // Glühwürmchen nur in trockenen Nächten
    if (this.partMat) this.partMat.uniforms.uTime.value = this.clock;
  }

  // Alles freigeben (Qualität „aus“, kein WebGL, Seite verlassen)
  dispose() {
    this.stop();
    this.gen++; // ein noch ladendes ensure() baut danach nicht mehr auf
    this.tweens = [];
    if (this.resize) window.removeEventListener('resize', this.resize);
    this.observer?.disconnect();
    if (this.settled) document.removeEventListener('animationend', this.settled);
    this.sizes?.disconnect();
    this.sizes = null;
    cancelAnimationFrame(this.placing);
    this.placing = 0;
    this.observer = null;
    this.moon = null;
    this.sun = null; // beim Neuaufbau neu setzen
    if (window.__fx === this) delete window.__fx;
    document.removeEventListener('visibilitychange', this.onVisible);
    this.sky?.geometry.dispose();
    this.skyMat?.dispose();
    this.flies?.geometry.dispose();
    this.flyMat?.dispose();
    this.points?.geometry.dispose();
    this.partMat?.dispose();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss?.();
    this.canvas?.remove();
    document.body.classList.remove('fx');
    this.renderer = this.scene = this.sky = this.skyMat = this.flies = this.flyMat = this.points = this.partMat = this.canvas = null;
  }
}
