import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { SoundBoard, MusicPlayer, nextBar, MUSIC_PAD, MUSIC_LEVEL, ACCENT_GAP, BUFFER_BUDGET } from '../js/audio.js';
import { installFakeAudio } from './helpers/fake-audio.js';

test.beforeEach(() => mock.timers.enable({ apis: ['setTimeout'] }));
test.afterEach(() => mock.timers.reset());

const STEMS = { 'mus-a': { duration: 48 + 2 * MUSIC_PAD }, 'mus-b': { duration: 48 + 2 * MUSIC_PAD }, 'mus-c': { duration: 30 + 2 * MUSIC_PAD } };
const A = { set: 'a', bar: 4, stems: { 'mus-a': 1 } };

test('nextBar: nächste Taktgrenze', () => {
  assert.equal(nextBar(10, 10, 4), 10);
  assert.equal(nextBar(10, 11, 4), 14);
  assert.equal(nextBar(10, 14, 4), 14);
});

test('Stems eines Sets laufen phasengleich, auch wenn einer später dazukommt', async () => {
  const fake = installFakeAudio(STEMS);
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  const m = new MusicPlayer(b);
  await m.play(A);
  ctx.advance(10);
  await m.play({ ...A, stems: { 'mus-a': 1, 'mus-b': 0.5 } });
  const [sa, sb] = ['mus-a', 'mus-b'].map((n) => ctx.started.find((s) => s.name === n));
  assert.equal(sa.loopStart, MUSIC_PAD);
  assert.ok(Math.abs(sa.loopEnd - (48 + MUSIC_PAD)) < 1e-9);
  const pos = (s, t) => (s.offset - MUSIC_PAD + (t - s.startedAt)) % 48;
  assert.ok(Math.abs(pos(sa, 20) - pos(sb, 20)) < 1e-6, 'gleiche Stelle im Takt');
});

test('Set-Wechsel beginnt auf der nächsten Taktgrenze, das alte Set blendet aus', async () => {
  const fake = installFakeAudio(STEMS);
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  const m = new MusicPlayer(b);
  await m.play(A);
  const start = m.set.start;
  ctx.advance(5);
  await m.play({ set: 'c', bar: 2.5, stems: { 'mus-c': 1 } });
  const sc = ctx.started.find((s) => s.name === 'mus-c');
  assert.equal(sc.startedAt, nextBar(start, 5.05, 4));
  const sa = ctx.started.find((s) => s.name === 'mus-a');
  assert.ok(sa.stopAt <= sc.startedAt + 0.1 + 1e-9);
});

test('Verzögerter Einstieg (Morgen: Musik erst nach 5 s) und Musik aus', async () => {
  const fake = installFakeAudio(STEMS);
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  const m = new MusicPlayer(b);
  await m.play({ ...A, delay: 5 });
  assert.ok(ctx.started.find((s) => s.name === 'mus-a').startedAt >= 5);
  await m.play(null, { fade: 1.5 });
  assert.equal(m.voices.size, 0);
  assert.equal(m.set, null);
});

test('scene: Musik, Ereignisse und Nebel aus dem Klangbild; Spielende stoppt die Musik', async () => {
  const fake = installFakeAudio({ ...STEMS, 'atmo-nacht': { duration: 30 } });
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  b.scene({ scene: 'night', fade: 3.5, atmo: 'atmo-nacht', atmoLevel: 1, layers: [], bed: null,
    events: { list: ['ev-eule-1'], gap: [6, 18] }, music: A, accents: ['mus-c'], lowpass: 1800 });
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  assert.ok(b.music.voices.has('mus-a'));
  assert.deepEqual(b.events, ['ev-eule-1']);
  assert.ok(Math.abs(b.fogNode.frequency.at(6) - 1800) < 1e-6);
  assert.notEqual(b.accentTimer, null);
  b.scene({ scene: 'end', fade: 4, atmo: null, layers: [], bed: null, events: { list: [], gap: [9, 26] }, music: null, accents: [], lowpass: null });
  await new Promise((r) => setImmediate(r));
  assert.equal(b.music.voices.size, 0);
  assert.equal(b.accentTimer, null);
  assert.ok(b.fogNode.frequency.at(ctx.currentTime + 6) > 19000);
});

