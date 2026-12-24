import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PAUSE_LIMIT, MAX_ENTRIES, createChronicle, enterStep, leaveApp, returnApp, noteDeath, unnoteDeath,
  noteEvent, finish, summarize, formatDuration, parseChronicle, recordChanges, deathPhase, deathText,
} from '../js/chronicle.js';
import { createGame, setDead } from '../js/game.js';
import { setPlayers, setRole, setPlayerDead, undo } from '../js/players.js';

const S = 1000;
const MIN = 60 * S;
const step = (round, phase, stepId) => ({ round, phase, stepId, label: stepId });

// Spielt eine Folge [round, phase, stepId, dauer] ab, beginnend bei t0
function play(list, t0 = 1_000_000) {
  let c = createChronicle();
  let t = t0;
  for (const [r, ph, id, ms] of list) { c = enterStep(c, step(r, ph, id), t); t += ms; }
  return { c: finish(c, t), t };
}

test('Neue Chronik ist leer', () => {
  assert.deepEqual(createChronicle(), { v: 1, entries: [], pauses: [], deaths: [], events: [], hidden: null });
  assert.deepEqual(summarize(createChronicle()), { total: 0, rounds: [], longestDiscussion: null, deaths: [], events: [] });
});

test('Ablauf über zwei Runden: Nacht- und Tag-Anteile je Runde', () => {
  const { c } = play([
    [1, 'night', 'nacht', 10 * S], [1, 'night', 'werwolf', 50 * S],
    [1, 'day', 'morgen', 5 * S], [1, 'day', 'abstimmung', 3 * MIN],
    [2, 'night', 'nacht', 20 * S], [2, 'day', 'abstimmung', 5 * MIN],
  ]);
  const s = summarize(c);
  assert.deepEqual(s.rounds, [
    { round: 1, night: 60 * S, day: 185 * S },
    { round: 2, night: 20 * S, day: 5 * MIN },
  ]);
  assert.equal(c.entries.every((e) => e.end !== null), true);
});

test('Gesamtdauer ist die Summe aller Runden', () => {
  const { c, t } = play([[1, 'night', 'nacht', 7 * S], [1, 'day', 'opfer', 13 * S], [2, 'night', 'nacht', 21 * S]], 0);
  const s = summarize(c);
  assert.equal(s.total, s.rounds.reduce((a, r) => a + r.night + r.day, 0));
  assert.equal(s.total, t);
});

test('enterStep schließt den offenen Eintrag mit end = now', () => {
  let c = enterStep(createChronicle(), step(1, 'night', 'nacht'), 100);
  c = enterStep(c, step(1, 'night', 'seherin'), 400);
  assert.deepEqual(c.entries.map((e) => [e.stepId, e.start, e.end]), [['nacht', 100, 400], ['seherin', 400, null]]);
});

test('Derselbe Schritt erneut (Neuzeichnen, Nochmal) erzeugt keinen Doppel-Eintrag', () => {
  const a = enterStep(createChronicle(), step(1, 'night', 'werwolf'), 100);
  const b = enterStep(a, step(1, 'night', 'werwolf'), 900);
  assert.equal(b, a);
  assert.equal(b.entries.length, 1);
  // gleiche Schritt-ID in anderer Runde ist ein neuer Eintrag
  assert.equal(enterStep(a, step(2, 'night', 'werwolf'), 900).entries.length, 2);
});

test('Pause über 10 Minuten wird herausgerechnet', () => {
  let c = enterStep(createChronicle(), step(1, 'day', 'abstimmung'), 0);
  c = leaveApp(c, 1 * MIN);
  c = returnApp(c, 1 * MIN + 30 * MIN);
  c = finish(c, 33 * MIN);
  assert.deepEqual(c.pauses, [{ start: 1 * MIN, end: 31 * MIN }]);
  assert.equal(summarize(c).total, 3 * MIN);
});

test('Kurze Lücke unter 10 Minuten zählt als Spielzeit', () => {
  let c = enterStep(createChronicle(), step(1, 'day', 'abstimmung'), 0);
  c = leaveApp(c, 1 * MIN);
  c = returnApp(c, 1 * MIN + PAUSE_LIMIT); // genau 10 min: noch keine Pause
  c = finish(c, 20 * MIN);
  assert.deepEqual(c.pauses, []);
  assert.equal(c.hidden, null);
  assert.equal(summarize(c).total, 20 * MIN);
});

