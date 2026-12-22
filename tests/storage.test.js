import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGame, serializeGame, MAX_LOG, SCHEMA } from '../js/storage.js';
import { createGame, setDead } from '../js/game.js';
import { setPlayers, setRole, usePotion } from '../js/players.js';

const base = () => setPlayers(createGame('neumond', ['werwolf', 'seherin', 'hexe']), ['Anna', 'Ben']);

test('Speichern und Laden ergibt denselben Spielstand (mit Version)', () => {
  const g = usePotion(setRole(base(), 'p1', 'seherin'), 'heal', true);
  const back = parseGame(serializeGame(g));
  assert.equal(back.v, SCHEMA);
  assert.deepEqual(back.players, g.players);
  assert.deepEqual(back.track, g.track);
  assert.equal(back.log.length, g.log.length);
});

test('Kaputtes JSON, falsche Version und unbekannter Modus werden verworfen', () => {
  assert.equal(parseGame('{kaputt'), null);
  assert.equal(parseGame(null), null);
  assert.equal(parseGame(JSON.stringify({ ...base(), v: 99 })), null);
  assert.equal(parseGame(JSON.stringify({ ...base(), mode: 'x' })), null);
  assert.equal(parseGame(JSON.stringify({ ...base(), index: 99 })), null);
});

test('Beschädigte Teilfelder werden repariert statt abzustürzen', () => {
  const g = { ...base(), track: { protect: null, lovers: 'x', charmed: [1, 'p1', 'p9'], mayor: 'p9', heal: 'a' },
    log: [{ text: 'ohne before' }, null], events: { 2: 'x', 3: { kind: 'dauerhaft', title: 5, active: true } },
    players: [{ id: 'p1', name: 'Anna', role: 'erfunden', dead: false }, { id: 'p1', name: 'doppelt', role: null, dead: false }] };
  const back = parseGame(JSON.stringify(g));
  assert.deepEqual(back.track, { heal: null, poison: null, protect: {}, mayor: null, lovers: [], charmed: ['p1'] });
  assert.deepEqual(back.log, []);
  assert.deepEqual(back.events, { 3: { kind: 'dauerhaft', title: '', active: true } });
  assert.deepEqual(back.players, [{ id: 'p1', name: 'Anna', role: null, dead: false }]);
});

test('Älterer Spielstand ohne Version und Spieler-Felder wird geladen', () => {
  const old = { mode: 'standard', roles: ['werwolf'], dead: [], round: 1, index: 0, ended: null };
  const back = parseGame(JSON.stringify(old));
  assert.equal(back.eventEvery, 1);
  assert.deepEqual(back.players, []);
});

test('Verlauf wird beim Speichern gekürzt', () => {
  let g = base();
  for (let i = 0; i < MAX_LOG + 30; i++) g = usePotion(g, 'heal', i % 2 === 0);
  assert.equal(JSON.parse(serializeGame(g)).log.length, MAX_LOG);
});

test('callDead: alter Stand ohne Feld lädt als false, true bleibt true', () => {
  const g = createGame('standard', ['seherin']);
  const { callDead, ...old } = g;
  assert.equal(parseGame(JSON.stringify(old)).callDead, false);
  assert.equal(parseGame(JSON.stringify({ ...g, callDead: true })).callDead, true);
});

test('Chronik wird gespeichert und geprüft gelesen', async () => {
  const { createGame } = await import('../js/game.js');
  const { createChronicle, enterStep } = await import('../js/chronicle.js');
  const g = createGame('standard', ['werwolf', 'seherin']);
  const c = enterStep(createChronicle(), { round: 1, phase: 'night', stepId: 'nacht', label: 'Nacht' }, 1000);
  const back = parseGame(serializeGame({ ...g, chronicle: c }));
  assert.equal(back.chronicle.entries.length, 1);
  const junk = parseGame(serializeGame({ ...g, chronicle: 'kaputt' }));
  assert.deepEqual(junk.chronicle.entries, []);
});

test('Todesrunde übersteht Speichern und Laden, alte Spielstände bekommen 0', () => {
  const g = setDead(base(), 'seherin', true);
  assert.deepEqual(parseGame(serializeGame(g)).deadAt, { seherin: 1 });
  const old = { mode: 'standard', roles: ['werwolf', 'seherin'], dead: ['seherin'], round: 3, index: 0, ended: null };
  assert.deepEqual(parseGame(JSON.stringify(old)).deadAt, { seherin: 0 });
  assert.deepEqual(parseGame(JSON.stringify({ ...old, deadAt: { seherin: 'x', hexe: 2 } })).deadAt, { seherin: 0 });
});
