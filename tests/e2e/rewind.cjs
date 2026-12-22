// Zurück über mehrere Rundengrenzen: von Nacht 3 bis zum ersten Schritt, exakt rückwärts.
// Aufruf: node tests/e2e/rewind.cjs <url>
const { ok, open, label, state, advance, run } = require('./lib.cjs');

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
});