test('Pause über mehrere Einträge zieht nur den überlappenden Teil ab', () => {
  const c = {
    ...createChronicle(),
    entries: [
      { round: 1, phase: 'night', stepId: 'hexe', label: '', start: 0, end: 10 * MIN },
      { round: 1, phase: 'day', stepId: 'morgen', label: '', start: 10 * MIN, end: 30 * MIN },
    ],
    pauses: [{ start: 5 * MIN, end: 25 * MIN }],
  };
  assert.deepEqual(summarize(c).rounds, [{ round: 1, night: 5 * MIN, day: 5 * MIN }]);
  assert.equal(summarize(c).total, 10 * MIN);
});

test('leaveApp doppelt behält den ersten Zeitpunkt, returnApp ohne leaveApp tut nichts', () => {
  const a = leaveApp(createChronicle(), 100);
  assert.equal(leaveApp(a, 500).hidden, 100);
  const fresh = createChronicle();
  assert.equal(returnApp(fresh, 999_999_999), fresh);
});

test('finish im Hintergrund schließt die Lücke als Pause ab', () => {
  let c = enterStep(createChronicle(), step(1, 'night', 'nacht'), 0);
  c = leaveApp(c, 2 * MIN);
  c = finish(c, 2 * MIN + 60 * MIN);
  assert.equal(c.hidden, null);
  assert.equal(summarize(c).total, 2 * MIN);
});

test('Zurück und wieder vor: Zeit wird nach Runde und Phase des Eintrags verbucht', () => {
  const { c } = play([
    [1, 'day', 'opfer', 10 * S],
    [1, 'night', 'hexe', 20 * S], // Zurück in die Nacht
    [1, 'day', 'opfer', 30 * S], // wieder vor
    [2, 'night', 'nacht', 40 * S],
    [1, 'day', 'abstimmung', 50 * S], // Zurück über die Rundengrenze
  ]);
  assert.equal(c.entries.length, 5);
  assert.deepEqual(summarize(c).rounds, [{ round: 1, night: 20 * S, day: 90 * S }, { round: 2, night: 40 * S, day: 0 }]);
});

test('Zurückgestellte Uhr (end < start) zählt als 0', () => {
  const c = { ...createChronicle(), entries: [{ round: 1, phase: 'night', stepId: 'nacht', label: '', start: 5000, end: 1000 }] };
  assert.equal(summarize(c).total, 0);
  let d = enterStep(createChronicle(), step(1, 'night', 'nacht'), 5000);
  d = enterStep(d, step(1, 'night', 'seherin'), 1000);
  assert.equal(d.entries[0].end, 5000);
  assert.equal(summarize(finish(d, 500)).total, 0);
});

test('Offener Eintrag zählt in summarize nur mit now', () => {
  const c = enterStep(createChronicle(), step(1, 'night', 'nacht'), 1000);
  assert.equal(summarize(c).total, 0);
  assert.equal(summarize(c, 4000).total, 3000);
});

test('Tode: hinzufügen, idempotent, zurücknehmen, sortiert nach Zeitpunkt', () => {
  let c = noteDeath(createChronicle(), { round: 2, phase: 'day', roleId: 'hexe' }, 500);
  c = noteDeath(c, { round: 1, phase: 'day', roleId: 'seherin' }, 200);
  const again = noteDeath(c, { round: 3, phase: 'night', roleId: 'hexe' }, 900);
  assert.equal(again, c);
  assert.deepEqual(summarize(c).deaths.map((d) => d.roleId), ['seherin', 'hexe']);
  c = unnoteDeath(c, 'hexe');
  assert.deepEqual(c.deaths.map((d) => d.roleId), ['seherin']);
  assert.equal(unnoteDeath(c, 'gibtsnicht'), c);
  c = noteDeath(c, { round: 4, phase: 'day', roleId: 'hexe' }, 1200);
  assert.deepEqual(c.deaths.at(-1), { round: 4, phase: 'day', roleId: 'hexe', at: 1200 });
});

test('Ereigniskarten: eine je Runde, die letzte gilt', () => {
  let c = noteEvent(createChronicle(), { round: 2, kind: 'a', title: 'Vollmond' }, 100);
  c = noteEvent(c, { round: 1, kind: 'b', title: 'Nebel' }, 50);
  c = noteEvent(c, { round: 2, kind: 'c', title: 'Gewitter' }, 300);
  assert.deepEqual(summarize(c).events, [
    { round: 1, kind: 'b', title: 'Nebel', at: 50 },
    { round: 2, kind: 'c', title: 'Gewitter', at: 300 },
  ]);
});

