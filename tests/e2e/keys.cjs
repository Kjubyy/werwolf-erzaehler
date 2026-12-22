// Tasten und gesperrter Weiter-Knopf beim Ereignis: nichts springt ungewollt weiter, die Bestätigung ist immer erreichbar.
// Aufruf: node tests/e2e/keys.cjs <url>
const { ok, open, label, advanceTo, run } = require('./lib.cjs');

run({
  async A_summary_mit_enter(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'neumond' } });
    await p.click('#btn-quick');
    await advanceTo(p, 'Ereignis ziehen');
    await p.click('#btn-event-done'); // bestätigt: Weiter wäre jetzt erlaubt
    await p.focus('#event-help summary');
    await p.keyboard.press('Enter');
    ok((await label(p)) === 'Ereignis ziehen', `Enter auf der Hilfe springt weiter: ${await label(p)}`);
    ok(await p.evaluate(() => document.getElementById('event-help').open), 'Hilfe öffnet sich nicht');
    return { errors, info: 'Enter öffnet die Spiritismus-Hilfe' };
  },

  async B_gesperrter_weiter_im_querformat(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'neumond' }, ctx: { viewport: { width: 844, height: 390 } } });
    await p.click('#btn-quick');
    await advanceTo(p, 'Ereignis ziehen');
    ok(await p.isDisabled('#btn-next'), 'Weiter nicht gesperrt');
    await p.click('#btn-next', { force: true }); // ein echter Tipp auf den gesperrten Knopf
    await p.waitForTimeout(600); // sanftes Scrollen
    const r = await p.evaluate(() => {
      const b = document.getElementById('btn-event-done').getBoundingClientRect();
      const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      // im Bild und nicht verdeckt
      return { focus: document.activeElement.id, inView: b.top >= 0 && b.bottom <= innerHeight && !!hit?.closest('#btn-event-done') };
    });
    ok(r.focus === 'btn-event-done', `Fokus: ${r.focus}`);
    ok(r.inView, 'Bestätigung bleibt außerhalb des Bildes');
    ok((await label(p)) === 'Ereignis ziehen', 'Tipp hat das Ereignis übersprungen');
    await p.click('#btn-event-done');
    await p.click('#btn-next'); // Bedienleiste steht noch an ihrem Platz
    ok((await label(p)) !== 'Ereignis ziehen', 'nach der Bestätigung geht es nicht weiter');
    return { errors, info: 'Tipp auf „Erst Karte bestätigen“ holt die Bestätigung' };
  },
});
