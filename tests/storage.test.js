import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGame, serializeGame, isNewerGame, writeStored, BACKUP_KEY, MAX_LOG, SCHEMA } from '../js/storage.js';
import { createGame, setDead, next, prev, currentStep, progress, peekNext, canNext, canPrev, eventList, roundSteps, confirmEvent } from '../js/game.js';
import { setPlayers, setRole, usePotion, setPlayerDead, toggleLover, protect, undo, history, grievingLover, mayorDead, toggleCharmed, addPlayer } from '../js/players.js';
import { summarize, finish } from '../js/chronicle.js';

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
  assert.deepEqual(back.track, { heal: null, poison: null, healTarget: null, poisonTarget: null, protect: {}, spared: {}, mayor: null, lovers: [], charmed: ['p1'], charmedAt: {}, shot: null });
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

test('Teilschäden werden repariert: dead kaputt → [], ended fehlt → null (T11)', () => {
  const g = JSON.parse(serializeGame(setDead(base(), 'seherin', true)));
  for (const bad of [null, 'x', {}, 5]) assert.deepEqual(parseGame(JSON.stringify({ ...g, dead: bad })).dead, [], `dead=${JSON.stringify(bad)}`);
  const { ended, ...ohne } = g;
  assert.equal(parseGame(JSON.stringify(ohne)).ended, null);
  assert.deepEqual(parseGame(JSON.stringify({ ...g, dead: 'x' })).deadAt, {}, 'ohne Totenliste keine Todesrunden');
  assert.deepEqual(parseGame(JSON.stringify(ohne)).deadAt, { seherin: 1 }, 'Todesrunde bleibt bei der Reparatur erhalten');
  assert.equal(parseGame(JSON.stringify({ ...g, ended: 'erfunden' })), null, 'unbekannter Sieger bleibt ungültig');
});

test('Schritt wird über seine ID wiedergefunden, wenn sich die Schrittfolge ändert (T12)', () => {
  let g = base();
  while (currentStep(g).id !== 'werwolf') g = next(g);
  const saved = JSON.parse(serializeGame(g));
  assert.equal(saved.stepId, 'werwolf');
  // Simuliert ein Update, das einen Schritt davor einfügt oder entfernt: Index verschoben, ID gleich
  for (const index of [saved.index - 1, saved.index + 1]) {
    assert.equal(currentStep(parseGame(JSON.stringify({ ...saved, index }))).id, 'werwolf');
  }
  assert.equal(parseGame(JSON.stringify({ ...saved, stepId: 'gibtsnicht' })).index, saved.index, 'unbekannte ID: Index gilt');
});

// Fuzz (T10): jede Feld-Mutation eines vollen Spielstands ergibt null oder ein Spiel, mit dem alle Aufrufe laufen
test('Fuzz: beschädigte Spielstände stürzen nie ab (T10)', () => {
  let g = setPlayers(createGame('neumond', ['werwolf', 'seherin', 'hexe', 'heiler', 'amor', 'hauptmann', 'jaeger', 'floetenspieler']), ['Anna', 'Ben', 'Cem', 'Dora']);
  g = protect(toggleLover(toggleLover(usePotion(setPlayerDead(setRole(g, 'p1', 'seherin'), 'p1', true), 'heal', true), 'p2'), 'p3'), 'p4');
  for (let i = 0; i < 14; i++) g = next(g);
  const valid = JSON.parse(serializeGame(g));
  const junk = [null, undefined, 0, -1, 1.5, 1e9, NaN, '', 'x', true, [], [1, 'a'], {}, { a: 1 }, [null], [{}], '__proto__'];
  const paths = [];
  (function walk(o, p) { for (const k of Object.keys(o)) { paths.push([...p, k]); if (o[k] && typeof o[k] === 'object' && p.length < 3) walk(o[k], [...p, k]); } })(valid, []);
  const setAt = (o, p, v) => { const c = structuredClone(o); let x = c; for (const k of p.slice(0, -1)) x = x[k]; if (v === undefined) delete x[p.at(-1)]; else x[p.at(-1)] = v; return c; };
  let rejected = 0;
  for (const p of paths) for (const v of junk) {
    const back = parseGame(JSON.stringify(setAt(valid, p, v)));
    if (!back) { rejected++; continue; }
    if (!back.ended) { currentStep(back).cases.forEach((c) => c.hint); progress(back); peekNext(back); }
    canNext(back); canPrev(back); eventList(back); roundSteps(back); confirmEvent(back, { kind: 'sofort' });
    let x = back; for (let i = 0; i < 20; i++) x = next(x); for (let i = 0; i < 30; i++) x = prev(x);
    summarize(back.chronicle, 100); finish(back.chronicle, 100);
    history(back); undo(undo(back)); grievingLover(back); mayorDead(back); addPlayer(back, 'Neu');
    for (const pl of back.players) { setPlayerDead(back, pl.id, !pl.dead); setRole(back, pl.id, 'dorf'); toggleCharmed(back, pl.id); }
    for (const r of back.roles) setDead(back, r, true);
    assert.ok(parseGame(serializeGame(back)), `Rundlauf verwirft ${p.join('.')}`);
  }
  assert.ok(rejected < paths.length * junk.length / 4, `zu viel verworfen: ${rejected}`);
});

// Speicher wie localStorage, optional mit vollem Zweitschlüssel
const memory = (init = {}, full = null) => {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => { if (k === full) throw new Error('voll'); m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
};
const readable = () => serializeGame(createGame('standard', ['werwolf']));

test('isNewerGame: nur eine höhere Schema-Version als Zahl', () => {
  assert.equal(isNewerGame(JSON.stringify({ v: SCHEMA + 1 })), true);
  for (const t of [readable(), '{"mode":"standard"}', '{"v":"2"}', '{kaputt', 'null', null]) assert.equal(isNewerGame(t), false, String(t));
});

test('writeStored: Unlesbares wird vor dem Löschen und Überschreiben gesichert', () => {
  for (const text of [null, readable()]) {
    const store = memory({ g: '{kaputt', [BACKUP_KEY]: 'älter' });
    assert.equal(writeStored(store, 'g', text), true);
    assert.equal(store.getItem(BACKUP_KEY), '{kaputt');
    assert.equal(store.getItem('g'), text);
  }
});

test('writeStored: ohne gelungene Sicherung bleibt der Stand liegen', () => {
  const store = memory({ g: '{kaputt' }, BACKUP_KEY);
  assert.throws(() => writeStored(store, 'g', null));
  assert.equal(store.getItem('g'), '{kaputt');
});

test('writeStored: lesbarer Stand braucht keine Sicherung', () => {
  const store = memory({ g: readable() });
  writeStored(store, 'g', null);
  assert.equal(store.getItem('g'), null);
  assert.equal(store.getItem(BACKUP_KEY), null);
});

test('writeStored: neuerer Stand wird weder gelöscht noch überschrieben', () => {
  const newer = JSON.stringify({ v: SCHEMA + 1 });
  for (const text of [null, readable()]) {
    const store = memory({ g: newer });
    assert.equal(writeStored(store, 'g', text), false);
    assert.equal(store.getItem('g'), newer);
  }
});
