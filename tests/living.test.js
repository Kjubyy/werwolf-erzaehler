import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, next as step, setDead, endGame, roundSteps, canNext, confirmEvent } from '../js/game.js';
import { livingState, moonPhaseFor, moonArcFor, weatherFor, gloomFor, windowsOff, svgMoonCut, applyLiving } from '../js/living.js';
import { gameScale, arcTarget, livingTargets, GAME_FPS } from '../js/fx.js';

const ROLES = ['werwolf', 'seherin', 'hexe', 'jaeger', 'amor'];
// Weiter, Ereigniskarten (Neumond) werden dabei bestätigt
const next = (g) => step(canNext(g) ? g : confirmEvent(g));
const atRound = (g, r) => { while (g.round < r) g = next(g); return g; };

test('Lebendig: Mond nimmt von Runde zu Runde ab und wandert höher', () => {
  let g = createGame('standard', ROLES);
  const phases = [], arcs = [];
  for (let r = 1; r <= 6; r++) { g = atRound(g, r); const s = livingState(g); phases.push(s.moonPhase); arcs.push(s.moonArc); }
  assert.equal(phases[0], 1, 'Runde 1: Vollmond');
  for (let i = 1; i < phases.length; i++) assert.ok(phases[i] < phases[i - 1], 'Phase nimmt ab');
  assert.ok(Math.abs(moonPhaseFor(4) - 0.5) < 0.1, 'etwa Halbmond in Runde 4');
  assert.ok(moonPhaseFor(30) > 0.1, 'nie ganz weg');
  assert.equal(arcs[0], 0, 'Runde 1: tief');
  for (let i = 1; i < arcs.length; i++) assert.ok(arcs[i] > arcs[i - 1]);
  assert.equal(moonArcFor(99), 1);
});

test('Lebendig: Neumond ab Runde 3 nur noch schmale Sichel und dunklerer Himmel', () => {
  let g = createGame('neumond', ROLES);
  assert.equal(livingState(g).neumond, false);
  g = atRound(g, 2);
  assert.equal(livingState(g).neumond, false);
  g = atRound(g, 3);
  const s = livingState(g);
  assert.equal(s.neumond, true);
  assert.ok(s.moonPhase <= 0.1);
  assert.ok(moonPhaseFor(3, false) > 0.5, 'Standard: in Runde 3 noch kein Sichelmond');
});

test('Lebendig: Wetter fest je Runde, nie in Runde 1, etwa jede dritte Runde', () => {
  for (const mode of ['standard', 'neumond']) {
    assert.equal(weatherFor(1, mode, 'x'), null);
    let n = 0;
    for (let r = 2; r < 302; r++) {
      const w = weatherFor(r, mode, 'werwolf,seherin');
      assert.equal(w, weatherFor(r, mode, 'werwolf,seherin'), 'gleich bei erneutem Aufruf');
      assert.ok(w === null || w === 'nebel' || w === 'regen', 'höchstens eine Wetterlage');
      if (w) n++;
    }
    assert.ok(n > 60 && n < 140, `${mode}: ${n} von 300 Runden mit Wetter`);
  }
  // innerhalb einer Runde bleibt das Wetter gleich (Nacht wie Tag)
  let g = atRound(createGame('standard', ROLES), 2);
  const w = livingState(g).weather;
  for (let i = 0; i < roundSteps(g).length; i++) { assert.equal(livingState(g).weather, w); g = next(g); }
  assert.equal(livingState(createGame('standard', ROLES)).weather, null);
});

test('Lebendig: Dorf wird mit jedem Toten düsterer, Wert bleibt 0..1', () => {
  let g = createGame('standard', ROLES);
  assert.equal(gloomFor(g), 0);
  let last = 0;
  for (const id of ['seherin', 'hexe', 'jaeger', 'amor', 'werwolf']) {
    g = setDead(g, id, true);
    const v = livingState(g).gloom;
    assert.ok(v > last && v <= 1, `${id}: ${v}`);
    last = v;
  }
  assert.equal(last, 1);
  // Spieler aus dem Dashboard zählen mit
  const p = { ...createGame('standard', ROLES), players: [{ dead: true }, { dead: false }, { dead: false }, { dead: false }] };
  assert.equal(gloomFor(p), 0.25);
  assert.equal(gloomFor({ roles: [], dead: ['x'] }), 0);
  assert.equal(windowsOff(0, 8), 0);
  assert.equal(windowsOff(0.1, 8), 1, 'erster Toter löscht schon ein Fenster');
  assert.equal(windowsOff(1, 8), 8);
  assert.equal(windowsOff(5, 8), 8);
});

test('Lebendig: Himmel in der Nacht von Abendrot über dunkel zu erster Dämmerung', () => {
  let g = createGame('standard', ROLES);
  const night = roundSteps(g).filter((s) => s.phase === 'night').length;
  const shifts = [];
  for (let i = 0; i < night; i++) { shifts.push(livingState(g).skyShift); g = next(g); }
  assert.equal(shifts[0], -1, 'Anfang: Abendrot');
  assert.equal(shifts.at(-1), 1, 'Ende: Dämmerung');
  const mid = shifts[Math.floor((night - 1) / 2)];
  assert.ok(Math.abs(mid) < 0.35, `Mitte fast neutral (${mid})`);
  for (let i = 1; i < shifts.length; i++) assert.ok(shifts[i] > shifts[i - 1]);
  // am Tag ruhig Richtung Abend
  const day = livingState(g);
  assert.equal(day.phase, 'day');
  assert.ok(day.skyShift <= 0 && day.skyShift >= -0.6);
});

