// Einstellungen und Spielstände beim Laden: was gespeichert ist, bleibt; Beschädigtes wird repariert oder mit Hinweis verworfen.
// Aufruf: node tests/e2e/storage-matrix.cjs <url>
const { ok, open, label, state, setupState, advance, run } = require('./lib.cjs');

const reloadTwice = async (p) => { await p.reload(); await p.reload(); };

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
});
