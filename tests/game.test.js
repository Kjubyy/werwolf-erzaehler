import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rolesForMode } from '../js/roles.js';
import { createGame, currentStep, peekNext, next, prev, setDead, setCallDead, endGame, isLastOfRound, roleSealed } from '../js/game.js';

const STD = ['werwolf', 'seherin', 'hexe', 'jaeger', 'amor', 'dieb', 'maedchen', 'hauptmann'];
const NEU = rolesForMode('neumond').map((r) => r.id);
const times = (g, n, fn) => { for (let i = 0; i < n; i++) g = fn(g); return g; };
const goTo = (g, id) => {
  for (let i = 0; i < 60 && currentStep(g).id !== id; i++) g = next(g);
  assert.equal(currentStep(g).id, id, `Schritt ${id} nicht erreicht`);
  return g;
};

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

test('Haken beim Jäger auf „Was ist heute passiert?“ bleibt im Schritt (T2)', () => {
  let g = goTo(createGame('standard', STD), 'sonderfaelle');
  g = setDead(g, 'jaeger', true);
  assert.equal(g.round, 1);
  assert.equal(currentStep(g).id, 'sonderfaelle');
  assert.deepEqual(currentStep(g).cases.map((c) => c.id), ['jaeger']);
  assert.deepEqual(g.deadAt, { jaeger: 1 });
});

test('Jäger, der heute stirbt, behält seinen Fall-Knopf beim Opfer (T1)', () => {
  let g = goTo(createGame('standard', STD), 'opfer');
  g = setDead(g, 'jaeger', true);
  assert.equal(currentStep(g).id, 'opfer');
  assert.deepEqual(currentStep(g).cases.map((c) => c.id), ['jaeger']);
  g = setDead(g, 'jaeger', false);
  assert.deepEqual(g.deadAt, {}, 'Wiederbeleben löscht die Todesrunde');
});

test('Vom Dorf getöteter Alter erscheint im Sonderfall-Schritt (T3)', () => {
  let g = goTo(createGame('neumond', NEU), 'abstimmung');
  g = next(setDead(g, 'alter', true));
  assert.equal(currentStep(g).id, 'sonderfaelle');
  assert.ok(currentStep(g).cases.some((c) => c.id === 'alter'));
});

test('Jäger aus einer Vorrunde schießt in der nächsten Runde nicht mehr', () => {
  let g = setDead(goTo(createGame('standard', STD), 'opfer'), 'jaeger', true);
  g = goTo(next(goTo(g, 'sonderfaelle')), 'opfer');
  assert.equal(g.round, 2);
  assert.deepEqual(currentStep(g).cases, []);
});

test('Zurück nach dem Rundenwechsel erreicht den Sonderfall-Schritt der Vorrunde (T5)', () => {
  let g = setDead(goTo(createGame('standard', STD), 'sonderfaelle'), 'jaeger', true);
  g = next(g);
  assert.deepEqual([g.round, currentStep(g).id], [2, 'nacht']);
  g = prev(g);
  assert.deepEqual([g.round, currentStep(g).id], [1, 'sonderfaelle']);
});

test('Ein zweiter Haken behält die erste Todesrunde', () => {
  let g = setDead(goTo(createGame('standard', STD), 'opfer'), 'hexe', true);
  g = goTo(next(goTo(g, 'sonderfaelle')), 'opfer');
  assert.deepEqual(setDead(g, 'hexe', true).deadAt, { hexe: 1 });
});

test('Tod nach Spielende verschiebt das beendete Spiel nicht (T8)', () => {
  const g = endGame(goTo(createGame('standard', STD), 'sonderfaelle'), 'dorf');
  const d = setDead(g, 'jaeger', true);
  assert.deepEqual([d.round, d.index, d.ended], [1, g.index, 'dorf']);
  assert.deepEqual(d.dead, ['jaeger']);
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

test('Neues Spiel enthält immer die Werwölfe (T21)', () => {
  assert.deepEqual(createGame('standard', ['seherin', 'hexe']).roles, ['werwolf', 'seherin', 'hexe']);
  assert.deepEqual(createGame('neumond', []).roles, ['werwolf']);
  assert.deepEqual(createGame('standard', ['werwolf', 'seherin']).roles, ['werwolf', 'seherin']);
});

test('isLastOfRound: nur am letzten Tag-Schritt (T19)', () => {
  const g = goTo(createGame('standard', STD), 'sonderfaelle');
  assert.equal(isLastOfRound(g), true);
  assert.equal(isLastOfRound(prev(g)), false);
  const ohneJaeger = goTo(createGame('standard', ['werwolf', 'seherin']), 'abstimmung');
  assert.equal(isLastOfRound(ohneJaeger), true, 'ohne Fall-Rollen endet der Tag mit der Abstimmung');
});

test('Rollen-Tod: in derselben Runde und Hälfte änderbar, danach gesperrt', () => {
  let g = goTo(createGame('standard', STD), 'opfer');
  assert.equal(roleSealed(g, 'seherin'), false); // lebt
  g = setDead(g, 'seherin', true);
  assert.equal(roleSealed(g, 'seherin'), false); // eben gestorben
  // am Tag gestorben (Chronik), zurückgeblättert zum Opfer: gesperrt
  assert.equal(roleSealed({ ...g, chronicle: { deaths: [{ roleId: 'seherin', round: 1, phase: 'day' }] } }, 'seherin'), true);
  assert.equal(roleSealed({ ...g, chronicle: { deaths: [{ roleId: 'seherin', round: 1, phase: 'night' }] } }, 'seherin'), false);
  assert.equal(roleSealed({ ...g, round: 2 }, 'seherin'), true); // frühere Runde
  assert.equal(roleSealed({ ...g, deadAt: {} }, 'seherin'), true); // Runde unbekannt (alter Spielstand)
});
