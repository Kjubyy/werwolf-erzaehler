// Gemeinsame Helfer für die Browser-Tests (journeys, dead-cases, endings, rewind, storage-matrix, quickstart, session).
// Jede Datei ruft run(tests) auf: alle Browser-Kontexte eines Tests werden danach geschlossen, auch nach einem Fehler.
// Aufruf einer Testdatei: node tests/e2e/<datei>.cjs <url> [Namensanfang]
const { chromium } = require('playwright');

const url = process.argv[2] || 'http://localhost:8080/';
const fail = (m) => { throw new Error(m); };
const ok = (c, m) => { if (!c) fail(m); };
// Inhalt vergleichen, nicht die Reihenfolge der Schlüssel (Chronik ausgenommen: enthält Uhrzeiten)
const canon = (x) => JSON.stringify(x, (k, v) => (k === 'chronicle' ? undefined : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));

const live = []; // offene Kontexte des laufenden Tests

// Neuer Kontext mit leerem Speicher und Einrichtung `setup`; game: optionaler Spielstand (Objekt oder Text)
async function open(browser, { setup = {}, game = null, ctx = {}, block = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, ...ctx });
  live.push(context);
  if (block) await context.route('**/sounds/**', (r) => r.abort());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !(m.location().url || '').includes('/sounds/') && !block) errors.push(m.text()); });
  await page.goto(url);
  await page.evaluate(([s, g]) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('werwolf-setup', JSON.stringify({ volume: 0, fx: 'aus', started: true, ...s }));
    if (g !== null) localStorage.setItem('werwolf-game', typeof g === 'string' ? g : JSON.stringify(g));
  }, [setup, game]);
  await page.reload();
  return { context, page, errors };
}

async function closeAll() {
  for (const c of live.splice(0)) await c.close().catch(() => {});
}

const label = (p) => p.textContent('#step-label').then((t) => t.trim());
const phase = (p) => p.textContent('#phase').then((t) => t.trim());
const state = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('werwolf-game')));
const setupState = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('werwolf-setup')));
// Nur sichtbare Fall-Knöpfe (Text ohne Hinweis), nicht alle im DOM
const visibleCases = (p) => p.$$eval('#cases button', (bs) => bs.filter((b) => b.offsetParent !== null).map((b) => b.querySelector('.txt').textContent.replace(/\u00ad/g, '').trim()));

// Ein Schritt weiter; Ereigniskarte vorher bestätigen
async function advance(p) {
  if (await p.isDisabled('#btn-next')) {
    ok((await label(p)) === 'Ereignis ziehen', `Weiter gesperrt bei ${await label(p)}`);
    await p.click('#event-kind button[data-kind="sofort"]');
    await p.click('#btn-event-done');
  }
  await p.click('#btn-next');
}

// Weiter, bis der Schritt `name` erreicht ist (höchstens `max` Schritte)
async function advanceTo(p, name, max = 60) {
  for (let i = 0; i < max && (await label(p)) !== name; i++) await advance(p);
  ok((await label(p)) === name, `Schritt ${name} nicht erreicht (steht bei ${await label(p)})`);
}

async function endWith(p, winner) {
  await p.click('#btn-menu');
  await p.click('#btn-end-open');
  await p.click(`#winners button:has-text("${winner}")`);
  await p.click('#confirm-yes');
  await p.waitForFunction(() => document.getElementById('phase').textContent === 'Spielende', null, { timeout: 4000 });
  ok((await label(p)) === winner, `Sieger ${winner}`);
}

// Spielt bis Runde `rounds` und sammelt alle Schritt-Namen
async function playRounds(p, rounds, { reloadEach = false } = {}) {
  const seen = [];
  let guard = 0;
  while ((await state(p)).round <= rounds && guard++ < 200) {
    const l = await label(p);
    seen.push(`${(await state(p)).round}:${l}`);
    if (reloadEach) {
      const before = await state(p);
      await p.reload();
      await p.click('#btn-resume');
      const after = await state(p);
      ok(canon(before) === canon(after), `Neuladen ändert Spielstand bei ${l}`);
      ok((await label(p)) === l, `Neuladen: ${await label(p)} statt ${l}`);
    }
    await advance(p);
  }
  return seen;
}

// Führt alle Tests nacheinander aus; jeder liefert { errors, info }
async function run(tests) {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader'] });
  const report = [];
  let failed = 0;
  const only = process.argv[3];
  for (const [name, fn] of Object.entries(tests)) {
    if (only && !name.startsWith(only)) continue;
    try {
      const { errors, info } = await fn(browser);
      if (errors.length) throw new Error(`Konsolenfehler: ${errors.join(' | ')}`);
      report.push(`ok   ${name}: ${info}`);
    } catch (e) {
      failed++;
      report.push(`FAIL ${name}: ${e.message.split('\n')[0]}`);
    } finally {
      await closeAll();
    }
  }
  await browser.close();
  console.log(report.join('\n'));
  if (failed) process.exit(1);
}

module.exports = { url, ok, fail, canon, open, label, phase, state, setupState, visibleCases, advance, advanceTo, endWith, playRounds, run };