const settle = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };
const setup = async (files = STEMS) => {
  const fake = installFakeAudio(files);
  const b = new SoundBoard();
  await b.unlock();
  return { fake, b, ctx: fake.ctxs[0] };
};
const src = (ctx, name) => ctx.started.filter((s) => s.name === name);
const level = (s) => s.outputs[0].gain; // Gain-Knoten hinter der Quelle
const SCENE = { scene: 'night', fade: 3.5, atmo: null, layers: [], bed: null, events: { list: [], gap: [6, 18] }, music: A, accents: [], lowpass: null };

test('Gleiches Klangbild noch einmal: der verzögerte Einstieg blendet weiter ab 0 ein', async () => {
  const { b, ctx } = await setup();
  const m = new MusicPlayer(b);
  await m.play({ ...A, delay: 5 });
  ctx.advance(1);
  await m.play({ ...A, delay: 5 }); // render() zeigt denselben Schritt noch einmal
  const [s] = src(ctx, 'mus-a');
  assert.equal(src(ctx, 'mus-a').length, 1);
  assert.equal(level(s).at(s.startedAt), 0);
  assert.ok(Math.abs(level(s).at(s.startedAt + 4) - MUSIC_LEVEL) < 1e-6);
});

test('Neuer Pegel vor dem verzögerten Einstieg: auch dann ab 0', async () => {
  const { b, ctx } = await setup();
  const m = new MusicPlayer(b);
  await m.play({ ...A, delay: 5 });
  await m.play({ ...A, stems: { 'mus-a': 0.5 }, delay: 5 });
  const [s] = src(ctx, 'mus-a');
  assert.equal(level(s).at(s.startedAt), 0);
  assert.ok(Math.abs(level(s).at(s.startedAt + 4) - 0.5 * MUSIC_LEVEL) < 1e-6);
});

test('Musik-Pegel: Faktor aus der Szene × MUSIC_LEVEL; Stereo-Stems ohne den Mono-Aufschlag', async () => {
  const { b, ctx } = await setup({ ...STEMS, 'mus-st': { duration: 32.2, channels: 2 } });
  const m = new MusicPlayer(b);
  await m.play({ set: 'a', bar: 4, stems: { 'mus-a': 0.5, 'mus-st': 0.5 } });
  ctx.advance(10);
  assert.ok(Math.abs(level(src(ctx, 'mus-a')[0]).value - 0.5 * MUSIC_LEVEL) < 1e-6);
  assert.ok(Math.abs(level(src(ctx, 'mus-st')[0]).value - 0.5 * MUSIC_LEVEL * Math.SQRT2) < 1e-6);
});

test('Ein Stem, der während des Ladens aus der Szene fällt, startet nicht', async () => {
  const { fake, b, ctx } = await setup();
  const m = new MusicPlayer(b);
  const release = fake.hold('mus-b');
  const first = m.play({ ...A, stems: { 'mus-a': 1, 'mus-b': 1 } });
  await settle();
  await m.play(A);
  release();
  await first;
  assert.equal(src(ctx, 'mus-b').length, 0);
  assert.deepEqual([...m.voices.keys()], ['mus-a']);
});

test('Ohne Grund-Stem keine Aufbau-Stems (mus-nacht-1 nie ohne mus-nacht-0)', async () => {
  const { b, ctx } = await setup();
  const m = new MusicPlayer(b);
  await m.play({ set: 'a', bar: 4, stems: { fehlt: 1, 'mus-b': 1 } });
  assert.equal(ctx.started.filter((s) => s.name).length, 0);
});

test('Musik wartet, bis der Rollen-Sound geladen ist', async () => {
  const { fake, b, ctx } = await setup({ ...STEMS, fx: { duration: 2 } });
  const release = fake.hold('fx');
  b.scene(SCENE);
  const played = b.play('fx');
  await settle();
  assert.ok(!fake.fetched.includes('mus-a'));
  release();
  await played;
  await settle();
  assert.equal(src(ctx, 'mus-a').length, 1);
});

