import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, next, currentStep } from '../js/game.js';
import { parseGame, serializeGame } from '../js/storage.js';
import { setPlayers, setRole, setPlayerDead } from '../js/players.js';
import { stageNote, victimChoices, isSealed, cardChoices, openCards } from '../js/dashboard.js';

const game = () => setRole(setRole(setPlayers(createGame('standard', ['werwolf', 'seherin', 'hexe']), ['Anna', 'Ben', 'Cem']), 'p2', 'seherin'), 'p3', 'dorf');

test('Bühne: Rolle lebender Spieler bleibt verdeckt', () => {
  const g = game();
  assert.equal(stageNote(g, g.players[1]), null);
  assert.equal(stageNote(g, g.players[0]), null); // keine Rolle
});

test('Bühne: Tote zeigen ihre Karte, auch Dorfbewohner und Werwolf (eine Karte, nicht die Gruppe)', () => {
  let g = setPlayerDead(game(), 'p2', true);
  assert.equal(stageNote(g, g.players[1]), 'Seherin');
  g = setPlayerDead(g, 'p3', true);
  assert.equal(stageNote(g, g.players[2]), 'Dorfbewohner');
  g = setPlayerDead(setRole(g, 'p1', 'werwolf'), 'p1', true);
  assert.equal(stageNote(g, g.players[0]), 'Werwolf');
  assert.equal(stageNote({ ...g, callDead: true }, g.players[0]), null); // Hausregel: Karten bleiben verdeckt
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

const toStep = (g, id) => { while (currentStep(g).id !== id) g = next(g); return g; };
const names = (list) => list.map((p) => p.name);

const sealed = (g, step) => names(victimChoices(g, step).filter((p) => isSealed(g, p.id, step)));

test('Abstimmung: Nacht-Tote derselben Runde bleiben sichtbar, sind aber gesperrt', () => {
  let g = setPlayers(createGame('standard', ['werwolf', 'seherin']), ['Anna', 'Ben', 'Cem']);
  g = setPlayerDead(toStep(g, 'opfer'), 'p1', true);
  g = setPlayerDead(toStep(g, 'abstimmung'), 'p2', true);
  assert.deepEqual(names(victimChoices(g, 'abstimmung')), ['Anna', 'Ben', 'Cem']);
  assert.deepEqual(sealed(g, 'abstimmung'), ['Anna']);
  // zurückgeblättert: Beim Opfer ist nur der Tod der Nacht änderbar, nicht der vom Tag
  assert.deepEqual(names(victimChoices(g, 'opfer')), ['Anna', 'Ben', 'Cem']);
  assert.deepEqual(sealed(g, 'opfer'), ['Ben']);
  // nach Speichern und Laden bleibt die Unterscheidung erhalten
  assert.deepEqual(sealed(parseGame(serializeGame(g)), 'abstimmung'), ['Anna']);
  // ältere Verlaufs-Einträge ohne Schritt: Hälfte unbekannt, in derselben Runde änderbar
  const alt = { ...g, log: g.log.map(({ step, ...e }) => e) };
  assert.deepEqual(sealed(alt, 'abstimmung'), []);
});

test('Abstimmung: Tote früherer Runden bleiben sichtbar und gesperrt, auch ohne Verlaufs-Eintrag', () => {
  let g = setPlayers(createGame('standard', ['werwolf', 'seherin']), ['Anna', 'Ben', 'Cem']);
  g = setPlayerDead(toStep(g, 'abstimmung'), 'p1', true);
  assert.deepEqual(sealed(g, 'abstimmung'), []);
  g = toStep(next(g), 'abstimmung');
  assert.equal(g.round, 2);
  assert.deepEqual(names(victimChoices(g, 'abstimmung')), ['Anna', 'Ben', 'Cem']);
  assert.deepEqual(sealed(g, 'abstimmung'), ['Anna']);
  assert.deepEqual(sealed({ ...g, log: [] }, 'abstimmung'), ['Anna']);
});

test('Sperre: Im Menü während der Nacht markiert zählt zur Nacht, am Tag zum Tag', () => {
  const start = setPlayers(createGame('standard', ['werwolf', 'hauptmann']), ['Anna', 'Ben']);
  const night = setPlayerDead(toStep(start, 'werwolf'), 'p1', true);
  assert.deepEqual([sealed(night, 'opfer'), sealed(night, 'abstimmung')], [[], ['Anna']]);
  const day = setPlayerDead(toStep(start, 'hauptmann'), 'p1', true);
  assert.deepEqual([sealed(day, 'opfer'), sealed(day, 'abstimmung')], [['Anna'], []]);
});

test('Kartenfrage: nur noch nicht vergebene Rollen, Werwölfe und Dorfbewohner immer', () => {
  let g = setPlayers(createGame('standard', ['werwolf', 'seherin', 'hexe', 'hauptmann']), ['Anna', 'Ben', 'Cem']);
  g = setRole(setRole(setRole(g, 'p1', 'werwolf'), 'p2', 'seherin'), 'p3', 'dorf');
  assert.deepEqual(cardChoices(g).map((r) => r.id), ['dorf', 'werwolf', 'hexe']);
});

test('Abstimmung: Wer in den Sonderfällen stirbt, bleibt sichtbar und änderbar', () => {
  let g = setPlayers(createGame('standard', ['werwolf', 'jaeger']), ['Anna', 'Ben']);
  g = setPlayerDead(toStep(g, 'sonderfaelle'), 'p1', true);
  assert.deepEqual(names(victimChoices(g, 'abstimmung')), ['Anna', 'Ben']);
  assert.deepEqual(sealed(g, 'abstimmung'), []);
});

test('Abstimmung: Es zählt der letzte Tod nach einer Wiederbelebung', () => {
  const start = setPlayers(createGame('standard', ['werwolf', 'seherin']), ['Anna', 'Ben']);
  const at = (g, step) => toStep({ ...g, index: 0 }, step); // auch zurückblättern
  // erst in der Nacht, dann (wiederbelebt) verurteilt: änderbar
  let g = setPlayerDead(at(start, 'opfer'), 'p1', true);
  g = setPlayerDead(setPlayerDead(g, 'p1', false), 'p1', false);
  g = setPlayerDead(at(g, 'abstimmung'), 'p1', true);
  assert.deepEqual(sealed(g, 'abstimmung'), []);
  // erst verurteilt, dann wiederbelebt und beim Opfer eingetragen: gesperrt
  g = setPlayerDead(g, 'p1', false);
  g = setPlayerDead(at(g, 'opfer'), 'p1', true);
  assert.deepEqual(sealed(g, 'abstimmung'), ['Anna']);
});

test('Abstimmung: Ein Fehltipp beim Opfer, wieder zurückgenommen, sperrt niemanden', () => {
  let g = toStep(setPlayers(createGame('standard', ['werwolf', 'seherin']), ['Anna', 'Ben']), 'opfer');
  g = setPlayerDead(setPlayerDead(g, 'p1', true), 'p1', false);
  assert.deepEqual(sealed(toStep(g, 'abstimmung'), 'abstimmung'), []);
});

test('Kartenfrage: offene Karten, der zuletzt Gestorbene zuerst', () => {
  let g = setPlayers(createGame('standard', ['werwolf', 'seherin']), ['Anna', 'Ben', 'Cem', 'Dora']);
  for (const id of ['p3', 'p1', 'p2']) g = setPlayerDead(g, id, true);
  assert.deepEqual(names(openCards(g)), ['Ben', 'Anna', 'Cem']);
  g = setRole(g, 'p2', 'dorf'); // beantwortet: die nächste rückt nach
  assert.deepEqual(names(openCards(g)), ['Anna', 'Cem']);
  g = setPlayerDead(setPlayerDead(g, 'p3', false), 'p3', true); // erneut gestorben: wieder vorn
  assert.deepEqual(names(openCards(g)), ['Cem', 'Anna']);
  // ohne Verlaufs-Eintrag (gekürzter Verlauf): hinten, nichts geht verloren
  assert.deepEqual(names(openCards({ ...g, log: [] })), ['Anna', 'Cem']);
});
