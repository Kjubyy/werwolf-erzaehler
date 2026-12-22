// „Wie letztes Mal starten“: Die Info auf dem Knopf beschreibt genau das Spiel, das startet.
// Aufruf: node tests/e2e/quickstart.cjs <url>
const { ok, open, state, run } = require('./lib.cjs');

const info = (p) => p.textContent('#quick-info').then((t) => t.trim());

run({
  async A_info_nach_spielartwechsel(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'neumond' } });
    ok((await info(p)).startsWith('Neumond'), `vorher: ${await info(p)}`);
    await p.click('#btn-setup');
    await p.click('#modes button[data-mode="standard"]');
    await p.click('#btn-wiz-back');
    ok((await info(p)).startsWith('Basisspiel'), `nach dem Wechsel: ${await info(p)}`);
    await p.click('#btn-quick');
    ok((await state(p)).mode === 'standard', 'gestartet wird eine andere Spielart');
    return { errors, info: await info(p) || 'Info folgt der Spielart' };
  },

  async B_doppelte_namen(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard', dashboard: true, names: ['Anna', 'anna', 'Ben'] } });
    ok((await info(p)).endsWith('2 Spieler'), `Info: ${await info(p)}`);
    await p.click('#btn-quick');
    ok((await state(p)).players.length === 2, 'Spielerzahl im Spiel weicht ab');
    return { errors, info: 'Duplikate zählen nicht mit' };
  },

  // „Neues Spiel“ nach einem alten Stand ohne Werwölfe: die festen Rollen zählen trotzdem mit
  async C_feste_rollen_nach_nochmal(browser) {
    const game = { mode: 'standard', roles: ['seherin'], dead: [], deadAt: {}, round: 2, index: 0, ended: 'dorf', eventEvery: 1, callDead: false, events: {} };
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard' }, game });
    await p.click('#btn-resume');
    await p.click('#btn-again');
    ok((await p.textContent('#role-count')).startsWith('2 '), `Auswahl: ${await p.textContent('#role-count')}`);
    await p.click('#btn-wiz-back');
    ok((await info(p)).includes('2 Rollen'), `Info: ${await info(p)}`);
    await p.click('#btn-quick');
    const roles = (await state(p)).roles;
    ok(roles.includes('werwolf') && roles.length === 2, `Rollen im Spiel: ${roles}`);
    return { errors, info: 'Werwölfe zählen mit' };
  },
});
