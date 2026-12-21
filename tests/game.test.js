import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rolesForMode } from '../js/roles.js';
import { createGame, currentStep, peekNext, next, prev, setDead, setCallDead, endGame } from '../js/game.js';

const STD = ['werwolf', 'seherin', 'hexe', 'jaeger', 'amor', 'dieb', 'maedchen', 'hauptmann'];
const times = (g, n, fn) => { for (let i = 0; i < n; i++) g = fn(g); return g; };
const goTo = (g, id) => { while (currentStep(g).id !== id) g = next(g); return g; };

test('Neues Spiel startet in Runde 1 bei "Nacht beginnt"', () => {
  const g = createGame('standard', STD);
  assert.deepEqual({ round: g.round, index: g.index, dead: g.dead, ended: g.ended }, { round: 1, index: 0, dead: [], ended: null });
  assert.equal(currentStep(g).id, 'nacht');
});

test('Nach dem letzten Tag-Schritt beginnt Runde 2 mit der Nacht', () => {
  // Runde 1 Standard: 7 Nacht- + 5 Tag-Schritte = 12
  const g = times(createGame('standard', STD), 12, next);
  assert.equal(g.round, 2);
  assert.equal(currentStep(g).id, 'nacht');
});

test('peekNext am Rundenende zeigt die nächste Nacht', () => {
  const g = goTo(createGame('standard', STD), 'sonderfaelle');
  assert.equal(peekNext(g).id, 'nacht');
  assert.equal(peekNext(createGame('standard', STD)).id, 'dieb');
});

test('prev über die Rundengrenze zurück zum letzten Tag-Schritt', () => {
  const g = prev(times(createGame('standard', STD), 12, next));
  assert.equal(g.round, 1);
  assert.equal(currentStep(g).id, 'sonderfaelle');
});

test('prev am Spielanfang bleibt stehen', () => {
  const g = createGame('standard', STD);
  assert.deepEqual(prev(g), g);
});

test('setDead einer früheren Rolle lässt den aktuellen Schritt unverändert', () => {
  let g = goTo(createGame('standard', STD), 'werwolf');
  g = setDead(g, 'seherin', true);
  assert.equal(currentStep(g).id, 'werwolf');
  assert.deepEqual(g.dead, ['seherin']);
});

test('setDead der aktuellen Rolle springt auf den nachrückenden Schritt', () => {
  let g = goTo(createGame('standard', STD), 'seherin');
  g = setDead(g, 'seherin', true);
  assert.equal(currentStep(g).id, 'werwolf');
});

test('setDead(false) belebt wieder, doppeltes Markieren erzeugt keine Duplikate', () => {
  let g = setDead(setDead(createGame('standard', STD), 'hexe', true), 'hexe', true);
  assert.deepEqual(g.dead, ['hexe']);
  g = setDead(g, 'hexe', false);
  assert.deepEqual(g.dead, []);
});

test('Nach endGame bewegen next/prev nichts mehr', () => {
  const g = endGame(next(createGame('standard', STD)), 'dorf');
  assert.equal(g.ended, 'dorf');
  assert.deepEqual(next(g), g);
  assert.deepEqual(prev(g), g);
});

test('Funktionen verändern das Eingabeobjekt nicht', () => {
  const g = createGame('standard', STD);
  const copy = structuredClone(g);
  next(g); setDead(g, 'hexe', true); endGame(g, 'dorf');
  assert.deepEqual(g, copy);
});

test('setDead des letzten Tagesschritts springt in die nächste Runde statt zurück', () => {
  let g = goTo(createGame('standard', STD), 'sonderfaelle');
  g = setDead(g, 'jaeger', true);
  assert.equal(g.round, 2);
  assert.equal(currentStep(g).id, 'nacht');
});

test('Neumond: Flötenspieler stirbt bei "verzauberte" → springt auf "morgen" derselben Runde', () => {
  const ids = rolesForMode('neumond').map((r) => r.id);
  assert.ok(ids.includes('floetenspieler'));
  let g = goTo(createGame('neumond', ids), 'verzauberte');
  assert.equal(g.round, 1);
  g = setDead(g, 'floetenspieler', true);
  assert.equal(g.round, 1);
  assert.equal(currentStep(g).id, 'morgen');
});

