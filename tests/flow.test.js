import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rolesForMode } from '../js/roles.js';
import { buildRound, winnersFor, SOUND_NAMES, soundFor, bedFor } from '../js/flow.js';

const ids = (steps) => steps.map((s) => s.id);
const all = (mode) => rolesForMode(mode).map((r) => r.id);
const night = (cfg) => ids(buildRound(cfg).filter((s) => s.phase === 'night'));
const day = (cfg) => ids(buildRound(cfg).filter((s) => s.phase === 'day'));

test('rolesForMode: Standard 8 Rollen, Neumond 13', () => {
  assert.equal(rolesForMode('standard').length, 8);
  assert.equal(rolesForMode('neumond').length, 13);
  assert.ok(!all('standard').includes('heiler'));
});

test('Standard, Nacht 1: offizielle Reihenfolge', () => {
  assert.deepEqual(night({ mode: 'standard', roles: all('standard'), round: 1, dead: [] }),
    ['nacht', 'dieb', 'amor', 'liebende', 'seherin', 'werwolf', 'hexe']);
});

test('Neumond, Nacht 1: Heiler vor Seherin, Flötenspieler + Verzauberte nach Hexe', () => {
  assert.deepEqual(night({ mode: 'neumond', roles: all('neumond'), round: 1, dead: [] }),
    ['nacht', 'dieb', 'amor', 'liebende', 'heiler', 'seherin', 'werwolf', 'hexe', 'floetenspieler', 'verzauberte']);
});

test('Ab Nacht 2 kein Dieb, Amor, Liebende', () => {
  assert.deepEqual(night({ mode: 'neumond', roles: all('neumond'), round: 2, dead: [] }),
    ['nacht', 'heiler', 'seherin', 'werwolf', 'hexe', 'floetenspieler', 'verzauberte']);
});

test('Tote Rollen werden übersprungen', () => {
  assert.deepEqual(night({ mode: 'neumond', roles: all('neumond'), round: 2, dead: ['seherin', 'floetenspieler'] }),
    ['nacht', 'heiler', 'werwolf', 'hexe']);
});

test('Nicht gewählte Rollen fehlen, Werwölfe sind immer dabei', () => {
  assert.deepEqual(night({ mode: 'standard', roles: [], round: 1, dead: [] }), ['nacht', 'werwolf']);
});

test('Standard-Modus ignoriert Neumond-Rollen', () => {
  assert.deepEqual(night({ mode: 'standard', roles: ['heiler', 'floetenspieler'], round: 1, dead: [] }), ['nacht', 'werwolf']);
});

test('Tag 1 Standard', () => {
  assert.deepEqual(day({ mode: 'standard', roles: all('standard'), round: 1, dead: [] }),
    ['morgen', 'opfer', 'hauptmann', 'abstimmung', 'sonderfaelle']);
});

test('Neumond: Ereignis erst ab Tag 2, Bürgermeister nur Tag 1', () => {
  assert.deepEqual(day({ mode: 'neumond', roles: all('neumond'), round: 1, dead: [] }),
    ['morgen', 'opfer', 'hauptmann', 'abstimmung', 'sonderfaelle']);
  assert.deepEqual(day({ mode: 'neumond', roles: all('neumond'), round: 2, dead: [] }),
    ['morgen', 'opfer', 'ereignis', 'abstimmung', 'sonderfaelle']);
});

test('Sonderfälle: ein optionaler Schritt mit Jäger, Sündenbock, Dorfdepp, Alter', () => {
  const steps = buildRound({ mode: 'neumond', roles: all('neumond'), round: 1, dead: [] });
  const optional = steps.filter((s) => s.optional);
  assert.deepEqual(optional.map((s) => s.id), ['sonderfaelle']);
  assert.deepEqual(optional[0].cases.map((c) => c.id), ['jaeger', 'suendenbock', 'dorfdepp', 'alter']);
});

test('Sonderfälle: tote Rollen fallen weg, ohne lebende Fälle kein Schritt', () => {
  const s = buildRound({ mode: 'neumond', roles: all('neumond'), round: 2, dead: ['jaeger', 'alter'] }).find((x) => x.optional);
  assert.deepEqual(s.cases.map((c) => c.id), ['suendenbock', 'dorfdepp']);
  assert.ok(!buildRound({ mode: 'standard', roles: ['seherin'], round: 1, dead: [] }).some((x) => x.optional));
});

