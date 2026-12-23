import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sunSpot, gameScale, frameGap, GAME_FPS, adaptScale, adaptState } from '../js/fx.js';
import { IDLE_MS, IDLE_FPS } from '../js/title-scene.js';

const horizon = (w, h) => h * (1 - (0.06 + 0.3 * gameScale(w, h))); // Horizonthöhe in CSS-Pixeln
// Szenenkoordinaten zurück in CSS-Pixel
const css = (s, w, h) => ({ x: w / 2 + s.x * h, y: h * (1 - s.y), r: s.r * h });
const spot = (rects, w = 390, h = 844, keep) => sunSpot(rects, w, h, gameScale(w, h), keep);
const band = (top, bottom, left = 0, right = 390) => ({ left, right, top, bottom });
const touches = (s, b, w = 390, h = 844) => {
  const c = css(s, w, h);
  return Math.hypot(Math.max(b.left - c.x, 0, c.x - b.right), Math.max(b.top - c.y, 0, c.y - b.bottom)) <= c.r * 1.6;
};

test('Sonne: ohne Inhalte rechts in Horizonthöhe, steigt von unten auf', () => {
  const s = spot([]), c = css(s, 390, 844);
  assert.equal(s.disc, true);
  assert.ok(Math.abs(c.x - 0.86 * 390) < 0.01 && Math.abs(c.y - horizon(390, 844)) < 0.01);
  assert.ok(Math.abs(s.rise - (s.y + 0.1)) < 1e-9);
});

test('Sonne: auf schmalen Geräten kleiner, am großen Bildschirm wie bisher', () => {
  assert.ok(css(spot([]), 390, 844).r < 30);
  assert.ok(css(spot([], 360, 640), 360, 640).r < 30);
  assert.equal(spot([], 1920, 1080).r, 0.055);
});

test('Sonne: weicht Inhalten in Horizonthöhe zur Seite aus', () => {
  const y = horizon(390, 844);
  const s = spot([band(y - 20, y + 20, 200, 390)]);
  assert.equal(s.disc, true);
  assert.ok(s.x < 0, `x=${s.x} liegt nicht links`);
});

test('Sonne: sucht eine freie Höhe zwischen Vorschau und „Weiter“', () => {
  const content = [band(0, 560), band(668, 844)]; // gut 100 px frei, Horizont (722) ist belegt
  const s = spot(content), c = css(s, 390, 844);
  assert.equal(s.disc, true);
  assert.ok(c.y > 560 && c.y < 668, `y=${c.y}`);
  assert.ok(content.every((b) => !touches(s, b)));
});

test('Sonne: über Inhalten nur ein kurzes Aufgehen, sie kreuzt nichts', () => {
  const content = [band(300, 844)];
  const s = spot(content);
  assert.equal(s.disc, true);
  assert.ok(content.every((b) => !touches(s, b)));
  assert.ok(s.rise <= 0.6 * s.r + 1e-9, `rise=${s.rise}`);
});

test('Sonne: kein freier Platz → keine Scheibe', () => {
  assert.equal(spot([band(0, 844)]).disc, false);
});

test('Sonne: bleibt, wo sie ist, solange die Stelle frei ist', () => {
  const first = spot([band(560, 844)]);
  assert.deepEqual(spot([], 390, 844, first), { ...first, rise: first.y + 0.1 });
  assert.notEqual(spot([band(0, 560)], 390, 844, first).y, first.y);
});

test('Sonne: findet auf dem kleinen Handy Platz neben der Karte', () => {
  // gemessen auf „Morgen“, 360×640, mit Stumm-Hinweis
  const content = [band(20, 96, 20, 340), band(118, 413, 75, 285), band(421, 447, 98, 262), band(455, 495, 20, 340), band(503, 522, 68, 292), band(544, 620, 20, 340)];
  const s = spot(content, 360, 640);
  assert.equal(s.disc, true);
  assert.ok(content.every((b) => !touches(s, b, 360, 640)));
});

test('Sonne: nach Drehen oder Verkleinern bleibt keine Stelle außerhalb des Bildes', () => {
  const quer = sunSpot([], 844, 390, gameScale(844, 390));
  const s = spot([], 390, 844, quer), c = css(s, 390, 844);
  assert.equal(s.disc, true);
  assert.ok(c.x >= c.r && c.x <= 390 - c.r, `x=${c.x}`);
});

test('Takt: Funken flüssig, sonst gedeckelt je Qualität', () => {
  assert.equal(frameGap({ quality: 'voll', sparks: true }), 0);
  assert.equal(frameGap({ quality: 'voll' }), 1000 / GAME_FPS.voll);
  assert.equal(frameGap({ quality: 'sparsam', busy: true }), 1000 / GAME_FPS.sparsam); // ohne Übergang ruht „sparsam“ (6.4)
});

test('Auflösung: senkt bei wiederholt langsamen Bildern, auch über 250 ms', () => {
  const st = adaptState();
  for (let i = 0; i < 24; i++) adaptScale(st, 400, 33, i * 400);
  assert.equal(st.scale, 0.8);
});

test('Auflösung: einzelne Spitzen und Sperrzeit ändern nichts', () => {
  const st = adaptState();
  for (let i = 0; i < 24; i++) adaptScale(st, i % 6 ? 34 : 500, 33, i * 34);
  assert.equal(st.scale, 1);
  st.ignoreUntil = 10_000;
  for (let i = 0; i < 48; i++) adaptScale(st, 200, 33, 9000 + i);
  assert.equal(st.scale, 1);
});

