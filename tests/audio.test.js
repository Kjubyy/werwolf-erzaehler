import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { pickEvent, EVENT_COOLDOWN, EVENT_AFTER_FX, LEVELS, DEFAULT_LEVELS, SoundBoard, RETRY_MISSING, PHASE_FADE, BUFFER_BUDGET, bufferBytes, decode, DUCK, tailOf, BACKGROUND_GRACE, gainFor, TEST_TONE, storedVolume, VOLUME_CURVE } from '../js/audio.js';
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
    assert.ok(statSync(f).size > 3000, `${n} zu klein`); // kurze Ereignisse (ev-huhn-2: 0,5 s) haben rund 4 KB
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
  const kinds = {};
  for (const e of AMBIENT_EVENTS.night) kinds[e.split('-')[1]] = (kinds[e.split('-')[1]] ?? 0) + 1; // ev-<art>[-…]
  const { eule, ...others } = kinds;
  assert.equal(eule, owls);
  for (const [kind, n] of Object.entries(others)) assert.ok(eule > n, `${kind}: ${n}, Eulen: ${eule}`);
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

test('Neue Gain-Knoten stehen sofort auf 0 (value hinkt im Browser dem Render-Thread nach)', async () => {
  const fake = installFakeAudio({ 'atmo-nacht': { duration: 30 } });
  const b = new SoundBoard();
  await b.unlock();
  await b.atmo('atmo-nacht');
  assert.equal(b.atmoSlot.node.gain.gain.base, 0, 'Schleife');
  await b.preview('atmo', 'atmo-nacht');
  assert.equal(b.previewNode.gain.gain.base, 0, 'Probe');
  assert.equal(fake.ctxs.length, 1);
  b.stopAtmo();
});

test('Szenenwechsel: A blendet vom laufenden Pegel aus, B ab 0 ein', async () => {
  const fake = installFakeAudio({ 'atmo-nacht': { duration: 30 }, 'atmo-tag': { duration: 30 } });
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  await b.atmo('atmo-nacht');
  const old = b.atmoSlot.node.gain.gain;
  ctx.advance(3); // mitten in der Einblendung wechseln
  const level = old.value;
  await b.atmo('atmo-tag');
  const next = b.atmoSlot.node.gain.gain;
  assert.ok(Math.abs(old.at(3) - level) < 1e-6, `Sprung bei A: ${old.at(3)} statt ${level}`);
  assert.ok(old.at(3 + b.atmoSlot.fade) < 1e-6, 'A ist aus');
  assert.ok(next.at(3) < 1e-6, 'B beginnt bei 0');
  assert.ok(Math.abs(next.at(3 + b.atmoSlot.fade) - 0.5) < 1e-6, 'B erreicht den Zielpegel');
  b.stopAtmo();
});

test('Dieselbe Schleife mit neuem Pegel wird nachgeführt, ohne auf 0 zu springen', async () => {
  const fake = installFakeAudio({ 'atmo-baeume': { duration: 30 } });
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  await b.layers([{ name: 'atmo-baeume', level: 0.8 }]);
  const node = b.layerSlots[0].node;
  ctx.advance(10);
  await b.layers([{ name: 'atmo-baeume', level: 0.4 }]);
  assert.equal(b.layerSlots[0].node, node, 'dieselbe Quelle läuft weiter');
  assert.ok(Math.abs(node.gain.gain.at(10) - 0.4) < 1e-6, 'Start am alten Pegel');
  assert.ok(Math.abs(node.gain.gain.at(10 + b.layerSlots[0].fade) - 0.2) < 1e-6, 'neuer Pegel');
  b.stopAtmo();
});

test('Schnelles Hin und Her: dieselbe auslaufende Schleife wird wiederbelebt', async () => {
  const fake = installFakeAudio({ a: { duration: 30 }, b: { duration: 30 } });
  const board = new SoundBoard();
  await board.unlock();
  const ctx = fake.ctxs[0];
  for (let i = 0; i < 8; i++) {
    await board.atmo('a'); ctx.advance(0.2);
    await board.atmo('b'); ctx.advance(0.2);
  }
  assert.equal(ctx.started.filter((s) => s.loop).length, 2);
  board.stopAtmo();
});

