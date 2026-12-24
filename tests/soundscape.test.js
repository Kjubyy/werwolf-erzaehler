import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { tierFor, sceneFor, soundscape, upcomingSounds, END, NIGHT_GAP } from '../js/soundscape.js';
import { createGame, currentStep, next } from '../js/game.js';
import { livingState } from '../js/living.js';
import { buildRound, SOUND_NAMES, soundFor } from '../js/flow.js';
import { rolesForMode } from '../js/roles.js';
import { SoundBoard } from '../js/audio.js';
import { installFakeAudio } from './helpers/fake-audio.js';

const roles = rolesForMode('standard').map((r) => r.id);
const game = (o = {}) => ({ mode: 'standard', roles, round: 1, dead: [], players: [], index: 0, ...o });
const stepOf = (id, round = 1) => buildRound({ mode: 'standard', roles, round, dead: [] }).find((s) => s.id === id);

test('tierFor: Runde 1 → 0, Runde 2 → 1, Runde 3 → 2, ab Runde 4 → 3', () => {
  assert.deepEqual([1, 2, 3, 4, 9].map((round) => tierFor(game({ round }))), [0, 1, 2, 3, 3]);
  assert.equal(tierFor(null), 0);
});

test('tierFor: halbes Dorf tot → mindestens 2, Endspiel → 3', () => {
  const players = Array.from({ length: 8 }, (_, i) => ({ name: `S${i}`, dead: i < 4 }));
  assert.equal(tierFor(game({ round: 1, players })), 2);
  const late = Array.from({ length: 8 }, (_, i) => ({ name: `S${i}`, dead: i < 5 }));
  assert.equal(tierFor(game({ round: 1, players: late })), 3);
});

test('tierFor: kein geheimes Wissen (gleiche Stufe mit und ohne Hausregel, gleich viele Tote mit anderen Rollen)', () => {
  const a = game({ round: 2, dead: ['seherin'], callDead: true });
  const b = game({ round: 2, dead: ['werwolf'], callDead: false });
  assert.equal(tierFor(a), tierFor(b));
});

test('sceneFor: Szene je Schritt', () => {
  assert.equal(sceneFor(stepOf('nacht')), 'night');
  assert.equal(sceneFor(stepOf('werwolf')), 'night.predator');
  assert.equal(sceneFor(stepOf('morgen')), 'dawn');
  assert.equal(sceneFor(stepOf('opfer')), 'day.grave');
  assert.equal(sceneFor(stepOf('abstimmung')), 'tension');
  assert.equal(sceneFor({ id: 'sonderfaelle', phase: 'day', optional: true }), 'tension.after');
  assert.equal(sceneFor({ id: 'ereignis', phase: 'day' }), 'day.uneasy');
  assert.equal(sceneFor(stepOf('nacht'), true), 'end');
});

test('soundscape Nacht: Stems wachsen mit der Stufe, Ereignis-Abstand schrumpft', () => {
  const at = (round) => soundscape({ game: game({ round }), step: stepOf('nacht', round), living: {} });
  assert.deepEqual(Object.keys(at(1).music.stems), ['mus-nacht-0']);
  assert.deepEqual(Object.keys(at(4).music.stems), ['mus-nacht-0', 'mus-nacht-1', 'mus-nacht-2', 'mus-nacht-3']);
  assert.deepEqual(at(4).events.gap, NIGHT_GAP[3]);
  assert.ok(at(4).events.list.includes('ev-werwolf-fern'));
  assert.ok(!at(1).events.list.includes('ev-werwolf-fern'));
  assert.equal(at(1).fade, 3.5);
});

test('soundscape Werwolf: Grillen auf 25 %, Musik leiser, Bett je Stufe', () => {
  const s0 = soundscape({ game: game(), step: stepOf('werwolf'), living: {} });
  const night = soundscape({ game: game(), step: stepOf('nacht'), living: {} });
  const crickets = (s) => s.layers.find((l) => l.name === 'atmo-grillen').level;
  assert.ok(Math.abs(crickets(s0) - crickets(night) * 0.25) < 1e-9);
  assert.ok(s0.music.stems['mus-nacht-0'] < 1);
  assert.equal(s0.bed, 'bett-wolf');
  assert.equal(soundscape({ game: game({ round: 3 }), step: stepOf('werwolf', 3), living: {} }).bed, 'bett-wolf-2');
});