test('Jeder Schritt hat label, Figur, Hinweis und sound (Sonderfälle: je Fall)', () => {
  for (const s of buildRound({ mode: 'neumond', roles: all('neumond'), round: 2, dead: [] })) {
    assert.ok(s.label && s.art && s.cue, s.id);
    if (s.optional) for (const c of s.cases) assert.ok(c.sound && c.label && c.hint, c.id);
    else assert.ok(s.sound, s.id);
  }
});

test('Sieger: Flötenspieler nur im Neumond-Modus', () => {
  assert.deepEqual(winnersFor('standard').map((w) => w.id), ['dorf', 'werwoelfe', 'verliebte']);
  assert.deepEqual(winnersFor('neumond').map((w) => w.id), ['dorf', 'werwoelfe', 'verliebte', 'floete']);
});

test('Sieger passend zu den Rollen (T18)', () => {
  assert.deepEqual(winnersFor('standard', ['werwolf', 'seherin']).map((w) => w.id), ['dorf', 'werwoelfe']);
  assert.deepEqual(winnersFor('neumond', ['werwolf', 'heiler']).map((w) => w.id), ['dorf', 'werwoelfe']);
  assert.deepEqual(winnersFor('neumond', ['werwolf', 'amor', 'floetenspieler']).map((w) => w.id), ['dorf', 'werwoelfe', 'verliebte', 'floete']);
  assert.deepEqual(winnersFor('standard', ['werwolf', 'floetenspieler']).map((w) => w.id), ['dorf', 'werwoelfe'], 'Flöte nur bei Neumond');
  assert.ok(!('needs' in winnersFor('neumond')[3]), 'interne Felder bleiben verborgen');
});

test('SOUND_NAMES enthält alle Schritt-, Sieg- und Atmo-Sounds, ohne Duplikate', () => {
  const steps = buildRound({ mode: 'neumond', roles: all('neumond'), round: 1, dead: [] });
  for (const s of steps) for (const n of (s.optional ? s.cases.map((c) => c.sound) : [s.sound]).flat()) assert.ok(SOUND_NAMES.includes(n), n);
  for (const n of ['ereignis', 'sieg-dorf', 'sieg-werwoelfe', 'atmo-nacht', 'atmo-tag']) assert.ok(SOUND_NAMES.includes(n), n);
  assert.equal(new Set(SOUND_NAMES).size, SOUND_NAMES.length);
});

// Belegt in der Neumond-Anleitung (docs/regeln.md)
test('Regeln Neumond: Tipps und Hinweise nach Anleitung', () => {
  const r2 = buildRound({ mode: 'neumond', roles: all('neumond'), round: 2, dead: [] });
  const get = (id) => r2.find((s) => s.id === id);
  assert.match(get('heiler').cue, /nicht zweimal hintereinander/); // S. 27
  assert.match(get('ereignis').cue, /zuletzt ausgeschiedene Spieler/); // S. 21
  const cases = Object.fromEntries(get('sonderfaelle').cases.map((c) => [c.id, c.hint]));
  assert.match(cases.dorfdepp, /keine neue Abstimmung/); // S. 24
  assert.match(cases.alter, /Dorf, Hexe oder Jäger/); // S. 25
  assert.match(cases.suendenbock, /wer morgen abstimmen darf/); // S. 26
});

test('Regeln Neumond: Ereignis an jedem Morgen außer dem ersten, direkt nach dem Opfer', () => {
  for (const round of [1, 2, 3]) {
    const ids = buildRound({ mode: 'neumond', roles: all('neumond'), round, dead: [] }).map((s) => s.id);
    assert.equal(ids.includes('ereignis'), round >= 2, `Runde ${round}`);
    if (round >= 2) assert.equal(ids[ids.indexOf('opfer') + 1], 'ereignis');
  }
});

// Belegt im Basisspiel-Heft (docs/regeln.md)
test('Regeln Basisspiel: Hinweise und Jäger am Morgen', () => {
  const r = (mode, roles, dead = []) => buildRound({ mode, roles, round: 1, dead });
  const get = (list, id) => list.find((s) => s.id === id);
  const std = r('standard', all('standard'));
  assert.match(get(std, 'dieb').cue, /muss er tauschen/); // S. 9
  assert.match(get(std, 'hexe').cue, /je ein Trank pro Spiel/); // S. 7
  assert.match(get(std, 'werwolf').cue, /Mädchen/); // S. 8
  assert.match(get(std, 'opfer').cue, /Verliebter/); // S. 6, 15
  assert.match(get(std, 'opfer').cue, /Nachfolger/); // S. 8, 15
  assert.deepEqual(get(std, 'opfer').cases.map((c) => c.id), ['jaeger']); // S. 5, 15
  assert.match(get(std, 'abstimmung').cue, /Bürgermeisters entscheidet/); // S. 17
  const ohne = r('standard', ['werwolf', 'seherin']);
  assert.doesNotMatch(get(ohne, 'werwolf').cue, /Mädchen/);
  assert.deepEqual(get(ohne, 'opfer').cases, []);
  assert.match(get(ohne, 'abstimmung').cue, /Neu abstimmen/);
  assert.match(get(r('neumond', all('neumond')), 'abstimmung').cue, /Sündenbock stirbt/); // Neumond S. 26
});

