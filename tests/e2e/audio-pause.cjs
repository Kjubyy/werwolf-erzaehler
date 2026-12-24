// Ton nach der Rückkehr aus dem Hintergrund: Bleibt er angehalten (iOS: erst eine Berührung setzt fort), sagt die App es.
// Aufruf: node tests/e2e/audio-pause.cjs <url>
const { ok, open, run } = require('./lib.cjs');

// Spiel starten und an den AudioContext der App kommen
async function start(browser) {
  const r = await open(browser);
  const p = r.page;
  await p.addInitScript(() => {
    const AC = window.AudioContext;
    window.AudioContext = class extends AC { constructor() { super(); window.__ctx = this; } };
  });
  await p.reload();
  await p.click('#btn-quick');
  await p.waitForFunction(() => window.__ctx?.state === 'running');
  return r;
}

const visibility = (p, hidden) => p.evaluate((h) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
  document.dispatchEvent(new Event('visibilitychange'));
}, hidden);
const paused = async (p) => (await p.isVisible('#step-muted')) && (await p.textContent('#step-muted')).includes('Ton pausiert');
// Unterbrechung, die im Hintergrund beginnt; stuck: resume() wirkt erst nach einer Berührung
const interrupt = async (p, { stuck }) => {
  await visibility(p, true);
  await p.evaluate(async (s) => {
    await window.__ctx.suspend();
    if (s) window.__ctx.resume = () => new Promise(() => {});
  }, stuck);
};

run({
  async A_bleibt_angehalten_hinweis(browser) {
    const { page: p, errors } = await start(browser);
    await interrupt(p, { stuck: true });
    await visibility(p, false);
    ok(!(await paused(p)), 'Hinweis sofort, ohne auf das Fortsetzen zu warten');
    await p.waitForTimeout(900);
    ok(await paused(p), 'kein Hinweis, obwohl der Ton angehalten bleibt');
    return { errors, info: 'Hinweis nach der Rückkehr' };
  },

  async B_setzt_fort_kein_hinweis(browser) {
    const { page: p, errors } = await start(browser);
    await interrupt(p, { stuck: false });
    await visibility(p, false);
    await p.waitForTimeout(900);
    ok(!(await paused(p)), 'Hinweis, obwohl der Ton wieder läuft');
    return { errors, info: 'kein Hinweis nach gelungenem Fortsetzen' };
  },

  async C_wieder_im_hintergrund_kein_hinweis(browser) {
    const { page: p, errors } = await start(browser);
    await interrupt(p, { stuck: true });
    await visibility(p, false);
    await visibility(p, true);
    await p.waitForTimeout(900);
    ok(!(await paused(p)), 'Hinweis, obwohl die App schon wieder im Hintergrund ist');
    return { errors, info: 'kein Hinweis im Hintergrund' };
  },
});