test('Auflösung: erholt sich nach 10 s pünktlicher Bilder, nie über 1', () => {
  const st = adaptState();
  for (let i = 0; i < 24; i++) adaptScale(st, 100, 33, i * 100);
  assert.equal(st.scale, 0.8);
  let t = 2400;
  for (; t < 2400 + 9000; t += 34) adaptScale(st, 34, 33, t);
  assert.equal(st.scale, 0.8);
  for (; t < 2400 + 12000; t += 34) adaptScale(st, 34, 33, t);
  assert.equal(st.scale, 1);
});

test('Auflösung: ohne geplanten Abstand (erstes Bild nach Pause) keine Messung', () => {
  const st = adaptState();
  for (let i = 0; i < 48; i++) adaptScale(st, 5000, 0, i);
  assert.equal(st.scale, 1);
  assert.equal(st.samples.length, 0);
});

test('Auflösung: Pendeln an der Grenze verlängert die Wartezeit bis 5 min', () => {
  const st = adaptState();
  let t = 0;
  // Bilder mit ms Abstand liefern, bis sich die Stufe ändert (höchstens bis `limit`)
  const until = (ms, limit) => { const s = st.scale; for (; t < limit && st.scale === s; t += ms) adaptScale(st, ms, 33, t); };
  until(100, 10_000); // langsam: senken
  assert.equal(st.scale, 0.8);
  assert.equal(st.wait, 10_000);
  const waits = [];
  for (let i = 0; i < 8; i++) {
    until(34, t + st.wait + 2000); // pünktlich: nach der Wartezeit hochschalten
    assert.equal(st.scale, 1);
    until(100, t + 10_000); // gleich wieder langsam: senken, Wartezeit verdoppeln
    assert.equal(st.scale, 0.8);
    waits.push(st.wait);
  }
  assert.deepEqual(waits, [20_000, 40_000, 80_000, 160_000, 300_000, 300_000, 300_000, 300_000]);
});

test('Auflösung: 50-Hz-Gerät mit 30er-Plan (40 ms je Bild, etwas Streuung) erholt sich', () => {
  const st = adaptState();
  st.scale = 0.8;
  for (let t = 0; t < 12_000; t += 41) adaptScale(st, 41, 1000 / 30, t); // 41/33,3 = 1,23: über 1,2, unter 1,25
  assert.equal(st.scale, 1);
});

test('Takt: Leerlauf nach 15 s mit 12 Bildern/s, „sparsam“ ruht ohne Übergang', () => {
  assert.equal(frameGap({ quality: 'voll', idle: IDLE_MS - 1 }), 1000 / GAME_FPS.voll);
  assert.equal(frameGap({ quality: 'voll', idle: IDLE_MS }), 1000 / IDLE_FPS);
  assert.equal(frameGap({ quality: 'voll', busy: true, idle: IDLE_MS }), 1000 / GAME_FPS.voll);
  assert.equal(frameGap({ quality: 'sparsam' }), null);
  assert.equal(frameGap({ quality: 'sparsam', busy: true }), 1000 / GAME_FPS.sparsam);
  assert.equal(frameGap({ quality: 'sparsam', sparks: true }), 0);
});

test('Takt: bei Regen kein Leerlauf-Takt (Regenstriche würden springen)', () => {
  assert.equal(frameGap({ quality: 'voll', idle: IDLE_MS, rain: true }), 1000 / GAME_FPS.voll);
  assert.equal(frameGap({ quality: 'voll', idle: IDLE_MS, rain: false }), 1000 / IDLE_FPS);
  assert.equal(frameGap({ quality: 'sparsam', rain: true }), null); // „sparsam“ ruht auch bei Regen, die Striche entfallen dort (rainLines 0)
});

test('Takt: offener Dialog → Schleife ruht nach dem Ausblenden', () => {
  assert.equal(frameGap({ quality: 'voll', dialog: true }), null);
  assert.equal(frameGap({ quality: 'voll', dialog: true, busy: true }), 1000 / GAME_FPS.voll); // Mond blendet noch aus
});

test('Takt: reduzierte Bewegung → nur Übergänge werden gezeichnet', () => {
  assert.equal(frameGap({ quality: 'voll', reduced: true }), null);
  assert.equal(frameGap({ quality: 'voll', reduced: true, busy: true }), 1000 / GAME_FPS.voll);
});

// Effekt-Ebene nach dem Spiel freigeben: lädt three.js noch, während dispose() kommt (Spiel sofort beendet),
// darf das hängende ensure() danach keine Ebene samt WebGL-Kontext mehr aufbauen
test('ensure baut nach einem dispose während des Ladens nicht mehr auf', async () => {
  const keep = { document: globalThis.document, window: globalThis.window, caf: globalThis.cancelAnimationFrame };
  globalThis.document = { removeEventListener() {}, body: { classList: { remove() {} } } };
  globalThis.window = {};
  globalThis.cancelAnimationFrame = () => {};
  try {
    const { FxLayer } = await import('../js/fx.js');
    const fx = new FxLayer({ quality: 'voll' });
    let built = 0;
    fx.build = () => { built++; fx.renderer = {}; };
    let done;
    fx.loading = new Promise((r) => { done = r; });
    const first = fx.ensure();
    fx.dispose();
    done({});
    assert.equal(await first, false);
    assert.equal(built, 0);
    assert.equal(fx.renderer, null);
    // ein neues ensure() nach dem dispose() baut wie gewohnt auf
    fx.loading = Promise.resolve({});
    assert.equal(await fx.ensure(), true);
    assert.equal(built, 1);
  } finally {
    globalThis.document = keep.document;
    globalThis.window = keep.window;
    globalThis.cancelAnimationFrame = keep.caf;
  }
});
