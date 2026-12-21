// Phase 7: komplette Spielverläufe und technische Prüfungen im Browser.
// Aufruf: node tests/e2e/journeys.cjs <url>
// A Standardspiel bis zum Sieg · B Neumond bis zum Sieg mit Ereignissen und Neuladen in jedem Schritt
// C Zurück/Nochmal ohne doppelte Aktionen · D fehlende Sounds · E Bewegung reduzieren
// F Effekte ändern die Spiellogik nicht · G schnelles Tippen während Übergängen · H offline · I Bildrate gedrosselt
const { chromium } = require('playwright');

const url = process.argv[2] || 'http://localhost:8080/';
const report = [];
const fail = (m) => { throw new Error(m); };
const ok = (c, m) => { if (!c) fail(m); };
// Inhalt vergleichen, nicht die Reihenfolge der Schlüssel
const canon = (x) => JSON.stringify(x, (k, v) => (k === 'chronicle' ? undefined : v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));

async function open(browser, { setup = {}, ctx = {}, block = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, ...ctx });
  if (block) await context.route('**/sounds/**', (r) => r.abort());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !(m.location().url || '').includes('/sounds/') && !block) errors.push(m.text()); });
  await page.goto(url);
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('werwolf-setup', JSON.stringify({ volume: 0, fx: 'aus', started: true, ...s }));
  }, setup);
  await page.reload();
  return { context, page, errors };
}

const label = (p) => p.textContent('#step-label').then((t) => t.trim());
const phase = (p) => p.textContent('#phase').then((t) => t.trim());
const state = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('werwolf-game')));