test('Lebendig: Spielende ruhig, ohne Spiel ruhig, schreibt nichts', () => {
  let g = atRound(createGame('neumond', ROLES), 3);
  g = setDead(g, 'seherin', true);
  const frozen = JSON.stringify(g);
  const live = livingState(g);
  assert.equal(JSON.stringify(g), frozen, 'Spielstand unverändert');
  const end = livingState(endGame(g, 'dorf'));
  assert.equal(end.weather, null);
  assert.equal(end.skyShift, 0);
  assert.equal(end.ended, true);
  assert.ok(end.gloom < live.gloom || live.gloom === 0);
  const calm = livingState(null);
  assert.equal(calm.weather, null);
  assert.equal(calm.gloom, 0);
  assert.equal(livingState(g).moonPhase, live.moonPhase, 'gleiches Ergebnis bei erneutem Aufruf');
});

test('Lebendig: applyLiving reicht den Zustand an die Effekt-Ebene, ohne DOM kein Fehler', () => {
  const seen = [];
  const fx = { setLiving: (s) => seen.push(s) };
  const s = livingState(createGame('standard', ROLES));
  applyLiving(s, fx);
  applyLiving(s, null);
  applyLiving(null, fx);
  assert.equal(seen.length, 1);
  assert.equal(seen[0], s);
  const [full] = svgMoonCut(1), [thin] = svgMoonCut(0.1);
  assert.ok(full > thin && Math.hypot(...svgMoonCut(1)) >= 48, 'Vollmond: Schatten neben der Scheibe');
});

test('Effekt-Ebene: Dorf im Spiel so hoch wie der Horizont, Mondbahn und Zielwerte', () => {
  for (const [w, h] of [[390, 844], [844, 390], [1366, 768], [1920, 1080]]) {
    const k = gameScale(w, h);
    assert.ok(k >= 0.22 && k <= 0.72, `${w}x${h}: ${k}`);
    assert.ok(k * 0.3 * h <= Math.max(0.1833 * w, 0.22 * h) + 1, 'nicht höher als der SVG-Horizont');
  }
  assert.ok(gameScale(390, 844) < gameScale(1920, 1080));
  const a0 = arcTarget(0), a5 = arcTarget(0.5), a1 = arcTarget(1);
  assert.ok(a0.x > a5.x && a5.x > a1.x, 'wandert nach links');
  assert.ok(a5.y < a0.y && a5.y < a1.y, 'in der Mitte am höchsten');
  const t = livingTargets({ moonPhase: 0.4, weather: 'regen', gloom: 3, skyShift: -2, neumond: true });
  assert.deepEqual([t.phase, t.rain, t.mist, t.gloom, t.shift, t.dark], [0.4, 1, 0, 1, -1, 1]);
  assert.ok(livingTargets({}, { quality: 'sparsam', reduced: true }).rainLines < livingTargets({}).rainLines);
  assert.equal(livingTargets({ weather: 'regen' }, { quality: 'sparsam' }).rainLines, 0); // „sparsam“: nur Abdunklung
  assert.equal(livingTargets({ weather: 'regen' }, { reduced: true }).rainLines, 0); // Standbild: starre Striche sähen wie Kratzer aus
  assert.equal(livingTargets({ weather: 'regen' }, { quality: 'sparsam' }).rain, 1);
  assert.ok(GAME_FPS.voll <= 30 && GAME_FPS.sparsam <= 20);
});

test('gloom verrät bei verdeckten Karten keinen Rollen-Tod: Sonderrolle tot wie Dorfbewohner tot', () => {
  const g = (extra) => ({ mode: 'standard', roles: ['werwolf', 'seherin', 'hexe'], dead: [], callDead: true, ...extra });
  const player = (id, dead) => ({ id, dead });
  // ohne Spielerliste: Stirbt ein Dorfbewohner, hakt der Erzähler nichts ab
  assert.equal(gloomFor(g({ dead: ['seherin'] })), gloomFor(g()));
  // mit Spielerliste zählen nur die Spieler, egal welche Rolle dabei stirbt
  const list = [player('p1', true), player('p2', false), player('p3', false), player('p4', false)];
  assert.equal(gloomFor(g({ players: list, dead: ['seherin'] })), gloomFor(g({ players: list })));
  assert.equal(gloomFor(g({ players: list })), 0.25);
  // ohne Hausregel bleibt der Anteil toter Rollen ohne Spielerliste
  assert.ok(gloomFor(g({ callDead: false, dead: ['seherin'] })) > 0);
  // Dashboard mitten im Spiel ausgeschaltet: Die Liste bleibt, Tode kommen nur noch über die Rollen
  const alive = list.map((p) => ({ ...p, dead: false }));
  assert.equal(gloomFor(g({ callDead: false, players: alive, dead: ['seherin', 'hexe'] })), 0.5);
  const linked = [{ id: 'p1', dead: true, role: 'seherin' }, ...alive.slice(1)];
  assert.equal(gloomFor(g({ callDead: false, players: linked, dead: ['seherin'] })), 0.25); // ein Tod zählt nur einmal
  assert.equal(gloomFor(g({ players: alive, dead: ['seherin', 'hexe'] })), 0); // Hausregel: weiter nur Spieler
});
