// Bedienelemente und Mond prüfen. Aufruf: node tests/e2e/controls.cjs <url>
// 1) Jedes sichtbare Bedienelement auf Start, Spiel und im offenen Menü ist mindestens 44 × 44 px groß (390 × 844).
//    Kästchen und Schalter zählen mit ihrer ganzen Zeile (das umschließende <label>).
// 2) Der Mond der Effekt-Ebene verdeckt nie Text oder Knöpfe (mehrere Schritte, vier Bildschirmgrößen),
//    und ist ein Dialog offen, ist er ausgeblendet.
// 3) Version im Menü und „Was ist neu“: Version passt zu js/version.js, Dialog öffnet, Escape, X und Knopf schließen.
const { chromium } = require('playwright');

const MIN = 44;
const fs = require('fs');
const path = require('path');
// Neueste Version aus der einzigen Quelle (js/version.js), ohne das ES-Modul zu laden
const VERSION = fs.readFileSync(path.join(__dirname, '../../js/version.js'), 'utf8').match(/version: '([^']+)'/)[1];

// Läuft im Browser: Zustand von Menü-Fußzeile und „Was ist neu“
function changelogState() {
  const v = document.getElementById('app-version');
  const btn = document.getElementById('btn-changelog');
  const b = btn?.getBoundingClientRect();
  const d = document.getElementById('changelog');
  return {
    version: v?.textContent.trim(),
    visible: !!b && b.width > 0 && b.height > 0 && getComputedStyle(btn).visibility !== 'hidden',
    open: !!d?.open,
    menuOpen: document.getElementById('menu').open,
    heads: [...(d?.querySelectorAll('.release-head .release-version') ?? [])].map((h) => h.textContent.trim()),
    items: d?.querySelectorAll('.release li').length ?? 0,
  };
}

// Prüft den Zustand gegen die Erwartung; liefert die Abweichungen (leer = passt)
function changelogProblems(st, want) {
  const out = [];
  if (st.version !== VERSION) out.push(`Version im Menü "${st.version}" statt "${VERSION}"`);
  if (!st.visible) out.push('Versionsknopf im Menü nicht sichtbar');
  if (st.open !== want.open) out.push(want.open ? 'Was ist neu ist nicht offen' : 'Was ist neu ist noch offen');
  if (want.open && st.heads[0] !== `Version ${VERSION}`) out.push(`erster Eintrag "${st.heads[0]}" statt "Version ${VERSION}"`);
  if (want.open && st.items < 8) out.push(`nur ${st.items} Punkte`);
  if (!st.menuOpen) out.push('Menü wurde mit geschlossen');
  return out;
}

// Läuft im Browser: alle sichtbaren Bedienelemente unterhalb von root mit ihrer Tippfläche
function tapTargets(rootSel) {
  const root = document.querySelector(rootSel);
  if (!root) return [{ name: `${rootSel} fehlt`, w: 0, h: 0 }];
  const name = (el) => el.id ? `#${el.id}` : `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${(el.textContent || el.getAttribute('aria-label') || el.value || '').trim().slice(0, 30)}"`;
  const out = [];
  for (const el of root.querySelectorAll('button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"]')) {
    if (el.closest('dialog:not([open]), [hidden]')) continue;
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none') continue;
    // Kästchen/Schalter: die Zeile ist die Tippfläche
    const target = (el.type === 'checkbox' || el.type === 'radio') ? (el.closest('label') ?? el) : el;
    const b = target.getBoundingClientRect();
    if (b.width === 0 && b.height === 0) continue;
    out.push({ name: name(el), w: Math.round(b.width), h: Math.round(b.height) });
  }
  return out;
}

