// Phase 5: Bedienung und Design. Jede Prüfung misst einen Audit-Befund:
// vor dem Fix schlägt sie fehl, danach läuft sie durch.
// Aufruf: node tests/e2e/design.cjs <url> [Name-Präfix]   (SHOTS=<ordner> legt Belegbilder ab)
const { chromium } = require('playwright');

const url = process.argv[2] || 'http://localhost:8080/';
const only = process.argv[3];
const out = process.env.SHOTS;
const ok = (c, m) => { if (!c) throw new Error(m); };

async function open(browser, { setup = {}, viewport = { width: 390, height: 844 }, ctx = {} } = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, ...ctx });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('werwolf-setup', JSON.stringify({ volume: 0, fx: 'aus', started: true, ...s }));
  }, setup);
  await page.reload();
  return { context, page, errors };
}

const label = (p) => p.textContent('#step-label').then((t) => t.trim());
async function advance(p) {
  if (await p.isDisabled('#btn-next')) {
    await p.click('#event-kind button[data-kind="sofort"]');
    await p.click('#btn-event-done');
  }
  await p.click('#btn-next');
}
async function toStep(p, name, guard = 80) {
  while ((await label(p)) !== name) { ok(guard-- > 0, `Schritt ${name} nicht erreicht`); await advance(p); }
}
// Rollen direkt in den Spielstand schreiben, dann neu laden und fortsetzen
async function giveRoles(p, roles) {
  await p.evaluate((r) => {
    const g = JSON.parse(localStorage.getItem('werwolf-game'));
    g.players.forEach((pl, i) => { pl.role = r[i] ?? 'dorf'; });
    localStorage.setItem('werwolf-game', JSON.stringify(g));
  }, roles);
  await p.reload();
  await p.click('#btn-resume');
}
const box = (p, sel) => p.locator(sel).first().boundingBox();
const shot = (p, name) => (out ? p.screenshot({ path: `${out}/${name}.png` }) : null);
// Relative Leuchtdichte (0–1) einer berechneten Farbe, z. B. lum(p, '#btn-next', 'backgroundColor')
const lum = (p, sel, prop) => p.$eval(sel, (el, k) => {
  const [r, g, b] = getComputedStyle(el)[k].match(/[\d.]+/g).map(Number).map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}, prop);
// Hellster Bildpunkt (0–255, gewichtet) in einem Bildschirm-Ausschnitt
async function maxLum(p, clip) {
  const b64 = (await p.screenshot({ clip })).toString('base64');
  return p.evaluate(async (src) => {
    const img = new Image();
    img.src = `data:image/png;base64,${src}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let m = 0;
    for (let i = 0; i < d.length; i += 4) m = Math.max(m, 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]);
    return m;
  }, b64);
}

const STD = ['werwolf', 'seherin', 'hexe', 'jaeger', 'amor', 'hauptmann'];
const NAMES = ['Anna', 'Ben', 'Cem', 'Dora', 'Emil', 'Fritz'];

const checks = {
  // CRIT-A-01: Beim Opfer schauen alle hin. Rollen Lebender dürfen dort nicht stehen.
  async A01_rollen_verdeckt(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD }, dashboard: true, names: NAMES } });
    await p.click('#btn-quick');
    await giveRoles(p, ['werwolf', 'seherin', 'hexe', 'jaeger', 'amor', 'dorf']);
    await toStep(p, 'Opfer verkünden');
    await shot(p, 'a01-opfer');
    const notes = await p.locator('#track-panel .chip small').allTextContents();
    ok(notes.length === 0, `Rollen lebender Spieler sichtbar: ${notes.join(', ')}`);
    await p.click('#track-panel .chip:has-text("Ben")');
    const after = await p.locator('#track-panel .chip small').allTextContents();
    await shot(p, 'a01-tot');
    ok(after.length === 1 && after[0] === 'Seherin', `Toter Ben ohne Rolle: ${after.join(', ')}`);
    await context.close();
    return { errors, info: 'Lebende ohne Rolle, Tote mit Rolle' };
  },
};

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader'] });
  const report = [];
  let failed = 0;
  for (const [name, fn] of Object.entries(checks)) {
    if (only && !name.startsWith(only)) continue;
    try {
      const { errors, info } = await fn(browser);
      if (errors?.length) throw new Error(`Konsolenfehler: ${errors.join(' | ')}`);
      report.push(`ok   ${name}: ${info}`);
    } catch (e) {
      failed++;
      report.push(`FAIL ${name}: ${e.message.split('\n')[0]}`);
    }
  }
  await browser.close();
  console.log(report.join('\n'));
  if (failed) process.exit(1);
})();
