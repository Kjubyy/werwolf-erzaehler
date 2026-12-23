// Phase 7: Audio im Browser messen (Einblenden, Stimmen-Grenze, Nochmal, Hintergrund, Probehören).
// Aufruf: node tests/e2e/audio.cjs <url>   (Server im Repo-Wurzelordner, z. B. python3 -m http.server 8080)
const { chromium } = require('playwright');

const base = process.argv[2] || 'http://localhost:8080/';
const ok = (c, m) => { if (!c) throw new Error(m); };
const contexts = [];

async function open(browser, setup = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  contexts.push(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const url = new URL(base);
  url.searchParams.set('audiolog', '1');
  await page.goto(url.href);
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('werwolf-setup', JSON.stringify({ volume: 0.8, fx: 'aus', started: true, mode: 'standard', ...s }));
  }, setup);
  await page.reload();
  await page.click('#btn-quick');
  await page.waitForFunction(() => window.__audio?.atmoSlot?.node, null, { timeout: 15000 });
  return { page, errors };
}

const label = (p) => p.textContent('#step-label').then((t) => t.trim());
const log = (p) => p.evaluate(() => window.__audio.log.slice());

async function goTo(p, name) {
  await p.locator('body').focus();
  for (let i = 0; i < 30 && (await label(p)) !== name; i++) {
    if (await p.isDisabled('#btn-next')) { // Ereigniskarte erst bestätigen (wie in journeys.cjs)
      await p.click('#event-kind button[data-kind="sofort"]');
      await p.click('#btn-event-done');
    }
    await p.keyboard.press('ArrowRight');
    await p.waitForTimeout(150);
  }
  ok((await label(p)) === name, `Schritt ${name} nicht erreicht`);
}