test('resumeGame nimmt das Spielende zurück', async () => {
  const { createGame, endGame, resumeGame, next } = await import('../js/game.js');
  const g = endGame(next(createGame('standard', ['seherin'])), 'dorf');
  const r = resumeGame(g);
  assert.equal(r.ended, null);
  assert.equal(r.index, g.index);
});

test('canPrev: nicht am allerersten Schritt und nicht nach Spielende', async () => {
  const { createGame, endGame, next, canPrev } = await import('../js/game.js');
  const g = createGame('standard', []);
  assert.equal(canPrev(g), false);
  assert.equal(canPrev(next(g)), true);
  assert.equal(canPrev(endGame(next(g), 'dorf')), false);
});

test('progress zählt innerhalb der Phase', async () => {
  const { createGame, next, progress } = await import('../js/game.js');
  let g = createGame('standard', []); // Nacht: nacht, werwolf · Tag: morgen, opfer, abstimmung
  assert.deepEqual(progress(g), { pos: 1, total: 2 });
  g = next(next(g));
  assert.deepEqual(progress(g), { pos: 1, total: 3 });
});

test('Ereignis: Weiter gesperrt bis zur Bestätigung, ohne Doppel-Einträge, übersteht Zurück', async () => {
  const { createGame, next, prev, canNext, confirmEvent, currentStep, endEvent, eventList } = await import('../js/game.js');
  const { rolesForMode } = await import('../js/roles.js');
  let g = createGame('neumond', rolesForMode('neumond').map((r) => r.id));
  while (!(g.round === 2 && currentStep(g).id === 'ereignis')) g = next(g);
  assert.equal(canNext(g), false);
  assert.equal(next(g), g, 'next darf nicht weitergehen');
  g = confirmEvent(g, { kind: 'dauerhaft', title: '  Vollmond  ' });
  g = confirmEvent(g, { kind: 'dauerhaft', title: 'Vollmond' }); // nochmal: kein Duplikat
  assert.equal(eventList(g).length, 1);
  assert.deepEqual(g.events[2], { kind: 'dauerhaft', title: 'Vollmond', active: true });
  assert.equal(canNext(g), true);
  const after = next(g);
  assert.notEqual(currentStep(after).id, 'ereignis');
  assert.equal(canNext(prev(after)), true, 'nach Zurück bleibt die Bestätigung erhalten');
  assert.equal(endEvent(g, 2).events[2].active, false);
});

test('Ereignis: Unbekannte Effektart wird verworfen, sofort ist nicht aktiv', async () => {
  const { createGame, next, confirmEvent, currentStep } = await import('../js/game.js');
  const { rolesForMode } = await import('../js/roles.js');
  let g = createGame('neumond', rolesForMode('neumond').map((r) => r.id));
  assert.equal(confirmEvent(g, { kind: 'sofort' }), g, 'außerhalb des Ereignis-Schritts keine Wirkung');
  while (currentStep(g).id !== 'ereignis') g = next(g);
  assert.deepEqual(confirmEvent(g, { kind: 'quatsch' }).events[g.round], { kind: null, title: '', active: false });
  assert.equal(confirmEvent(g, { kind: 'sofort' }).events[g.round].active, false);
});

test('Ereignis: Einsteiger-Option jeden 2. Morgen', async () => {
  const { buildRound } = await import('../js/flow.js');
  const { rolesForMode } = await import('../js/roles.js');
  const roles = rolesForMode('neumond').map((r) => r.id);
  const has = (round) => buildRound({ mode: 'neumond', roles, round, dead: [], eventEvery: 2 }).some((s) => s.id === 'ereignis');
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(has), [false, true, false, true, false, true]);
});

test('setCallDead behält den aktuellen Schritt', () => {
  let g = createGame('standard', ['seherin', 'hexe']);
  g = setDead(g, 'seherin', true);
  g = goTo(g, 'hexe');
  const h = setCallDead(g, true);
  assert.equal(h.callDead, true);
  assert.equal(currentStep(h).id, 'hexe');
  assert.equal(createGame('standard', []).callDead, false);
});