// Ein Schritt weiter; Ereigniskarte vorher bestätigen
async function advance(p) {
  if (await p.isDisabled('#btn-next')) {
    ok((await label(p)) === 'Ereignis ziehen', `Weiter gesperrt bei ${await label(p)}`);
    await p.click('#event-kind button[data-kind="sofort"]');
    await p.click('#btn-event-done');
  }
  await p.click('#btn-next');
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

const journeys = {
  async A_standard(browser) {
    const all = ['werwolf', 'seherin', 'hexe', 'jaeger', 'amor', 'dieb', 'maedchen', 'hauptmann'];
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: all } } });
    await p.click('#btn-quick');
    const seen = await playRounds(p, 3);
    for (const s of ['1:Dieb', '1:Amor', '1:Liebende', '1:Seherin', '1:Werwölfe', '1:Hexe', '1:Opfer verkünden']) ok(seen.includes(s), `Standard: ${s} fehlt`);
    ok(!seen.some((s) => s.startsWith('2:') && /Dieb|Amor/.test(s)), 'Dieb/Amor in Nacht 2');
    ok(!seen.some((s) => s.includes('Ereignis')), 'Ereignis im Standardspiel');
    // Seherin stirbt → in Runde 4 kein Seherin-Schritt
    await p.click('#btn-menu'); await p.check('#dead-list input[value="seherin"]'); await p.click('#btn-close');
    const r4 = await playRounds(p, 4);
    ok(!r4.some((s) => s.endsWith('Seherin')), 'tote Seherin wird noch aufgerufen');
    await endWith(p, 'Werwölfe gewinnen');
    await p.click('#btn-unend');
    ok((await phase(p)) !== 'Spielende', 'Zurück ins Spiel');
    await endWith(p, 'Dorf gewinnt');
    return { errors, info: `${seen.length + r4.length} Schritte, 4 Runden` };
  },

  async B_neumond(browser) {
    const all = ['werwolf', 'seherin', 'hexe', 'jaeger', 'amor', 'dieb', 'maedchen', 'hauptmann', 'heiler', 'floetenspieler', 'alter', 'suendenbock', 'dorfdepp'];
    const { page: p, errors } = await open(browser, { setup: { mode: 'neumond', chosen: { neumond: all } } });
    await p.click('#btn-quick');
    const seen = await playRounds(p, 3, { reloadEach: true });
    for (const s of ['1:Heiler', '1:Flötenspieler', '1:Verzauberte', '2:Heiler', '2:Flötenspieler', '2:Ereignis ziehen', '3:Ereignis ziehen']) ok(seen.includes(s), `Neumond: ${s} fehlt`);
    ok(!seen.includes('1:Ereignis ziehen'), 'Ereignis schon an Tag 1');
    const g = await state(p);
    ok(Object.keys(g.events).length === 2, `Ereignisse: ${Object.keys(g.events).length} statt 2`);
    await endWith(p, 'Flötenspieler gewinnt');
    return { errors, info: `${seen.length} Schritte, nach jedem neu geladen` };
  },

  async B2_event_every_2(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'neumond', eventEvery: 2 } });
    await p.click('#btn-quick');
    const seen = await playRounds(p, 5);
    const ev = seen.filter((s) => s.endsWith('Ereignis ziehen')).map((s) => s[0]);
    ok(JSON.stringify(ev) === '["2","4"]', `Ereignis jeden 2.: ${ev}`);
    return { errors, info: `Ereignis an Tag ${ev.join(', ')}` };
  },

  async C_back_repeat(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'neumond', dashboard: true, names: ['Anna', 'Ben', 'Cem'] } });
    await p.click('#btn-quick');
    while ((await label(p)) !== 'Ereignis ziehen') await advance(p);
    await advance(p);
    const g1 = await state(p);
    for (let i = 0; i < 5; i++) await p.click('#btn-prev');
    for (let i = 0; i < 5; i++) { await p.click('#btn-menu'); await p.click('#btn-repeat'); await advance(p); }
    const g2 = await state(p);
    ok(canon(g1) === canon(g2), 'Zurück/Nochmal/Weiter ändert den Spielstand');
    ok(Object.keys(g2.events).length === 1, 'Ereignis doppelt');
    return { errors, info: '5× zurück, 5× Nochmal+Weiter: Stand identisch' };
  },

  async D_missing_audio(browser) {
    const { page: p, errors } = await open(browser, { setup: { volume: 0.8, mode: 'neumond' }, block: true });
    await p.click('#btn-quick');
    await playRounds(p, 2);
    await p.click('#btn-menu');
    await p.click('.mixer summary');
    for (const k of ['fx', 'atmo', 'bed', 'ev']) await p.click(`#menu [data-preview="${k}"]`);
    await p.click('#btn-close');
    return { errors, info: 'alle Sounds blockiert, Spiel läuft' };
  },

  async E_reduced_motion(browser) {
    const { page: p, errors } = await open(browser, { setup: { fx: 'voll', mode: 'neumond' }, ctx: { reducedMotion: 'reduce' } });
    await p.click('#btn-quick');
    await playRounds(p, 2);
    await endWith(p, 'Dorf gewinnt');
    return { errors, info: 'Effekte voll + Bewegung reduzieren' };
  },

  async F_fx_logic(browser) {
    const run = async (fx) => {
      const { page: p, context, errors } = await open(browser, { setup: { fx, mode: 'neumond' } });
      await p.click('#btn-quick');
      await playRounds(p, 3);
      const g = await state(p);
      await context.close();
      return { g, errors };
    };
    const a = await run('aus');
    const b = await run('voll');
    ok(canon(a.g) === canon(b.g), 'Spielstand mit Effekten anders als ohne');
    return { errors: [...a.errors, ...b.errors], info: 'Spielstand nach 3 Runden identisch (aus vs. voll)' };
  },

  async G_rapid(browser) {
    const { page: p, errors } = await open(browser, { setup: { fx: 'voll', mode: 'standard' } });
    await p.click('#btn-quick');
    const n = (await p.evaluate(() => 0)) + 15;
    for (let i = 0; i < n; i++) await p.click('#btn-next', { delay: 0, noWaitAfter: true });
    const g = await state(p);
    const pos = g.round * 100 + g.index;
    // Vergleich mit langsamem Durchlauf
    const { page: q, context } = await open(browser, { setup: { fx: 'aus', mode: 'standard' } });
    await q.click('#btn-quick');
    for (let i = 0; i < n; i++) await q.click('#btn-next');
    const h = await state(q);
    await context.close();
    ok(pos === h.round * 100 + h.index, `Schnelles Tippen: Runde ${g.round}/${g.index} statt ${h.round}/${h.index}`);
    return { errors, info: `${n} Tipps ohne Pause während Übergängen` };
  },

  async H_offline(browser) {
    const { page: p, context, errors } = await open(browser, { setup: { fx: 'voll' } });
    await p.evaluate(() => navigator.serviceWorker.ready);
    await p.reload();
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 });
    // alle Dateien einmal laden lassen
    await p.click('#btn-quick');
    await p.waitForTimeout(1500);
    await context.setOffline(true);
    await p.reload();
    await p.click('#btn-resume');
    await playRounds(p, 2);
    const fx = await p.evaluate(() => !!document.querySelector('#fx'));
    await context.setOffline(false);
    return { errors, info: `offline neu geladen und gespielt, Effekt-Ebene ${fx ? 'da' : 'fehlt'}` };
  },

  async J_dead_chips(browser) {
    const { page: p, errors } = await open(browser, { setup: { fx: 'aus', mode: 'standard' } });
    await p.click('#btn-quick');
    while ((await label(p)) !== 'Opfer verkünden') await advance(p);
    await p.click('#dead-chips button[data-role="seherin"]');
    ok((await p.getAttribute('#dead-chips button[data-role="seherin"]', 'aria-pressed')) === 'true', 'Chip nicht gedrückt');
    while ((await p.textContent('#phase')).trim() !== 'Die zweite Nacht') await advance(p);
    const seen = [];
    for (let i = 0; i < 6; i++) { seen.push(await label(p)); await advance(p); }
    ok(!seen.includes('Seherin'), 'Tote Seherin wird aufgerufen');
    await p.click('#btn-menu'); await p.check('#calldead-toggle'); await p.click('#btn-close');
    const g = await state(p);
    ok(g.callDead === true, 'Hausregel nicht gespeichert');
    return { errors, info: 'Abhaken beim Opfer, Hausregel an' };
  },

  async K_title(browser) {
    // mit WebGL: Szene läuft, Kamerafahrt, dann Schritt 1; Effekte aus: SVG-Dorf; Bewegung reduzieren: sofort weiter
    const { page: p, context: pc, errors } = await open(browser, { setup: { fx: 'voll', started: false } });
    await p.waitForFunction(() => document.body.classList.contains('scene'), null, { timeout: 8000 });
    ok(await p.isVisible('#title-canvas'), 'Titel-Szene unsichtbar');
    ok(!(await p.isVisible('#btn-quick')), 'Schnellstart ohne früheres Spiel');
    const t0 = Date.now();
    await p.click('#btn-setup');
    await p.waitForSelector('#wizard:not([hidden])');
    const push = Date.now() - t0;
    ok(!(await p.evaluate(() => document.body.classList.contains('scene'))), 'Szene nach Start nicht freigegeben');
    await p.click('#btn-wiz-back');
    await p.waitForFunction(() => document.body.classList.contains('scene'), null, { timeout: 8000 });
    await pc.close(); // nur eine Szene gleichzeitig, sonst bremst die Software-Grafik die Zeitmessung
    const { page: q, context: qc } = await open(browser, { setup: { fx: 'aus' } });
    await q.waitForTimeout(800);
    ok(!(await q.evaluate(() => document.body.classList.contains('scene'))) && (await q.isVisible('#horizon')), 'Rückfall ohne Effekte fehlt');
    await qc.close();
    const { page: r, context: rc } = await open(browser, { setup: { fx: 'voll' }, ctx: { reducedMotion: 'reduce' } });
    await r.waitForTimeout(1500);
    const t1 = Date.now();
    await r.click('#btn-setup');
    await r.waitForSelector('#wizard:not([hidden])');
    const rt = Date.now() - t1; ok(rt < Math.max(1000, push * 0.6), `Bewegung reduzieren: Kamerafahrt nicht übersprungen (${rt} ms)`);
    await rc.close();
    return { errors, info: `Szene an, Fahrt ${push} ms, Rückfall und reduziert ok` };
  },

  async L_chronicle(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'neumond' } });
    await p.click('#btn-quick');
    while ((await label(p)) !== 'Opfer verkünden') { await advance(p); await p.waitForTimeout(40); }
    await p.click('#dead-chips button[data-role="seherin"]');
    await playRounds(p, 2);
    // Pause: App im Hintergrund zählt nicht
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    const g = await state(p);
    ok(g.chronicle && g.chronicle.entries.length > 10, 'Chronik erfasst keine Schritte');
    ok(g.chronicle.deaths.some((d) => d.roleId === 'seherin' && d.round === 1), 'Tod der Seherin fehlt in der Chronik');
    ok(Object.keys(g.chronicle.events).length >= 0 && g.chronicle.events.length >= 1, 'Ereigniskarte fehlt in der Chronik');
    await p.click('#btn-menu');
    await p.click('#btn-chronicle');
    ok(await p.isVisible('#chronicle-body .chron-rounds li'), 'Chronik im Menü leer');
    await p.click('#chronicle-dialog [data-close]');
    await p.click('#btn-close');
    await endWith(p, 'Dorf gewinnt');
    ok(await p.isVisible('#end-chronicle .chron-total'), 'Chronik am Spielende fehlt');
    const rounds = await p.locator('#end-chronicle .chron-rounds li').count();
    ok(rounds >= 2, `Chronik zeigt ${rounds} Runden`);
    ok((await p.textContent('#end-chronicle')).includes('Seherin stirbt'), 'Chronik nennt die Seherin nicht');
    await p.reload();
    await p.click('#btn-resume');
    ok(await p.isVisible('#end-chronicle .chron-total'), 'Chronik nach Neuladen weg');
    return { errors, info: `${rounds} Runden, Tod und Ereignis erfasst, Menü und Ende` };
  },

  async I_perf(browser) {
    const out = []; const errs = [];
    for (const fx of ['aus', 'sparsam', 'voll']) {
      const r = await perfRun(browser, fx);
      errs.push(...r.errors); out.push(`${fx}: ${r.info}`);
    }
    return { errors: errs, info: 'CPU ÷4, Software-Grafik · ' + out.join(' · ') };
  },
};