test('Höchstens eine auslaufende Quelle je Platz: die ältere stoppt in 0,3 s', async () => {
  const fake = installFakeAudio({ a: { duration: 30 }, b: { duration: 30 }, c: { duration: 30 } });
  const board = new SoundBoard();
  await board.unlock();
  const ctx = fake.ctxs[0];
  await board.atmo('a'); ctx.advance(0.1);
  await board.atmo('b'); ctx.advance(0.1);
  await board.atmo('c');
  const a = ctx.started.find((s) => s.name === 'a');
  assert.ok(Math.abs(a.stopAt - (ctx.currentTime + 0.3)) < 1e-9, `Stopp bei ${a.stopAt}`);
  board.stopAtmo();
});

test('Fehlende Schleife wird erst nach 60 s erneut angefragt', async () => {
  const fake = installFakeAudio({});
  const b = new SoundBoard();
  await b.unlock();
  let now = 1000;
  b.clock = () => now;
  await b.atmo('atmo-nacht');
  await b.atmo('atmo-nacht');
  await b.atmo('atmo-nacht');
  assert.equal(fake.fetched.filter((n) => n === 'atmo-nacht').length, 1);
  now += RETRY_MISSING + 1;
  await b.atmo('atmo-nacht');
  assert.equal(fake.fetched.filter((n) => n === 'atmo-nacht').length, 2);
});

test('Ein Rollen-Sound, der selbst noch lädt, macht die ladende Probe trotzdem ungültig', async () => {
  const fake = installFakeAudio({ 'atmo-nacht': { duration: 30 }, seherin: { duration: 3 } });
  const b = new SoundBoard();
  await b.unlock();
  const releaseProbe = fake.hold('atmo-nacht');
  const releaseFx = fake.hold('seherin');
  const probe = b.preview('atmo', 'atmo-nacht');
  await flush();
  const fx = b.play('seherin');
  await flush();
  releaseProbe(); // die Probe ist zuerst geladen: this.fx ist noch leer, nur previewGen hält sie auf
  assert.equal(await probe, false);
  releaseFx();
  assert.equal(await fx, true);
});

test('Überblendzeit folgt dem Bildwechsel: Nacht 3,5 s, Tag 5 s', async () => {
  assert.deepEqual(PHASE_FADE, { night: 3.5, day: 5 });
  const fake = installFakeAudio({ a: { duration: 30 }, b: { duration: 30 } });
  const board = new SoundBoard();
  await board.unlock();
  await board.atmo('a', { fade: PHASE_FADE.night });
  const first = board.atmoSlot.node;
  await board.atmo('b', { fade: PHASE_FADE.night });
  assert.ok(first.gain.gain.at(3.5) < 1e-6);
  assert.ok(Math.abs(board.atmoSlot.node.gain.gain.at(3.5) - 0.5) < 1e-6);
  assert.equal(fake.ctxs[0].started.length, 3); // stiller Unlock-Puffer + a + b
  board.stopAtmo();
});

test('Tap auf eine fehlende Datei fragt genau einmal neu an, Schleifen bleiben gedrosselt', async () => {
  const fake = installFakeAudio({});
  const b = new SoundBoard();
  await b.unlock();
  b.clock = () => 1000;
  const count = (name) => fake.fetched.filter((n) => n === name).length;
  await b.play('seherin');
  await b.atmo('atmo-nacht');
  assert.equal(await b.play('seherin'), false);
  await b.atmo('atmo-nacht');
  assert.equal(count('seherin'), 2);
  assert.equal(count('atmo-nacht'), 1);
  assert.equal(b.lastFail, 'missing');
});

// Lässt Audio-Uhr und Zeitgeber gemeinsam laufen
const pass = (ctx, secs) => { ctx.advance(secs); mock.timers.tick(secs * 1000); };
async function twoLoops() {
  const fake = installFakeAudio({ a: { duration: 30 }, b: { duration: 30 } });
  const board = new SoundBoard();
  await board.unlock();
  const ctx = fake.ctxs[0];
  await board.atmo('a');
  const a = ctx.started.at(-1);
  ctx.advance(1);
  return { board, ctx, a };
}

test('Nach A→B wird A gestoppt, wenn die Ausblendung vorbei ist', async () => {
  const { board, ctx, a } = await twoLoops();
  await board.atmo('b');
  pass(ctx, 7.1);
  assert.notEqual(a.stopAt, null);
  board.stopAtmo();
});

test('Nach A→B→A läuft A weiter', async () => {
  const { board, ctx, a } = await twoLoops();
  await board.atmo('b');
  await board.atmo('a');
  pass(ctx, 7.1);
  assert.equal(a.stopAt, null);
  board.stopAtmo();
});