test('Ohne Ton: keine Musik laden; „Ton an“ startet die Musik der Szene, „Ton aus“ stoppt sie', async () => {
  const { fake, b, ctx } = await setup();
  b.setSilent(true);
  b.scene({ ...SCENE, music: { ...A, delay: 5 } });
  await settle();
  assert.deepEqual(fake.fetched, []);
  b.setSilent(false);
  await settle();
  const [s] = src(ctx, 'mus-a');
  assert.ok(s.startedAt < 1, 'beim Wiedereinschalten ohne die Pause des Morgens');
  b.setSilent(true);
  assert.equal(b.music.voices.size, 0);
  assert.notEqual(s.stopAt, null);
});

test('stopAtmo beendet auch Musik, Akzente und Nebel und vergisst die Szene', async () => {
  const { b, ctx } = await setup();
  b.scene({ ...SCENE, accents: ['mus-c'], lowpass: 1800 });
  await settle();
  ctx.advance(10);
  b.stopAtmo();
  assert.equal(b.music.voices.size, 0);
  assert.equal(b.accentTimer, null);
  assert.equal(b.lastScene, null);
  assert.ok(b.fogNode.frequency.at(ctx.currentTime + 6) > 19000);
});

test('Musik, Atmo und Umgebung laufen durch den Hintergrund-EQ, Rollen-Sounds nicht', async () => {
  const { b } = await setup();
  const bg = b.duckNodes.bed.outputs[0];
  assert.equal(bg.type, 'highpass');
  assert.equal(b.duckNodes.atmo.outputs[0], bg);
  assert.equal(b.duckNodes.ev.outputs[0], bg);
  assert.equal(bg.outputs[0].gain.value, -4);
  assert.equal(bg.outputs[0].outputs[0], b.fogNode);
  assert.equal(b.fogNode.outputs[0], b.master);
  assert.equal(b.bus.fx.outputs[0], b.master);
});

test('Nebel: dasselbe Klangbild startet die Rampe nicht neu', async () => {
  const { b, ctx } = await setup();
  b.fog(1800);
  ctx.advance(3);
  b.fog(1800);
  assert.ok(Math.abs(b.fogNode.frequency.at(6) - 1800) < 1e-6);
});

test('Laufende Stems sind vor dem Verwerfen geschützt; das Budget fasst sie', async () => {
  const { b } = await setup();
  await b.music.play({ ...A, stems: { 'mus-a': 1, 'mus-b': 1 } });
  assert.ok(b.pinned().has('mus-a') && b.pinned().has('mus-b'));
  b.budget = 1;
  b.evict();
  assert.ok(b.buffers.has('mus-a') && b.buffers.has('mus-b'));
  assert.equal(BUFFER_BUDGET, 96 * 1024 * 1024);
});

const accent = async () => {
  const s = await setup();
  await s.b.music.play(A);
  s.b.accents(['mus-c']);
  return s;
};
const tick = async () => { mock.timers.tick(ACCENT_GAP[1] * 1000); await settle(); };

test('Akzent: erklingt leise in der Musik, nicht im Hintergrund, nicht ohne Musik', async () => {
  const { b, ctx } = await accent();
  await tick();
  assert.equal(src(ctx, 'mus-c').length, 1);
  assert.ok(Math.abs(level(src(ctx, 'mus-c')[0]).value - 0.8 * MUSIC_LEVEL) < 1e-6);
  b.background(true);
  assert.equal(b.accentTimer, null);
  await tick();
  assert.equal(src(ctx, 'mus-c').length, 1);
  b.background(false);
  assert.notEqual(b.accentTimer, null);
  await b.music.play(null);
  await tick();
  assert.equal(src(ctx, 'mus-c').length, 1);
});

for (const [what, change] of [
  ['eine Probe beginnt', (b) => { b.previewNode = {}; }],
  ['die App in den Hintergrund geht', (b) => { b.hidden = true; }],
  ['„Ohne Ton“ eingeschaltet wird', (b) => { b.silent = true; }],
]) {
  test(`Akzent bleibt weg, wenn während des Ladens ${what}`, async () => {
    const { fake, b, ctx } = await accent();
    const release = fake.hold('mus-c');
    const playing = b.playAccent();
    await settle();
    change(b);
    release();
    await playing;
    assert.equal(src(ctx, 'mus-c').length, 0);
  });
}