test('soundscape Tag: Morgen hell, Opfer still, Abstimmung Spannung ohne Bett', () => {
  const dawn = soundscape({ game: game(), step: stepOf('morgen'), living: {} });
  assert.equal(dawn.music.set, 'tag-hell');
  assert.equal(dawn.music.delay, 5);
  assert.equal(dawn.fade, 5);
  const grave = soundscape({ game: game(), step: stepOf('opfer'), living: {} });
  assert.equal(grave.music, null);
  assert.deepEqual(grave.events.list, []);
  const vote = soundscape({ game: game({ round: 3 }), step: stepOf('abstimmung', 3), living: {} });
  assert.equal(vote.music.set, 'spannung');
  assert.equal(vote.bed, null);
  assert.deepEqual(vote.stinger, ['abstimmung', 'abstimmung-2', 'abstimmung-3', 'abstimmung-4']);
});

test('soundscape Wetter: Regen-Schicht, Nebel-Tiefpass', () => {
  const rain = soundscape({ game: game(), step: stepOf('nacht'), living: { weather: 'regen' } });
  assert.ok(rain.layers.some((l) => l.name === 'atmo-regen'));
  const fog = soundscape({ game: game(), step: stepOf('nacht'), living: { weather: 'nebel' } });
  assert.equal(fog.lowpass, 1800);
  assert.equal(soundscape({ game: game(), step: stepOf('nacht'), living: {} }).lowpass, null);
});

test('soundscape Spielende: alles aus', () => {
  assert.deepEqual(soundscape({ game: game({ ended: true }), step: null, living: {} }), END);
});

test('Jeder Name aus soundscape steht in SOUND_NAMES', () => {
  for (const round of [1, 2, 3, 4]) {
    for (const step of buildRound({ mode: 'neumond', roles: rolesForMode('neumond').map((r) => r.id), round, dead: [] })) {
      for (const weather of [null, 'regen']) {
        const s = soundscape({ game: game({ round }), step, living: { weather } });
        const names = [s.atmo, s.bed, ...s.layers.map((l) => l.name), ...s.events.list, ...s.accents,
          ...Object.keys(s.music?.stems ?? {}), ...[s.stinger ?? []].flat()].filter(Boolean);
        for (const n of names) assert.ok(SOUND_NAMES.includes(n), `${step.id}: ${n}`);
      }
    }
  }
});

const every = (fn) => {
  for (const round of [1, 2, 3, 4]) {
    for (const step of buildRound({ mode: 'neumond', roles: rolesForMode('neumond').map((r) => r.id), round, dead: [] })) {
      for (const weather of [null, 'regen']) fn(soundscape({ game: game({ round }), step, living: { weather } }), step);
    }
  }
};

test('Jede Schicht findet einen Platz in der Engine (auch mit Regen bei der Abstimmung)', () => {
  const slots = new SoundBoard().layerSlots.length;
  every((s, step) => assert.ok(s.layers.length <= slots, `${step.id}: ${s.layers.length} Schichten, ${slots} Plätze`));
});

test('Regen bei der Abstimmung läuft wirklich', async (t) => {
  mock.timers.enable({ apis: ['setTimeout'] }); // Wellen- und Stopp-Zeitgeber sollen den Testlauf nicht offen halten
  t.after(() => mock.timers.reset());
  const names = ['atmo-tag', 'atmo-baeume', 'atmo-bach', 'atmo-grillen', 'atmo-regen'];
  const fake = installFakeAudio(Object.fromEntries(names.map((n) => [n, { duration: 30 }])));
  const b = new SoundBoard();
  await b.unlock();
  const s = soundscape({ game: game(), step: stepOf('abstimmung'), living: { weather: 'regen' } });
  await b.layers(s.layers);
  const started = fake.ctxs[0].started.map((x) => x.name);
  for (const l of s.layers) assert.ok(started.includes(l.name), l.name);
  b.stopAtmo();
});

test('Aufbau-Stems nie ohne Grund-Stem, und der steht vorn', () => {
  every((s, step) => {
    if (!s.music) return;
    const stems = Object.keys(s.music.stems);
    if (stems.some((n) => /-[1-3]$/.test(n))) assert.ok(stems[0].endsWith('-0'), `${step.id}: ${stems.join(', ')}`);
  });
});

