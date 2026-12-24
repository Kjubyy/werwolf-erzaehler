import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TitleScene, sceneSettings, clampPointer, parallaxOffset, tiltToPointer, pushState, moonPlacement, fireflyDensity, PUSH_SECS, titleGap, IDLE_MS, IDLE_FPS, planFor, shootingStar, STAR_EVERY,
} from '../js/title-scene.js';

test('Titelszene: Qualität bestimmt Glühwürmchen, Auflösung und Bildrate', () => {
  assert.equal(sceneSettings('aus'), null);
  assert.equal(sceneSettings('quatsch'), null);
  const voll = sceneSettings('voll');
  const sparsam = sceneSettings('sparsam');
  assert.equal(voll.fireflies, 60);
  assert.ok(sparsam.fireflies <= 20);
  assert.ok(voll.dpr <= 1.5 && sparsam.dpr <= 1);
  assert.equal(sparsam.fps, 30);
  assert.equal(voll.parallax, true);
  assert.equal(voll.push, true);
});

test('Titelszene: „Bewegung reduzieren“ schaltet Parallaxe und Kamerafahrt ab; Standbild, außer „Voll“ ist gewählt', () => {
  const r = sceneSettings('voll', true);
  assert.equal(r.parallax, false);
  assert.equal(r.push, false);
  assert.equal(r.timeScale, 1); // ausdrücklich „Voll“: Glühwürmchen und Nebel ziehen
  assert.equal(sceneSettings('sparsam', true).timeScale, 0);
  assert.equal(sceneSettings('sparsam').timeScale, 1);
});

test('Titelszene: Zeiger wird auf -1..1 begrenzt, Unsinn zählt als Mitte', () => {
  assert.deepEqual(clampPointer(2, -3), [1, -1]);
  assert.deepEqual(clampPointer(NaN, undefined), [0, 0]);
  assert.deepEqual(clampPointer(0.25, -0.5), [0.25, -0.5]);
});

test('Titelszene: Parallaxe wächst mit der Nähe der Ebene und bleibt klein', () => {
  const offs = [0, 1, 2, 3].map((l) => parallaxOffset(1, 1, l));
  for (let i = 1; i < offs.length; i++) assert.ok(offs[i][0] > offs[i - 1][0]);
  for (const [x, y] of offs) assert.ok(Math.abs(x) <= 0.05 && Math.abs(y) <= 0.05);
  assert.deepEqual(parallaxOffset(5, 5, 3), parallaxOffset(1, 1, 3)); // begrenzt
  assert.deepEqual(parallaxOffset(1, 1, 99), parallaxOffset(1, 1, 3));
});

test('Titelszene: Neigung relativ zur Anfangshaltung, begrenzt', () => {
  assert.deepEqual(tiltToPointer(45, 0, 45), [0, 0]);
  assert.deepEqual(tiltToPointer(45, 90, 45), [1, 0]);
  const [, y] = tiltToPointer(20, 0, 45);
  assert.equal(y, 1);
});

test('Titelszene: Kamerafahrt zoomt nahe Ebenen stärker und blendet am Ende ab', () => {
  const a = pushState(0), m = pushState(0.5), e = pushState(1);
  assert.deepEqual(a.zoom, [1, 1, 1, 1]);
  assert.equal(a.fade, 0);
  assert.equal(a.calm, 1);
  for (let i = 1; i < 4; i++) assert.ok(e.zoom[i] > e.zoom[i - 1]);
  assert.ok(m.zoom[3] > 1 && m.zoom[3] < e.zoom[3]);
  assert.equal(e.fade, 1);
  assert.ok(m.fog > 0);
  assert.deepEqual(pushState(7), e); // begrenzt
  assert.equal(PUSH_SECS, 1.2);
});

test('Titelszene: Mond oben rechts, auf dem Handy kleiner und höher', () => {
  for (const [w, h] of [[1920, 1080], [1366, 768], [844, 390], [800, 800], [390, 844]]) {
    const m = moonPlacement(w, h);
    const half = w / h / 2;
    assert.ok(m.x > 0 && m.x + m.r < half, `${w}x${h}: im Bild, rechts`);
    assert.ok(m.y > 0.7 && m.y + m.r < 1, `${w}x${h}: oben`);
  }
  assert.ok(moonPlacement(390, 844).r < moonPlacement(1920, 1080).r);
});

