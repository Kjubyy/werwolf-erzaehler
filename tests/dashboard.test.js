import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../js/game.js';
import { setPlayers, setRole, setPlayerDead } from '../js/players.js';
import { stageNote, victimChoices } from '../js/dashboard.js';

const game = () => setRole(setRole(setPlayers(createGame('standard', ['werwolf', 'seherin', 'hexe']), ['Anna', 'Ben', 'Cem']), 'p2', 'seherin'), 'p3', 'dorf');

test('Bühne: Rolle lebender Spieler bleibt verdeckt', () => {
  const g = game();
  assert.equal(stageNote(g, g.players[1]), null);
  assert.equal(stageNote(g, g.players[0]), null); // keine Rolle
});

test('Bühne: Tote zeigen ihre Rolle, Dorfbewohner nie', () => {
  let g = setPlayerDead(game(), 'p2', true);
  assert.equal(stageNote(g, g.players[1]), 'Seherin');
  g = setPlayerDead(g, 'p3', true);
  assert.equal(stageNote(g, g.players[2]), null);
});

test('Opfer-Auswahl: Lebende und in dieser Runde Gestorbene, keine alten Toten', () => {
  let g = setPlayers(createGame('standard', ['werwolf', 'seherin']), ['Anna', 'Ben', 'Cem']);
  g = setPlayerDead(g, 'p1', true); // Runde 1
  assert.deepEqual(victimChoices(g).map((p) => p.name), ['Anna', 'Ben', 'Cem']);
  g = { ...g, round: 2 };
  assert.deepEqual(victimChoices(g).map((p) => p.name), ['Ben', 'Cem']);
  g = setPlayerDead(g, 'p2', true); // Runde 2: bleibt sichtbar, damit man den Haken zurücknehmen kann
  assert.deepEqual(victimChoices(g).map((p) => p.name), ['Ben', 'Cem']);
});