async function perfRun(browser, fx) {
  {
    const { page: p, context, errors } = await open(browser, { setup: { fx, mode: 'neumond' } });
    const cdp = await context.newCDPSession(p);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await p.click('#btn-quick');
    const frames = await p.evaluate(() => new Promise((res) => {
      const t = []; let last = performance.now(); const end = last + 3000;
      const tick = (now) => { t.push(now - last); last = now; if (now < end) requestAnimationFrame(tick); else res(t); };
      requestAnimationFrame(tick);
    }));
    const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
    const long = frames.filter((f) => f > 50).length;
    const before = await label(p);
    const tap = await p.evaluate((b) => new Promise((res) => {
      const t0 = performance.now();
      document.getElementById('btn-next').click();
      const check = () => (document.getElementById('step-label').textContent.trim() !== b ? res(performance.now() - t0) : requestAnimationFrame(check));
      check();
    }), before);
    await context.close();
    return { errors, info: `${(1000 / avg).toFixed(0)} fps, ${long}× >50 ms, Tipp ${tap.toFixed(0)} ms` };
  }
}

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader'] });
  let failed = 0;
  const only = process.argv[3];
  for (const [name, fn] of Object.entries(journeys)) {
    if (only && !name.startsWith(only)) continue;
    try {
      const { errors, info } = await fn(browser);
      if (errors.length) throw new Error(`Konsolenfehler: ${errors.join(' | ')}`);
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