test('Angehaltener Kontext: A wird erst gestoppt, wenn die Ausblendung auf der Audio-Uhr vorbei ist', async () => {
  const { board, ctx, a } = await twoLoops();
  await board.atmo('b');
  await ctx.suspend(); // Audio-Uhr steht, Zeitgeber laufen weiter
  mock.timers.tick(7100);
  mock.timers.tick(7100);
  assert.equal(a.stopAt, null, 'während der Pause nicht gestoppt');
  await ctx.resume();
  pass(ctx, 7.1);
  assert.notEqual(a.stopAt, null);
  board.stopAtmo();
});

test('Puffer-Cache: älteste Einmal-Sounds fliegen über dem Budget raus, laufende Schleifen bleiben', async () => {
  const one = { duration: 1 }; // 8000 Samples × 1 Kanal × 4 Bytes = 32000 Bytes
  installFakeAudio({ a: one, b: one, c: one, d: one });
  const board = new SoundBoard();
  await board.unlock();
  board.budget = 3 * 32000;
  await board.atmo('a');
  await board.load('b');
  await board.load('c');
  await board.load('d');
  assert.deepEqual([...board.buffers.keys()].sort(), ['a', 'c', 'd']);
  assert.equal(board.bytes, 3 * 32000);
  assert.ok(BUFFER_BUDGET >= 32 * 1024 * 1024 && BUFFER_BUDGET <= 96 * 1024 * 1024);
  assert.equal(bufferBytes(new FakeBuffer({ duration: 2, channels: 2 })), 2 * 8000 * 2 * 4);
  board.stopAtmo();
});

test('decode: funktioniert auch mit Callback-Schnittstelle (altes Safari)', async () => {
  const ctx = { decodeAudioData(data, ok) { setImmediate(() => ok(`dekodiert:${data}`)); } };
  assert.equal(await decode(ctx, 'x'), 'dekodiert:x');
});

test('layers: Schichten blenden in der übergebenen Zeit, auch beim Freigeben eines Platzes', async () => {
  const fake = installFakeAudio({ 'atmo-baeume': { duration: 30 }, 'atmo-bach': { duration: 30 } });
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  await b.layers([{ name: 'atmo-baeume' }, { name: 'atmo-bach' }], { fade: 3.5 });
  const [trees, brook] = b.layerSlots.slice(0, 2).map((s) => s.node.gain.gain);
  for (const g of [trees, brook]) {
    assert.ok(g.at(3.4) < 0.5, 'vor dem Ende noch unter dem Ziel');
    assert.ok(Math.abs(g.at(3.5) - 0.5) < 1e-6, 'nach 3,5 s am Ziel');
  }
  ctx.advance(10);
  await b.layers([{ name: 'atmo-baeume' }], { fade: 2 }); // der Bach-Platz wird frei
  assert.ok(brook.at(11.9) > 0, 'blendet noch');
  assert.ok(brook.at(12) < 1e-6, 'nach 2 s aus');
  b.stopAtmo();
});

test('Rollen-Sound wird vor den Schleifen geladen', async () => {
  const fake = installFakeAudio({ nacht: { duration: 4 }, 'atmo-nacht': { duration: 30 } });
  const b = new SoundBoard();
  await b.unlock();
  const release = fake.hold('nacht');
  const playing = b.play('nacht');
  const atmo = b.atmo('atmo-nacht');
  await flush();
  assert.deepEqual(fake.fetched, ['nacht']);
  release();
  await playing;
  await atmo;
  assert.deepEqual(fake.fetched, ['nacht', 'atmo-nacht']);
  b.stopAtmo();
});

test('preload lädt nacheinander, ohne Doppel, und merkt die Namen vor', async () => {
  const fake = installFakeAudio({ a: { duration: 1 }, b: { duration: 1 }, c: { duration: 1 } });
  const board = new SoundBoard();
  await board.unlock();
  await board.preload(['a', 'b', 'c', null, 'a']);
  assert.deepEqual(fake.fetched, ['a', 'b', 'c']);
  assert.deepEqual([...board.keep], ['a', 'b', 'c']);
});

