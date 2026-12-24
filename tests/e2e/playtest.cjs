// Befunde aus dem Spieltest zu Version 1.1.0: Dashboard-Schalter in der Einrichtung, eine Verurteilung, zwei Verzauberte
// je Nacht, Rettung durch Heiler und Hexe ohne Namen, ruhiger Mond, bewegter Hintergrund trotz „Bewegung reduzieren“.
// Aufruf: node tests/e2e/playtest.cjs <url> [Namensanfang]
const { ok, open, label, state, advance, advanceTo, run } = require('./lib.cjs');

const NAMES = ['Anna', 'Ben', 'Cem', 'Dora', 'Emil', 'Fritz'];
const SETUP = { mode: 'neumond', dashboard: true, names: NAMES };
const chip = (p, name) => p.locator(`#track-panel .chip:has-text("${name}")`);
const hint = (p) => p.locator('.rescue').allInnerTexts().then((t) => t.join(' '));

run({
  async schalter_bleibt_nacht(browser) {
    const { page: p, errors } = await open(browser, { setup: SETUP });
    await p.click('#btn-quick');
    await advanceTo(p, 'Diskussion & Abstimmung');
    await p.reload();
    await p.click('#btn-setup');
    await p.click('[data-goto="3"]');
    for (let i = 0; i < 2; i++) {
      await p.locator('label:has(#dash-toggle-setup)').click();
      ok(!(await p.evaluate(() => document.body.classList.contains('day'))), 'Einrichtung wechselt auf den Tag');
    }
    return { errors, info: 'gespeicherter Tag färbt die Einrichtung nicht' };
  },
  async eine_verurteilung(browser) {
    const { page: p, errors } = await open(browser, { setup: SETUP });
    await p.click('#btn-quick');
    await advanceTo(p, 'Diskussion & Abstimmung');
    await chip(p, 'Anna').first().click();
    ok(await chip(p, 'Ben').isDisabled(), 'zweite Person wählbar');
    await chip(p, 'Anna').first().click();
    ok(await chip(p, 'Ben').isEnabled(), 'nach dem Zurücknehmen noch gesperrt');
    await chip(p, 'Ben').click();
    ok((await state(p)).players.filter((x) => x.dead).map((x) => x.name).join() === 'Ben', 'nicht genau Ben tot');
    ok((await p.locator('text=Als Nächstes').count()) === 0, '„Als Nächstes“ noch da');
    return { errors, info: 'genau eine Person, Wechsel nur über Zurücknehmen' };
  },
  async zwei_verzaubert(browser) {
    const { page: p, errors } = await open(browser, { setup: SETUP });
    await p.click('#btn-quick');
    await advanceTo(p, 'Flötenspieler');
    await chip(p, 'Anna').click();
    await chip(p, 'Ben').click();
    ok(await chip(p, 'Cem').isDisabled(), 'dritte Person wählbar');
    await advance(p);
    await advanceTo(p, 'Flötenspieler');
    ok(await chip(p, 'Anna').isDisabled() && /schon verzaubert/.test(await chip(p, 'Anna').innerText()), 'Anna aus Nacht 1 nicht gesperrt');
    await chip(p, 'Cem').click();
    ok((await state(p)).track.charmed.length === 3, 'Cem nicht dazu');
    return { errors, info: 'zwei je Nacht, frühere gesperrt' };
  },
  async rettung_ohne_namen(browser) {
    const { page: p, errors } = await open(browser, { setup: SETUP });
    await p.click('#btn-quick');
    await advanceTo(p, 'Heiler');
    await chip(p, 'Dora').click();
    await advanceTo(p, 'Hexe');
    await chip(p, 'Heiltrank').click();
    await chip(p, 'Emil').click();
    await advanceTo(p, 'Opfer verkünden');
    ok(/geheilt/.test(await hint(p)) && !/geschützt/.test(await hint(p)), `vor dem Antippen: ${await hint(p)}`);
    await chip(p, 'Dora').click();
    ok(/geschützt/.test(await hint(p)), `Heiler: ${await hint(p)}`);
    await chip(p, 'Emil').click();
    const text = await hint(p);
    ok(!NAMES.some((n) => text.includes(n)), `Name im Hinweis: ${text}`);
    ok((await state(p)).players.every((x) => !x.dead), 'Gerettete gelten als tot');
    await p.click('.rescue button');
    ok((await state(p)).players.find((x) => x.name === 'Emil').dead, '„Doch gestorben“ wirkt nicht');
    return { errors, info: 'Gerettete leben, Hinweis ohne Namen, Ausnahme für Gift' };
  },
  async mond_bleibt(browser) {
    const { page: p, errors } = await open(browser, { setup: { ...SETUP, fx: 'voll' }, ctx: { viewport: { width: 1366, height: 768 } } });
    await p.click('#btn-quick');
    await p.waitForFunction(() => window.__fx?.canvas?.dataset.moon);
    await p.waitForTimeout(2500);
    const seen = new Set();
    while ((await label(p)) !== 'Morgen') {
      seen.add(await p.evaluate(() => window.__fx.canvas.dataset.moon));
      await advance(p);
      await p.waitForTimeout(900);
    }
    ok(seen.size === 1 && [...seen][0].endsWith('disc'), `Mond wandert: ${[...seen].join(' | ')}`);
    return { errors, info: `Mond die ganze Nacht bei ${[...seen][0]}` };
  },
  // „Voll“ ist unter „Bewegung reduzieren“ eine ausdrückliche Wahl: Der Hintergrund lebt; „Sparsam“ steht still
  async voll_trotz_reduziert(browser) {
    const infos = [];
    for (const fx of ['voll', 'sparsam']) {
      const { page: p, errors } = await open(browser, { setup: { fx, mode: 'standard' }, ctx: { reducedMotion: 'reduce', viewport: { width: 800, height: 500 } } });
      const moves = async () => { const a = await p.screenshot(); await p.waitForTimeout(1200); return !a.equals(await p.screenshot()); };
      await p.waitForTimeout(2500);
      const title = await moves();
      await p.click('#btn-quick');
      await p.waitForTimeout(6500);
      const game = await moves();
      ok(title === (fx === 'voll') && game === (fx === 'voll'), `${fx}: Titel bewegt ${title}, Spiel bewegt ${game}`);
      ok(!errors.length, errors.join());
      infos.push(`${fx}: ${game ? 'bewegt' : 'still'}`);
    }
    return { errors: [], info: infos.join(', ') };
  },
});
