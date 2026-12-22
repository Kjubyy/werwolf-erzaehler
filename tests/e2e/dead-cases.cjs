// Tod markieren ↔ Fall-Knöpfe ↔ Position: Die Knöpfe bleiben am Todestag, folgen der Fall-Liste und schieben nichts weiter.
// Aufruf: node tests/e2e/dead-cases.cjs <url>
const { ok, open, label, phase, state, visibleCases, advanceTo, advance, run } = require('./lib.cjs');

const ALL_STD = ['werwolf', 'seherin', 'hexe', 'jaeger', 'amor', 'dieb', 'maedchen', 'hauptmann'];

async function toggleDeadInMenu(p, role, on) {
  await p.click('#btn-menu');
  if (on) await p.check(`#dead-list input[value="${role}"]`); else await p.uncheck(`#dead-list input[value="${role}"]`);
  await p.click('#btn-close');
}

run({
  async A_jaeger_chip_am_opfer(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: ALL_STD } } });
    await p.click('#btn-quick');
    await advanceTo(p, 'Opfer verkünden');
    ok((await visibleCases(p)).join() === 'Jäger schießt', 'Jäger-Knopf fehlt vor dem Abhaken');
    await p.click('#dead-chips button[data-role="jaeger"]');
    ok((await visibleCases(p)).join() === 'Jäger schießt', `nach dem Abhaken: ${await visibleCases(p)}`);
    await p.click('#cases button:has-text("Jäger schießt")');
    ok((await p.getAttribute('#cases button', 'aria-pressed')) === 'true', 'gespielter Fall nicht markiert');
    return { errors, info: 'Jäger-Knopf bleibt nach dem Chip' };
  },

  async B_kein_sprung_in_die_nacht(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: ALL_STD } } });
    await p.click('#btn-quick');
    await advanceTo(p, 'Was ist heute passiert?');
    await p.click('#cases button:has-text("Jäger schießt")');
    await toggleDeadInMenu(p, 'jaeger', true);
    ok((await label(p)) === 'Was ist heute passiert?', `Sprung nach ${await phase(p)} / ${await label(p)}`);
    ok((await state(p)).round === 1, 'Runde hat gewechselt');
    ok((await p.getAttribute('#cases button', 'aria-pressed')) === 'true', 'Markierung „gespielt“ verloren');
    await advance(p);
    await p.click('#btn-prev');
    ok((await label(p)) === 'Was ist heute passiert?', 'Zurück erreicht den Sonderfall-Schritt nicht');
    return { errors, info: 'Haken im Menü: Schritt und Runde bleiben' };
  },

  async C_knoepfe_folgen_der_liste(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'neumond' } });
    await p.click('#btn-quick');
    await advanceTo(p, 'Was ist heute passiert?');
    ok((await visibleCases(p)).length === 4, `Runde 1: ${await visibleCases(p)}`);
    await toggleDeadInMenu(p, 'jaeger', true); // stirbt heute: Knopf bleibt
    ok((await visibleCases(p)).includes('Jäger schießt'), 'Jäger-Knopf am Todestag verschwunden');
    await advance(p);
    await advanceTo(p, 'Opfer verkünden');
    ok((await visibleCases(p)).join() === 'Der Alte stirbt', `Runde 2 mit totem Jäger: ${await visibleCases(p)}`);
    await toggleDeadInMenu(p, 'jaeger', false); // Fehltipp zurücknehmen
    const now = await visibleCases(p);
    ok(now.join() === 'Jäger schießt,Der Alte stirbt', `nach dem Wiederbeleben: ${now}`);
    const hint = await p.textContent('#cases button:has-text("Jäger schießt") small');
    ok(hint.includes('falls der Jäger ein Opfer ist'), `falscher Hinweis: ${hint}`);
    return { errors, info: 'Knöpfe neu gebaut ohne Schrittwechsel' };
  },
});