test('preload lädt von gestuften Fassungen nur die gewählte, und play spielt genau diese', async () => {
  const one = { duration: 1 };
  const fake = installFakeAudio({ a: one, b: one, c: one });
  const board = new SoundBoard();
  await board.unlock();
  const pool = ['a', 'b', 'c'];
  await board.play(pool);
  for (let i = 0; i < 6; i++) {
    const last = board.fx.name;
    await board.preload([pool]);
    await board.preload([pool]); // erneutes Zeichnen wählt nicht neu
    const [planned] = board.keep;
    assert.equal(board.keep.size, 1);
    assert.notEqual(planned, last, 'nie zweimal hintereinander dieselbe');
    await board.play(pool, { again: true });
    assert.equal(board.fx.name, last, 'Nochmal bleibt bei der Fassung des Schritts');
    const before = fake.fetched.length;
    await board.play(pool);
    assert.equal(board.fx.name, planned);
    assert.equal(fake.fetched.length, before, 'beim Tippen nichts mehr laden');
  }
});

test('Rollen-Sound zuerst, auch wenn die Schleifen im selben Zug vor play() gesetzt werden (wie in render)', async () => {
  const fake = installFakeAudio({ nacht: { duration: 4 }, 'atmo-nacht': { duration: 30 }, 'bett-wolf': { duration: 8 } });
  const b = new SoundBoard();
  await b.unlock();
  const release = fake.hold('nacht');
  const atmo = b.atmo('atmo-nacht');
  const bed = b.bed('bett-wolf');
  const playing = b.play('nacht');
  await flush();
  assert.deepEqual(fake.fetched, ['nacht']);
  release();
  await Promise.all([playing, atmo, bed]);
  assert.deepEqual(fake.fetched.slice(1).sort(), ['atmo-nacht', 'bett-wolf']);
  b.stopAtmo();
});

// Jeder Puffer: 8000 Samples × 1 Kanal × 4 Bytes
const PCM = 32000;
async function cache(budget) {
  const one = { duration: 1 };
  installFakeAudio({ a: one, b: one, c: one, d: one });
  const board = new SoundBoard();
  await board.unlock();
  board.budget = budget * PCM;
  const cached = () => [...board.buffers.keys()].sort();
  return { board, cached };
}

test('LRU: erneutes Laden macht einen Puffer wieder jung', async () => {
  const { board, cached } = await cache(2);
  await board.load('b');
  await board.load('c');
  await board.load('b');
  await board.load('d');
  assert.deepEqual(cached(), ['b', 'd']);
});

test('Cache: die auslaufende Schleife bleibt', async () => {
  const { board, cached } = await cache(2);
  await board.atmo('a');
  await board.atmo('b');
  assert.equal(board.atmoSlot.fading.name, 'a');
  await board.load('c');
  assert.deepEqual(cached(), ['a', 'b', 'c']);
  board.stopAtmo();
});

test('Cache: der laufende Rollen-Sound bleibt', async () => {
  const { board, cached } = await cache(2);
  await board.play('a');
  await board.load('b');
  await board.load('c');
  assert.deepEqual(cached(), ['a', 'c']);
});

test('Cache: die laufende Probe bleibt', async () => {
  const { board, cached } = await cache(2);
  await board.preview('atmo', 'a');
  await board.load('b');
  await board.load('c');
  assert.deepEqual(cached(), ['a', 'c']);
});

test('Cache: der gerade geladene Puffer wird nicht sofort wieder verworfen', async () => {
  const { board, cached } = await cache(1);
  await board.atmo('a');
  await board.load('b');
  assert.deepEqual(cached(), ['a', 'b']);
  await board.load('c');
  assert.deepEqual(cached(), ['a', 'c']);
  assert.equal(board.bytes, 2 * PCM);
  board.stopAtmo();
});

// Wartet mehrere Runden, ohne auf ein Versprechen zu warten, das im Fehlerfall nie erfüllt wird
const settle = async () => { for (let i = 0; i < 5; i++) await flush(); };
const slow = () => installFakeAudio({ lang: { duration: 4 }, seherin: { duration: 3 }, c: { duration: 1 }, d: { duration: 1 }, 'atmo-nacht': { duration: 30 } });

test('Ein hängender, abgelöster Rollen-Sound hält die Schleifen nicht fest', async () => {
  const fake = slow();
  const b = new SoundBoard();
  await b.unlock();
  const release = fake.hold('lang');
  const first = b.play('lang');
  b.atmo('atmo-nacht');
  await settle();
  assert.equal(await b.play('seherin'), true);
  await settle();
  assert.equal(b.atmoSlot.node?.name, 'atmo-nacht');
  release();
  assert.equal(await first, false);
  b.stopAtmo();
});