// Fall-Knöpfe hängen an der Todesrunde: früher gestorben → weg, heute gestorben → bleibt (LOGIK-01)
test('Jäger: früher gestorben kein Knopf, heute gestorben Knopf bleibt (T4)', () => {
  const opfer = (deadAt, round = 2) => buildRound({ mode: 'standard', roles: all('standard'), round, dead: ['jaeger'], deadAt }).find((s) => s.id === 'opfer');
  assert.deepEqual(opfer({ jaeger: 1 }).cases, [], 'Jäger aus Runde 1 schießt in Runde 2 nicht');
  assert.deepEqual(opfer({}).cases, [], 'ohne Todesrunde (alter Spielstand) gilt der Tod als früher');
  assert.deepEqual(opfer({ jaeger: 2 }).cases.map((c) => c.id), ['jaeger'], 'heute gestorben: Knopf bleibt');
  const day = buildRound({ mode: 'standard', roles: all('standard'), round: 2, dead: ['jaeger'], deadAt: { jaeger: 1 } }).map((s) => s.id);
  assert.ok(!day.includes('sonderfaelle'), 'kein Sonderfall-Schritt ohne lebende oder heute gestorbene Fall-Rolle');
});

test('Neumond: Der Alte als Fall beim Opfer-Schritt (T9)', () => {
  const opfer = (dead, deadAt) => buildRound({ mode: 'neumond', roles: all('neumond'), round: 2, dead, deadAt }).find((s) => s.id === 'opfer');
  assert.deepEqual(opfer([], {}).cases.map((c) => c.id), ['jaeger', 'alter']);
  assert.match(opfer([], {}).cases[1].hint, /Hexe oder Jäger/);
  assert.deepEqual(opfer(['alter'], { alter: 2 }).cases.map((c) => c.id), ['jaeger', 'alter']);
  assert.deepEqual(opfer(['alter'], { alter: 1 }).cases.map((c) => c.id), ['jaeger']);
});

test('Hausregel: tote Rollen werden weiter aufgerufen und markiert', () => {
  const cfg = { mode: 'neumond', roles: all('neumond'), round: 2, dead: ['seherin', 'jaeger'] };
  assert.ok(!buildRound(cfg).some((s) => s.id === 'seherin'));
  const steps = buildRound({ ...cfg, callDead: true });
  assert.equal(steps.find((x) => x.id === 'seherin').dead, true);
  assert.equal(steps.find((x) => x.id === 'werwolf').dead, false);
  // Fall-Knöpfe bleiben wie zu Lebzeiten: Ihr Verschwinden verriete den Tod
  const full = (dead) => buildRound({ ...cfg, dead, deadAt: Object.fromEntries(dead.map((id) => [id, 1])), callDead: true }).map((x) => [x.id, x.cases.map((c) => c.id)]);
  assert.deepEqual(full(['jaeger', 'alter', 'suendenbock', 'dorfdepp']), full([]));
});

test('Hausregel: Verzauberte nach Tod des Flötenspielers zum Schein, Werwölfe nie (T22)', () => {
  const steps = buildRound({ mode: 'neumond', roles: all('neumond'), round: 2, dead: ['floetenspieler', 'werwolf'], callDead: true });
  const get = (id) => steps.find((s) => s.id === id);
  assert.equal(get('floetenspieler').dead, true);
  assert.equal(get('verzauberte').dead, true);
  assert.equal(get('werwolf').dead, false);
});

