// Titelbild „Düsterwald bei Nacht“: Scherenschnitt-Dorf in vier Papierebenen, Mond mit Wolken,
// ziehender Nebel und Glühwürmchen. Ein einziger Vollbild-Shader zeichnet Himmel und Silhouetten
// (das three.js-Paket hat keine Texturen und keine ShapeGeometry), die Glühwürmchen sind Points.
// Läuft nur auf dem Titelbild; nach dem Spielstart dispose() aufrufen.
// Qualität: 'aus' | 'sparsam' | 'voll'. „Bewegung reduzieren“: keine Parallaxe, keine Kamerafahrt; Standbild,
// außer der Nutzer hat in der App ausdrücklich „Voll“ gewählt (standsStill).

export { FOCUS };
export const PUSH_SECS = 1.2; // Kamerafahrt ins Dorf
const SETTINGS = {
  sparsam: { fireflies: 18, dpr: 1, fps: 30 },
  voll: { fireflies: 60, dpr: 1.25, fps: 30 }, // die Szene bewegt sich langsam: 30 Bilder/s genügen, die Parallaxe glättet
};
// Leerlauf: keine Übergänge, kein Zeiger, keine Ereignisse seit 15 s → nur noch 12 Bilder/s (Nebel und Funkeln laufen weiter)
export const IDLE_MS = 15000;
export const IDLE_FPS = 12;
// Zoom je Ebene am Ende der Kamerafahrt (Hügel, Wald, Dorf, Vordergrund): nahe Ebenen fliegen vorbei
export const PUSH_ZOOM = [0.12, 0.45, 1.7, 4.2];
const PARALLAX = [0.004, 0.01, 0.02, 0.038]; // Verschiebung je Ebene bei Zeiger am Rand (Bildhöhen)
const FOCUS = [0.02, 0.17]; // Fluchtpunkt der Kamerafahrt: Kirchentür (x ab Mitte, y ab unten, in Bildhöhen)

// Steht der Hintergrund still? „Bewegung reduzieren“ hält ihn an. „Voll“ ist dort nie die Vorgabe (app.js defaultFx),
// sondern eine ausdrückliche Wahl in der App: Dann ziehen Nebel und Glühwürmchen trotzdem.
export const standsStill = (quality, reduced) => !!reduced && quality !== 'voll';

// Einstellungen je Qualität; null heißt: keine Szene (Aufrufer zeigt das SVG-Dorf).
export function sceneSettings(quality = 'voll', reduced = false) {
  const base = SETTINGS[quality];
  if (!base) return null;
  return { ...base, parallax: !reduced, push: !reduced, timeScale: standsStill(quality, reduced) ? 0 : 1 };
}

// Abstand bis zum nächsten Bild in ms: 0 = nächster Bildschirmtakt (Kamerafahrt), null = ruht bis kick()
export function titleGap(st, { push = false, idle = 0, paused = false } = {}) {
  if (push) return 0;
  if (paused || !st.timeScale) return null; // Dialog offen oder Standbild („Bewegung reduzieren“)
  return idle >= IDLE_MS ? 1000 / IDLE_FPS : 1000 / st.fps;
}

// Maßstab für die Auflösungs-Anpassung: nur Bilder im Takt der Stufe zählen. Leerlauf-Bilder (83 ms Plan) gelten sonst
// auch auf einem Gerät als pünktlich, das 30 Bilder/s nicht schafft – es würde hochschalten und bei jedem Schritt pendeln.
export function planFor(gap, fps) {
  return gap > 1000 / fps + 1 ? 0 : gap;
}

// Auflösung an das Gerät anpassen (nur die Optik). Gemessen wird das Verhältnis echter zu geplanter Bildabstand:
// Median über 24 Bilder > 1,5 → Auflösung × 0,8 (min. 0,5); `wait` lang (anfangs 10 s) ≤ 1,25 → × 1,25 (max. 1).
// 1,25 statt 1,2: Auf 50-Hz-Fernsehern liegt ein 30er-Plan bei 40/33,3 = 1,2, das gilt noch als pünktlich.
// Hysterese: Muss kurz (< 30 s) nach dem Hochschalten wieder gedrosselt werden, verdoppelt sich die Wartezeit
// bis zum nächsten Hochschalten (höchstens 5 min). So pendelt ein Gerät an der Grenze nicht alle paar Sekunden.
// Bilder ohne Plan (erstes nach Pause/kick) und während der Sperrzeit nach Schrittwechsel oder Dialog zählen nicht.
export function adaptState() {
  return { scale: 1, samples: [], okSince: 0, ignoreUntil: 0, wait: 10_000, raisedAt: -Infinity };
}
export function adaptScale(st, ms, target, now) {
  if (!(target > 0) || now < st.ignoreUntil) return st.scale;
  st.samples.push(Math.min(10, ms / target));
  if (st.samples.length > 24) st.samples.shift();
  if (st.samples.length < 24) return st.scale;
  const median = [...st.samples].sort((a, b) => a - b)[12];
  if (median > 1.5) {
    st.okSince = now;
    if (st.scale > 0.5) {
      if (now - st.raisedAt < 30_000) st.wait = Math.min(st.wait * 2, 300_000);
      st.scale = Math.max(0.5, st.scale * 0.8);
      st.samples = [];
    }
  } else if (median > 1.25) {
    st.okSince = now;
  } else if (st.scale < 1 && now - st.okSince >= st.wait) {
    st.scale = Math.min(1, st.scale * 1.25);
    st.okSince = st.raisedAt = now;
    st.samples = [];
  }
  return st.scale;
}