test('Abgebrochener Rollen-Sound (stopFx) gibt die Schleifen frei', async () => {
  const fake = slow();
  const b = new SoundBoard();
  await b.unlock();
  const release = fake.hold('lang');
  const first = b.play('lang');
  b.atmo('atmo-nacht');
  await settle();
  b.stopFx();
  await settle();
  assert.equal(b.atmoSlot.node?.name, 'atmo-nacht');
  release();
  await first;
  b.stopAtmo();
});

test('preload wartet auf den Rollen-Sound, auch auf den, der ihn ablöst', async () => {
  const fake = slow();
  const b = new SoundBoard();
  await b.unlock();
  const releaseFirst = fake.hold('lang');
  const releaseSecond = fake.hold('seherin');
  const first = b.play('lang');
  const job = b.preload(['c']);
  await settle();
  assert.deepEqual(fake.fetched, ['lang']);
  const second = b.play('seherin');
  await settle();
  assert.deepEqual(fake.fetched, ['lang', 'seherin']);
  releaseSecond();
  await job;
  assert.deepEqual(fake.fetched, ['lang', 'seherin', 'c']);
  releaseFirst();
  await Promise.all([first, second]);
});

test('preload: ein während des Wartens überholter Auftrag lädt nichts mehr', async () => {
  const fake = slow();
  const b = new SoundBoard();
  await b.unlock();
  const release = fake.hold('seherin');
  const playing = b.play('seherin');
  const old = b.preload(['c']);
  await settle();
  const job = b.preload(['d']);
  release();
  await Promise.all([playing, old, job]);
  assert.deepEqual(fake.fetched, ['seherin', 'd']);
});

test('Nochmal spielt dieselbe Fassung, Weiter wählt eine andere', async () => {
  const one = { duration: 1 };
  const fake = installFakeAudio({ a: one, b: one, c: one });
  const board = new SoundBoard();
  await board.unlock();
  const pool = ['a', 'b', 'c'];
  await board.play(pool);
  const first = board.fx.name;
  for (let i = 0; i < 5; i++) { await board.play(pool, { again: true }); assert.equal(board.fx.name, first); }
  await board.play(pool);
  assert.notEqual(board.fx.name, first);
  assert.ok(fake.fetched.length >= 2);
});

test('Probehören ändert nicht, welche Fassung „Nochmal“ spielt', async () => {
  const one = { duration: 1 };
  installFakeAudio({ a: one, b: one });
  const board = new SoundBoard();
  await board.unlock();
  const pool = ['a', 'b'];
  await board.play(pool);
  const first = board.fx.name;
  board.stopFx();
  await board.preview('fx', pool);
  await board.play(pool, { again: true });
  assert.equal(board.fx.name, first);
});

test('tailOf findet das Ende des Hörbaren', () => {
  assert.equal(tailOf(new FakeBuffer({ duration: 6, tail: 2.5 })), 2.5);
  assert.equal(tailOf(new FakeBuffer({ duration: 3 })), 3);
});

test('Ducking je Ebene: fertig zum Hit, zurück ab dem Ausklang', async () => {
  installFakeAudio({ werwolf: { duration: 6, tail: 2 } });
  const b = new SoundBoard();
  await b.unlock();
  await b.play('werwolf');
  const d = b.duckNodes;
  const p = DUCK.stinger;
  assert.ok(Math.abs(d.bed.gain.at(p.attack) - p.bed) < 1e-6);
  assert.ok(Math.abs(d.atmo.gain.at(1.5) - p.atmo) < 1e-6);
  assert.ok(Math.abs(d.ev.gain.at(2) - p.ev) < 1e-6);
  assert.equal(d.bed.gain.at(2 + p.release), 1);
});

test('Knopf-Stinger duckt schneller und flacher', async () => {
  installFakeAudio({ jaeger: { duration: 3, tail: 1 } });
  const b = new SoundBoard();
  await b.unlock();
  await b.play('jaeger', { profile: 'button' });
  assert.ok(Math.abs(b.duckNodes.bed.gain.at(DUCK.button.attack) - DUCK.button.bed) < 1e-6);
});

test('Rollen-Ebene auf 0: kein Ducking', async () => {
  installFakeAudio({ werwolf: { duration: 6, tail: 2 } });
  const b = new SoundBoard();
  await b.unlock();
  b.setLevel('fx', 0);
  await b.play('werwolf');
  assert.equal(b.duckNodes.bed.gain.at(1), 1);
});

