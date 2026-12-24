import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, roundSteps } from '../js/game.js';
import { ROLES } from '../js/roles.js';
import { rows, randomWave, bend, curve, flightAt, flightMs, MID } from '../js/path.js';

const all = ROLES.map((r) => r.id);

test('Pfad: alle Schritte passen in die Höhe, die Sonne steht zwischen Nacht und Tag', () => {
  for (const round of [1, 2]) {
    const steps = roundSteps({ ...createGame('neumond', all), round });
    for (const h of [330, 560, 900]) {
      const { row, ys, sun } = rows(steps, h);
      assert.ok(ys.at(-1) + row / 2 <= h + 0.01, `Runde ${round}, ${h}px: letzter Schritt ragt hinaus`);
      const day = steps.findIndex((s) => s.phase === 'day');
      assert.ok(ys[day - 1] < sun && sun < ys[day]);
      assert.ok(ys.every((y, i) => !i || y > ys[i - 1]));
    }
  }
});

test('Pfad: weicht höchstens 8 px von der Mitte ab und hat keinen Knick', () => {
  for (let n = 0; n < 50; n++) {
    const w = randomWave();
    let last = null;
    for (let y = 0; y < 600; y++) {
      assert.ok(Math.abs(bend(w, y) - MID) <= 8);
      const s = bend(w, y + 1) - bend(w, y);
      if (last !== null) assert.ok(Math.abs(s - last) < 0.05, 'Knick');
      last = s;
    }
  }
  assert.match(curve([0, 24, 0, 13], 10, 100), /^M[\d.]+ 10\.00(C[-\d. ]+)+ 100\.00$/);
});

test('Flug: beginnt und endet genau am Schritt, geht nie rückwärts, bleibt nah am Pfad', () => {
  for (const [from, to] of [[20, 66], [440, 20]]) {
    const f = { from, to, seed: 3 };
    assert.deepEqual(flightAt(f, 0), { y: from, ox: 0, oy: 0 });
    const end = flightAt(f, 1);
    assert.equal(end.y, to);
    assert.ok(Math.abs(end.ox) < 1e-9 && Math.abs(end.oy) < 1e-9);
    let last = from;
    for (let t = 0; t <= 1; t += 0.01) {
      const p = flightAt(f, t);
      assert.ok(Math.sign(to - from) * (p.y - last) >= 0, 'fliegt rückwärts');
      assert.ok(Math.abs(p.ox) < 3 && Math.abs(p.oy) < 3);
      last = p.y;
    }
  }
  assert.equal(flightAt({ from: 0, to: 46, ox: 5 }, 0).ox, 5); // unterbrochener Flug: kein Sprung
  assert.ok(flightMs(46) < flightMs(420) && flightMs(5000) === 2800);
});
