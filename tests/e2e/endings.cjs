// Spielende: Siegerliste passend zu den Rollen, ein Enter nimmt das Ende nicht zurück, ein später Tod verschiebt nichts.
// Aufruf: node tests/e2e/endings.cjs <url>
const { ok, open, label, phase, advanceTo, endWith, run } = require('./lib.cjs');

const winnerLabels = async (p) => {
  await p.click('#btn-menu');
  await p.click('#btn-end-open');
  const list = await p.$$eval('#winners button .txt', (xs) => xs.map((x) => x.textContent.replace(/\u00ad/g, '').trim()));
  await p.click('#end-dialog [data-close]:not(.icon)');
  return list;
};

run({
  async A_siegerliste_nach_rollen(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: ['werwolf', 'seherin'] } } });
    await p.click('#btn-quick');
    const std = await winnerLabels(p);
    ok(std.join() === 'Dorf gewinnt,Werwölfe gewinnen', `Basis ohne Amor: ${std}`);
    const { page: q } = await open(browser, { setup: { mode: 'neumond', chosen: { neumond: ['werwolf', 'heiler'] } } });
    await q.click('#btn-quick');
    const neu = await winnerLabels(q);
    ok(neu.join() === 'Dorf gewinnt,Werwölfe gewinnen', `Neumond ohne Amor und Flöte: ${neu}`);
    return { errors, info: 'nur mögliche Sieger' };
  },

  async B_enter_nach_spielende(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard' } });
    await p.click('#btn-quick');
    await endWith(p, 'Dorf gewinnt');
    ok((await p.evaluate(() => document.activeElement.id)) !== 'btn-unend', 'Fokus liegt auf „Zurück ins Spiel“');
    await p.keyboard.press('Enter');
    ok((await phase(p)) === 'Spielende', `Enter nimmt das Ende zurück: ${await phase(p)}`);
    return { errors, info: 'Enter nach dem Ende ohne Wirkung' };
  },

  async C_tod_nach_spielende(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: ['werwolf', 'seherin', 'jaeger'] } } });
    await p.click('#btn-quick');
    await advanceTo(p, 'Was ist heute passiert?');
    await endWith(p, 'Dorf gewinnt');
    await p.click('#btn-menu');
    await p.check('#dead-list input[value="jaeger"]');
    await p.click('#btn-close');
    ok((await p.textContent('#end-recap')).includes('Nach 1 Nacht'), `Rückblick: ${await p.textContent('#end-recap')}`);
    await p.click('#btn-unend');
    ok((await label(p)) === 'Was ist heute passiert?', `Zurück ins Spiel landet bei ${await label(p)}`);
    return { errors, info: 'später Tod verschiebt das beendete Spiel nicht' };
  },

  // Neustart über ein laufendes Spiel: Ablehnen behält es („Spiel behalten“), sonst heißt Ablehnen „Weiterspielen“
  async D_rueckfrage_beim_neustart(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard' } });
    await p.click('#btn-quick');
    await p.click('#btn-next');
    const before = await label(p);
    await p.reload();
    await p.click('#btn-quick');
    const no = (await p.textContent('#confirm-no')).trim();
    ok(no === 'Spiel behalten', `Ablehnen heißt „${no}“`);
    await p.click('#confirm-no');
    await p.click('#btn-resume');
    ok((await label(p)) === before, `Spiel nicht behalten: ${await label(p)}`);
    await p.click('#btn-menu');
    await p.click('#btn-end-open');
    await p.click('#btn-new');
    ok((await p.textContent('#confirm-no')).trim() === 'Weiterspielen', 'Standard-Ablehnen nicht zurück');
    return { errors, info: 'Spiel behalten' };
  },
});