test('„Sound läuft“ endet am Ausklang, nicht erst am Dateiende', async () => {
  const fake = installFakeAudio({ werwolf: { duration: 6, tail: 2 } });
  const b = new SoundBoard();
  await b.unlock();
  const seen = [];
  b.onPlaying = (on) => seen.push(on);
  await b.play('werwolf');
  pass(fake.ctxs[0], 2);
  assert.deepEqual(seen, [true, false]);
});

test('Probehören spielt nicht zweimal hintereinander dieselbe Fassung und lässt die Spiel-Merkliste in Ruhe', async () => {
  const one = { duration: 1 };
  installFakeAudio({ a: one, b: one });
  const board = new SoundBoard();
  await board.unlock();
  const pool = ['a', 'b'];
  await board.play(pool);
  const played = new Map(board.lastVariant);
  board.stopFx();
  let last = null;
  for (let i = 0; i < 12; i++) {
    await board.preview('fx', pool);
    assert.notEqual(board.previewNode.name, last);
    last = board.previewNode.name;
  }
  assert.deepEqual(board.lastVariant, played);
});

test('Hintergrund: keine Ereignisse, nach der Gnadenfrist ausblenden und pausieren, zurück wieder an', async () => {
  const fake = installFakeAudio({ 'ev-eule-1': { duration: 3 } });
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  b.ambience(['ev-eule-1'], [6, 18]);
  b.background(true);
  assert.equal(b.eventTimer, null);
  await b.playEvent();
  assert.equal(ctx.started.filter((s) => s.name === 'ev-eule-1').length, 0);
  mock.timers.tick(BACKGROUND_GRACE * 1000);
  assert.ok(b.master.gain.at(1) < 1e-6);
  mock.timers.tick(1100);
  await flush();
  assert.equal(ctx.state, 'suspended');
  b.background(false);
  await flush();
  assert.equal(ctx.state, 'running');
  assert.ok(Math.abs(b.master.gain.at(1) - b.masterGain()) < 1e-6);
  assert.notEqual(b.eventTimer, null);
  b.stopAtmo();
});

test('Zustandswechsel des Kontexts wird gemeldet (Anruf, Unterbrechung)', async () => {
  const fake = installFakeAudio({});
  const b = new SoundBoard();
  await b.unlock();
  const states = [];
  b.onState = (s) => states.push(s);
  await fake.ctxs[0].suspend();
  await fake.ctxs[0].resume();
  assert.deepEqual(states, ['suspended', 'running']);
});

test('Hintergrund mitten in einer Überblendung: die alte Schleife wird erst nach der Ausblendung gestoppt', async () => {
  const { board, ctx, a } = await twoLoops();
  board.grace = 1;
  await board.atmo('b'); // 5 s Überblendung
  board.background(true);
  pass(ctx, 1); // Gnadenfrist
  pass(ctx, 1.1); // pausiert
  await flush();
  assert.equal(ctx.state, 'suspended');
  mock.timers.tick(10000);
  mock.timers.tick(10000);
  assert.equal(a.stopAt, null, 'während der Pause nicht gestoppt');
  board.background(false);
  await flush();
  pass(ctx, 5.1);
  assert.notEqual(a.stopAt, null);
  board.stopAtmo();
});

test('Angehaltener Kontext: „Sound läuft“ endet erst, wenn der Ausklang auf der Audio-Uhr erreicht ist', async () => {
  const fake = installFakeAudio({ werwolf: { duration: 6, tail: 2 } });
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  const seen = [];
  b.onPlaying = (on) => seen.push(on);
  await b.play('werwolf');
  pass(ctx, 0.5);
  await ctx.suspend(); // Audio-Uhr steht bei 0,5 s, Zeitgeber laufen weiter
  mock.timers.tick(2000);
  mock.timers.tick(2000);
  assert.deepEqual(seen, [true], 'während der Pause läuft der Sound noch');
  await ctx.resume();
  pass(ctx, 1.6);
  assert.deepEqual(seen, [true, false]);
});

test('stopFx nimmt das Ducking zurück', async () => {
  const fake = installFakeAudio({ werwolf: { duration: 6, tail: 6 } });
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  await b.play('werwolf');
  ctx.advance(1);
  const bed = b.duckNodes.bed.gain;
  assert.ok(Math.abs(bed.at(1) - DUCK.stinger.bed) < 1e-6, 'abgesenkt');
  b.stopFx();
  assert.equal(bed.at(1 + 2.5), 1);
});