test('Hausregel: Abstimmungs-Tipp bleibt nach dem Tod des Sündenbocks gleich', () => {
  const cue = (callDead, extra) => buildRound({ mode: 'neumond', roles: all('neumond'), round: 3, dead: [], callDead, ...extra }).find((s) => s.id === 'abstimmung').cue;
  const tot = { dead: ['suendenbock'], deadAt: { suendenbock: 2 } };
  assert.equal(cue(true, tot), cue(true));
  assert.equal(cue(true), 'Gleichstand: Lebt der Sündenbock, stirbt er. Sonst entscheidet der Bürgermeister, andernfalls neu abstimmen; erneut Gleichstand: niemand stirbt. '
    + 'Starb er gestern so, stimmen heute nur seine Bestimmten ab (Einziger gefressen: entfällt). Verliebte sterben gemeinsam. Toter Bürgermeister ernennt Nachfolger.');
  const ohne = buildRound({ mode: 'neumond', roles: ['werwolf', 'suendenbock'], round: 1, dead: [], callDead: true }).find((s) => s.id === 'abstimmung').cue;
  assert.equal(ohne, 'Gleichstand: Lebt der Sündenbock, stirbt er. Sonst neu abstimmen; erneut Gleichstand: niemand stirbt.');
  assert.match(cue(false), /Gleichstand: Der Sündenbock stirbt\./);
  assert.doesNotMatch(cue(false, tot), /Gleichstand: Der Sündenbock stirbt/);
});

test('Regelhinweise: Heiler und Mädchen, Sündenbock-Vorrecht, Tod bei der Abstimmung, Dorfdepp (LOGIK-10)', () => {
  const r = (round, extra = {}) => buildRound({ mode: 'neumond', roles: all('neumond'), round, dead: [], ...extra });
  const get = (list, id) => list.find((s) => s.id === id);
  assert.match(get(r(1), 'heiler').cue, /Mädchen schützt er nicht/); // S. 27
  const ohneMaedchen = buildRound({ mode: 'neumond', roles: ['werwolf', 'heiler'], round: 1, dead: [] });
  assert.doesNotMatch(get(ohneMaedchen, 'heiler').cue, /Mädchen/);
  const tag3 = r(3, { dead: ['suendenbock'], deadAt: { suendenbock: 2 } });
  assert.match(get(tag3, 'abstimmung').cue, /nur die von ihm Bestimmten/); // S. 26
  assert.doesNotMatch(get(r(4, { dead: ['suendenbock'], deadAt: { suendenbock: 2 } }), 'abstimmung').cue, /Bestimmten/);
  assert.doesNotMatch(get(r(1, { dead: ['suendenbock'] }), 'abstimmung').cue, /Bestimmten/, 'alter Spielstand ohne Todesrunde');
  assert.match(get(r(2), 'abstimmung').cue, /Verliebter.*Bürgermeister/); // Basis S. 6, 8
  assert.match(get(r(2), 'sonderfaelle').cases.find((c) => c.id === 'dorfdepp').hint, /Bürgermeister, ist er es nicht mehr/); // S. 24
});

test('soundFor: harte Fassungen erst ab Stufe 2, ab Stufe 3 bevorzugt', () => {
  assert.deepEqual(soundFor('werwolf'), ['werwolf', 'werwolf-2', 'werwolf-3']);
  assert.deepEqual(soundFor('werwolf', 1), ['werwolf', 'werwolf-2', 'werwolf-3']);
  assert.deepEqual(soundFor('werwolf', 2), ['werwolf', 'werwolf-2', 'werwolf-3', 'werwolf-4', 'werwolf-5']);
  assert.deepEqual(soundFor('werwolf', 3), ['werwolf-4', 'werwolf-5', 'werwolf']);
  assert.deepEqual(soundFor('hexe', 3), ['hexe', 'hexe-2', 'hexe-3']);
  assert.equal(soundFor('dieb', 3), 'dieb');
  assert.ok(!SOUND_NAMES.includes('jaeger-2') && !SOUND_NAMES.includes('bett-dorf'));
});

test('Werwolf-Schritt: Bett je Stufe, Abstimmung ohne Bett', () => {
  assert.equal(bedFor('werwolf'), 'bett-wolf');
  assert.equal(bedFor('werwolf', 2), 'bett-wolf-2');
  assert.equal(bedFor('abstimmung', 3), null);
});

test('Opfer-Tipp: mit Hausregel bleiben die Karten verdeckt', () => {
  const cue = (callDead) => buildRound({ mode: 'standard', roles: ['werwolf'], callDead }).find((s) => s.id === 'opfer').cue;
  assert.match(cue(false), /Karten werden aufgedeckt/);
  assert.match(cue(true), /Die Karten bleiben verdeckt\./);
  assert.doesNotMatch(cue(true), /aufgedeckt/);
});