test('Nacht: die Dissonanz liegt 6 dB unter dem Bordun', () => {
  const s = soundscape({ game: game({ round: 3 }), step: stepOf('nacht', 3), living: {} });
  assert.ok(Math.abs(20 * Math.log10(s.music.stems['mus-nacht-2']) + 6) < 1e-9);
});

test('Gains aus der Lautheitsrechnung: Regen mono × 0,707, Spannung Stufe 3 gedämpft, heller Tag angehoben', () => {
  const dbOf = (x) => Math.round(20 * Math.log10(x) * 10) / 10;
  const rain = soundscape({ game: game(), step: stepOf('nacht'), living: { weather: 'regen' } });
  assert.equal(rain.layers.find((l) => l.name === 'atmo-regen').level, 0.71);
  const vote = soundscape({ game: game({ round: 4 }), step: stepOf('abstimmung', 4), living: {} });
  assert.equal(dbOf(vote.music.stems['mus-spannung-1']), -2);
  const dawn = soundscape({ game: game(), step: stepOf('morgen'), living: {} });
  assert.equal(dbOf(dawn.music.stems['mus-tag-hell']), 1.5);
});

test('tierFor, Karten verdeckt: eine tote Sonderrolle klingt wie ein toter Dorfbewohner', () => {
  const few = ['werwolf', 'seherin', 'hexe', 'dorfbewohner'];
  for (const list of [few, roles]) {
    for (const dead of [['seherin'], ['seherin', 'hexe'], ['seherin', 'hexe', 'werwolf']]) {
      const hidden = (d) => tierFor(game({ round: 1, roles: list, dead: d, callDead: true }));
      assert.equal(hidden(dead), hidden([]), `ohne Spielerliste: ${dead.join(', ')}`);
    }
  }
  const players = Array.from({ length: 10 }, (_, i) => ({ name: `S${i}`, dead: i < 1 }));
  const withList = (dead) => tierFor(game({ round: 1, roles: few, players, dead, callDead: true }));
  for (const dead of [['seherin'], ['seherin', 'hexe'], ['seherin', 'hexe', 'werwolf']]) {
    assert.equal(withList(dead), withList([]), `mit Spielerliste: ${dead.join(', ')}`);
  }
});

test('tierFor ohne Spielerliste: kleine Rollenauswahl springt beim ersten Tod nicht auf 3', () => {
  for (const callDead of [false, true]) {
    for (const list of [['werwolf', 'seherin'], ['werwolf', 'seherin', 'dorfbewohner'], ['werwolf', 'seherin', 'hexe', 'dorfbewohner']]) {
      assert.ok(tierFor(game({ round: 1, roles: list, dead: ['seherin'], callDead })) < 3, list.join(', '));
    }
  }
});

test('Stufe 1 ist auch am Handy spürbar: Nacht-Ereignisse kommen dichter als in Stufe 0', () => {
  assert.deepEqual(NIGHT_GAP[1], [5, 15]);
});

test('upcomingSounds: am Rundenwechsel zählt die Stufe des nächsten Schritts', () => {
  const g = createGame('standard', roles);
  const last = { ...g, round: 2, index: buildRound({ ...g, round: 2 }).length - 1 };
  const [stinger] = upcomingSounds(last);
  assert.deepEqual(stinger, soundFor('nacht', 2)); // Runde 3: auch die harte Fassung
  assert.deepEqual(stinger, soundscape({ game: next(last), step: currentStep(next(last)), living: livingState(next(last)) }).stinger);
});

test('upcomingSounds: genau die Klänge, die der nächste Schritt spielt (Stinger, Bett, Schleifen, Stems, Regen)', () => {
  let g = createGame('standard', roles);
  for (let i = 0; i < 80; i++) {
    const list = upcomingSounds(g).flat().filter(Boolean);
    const h = g.events && currentStep(g).gate ? { ...g, events: { ...g.events, [g.round]: { kind: 'sofort' } } } : g;
    const n = next(h);
    const s = soundscape({ game: n, step: currentStep(n), living: livingState(n) });
    const want = [s.stinger, s.bed, s.atmo, ...s.layers.map((l) => l.name), ...Object.keys(s.music?.stems ?? {})].flat().filter(Boolean);
    assert.deepEqual(list, want, `Runde ${n.round} ${currentStep(n).id}`);
    g = n;
  }
  assert.ok(g.round >= 4);
});