test('Längste Diskussion: Summe der Abstimmungs-Einträge je Runde', () => {
  const { c } = play([
    [1, 'day', 'abstimmung', 2 * MIN], [1, 'day', 'sonderfaelle', 10 * S],
    [1, 'day', 'abstimmung', 2 * MIN], // nach Zurück: zusammen 4 min
    [2, 'day', 'abstimmung', 3 * MIN],
  ]);
  assert.deepEqual(summarize(c).longestDiscussion, { round: 1, ms: 4 * MIN });
  assert.equal(summarize(play([[1, 'night', 'nacht', 5 * S]]).c).longestDiscussion, null);
});

test('formatDuration: Grenzfälle', () => {
  assert.equal(formatDuration(0), '0 s');
  assert.equal(formatDuration(-5), '0 s');
  assert.equal(formatDuration(NaN), '0 s');
  assert.equal(formatDuration(999), '0 s');
  assert.equal(formatDuration(42 * S), '42 s');
  assert.equal(formatDuration(59 * S), '59 s');
  assert.equal(formatDuration(60 * S), '1 min');
  assert.equal(formatDuration(3 * MIN + 59 * S), '3 min');
  assert.equal(formatDuration(3599 * S), '59 min');
  assert.equal(formatDuration(3600 * S), '1 h 00 min');
  assert.equal(formatDuration(3600 * S + 5 * MIN), '1 h 05 min');
  assert.equal(formatDuration(2 * 3600 * S), '2 h 00 min');
});

test('parseChronicle: Müll ergibt eine leere Chronik', () => {
  for (const g of [null, undefined, 42, 'text', [], { v: 2, entries: [] }]) assert.deepEqual(parseChronicle(g), createChronicle());
});

test('parseChronicle: verwirft kaputte Einträge, behält gültige', () => {
  const ok = { round: 1, phase: 'night', stepId: 'nacht', label: 'Nacht beginnt', start: 10, end: 20 };
  const c = parseChronicle({
    v: 1,
    entries: [ok, { ...ok, round: 0 }, { ...ok, phase: 'abend' }, { ...ok, start: -1 }, { ...ok, end: 'x' }, null, { ...ok, stepId: 7 },
      { ...ok, start: 20, end: null }],
    pauses: [{ start: 1, end: 5 }, { start: 5, end: 1 }, { start: 'a', end: 2 }],
    deaths: [{ round: 1, phase: 'day', roleId: 'hexe', at: 3 }, { round: 1, phase: 'day', roleId: 'hexe', at: 4 }, { roleId: 'x' }],
    events: [{ round: 1, kind: 'a', title: 'A', at: 1 }, { round: 1, kind: 'b', title: 'B', at: 2 }, { round: 'x', at: 1 }],
    hidden: 'gestern',
  });
  assert.deepEqual(c.entries, [ok, { ...ok, start: 20, end: null }]);
  assert.deepEqual(c.pauses, [{ start: 1, end: 5 }]);
  assert.deepEqual(c.deaths, [{ round: 1, phase: 'day', roleId: 'hexe', at: 3 }]);
  assert.deepEqual(c.events, [{ round: 1, kind: 'b', title: 'B', at: 2 }]);
  assert.equal(c.hidden, null);
});

test('parseChronicle: Teil-Daten, offene Einträge mitten drin, Rundlauf und Obergrenze', () => {
  assert.deepEqual(parseChronicle({ entries: 'nein' }), createChronicle());
  const mid = parseChronicle({ entries: [
    { round: 1, phase: 'night', stepId: 'a', start: 10, end: null },
    { round: 1, phase: 'night', stepId: 'b', start: 30, end: null },
  ] });
  assert.deepEqual(mid.entries.map((e) => e.end), [10, null]);
  assert.equal(mid.entries[0].label, '');

  let c = leaveApp(noteEvent(noteDeath(play([[1, 'night', 'nacht', 5 * S], [1, 'day', 'abstimmung', 9 * S]]).c,
    { round: 1, phase: 'day', roleId: 'jaeger' }, 7), { round: 1, kind: 'k', title: 'T' }, 8), 99);
  assert.deepEqual(parseChronicle(JSON.parse(JSON.stringify(c))), c);

  const many = Array.from({ length: MAX_ENTRIES + 50 }, (_, i) => ({ round: 1, phase: 'day', stepId: 's' + i, label: '', start: i, end: i + 1 }));
  const big = parseChronicle({ entries: many });
  assert.equal(big.entries.length, MAX_ENTRIES);
  assert.equal(big.entries[0].stepId, 's50');
});