test('iOS: Audio-Sitzung auf „playback“, damit der Stummschalter Web Audio nicht stummschaltet', async () => {
  installFakeAudio({});
  const before = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const session = { type: 'auto' };
  Object.defineProperty(globalThis, 'navigator', { value: { audioSession: session }, configurable: true });
  try {
    await new SoundBoard().unlock();
    assert.equal(session.type, 'playback');
  } finally {
    if (before) Object.defineProperty(globalThis, 'navigator', before);
  }
});

test('Ausklang-Zeitgeber plant mit mindestens 0,25 s Abstand neu', async () => {
  const fake = installFakeAudio({ werwolf: { duration: 6, tail: 2 } });
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  const seen = [];
  b.onPlaying = (on) => seen.push(on);
  await b.play('werwolf');
  pass(ctx, 1.9);
  await ctx.suspend(); // Rest: 0,1 s auf der Audio-Uhr
  mock.timers.tick(100); // plant neu: nicht nach 0,1 s, sondern nach 0,25 s
  await ctx.resume();
  ctx.advance(0.1);
  mock.timers.tick(100);
  assert.deepEqual(seen, [true]);
  mock.timers.tick(150);
  assert.deepEqual(seen, [true, false]);
});

test('Ohne Ton: nichts wird geladen; wieder an: Schleifen kommen zurück', async () => {
  const fake = installFakeAudio({ nacht: { duration: 3 }, a: { duration: 30 } });
  const b = new SoundBoard();
  await b.unlock();
  b.setSilent(true);
  assert.equal(await b.play('nacht'), false);
  assert.equal(b.lastFail, 'silent');
  await b.atmo('a');
  assert.deepEqual(fake.fetched, []);
  assert.equal(b.master.gain.at(1), 0);
  b.setSilent(false);
  await flush();
  assert.deepEqual(fake.fetched, ['a']);
  b.stopAtmo();
});

test('Regler wirken hörgerecht (quadratisch)', async () => {
  installFakeAudio({});
  assert.equal(gainFor(0.5), 0.25);
  assert.equal(gainFor(1), 1);
  const b = new SoundBoard();
  await b.unlock();
  b.setVolume(0.5);
  assert.ok(Math.abs(b.master.gain.at(0.05) - 0.25) < 1e-9);
  b.setLevel('atmo', 0.5);
  assert.ok(Math.abs(b.bus.atmo.gain.at(0.05) - 0.25) < 1e-9);
});

test('Ohne Ton: eine noch ladende Schleife startet nicht mehr', async () => {
  const fake = installFakeAudio({ a: { duration: 30 } });
  const b = new SoundBoard();
  await b.unlock();
  const release = fake.hold('a');
  const loop = b.atmo('a');
  await settle();
  b.setSilent(true);
  release();
  await loop;
  assert.equal(b.atmoSlot.node, null);
  assert.equal(b.atmoName, 'a', 'Name bleibt gemerkt');
  b.setSilent(false);
  await settle();
  assert.equal(b.atmoSlot.node?.name, 'a');
  b.stopAtmo();
});

test('Ohne Ton: weder Vorladen noch Probehören laden etwas', async () => {
  const fake = installFakeAudio({ a: { duration: 3 }, b: { duration: 3 } });
  const board = new SoundBoard();
  await board.unlock();
  board.setSilent(true);
  await board.preload(['a']);
  assert.equal(await board.preview('atmo', 'b'), false);
  assert.deepEqual(fake.fetched, []);
});

// Ersatz für navigator.audioSession (Safari)
async function withSession(run) {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const session = { type: 'auto' };
  Object.defineProperty(globalThis, 'navigator', { value: { audioSession: session }, configurable: true });
  try {
    await run(session);
  } finally {
    if (before) Object.defineProperty(globalThis, 'navigator', before);
  }
}

test('iOS-Sitzung: Standard „playback“, mit eigener Musik „ambient“', () => withSession(async (session) => {
  installFakeAudio({});
  const b = new SoundBoard();
  await b.unlock();
  assert.equal(session.type, 'playback');
  b.setOwnMusic(true);
  assert.equal(session.type, 'ambient');
  b.setOwnMusic(false);
  assert.equal(session.type, 'playback');
}));

