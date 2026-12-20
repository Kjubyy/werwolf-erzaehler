import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, next, currentStep } from '../js/game.js';
import {
  setPlayers, addPlayer, setRole, setPlayerDead, usePotion, protect, lastProtected, setMayor,
  toggleLover, toggleCharmed, grievingLover, mayorDead, undo, history, assignableRoles, withPlayerFields,
} from '../js/players.js';

const base = () => setPlayers(createGame('neumond', ['werwolf', 'seherin', 'hexe', 'heiler', 'amor', 'hauptmann']), ['Anna', 'Ben', 'Cem', 'Dora', ' anna ', '']);

test('Spieler: Namen bereinigt, keine Doppelten, Rollen ohne Bürgermeister-Titel', () => {
  const g = base();
  assert.deepEqual(g.players.map((p) => p.name), ['Anna', 'Ben', 'Cem', 'Dora']);
  const roles = assignableRoles(g).map((r) => r.id);
  assert.ok(roles.includes('dorf') && roles.includes('seherin'));
  assert.ok(!roles.includes('hauptmann'));
  assert.equal(addPlayer(g, 'ben'), g);
  assert.equal(addPlayer(g, 'Emil').players.at(-1).name, 'Emil');
});

test('Spieler: Rolle stirbt erst, wenn alle ihre Spieler tot sind', () => {
  let g = base();
  g = setRole(g, 'p1', 'werwolf');
  g = setRole(g, 'p2', 'werwolf');
  g = setRole(g, 'p3', 'seherin');
  g = setPlayerDead(g, 'p1', true);
  assert.ok(!g.dead.includes('werwolf'));
  g = setPlayerDead(g, 'p2', true);
  assert.ok(g.dead.includes('werwolf'));
  g = setPlayerDead(g, 'p3', true);
  assert.ok(g.dead.includes('seherin'));
  g = setPlayerDead(g, 'p3', false);
  assert.ok(!g.dead.includes('seherin'));
});

test('Spieler: Verlauf und Rückgängig stellen Spieler, Tracker und tote Rollen wieder her', () => {
  let g = setRole(base(), 'p3', 'seherin');
  const step = currentStep(g).id;
  g = setPlayerDead(g, 'p3', true);
  assert.ok(g.dead.includes('seherin'));
  assert.equal(history(g)[0].text, 'Cem (Seherin) ist tot');
  g = undo(g);
  assert.ok(!g.dead.includes('seherin'));
  assert.equal(g.players[2].dead, false);
  assert.equal(currentStep(g).id, step);
  assert.equal(history(g)[0].text, 'Cem ist Seherin');
  assert.equal(undo(withPlayerFields(createGame('standard', ['werwolf']))).log.length, 0);
});

test('Hexe: jeder Trank einmal, mit Runde', () => {
  let g = usePotion(base(), 'heal', true);
  assert.equal(g.track.heal, 1);
  assert.equal(usePotion(g, 'heal', true), g);
  g = usePotion(g, 'poison', true);
  assert.equal(g.track.poison, 1);
  assert.equal(undo(g).track.poison, null);
});

test('Heiler: nicht zweimal hintereinander dieselbe Person', () => {
  let g = protect(base(), 'p1');
  assert.equal(g.track.protect[1], 'p1');
  while (g.round === 1) g = next(g);
  assert.equal(lastProtected(g), 'p1');
  assert.equal(protect(g, 'p1'), g);
  g = protect(g, 'p2');
  assert.equal(g.track.protect[2], 'p2');
});

test('Verliebte: höchstens zwei, Tod schlägt den Partner nur vor', () => {
  let g = toggleLover(toggleLover(base(), 'p1'), 'p2');
  assert.equal(toggleLover(g, 'p3'), g);
  g = setPlayerDead(g, 'p1', true);
  assert.equal(grievingLover(g).name, 'Ben');
  assert.equal(g.players[1].dead, false); // nichts automatisch
});

test('Bürgermeister und Verzauberte', () => {
  let g = setMayor(base(), 'p4');
  assert.equal(g.track.mayor, 'p4');
  g = setPlayerDead(g, 'p4', true);
  assert.equal(mayorDead(g).name, 'Dora');
  g = setMayor(g, 'p1');
  assert.equal(mayorDead(g), null);
  g = toggleCharmed(toggleCharmed(g, 'p2'), 'p3');
  assert.deepEqual(g.track.charmed, ['p2', 'p3']);
  assert.deepEqual(toggleCharmed(g, 'p2').track.charmed, ['p3']);
});

test('Spielerverwaltung ist optional: ohne Spieler bleibt alles wie bisher', () => {
  const g = createGame('standard', ['werwolf']);
  const w = withPlayerFields(g);
  assert.deepEqual(w.players, []);
  assert.equal(setPlayerDead(w, 'p1', true), w);
});
