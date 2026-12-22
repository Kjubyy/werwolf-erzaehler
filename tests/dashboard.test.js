import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../js/game.js';
import { setPlayers, setRole, setPlayerDead } from '../js/players.js';
import { stageNote } from '../js/dashboard.js';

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
