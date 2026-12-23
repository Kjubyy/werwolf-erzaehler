import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sunSpot, gameScale, frameGap, GAME_FPS } from '../js/fx.js';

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
  assert.equal(frameGap({ quality: 'sparsam' }), 1000 / GAME_FPS.sparsam);
});
