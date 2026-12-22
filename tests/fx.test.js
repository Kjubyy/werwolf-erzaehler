import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sunSpot, gameScale } from '../js/fx.js';

const sunY = (h, s) => h * (1 - (0.06 + 0.3 * s)); // Mitte der Scheibe in CSS-Pixeln bei voller Dämmerung

test('Sonne: ohne Inhalte rechts mit Scheibe', () => {
  const w = 390, h = 844;
  assert.deepEqual(sunSpot([], w, h, gameScale(w, h)), { x: (0.86 - 0.5) * (w / h), disc: true });
});

test('Sonne: weicht Inhalten in Horizonthöhe aus', () => {
  const w = 390, h = 844, s = gameScale(w, h), y = sunY(h, s);
  const r = sunSpot([{ left: 200, right: 390, top: y - 20, bottom: y + 20 }], w, h, s);
  assert.equal(r.disc, true);
  assert.ok(r.x < 0, `x=${r.x} liegt nicht links`);
});

test('Sonne: kein freier Platz → nur Morgenrot, keine Scheibe', () => {
  const w = 390, h = 844, s = gameScale(w, h), y = sunY(h, s);
  assert.equal(sunSpot([{ left: 0, right: w, top: y - 10, bottom: y + 10 }], w, h, s).disc, false);
});