const checks = {
  async szenen(b) {
    const { page: p, errors } = await open(b);
    await p.waitForFunction(() => window.__audio.music.voices.has('mus-nacht-0'), null, { timeout: 8000 });
    await goTo(p, 'Morgen');
    await p.waitForFunction(() => window.__audio.music.set?.name === 'tag-hell', null, { timeout: 8000 });
    await goTo(p, 'Diskussion & Abstimmung');
    await p.waitForFunction(() => window.__audio.music.set?.name === 'spannung', null, { timeout: 8000 });
    const fx = (await log(p)).filter((e) => e.kind === 'fx').map((e) => e.name);
    ok(fx.some((n) => n.startsWith('abstimmung')), `kein Abstimmungs-Stinger: ${fx.join(', ')}`);
    // Nochmal: dieselbe Fassung, auch wenn inzwischen ein Tod die Stufe erhöht hat
    const last = async () => (await log(p)).filter((e) => e.kind === 'fx').map((e) => e.name).at(-1);
    const played = await last();
    await p.evaluate(() => { window.__audio.log.length = 0; });
    await p.click('#btn-replay');
    await p.waitForFunction(() => window.__audio.log.some((e) => e.kind === 'fx'), null, { timeout: 8000 });
    ok((await last()) === played, `Nochmal spielt ${await last()} statt ${played}`);
    // Regler „Musik“ und Ohne Ton: Musik stoppt und kommt mit „Ton an“ zurück
    ok((await p.textContent('label[for="menu-level-bed"]')).trim() === 'Musik', 'Regler heißt nicht Musik');
    await p.locator('body').focus();
    await p.keyboard.press('t');
    await p.waitForFunction(() => window.__audio.music.voices.size === 0, null, { timeout: 4000 });
    ok(await p.isDisabled('[data-preview="bed"]'), 'Musik-Probe ist ohne Ton nicht gesperrt');
    await p.keyboard.press('t');
    await p.waitForFunction(() => window.__audio.music.voices.has('mus-spannung-0'), null, { timeout: 8000 });
    return { errors, info: `Stinger: ${fx.join(', ')}` };
  },
  async einblenden(b) {
    const { page: p, errors } = await open(b);
    const g = await p.evaluate(() => window.__audio.atmoSlot.node.gain.gain.value);
    ok(g <= 0.2, `Atmo startet mit Gain ${g} statt nahe 0`);
    await p.waitForTimeout(4200); // die Überblendung in die Nacht dauert 3,5 s
    const later = await p.evaluate(() => window.__audio.atmoSlot.node.gain.gain.value);
    ok(later > 0.2, `Atmo blendet nicht ein: Gain ${later} nach 4 s`);
    return { errors, info: `Startpegel ${g.toFixed(3)}, nach 4 s ${later.toFixed(3)}` };
  },
  async stimmen(b) {
    const { page: p, errors } = await open(b);
    await goTo(p, 'Morgen');
    const count = async (kind) => (await log(p)).filter((e) => e.kind === kind).length;
    const before = await count('loop');
    const revivedBefore = await count('revive');
    for (let i = 0; i < 8; i++) {
      await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(120);
      await p.keyboard.press('ArrowRight'); await p.waitForTimeout(120);
    }
    await p.waitForTimeout(1500);
    const added = (await count('loop')) - before;
    ok(added <= 3, `${added} neue Schleifen-Quellen beim Hin und Her`);
    const revived = (await count('revive')) - revivedBefore;
    ok(revived >= 8, `nur ${revived} Wiederbelebungen: wurde überhaupt überblendet?`);
    return { errors, info: `${added} neue Quellen bei 16 Wechseln` };
  },
  async nochmal(b) {
    const { page: p, errors } = await open(b);
    await goTo(p, 'Werwölfe');
    await p.waitForTimeout(800);
    for (let i = 0; i < 4; i++) { await p.keyboard.press('r'); await p.waitForTimeout(600); }
    const fx = (await log(p)).filter((e) => e.kind === 'fx').slice(-5).map((e) => e.name);
    ok(fx.length === 5 && new Set(fx).size === 1, `Nochmal spielte ${fx.join(', ')}`);
    return { errors, info: fx[0] };
  },
  async hintergrund(b) {
    const { page: p, errors } = await open(b);
    await p.evaluate(() => { window.__audio.grace = 1; });
    const hide = (h) => p.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
      Object.defineProperty(document, 'visibilityState', { value: hidden ? 'hidden' : 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, h);
    const events = async () => (await log(p)).filter((e) => e.kind === 'ev').length;
    // Positivkontrolle: im Vordergrund kommen mit kurzem Abstand wirklich Ereignisse, sonst wäre die Prüfung unten leer
    await p.waitForFunction(() => window.__audio.fx === null, null, { timeout: 15000 });
    await p.evaluate(() => {
      const a = window.__audio;
      a.eventGap = [0.2, 0.3];
      a.fxEnd = -Infinity; // sonst 4 s Ruhe nach dem Rollen-Sound
      clearTimeout(a.eventTimer);
      a.scheduleEvent();
    });
    await p.waitForFunction(() => window.__audio.log.some((e) => e.kind === 'ev'), null, { timeout: 5000 });
    await hide(true);
    const n0 = await events();
    ok(await p.evaluate(() => window.__audio.eventTimer === null), 'Ereignis-Zeitgeber läuft im Hintergrund weiter');
    await p.evaluate(() => window.__audio.playEvent()); // auch ein direkter Aufruf bleibt stumm (Kontext läuft noch)
    await p.waitForTimeout(2600);
    ok((await p.evaluate(() => window.__audio.ctx.state)) === 'suspended', 'Ton läuft im Hintergrund weiter');
    ok((await events()) === n0, 'Ereignis im Hintergrund gespielt');
    await hide(false);
    await p.waitForFunction(() => window.__audio.ctx.state === 'running', null, { timeout: 3000 });
    return { errors, info: 'pausiert nach der Gnadenfrist, läuft danach wieder' };
  },
  async probehoeren(b) {
    const { page: p, errors } = await open(b);
    // solange der Rollen-Sound läuft, startet keine Probe: erst sein Ende abwarten
    await p.waitForFunction(() => window.__audio.fx === null, null, { timeout: 15000 });
    await p.click('#btn-menu');
    await p.click('#menu summary:has-text("Klang-Mischung")'); // die Proben liegen im zugeklappten Abschnitt
    await p.click('#menu [data-preview="atmo"]');
    await p.waitForFunction(() => window.__audio.previewNode !== null, null, { timeout: 5000 }); // sonst wäre die Prüfung unten leer
    await p.waitForTimeout(4800);
    ok(await p.evaluate(() => window.__audio.previewNode === null), 'Probe bleibt als laufend markiert');
    return { errors, info: 'Probe gibt Ereignisse wieder frei' };
  },
};

(async () => {
  const browser = await chromium.launch();
  let failed = 0;
  for (const [name, fn] of Object.entries(checks)) {
    try {
      const r = await fn(browser);
      ok(!r.errors.length, r.errors.join(' | '));
      console.log(`ok   ${name}: ${r.info}`);
    } catch (e) {
      failed++;
      console.log(`FEHL ${name}: ${e.message}`);
    }
  }
  for (const c of contexts) await c.close();
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
