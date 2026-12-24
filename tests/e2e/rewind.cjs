// Zurück über mehrere Rundengrenzen: von Nacht 3 bis zum ersten Schritt, exakt rückwärts.
// Dazu die Sperre verbrauchter Hexentränke: nächste Nacht, Zurückblättern, Neuladen, Rückgängig.
// Aufruf: node tests/e2e/rewind.cjs <url>
const { ok, open, label, state, advance, advanceTo, run } = require('./lib.cjs');

const where = async (p) => `${(await state(p)).round}:${await label(p)}`;

run({
  async rewind_neumond(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'neumond' } });
    await p.click('#btn-quick');
    const forward = [];
    while ((await state(p)).round < 3) { forward.push(await where(p)); await advance(p); }
    const back = [];
    const keys = ['click', 'ArrowLeft', 'PageUp'];
    for (let i = 0; !(await p.isDisabled('#btn-prev')) && i < 200; i++) {
      const k = keys[i % keys.length];
      if (k === 'click') await p.click('#btn-prev'); else await p.keyboard.press(k);
      back.push(await where(p));
    }
    const expected = [...forward].reverse();
    ok(back.join(' | ') === expected.join(' | '), `rückwärts: ${back.slice(0, 6).join(', ')} … statt ${expected.slice(0, 6).join(', ')} …`);
    ok((await state(p)).index === 0 && (await state(p)).round === 1, 'nicht am ersten Schritt angekommen');
    return { errors, info: `${back.length} Schritte zurück über 2 Rundengrenzen` };
  },
  async traenke_sperre(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard', dashboard: true } });
    await p.click('#btn-quick');
    const potion = (name) => p.locator(`#track-panel .potion:has-text("${name}")`);
    const look = async (name) => {
      const b = potion(name);
      return { text: (await b.innerText()).replace(/\s+/g, ' ').trim(), locked: await b.isDisabled(), lock: await b.locator('use[href="#i-lock"]').count() };
    };
    const expectPotion = async (name, text, locked, where) => {
      const l = await look(name);
      ok(l.text === `${name} ${text}` && l.locked === locked && l.lock === (locked ? 1 : 0), `${where}: ${JSON.stringify(l)}`);
    };
    const nextNight = async () => { await advance(p); await advanceTo(p, 'Hexe'); };
    const backTo = async (round) => {
      for (let i = 0; i < 40; i++) {
        await p.click('#btn-prev');
        if ((await label(p)) === 'Hexe' && (await state(p)).round === round) return;
      }
      ok(false, `Hexe in Nacht ${round} nicht erreicht`);
    };
    await advanceTo(p, 'Hexe');
    await potion('Heiltrank').click();
    await expectPotion('Heiltrank', 'verbraucht in Nacht 1', false, 'Nacht 1 benutzt');
    await potion('Heiltrank').click();
    await expectPotion('Heiltrank', 'noch da', false, 'Nacht 1 zurückgenommen');
    await potion('Heiltrank').click();
    await nextNight();
    await expectPotion('Heiltrank', 'verbraucht in Nacht 1', true, 'Nacht 2');
    await expectPotion('Gifttrank', 'noch da', false, 'Nacht 2');
    await p.reload();
    await p.click('#btn-resume');
    await expectPotion('Heiltrank', 'verbraucht in Nacht 1', true, 'Nacht 2 neu geladen');
    await potion('Gifttrank').click();
    await backTo(1);
    await expectPotion('Heiltrank', 'verbraucht in Nacht 1', false, 'zurück in Nacht 1');
    await expectPotion('Gifttrank', 'verbraucht in Nacht 2', true, 'zurück in Nacht 1');
    await nextNight();
    await nextNight();
    await expectPotion('Gifttrank', 'verbraucht in Nacht 2', true, 'Nacht 3');
    await p.click('#btn-menu');
    await p.click('#btn-undo');
    await p.keyboard.press('Escape');
    await expectPotion('Gifttrank', 'noch da', false, 'Rückgängig in Nacht 3');
    await expectPotion('Heiltrank', 'verbraucht in Nacht 1', true, 'Rückgängig in Nacht 3');
    return { errors, info: 'Sperre ab der nächsten Nacht, Zurückblättern, Neuladen und Rückgängig stimmen' };
  },
});