test('Umgebung: anderer Abstand je Stufe plant neu, gleicher nicht', async () => {
  const { b } = await setup();
  b.ambience(['ev-a'], [6, 18]);
  const t = b.eventTimer;
  b.ambience(['ev-a'], [6, 18]);
  assert.equal(b.eventTimer, t);
  b.ambience(['ev-a'], [4, 12]);
  assert.notEqual(b.eventTimer, t);
  assert.deepEqual(b.eventGap, [4, 12]);
});

const out = (s) => s.outputs[0].outputs[0].gain; // zweiter Gain-Knoten eines Stems: Ausblenden beim Set-Wechsel
const C = { set: 'c', bar: 2.5, stems: { 'mus-c': 1 } };

test('Set-Wechsel ohne Loch: das alte Set klingt bis kurz vor die Taktgrenze und endet dort', async () => {
  const { b, ctx } = await setup();
  const m = new MusicPlayer(b);
  await m.play(A);
  ctx.advance(5);
  await m.play(C);
  const [sa] = src(ctx, 'mus-a');
  const at = src(ctx, 'mus-c')[0].startedAt;
  assert.ok(at - 5 > 2.5, 'Taktgrenze liegt hinter der Ausblendzeit');
  assert.equal(out(sa).at(at - 2.01), 1);
  assert.ok(out(sa).at(at - 0.5) > 0.05, 'noch hörbar');
  assert.ok(out(sa).at(at) < 1e-6);
  assert.ok(Math.abs(sa.stopAt - (at + 0.1)) < 1e-9);
});

test('Set-Wechsel mit Pause (Morgen): das alte Set blendet sofort aus', async () => {
  const { b, ctx } = await setup();
  const m = new MusicPlayer(b);
  await m.play(A);
  ctx.advance(5);
  await m.play({ ...C, delay: 5 });
  assert.ok(src(ctx, 'mus-a')[0].stopAt <= 5 + 2.1 + 1e-9);
});

test('Musik aus während eines Set-Wechsels: auch das auslaufende Set verstummt sofort', async () => {
  const { b, ctx } = await setup();
  const m = new MusicPlayer(b);
  await m.play(A);
  ctx.advance(5);
  await m.play(C);
  await m.play(null, { fade: 0.3 });
  assert.ok(src(ctx, 'mus-a')[0].stopAt <= 5.4 + 1e-9);
  assert.ok(out(src(ctx, 'mus-a')[0]).at(5.3) < 1e-6);
  assert.ok(src(ctx, 'mus-c')[0].stopAt <= 5.4 + 1e-9);
});

test('Ein noch nicht begonnenes Set wird beim nächsten Wechsel nie hörbar', async () => {
  const { b, ctx } = await setup();
  const m = new MusicPlayer(b);
  await m.play({ ...A, delay: 5 });
  ctx.advance(1);
  await m.play(C);
  assert.ok(src(ctx, 'mus-a')[0].stopAt <= src(ctx, 'mus-a')[0].startedAt);
});

for (const [what, stop] of [['stopAtmo', (b) => b.stopAtmo()], ['Ohne Ton', (b) => b.setSilent(true)]]) {
  test(`${what} blendet einen klingenden Akzent kurz aus`, async () => {
    const { b, ctx } = await accent();
    await b.playAccent();
    ctx.advance(1);
    stop(b);
    const [s] = src(ctx, 'mus-c');
    assert.ok(Math.abs(s.stopAt - 1.3) < 1e-9);
    assert.ok(level(s).at(1.3) < 1e-6);
    assert.equal(b.accentNode, null);
  });
}

test('Wechsel kurz vor der Taktgrenze: das alte Set blendet mindestens 1 s aus', async () => {
  const { b, ctx } = await setup();
  const m = new MusicPlayer(b);
  await m.play(A);
  const start = m.set.start;
  ctx.advance(start + 4 - 0.2); // 0,2 s vor der Taktgrenze
  const now = ctx.currentTime;
  await m.play(C);
  const [sa] = src(ctx, 'mus-a');
  assert.ok(Math.abs(src(ctx, 'mus-c')[0].startedAt - (start + 4)) < 1e-9);
  assert.ok(out(sa).at(now + 0.5) > 0.05, 'kein harter Schnitt');
  assert.ok(out(sa).at(now + 1) < 1e-6);
  assert.ok(Math.abs(sa.stopAt - (now + 1.1)) < 1e-9);
});