// Sternschnuppe zur Szenenzeit t (Sekunden), sonst null: eine je Abschnitt von STAR_EVERY s, an wechselnder Stelle und
// zu wechselnder Zeit, aber ohne Zufall. x, y: Kopf (x −1..1 über die halbe Breite, y in Bildhöhen), a: Richtung, k: Helligkeit.
export const STAR_EVERY = 9;
export function shootingStar(t) {
  const i = Math.floor(t / STAR_EVERY);
  const rnd = (n) => { const v = Math.sin((i + 1) * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
  const secs = 0.8 + 0.5 * rnd(1);
  const p = (t - i * STAR_EVERY - 1.5 - rnd(2) * (STAR_EVERY - 3.5)) / secs;
  if (!(p > 0 && p < 1)) return null;
  const left = rnd(3) < 0.5; // fliegt nach links oder rechts, immer schräg abwärts
  const a = left ? Math.PI + 0.3 + 0.3 * rnd(4) : -0.3 - 0.3 * rnd(4);
  const way = p * (0.35 + 0.2 * rnd(5));
  return { x: (left ? 0.9 : -0.9) * rnd(6), y: 0.8 + 0.15 * rnd(7) + Math.sin(a) * way, dx: Math.cos(a) * way, a, k: Math.sin(p * Math.PI) };
}
// Als vec4 für den Shader: Kopf (Bildhöhen ab Mitte), Richtung, Helligkeit
export function starUniform(out, star, half) {
  if (star) out.set([star.x * half + star.dx, star.y, star.a, star.k]);
  else out[3] = 0;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v) => (Number.isFinite(v) ? v : 0);

// Zeiger auf -1..1 begrenzen; ungültige Werte zählen als Mitte
export function clampPointer(x, y) {
  return [clamp(num(x), -1, 1), clamp(num(y), -1, 1)];
}

// Verschiebung einer Ebene (0 = Hügel … 3 = Vordergrund) in Bildhöhen
export function parallaxOffset(x, y, layer) {
  const [px, py] = clampPointer(x, y);
  const k = PARALLAX[clamp(layer | 0, 0, PARALLAX.length - 1)];
  return [px * k, py * k * 0.5]; // senkrecht schwächer: der Horizont soll ruhig bleiben
}

// Handy-Neigung → Zeiger. beta/gamma in Grad; base = Haltung beim ersten Messwert (kein Ruck beim Start)
export function tiltToPointer(beta, gamma, base = 45) {
  return clampPointer(num(gamma) / 25, (num(base) - num(beta)) / 25);
}

const smooth = (a, b, t) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const easeIn = (t) => t * t * (2.2 - 1.2 * t); // zieht an, bremst kurz vor dem Ziel nur wenig

// Zustand der Kamerafahrt bei Fortschritt t (0..1): Zoom je Ebene, Nebel, Abblenden
export function pushState(t) {
  t = clamp(num(t), 0, 1);
  const e = easeIn(t);
  return {
    zoom: PUSH_ZOOM.map((z) => 1 + e * z),
    fog: smooth(0.1, 0.7, t) * 0.7,
    fade: smooth(0.55, 1, t),
    calm: 1 - e, // Parallaxe klingt während der Fahrt aus
  };
}

// Anteil sichtbarer Glühwürmchen: gleich dicht auf jedem Format statt Gewimmel auf dem Handy
export function fireflyDensity(w, h) {
  return clamp((w / Math.max(1, h)) / 1.6, 0.3, 1);
}

// Mond oben rechts, nie mitten über dem Titel. Werte in Bildhöhen (x ab Mitte, y ab unten).
export function moonPlacement(w, h) {
  const half = (w / Math.max(1, h)) / 2;
  if (half >= 0.6) return { x: Math.min(half - 0.24, 0.62), y: 0.77, r: 0.048 };
  if (half >= 0.4) return { x: half - 0.14, y: 0.83, r: 0.044 }; // fast quadratisch
  return { x: half - 0.075, y: 0.905, r: 0.036 }; // Handy hochkant: klein, hoch in der Ecke
}

export const SCENE_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// Koordinaten im Shader: x ab Bildmitte, y ab unterem Rand, beides in Bildhöhen.
// Jede Papierebene hat einen Abstand d (<0 innen), daraus Kante, Schlagschatten und Lichtkante.
// Mit GAME (Spielmodus, siehe fx.js) liegt das Dorf klein am unteren Rand (uScale), dazu Tag und Nacht,
// Mondphase, Wetter, erlöschende Fenster und Siegesfarbe. Ohne GAME ist es genau das Titelbild.
const FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes, uPtr, uFocus;
uniform vec3 uMoon;
uniform vec4 uZoom, uPar, uStar;
uniform float uTime, uFog, uFade, uHalf;
#ifdef GAME
uniform vec3 uTint;
uniform float uScale, uNight, uDawn, uSunX, uSunY, uSunR, uSunRise, uSunA, uSunDisc, uMoonA, uMoonSet, uDisc, uPhase, uMist, uRain, uRainLines, uGloom, uShift, uDark, uTintAmt;
// Farbe je Tageszeit: nachts n, am Morgen d (Scherenschnitt im Morgenrot)
vec3 dn(vec3 n, vec3 d) { return mix(d, n, uNight); }
// Fenster erlöschen mit der Düsternis, jedes bei seinem eigenen Schwellwert: eins nach dem anderen, weich
float winOn(float h) { float g = uGloom * 1.1 - 0.05; return smoothstep(g - 0.04, g + 0.04, h); }
#else
vec3 dn(vec3 n, vec3 d) { return n; }
float winOn(float h) { return 1.0; }
#endif

float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), u.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
float fbm3(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { v += a * noise(p); p = p * 2.07 + 3.3; a *= 0.5; } return v; }

vec2 lay(vec2 s, float zoom, float par) { return (s - uFocus) / zoom + uFocus + vec2(uPtr.x, uPtr.y * 0.5) * par; }
float fill(float d, float w) { return 1.0 - smoothstep(-w, w, d); }
float boxD(vec2 q, vec2 c, vec2 h) { vec2 a = abs(q - c) - h; return max(a.x, a.y); }

// Tanne aus gestuften Dreiecken wie im SVG-Horizont; q relativ zum Stammfuß
float firD(vec2 q, float h, float w) {
  float v = clamp(q.y / h, 0.0, 1.0);
  float t = fract(v * 4.0 + 0.1);
  float hw = w * (1.0 - v) * (1.0 - 0.38 * t);
  float d = max(abs(q.x) - hw, max(q.y - h, -q.y));
  return min(d, max(abs(q.x) - w * 0.08, max(q.y, -q.y - h * 0.06)));
}

// Haus mit Satteldach, Dachüberstand und manchmal Schornstein
float houseD(vec2 q, float bw, float bh, float rh, float chim) {
  float body = max(abs(q.x) - bw, max(q.y - bh, -q.y));
  float ov = bw * 1.16;
  float roof = (q.y - bh - rh * (1.0 - abs(q.x) / ov)) / sqrt(1.0 + rh * rh / (ov * ov));
  roof = max(roof, max(abs(q.x) - ov, bh - 0.003 - q.y));
  float d = min(body, roof);
  if (chim != 0.0) d = min(d, boxD(q, vec2(bw * 0.5 * chim, bh + rh * 0.78), vec2(bw * 0.11, rh * 0.34)));
  return d;
}

// Kerzenlicht: jedes Fenster atmet ruhig für sich (höchstens etwa ein Fünftel dunkler, nie ein Zucken)
float candle(float h) {
  float slow = noise(vec2(uTime * 0.6 + h * 91.0, h * 37.0)), quick = noise(vec2(uTime * 1.8 + h * 53.0, h * 11.0));
  return 0.8 + 0.14 * slow + 0.06 * quick;
}
// Bewohner machen Licht an und wieder aus: eigener Takt je Fenster (45 bis 120 s), weich ein und aus, etwa zwei Drittel der Zeit hell
float lamp(float h, float h2) {
  float c = fract(uTime / mix(45.0, 120.0, h2) + h);
  return smoothstep(0.0, 0.04, c) * (1.0 - smoothstep(0.62, 0.66, c));
}

// Leuchtendes Fenster: Maske und warmer Schein
vec2 win(vec2 q, vec2 c, vec2 h, float px) {
  float d = boxD(q, c, h);
  vec2 a = abs(q - c);
  float bars = max(fill(a.x - 0.0006, px * 0.7), fill(a.y - 0.0006, px * 0.7)); // Fensterkreuz bleibt Papier
  return vec2(fill(d, px) * (1.0 - bars * 0.85), exp(-max(d, 0.0) / 0.008));
}

float groundHills(float x) { return 0.285 + 0.034 * sin(x * 1.6 + 0.7) + 0.016 * sin(x * 3.9 + 2.1) + 0.01 * noise(vec2(x * 7.0, 3.0)); }
float groundForest(float x) { return 0.212 + 0.014 * sin(x * 2.6 + 1.3) + 0.006 * sin(x * 7.1); }
float groundVillage(float x) { return 0.152 + 0.007 * sin(x * 3.1 + 0.4); }
float groundNear(float x) { return 0.05 + 0.017 * sin(x * 2.2 + 0.4) + 0.007 * sin(x * 5.3 + 1.0); }

float hillsD(vec2 p) {
  float g = groundHills(p.x);
  float d = p.y - g;
  // winzige Bäume auf dem Kamm, nur stellenweise
  const float W = 0.011;
  float c = floor(p.x / W);
  float cx = (c + 0.5) * W;
  float hc = hash(c);
  if (noise(vec2(cx * 2.3, 9.0)) > 0.58 && hc > 0.2) d = min(d, firD(vec2(p.x - cx, p.y - groundHills(cx) + 0.003), mix(0.006, 0.02, hc * hc), 0.0042));
  return d;
}

float forestD(vec2 p) {
  float d = p.y - groundForest(p.x);
  const float W = 0.026;
  float c0 = floor(p.x / W);
  for (int i = -1; i <= 1; i++) {
    float c = c0 + float(i);
    float hc = hash(c * 1.37 + 4.1);
    float cx = (c + 0.5) * W + (hash(c + 11.3) - 0.5) * W * 0.6;
    float h = mix(0.028, 0.072, hc * hc);
    d = min(d, firD(vec2(p.x - cx, p.y - groundForest(cx) + 0.004), h, h * 0.3));
  }
  return d;
}

// Dorf: x = Abstand, y = Fenster-Maske, z = Fensterschein
vec3 villageD(vec2 p, float px) {
  float g = groundVillage(p.x);
  float d = p.y - g;
  vec2 wl = vec2(0.0);
  const float CH = ${FOCUS[0].toFixed(3)};
  // Kirche: Schiff links, Turm mit Spitzhelm und Kreuz rechts
  vec2 q = vec2(p.x - CH, p.y - g);
  if (abs(q.x) < 0.09) {
    d = min(d, houseD(q - vec2(-0.03, 0.0), 0.04, 0.046, 0.03, 0.0));
    d = min(d, boxD(q, vec2(0.026, 0.065), vec2(0.0135, 0.065)));
    d = min(d, boxD(q, vec2(0.026, 0.131), vec2(0.0165, 0.0028)));
    float sp = (q.y - 0.133) / 0.09;
    d = min(d, max(abs(q.x - 0.026) - 0.0155 * (1.0 - sp), max(-sp, sp - 1.0)));
    d = min(d, boxD(q, vec2(0.026, 0.232), vec2(0.0011, 0.01)));
    d = min(d, boxD(q, vec2(0.026, 0.234), vec2(0.0055, 0.001)));
    // Fenster: Schallöffnung im Turm, zwei im Schiff (Spitzbogen genähert)
    vec2 w1 = win(q, vec2(0.026, 0.1), vec2(0.003, 0.0065), px);
    vec2 w2 = win(q, vec2(-0.048, 0.024), vec2(0.0034, 0.008), px);
    vec2 w3 = win(q, vec2(-0.016, 0.024), vec2(0.0034, 0.008), px);
    wl = max(wl, w1 * 0.85 * winOn(0.97) * candle(0.97)); wl = max(wl, w2 * winOn(0.93) * candle(0.93)); wl = max(wl, w3 * winOn(0.95) * candle(0.95));
  }
  const float W = 0.07;
  float c0 = floor(p.x / W);
  for (int i = -1; i <= 1; i++) {
    float c = c0 + float(i);
    float cc = (c + 0.5) * W;
    if (abs(cc - CH) < 0.1) continue;
    float r = hash(c * 3.1 + 0.7);
    float cx = cc + (hash(c + 5.7) - 0.5) * W * 0.24;
    float gx = groundVillage(cx);
    vec2 h = vec2(p.x - cx, p.y - gx + 0.002);
    float edge = smoothstep(0.62, 0.78, abs(cc)); // am Dorfrand nur noch Bäume
    if (r < 0.2 + edge) {
      if (hash(c + 2.2) < 0.75 + edge) d = min(d, firD(h, mix(0.045, 0.085, hash(c + 9.1)), 0.016));
      else d = min(d, min(length(h - vec2(0.0, 0.034)) - 0.017, boxD(h, vec2(0.0, 0.01), vec2(0.0022, 0.012)))); // Laubbaum
      continue;
    }
    float bw = W * mix(0.24, 0.38, hash(c + 1.3));
    float tall = step(0.72, hash(c + 8.8));
    float bh = mix(0.022, 0.038, hash(c + 2.9)) + tall * 0.018;
    float rh = bw * mix(0.75, 1.15, hash(c + 3.7));
    float ch = hash(c + 4.4);
    d = min(d, houseD(h, bw, bh, rh, ch < 0.3 ? -1.0 : (ch > 0.7 ? 1.0 : 0.0)));
    for (int k = 0; k < 3; k++) {
      float s = k == 1 ? 1.0 : -1.0;
      float y = k == 2 ? bh * 0.74 : (tall > 0.0 ? bh * 0.34 : bh * 0.5);
      float lit = step(hash(c * 1.9 + float(k) * 7.3), k == 2 ? 0.75 * tall : 0.68) * winOn(hash(c * 2.7 + float(k) * 3.1) * 0.9);
      float hw = hash(c * 4.3 + float(k) * 5.9);
      lit *= lamp(hw, hash(c * 1.3 + float(k) * 8.7));
      if (lit > 0.0) wl = max(wl, win(h, vec2(k == 2 ? 0.0 : s * bw * 0.45, y), vec2(0.0038, 0.005), px) * lit * candle(hw));
    }
  }
  return vec3(d, wl);
}

float nearD(vec2 p) {
  float g = groundNear(p.x);
  g += 0.006 * pow(noise(vec2(p.x * 140.0, 0.5)), 3.0); // Grasbüschel
  float d = p.y - g;
  // große Tannen rahmen das Bild; auf schmalen Bildschirmen nur je eine, halb angeschnitten
  float wide = step(0.5, uHalf);
  // Flechtzaun links der Mitte: Pfosten und zwei Latten
  float fx0 = mix(-0.2, -0.58, wide), fx1 = mix(-0.04, -0.26, wide);
  if (p.x > fx0 && p.x < fx1) {
    float fg = groundNear(p.x) - 0.004;
    float post = abs(fract(p.x / 0.032) - 0.5) * 0.032 - 0.0016;
    float pd = max(post, max(p.y - fg - 0.046 - 0.004 * hash(floor(p.x / 0.032)), fg - p.y));
    float rails = min(abs(p.y - fg - 0.033), abs(p.y - fg - 0.017)) - 0.002;
    d = min(d, min(pd, rails));
  }
  float big = mix(0.3, 0.42, wide);
  for (int k = 0; k < 2; k++) {
    float s = k == 0 ? -1.0 : 1.0;
    float x1 = s * (uHalf + mix(0.025, -0.035, wide));
    d = min(d, firD(vec2(p.x - x1, p.y - groundNear(x1) + 0.01), big, big * 0.28));
    if (wide > 0.0) {
      float x2 = s * (uHalf - 0.15);
      d = min(d, firD(vec2(p.x - x2, p.y - groundNear(x2) + 0.01), 0.24, 0.065));
      float x3 = s * (uHalf - 0.25);
      d = min(d, length((p - vec2(x3, groundNear(x3))) * vec2(1.0, 1.5)) - 0.03); // Busch
    }
  }
  return d;
}

float fogBand(vec2 p, float y0, float th, float sp, float seed) {
  float band = exp(-pow((p.y - y0) / th, 2.0));
  if (band < 0.01) return 0.0;
  float n = fbm3(vec2(p.x * 1.7 + uTime * sp + seed, p.y * 7.0 + seed));
  return band * smoothstep(0.32, 0.78, n);
}

void main() {
  float aspect = uRes.x / uRes.y;
  vec2 s = vec2((vUv.x - 0.5) * aspect, vUv.y);
  float px = 1.0 / uRes.y;
#ifdef GAME
  vec2 w = s / uScale; // Landschaft: klein am unteren Rand, Himmel und Mond in Bildkoordinaten
  float pw = px / uScale;
  float night = uNight;
#else
  vec2 w = s;
  float pw = px;
  float night = 1.0;
#endif

  // Himmel: oben fast schwarzblau, zum Horizont heller; über dem Dorf ein Hauch Lampenlicht
#ifdef GAME
  float hy = smoothstep(0.3 * uScale, 0.95, s.y);
  vec3 col = mix(vec3(0.085, 0.105, 0.2), vec3(0.018, 0.024, 0.052), hy);
  vec3 daySky = mix(vec3(0.3, 0.135, 0.12), vec3(0.11, 0.05, 0.062), smoothstep(0.2 * uScale, 0.85, s.y));
  col = mix(daySky, col, night);
  col *= 1.0 - 0.25 * uDark; // Neumond: dunklerer Himmel
  // Himmel innerhalb der Phase: Abendrot am Anfang, dunkelste Mitte, erste Dämmerung vor dem Morgen
  float low = exp(-max(s.y - 0.04, 0.0) / 0.28);
  col += vec3(0.15, 0.05, 0.03) * max(0.0, -uShift) * low * mix(0.5, 1.0, night);
  col += vec3(0.06, 0.065, 0.11) * max(0.0, uShift) * low * night;
  col *= 1.0 - 0.14 * (1.0 - abs(uShift)) * night;
#else
  // dieselben Farben wie der Spielbeginn: Nachtblau mit einem Rest Abendrot über den Hügeln
  vec3 col = mix(vec3(0.085, 0.105, 0.2), vec3(0.018, 0.024, 0.052), smoothstep(0.22, 0.95, s.y));
  col += vec3(0.15, 0.05, 0.03) * exp(-max(s.y - 0.2, 0.0) / 0.28) * 0.8;
#endif
  col += dn(vec3(0.05, 0.032, 0.014), vec3(0.06, 0.03, 0.015)) * exp(-pow((w.y - 0.18) / 0.14, 2.0)) * exp(-abs(w.x - uFocus.x) * 1.2);

  // Sterne: sparsam, funkeln langsam, verschwinden zum Horizont und am Mond
#ifdef GAME
  vec2 sp = s;
  float starVis = night * (1.0 - 0.85 * max(uRain, uMist)) * (1.0 + 0.4 * uDark);
  float starLow = 0.3 * uScale + 0.1;
#else
  vec2 sp = lay(s, 1.0 + (uZoom.x - 1.0) * 0.3, uPar.x * 0.4);
  float starVis = 1.0;
  float starLow = 0.38;
#endif
  vec2 cell = floor(sp * 70.0);
  float sh = hash2(cell);
  if (sh > 0.972) {
    vec2 so = (cell + 0.2 + 0.6 * vec2(hash2(cell + 3.1), hash2(cell + 7.7))) / 70.0;
    float tw = 0.55 + 0.45 * sin(uTime * (0.4 + sh * 2.0) + sh * 60.0);
    float st = (1.0 - smoothstep(0.0, 1.4 * px, length(sp - so))) * tw * smoothstep(starLow, starLow + 0.32, s.y) * (sh - 0.972) * 30.0;
    col += vec3(0.8, 0.82, 0.9) * st * 0.6 * starVis;
  }

  // Sternschnuppe: heller Kopf, Schweif läuft gegen die Flugrichtung aus
  if (uStar.w > 0.0) {
    vec2 dir = vec2(cos(uStar.z), sin(uStar.z)), q = s - uStar.xy;
    float back = -dot(q, dir) / 0.17, off = abs(dot(q, vec2(-dir.y, dir.x)));
    float tail = smoothstep(-0.02, 0.0, back) * (1.0 - smoothstep(0.0, 1.0, back));
    float wide = px * mix(1.6, 0.5, clamp(back, 0.0, 1.0));
    col += vec3(0.82, 0.86, 0.95) * tail * tail * (1.0 - smoothstep(wide * 0.4, wide * 1.4, off)) * uStar.w * 0.8 * min(starVis, 1.0);
  }

#ifdef GAME
  // Morgen: Sonne geht an einer freien Stelle auf (fx.js sunSpot)
  if (uDawn > 0.001) {
    vec2 sunC = vec2(uSunX, uSunY - uSunRise * (1.0 - uDawn));
    float sl = length(s - sunC);
    float sang = atan(s.y - sunC.y, s.x - sunC.x);
    float sunDim = mix(0.45, 1.0, uSunDisc) * uSunA; // ohne Scheibe nur gedämpft, damit Text davor lesbar bleibt
    float hl = sl * 0.055 / uSunR; // kleinere Scheibe, engerer Hof
    float sunRays = smoothstep(0.5, 1.0, noise(vec2(sang * 9.0, uTime * 0.05))) * exp(-sl * 3.2) * sunDim;
    float sunHalo = (exp(-hl * 9.0) * 0.55 + exp(-hl * 2.6) * 0.22) * sunDim;
    float glow = exp(-max(s.y, 0.0) / 0.3) * (0.55 + 0.45 * exp(-abs(s.x - sunC.x) * 1.4));
    col += vec3(0.62, 0.3, 0.16) * (glow * 0.45 + sunRays * 0.22 + sunHalo) * uDawn;
    float sunFill = uDawn * smoothstep(0.3, 0.7, uDawn) * 0.9 * uSunDisc; // verblasst mit dem Morgenrot
    col = mix(col, vec3(0.98, 0.78, 0.52), fill(sl - uSunR, px * 1.5) * sunFill);
  }
#endif

  // Mond mit weichem Hof
#ifdef GAME
  float mr = uMoon.z;
#define MOON_Y mc.y
  vec2 mc = uMoon.xy + vec2(0.6, -7.0) * (1.0 - uMoonSet) * mr; // geht unter: sinkt schräg ab
  vec2 mp = sp - mc;
  float moonA = uMoonA;
#else
#define MOON_Y uMoon.y
  vec2 mp = sp - uMoon.xy;
  float mr = uMoon.z;
  float moonA = 1.0;
#endif
  float md = length(mp), r = mr;
  float disc = fill(md - r, px * 1.2);
  float crater = md < r * 1.05 ? smoothstep(0.4, 0.75, fbm(mp / r * 1.7 + 3.0)) : 0.0; // nur auf der Scheibe rechnen
  float limb = 0.78 + 0.22 * sqrt(max(0.0, 1.0 - (md / r) * (md / r)));
  vec3 moonCol = mix(vec3(0.93, 0.89, 0.79), vec3(0.72, 0.69, 0.62), crater * 0.7) * limb;
  float halo = exp(-max(md - r, 0.0) / (r * 1.1)) * 0.16 + exp(-md / (r * 6.0)) * 0.07;
  vec3 haloCol = vec3(0.62, 0.66, 0.8);
#ifdef GAME
  // abnehmender Mond: beleuchtet links der Schattengrenze (Ellipse), Vollmond ganz
  vec2 lq = mp / r;
  float xt = (2.0 * uPhase - 1.0) * sqrt(max(0.0, 1.0 - lq.y * lq.y));
  float litM = mix(1.0 - smoothstep(xt - 0.07, xt + 0.07, lq.x), 1.0, smoothstep(0.96, 1.0, uPhase));
  moonCol = mix(moonCol, moonCol * uTint * 1.6, uTintAmt * 0.6); // Blutmond: eingefärbt, Krater bleiben
  moonCol *= mix(1.0, 0.78, uNight); // Kerzen-Regel: nachts ist der Mond nicht heller als der gedimmte Text
  haloCol = mix(haloCol, uTint, uTintAmt);
  halo *= (0.25 + 0.75 * uPhase) * moonA;
  disc *= uDisc * moonA;
  col += haloCol * halo;
  col = mix(col, col * 0.55 + moonCol * 0.035, disc * (1.0 - litM)); // dunkle Seite verdeckt die Sterne
  col = mix(col, moonCol, disc * litM);
#else
  col += haloCol * halo;
  col = mix(col, moonCol, disc);
#endif

  // Wolken: lange, dünne Bänder; nur am Mond hell gesäumt, sonst dunkler als der Himmel
  vec2 cp = sp * vec2(1.3, 5.5) + vec2(uTime * 0.008, 0.0);
#ifdef GAME
  float cy0 = 0.3 * uScale + 0.2;
  float cThr = 0.54 - 0.12 * uRain;
#else
  float cy0 = 0.45;
  float cThr = 0.54;
#endif
  float cl = s.y > cy0 ? fbm(cp + vec2(0.0, fbm3(cp * 0.5 + uTime * 0.003) * 1.4)) : 0.0;
  float cloud = smoothstep(cThr, 0.74, cl) * smoothstep(cy0, cy0 + 0.25, s.y) * (0.35 + 0.65 * exp(-pow((sp.y - MOON_Y) / 0.16, 2.0)));
  float lit = exp(-md / (r * 3.2)) * moonA;
  vec3 cloudCol = mix(dn(vec3(0.05, 0.06, 0.105), vec3(0.2, 0.1, 0.1)), vec3(0.55, 0.56, 0.6), lit);
  col = mix(col, cloudCol, cloud * mix(0.6, 0.85, lit));

#ifndef GAME
  // ruhige, dunkle Zone hinter dem Titel (Kontrast der Schrift)
  col *= 1.0 - 0.4 * exp(-(s.x * s.x) / 0.22 - pow((s.y - 0.68) / 0.2, 2.0));
#endif

  vec3 fogCol = dn(vec3(0.45, 0.49, 0.6), vec3(0.55, 0.38, 0.34));
  float grain = (noise(s * 900.0) - 0.5) * 0.012; // Papierfaser, kaum sichtbar

  // Ebene 0: ferne Hügel
  vec2 p0 = lay(w, uZoom.x, uPar.x);
  if (p0.y < 0.34) col = mix(col, dn(vec3(0.072, 0.09, 0.168), vec3(0.15, 0.068, 0.072)) + grain, fill(hillsD(p0), pw / uZoom.x));
  // Nebel zwischen Hügel und Wald
  vec2 p1 = lay(w, uZoom.y, uPar.y);
  col = mix(col, fogCol, fogBand(p1, 0.245, 0.05, 0.012, 0.0) * 0.4 * uFog);

  // Ebene 1: Tannenwald, wirft einen weichen Schatten nach links unten (Licht vom Mond)
  if (p1.y < 0.31) {
    float sd = forestD(p1 + vec2(0.004, 0.004));
    col *= 1.0 - 0.35 * fill(sd, 0.006);
    float d1 = forestD(p1);
    col = mix(col, dn(vec3(0.048, 0.062, 0.122), vec3(0.1, 0.044, 0.05)) + grain, fill(d1, pw / uZoom.y));
  }
  vec2 p2 = lay(w, uZoom.z, uPar.z);
  col = mix(col, fogCol, fogBand(p2, 0.168, 0.032, -0.018, 4.0) * 0.45 * uFog);

  // Ebene 2: Dorf mit Kirche und leuchtenden Fenstern
  if (p2.y < 0.4) {
    float pz = pw / uZoom.z;
    float sd = villageD(p2 + vec2(0.005, 0.005), pz).x;
    col *= 1.0 - 0.4 * fill(sd, 0.007);
    vec3 v = villageD(p2, pz);
    float m = fill(v.x, pz);
    vec3 house = dn(vec3(0.028, 0.036, 0.075), vec3(0.072, 0.03, 0.036)) + grain;
    house += dn(vec3(0.09, 0.1, 0.14), vec3(0.16, 0.08, 0.06)) * (1.0 - smoothstep(0.0, 0.0025, -v.x)) * m * 0.5; // Mondlicht auf der Schnittkante
    col = mix(col, house, m);
    vec3 warm = vec3(0.95, 0.72, 0.38);
#ifdef GAME
    float wk = mix(0.3, 0.8, night); // im Spiel gedämpft: nichts Helles hinter dem Text
#else
    float wk = 1.0;
#endif
    col = mix(col, warm, v.y * m * wk);
    col += vec3(0.85, 0.52, 0.2) * v.z * 0.22 * (1.0 - v.y) * wk;
  }
  vec2 p3 = lay(w, uZoom.w, uPar.w);
  col = mix(col, fogCol, fogBand(p3, 0.1, 0.05, 0.026, 9.0) * 0.42 * uFog);

  // Ebene 3: Vordergrund, fast schwarz wie Scherenschnitt-Papier
  if (p3.y < 0.48) {
    col *= 1.0 - 0.45 * fill(nearD(p3 + vec2(0.007, 0.007)), 0.01);
    float d3 = nearD(p3);
    float m3 = fill(d3, pw / uZoom.w);
    vec3 nearCol = dn(vec3(0.02, 0.026, 0.05), vec3(0.05, 0.02, 0.024)) + grain * 0.5;
    nearCol += dn(vec3(0.1, 0.11, 0.16), vec3(0.14, 0.07, 0.05)) * (1.0 - smoothstep(0.0, 0.003, -d3)) * 0.45; // Schnittkante im Mondlicht
    col = mix(col, nearCol, m3);
  }

#ifdef GAME
  // Wetter: dichter Nebel zieht über das Dorf, leichter Regen fällt in feinen Fäden
  vec3 mistCol = dn(vec3(0.3, 0.33, 0.42), vec3(0.42, 0.3, 0.28));
  float mist = (uMist + 0.35 * uGloom * mix(0.2, 1.0, uNight)) * smoothstep(0.7, 0.0, s.y) * (0.35 + 0.65 * fbm3(vec2(s.x * 1.4 + uTime * 0.02, s.y * 3.5 - uTime * 0.004)));
  col = mix(col, mistCol, min(mist, 1.0) * 0.68);
  if (uRain > 0.01) {
    col *= 1.0 - 0.12 * uRain;
    float rain = 0.0;
    for (int k = 0; k < 2; k++) {
      float cols = k == 0 ? 70.0 : 120.0;
      vec2 q = vec2(s.x + s.y * 0.12, s.y);
      float cx = floor(q.x * cols);
      float h = hash(cx * 1.7 + float(k) * 31.0);
      float y = q.y * (2.4 + h) + uTime * (k == 0 ? 1.5 : 1.1) * (0.8 + 0.4 * h) + h * 13.0;
      float f = fract(y);
      float on = step(0.62, hash2(vec2(cx, floor(y))));
      float seg = smoothstep(0.0, 0.04, f) * (1.0 - smoothstep(0.06, 0.32, f));
      float lw = px * cols;
      float line = 1.0 - smoothstep(0.5 * lw, 1.3 * lw, abs(fract(q.x * cols) - 0.5));
      rain += on * seg * line * (k == 0 ? 1.0 : 0.6);
    }
    col = mix(col, vec3(0.62, 0.67, 0.78), min(rain, 1.0) * uRain * uRainLines * 0.17);
  }
  // Düsternis: Farben eine Spur kälter und blasser
  vec3 cold = vec3(dot(col, vec3(0.3, 0.5, 0.2))) * vec3(0.82, 0.95, 1.25);
  col = mix(col, cold, uGloom * 0.45);
  // Siegesfarbe als leichter Schleier über dem Dorf
  col += uTint * uTintAmt * 0.07 * exp(-s.y / 0.45);
#endif

  // Vignette, Nebel der Kamerafahrt, Abblenden auf Nachtblau der Seite
  vec2 vq = (vUv - 0.5) * vec2(1.0, 1.15);
#ifdef GAME
  col *= 1.0 - 0.3 * smoothstep(0.4, 0.9, length(vq));
#else
  col *= 1.0 - 0.45 * smoothstep(0.35, 0.85, length(vq));
  col = mix(col, vec3(0.2, 0.235, 0.34), uFog > 1.0 ? (uFog - 1.0) * (1.0 - s.y * 0.45) : 0.0);
  col = mix(col, vec3(0.043, 0.063, 0.125), uFade);
#endif
  col += (hash2(gl_FragCoord.xy + fract(uTime)) - 0.5) / 255.0; // gegen Streifen im Verlauf
  gl_FragColor = vec4(col, 1.0);
}`;

// Glühwürmchen: feste Startwerte (jedes Mal dasselbe Bild). position: x -1..1, Höhe, Tiefe; aux: Phase, Tempo, Größe
export function fireflyData(n) {
  const pos = new Float32Array(n * 3), aux = new Float32Array(n * 3);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) {
    const near = rnd() < 0.35;
    pos.set([rnd() * 2 - 1, near ? 0.04 + rnd() * 0.16 : 0.13 + rnd() * 0.2, near ? 0.6 + rnd() * 0.4 : rnd() * 0.4], i * 3);
    aux.set([rnd(), 0.6 + rnd() * 0.8, 14 + rnd() * 14], i * 3);
  }
  return { pos, aux };
}

// Quelltext des Szenen-Shaders; game = Spielmodus (siehe fx.js)
export function sceneFrag(game = false) {
  return (game ? '#define GAME\n' : '') + FRAG;
}

// Glühwürmchen: Bahn und Blinken im Shader, JS schreibt nur Uniforms
export const FLY_VERT = /* glsl */ `
attribute vec3 aux; // Phase, Tempo, Größe
uniform float uTime, uDpr, uHalf, uFade, uZoomN, uZoomV, uPar, uDensity, uScale; // uScale < 1: Spielmodus, Dorf klein am unteren Rand
uniform vec2 uPtr, uFocus;
varying float vA;
void main() {
  float t = uTime * aux.y + aux.x * 40.0;
  float depth = position.z; // 0 = beim Dorf, 1 = im Vordergrund
  vec2 p = vec2(position.x * (uHalf / uScale + 0.05), position.y);
  p += vec2(sin(t * 0.37) + 0.5 * sin(t * 0.91 + aux.x * 9.0), cos(t * 0.29) + 0.6 * sin(t * 0.71 + aux.x * 4.0)) * vec2(0.036, 0.021) / sqrt(uScale); // auch vor dem kleinen Dorf im Spiel sichtbar unterwegs
  float zoom = mix(uZoomV, uZoomN, depth);
  vec2 s = (p - vec2(uPtr.x, uPtr.y * 0.5) * uPar * mix(0.5, 1.0, depth) - uFocus) * zoom + uFocus;
  float b = pow(0.5 + 0.5 * sin(t * 1.3 + aux.x * 21.0), 3.0); // langes Glimmen, kurzes Aufleuchten
  vA = (0.4 + 0.6 * b) * (1.0 - uFade) * mix(0.7, 1.0, depth) * step(aux.x, uDensity); // schmale Bildschirme: weniger
  gl_PointSize = aux.z * uDpr * mix(0.8, 1.25, depth) * (0.7 + 0.3 * b) * sqrt(zoom * uScale);
  s *= uScale;
  gl_Position = vec4(s.x / uHalf, s.y * 2.0 - 1.0, 0.0, 1.0);
}`;
export const FLY_FRAG = /* glsl */ `
precision mediump float;
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5);
  // smoothstep nur mit aufsteigenden Kanten: umgekehrt ist es in GLSL undefiniert
  float core = 1.0 - smoothstep(0.03, 0.1, d), glow = exp(-d * d * 22.0) * (1.0 - smoothstep(0.3, 0.5, d));
  float a = min(1.0, core + glow * 0.75) * vA;
  if (a < 0.003) discard;
  vec3 c = mix(vec3(0.89, 0.66, 0.3), vec3(1.0, 0.93, 0.7), core);
  gl_FragColor = vec4(c, a); // additiv: three rechnet Farbe × Alpha
}`;

export class TitleScene {
  constructor({ quality = 'voll', reduced = false } = {}) {
    this.quality = quality;
    this.reduced = !!reduced;
    this.settings = sceneSettings(quality, this.reduced);
    this.target = [0, 0]; // Zeigerziel
    this.ptr = [0, 0]; // geglätteter Zeiger
    this.clock = 0;
    this.push = null; // laufende Kamerafahrt { t, resolve, timer }
    this.entered = false;
    this.backdrop = false; // Einrichtung: ohne Mond
    this.settling = 0; // Beginn des Einblendens nach der Kamerafahrt
    this.scale = 1; // sinkt, wenn das Gerät die Bilder nicht schafft
    this.ad = adaptState(); // Messwerte der Auflösungs-Anpassung
    this.planned = 0; // geplanter Abstand des laufenden Bildes (0 = nicht messen)
    this.raf = 0;
    this.timer = 0; // wartender Zeitgeber bis zum nächsten Bild
    this.activeAt = 0; // letzte Zeigerbewegung oder Kamerafahrt
    this.anchor = [0, 0]; // Zeigerstelle bei der letzten Aktivität
    this.paused = false; // offener Dialog: Standbild
    this.woke = 0; // Wanduhrzeit des letzten Bildaufrufs
    this.token = 0; // erhöht bei dispose(): ein noch ladendes start() bricht dann ab
    this.renderer = null;
  }

  get running() {
    return !!this.renderer;
  }

  async start(canvas) {
    if (!this.settings || this.renderer || !canvas) return !!this.renderer;
    const token = ++this.token;
    try {
      if (typeof window === 'undefined' || typeof document === 'undefined') return false;
      const T = await import('../vendor/three-fx.min.js');
      if (token !== this.token) return false; // inzwischen freigegeben
      this.build(T, canvas);
      this.activeAt = performance.now();
      this.kick();
      return true;
    } catch {
      this.release();
      return false;
    }
  }

  build(T, canvas) {
    const st = this.settings;
    this.canvas = canvas;
    const renderer = new T.WebGLRenderer({ canvas, alpha: false, antialias: false, powerPreference: 'low-power' });
    renderer.setClearColor(0x0b1020, 1);
    this.renderer = renderer;
    this.scene = new T.Scene();
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const m = moonPlacement(1, 1);
    this.mat = new T.ShaderMaterial({
      vertexShader: SCENE_VERT, fragmentShader: sceneFrag(false), depthTest: false, depthWrite: false,
      uniforms: {
        uRes: { value: new T.Vector2(1, 1) }, uPtr: { value: new T.Vector2(0, 0) }, uFocus: { value: new T.Vector2(...FOCUS) },
        uMoon: { value: new T.Vector3(m.x, m.y, m.r) },
        // vec4 als Float32Array: das three-Paket enthält kein Vector4
        uZoom: { value: new Float32Array([1, 1, 1, 1]) }, uPar: { value: new Float32Array(PARALLAX) },
        uTime: { value: 0 }, uFog: { value: 1 }, uFade: { value: 0 }, uHalf: { value: 0.5 }, uStar: { value: new Float32Array(4) },
      },
    });
    this.plane = new T.Mesh(new T.PlaneGeometry(2, 2), this.mat);
    this.plane.frustumCulled = false;
    this.scene.add(this.plane);

    const { pos, aux } = fireflyData(st.fireflies);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('aux', new T.BufferAttribute(aux, 3));
    this.flyMat = new T.ShaderMaterial({
      vertexShader: FLY_VERT, fragmentShader: FLY_FRAG, transparent: true, depthTest: false, depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 }, uDpr: { value: 1 }, uHalf: { value: 0.5 }, uDensity: { value: 1 }, uFade: { value: 0 }, uZoomN: { value: 1 }, uZoomV: { value: 1 },
        uPar: { value: PARALLAX[3] }, uScale: { value: 1 }, uPtr: { value: new T.Vector2(0, 0) }, uFocus: { value: new T.Vector2(...FOCUS) },
      },
    });
    this.flies = new T.Points(g, this.flyMat);
    this.flies.frustumCulled = false;
    this.flies.renderOrder = 1;
    this.scene.add(this.flies);

    this.onResize = () => this.size();
    this.onVisible = () => (document.hidden ? this.stop() : this.kick());
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisible);
    if (st.parallax) {
      this.onPointer = (e) => this.setPointer((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
      window.addEventListener('pointermove', this.onPointer, { passive: true });
      // Neigung nur, wenn der Browser nicht um Erlaubnis fragen muss (iOS): niemals nachfragen
      const DOE = window.DeviceOrientationEvent;
      if (DOE && typeof DOE.requestPermission !== 'function') {
        this.tiltBase = null;
        this.onTilt = (e) => {
          if (e.beta == null || e.gamma == null) return;
          this.tiltBase ??= e.beta;
          this.setPointer(...tiltToPointer(e.beta, e.gamma, this.tiltBase));
        };
        window.addEventListener('deviceorientation', this.onTilt);
      }
    }
    this.size();
  }

  size() {
    if (!this.renderer) return;
    const c = this.canvas;
    const w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight;
    const dpr = Math.max(0.5, Math.min(devicePixelRatio || 1, this.settings.dpr) * this.scale);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    const m = moonPlacement(w, h);
    const u = this.mat.uniforms;
    u.uRes.value.set(w * dpr, h * dpr);
    u.uMoon.value.set(m.x, this.backdrop ? 3 : m.y, m.r); // 3: weit über dem Bild
    u.uHalf.value = this.flyMat.uniforms.uHalf.value = w / h / 2;
    this.flyMat.uniforms.uDpr.value = dpr;
    this.flyMat.uniforms.uDensity.value = fireflyDensity(w, h);
    this.draw(); // sofort neu zeichnen, kein schwarzes Bild nach dem Drehen
  }

  // Zeiger oder Neigung. Als Aktivität zählt nur eine merkliche Änderung (> 0,02) gegenüber der Stelle bei der letzten
  // Aktivität: Ein in der Hand gehaltenes Handy zittert ständig ein wenig und erreicht sonst nie den Leerlauf.
  // Gegen den Anker statt gegen das letzte Ereignis gemessen, damit langsame Bewegungen in kleinen Schritten zählen.
  setPointer(x, y) {
    this.target = clampPointer(x, y);
    const a = this.anchor;
    if (Math.abs(this.target[0] - a[0]) <= 0.02 && Math.abs(this.target[1] - a[1]) <= 0.02) return;
    this.anchor = [...this.target];
    const idle = performance.now() - this.activeAt >= IDLE_MS;
    this.activeAt = performance.now();
    if (idle && this.timer) this.kick(); // aus dem Leerlauf-Takt sofort zurück
  }

  enterVillage() {
    if (!this.renderer || !this.settings.push || this.entered) return Promise.resolve();
    if (this.push) return this.push.promise;
    const push = { t: 0, start: performance.now() };
    push.promise = new Promise((resolve) => {
      push.resolve = resolve;
      // Sicherung: läuft der Tab im Hintergrund (kein Bild), trotzdem rechtzeitig fertig melden
      push.timer = setTimeout(() => this.finishPush(), PUSH_SECS * 1000 + 400);
    });
    this.push = push;
    this.kick();
    return push.promise;
  }

  finishPush() {
    const p = this.push;
    if (!p) return;
    clearTimeout(p.timer);
    this.push = null;
    this.entered = true;
    this.apply(pushState(1));
    this.draw();
    this.stop(); // Bild bleibt abgeblendet stehen, bis der Aufrufer dispose() ruft
    p.resolve();
  }

  // Hinter der Einrichtung (on) steht der Mond nicht: Dort liegen Reiter und Schalter. Jeder Wechsel zwischen Titel und
  // Einrichtung blendet das ruhige Bild weich aus dem Nachtblau ein, auch nach der Kamerafahrt.
  setBackdrop(on) {
    if (this.backdrop === !!on && !this.entered) return;
    this.backdrop = !!on;
    if (!this.renderer) return; // start() übernimmt es
    this.entered = false;
    this.settling = this.activeAt = performance.now();
    this.size();
    this.kick();
  }

  // Schleife anstoßen: zeichnet sofort; ein wartender Zeitgeber wird abgebrochen
  kick() {
    if (!this.renderer || this.raf || this.entered || document.hidden) return;
    if (this.timer) { clearTimeout(this.timer); this.timer = 0; } else this.last = performance.now();
    this.planned = 0; // außer der Reihe: kein Messwert
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  // nächstes Bild planen: kurz vor Ablauf per Zeitgeber, dann im Bildschirmtakt zeichnen
  schedule(gap) {
    // schon geplant (z. B. kick() aus size(), wenn adaptScale die Auflösung ändert): keine zweite Schleife anlegen
    if (this.raf || this.timer || gap === null || !this.renderer || this.entered || document.hidden) return;
    this.planned = planFor(gap, this.settings.fps); // Maßstab für die Auflösungs-Anpassung (Leerlauf zählt nicht)
    const wait = gap - (performance.now() - this.woke) - 4; // Wanduhr gegen Wanduhr, siehe frame()
    // kein Zeitgeber, wenn das nächste Bild ohnehin beim nächsten Takt fällig ist (z. B. „voll“ im Titel: 60 Bilder/s)
    if (wait <= 0) { this.raf = requestAnimationFrame((t) => this.frame(t)); return; }
    this.timer = setTimeout(() => { this.timer = 0; this.raf = requestAnimationFrame((t) => this.frame(t)); }, wait);
  }

  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    clearTimeout(this.timer);
    this.raf = this.timer = 0;
  }

  // Unter offenem Dialog: Standbild; beim Schließen weiter. Nur auf Wechsel reagieren: der Beobachter meldet jede
  // open-Änderung, auch von Dialogen, die den Zustand nicht ändern (z. B. Hilfe zu, Rückfrage schon offen)
  pause(on) {
    if (this.paused === !!on) return;
    this.paused = !!on;
    if (!on) { this.activeAt = performance.now(); this.kick(); }
  }

  frame(now) {
    this.raf = 0;
    // Aufwachzeit nach Wanduhr: der rAF-Zeitstempel kann deutlich vor dem Aufruf liegen (gemessen bis 13 ms)
    this.woke = performance.now();
    const real = now - this.last;
    this.last = now;
    const dt = Math.min(0.1, real / 1000);
    const s = adaptScale(this.ad, real, this.planned, now);
    if (s !== this.scale) { this.scale = s; this.size(); }
    this.clock += dt * this.settings.timeScale;
    // Zeiger weich nachführen; bei reduzierter Bewegung bleibt alles stehen
    const k = this.settings.parallax ? 1 - Math.exp(-dt * 2.5) : 0;
    this.ptr[0] += (this.target[0] - this.ptr[0]) * k;
    this.ptr[1] += (this.target[1] - this.ptr[1]) * k;
    let ps = pushState(0);
    if (this.push) {
      this.push.t = (now - this.push.start) / 1000 / PUSH_SECS; // nach Uhr: pünktlich auch bei ruckelnden Bildern
      ps = pushState(this.push.t);
      if (this.push.t >= 1) return this.finishPush();
    }
    if (this.settling) {
      const k = (now - this.settling) / 900;
      if (k < 1 && this.settings.timeScale) { ps.fade = 1 - Math.max(0, k); this.activeAt = now; } else this.settling = 0; // Standbild: sofort da
    }
    const star = this.settings.timeScale ? shootingStar(this.clock) : null;
    starUniform(this.mat.uniforms.uStar.value, star, this.mat.uniforms.uHalf.value);
    this.apply(ps);
    this.draw();
    if (this.push) this.activeAt = now;
    this.schedule(titleGap(this.settings, { push: !!this.push, idle: star ? 0 : now - this.activeAt, paused: this.paused })); // 30 Bilder/s, im Leerlauf 12
  }

  apply(ps) {
    if (!this.mat) return;
    const u = this.mat.uniforms, f = this.flyMat.uniforms;
    u.uTime.value = f.uTime.value = this.clock;
    u.uZoom.value.set(ps.zoom);
    u.uPtr.value.set(this.ptr[0] * ps.calm, this.ptr[1] * ps.calm);
    f.uPtr.value.copy(u.uPtr.value);
    u.uFog.value = 1 + ps.fog;
    u.uFade.value = f.uFade.value = ps.fade;
    f.uZoomV.value = ps.zoom[2];
    f.uZoomN.value = ps.zoom[3];
  }

  draw() {
    if (this.renderer) this.renderer.render(this.scene, this.camera);
  }

  release() {
    this.stop();
    if (this.push) { clearTimeout(this.push.timer); this.push.resolve(); this.push = null; }
    if (typeof window !== 'undefined') {
      if (this.onResize) window.removeEventListener('resize', this.onResize);
      if (this.onPointer) window.removeEventListener('pointermove', this.onPointer);
      if (this.onTilt) window.removeEventListener('deviceorientation', this.onTilt);
    }
    if (this.onVisible && typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVisible);
    this.onResize = this.onPointer = this.onTilt = this.onVisible = null;
    this.plane?.geometry.dispose();
    this.mat?.dispose();
    this.flies?.geometry.dispose();
    this.flyMat?.dispose();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss?.();
    this.renderer = this.scene = this.plane = this.mat = this.flies = this.flyMat = this.canvas = null;
  }

  // Alles freigeben; mehrfacher Aufruf schadet nicht
  dispose() {
    this.token++;
    this.release();
  }
}