test('enterStep begrenzt die Einträge auf MAX_ENTRIES', () => {
  let c = createChronicle();
  for (let i = 0; i < MAX_ENTRIES + 10; i++) c = enterStep(c, step(1, 'day', 's' + i), i);
  assert.equal(c.entries.length, MAX_ENTRIES);
  assert.equal(c.entries.at(-1).stepId, 's' + (MAX_ENTRIES + 9));
});

test('Keine Funktion verändert ihre Eingaben', () => {
  let c = enterStep(createChronicle(), step(1, 'night', 'nacht'), 0);
  c = noteDeath(c, { round: 1, phase: 'night', roleId: 'hexe' }, 1);
  c = noteEvent(c, { round: 1, kind: 'a', title: 'A' }, 2);
  const frozen = JSON.parse(JSON.stringify(c));
  const deep = (o) => { Object.freeze(o); for (const v of Object.values(o)) if (v && typeof v === 'object') deep(v); return o; };
  deep(c);
  const input = deep({ round: 1, phase: 'night', stepId: 'seherin', label: 'Seherin' });
  enterStep(c, input, 10);
  const away = leaveApp(c, 20);
  returnApp(deep(away), 20 + PAUSE_LIMIT + 1);
  noteDeath(c, { round: 1, phase: 'day', roleId: 'jaeger' }, 30);
  unnoteDeath(c, 'hexe');
  noteEvent(c, { round: 1, kind: 'b', title: 'B' }, 40);
  finish(c, 50);
  summarize(c, 60).deaths.reverse();
  parseChronicle(c);
  assert.deepEqual(JSON.parse(JSON.stringify(c)), frozen);
});

// --- Tode und Ereignisse aus Zustandswechseln (früher chronicled() in app.js) ---
const players = (cemDead, annaDead = false) => [
  { id: 'p1', name: 'Anna', role: 'werwolf', dead: annaDead },
  { id: 'p3', name: 'Cem', role: 'seherin', dead: cemDead },
];

test('Tod beim Opfer-Schritt wird als Nacht verbucht (T14)', () => {
  assert.equal(deathPhase({ id: 'opfer', phase: 'day' }), 'night');
  assert.equal(deathPhase({ id: 'morgen', phase: 'day' }), 'night');
  assert.equal(deathPhase({ id: 'abstimmung', phase: 'day' }), 'day');
  assert.equal(deathPhase({ id: 'hexe', phase: 'night' }), 'night');
  const c = recordChanges(createChronicle(), { dead: [] }, { dead: ['seherin'] }, { round: 1, phase: deathPhase({ id: 'opfer', phase: 'day' }) }, 5);
  assert.equal(c.deaths[0].phase, 'night');
});

test('Spieler- und Rollentod ergeben einen Eintrag (T15)', () => {
  const prev = { dead: [], players: players(false) };
  const next = { dead: ['seherin', 'werwolf'], players: players(true, true) };
  const c = recordChanges(createChronicle(), prev, next, { round: 1, phase: 'night' }, 5);
  assert.deepEqual(c.deaths.map((d) => d.roleId).sort(), ['p:p1', 'p:p3']);
  const back = recordChanges(c, next, prev, { round: 1, phase: 'night' }, 6);
  assert.deepEqual(back.deaths, [], 'Wiederbeleben nimmt den Eintrag zurück');
});

test('Rolle erst nach dem Tod zugewiesen: kein zweiter Eintrag', () => {
  const unknown = [{ id: 'p3', name: 'Cem', role: null, dead: false }];
  const died = [{ id: 'p3', name: 'Cem', role: null, dead: true }];
  const known = [{ id: 'p3', name: 'Cem', role: 'seherin', dead: true }];
  let c = recordChanges(createChronicle(), { dead: [], players: unknown }, { dead: [], players: died }, { round: 1, phase: 'night' }, 5);
  c = recordChanges(c, { dead: [], players: died }, { dead: ['seherin'], players: known }, { round: 1, phase: 'day' }, 6);
  assert.deepEqual(c.deaths.map((d) => d.roleId), ['p:p3']);
});

test('Rolle von Hand tot, dann der Spieler: der Spieler-Eintrag ersetzt den Rollen-Eintrag', () => {
  const alive = { dead: ['seherin'], players: players(false) };
  let c = recordChanges(createChronicle(), { dead: [], players: players(false) }, alive, { round: 1, phase: 'night' }, 5);
  c = recordChanges(c, alive, { dead: ['seherin'], players: players(true) }, { round: 1, phase: 'night' }, 6);
  assert.deepEqual(c.deaths.map((d) => d.roleId), ['p:p3']);
});

