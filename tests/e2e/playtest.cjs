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
  async floete_gewinnt(browser) {
    const { page: p, errors } = await open(browser, { setup: SETUP });
    await p.click('#btn-quick');
    for (const pair of [['Anna', 'Ben'], ['Cem', 'Dora']]) {
      await advanceTo(p, 'Flötenspieler');
      for (const n of pair) await chip(p, n).click();
      ok(!(await state(p)).ended, `Sieg zu früh nach ${pair}`);
      await advance(p);
    }
    await advanceTo(p, 'Diskussion & Abstimmung');
    await chip(p, 'Emil').click(); // Fritz ist als Einziger übrig, Emils Karte klärt den Rest
    ok(!(await state(p)).ended, 'Sieg vor der Kartenfrage');
    await p.locator('.card-q .chip:has-text("Dorfbewohner")').click();
    ok((await state(p)).ended === 'floete', 'kein automatischer Sieg');
    ok(/Flötenspieler gewinnt/.test(await label(p)), 'Endbildschirm fehlt');
    await p.click('#btn-unend');
    ok(!(await state(p)).ended, 'Zurück ins Spiel beendet gleich wieder');
    await p.locator('.track-hint button:has-text("Flötenspieler gewinnt")').click();
    ok((await state(p)).ended === 'floete', 'Knopf im Schritt beendet nicht');
    return { errors, info: 'Sieg von selbst nach dem Tod, Fehltipp rücknehmbar' };
  },
  async dorf_gewinnt(browser) {
    const { page: p, errors } = await open(browser, { setup: SETUP });
    await p.click('#btn-quick');
    await p.click('#btn-menu');
    await p.click('#players-summary button');
    const roles = ['werwolf', 'dorf', 'dorf', 'dorf', 'dorf', 'dorf'];
    for (let i = 0; i < roles.length; i++) await p.locator('#players-list select').nth(i).selectOption(roles[i]);
    ok(!(await state(p)).ended, 'Sieg beim Zuordnen');
    await p.locator('#players-dialog [data-close]').first().click();
    if (await p.locator('#menu[open]').count()) await p.click('#btn-close-x');
    await advanceTo(p, 'Diskussion & Abstimmung');
    await chip(p, 'Anna').click();
    ok((await state(p)).ended === 'dorf', 'kein automatischer Sieg des Dorfes');
    return { errors, info: 'letzter Werwolf verurteilt, Endbildschirm kommt von selbst' };
  },
  async jaeger_nimmt_mit(browser) {
    const { page: p, errors } = await open(browser, { setup: SETUP });
    const shot = (name) => p.locator(`#track-panel .chip.shot:has-text("${name}")`);
    await p.click('#btn-quick');
    await advanceTo(p, 'Diskussion & Abstimmung');
    await chip(p, 'Anna').click();
    ok((await p.locator('.chip.shot').count()) === 0, 'Schuss vor der Kartenfrage');
    await p.locator('.card-q .chip:has-text("Jäger")').click();
    await shot('Ben').click();
    ok(await shot('Cem').isDisabled(), 'zweite Person wählbar');
    await shot('Ben').click();
    ok(!(await state(p)).players[1].dead, 'Zurücknehmen belebt nicht');
    await shot('Cem').click();
    ok((await state(p)).players.filter((x) => x.dead).map((x) => x.name).join() === 'Anna,Cem', 'nicht genau Anna und Cem tot');
    // Knopf „Jäger schießt“ bei unbekannter Karte
    const o = await open(browser, { setup: SETUP });
    await o.page.click('#btn-quick');
    await advanceTo(o.page, 'Was ist heute passiert?');
    await o.page.locator('#cases button:has-text("Jäger schießt")').click();
    await o.page.locator('#track-panel .chip.shot:has-text("Dora")').click();
    ok((await state(o.page)).players[3].dead, 'Dora lebt noch');
    // ohne Dashboard: Rollen
    const r = await open(browser, { setup: { mode: 'neumond', dashboard: false } });
    await r.page.click('#btn-quick');
    await advanceTo(r.page, 'Was ist heute passiert?');
    ok(await r.page.locator('#dead-chips').isHidden(), 'Rollenfrage schon vor dem Schuss');
    await r.page.locator('#cases button:has-text("Jäger schießt")').click();
    await r.page.locator('#dead-chips .chip:has-text("Hexe")').click();
    ok((await state(r.page)).dead.join() === 'hexe', 'Hexe lebt noch');
    ok(await r.page.locator('#dead-chips .chip:has-text("Seherin")').isDisabled(), 'zweite Rolle wählbar');
    await r.page.locator('#dead-chips .chip:has-text("Hexe")').click();
    ok((await state(r.page)).dead.length === 0, 'Rolle nicht zurücknehmbar');
    return { errors: [...errors, ...o.errors, ...r.errors], info: 'nach der Karte, per Knopf und ohne Dashboard, je eine Person' };
  },
  async schnell_beenden(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard', dashboard: false } });
    await p.click('#btn-quick');
    ok(await p.locator('#btn-finish').isHidden(), 'Knopf schon in der Nacht');
    for (const s of ['Opfer verkünden', 'Diskussion & Abstimmung']) {
      await advanceTo(p, s);
      ok(await p.locator('#btn-finish').isVisible(), `Knopf fehlt bei ${s}`);
    }
    // Handy quer: in der Steuerungsspalte, ohne Text oder Weiter zu verdecken
    await p.setViewportSize({ width: 844, height: 390 });
    const [b, stage, next] = await Promise.all(['#btn-finish', '#play .stage', '#btn-next'].map((s) => p.locator(s).boundingBox()));
    ok(b.x >= stage.x + stage.width - 1 && b.y >= next.y + next.height && b.y + b.height <= 390, `Knopf quer im Weg: ${JSON.stringify(b)}`);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.click('#btn-finish');
    await p.locator('#winners button:has-text("Werwölfe")').click();
    ok((await state(p)).ended === 'werwoelfe', 'Sieger nicht übernommen');
    ok(await p.locator('#btn-finish').isHidden(), 'Knopf steht noch am Spielende');
    return { errors, info: 'zwei Tipps bis zum Sieger, ohne Menü' };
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
