import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rolesForMode } from '../js/roles.js';
import { buildRound, winnersFor, SOUND_NAMES } from '../js/flow.js';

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
    ['morgen', 'opfer', 'hauptmann', 'abstimmung', 'jaeger']);
});

test('Neumond: Ereignis erst ab Tag 2, Bürgermeister nur Tag 1', () => {
  assert.deepEqual(day({ mode: 'neumond', roles: all('neumond'), round: 1, dead: [] }),
    ['morgen', 'opfer', 'hauptmann', 'abstimmung', 'jaeger', 'suendenbock', 'dorfdepp', 'alter']);
  assert.deepEqual(day({ mode: 'neumond', roles: all('neumond'), round: 2, dead: [] }),
    ['morgen', 'opfer', 'ereignis', 'abstimmung', 'jaeger', 'suendenbock', 'dorfdepp', 'alter']);
});

test('Jäger, Sündenbock, Dorfdepp, Alter sind optional, Rest nicht', () => {
  const steps = buildRound({ mode: 'neumond', roles: all('neumond'), round: 1, dead: [] });
  const optional = steps.filter((s) => s.optional).map((s) => s.id);
  assert.deepEqual(optional, ['jaeger', 'suendenbock', 'dorfdepp', 'alter']);
});

test('Jeder Schritt hat label, icon und sound', () => {
  for (const s of buildRound({ mode: 'neumond', roles: all('neumond'), round: 2, dead: [] })) {
    assert.ok(s.label && s.icon && s.sound, s.id);
  }
});

test('Sieger: Flötenspieler nur im Neumond-Modus', () => {
  assert.deepEqual(winnersFor('standard').map((w) => w.id), ['dorf', 'werwoelfe', 'verliebte']);
  assert.deepEqual(winnersFor('neumond').map((w) => w.id), ['dorf', 'werwoelfe', 'verliebte', 'floete']);
});

test('SOUND_NAMES enthält alle Schritt-, Sieg- und Atmo-Sounds, ohne Duplikate', () => {
  const steps = buildRound({ mode: 'neumond', roles: all('neumond'), round: 1, dead: [] });
  for (const s of steps) for (const n of [s.sound].flat()) assert.ok(SOUND_NAMES.includes(n), n);
  for (const n of ['ereignis', 'sieg-dorf', 'sieg-werwoelfe', 'atmo-nacht', 'atmo-tag']) assert.ok(SOUND_NAMES.includes(n), n);
  assert.equal(new Set(SOUND_NAMES).size, SOUND_NAMES.length);
});