// Läuft im Browser: überdeckt die Mondscheibe Text oder Bedienelemente?
function moonCheck() {
  const fx = window.__fx;
  if (!fx) return { error: 'Effekt-Ebene fehlt (window.__fx)' };
  const m = fx.moon;
  if (!m) return { error: 'keine Mondstelle' };
  if (!m.disc) return { ok: true, info: 'nur Schein am oberen Rand' };
  const hits = [];
  const sel = 'h1, h2, h3, p, button, label, input, select, summary, li, svg, #step-card, #up-next, #step-muted, #end-recap, .flourish';
  const scope = document.querySelector('.screen.active') ?? document.body;
  for (const el of scope.querySelectorAll(sel)) {
    if (el.closest('#horizon')) continue;
    const b = el.getBoundingClientRect();
    if (b.width < 1 || b.height < 1) continue;
    const dx = Math.max(b.left - m.x, 0, m.x - b.right), dy = Math.max(b.top - m.y, 0, m.y - b.bottom);
    if (dx * dx + dy * dy < m.r * m.r) hits.push(el.id ? `#${el.id}` : el.tagName.toLowerCase() + (el.className?.baseVal ?? el.className ? `.${el.className?.baseVal ?? el.className}` : ''));
  }
  // Stichproben über der Scheibe: darunter darf nur leerer Hintergrund liegen
  const open = new Set(['HTML', 'BODY', 'MAIN', 'SECTION', 'HEADER', 'FOOTER', 'DIV']);
  for (let k = 0; k < 13; k++) {
    const a = (k / 12) * Math.PI * 2, rr = k === 12 ? 0 : m.r * 0.9;
    const x = m.x + Math.cos(a) * rr, y = m.y + Math.sin(a) * rr;
    const el = document.elementFromPoint(x, y);
    if (el && !(open.has(el.tagName) && !el.closest('button, label, #step-card, li') && !/\S/.test([...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('')))) {
      hits.push(`Punkt ${Math.round(x)},${Math.round(y)}: ${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}`);
    }
  }
  return { ok: hits.length === 0, hits: [...new Set(hits)], moon: { x: Math.round(m.x), y: Math.round(m.y), r: Math.round(m.r) } };
}

async function open(browser, viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  await context.addInitScript(() => {
    if (sessionStorage.getItem('ctl-init')) return;
    sessionStorage.setItem('ctl-init', '1');
    localStorage.clear();
    localStorage.setItem('werwolf-setup', JSON.stringify({ volume: 0, fx: 'voll', mode: 'neumond', dashboard: true, started: true }));
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !(m.location().url || '').includes('/sounds/')) errors.push(m.text()); });
  await page.goto(process.argv[2] || 'http://localhost:8080/');
  return { page, context, errors };
}

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const fails = [];
  const report = (what, list) => {
    const small = list.filter((t) => t.w < MIN || t.h < MIN);
    if (small.length) fails.push(`${what}: zu klein ${small.map((t) => `${t.name} ${t.w}×${t.h}`).join(', ')}`);
    console.log(`${small.length ? 'FAIL' : 'ok  '} Tippflächen ${what}: ${list.length} Elemente`);
  };

  // --- 1) Tippflächen bei 390 × 844 ---------------------------------------
  {
    const { page, context, errors } = await open(browser, { width: 390, height: 844 });
    report('Titelbild', await page.evaluate(tapTargets, '#title'));
    await page.click('#btn-setup');
    await page.waitForSelector('#wizard:not([hidden])');
    for (const n of [1, 2, 3, 4]) {
      await page.click(`.wiz-dots button[data-goto="${n}"]`);
      report(`Einrichtung ${n}`, await page.evaluate(tapTargets, '#wizard'));
    }
    await page.click('#btn-start');
    await page.waitForTimeout(700);
    report('Spiel', await page.evaluate(tapTargets, '#play'));
    await page.click('#btn-menu');
    await page.click('.mixer summary');
    await page.click('#menu summary:has-text("Darstellung")'); // Schalter und Effekte liegen eingeklappt (Polish F4)
    report('Menü', await page.evaluate(tapTargets, '#menu'));
    // Schalter: ganze Zeile antippbar, Tastatur schaltet um
    const before = await page.isChecked('#cues-toggle');
    await page.click('#cues-toggle + span');
    if ((await page.isChecked('#cues-toggle')) === before) fails.push('Schalter: Tippen auf den Text schaltet nicht um');
    await page.focus('#cues-toggle');
    await page.keyboard.press('Space');
    if ((await page.isChecked('#cues-toggle')) !== before) fails.push('Schalter: Leertaste schaltet nicht um');
    // Regler: goldene Spur folgt dem Wert
    await page.fill('#menu-level-bed', '0.3');
    await page.locator('#menu-level-bed').dispatchEvent('input');
    const fill = await page.$eval('#menu-level-bed', (el) => el.style.getPropertyValue('--fill'));
    if (fill !== '30%') fails.push(`Regler: --fill ist "${fill}" statt 30%`);
    if (errors.length) fails.push(`Konsole: ${errors.join(' | ')}`);
    await context.close();
  }

  // --- 3) Version im Menü und „Was ist neu“ (390 × 844 und 1920 × 1080) ----
  for (const viewport of [{ width: 390, height: 844 }, { width: 1920, height: 1080 }]) {
    const tag = `${viewport.width}×${viewport.height}`;
    const { page, context, errors } = await open(browser, viewport);
    const failsBefore = fails.length;
    const expect = async (what, want) => {
      const p = changelogProblems(await page.evaluate(changelogState), want);
      if (p.length) fails.push(`Was ist neu ${tag} ${what}: ${p.join(', ')}`);
    };
    await page.click('#btn-quick');
    await page.click('#btn-menu');
    await page.locator('#btn-changelog').scrollIntoViewIfNeeded();
    await expect('Menü offen', { open: false });
    // Negativkontrolle: eine falsche Version und ein geschlossener Dialog müssen auffallen
    const st = await page.evaluate(changelogState);
    if (!changelogProblems({ ...st, version: '0.0.0' }, { open: false }).length) fails.push(`Was ist neu ${tag}: Negativkontrolle Version schlägt nicht an`);
    if (!changelogProblems(st, { open: true }).length) fails.push(`Was ist neu ${tag}: Negativkontrolle geschlossener Dialog schlägt nicht an`);
    // Escape schließt nur „Was ist neu“, das Menü bleibt offen
    await page.click('#btn-changelog');
    await expect('nach dem Öffnen', { open: true });
    // Offene Dialoge halten die Szene an: der Mond ist ausgeblendet
    const hide = await page.evaluate(() => window.__fx?.state.hide);
    if (!(hide > 0.95)) fails.push(`Was ist neu ${tag}: Mond nicht ausgeblendet (hide=${hide})`);
    await page.keyboard.press('Escape');
    await expect('nach Escape', { open: false });
    // X oben
    await page.click('#btn-changelog');
    await expect('erneut geöffnet', { open: true });
    await page.click('#changelog .dialog-head [data-close]');
    await expect('nach dem X', { open: false });
    // Knopf unten (ganz unten im Dialog); danach beginnt der Dialog beim nächsten Öffnen wieder oben
    await page.click('#btn-changelog');
    await page.click('#changelog > button[data-close]');
    await expect('nach „Schließen“', { open: false });
    await page.click('#btn-changelog');
    const top = await page.$eval('#changelog', (d) => d.scrollTop);
    if (top !== 0) fails.push(`Was ist neu ${tag}: beginnt beim erneuten Öffnen bei scrollTop ${top} statt oben`);
    await page.keyboard.press('Escape');
    await expect('zuletzt nach Escape', { open: false });
    if (errors.length) fails.push(`Konsole ${tag}: ${errors.join(' | ')}`);
    console.log(`${fails.length > failsBefore ? 'FAIL' : 'ok  '} Was ist neu ${tag}: Version ${VERSION}, Escape, X und Knopf schließen`);
    await context.close();
  }

  // --- 2) Mond verdeckt nichts --------------------------------------------
  for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
    const tag = `${viewport.width}×${viewport.height}`;
    const { page, context, errors } = await open(browser, viewport);
    await page.click('#btn-quick');
    await page.waitForTimeout(3000); // Nacht zieht auf, Mond geht auf
    const seen = [];
    const failsBefore = fails.length;
    for (let step = 0; step < 12; step++) {
      await page.waitForTimeout(700); // Karte aufgedeckt, ggf. Umzug des Mondes fertig
      const r = await page.evaluate(moonCheck);
      if (r.error) { fails.push(`Mond ${tag}: ${r.error}`); break; }
      seen.push(r.moon ? `${r.moon.x},${r.moon.y}` : 'Schein');
      if (!r.ok) fails.push(`Mond ${tag} Schritt ${step + 1} (${JSON.stringify(r.moon)}): verdeckt ${r.hits.join(', ')}`);
      if (step === 2) {
        // offener Dialog blendet den Mond aus, danach wieder ein
        // auf den Zustand warten statt fest 700 ms: unter Last rückt die Effekt-Uhr höchstens 0,1 s je Bild vor
        await page.click('#btn-menu');
        await page.waitForFunction(() => window.__fx?.state.hide > 0.95, null, { timeout: 5000 }).catch(() => {});
        const hide = await page.evaluate(() => window.__fx?.state.hide);
        if (!(hide > 0.95)) fails.push(`Mond ${tag}: bei offenem Menü nicht ausgeblendet (hide=${hide})`);
        await page.click('#btn-close');
        await page.waitForFunction(() => window.__fx?.state.hide < 0.05, null, { timeout: 5000 }).catch(() => {});
        const back = await page.evaluate(() => window.__fx?.state.hide);
        if (!(back < 0.05)) fails.push(`Mond ${tag}: nach dem Schließen nicht wieder da (hide=${back})`);
      }
      if (await page.isDisabled('#btn-next')) break;
      await page.click('#btn-next');
    }
    if (errors.length) fails.push(`Konsole ${tag}: ${errors.join(' | ')}`);
    console.log(`${fails.length > failsBefore ? 'FAIL' : 'ok  '} Mond ${tag}: ${[...new Set(seen)].join(' · ')}`);
    await context.close();
  }

  await browser.close();
  if (fails.length) {
    console.error(`\n${fails.length} Fehler:\n- ${fails.join('\n- ')}`);
    process.exit(1);
  }
  console.log('werwolf controls ok');
})().catch((e) => { console.error(e); process.exit(1); });
