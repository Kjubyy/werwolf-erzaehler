import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, next, prev, endGame, resumeGame, confirmEvent } from '../js/game.js';
import { snapshot, fxEvents } from '../js/fxevents.js';

const types = (a, b) => fxEvents(a, b).map((e) => e.type);
const until = (g, pred) => { while (!pred(snapshot(g))) g = next(g); return g; };

test('Effekte: neues Spiel bricht als Nacht herein, Schritte werden aufgedeckt', () => {
  const g = createGame('standard', ['werwolf', 'seherin']);
  assert.deepEqual(types({ key: 'start', phase: 'day', ended: null }, snapshot(g)), ['night', 'reveal']);
  assert.equal(fxEvents(null, snapshot(g))[0].instant, true); // Fortsetzen: sofort
  const g2 = next(g);
  assert.deepEqual(types(snapshot(g), snapshot(g2)), ['reveal']);
});

test('Effekte: Wechsel zu Tag und zurück zur Nacht, auch per Zurück', () => {
  let g = createGame('standard', ['werwolf']);
  g = until(g, (s) => s.phase === 'day');
  const before = prev(g);
  assert.deepEqual(types(snapshot(before), snapshot(g)), ['day', 'reveal']);
  assert.deepEqual(types(snapshot(g), snapshot(before)), ['night', 'reveal']);
});

test('Effekte: gleicher Zustand erzeugt nichts (kein Doppeln bei erneutem Rendern)', () => {
  const g = createGame('standard', ['werwolf']);
  assert.deepEqual(fxEvents(snapshot(g), snapshot(g)), []);
  assert.deepEqual(fxEvents(snapshot(g), null), []);
});

test('Effekte: Ereigniskarte und Bestätigung', () => {
  let g = createGame('neumond', ['werwolf'], { eventEvery: 1 });
  g = until(g, (s) => s.gate);
  const before = prev(g);
  assert.deepEqual(types(snapshot(before), snapshot(g)), ['event-card']);
  // Bestätigen ändert den Schritt nicht: keine neuen Effekte
  assert.deepEqual(fxEvents(snapshot(g), snapshot(confirmEvent(g, {}))), []);
});

test('Effekte: Sieg je Partei und Zurück ins Spiel', () => {
  const g = next(createGame('standard', ['werwolf']));
  const end = endGame(g, 'werwoelfe');
  assert.deepEqual(fxEvents(snapshot(g), snapshot(end)), [{ type: 'victory', id: 'end:werwoelfe', winner: 'werwoelfe' }]);
  const back = resumeGame(end);
  assert.deepEqual(types(snapshot(end), snapshot(back)), [snapshot(back).phase, 'reveal']);
});

test('Effekte ändern den Spielzustand nicht', () => {
  const g = createGame('neumond', ['werwolf', 'hexe']);
  const copy = JSON.stringify(g);
  fxEvents(null, snapshot(g));
  assert.equal(JSON.stringify(g), copy);
});
