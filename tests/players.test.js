import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, next, prev, confirmEvent, currentStep, setDead } from '../js/game.js';
import { parseGame, serializeGame } from '../js/storage.js';
import {
  setPotionTarget, savedBy, toggleSpared, killSpared, charmedTonight, fluteWins, winnerNow, shoot,
  setPlayers, addPlayer, setRole, setPlayerDead, usePotion, protect, lastProtected, setMayor,
  toggleLover, toggleCharmed, grievingLover, mayorDead, undo, history, assignableRoles, withPlayerFields,
  cleanName, uniqueNames, setCard, revive, publicLogText, potionLocked,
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
  g = setRole(g, 'p4', 'dorf'); // alle Karten bekannt: erst dann steht fest, wie viele Werwölfe es sind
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

const toRound = (g, round) => { while (g.round < round) g = next(g.events[g.round] ? g : confirmEvent(g)); return g; };

test('Hexe: benutzter Trank ist in derselben Nacht zurücknehmbar', () => {
  const g = usePotion(base(), 'heal', true);
  assert.equal(potionLocked(g, 'heal'), false);
  assert.equal(usePotion(g, 'heal', false).track.heal, null);
});

test('Hexe: ab der nächsten Nacht ist der benutzte Trank gesperrt, der andere nicht', () => {
  const g = toRound(usePotion(base(), 'heal', true), 2);
  assert.equal(potionLocked(g, 'heal'), true);
  assert.equal(usePotion(g, 'heal', false), g);
  assert.equal(potionLocked(g, 'poison'), false);
  assert.equal(usePotion(g, 'poison', true).track.poison, 2);
});

test('Hexe: Zurückblättern in die Nacht des Einsatzes gibt den Trank wieder frei, davor bleibt er gesperrt', () => {
  let g = toRound(usePotion(toRound(base(), 2), 'poison', true), 3);
  assert.equal(potionLocked(g, 'poison'), true);
  while (g.round > 2) g = prev(g);
  assert.equal(potionLocked(g, 'poison'), false);
  while (g.round > 1) g = prev(g);
  assert.equal(potionLocked(g, 'poison'), true);
  assert.equal(usePotion(g, 'poison', false), g);
});

test('Hexe: Rückgängig im Menü gibt auch einen gesperrten Trank zurück', () => {
  const g = undo(toRound(usePotion(base(), 'heal', true), 2));
  assert.equal(g.track.heal, null);
  assert.equal(potionLocked(g, 'heal'), false);
  assert.equal(usePotion(g, 'heal', true).track.heal, 2);
});

test('Hexe: Sperre gilt auch nach dem Laden, alte Spielstände ohne Tränke bleiben lesbar', () => {
  const used = toRound(usePotion(base(), 'heal', true), 2);
  assert.equal(potionLocked(parseGame(serializeGame(used)), 'heal'), true);
  const { track, log, players, ...old } = used;
  const loaded = parseGame(JSON.stringify(old));
  assert.equal(potionLocked(loaded, 'heal'), false);
  assert.equal(potionLocked(old, 'heal'), false);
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

test('Von Hand gesetzter Rollen-Tod bleibt bei anderen Spieler-Aktionen erhalten', () => {
  let g = setPlayers(createGame('neumond', ['werwolf', 'seherin', 'hexe', 'heiler']), ['Anna', 'Ben', 'Cem']);
  g = setRole(g, 'p1', 'seherin');
  g = setDead(g, 'hexe', true);          // Menü: Hexe tot (z. B. der Alte starb)
  g = setDead(g, 'seherin', true);       // Menü: Seherin tot, obwohl Anna lebt
  g = setPlayerDead(g, 'p2', true);      // andere Aktion
  assert.ok(g.dead.includes('hexe') && g.dead.includes('seherin'));
});

test('Rückgängig setzt nur die Rollen zurück, die der Eintrag geändert hat', () => {
  let g = setPlayers(createGame('neumond', ['werwolf', 'seherin', 'hexe']), ['Anna', 'Ben']);
  g = setRole(g, 'p1', 'seherin');
  g = setDead(g, 'hexe', true);          // Menü, ohne Verlauf
  g = undo(g);                           // nimmt nur die Rollen-Zuordnung zurück
  assert.deepEqual(g.dead, ['hexe']);
  g = setRole(g, 'p1', 'seherin');
  g = setPlayerDead(g, 'p1', true);      // Seherin stirbt automatisch
  assert.ok(g.dead.includes('seherin'));
  g = undo(g);
  assert.ok(!g.dead.includes('seherin') && g.dead.includes('hexe'));
});

test('Rolle eines toten Spielers korrigieren belebt die alte Rolle (T7)', () => {
  const dead = setPlayerDead(setRole(base(), 'p3', 'seherin'), 'p3', true);
  assert.deepEqual(dead.dead, ['seherin']);
  const fixed = setRole(dead, 'p3', 'hexe');
  assert.deepEqual(fixed.dead, ['hexe']);
  assert.deepEqual(undo(fixed).dead, ['seherin'], 'Rückgängig stellt den alten Stand her');
  assert.deepEqual(setRole(dead, 'p3', null).dead, [], 'Rolle entfernt: alte Rolle lebt wieder');
});

test('Rolle korrigieren lässt einen von Hand gesetzten Tod stehen', () => {
  const g = setRole(setDead(setRole(base(), 'p3', 'seherin'), 'hexe', true), 'p3', 'heiler');
  assert.deepEqual(g.dead, ['hexe']);
});

test('setRole(null) und setMayor(null): Verlauf und Rückgängig (T20)', () => {
  const g = setRole(base(), 'p1', 'seherin');
  const none = setRole(g, 'p1', null);
  assert.equal(none.log.at(-1).text, 'Anna hat keine Rolle');
  assert.equal(undo(none).players[0].role, 'seherin');
  const m = setMayor(g, 'p2');
  const off = setMayor(m, null);
  assert.equal(off.log.at(-1).text, 'Kein Bürgermeister');
  assert.equal(undo(off).track.mayor, 'p2');
});

test('Flötenspieler kann sich nicht selbst verzaubern, Tote werden nicht verzaubert (T17)', () => {
  let g = setPlayers(createGame('neumond', ['werwolf', 'floetenspieler']), ['Anna', 'Ben', 'Cem']);
  g = setRole(g, 'p1', 'floetenspieler');
  assert.equal(toggleCharmed(g, 'p1'), g);
  const dead = setPlayerDead(g, 'p3', true);
  assert.equal(toggleCharmed(dead, 'p3'), dead);
  assert.deepEqual(toggleCharmed(g, 'p2').track.charmed, ['p2']);
});

test('Lange Namen: nach dem Kürzen ohne Leerzeichen am Ende, Kollisionen nummeriert', () => {
  assert.equal(cleanName('abcdefghijklmnopqrstuvw xyz'), 'abcdefghijklmnopqrstuvw');
  assert.equal(cleanName(`${'a'.repeat(23)}😀😀`), `${'a'.repeat(23)}😀`, 'Emoji wird nicht zerteilt');
  assert.deepEqual(uniqueNames(['Maximilian Mustermann-Schulze', 'Maximilian Mustermann-Schmidt', 'Anna', ' anna ', '']),
    ['Maximilian Mustermann-Sc', 'Maximilian Mustermann- 2', 'Anna']);
  const g = setPlayers(createGame('standard', ['werwolf']), ['Maximilian Mustermann-Schulze', 'Maximilian Mustermann-Schmidt']);
  assert.equal(g.players.length, 2, 'kein Spieler fällt still weg');
});

test('Rückgängig stellt die ursprüngliche Todesrunde wieder her, auch nach Neuladen', async () => {
  const { parseGame, serializeGame } = await import('../js/storage.js');
  let g = setPlayerDead(setRole(base(), 'p3', 'seherin'), 'p3', true);
  while (g.round === 1) g = next(g);
  const revived = setPlayerDead(g, 'p3', false);
  for (const state of [revived, parseGame(serializeGame(revived))]) {
    const back = undo(state);
    assert.deepEqual(back.dead, ['seherin']);
    assert.deepEqual(back.deadAt, { seherin: 1 });
    assert.equal(currentStep(back).id, currentStep(state).id);
  }
});

test('Rückgängig einer Wiederbelebung: kein neuer Fall-Knopf, Schritt bleibt', () => {
  let g = setPlayers(createGame('standard', ['werwolf', 'jaeger']), ['Anna', 'Ben']);
  g = setPlayerDead(setRole(g, 'p1', 'jaeger'), 'p1', true);
  while (g.round === 1) g = next(g);
  g = setPlayerDead(g, 'p1', false);
  while (currentStep(g).id !== 'abstimmung') g = next(g);
  const back = undo(g);
  assert.deepEqual(back.deadAt, { jaeger: 1 });
  assert.equal(currentStep(back).id, 'abstimmung');
  assert.deepEqual(currentStep(back).cases, []);
});

test('Spieler: Werwölfe sind erst tot, wenn kein lebender Spieler ohne Karte mehr einer sein kann', () => {
  let g = setPlayerDead(base(), 'p1', true);
  g = setRole(g, 'p1', 'werwolf'); // Karte beim Tod aufgedeckt, die Zahl der Werwölfe kennt die App nicht
  assert.ok(!g.dead.includes('werwolf'));
  g = setRole(setRole(g, 'p2', 'dorf'), 'p3', 'dorf');
  assert.ok(!g.dead.includes('werwolf')); // Dora könnte noch einer sein
  const offen = g;
  g = setRole(g, 'p4', 'dorf');
  assert.ok(g.dead.includes('werwolf'));
  assert.ok(!undo(g).dead.includes('werwolf'));
  assert.ok(!setRole(offen, 'p4', 'werwolf').dead.includes('werwolf'));
});

test('Spieler: Karte beim Tod zuweisen hakt die Rolle ab, Rückgängig bleibt stimmig', () => {
  const dead = setPlayerDead(base(), 'p1', true);
  const g = setRole(dead, 'p1', 'seherin');
  assert.ok(g.dead.includes('seherin'));
  assert.ok(!undo(g).dead.includes('seherin'));
  assert.equal(undo(g).players[0].dead, true);
  assert.equal(undo(undo(g)).players[0].dead, false);
});

test('Spieler: Wiederbeleben nimmt die in dieser Runde beim Tod gewählte Karte zurück', () => {
  const card = setCard(setPlayerDead(base(), 'p1', true), 'p1', 'seherin');
  assert.ok(card.dead.includes('seherin'));
  for (const g of [card, parseGame(serializeGame(card))]) { // auch nach Speichern und Laden
    const back = revive(g, 'p1');
    assert.equal(back.players[0].dead, false);
    assert.equal(back.players[0].role, null);
    assert.ok(!back.dead.includes('seherin'));
    const again = undo(back); // ein Schritt Rückgängig: tot, mit Karte
    assert.equal(again.players[0].role, 'seherin');
    assert.ok(again.players[0].dead && again.dead.includes('seherin'));
  }
});

test('Spieler: Wiederbeleben lässt anders vergebene oder ältere Karten stehen', () => {
  // vorab im Dialog vergeben
  let g = revive(setPlayerDead(setRole(base(), 'p1', 'seherin'), 'p1', true), 'p1');
  assert.equal(g.players[0].role, 'seherin');
  assert.ok(!g.dead.includes('seherin'));
  // Karte später im Dialog geändert
  g = revive(setRole(setCard(setPlayerDead(base(), 'p1', true), 'p1', 'seherin'), 'p1', 'hexe'), 'p1');
  assert.equal(g.players[0].role, 'hexe');
  // Karte aus einer früheren Runde
  g = revive({ ...setCard(setPlayerDead(base(), 'p1', true), 'p1', 'seherin'), round: 2 }, 'p1');
  assert.equal(g.players[0].role, 'seherin');
});

test('Verlauf im Menü: Rollen nur bei Toten', () => {
  let g = setRole(setRole(base(), 'p1', 'seherin'), 'p2', 'hexe');
  g = setRole(g, 'p3', 'dorf');
  g = setPlayerDead(g, 'p2', true);
  const shown = () => history(g).map((e) => publicLogText(g, e.text));
  assert.deepEqual(shown(), ['Ben (Hexe) ist tot', 'Cem: Karte vergeben', 'Ben ist Hexe', 'Anna: Karte vergeben']);
  g = revive(g, 'p2');
  assert.deepEqual(shown(), ['Ben lebt wieder', 'Ben ist tot', 'Cem: Karte vergeben', 'Ben: Karte vergeben', 'Anna: Karte vergeben']);
  // Wer nicht (mehr) in der Liste steht, gilt nicht als tot
  assert.equal(publicLogText(g, 'Zoe (Seherin) lebt wieder'), 'Zoe lebt wieder');
  assert.equal(publicLogText(g, 'Bürgermeister: Anna'), 'Bürgermeister: Anna');
});

test('Verlauf im Menü: Verliebte, Verzauberte und Geschützte nur bei Toten mit Namen', () => {
  let g = toggleLover(toggleLover(base(), 'p1'), 'p2');
  g = toggleLover(g, 'p2');
  g = toggleCharmed(toggleCharmed(toggleCharmed(g, 'p3'), 'p4'), 'p4');
  g = setMayor(protect(g, 'p4'), 'p1');
  const shown = () => history(g).map((e) => publicLogText(g, e.text));
  const names = /Anna|Ben|Cem|Dora/;
  assert.deepEqual(shown(), [
    'Bürgermeister: Anna',
    'Heiler hat jemanden geschützt',
    'Flötenspieler: Verzauberung zurückgenommen',
    'Flötenspieler hat jemanden verzaubert',
    'Flötenspieler hat jemanden verzaubert',
    'Amor: Verbindung zurückgenommen',
    'Amor hat jemanden verbunden',
    'Amor hat jemanden verbunden',
  ]);
  assert.ok(shown().slice(1).every((t) => !names.test(t)), 'kein Name in verdeckten Zeilen');
  for (const id of ['p2', 'p3', 'p4']) g = setPlayerDead(g, id, true);
  assert.deepEqual(shown().slice(3), [
    'Bürgermeister: Anna',
    'Heiler schützt Dora',
    'Dora nicht mehr verzaubert',
    'Dora ist verzaubert',
    'Cem ist verzaubert',
    'Ben nicht mehr verliebt',
    'Ben ist verliebt',
    'Amor hat jemanden verbunden', // Anna lebt
  ]);
});

test('Verlauf im Menü mit Hausregel: auch bei Toten keine Rolle', () => {
  let g = setRole({ ...base(), callDead: true }, 'p2', 'hexe');
  g = setPlayerDead(g, 'p2', true);
  assert.deepEqual(history(g).map((e) => publicLogText(g, e.text)), ['Ben ist tot', 'Ben: Karte vergeben']);
});

test('Flötenspieler: zwei neue je Nacht, frühere bleiben verzaubert und gesperrt', () => {
  let g = toggleCharmed(toggleCharmed(base(), 'p1'), 'p2');
  assert.equal(toggleCharmed(g, 'p3'), g, 'dritte Person in derselben Nacht');
  assert.deepEqual(toggleCharmed(toggleCharmed(g, 'p2'), 'p3').track.charmed, ['p1', 'p3'], 'zurücknehmen, dann neu wählen');
  g = toRound(g, 2);
  assert.deepEqual(charmedTonight(g), []);
  assert.equal(toggleCharmed(g, 'p1'), g, 'aus Nacht 1: gesperrt');
  g = toggleCharmed(g, 'p3');
  assert.deepEqual(g.track.charmed, ['p1', 'p2', 'p3']);
  // Spielstand ohne charmedAt: gilt als früher verzaubert
  const old = { ...g, track: { ...g.track, charmedAt: undefined } };
  assert.equal(toggleCharmed(parseGame(serializeGame(old)), 'p1').track.charmed.length, 3);
  assert.deepEqual(parseGame(serializeGame(g)).track.charmedAt, g.track.charmedAt);
});

test('Hexe: Heiltrank merkt sich, wen er rettet; ein schon markierter Toter lebt wieder', () => {
  let g = base();
  assert.equal(setPotionTarget(g, 'heal', 'p1'), g, 'ohne Trank kein Ziel');
  g = setPotionTarget(usePotion(setPlayerDead(setRole(g, 'p1', 'seherin'), 'p1', true), 'heal', true), 'heal', 'p1');
  assert.equal(g.players[0].dead, false);
  assert.deepEqual(g.dead, []);
  assert.equal(savedBy(g, 'p1'), 'heal');
  assert.equal(savedBy(parseGame(serializeGame(g)), 'p1'), 'heal');
  assert.equal(savedBy(toRound(g, 2), 'p1'), null, 'gilt nur für diese Nacht');
  assert.equal(usePotion(g, 'heal', false).track.healTarget, null);
  assert.equal(publicLogText(g, g.log.at(-1).text), 'Hexe hat jemanden geheilt');
});

test('Heiler: schützt vor den Werwölfen, nicht vor Gift und nicht das Mädchen', () => {
  let g = protect(base(), 'p2');
  assert.equal(savedBy(g, 'p2'), 'protect');
  assert.equal(savedBy(g, 'p1'), null);
  assert.equal(toggleSpared(g, 'p1'), g);
  const spared = toggleSpared(g, 'p2');
  assert.equal(spared.track.spared[1], 'p2');
  assert.equal(spared.players[1].dead, false);
  assert.ok(!spared.log.at(-1).text.includes('Ben'), 'Verlauf nennt keinen Namen');
  assert.deepEqual(toggleSpared(spared, 'p2').track.spared, {});
  const killed = killSpared(spared);
  assert.equal(killed.players[1].dead, true);
  assert.deepEqual(killed.track.spared, {});
  assert.equal(undo(killed).track.spared[1], 'p2');
  assert.equal(savedBy(setPotionTarget(usePotion(g, 'poison', true), 'poison', 'p2'), 'p2'), null, 'Gift tötet trotzdem');
  const girl = { ...g, players: g.players.map((p) => (p.id === 'p2' ? { ...p, role: 'maedchen' } : p)) };
  assert.equal(savedBy(girl, 'p2'), null);
});

test('Flötenspieler gewinnt, sobald alle anderen Lebenden verzaubert sind', () => {
  const base = setPlayers(createGame('neumond', ['floetenspieler', 'amor']), ['A', 'B', 'C', 'D']);
  const charm = (g, ...ids) => ({ ...g, track: { ...withPlayerFields(g).track, charmed: ids } });
  const known = setRole(base, 'p1', 'floetenspieler');
  assert.equal(fluteWins(known), null);
  assert.equal(fluteWins(charm(known, 'p2', 'p3')), null);
  assert.equal(fluteWins(charm(known, 'p2', 'p3', 'p4')), 'sure');
  assert.equal(fluteWins(setPlayerDead(charm(known, 'p2', 'p3'), 'p4', true)), 'sure', 'auch durch einen Tod');
  assert.equal(fluteWins(setPlayerDead(charm(known, 'p2', 'p3', 'p4'), 'p1', true)), null, 'toter Flötenspieler');
  // Karte nicht zugeordnet: Der letzte Unverzauberte ohne Rolle ist es
  assert.equal(fluteWins(charm(base, 'p2', 'p3', 'p4')), 'sure');
  assert.equal(fluteWins(setRole(charm(base, 'p2', 'p3', 'p4'), 'p1', 'dorf')), null);
  const dead = setPlayerDead(charm(base, 'p2', 'p3'), 'p4', true);
  assert.equal(fluteWins(dead), 'maybe', 'der Tote könnte es gewesen sein');
  assert.equal(fluteWins(setRole(dead, 'p4', 'dorf')), 'sure');
  assert.equal(fluteWins(setRole(dead, 'p4', 'floetenspieler')), null);
  // trauernder Verliebter zuerst: Er könnte der Flötenspieler sein
  const love = toggleLover(toggleLover(charm(known, 'p2', 'p3'), 'p1'), 'p4');
  assert.equal(fluteWins(setPlayerDead(love, 'p4', true)), null);
  assert.equal(fluteWins({ ...charm(known, 'p2', 'p3', 'p4'), mode: 'basis' }), null);
});

test('Sieg von Dorf, Werwölfen und Verliebten nur bei bekannten Rollen', () => {
  const roles = ['werwolf', 'jaeger', 'dorf', 'dorf'];
  const bare = setPlayers(createGame('standard', ['werwolf', 'jaeger', 'amor', 'hexe']), ['A', 'B', 'C', 'D']);
  const g = roles.reduce((x, r, i) => setRole(x, `p${i + 1}`, r), bare);
  const kill = (x, ...ids) => ids.reduce((y, id) => setPlayerDead(y, id, true), x);
  assert.equal(winnerNow(g), null);
  assert.deepEqual(winnerNow(kill(g, 'p1')), { id: 'dorf', sure: true });
  assert.equal(winnerNow(kill(g, 'p2', 'p3')), null, 'Gleichstand ist kein Sieg der Werwölfe');
  assert.deepEqual(winnerNow(kill(shoot(kill(g, 'p2'), 'p3'), 'p4')), { id: 'werwoelfe', sure: true });
  assert.deepEqual(winnerNow(kill(g, 'p3', 'p4', 'p2')), { id: 'werwoelfe', sure: false }, 'der Jäger schießt noch');
  assert.equal(winnerNow(setRole(kill(g, 'p1'), 'p4', null)), null, 'Rolle fehlt');
  assert.equal(winnerNow(roles.reduce((x, _, i) => setRole(x, `p${i + 1}`, 'dorf'), bare)), null, 'kein Werwolf eingetragen');
  // gemischtes Paar gewinnt zu zweit; ein Paar aus dem Dorf nicht eigens
  const love = (x, a, b) => toggleLover(toggleLover(x, a), b);
  assert.deepEqual(winnerNow(shoot(kill(love(g, 'p1', 'p3'), 'p2'), 'p4')), { id: 'verliebte', sure: true });
  assert.equal(winnerNow(kill(love(g, 'p1', 'p3'), 'p1')), null, 'erst stirbt der Verliebte mit');
  assert.deepEqual(winnerNow(shoot(kill(love(g, 'p3', 'p4'), 'p2'), 'p1')), { id: 'dorf', sure: true });
  // Gift der Nacht steht noch aus
  const poisoned = setPotionTarget(usePotion(g, 'poison', true), 'poison', 'p1');
  assert.deepEqual(winnerNow(kill(poisoned, 'p2', 'p3', 'p4')), { id: 'werwoelfe', sure: false });
});

test('Jäger nimmt genau eine Person mit, zurücknehmbar, danach entscheidet sich das Spiel', () => {
  const roles = ['werwolf', 'jaeger', 'dorf', 'dorf'];
  const g = roles.reduce((x, r, i) => setRole(x, `p${i + 1}`, r), setPlayers(createGame('standard', ['werwolf', 'jaeger']), ['A', 'B', 'C', 'D']));
  const dead = setPlayerDead(g, 'p2', true);
  assert.equal(shoot(dead, 'p2'), dead, 'nicht auf sich selbst');
  const hit = shoot(dead, 'p3');
  assert.deepEqual(hit.track.shot, { id: 'p3', round: 1 });
  assert.equal(shoot(hit, 'p4'), hit, 'nur einer');
  assert.deepEqual(parseGame(serializeGame(hit)).track.shot, { id: 'p3', round: 1 });
  const back = shoot(hit, 'p3');
  assert.equal(back.track.shot, null);
  assert.equal(back.players[2].dead, false);
  assert.equal(setPlayerDead(hit, 'p3', false).track.shot, null, 'auch über das Menü');
  assert.deepEqual(undo(hit).track.shot, null);
  assert.deepEqual(winnerNow(shoot(dead, 'p1')), { id: 'dorf', sure: true });
  // Karte des Toten noch offen: Er könnte der Jäger sein
  const open = setPlayerDead(setPlayerDead(setPlayerDead(setRole(g, 'p2', null), 'p3', true), 'p4', true), 'p2', true);
  assert.deepEqual(winnerNow(open), { id: 'werwoelfe', sure: false });
  assert.deepEqual(winnerNow(setRole(open, 'p2', 'dorf')), { id: 'werwoelfe', sure: true }, 'Karte aufgedeckt, kein Jäger');
});
