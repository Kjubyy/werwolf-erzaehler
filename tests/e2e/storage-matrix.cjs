// Einstellungen und Spielstände beim Laden: was gespeichert ist, bleibt; Beschädigtes wird repariert oder mit Hinweis verworfen.
// Aufruf: node tests/e2e/storage-matrix.cjs <url>
const { url, ok, open, label, state, setupState, advance, endWith, run } = require('./lib.cjs');

const reloadTwice = async (p) => { await p.reload(); await p.reload(); };
// Tab in den Hintergrund: headless meldet das beim Tabwechsel nicht selbst
const hide = (p) => p.evaluate(() => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
  document.dispatchEvent(new Event('visibilitychange'));
});
// Zwei Tabs mit demselben Spiel: a hat es begonnen, b setzt es fort
async function twoTabs(browser) {
  const { page: a, context, errors } = await open(browser, { setup: { mode: 'standard' } });
  await a.click('#btn-quick');
  await advance(a);
  const b = await context.newPage();
  b.on('pageerror', (e) => errors.push(e.message));
  await b.goto(url);
  await b.click('#btn-resume');
  return { a, b, errors };
}

run({
  async A_effekte_bleiben(browser) {
    const { page: p, errors } = await open(browser, { setup: { fx: 'sparsam' } });
    await reloadTwice(p);
    ok((await setupState(p)).fx === 'sparsam', `gespeichert: ${(await setupState(p)).fx}`);
    ok((await p.getAttribute('button[data-fx="sparsam"]', 'aria-pressed')) === 'true', 'Anzeige stimmt nicht');
    return { errors, info: '„sparsam“ übersteht zwei Neuladen' };
  },

  async B_bewegung_reduzieren(browser) {
    const { page: p, errors } = await open(browser, { setup: { fx: undefined }, ctx: { reducedMotion: 'reduce' } });
    await reloadTwice(p);
    ok((await setupState(p)).fx === 'sparsam', `gespeichert: ${(await setupState(p)).fx}`);
    return { errors, info: 'ohne Wahl bei reduzierter Bewegung: sparsam, auch beim 2. Besuch' };
  },

  async C_namen_sofort_gespeichert(browser) {
    const { page: p, errors } = await open(browser, { setup: { dashboard: true, started: false } });
    await p.click('#btn-setup');
    await p.click('.wiz-dots button[data-goto="3"]');
    await p.type('#player-names', 'Anna\nBen\nCem');
    await p.waitForTimeout(500); // entprellt speichern, ohne das Feld zu verlassen
    await p.reload();
    ok((await setupState(p)).names.join() === 'Anna,Ben,Cem', `Namen nach Neuladen: ${(await setupState(p)).names}`);
    ok((await p.inputValue('#player-names')) === 'Anna\nBen\nCem', 'Feld nach Neuladen leer');
    return { errors, info: 'Namen ohne Verlassen des Felds gespeichert' };
  },

  async D_werwoelfe_immer_dabei(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: [] } } });
    await p.click('#btn-setup');
    await p.click('.wiz-dots button[data-goto="2"]');
    ok((await p.textContent('#role-count')).trim() === '1 Rolle gewählt', `Rollenzahl: ${await p.textContent('#role-count')}`);
    await p.click('.wiz-dots button[data-goto="4"]');
    await p.click('#btn-start');
    ok((await state(p)).roles.includes('werwolf'), `Rollen: ${(await state(p)).roles}`);
    return { errors, info: 'leere Rollenwahl: Werwölfe trotzdem im Spiel' };
  },

  async E_einrichtungsschritt_kaputt(browser) {
    const { page: p, errors } = await open(browser);
    await p.evaluate(() => sessionStorage.setItem('werwolf-wizard', '2.5'));
    await p.reload();
    ok(await p.isVisible('#title'), 'Titelbild fehlt bei Schritt „2.5“');
    return { errors, info: '„2.5“ führt zum Titelbild' };
  },

  async F_chronik_nach_neuladen(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard' } });
    await p.click('#btn-quick');
    await advance(p);
    await p.reload(); // Chromium meldet dabei visibilitychange → hidden
    await p.click('#btn-resume');
    await advance(p);
    const c = (await state(p)).chronicle;
    ok(c.hidden === null, `hidden nach dem Fortsetzen: ${c.hidden}`);
    return { errors, info: 'Neuladen gilt als Rückkehr, Spielzeit zählt weiter' };
  },

  async G_zwei_tabs(browser) {
    const { a, b, errors } = await twoTabs(browser);
    for (let i = 0; i < 4; i++) await advance(b);
    const newest = (await state(b)).index;
    const want = await label(b);
    await a.waitForFunction((l) => document.getElementById('step-label').textContent.trim() === l, want, { timeout: 3000 }).catch(() => {});
    ok((await label(a)) === (await label(b)), `Tab A zeigt ${await label(a)}, Tab B ${await label(b)}`);
    await a.reload(); // verbirgt Tab A: darf den neueren Stand nicht überschreiben
    ok((await state(a)).index === newest, `nach Neuladen von Tab A: Index ${(await state(a)).index} statt ${newest}`);
    return { errors, info: 'Tab A übernimmt den Stand von Tab B und überschreibt ihn nicht' };
  },

  async H_beschaedigt_mit_hinweis(browser) {
    const { page: p, errors } = await open(browser, { game: '{"mode":"standard","kaputt":true}' });
    ok(await p.isVisible('#storage-note'), 'kein Hinweis auf den verworfenen Spielstand');
    ok((await p.textContent('#storage-note')).includes('beschädigt'), 'Hinweistext fehlt');
    ok(!(await p.isVisible('#resume-box')), 'Fortsetzen trotz beschädigtem Stand');
    ok((await p.evaluate(() => localStorage.getItem('werwolf-game-verworfen'))) === '{"mode":"standard","kaputt":true}', 'Rohtext nicht gesichert');
    await p.reload();
    ok(!(await p.isVisible('#storage-note')), 'Hinweis erscheint bei jedem Laden');
    return { errors, info: 'einmaliger Hinweis, Stand entfernt' };
  },

  async I_verborgener_tab_ist_keine_pause(browser) {
    const { a, b, errors } = await twoTabs(browser);
    await advance(b);
    const want = await label(b);
    await a.waitForFunction((l) => document.getElementById('step-label').textContent.trim() === l, want, { timeout: 3000 }); // Tab A hat übernommen
    await hide(a);
    await b.waitForTimeout(500);
    const c = (await state(b)).chronicle;
    ok(c.hidden === null, `sichtbarer Tab B gilt als im Hintergrund: hidden ${c.hidden}`);
    return { errors, info: 'solange ein Tab sichtbar ist, läuft die Spielzeit' };
  },

  async J_fremder_stand_bleibt(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard' } });
    await p.click('#btn-quick');
    // im selben Tab geschrieben: kein storage-Ereignis, wie ein noch nicht gemeldeter fremder Stand
    const foreign = await p.evaluate(() => {
      const text = JSON.stringify({ ...JSON.parse(localStorage.getItem('werwolf-game')), index: 3, stepId: undefined });
      localStorage.setItem('werwolf-game', text);
      return text;
    });
    await hide(p);
    ok((await p.evaluate(() => localStorage.getItem('werwolf-game'))) === foreign, 'fremder Stand überschrieben');
    return { errors, info: 'beim Verbergen wird nur der eigene Stand zurückgeschrieben' };
  },

  async K_anderer_tab_beendet(browser) {
    const { a, b, errors } = await twoTabs(browser);
    await endWith(b, 'Dorf gewinnt');
    await a.waitForFunction(() => document.getElementById('phase').textContent === 'Spielende', null, { timeout: 3000 });
    await b.click('#btn-unend');
    await b.click('#btn-menu');
    await b.click('#btn-end-open');
    await b.click('#btn-new');
    await b.click('#confirm-yes');
    await a.waitForSelector('#title', { state: 'visible', timeout: 3000 });
    ok(!(await a.isVisible('#resume-box')), 'verworfenes Spiel lässt sich noch fortsetzen');
    ok((await state(a)) === null, 'verworfenes Spiel wieder angelegt');
    return { errors, info: 'Spielende und Abbruch kommen im anderen Tab an' };
  },

  async L_neuere_version_bleibt(browser) {
    const newer = '{"v":2,"mode":"standard","neu":true}';
    const raw = (p) => p.evaluate(() => localStorage.getItem('werwolf-game'));
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard' }, game: newer });
    const note = async () => ((await p.isVisible('#storage-note')) ? p.textContent('#storage-note') : '');
    ok((await note()).includes('neu laden'), `Hinweis: „${await note()}“`);
    ok(!(await note()).includes('beschädigt'), 'als beschädigt gemeldet');
    await p.click('#btn-quick');
    ok(await p.isVisible('#title'), 'neues Spiel über dem neueren Stand gestartet');
    await p.click('#btn-setup');
    await p.click('.wiz-dots button[data-goto="4"]');
    await p.click('#btn-start');
    ok(await p.isVisible('#storage-note'), 'nach „Spiel starten“ kein Hinweis');
    await p.reload();
    ok((await raw(p)) === newer, `Stand verändert: ${await raw(p)}`);
    return { errors, info: 'Hinweis „neu laden“, Stand unangetastet' };
  },

  async M_neuere_version_aus_anderem_tab(browser) {
    const newer = '{"v":2,"mode":"standard","neu":true}';
    const { a, b, errors } = await twoTabs(browser);
    await b.evaluate((t) => localStorage.setItem('werwolf-game', t), newer);
    await a.waitForSelector('#storage-note', { state: 'visible', timeout: 3000 });
    await hide(a);
    await a.reload();
    ok((await a.evaluate(() => localStorage.getItem('werwolf-game'))) === newer, 'neuerer Stand zerstört');
    return { errors, info: 'älterer Tab lässt den neueren Stand stehen' };
  },

  async N_verpasstes_ereignis(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard' } });
    await p.click('#btn-quick');
    // ohne storage-Ereignis weitergespielt (eingefrorener Tab, Zurück-Cache)
    const jump = (index) => p.evaluate((i) => localStorage.setItem('werwolf-game', JSON.stringify({ ...JSON.parse(localStorage.getItem('werwolf-game')), index: i, stepId: undefined })), index);
    for (const [index, event] of [[3, 'visibilitychange'], [1, 'pageshow']]) {
      const before = await label(p);
      await jump(index);
      await p.evaluate((e) => (e === 'pageshow' ? window.dispatchEvent(new PageTransitionEvent(e, { persisted: true })) : document.dispatchEvent(new Event(e))), event);
      ok((await label(p)) !== before, `${event}: veralteter Stand ${before}`);
      await advance(p);
      ok((await state(p)).index === index + 1, `${event}: Weiter führt zu Index ${(await state(p)).index}`);
    }
    return { errors, info: 'sichtbar oder aus dem Zurück-Cache: fremder Stand wird übernommen' };
  },
});