test('Der Gruppen-Eintrag der Werwölfe bleibt, wenn danach ein Werwolf-Spieler markiert wird', () => {
  const groupDead = { dead: ['werwolf'], players: players(false) };
  let c = recordChanges(createChronicle(), { dead: [], players: players(false) }, groupDead, { round: 1, phase: 'day' }, 5);
  c = recordChanges(c, groupDead, { dead: ['werwolf'], players: players(false, true) }, { round: 1, phase: 'day' }, 6);
  assert.deepEqual(c.deaths.map((d) => d.roleId), ['werwolf', 'p:p1']);
});

test('Rollentod ohne Spieler bleibt ein eigener Eintrag', () => {
  const c = recordChanges(createChronicle(), { dead: [] }, { dead: ['jaeger'], players: [] }, { round: 2, phase: 'day' }, 5);
  assert.deepEqual(c.deaths.map((d) => d.roleId), ['jaeger']);
});

test('Ereignis ohne Art und Titel erscheint in der Chronik (T16)', () => {
  const next = { dead: [], events: { 2: { kind: null, title: '', active: false } } };
  const c = recordChanges(createChronicle(), { dead: [], events: {} }, next, { round: 2, phase: 'day' }, 5);
  assert.equal(c.events.length, 1);
  assert.equal(recordChanges(c, next, next, { round: 2, phase: 'day' }, 6), c, 'unverändert: kein zweiter Eintrag');
});

test('Rolle von Hand tot, Spieler tot, „Rückgängig“: der Rollen-Eintrag ist wieder da', () => {
  let g = setRole(setPlayers(createGame('standard', ['seherin']), ['Anna', 'Ben']), 'p1', 'seherin');
  let c = createChronicle();
  const step = (next, at, phase) => { c = recordChanges(c, g, next, { round: 1, phase }, at); g = next; };
  step(setDead(g, 'seherin', true), 5, 'night');
  assert.deepEqual(c.deaths.map((d) => d.roleId), ['seherin']);
  step(setPlayerDead(g, 'p1', true), 6, 'night');
  assert.deepEqual(c.deaths.map((d) => d.roleId), ['p:p1']);
  step(undo(g), 7, 'day');
  assert.deepEqual(g.dead, ['seherin']);
  assert.deepEqual(c.deaths, [{ round: 1, phase: 'night', roleId: 'seherin', at: 6 }], 'Runde, Phase, Zeit aus dem Spieler-Eintrag');
});

test('Anzeigetexte der Tode', () => {
  const roles = [{ id: 'werwolf', name: 'Werwölfe' }, { id: 'seherin', name: 'Seherin' }];
  const list = [{ id: 'p1', name: 'Cem', role: 'seherin' }, { id: 'p2', name: 'Anna', role: 'dorf' }, { id: 'p3', name: 'Ben', role: null }];
  assert.equal(deathText('p:p1', list, roles), 'Cem (Seherin) stirbt');
  assert.equal(deathText('p:p2', list, roles), 'Anna stirbt');
  assert.equal(deathText('p:p3', list, roles), 'Ben stirbt');
  assert.equal(deathText('p:p9', list, roles), 'Spieler stirbt');
  assert.equal(deathText('seherin', undefined, roles), 'Seherin stirbt');
  assert.equal(deathText('werwolf', list, roles), 'Die Werwölfe sind alle tot');
  // Hausregel, laufendes Spiel (verdeckt = true): keine Rolle eines Toten
  assert.equal(deathText('p:p1', list, roles, true), 'Cem stirbt');
  assert.equal(deathText('seherin', undefined, roles, true), 'Jemand stirbt');
  assert.equal(deathText('werwolf', list, roles, true), 'Jemand stirbt');
  // Spielende (verdeckt = false): wieder mit Rolle
  assert.equal(deathText('p:p1', list, roles, false), 'Cem (Seherin) stirbt');
});

test('Neuladen: returnApp beim Laden lässt die Spielzeit danach zählen (T6)', () => {
  let c = enterStep(createChronicle(), step(1, 'night', 'nacht'), 0);
  c = leaveApp(c, 6 * MIN); // Neuladen feuert visibilitychange → hidden
  c = returnApp(c, 6 * MIN + 2 * S); // Fix: beim Laden zurückkehren
  c = finish(c, 36 * MIN);
  assert.deepEqual(c.pauses, []);
  assert.ok(summarize(c).total > 35 * MIN, `erfasst ${summarize(c).total / MIN} min`);
});
