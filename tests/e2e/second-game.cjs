// Zweites Spiel in derselben Sitzung: Effekt-Ebene bleibt allein, kein SVG-Dorf darüber (doppelter Mond).
// Aufruf: node tests/e2e/second-game.cjs <url>
const { ok, open, run } = require('./lib.cjs');

const look = (p) => p.evaluate(() => ({
  canvas: !!document.getElementById('fx'),
  bodyFx: document.body.classList.contains('fx'),
  horizon: getComputedStyle(document.getElementById('horizon')).display,
}));

run({
  async zweites_spiel_effekte(browser) {
    const { page: p, errors } = await open(browser, { setup: { fx: 'voll', mode: 'standard' } });
    await p.click('#btn-quick');
    await p.waitForFunction(() => document.body.classList.contains('fx'), null, { timeout: 8000 });
    const first = await look(p);
    await p.click('#btn-menu');
    await p.click('#btn-end-open');
    await p.click('#btn-new'); // „Ohne Sieger abbrechen und neu beginnen“
    await p.click('#confirm-yes');
    await p.click('.wiz-dots button[data-goto="4"]');
    await p.click('#btn-start');
    await p.waitForTimeout(300);
    const second = await look(p);
    ok(first.bodyFx && first.horizon === 'none', `Spiel 1: ${JSON.stringify(first)}`);
    ok(second.canvas && second.bodyFx && second.horizon === 'none', `Spiel 2: ${JSON.stringify(second)}`);
    return { errors, info: 'Spiel 2 ohne doppeltes Dorf' };
  },
});