test('Titelszene: Glühwürmchen auf schmalen Bildschirmen dünner verteilt', () => {
  assert.equal(fireflyDensity(1920, 1080), 1);
  assert.ok(fireflyDensity(390, 844) < 0.5);
  assert.ok(fireflyDensity(390, 844) >= 0.3);
});

test('Titelszene: ohne Start oder mit „aus“ kein Fehler, enterVillage sofort fertig', async () => {
  const off = new TitleScene({ quality: 'aus' });
  assert.equal(await off.start({}), false);
  assert.equal(off.running, false);
  const s = new TitleScene();
  let done = false;
  await s.enterVillage().then(() => (done = true));
  assert.equal(done, true);
  assert.equal(await s.start(null), false);
  // ohne Browser (kein window/document): start fängt alles ab
  assert.equal(await s.start({}), false);
  s.dispose();
  s.dispose(); // zweimal schadet nicht
  const r = new TitleScene({ reduced: true });
  await r.enterVillage();
  r.setPointer(3, -3);
  assert.deepEqual(r.target, [1, -1]);
});

test('Titelszene: Takt aus der Bildrate, Kamerafahrt flüssig', () => {
  const st = sceneSettings('sparsam');
  assert.equal(titleGap(st), 1000 / st.fps);
  assert.equal(titleGap(st, { push: true }), 0);
});

test('Titelszene: „voll“ 30 Bilder/s, DPR ≤ 1,25, Leerlauf 12 Bilder/s', () => {
  const st = sceneSettings('voll');
  assert.equal(st.fps, 30);
  assert.ok(st.dpr <= 1.25);
  assert.equal(titleGap(st, { idle: IDLE_MS }), 1000 / IDLE_FPS);
  assert.equal(titleGap(st, { idle: IDLE_MS, push: true }), 0);
});

test('Auflösungs-Maßstab: Leerlauf-Bilder zählen nicht, Bilder im Takt der Stufe schon', () => {
  assert.equal(planFor(1000 / IDLE_FPS, 30), 0);
  assert.equal(planFor(1000 / 30, 30), 1000 / 30);
  assert.equal(planFor(1000 / 20, 20), 1000 / 20);
  assert.equal(planFor(1000 / IDLE_FPS, 20), 0);
  assert.equal(planFor(0, 30), 0);
});

test('Titelszene: nur merkliche Zeigeränderung zählt als Aktivität, auch in kleinen Schritten', () => {
  const s = new TitleScene();
  s.setPointer(0.015, -0.01); // Zittern
  assert.equal(s.activeAt, 0);
  s.setPointer(0.03, 0); // merklich
  const t = s.activeAt;
  assert.ok(t > 0);
  s.activeAt = 0;
  for (let x = 0.03; x < 0.06; x += 0.005) s.setPointer(x, 0); // langsame Bewegung in kleinen Schritten
  assert.ok(s.activeAt > 0);
});

test('Titelszene: pausiert unter offenem Dialog', () => {
  assert.equal(titleGap(sceneSettings('voll'), { paused: true }), null);
});

test('Titelszene: reduzierte Bewegung ist ein Standbild', () => {
  const r = sceneSettings('sparsam', true);
  assert.equal(r.timeScale, 0);
  assert.equal(titleGap(r), null);
});

test('Sternschnuppen: kurz, regelmäßig, im Himmel und immer abwärts', () => {
  assert.equal(shootingStar(0), null);
  let seen = 0, last = null;
  for (let t = 0; t < STAR_EVERY * 40; t += 1 / 30) {
    const s = shootingStar(t);
    if (!s) { last = null; continue; }
    if (!last) seen++;
    else assert.ok(s.y < last.y && Math.abs(s.x * 0.9 + s.dx - last.x * 0.9 - last.dx) < 0.05, 'springt');
    assert.ok(s.k >= 0 && s.k <= 1 && s.y > 0.4 && s.y <= 0.96 && Math.abs(s.x) <= 1);
    last = s;
  }
  assert.equal(seen, 40, 'eine je Abschnitt');
});
