import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { pickEvent, EVENT_COOLDOWN, EVENT_AFTER_FX, LEVELS, DEFAULT_LEVELS, SoundBoard } from '../js/audio.js';
import { SOUND_NAMES } from '../js/flow.js';
import { installFakeAudio, FakeBuffer, flush } from './helpers/fake-audio.js';

// Engine-Tests: Zeitgeber kontrolliert, damit Wind-Wellen und Ereignis-Zeitgeber den Lauf nicht offen halten.
test.beforeEach(() => mock.timers.enable({ apis: ['setTimeout'] }));
test.afterEach(() => mock.timers.reset());

test('Umgebungs-Ereignis: Abklingzeit je Ereignis', () => {
  const last = new Map([['eule', 100]]);
  const first = () => 0;
  assert.equal(pickEvent(['eule', 'wind'], last, 100 + EVENT_COOLDOWN - 1, { random: first }), 'wind');
  assert.equal(pickEvent(['eule'], last, 100 + EVENT_COOLDOWN - 1), null);
  assert.equal(pickEvent(['eule'], last, 100 + EVENT_COOLDOWN), 'eule');
});

test('Umgebungs-Ereignis: nicht direkt nach einem Rollen-Sound', () => {
  assert.equal(pickEvent(['eule'], new Map(), 10, { fxEnd: 10 - EVENT_AFTER_FX + 1 }), null);
  assert.equal(pickEvent(['eule'], new Map(), 10, { fxEnd: 10 - EVENT_AFTER_FX }), 'eule');
  assert.equal(pickEvent([], new Map(), 10), null);
});

test('Vier Ebenen mit Standardpegel', () => {
  assert.deepEqual(LEVELS, ['fx', 'atmo', 'bed', 'ev']);
  for (const k of LEVELS) assert.ok(DEFAULT_LEVELS[k] > 0 && DEFAULT_LEVELS[k] <= 1);
});

test('Jeder Sound liegt als Datei vor und ist nicht leer', () => {
  for (const n of SOUND_NAMES) {
    const f = new URL(`../sounds/${n}.mp3`, import.meta.url);
    assert.ok(existsSync(f), n);
    assert.ok(statSync(f).size > 5000, `${n} zu klein`);
  }
});

test('fadeCurve: Gleiche-Leistung-Überblendung ohne Loch in der Mitte', async () => {
  const { fadeCurve } = await import('../js/audio.js');
  const up = fadeCurve(0, 1, 9), down = fadeCurve(1, 0, 9);
  assert.equal(up[0], 0); assert.equal(up[8], 1);
  assert.equal(down[0], 1); assert.ok(Math.abs(down[8]) < 1e-6);
  const mid = up[4] ** 2 + down[4] ** 2; // Leistung in der Mitte
  assert.ok(Math.abs(mid - 1) < 0.01, `Leistung ${mid}`);
});

test('Natur-Schichten: Nacht mit Grillen und Bäumen, Eulen am häufigsten', async () => {
  const { AMBIENT_LAYERS, AMBIENT_EVENTS } = await import('../js/flow.js');
  const n = AMBIENT_LAYERS.night.layers.map((l) => l.name);
  assert.deepEqual(n, ['atmo-grillen', 'atmo-baeume']);
  assert.ok(AMBIENT_LAYERS.night.layers.find((l) => l.name === 'atmo-baeume').swell);
  const owls = AMBIENT_EVENTS.night.filter((e) => e.includes('eule')).length;
  assert.ok(owls / AMBIENT_EVENTS.night.length > 0.4);
  assert.ok(AMBIENT_EVENTS.night.some((e) => e.includes('unterholz')));
});

test('Mono-Schichten: Pegel um 3 dB gesenkt, weil Mono auf beide Kanäle kopiert wird', async () => {
  const { AMBIENT_LAYERS } = await import('../js/flow.js');
  const levels = (p) => Object.fromEntries(AMBIENT_LAYERS[p].layers.map((l) => [l.name, l.level]));
  assert.deepEqual(levels('night'), { 'atmo-grillen': 0.99, 'atmo-baeume': 0.71 });
  assert.deepEqual(levels('day'), { 'atmo-baeume': 0.32, 'atmo-bach': 0.64 });
});

test('Schleife blendet ab 0 ein (kein Start mit voller Verstärkung)', async () => {
  const fake = installFakeAudio({ 'atmo-nacht': { duration: 30, channels: 2 } });
  const b = new SoundBoard('sounds/');
  await b.unlock();
  await b.atmo('atmo-nacht');
  const g = b.atmoSlot.node.gain.gain;
  assert.ok(g.at(0.05) <= 0.05, `Startpegel ${g.at(0.05)}`);
  assert.ok(Math.abs(g.at(b.atmoSlot.fade) - 0.5) < 1e-6, 'Zielpegel nach der Überblendung');
  assert.equal(fake.ctxs.length, 1);
  b.stopAtmo();
});

test('Probehören gibt die Umgebungs-Ereignisse nach dem Ende wieder frei', async () => {
  const fake = installFakeAudio({ 'atmo-nacht': { duration: 30 }, 'ev-eule-1': { duration: 3 } });
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  await b.preview('atmo', 'atmo-nacht');
  ctx.advance(5);
  ctx.started.at(-1).end();
  assert.equal(b.previewNode, null);
  b.events = ['ev-eule-1'];
  await b.playEvent();
  assert.equal(ctx.started.at(-1).name, 'ev-eule-1');
});

test('Probehören, das noch lädt, startet nicht mehr nach einem Rollen-Sound', async () => {
  const fake = installFakeAudio({ 'atmo-nacht': { duration: 30 }, seherin: { duration: 3 } });
  const b = new SoundBoard();
  await b.unlock();
  const release = fake.hold('atmo-nacht');
  const probe = b.preview('atmo', 'atmo-nacht');
  await flush();
  await b.play('seherin');
  release();
  assert.equal(await probe, false);
  assert.deepEqual(fake.ctxs[0].started.map((s) => s.name).filter(Boolean), ['seherin']);
});

test('Zwei schnelle Probe-Taps erzeugen nur eine Quelle', async () => {
  const fake = installFakeAudio({ 'atmo-nacht': { duration: 30 } });
  const b = new SoundBoard();
  await b.unlock();
  const release = fake.hold('atmo-nacht');
  const first = b.preview('atmo', 'atmo-nacht');
  const second = b.preview('atmo', 'atmo-nacht');
  await flush();
  release();
  assert.deepEqual([await first, await second], [false, true]);
  assert.equal(fake.ctxs[0].started.filter((s) => s.name === 'atmo-nacht').length, 1);
});