test('Ohne Ton: Sitzung „auto“, Kontext angehalten, Tippen weckt ihn nicht; wieder an: zurück', () => withSession(async (session) => {
  const fake = installFakeAudio({});
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  b.setSilent(true);
  assert.equal(session.type, 'auto');
  mock.timers.tick(300);
  await flush();
  assert.equal(ctx.state, 'suspended');
  await b.resume();
  await b.unlock();
  assert.equal(ctx.state, 'suspended');
  assert.equal(session.type, 'auto');
  b.setOwnMusic(true);
  assert.equal(session.type, 'auto', 'ohne Ton bleibt es bei auto');
  b.setSilent(false);
  await flush();
  assert.equal(session.type, 'ambient');
  assert.equal(ctx.state, 'running');
}));

test('Ohne Ton von Anfang an: die Sitzung wird nie auf „playback“ gesetzt', () => withSession(async (session) => {
  const fake = installFakeAudio({});
  const b = new SoundBoard();
  const types = [];
  let type = 'auto';
  Object.defineProperty(session, 'type', { get: () => type, set: (v) => { types.push(v); type = v; } });
  b.setSilent(true);
  await b.unlock();
  assert.equal(fake.ctxs[0].state, 'suspended');
  assert.deepEqual(types, []);
}));

test('Ohne Ton: Rückkehr aus dem Hintergrund weckt den Kontext nicht; schnelles Zurückschalten hält ihn wach', async () => {
  const fake = installFakeAudio({});
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  b.setSilent(true);
  b.setSilent(false);
  mock.timers.tick(300);
  await flush();
  assert.equal(ctx.state, 'running');
  b.background(true);
  mock.timers.tick(BACKGROUND_GRACE * 1000);
  mock.timers.tick(1100);
  b.setSilent(true);
  b.background(false);
  await flush();
  assert.equal(ctx.state, 'suspended');
});

test('Testton ist ein Rollen-Sound auf Referenzpegel, nicht die leise Seherin', () => {
  assert.equal(TEST_TONE, 'nacht');
  assert.ok(SOUND_NAMES.includes(TEST_TONE));
});

test('Gesamt-Lautstärke steht anfangs auf 0,9', () => {
  assert.equal(new SoundBoard().volume, 0.9);
});

test('Protokoll: Schleifen, Rollen-Sounds und Wiederbelebung werden mitgeschrieben', async () => {
  const fake = installFakeAudio({ a: { duration: 30 }, b: { duration: 30 }, nacht: { duration: 3 } });
  const board = new SoundBoard();
  await board.unlock();
  await board.atmo('a');
  await board.atmo('b');
  await board.atmo('a');
  await board.play('nacht');
  assert.deepEqual(board.log.map((e) => `${e.kind}:${e.name}`), ['loop:a', 'loop:b', 'revive:a', 'fx:nacht']);
  assert.equal(fake.ctxs.length, 1);
  board.stopAtmo();
});

test('Gespeicherte Lautstärke: der alte Standard 0,8 wird einmalig angehoben', () => {
  assert.equal(VOLUME_CURVE, 2);
  assert.equal(storedVolume({ volume: 0.8 }), 0.9, 'alter Stand ohne Marke');
  assert.equal(storedVolume({ volume: 0.8, curve: 2 }), 0.8, 'danach bewusst gewählt');
  assert.equal(storedVolume({ volume: 0.5 }), 0.5, 'eigene Wahl bleibt');
  assert.equal(storedVolume({ volume: 0 }), 0);
  assert.equal(storedVolume({}), 0.9);
  assert.equal(storedVolume({ volume: 7, curve: 2 }), 0.9);
});

test('Ein Ereignis, das beim Wechsel in den Hintergrund noch lädt, spielt dort nicht mehr', async () => {
  const fake = installFakeAudio({ 'ev-eule-1': { duration: 3 } });
  const b = new SoundBoard();
  await b.unlock();
  const release = fake.hold('ev-eule-1');
  b.events = ['ev-eule-1'];
  const pending = b.playEvent();
  await settle();
  b.background(true);
  release();
  await pending;
  assert.equal(fake.ctxs[0].started.filter((s) => s.name === 'ev-eule-1').length, 0);
  b.background(false);
});

test('Ereignis bleibt weg, wenn während des Ladens eine Probe beginnt', async () => {
  const fake = installFakeAudio({ 'ev-eule-1': { duration: 1 } });
  const b = new SoundBoard();
  await b.unlock();
  b.events = ['ev-eule-1'];
  const release = fake.hold('ev-eule-1');
  const playing = b.playEvent();
  b.previewNode = { name: 'probe' };
  release();
  await playing;
  assert.equal(fake.ctxs[0].started.filter((s) => s.name === 'ev-eule-1').length, 0);
});
