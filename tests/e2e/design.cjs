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
// Belegbild erst, wenn Tagesbanner, Kartenaufdecken und Farbübergänge ausgelaufen sind (höchstens 10 s)
const settled = (p) => p.evaluate(async () => {
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const running = () => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime !== Infinity);
  const end = performance.now() + 10000;
  for (await frame(); running().length && performance.now() < end; await frame()) {
    await Promise.race([Promise.allSettled(running().map((a) => a.finished)), new Promise((r) => setTimeout(r, end - performance.now()))]);
  }
});
const shot = async (p, name) => {
  if (!out) return;
  await settled(p);
  await p.screenshot({ path: `${out}/${name}.png` });
};
// Relative Leuchtdichte (0–1) einer berechneten Farbe, z. B. lum(p, '#btn-next', 'backgroundColor').
// Durchscheinendes wird mit den Flächen darunter verrechnet (am Ende über Schwarz).
const lum = (p, sel, prop) => p.$eval(sel, (el, k) => {
  // color-mix liefert „color(srgb r g b / a)“ mit Werten 0–1, sonst rgb(a) mit 0–255
  const parse = (css) => {
    const max = css.startsWith('color(') ? 1 : 255;
    const n = css.match(/[\d.]+/g).map(Number);
    return { rgb: n.slice(0, 3).map((v) => v / max), a: n[3] ?? 1 };
  };
  let { rgb, a } = parse(getComputedStyle(el)[k]);
  rgb = rgb.map((v) => v * a);
  for (let e = k === 'backgroundColor' ? el.parentElement : el; e && a < 1; e = e.parentElement) {
    const u = parse(getComputedStyle(e).backgroundColor);
    rgb = rgb.map((v, i) => v + u.rgb[i] * u.a * (1 - a));
    a += u.a * (1 - a);
  }
  const [r, g, b] = rgb.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}, prop);
// Rand und Innenabstand links/oben: Bleibt die Summe beim Auswählen gleich, springt nichts
const frame = (p, sel) => p.$eval(sel, (el) => {
  const s = getComputedStyle(el);
  return { border: parseFloat(s.borderLeftWidth), x: parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft), y: parseFloat(s.borderTopWidth) + parseFloat(s.paddingTop) };
});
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
  // CRIT-A-02/03/04, SLOP-AUDIT-01, SLOP-GATE-05, PLAYTEST-03: eine Frage, erste Chip-Reihe über „Weiter“, keine alten Toten
  async A02_opfer_eine_frage(browser) {
    const infos = [];
    const errors = [];
    for (const viewport of [{ width: 390, height: 844 }, { width: 360, height: 640 }]) {
      // ohne Dashboard: Rollen-Chips
      const a = await open(browser, { viewport, setup: { mode: 'standard', chosen: { standard: STD } } });
      await a.page.click('#btn-quick');
      await toStep(a.page, 'Opfer verkünden');
      await shot(a.page, `a02-basis-${viewport.width}`);
      const chipA = await box(a.page, '#dead-chips .chip');
      const ctrlA = await box(a.page, '#controls');
      ok(chipA && chipA.y + chipA.height <= ctrlA.y, `${viewport.width}px ohne Dashboard: Chips unter dem Falz (${Math.round(chipA?.y)} > ${Math.round(ctrlA.y)})`);
      errors.push(...a.errors);
      await a.context.close();
      // mit Dashboard und Rollen: nur Spieler-Chips, eine Frage
      const b = await open(browser, { viewport, setup: { mode: 'standard', chosen: { standard: STD }, dashboard: true, names: NAMES } });
      await b.page.click('#btn-quick');
      await giveRoles(b.page, ['werwolf', 'seherin', 'hexe', 'jaeger', 'amor', 'dorf']);
      await toStep(b.page, 'Opfer verkünden');
      await shot(b.page, `a02-dashboard-${viewport.width}`);
      ok(!(await b.page.isVisible('#dead-chips')), `${viewport.width}px: Rollen-Chips doppelt zur Spielerliste`);
      const qs = await b.page.locator('#play .stage-text :is(.event-q, .track-q):visible').allTextContents();
      ok(qs.length === 1, `${viewport.width}px: ${qs.length} Fragen: ${qs.join(' | ')}`);
      const chipB = await box(b.page, '#track-panel .chip');
      const ctrlB = await box(b.page, '#controls');
      ok(chipB.y + chipB.height <= ctrlB.y, `${viewport.width}px mit Dashboard: Chips unter dem Falz`);
      // Ben stirbt in Runde 1; in Runde 2 steht er nicht mehr unter „heute Nacht gestorben?“
      await b.page.click('#track-panel .chip:has-text("Ben")');
      await b.page.click('#btn-next');
      await toStep(b.page, 'Opfer verkünden');
      const names = await b.page.locator('#track-panel .chip').allTextContents();
      ok(!names.some((n) => n.startsWith('Ben')), `alter Toter in Runde 2 auswählbar: ${names.join(', ')}`);
      errors.push(...b.errors);
      await b.context.close();
      infos.push(`${viewport.width}px ok`);
    }
    return { errors, info: infos.join(', ') };
  },
  // Namen ohne Rollen (Normalfall): eine Liste; beim Tod fragt die App nach der aufgedeckten Karte
  async A02b_namen_ohne_rollen(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD }, dashboard: true, names: NAMES } });
    await p.click('#btn-quick');
    await toStep(p, 'Opfer verkünden');
    ok(!(await p.isVisible('#dead-chips')), 'Rollen-Chips neben der Spielerliste');
    const qs = await p.locator('#play .stage-text :is(.event-q, .track-q):visible').allTextContents();
    ok(qs.length === 1, `${qs.length} Fragen: ${qs.join(' | ')}`);
    const chip = (n) => p.click(`#track-panel > .chips .chip:has-text("${n}")`);
    const asked = () => p.locator('.card-q:not(.leaving) .track-q').allTextContents(); // beantwortete Frage blendet noch aus (Polish F1)
    await chip('Ben');
    ok((await asked()).join() === 'Welche Karte hatte Ben?', `Kartenfrage: ${(await asked()).join()}`);
    await chip('Ben');
    ok((await asked()).length === 0, 'Frage bleibt nach dem Wiederbeleben');
    await chip('Anna');
    const card = await p.locator('.card-q .chip').allTextContents();
    ok(['Dorfbewohner', 'Werwolf', 'Seherin'].every((r) => card.includes(r)) && !card.includes('Bürgermeister'), `Karten: ${card.join(', ')}`);
    await shot(p, 'a02b-vor');
    const ctrl = await box(p, '#controls');
    const first = await box(p, '.card-q .chip');
    ok(first.y + first.height <= ctrl.y, 'Kartenfrage unter dem Falz');
    await p.click('.card-q .chip:has-text("Seherin")');
    await shot(p, 'a02b-nach');
    ok((await asked()).length === 0, 'Frage bleibt nach der Wahl');
    const dead = await p.evaluate(() => JSON.parse(localStorage.getItem('werwolf-game')).dead);
    ok(dead.join() === 'seherin', `tote Rollen: ${dead.join()}`);
    // Weiter ohne Antwort: Bei der Abstimmung kommt die Frage wieder, auch wenn Cem dort gesperrt ist
    await chip('Cem');
    await chip('Dora');
    // Mehrere offen: nur eine Frage, zum zuletzt Gestorbenen
    ok((await asked()).join() === 'Welche Karte hatte Dora? noch 1 offen', `zwei Tote: ${(await asked()).join(' | ')}`);
    await toStep(p, 'Diskussion & Abstimmung');
    ok((await asked()).join() === 'Welche Karte hatte Dora? noch 1 offen', `Frage bei der Abstimmung: ${(await asked()).join(' | ')}`);
    await shot(p, 'a02b-abstimmung');
    // Doppeltipp: Die Chips der nachrückenden Frage sind kurz gesperrt
    await p.waitForSelector('.card-q .chip:enabled'); // Sperre nach der letzten Antwort abwarten
    const locked = await p.evaluate(() => {
      const first = () => document.querySelector('.card-q .chip'); // „Dorfbewohner“
      first().click();
      const all = [...document.querySelectorAll('.card-q .chip')].every((b) => b.disabled);
      first().click();
      return all;
    });
    ok(locked, 'nachrückende Frage sofort antippbar');
    ok((await asked()).join() === 'Welche Karte hatte Cem?', `nächste Frage: ${(await asked()).join(' | ')}`);
    await p.click('.card-q .chip:has-text("Dorfbewohner")');
    ok((await asked()).length === 0, 'Frage bleibt nach „Dorfbewohner“');
    const vote = await p.locator('#track-panel > .chips .chip').allTextContents();
    ok(vote.length === 6, `unter „verurteilt“: ${vote.join(', ')}`); // alle bleiben sichtbar
    const open6 = await p.locator('#track-panel > .chips .chip:enabled').allTextContents();
    ok(open6.join() === 'Ben,Emil,Fritz', `antippbar: ${open6.join(', ')}`); // ohne Nacht-Tote, mit dem wiederbelebten Ben
    const seen = [];
    await p.click('#btn-next');
    for (let i = 0; i < 40 && (await label(p)) !== 'Opfer verkünden'; i++) { seen.push(await label(p)); await advance(p); }
    ok(seen.includes('Werwölfe') && !seen.includes('Seherin'), `Nacht 2: ${seen.join(', ')}`);
    await context.close();
    return { errors, info: 'eine Liste, Kartenfrage, Seherin nicht mehr aufgerufen' };
  },
  // CRIT-A-06, SLOP-GATE-01, SLOP-AUDIT-02, IMP-AUDIT-01: Sonnenscheibe samt Hof berührt keinen Inhalt –
  // und ist auf „Morgen“ auch auf dem Handy zu sehen
  async A06_sonne_frei(browser) {
    const infos = [];
    const errors = [];
    const sun = (p) => p.evaluate(() => {
      const fx = window.__fx;
      const u = fx.skyMat.uniforms;
      const w = innerWidth, h = innerHeight;
      const x = w / 2 + u.uSunX.value * h;
      const y = h * (1 - u.uSunY.value);
      const rad = u.uSunR.value * h * 1.6; // wie sunSpot
      const hits = fx.obstacles().filter((b) => {
        const dx = Math.max(b.left - x, 0, x - b.right), dy = Math.max(b.top - y, 0, y - b.bottom);
        return dx * dx + dy * dy <= rad * rad;
      }).length;
      return { disc: u.uSunDisc.value, hits, x: Math.round(x), y: Math.round(y), r: Math.round(u.uSunR.value * h) };
    });
    // volle Dämmerung festhalten und die Scheibe an- oder ausschalten, dann den Ausschnitt messen
    const lumAt = async (p, c, disc) => {
      await p.evaluate((d) => {
        const fx = window.__fx;
        fx.tweens = fx.tweens.filter((t) => t.key !== 'dawn');
        fx.state.dawn = 1;
        fx.state.sunDisc = d;
        fx.draw();
      }, disc);
      return maxLum(p, { x: c.x - c.r / 2, y: c.y - c.r / 2, width: c.r, height: c.r });
    };
    for (const viewport of [{ width: 390, height: 844 }, { width: 360, height: 640 }, { width: 1920, height: 1080 }]) {
      const { context, page: p, errors: e } = await open(browser, { viewport, setup: { fx: 'voll', mode: 'standard', chosen: { standard: STD } } });
      await p.click('#btn-quick');
      await toStep(p, 'Morgen');
      await p.waitForTimeout(3500); // Tagesbanner und Übergang
      const m = await sun(p);
      await shot(p, `a06-morgen-${viewport.width}`);
      ok(m.disc === 1, `${viewport.width}px „Morgen“: keine Sonnenscheibe (${m.disc})`);
      ok(m.hits === 0, `${viewport.width}px „Morgen“: Scheibe bei ${m.x},${m.y} berührt ${m.hits} Inhalte`);
      const mit = await lumAt(p, m, 1), ohne = await lumAt(p, m, 0);
      ok(mit - ohne > 40, `${viewport.width}px: Scheibe nicht zu sehen (${Math.round(mit)} gegen ${Math.round(ohne)})`);
      await lumAt(p, m, 1);
      // Drehen und zurück (die Scheibe ist sichtbar, die alte Stelle wird also mitgegeben): sie bleibt im Bild
      const inImage = (s, v) => s.disc === 0 || (s.x >= s.r && s.x <= v.width - s.r);
      ok(inImage(m, viewport), `${viewport.width}px: Sonne außerhalb des Bildes (x=${m.x})`);
      for (const v of [{ width: viewport.height, height: viewport.width }, viewport]) {
        await p.setViewportSize(v);
        await p.waitForTimeout(1500);
        const t = await sun(p);
        ok(inImage(t, v), `${viewport.width}px gedreht auf ${v.width}x${v.height}: Sonne bei x=${t.x} außerhalb des Bildes (disc ${t.disc})`);
      }
      // Qualitätswechsel baut die Szene neu auf: Die Sonne muss wieder an ihrer Stelle stehen
      await p.evaluate(() => window.__fx.setQuality('sparsam'));
      await p.waitForTimeout(500);
      const n = await sun(p);
      // die Stelle wird neu gesucht (darf tiefer liegen); sie muss in den neuen Uniforms ankommen
      const want = await p.evaluate(() => ({ x: Math.round(innerWidth / 2 + window.__fx.sun.x * innerHeight), y: Math.round(innerHeight * (1 - window.__fx.sun.y)) }));
      ok(n.disc === 1 && n.hits === 0 && n.x === want.x && n.y === want.y, `${viewport.width}px nach Neuaufbau: Sonne bei ${n.x},${n.y} statt ${want.x},${want.y} (disc ${n.disc})`);
      await p.click('#btn-next');
      await p.waitForTimeout(1500);
      // Gemessen wird, wenn ein Umzug durch ist; zieht die Sonne nach 5 s immer noch um, ist das ein Fehler (Review M2)
      await p.waitForFunction(() => !window.__fx.tweens.some((t) => t.key === 'sunSwap') && window.__fx.state.sunSwap < 0.01, null, { timeout: 5000 }).catch(() => ok(false, `${viewport.width}px: Sonne zieht dauernd um`));
      const r = await sun(p);
      await shot(p, `a06-sonne-${viewport.width}`);
      ok(inImage(r, viewport), `${viewport.width}px: Sonne außerhalb des Bildes (x=${r.x})`);
      ok(r.disc === 0 || r.hits === 0, `${viewport.width}px: Sonnenscheibe bei ${r.x},${r.y} berührt ${r.hits} Inhalte`);
      infos.push(`${viewport.width}px Morgen frei bei ${m.x},${m.y}, Opfer ${r.disc ? `frei bei ${r.x},${r.y}` : 'nur Morgenrot'}`);
      errors.push(...e);
      await context.close();
    }
    return { errors, info: infos.join('; ') };
  },
  // CRIT-A-05, SLOP-GATE-02, SLOP-AUDIT-03, CRIT-B-01: nachts leuchtet keine Auswahl; kein Goldschein um die Spielart
  async A05_kerzen_nachts(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD }, dashboard: true, names: NAMES, started: false } });
    await p.click('#btn-setup');
    const glow = await p.$eval('#modes button.on', (b) => getComputedStyle(b).boxShadow);
    ok(!/28px/.test(glow), `Goldschein um gewählte Spielart: ${glow}`);
    await p.goto(url);
    // sessionStorage leeren, sonst stellt die App nach dem Neuladen wieder die Einrichtung her
    await p.evaluate(() => { sessionStorage.clear(); const s = JSON.parse(localStorage.getItem('werwolf-setup')); s.started = true; localStorage.setItem('werwolf-setup', JSON.stringify(s)); });
    await p.reload();
    await p.click('#btn-quick');
    // gewählter Spieler-Chip: getönt, 2 px Akzentrand, ohne Sprung
    await toStep(p, 'Amor');
    const chip = '#track-panel .chip:has-text("Anna")';
    const plain = await frame(p, chip);
    await p.click(chip);
    const picked = await frame(p, chip);
    const bg = await lum(p, `${chip}`, 'backgroundColor');
    const edge = await lum(p, `${chip}`, 'borderLeftColor');
    ok(bg < 0.05 && picked.border === 2 && edge > 0.2, `gewählter Chip: Fläche ${bg.toFixed(3)}, Rand ${picked.border}px Helligkeit ${edge.toFixed(3)}`);
    ok(picked.x === plain.x && picked.y === plain.y, `gewählter Chip springt: ${plain.x}/${plain.y} → ${picked.x}/${picked.y} px`);
    await toStep(p, 'Hexe');
    const pot = '#track-panel .potion >> nth=0';
    const full = await frame(p, pot);
    await p.click(pot);
    const used = await frame(p, pot);
    ok(used.x === full.x && used.y === full.y, `verbrauchter Trank springt: ${full.x}/${full.y} → ${used.x}/${used.y} px`);
    const lines = await p.$eval('#track-panel .potion[aria-pressed="true"]', (b) => [...b.children].map((c) => getComputedStyle(c).textDecorationLine).concat(getComputedStyle(b).textDecorationLine));
    ok(lines.join() === 'line-through,none,none', `nur der Trankname ist durchgestrichen (${lines.join()})`);
    await shot(p, 'a05-trank');
    await p.click('#btn-menu');
    const seg = await lum(p, '#fx-quality [aria-pressed="true"]', 'backgroundColor');
    const sw = await lum(p, '#cues-toggle', 'backgroundColor');
    await shot(p, 'a05-menu-nacht');
    ok(seg < 0.05 && sw < 0.05, `nachts helle Auswahl: Segment ${seg.toFixed(3)}, Schalter ${sw.toFixed(3)} (Ziel < 0,05)`);
    await context.close();
    // Rollen-Chips („tot“): bleiben bei 1 px Rand
    const d = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD } } });
    await d.page.click('#btn-quick');
    await toStep(d.page, 'Opfer verkünden');
    const role = '#dead-chips .chip >> nth=0';
    const alive = await frame(d.page, role);
    await d.page.click(role);
    const gone = await frame(d.page, role);
    ok(gone.border === 1 && gone.x === alive.x && gone.y === alive.y, `Rollen-Chip „tot“: Rand ${gone.border}px`);
    errors.push(...d.errors);
    await d.context.close();
    return { errors, info: `Segment ${seg.toFixed(3)}, Schalter ${sw.toFixed(3)}, Chip ${bg.toFixed(3)}` };
  },
  // SLOP-GATE-03, CRIT-A-17: der Spiel-Mond ist nachts nicht heller als der Nachttext (#c4b9a2 ≈ 186)
  async A17_mond_gedaempft(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { fx: 'voll', mode: 'standard', chosen: { standard: STD } } });
    await p.click('#btn-quick');
    await toStep(p, 'Seherin');
    await p.waitForTimeout(4000);
    const m = await p.evaluate(() => window.__fx.moon);
    ok(m?.disc, 'keine Mondscheibe: nichts gemessen');
    const v = await maxLum(p, { x: Math.max(0, m.x - m.r), y: Math.max(0, m.y - m.r), width: 2 * m.r, height: 2 * m.r });
    await context.close();
    ok(v < 186, `Mond hellster Punkt ${v.toFixed(0)} ≥ Nachttext 186`);
    return { errors, info: `Mond max ${v.toFixed(0)}` };
  },
  // CRIT-A-08, SLOP-GATE-04, IMP-AUDIT-15: Kopfzeile bleibt einzeilig und ☰ im Seitenrand, auch mit aktivem Ereignis
  async A08_kopfzeile(browser) {
    const infos = [];
    const errors = [];
    for (const viewport of [{ width: 390, height: 844 }, { width: 360, height: 640 }, { width: 320, height: 568 }]) {
      const { context, page: p, errors: e } = await open(browser, { viewport, setup: { mode: 'neumond' } });
      const w = viewport.width;
      await p.click('#btn-quick');
      const before = (await box(p, '.playbar-top')).height;
      const head = () => p.evaluate(() => {
        const top = document.querySelector('.playbar-top');
        const cut = (s) => { const el = document.querySelector(s); return getComputedStyle(el).display !== 'none' && !el.hidden && el.scrollWidth > el.clientWidth + 1; };
        return {
          height: top.getBoundingClientRect().height, over: top.scrollWidth - top.clientWidth,
          right: document.querySelector('#btn-menu').getBoundingClientRect().right,
          gutter: parseFloat(getComputedStyle(document.querySelector('#play')).paddingRight),
          phase: cut('#phase'), mode: cut('#mode-badge'),
          label: document.querySelector('#events-badge').getAttribute('aria-label'),
          size: parseFloat(getComputedStyle(document.querySelector('#phase')).fontSize),
          // Unterkante des Textes: Zähler und Anzeige (gleiche Schrift) stehen auf einer Grundlinie
          base: ['#count', '#events-badge'].map((s) => {
            const t = [...document.querySelector(s).childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
            const range = document.createRange();
            range.selectNodeContents(t);
            return range.getBoundingClientRect().bottom;
          }),
        };
      });
      const check = (h, where) => {
        ok(h.right <= w - h.gutter + 0.5, `${w}px ${where}: ☰ endet bei ${Math.round(h.right)} px (Soll ≤ ${w - h.gutter})`);
        ok(h.over <= 0, `${w}px ${where}: Kopfzeile läuft ${h.over} px über`);
        ok(h.height <= before + 1, `${w}px ${where}: Kopfzeile wächst von ${before} auf ${h.height} px`);
      };
      await toStep(p, 'Ereignis ziehen');
      await p.click('#event-kind button[data-kind="dauerhaft"]');
      await p.click('#btn-event-done');
      await p.click('#btn-next');
      const day = await head();
      await shot(p, `a08-tag-${w}`);
      check(day, 'Tag 2');
      ok(!day.mode, `${w}px: Spielart abgeschnitten („·…“)`);
      await toStep(p, 'Nacht beginnt');
      const night = await head();
      await shot(p, `a08-nacht-${w}`);
      check(night, 'Nacht 3');
      ok(!night.phase, `${w}px: Kapitel abgeschnitten`);
      ok(night.label === '1 Ereignis', `${w}px: Anzeige ohne Namen (${night.label})`);
      const [min, max] = { 390: [28, 28], 360: [25.5, 26.5], 320: [19.5, 20.5] }[w];
      ok(night.size >= min && night.size <= max, `${w}px: Kapitel ${night.size} px (Soll ${min}–${max})`);
      ok(Math.abs(night.base[0] - night.base[1]) <= 1, `${w}px: Anzeige nicht auf der Grundlinie (${night.base.map(Math.round).join(' / ')})`);
      // Nacht 2, 7 und 12 (längere Kapitel, viele Schritte). Kürzen darf das Kapitel nur jenseits von Nacht 2.
      for (const round of [2, 7, 12]) {
        await p.evaluate((r) => { const g = JSON.parse(localStorage.getItem('werwolf-game')); g.round = r; g.index = 0; delete g.stepId; localStorage.setItem('werwolf-game', JSON.stringify(g)); }, round);
        await p.reload();
        await p.click('#btn-resume');
        const h = await head();
        if (round === 2) await shot(p, `a08-nacht2-${w}`);
        check(h, `Nacht ${round}`);
        ok(round !== 2 || !h.phase, `${w}px: „Die zweite Nacht“ abgeschnitten`);
      }
      infos.push(`${w}px Kopf ${before} → ${night.height} px, ☰ bis ${Math.round(night.right)}`);
      errors.push(...e);
      await context.close();
    }
    return { errors, info: infos.join('; ') };
  },
  // CRIT-A-07, SLOP-GATE-20: Nochmal unten erreichbar; gesperrte Schnellaktionen erklärt
  async A07_nochmal_unten(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD } } });
    // mitschreiben, welche Sounds (nicht Schleifen, nicht der stumme Weck-Puffer) wirklich starten
    await p.addInitScript(() => {
      window.__played = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...a) {
        if (!this.loop && this.buffer?.duration > 0.1) window.__played.push(this.buffer.duration);
        return start.apply(this, a);
      };
    });
    await p.reload();
    await p.click('#btn-quick');
    ok(await p.isVisible('#btn-replay'), 'kein Nochmal-Knopf unten');
    const b = await box(p, '#btn-replay');
    ok(b.y > 844 * 0.75, `Nochmal nicht in Daumenreichweite (y=${Math.round(b.y)})`);
    const before = await label(p);
    await p.waitForFunction(() => window.__played.length === 1);
    await p.click('#btn-replay');
    await p.waitForFunction(() => window.__played.length === 2, null, { timeout: 5000 });
    const [first, again] = await p.evaluate(() => window.__played);
    ok(first === again, `Nochmal spielt etwas anderes (${first} s / ${again} s)`);
    ok((await label(p)) === before, 'Nochmal wechselt den Schritt');
    await toStep(p, 'Was ist heute passiert?');
    ok(await p.isDisabled('#btn-replay'), 'Nochmal auf dem Sonderfall-Schritt nicht gesperrt');
    await p.click('#btn-menu');
    ok(await p.isVisible('#quick-note'), 'gesperrte Schnellaktionen ohne Hinweis');
    ok((await p.textContent('#quick-note')) === 'Hier spielen die Fall-Knöpfe den Ton.', 'falscher Hinweis auf dem Sonderfall-Schritt');
    await shot(p, 'a07-menu-sonderfall');
    await context.close();
    return { errors, info: `Nochmal bei y=${Math.round(b.y)}` };
  },
  // Neumond ohne Ereignis-Anzeige: Kapitel nie gekürzt, ☰ im Seitenrand, Spielart ganz oder gar nicht „·…“
  async A08b_kopfzeile_ohne_anzeige(browser) {
    const errors = [];
    const bad = [];
    for (const [w, h] of [[390, 844], [375, 667], [360, 640], [320, 568]]) {
      const { context, page: p, errors: e } = await open(browser, { viewport: { width: w, height: h }, setup: { mode: 'neumond' } });
      await p.click('#btn-quick');
      for (const round of [2, 3, 11, 12]) {
        await p.evaluate((r) => {
          const g = JSON.parse(localStorage.getItem('werwolf-game'));
          g.round = r; g.index = 0; delete g.stepId;
          localStorage.setItem('werwolf-game', JSON.stringify(g));
          sessionStorage.clear();
        }, round);
        await p.reload();
        await p.click('#btn-resume');
        for (const time of ['Nacht', 'Tag']) {
          if (time === 'Tag') await toStep(p, 'Ereignis ziehen');
          const r = await p.evaluate(() => {
            const phase = document.querySelector('#phase');
            const mode = document.querySelector('#mode-badge');
            const shown = getComputedStyle(mode).display !== 'none';
            return {
              title: phase.textContent, cut: phase.scrollWidth - phase.clientWidth,
              right: document.querySelector('#btn-menu').getBoundingClientRect().right,
              gutter: parseFloat(getComputedStyle(document.querySelector('#play')).paddingRight),
              stub: shown && mode.clientWidth < 36, // nur „·…“
              badge: !document.querySelector('#events-badge').hidden,
            };
          });
          const where = `${w}px „${r.title}“`;
          ok(!r.badge, `${where}: unerwartete Ereignis-Anzeige`);
          if (r.cut > 0) bad.push(`${where} um ${r.cut} px gekürzt`);
          if (r.right > w - r.gutter + 0.5) bad.push(`${where}: ☰ endet bei ${Math.round(r.right)}`);
          if (r.stub) bad.push(`${where}: Spielart nur „·…“`);
          if (round === 2) await shot(p, `a08b-${time.toLowerCase()}-${w}`);
        }
      }
      errors.push(...e);
      await context.close();
    }
    ok(!bad.length, bad.join('; '));
    return { errors, info: 'Runden 2/3/11/12, Tag und Nacht, 390/375/360/320' };
  },
  // Chips „Tote Rollen“ bleiben auch auf 320 px in ihrem Rahmen
  async A07b_chips_im_menue(browser) {
    const { context, page: p, errors } = await open(browser, { viewport: { width: 320, height: 568 }, setup: { mode: 'standard', chosen: { standard: STD } } });
    await p.click('#btn-quick');
    await p.click('#btn-menu');
    const over = await p.$$eval('#dead-list label', (els) => els.filter((el) => {
      const chip = el.getBoundingClientRect();
      const cell = el.parentElement.getBoundingClientRect();
      // Chip bleibt in seiner Spalte, Name bleibt im Chip
      return chip.right > cell.right + 0.5 || el.querySelector('.name').getBoundingClientRect().right > chip.right - 2;
    }).map((el) => el.textContent.trim()));
    await p.locator('#dead-list').scrollIntoViewIfNeeded();
    await shot(p, 'a07b-tote-rollen-320');
    ok(!over.length, `über den Rahmen: ${over.join(', ')}`);
    await context.close();
    return { errors, info: 'alle Namen im Rahmen' };
  },
  // Neumond mit Ereignis-Anzeige: Kapitel auch auf schmalen Handys nie gekürzt, ☰ im Seitenrand
  async A08c_kopfzeile_mit_anzeige(browser) {
    const errors = [];
    const bad = [];
    for (const [w, h] of [[360, 640], [340, 640], [320, 568]]) {
      const { context, page: p, errors: e } = await open(browser, { viewport: { width: w, height: h }, setup: { mode: 'neumond' } });
      await p.click('#btn-quick');
      await toStep(p, 'Ereignis ziehen');
      await p.click('#event-kind button[data-kind="dauerhaft"]');
      await p.click('#btn-event-done');
      // drei aktive Ereignisse: die breiteste übliche Anzeige
      await p.evaluate(() => {
        const g = JSON.parse(localStorage.getItem('werwolf-game'));
        const [e] = Object.values(g.events);
        g.events = { 2: e, 3: e, 4: e };
        localStorage.setItem('werwolf-game', JSON.stringify(g));
        sessionStorage.clear();
      });
      for (let round = 1; round <= 13; round++) {
        await p.evaluate((r) => {
          const g = JSON.parse(localStorage.getItem('werwolf-game'));
          g.round = r; g.index = 0; delete g.stepId;
          localStorage.setItem('werwolf-game', JSON.stringify(g));
          sessionStorage.clear();
        }, round);
        await p.reload();
        await p.click('#btn-resume');
        for (const time of ['Nacht', 'Tag']) {
          if (time === 'Tag') for (let i = 0; i < 30 && await p.evaluate(() => document.body.classList.contains('night')); i++) await advance(p);
          const r = await p.evaluate(() => {
            const phase = document.querySelector('#phase');
            return {
              title: phase.textContent, cut: phase.scrollWidth - phase.clientWidth,
              right: document.querySelector('#btn-menu').getBoundingClientRect().right,
              gutter: parseFloat(getComputedStyle(document.querySelector('#play')).paddingRight),
              badge: !document.querySelector('#events-badge').hidden,
              night: document.body.classList.contains('night'),
            };
          });
          const where = `${w}px „${r.title}“`;
          ok(r.badge, `${where}: Ereignis-Anzeige fehlt`);
          ok((await p.getAttribute('#events-badge', 'aria-label')) === '3 Ereignisse', `${where}: nicht drei Ereignisse`);
          ok(r.night === (time === 'Nacht'), `${where}: ${time} nicht erreicht`);
          if (r.cut > 0) bad.push(`${where} um ${r.cut} px gekürzt`);
          if (r.right > w - r.gutter + 0.5) bad.push(`${where}: ☰ endet bei ${Math.round(r.right)}`);
          if (round === 12) await shot(p, `a08c-${time.toLowerCase()}-${w}`);
        }
      }
      errors.push(...e);
      await context.close();
    }
    ok(!bad.length, bad.join('; '));
    return { errors, info: 'Runden 1–13, Tag und Nacht, 360/340/320' };
  },
  // CRIT-A-13/14/22, SLOP-GATE-06/08/15/16/18, SLOP-AUDIT-06/10: Spielende verständlich, eine Hauptaktion
  async A13_spielende(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD } } });
    await p.click('#btn-quick');
    await p.click('#btn-menu');
    const closeFont = await p.$eval('#btn-close', (b) => getComputedStyle(b).fontFamily);
    ok(!/Grenze/.test(closeFont), `Gotisch auf Dialogknopf „Zurück zum Spiel“: ${closeFont}`);
    await p.click('#btn-end-open');
    const keep = await p.$eval('#end-dialog [data-close]:not(.icon)', (b) => getComputedStyle(b).borderTopWidth);
    ok(keep !== '2px', '„Weiterspielen“ stärker betont als die Sieger-Wahl');
    await p.click('#winners button:has-text("Dorf gewinnt")');
    ok(!(await p.isVisible('#confirm')), 'Rückfrage beim Sieger, obwohl das Ende umkehrbar ist');
    await p.waitForFunction(() => document.getElementById('phase').textContent === 'Spielende');
    const unend = (await p.textContent('#btn-unend')).trim();
    ok(unend === 'Zurück ins Spiel', `Zurück-ins-Spiel-Knopf ohne sichtbaren Text („${unend}“)`);
    ok((await p.locator('#end-recap small').count()) === 0, 'Hinweis auf „Zurück ins Spiel“ doppelt');
    const again = await box(p, '#btn-again');
    ok(again.height <= 80, `„Neu einrichten“ bricht um (${again.height} px)`);
    await shot(p, 'a13-ende');
    for (const [width, height] of [[360, 640], [320, 568], [667, 375], [844, 390], [390, 844]]) {
      await p.setViewportSize({ width, height });
      await shot(p, `a13-ende-${width}`);
      const bad = await p.$$eval('#end-controls button', (els) => els.map((el) => {
        const r = el.getBoundingClientRect();
        return el.scrollWidth > el.clientWidth || r.right > innerWidth || r.height > 84 ? `${el.textContent.trim()} ${Math.round(r.width)}×${Math.round(r.height)}` : '';
      }).filter(Boolean));
      ok(!bad.length, `${width}px: Knöpfe unten passen nicht: ${bad.join(', ')}`);
      // Der Siegername ist ohne Scrollen lesbar: alle vier Ecken des Textes im Bild und unverdeckt
      const seen = await p.evaluate(() => {
        for (const id of ['step-label', 'end-recap']) {
          const walk = document.createTreeWalker(document.getElementById(id), NodeFilter.SHOW_TEXT);
          for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            const i = n.textContent.indexOf('Dorf gewinnt');
            if (i < 0) continue;
            const range = document.createRange();
            range.setStart(n, i);
            range.setEnd(n, i + 'Dorf gewinnt'.length);
            const r = range.getBoundingClientRect();
            const hit = [[r.left + 1, r.top + 2], [r.right - 1, r.top + 2], [r.left + 1, r.bottom - 2], [r.right - 1, r.bottom - 2]]
              .every(([x, y]) => n.parentElement.contains(document.elementFromPoint(x, y)));
            if (hit) return id;
          }
        }
        return '';
      });
      ok(seen, `${width}×${height}: Siegername nicht sichtbar`);
    }
    await p.click('#btn-again');
    await p.click('#btn-wiz-back');
    const resumePrimary = await p.$eval('#btn-resume', (b) => b.classList.contains('primary'));
    ok(!resumePrimary, '„Letztes Spiel ansehen“ ist der goldene Hauptknopf');
    await context.close();
    return { errors, info: `Neu einrichten ${again.height} px hoch` };
  },
  // Niedrige Bildschirme: Das Namensband der Sieger-Karte ist ganz zu sehen oder gar nicht, nie halb
  async A13b_siegerkarte(browser) {
    const errors = [];
    const bad = [];
    const infos = [];
    for (const [w, h] of [[320, 568], [360, 640], [667, 375], [390, 844]]) {
      const { context, page: p, errors: e } = await open(browser, { viewport: { width: w, height: h }, setup: { mode: 'neumond', chosen: { neumond: ['werwolf', 'amor', 'floetenspieler'] } } });
      await p.click('#btn-quick');
      await p.click('#btn-menu');
      await p.click('#btn-end-open');
      const count = await p.locator('#winners button').count();
      await p.click('#end-dialog [data-close].icon');
      await p.click('#btn-close');
      for (let i = 0; i < count; i++) {
        await p.click('#btn-menu');
        await p.click('#btn-end-open');
        await p.locator('#winners button').nth(i).click();
        await shot(p, `a13b-${w}-${i}`);
        const r = await p.evaluate(() => {
          const label = document.getElementById('step-label');
          const l = label.getBoundingClientRect();
          const c = document.querySelector('#step-card .card-front').getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(label);
          const t = range.getBoundingClientRect();
          return {
            name: label.textContent.replace(/\u00ad/g, ''), hidden: l.width <= 1,
            inside: t.top >= c.top + 4 && t.bottom <= c.bottom - 4 && t.left >= c.left + 4 && t.right <= c.right - 4 && label.scrollWidth <= label.clientWidth + 1,
          };
        });
        if (!r.hidden && !r.inside) bad.push(`${w}×${h} „${r.name}“ angeschnitten`);
        if (i === 0) infos.push(`${w}×${h} ${r.hidden ? 'ohne Band' : 'mit Band'}`);
        await p.click('#btn-unend');
      }
      errors.push(...e);
      await context.close();
    }
    ok(!bad.length, bad.join('; '));
    return { errors, info: infos.join(', ') };
  },
  // CRIT-A-12: ein Tot-Stil; CRIT-A-09, PLAYTEST-08: Hausregel streicht nichts öffentlich, Erzähler bekommt „zum Schein“
  async A12_tot_einheitlich(browser) {
    const style = (p, sel) => p.$eval(sel, (el) => { const s = getComputedStyle(el); return `${s.borderTopColor}|${s.textDecorationLine.includes('line-through')}`; });
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD } } });
    await p.click('#btn-quick');
    await toStep(p, 'Opfer verkünden');
    await p.click('#dead-chips button[data-role="seherin"]');
    const chip = await style(p, '#dead-chips button[data-role="seherin"]');
    await p.click('#btn-menu');
    const menu = await style(p, '#dead-list label:has(input:checked)');
    await p.click('#btn-close');
    await context.close();
    ok(chip === menu, `Tot-Stil verschieden: Chip ${chip}, Menü ${menu}`);
    // TV mit Hausregel: Ablaufliste streicht nicht; Handy: Erzähler-Hinweis
    const infos = [];
    for (const viewport of [{ width: 1920, height: 1080 }, { width: 390, height: 844 }]) {
      const t = await open(browser, { viewport, setup: { mode: 'standard', chosen: { standard: STD } } });
      await t.page.click('#btn-quick');
      await t.page.click('#btn-menu');
      await t.page.click('#calldead-row'); // Hausregel „Tote trotzdem aufrufen“
      await t.page.click('#btn-close');
      await toStep(t.page, 'Opfer verkünden');
      ok(!(await t.page.isVisible('#dead-chips')), 'Hausregel: Rollen-Chips auf der Bühne');
      await t.page.click('#btn-menu');
      await t.page.check('#dead-list input[value="seherin"]');
      await t.page.click('#btn-close');
      await t.page.click('#btn-next');
      await toStep(t.page, 'Seherin');
      await shot(t.page, `a12-hausregel-${viewport.width}`);
      if (viewport.width > 900) {
        const struck = await t.page.$$eval('#round-list li', (els) => els.filter((el) => getComputedStyle(el).textDecorationLine.includes('line-through')).length);
        ok(struck === 0, `Hausregel: ${struck} gestrichene Rolle(n) in der Ablaufliste`);
        ok(!(await t.page.isVisible('#step-sham')), 'Erzähler-Hinweis auf dem TV sichtbar');
      } else {
        ok(await t.page.isVisible('#step-sham'), 'kein „zum Schein“-Hinweis für den Erzähler');
      }
      await t.context.close();
      infos.push(`${viewport.width}px ok`);
    }
    return { errors, info: infos.join(', ') };
  },
  // 5.1-Review: Der Verlauf im Menü nennt keine Rolle lebender Spieler (Tote dürfen genannt werden)
  async A12b_verlauf_ohne_lebende_rollen(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD }, dashboard: true, names: NAMES } });
    await p.click('#btn-quick');
    await p.click('#btn-menu');
    await p.click('#players-summary button');
    await p.locator('#players-list select').nth(0).selectOption('seherin');
    await p.locator('#players-list select').nth(1).selectOption('hexe');
    await p.locator('#players-list input[type="checkbox"]').nth(1).click(); // Ben stirbt
    await shot(p, 'a12b-spieler');
    await p.click('#players-dialog [data-close]');
    const log = async () => (await p.textContent('#log-list')) + ' | ' + (await p.textContent('#btn-undo'));
    let text = await log();
    ok(!/Anna[^|]*Seherin/.test(text), `Verlauf verrät die Rolle der lebenden Anna: ${text}`);
    ok(/Ben \(Hexe\) ist tot/.test(text) && /Ben ist Hexe/.test(text), `Rolle des Toten fehlt: ${text}`);
    await p.locator('#log-list').scrollIntoViewIfNeeded();
    await shot(p, 'a12b-verlauf');
    await p.click('#btn-undo'); // Ben lebt wieder
    text = await log();
    ok(!/Seherin|Hexe(?!:)/.test(text), `nach „Rückgängig“ stehen Rollen offen: ${text}`);
    await context.close();
    return { errors, info: 'nur Tote mit Rolle' };
  },
  // Hausregel (Karten bleiben verdeckt): Die Bühne zeigt beim Opfer keine toten Rollen, auch nicht mit Spielerliste
  async A12c_hausregel_buehne(browser) {
    const errors = [];
    for (const dashboard of [false, true]) {
      const t = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD }, dashboard, names: dashboard ? NAMES : [], callDead: true } });
      const p = t.page;
      await p.click('#btn-quick');
      if (dashboard) await giveRoles(p, ['seherin', 'hexe']);
      await p.click('#btn-menu');
      await p.check('#dead-list input[value="jaeger"]');
      await p.click('#btn-close');
      await toStep(p, 'Opfer verkünden');
      if (dashboard) await p.click('#track-panel .chip:has-text("Anna")');
      await shot(p, `a12c-buehne-${dashboard ? 'spieler' : 'ohne'}`);
      const stage = await p.$eval('.stage', (el) => el.innerText);
      ok(!/Seherin|Welche Karte/.test(stage), `Bühne zeigt Rollen (${dashboard ? 'mit' : 'ohne'} Spielerliste): ${stage.replace(/\s+/g, ' ').slice(0, 160)}`);
      ok(!(await p.isVisible('#dead-chips')), 'Rollen-Chips trotz Hausregel');
      if (dashboard) ok((await p.getAttribute('#track-panel .chip:has-text("Anna")', 'aria-pressed')) === 'true', 'Tod nicht markiert');
      errors.push(...t.errors);
      await t.context.close();
    }
    return { errors, info: 'ohne und mit Spielerliste verdeckt' };
  },
  // Hausregel: Fall-Knöpfe und Menü-Chronik verraten den Tod einer Sonderrolle nicht
  async A12d_hausregel_faelle_chronik(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD }, callDead: true } });
    await p.click('#btn-quick');
    await toStep(p, 'Was ist heute passiert?');
    const cases = () => p.$$eval('#cases button', (els) => els.map((e) => e.textContent.trim()).join('|'));
    const before = await cases();
    ok(/Jäger schießt/.test(before), `Fall-Knöpfe: ${before}`);
    await p.click('#btn-menu');
    await p.check('#dead-list input[value="jaeger"]');
    await p.click('#btn-close');
    const after = await cases();
    ok(after === before, `Fall-Knöpfe nach Jäger-Tod: ${after} statt ${before}`);
    await p.click('#btn-menu');
    await p.click('#btn-chronicle');
    const chron = await p.textContent('#chronicle-body');
    ok(/Jemand stirbt/.test(chron) && !/Jäger/.test(chron), `Chronik nennt die Rolle: ${chron}`);
    await shot(p, 'a12d-chronik');
    await p.click('#chronicle-dialog [data-close]');
    await p.click('#btn-menu').catch(() => {});
    if (!(await p.isVisible('#btn-end-open'))) await p.click('#btn-menu');
    await p.click('#btn-end-open');
    await p.click('#winners button >> nth=0');
    await p.waitForFunction(() => document.getElementById('phase').textContent === 'Spielende');
    const end = await p.textContent('#end-chronicle');
    ok(/Jäger stirbt/.test(end), `Chronik am Spielende ohne Rolle: ${end}`);
    await context.close();
    return { errors, info: 'Fälle bleiben, Chronik erst am Ende mit Rolle' };
  },
  // SLOP-GATE-09, SLOP-AUDIT-08, CRIT-A-23: Symbol und Text mit Abstand; SLOP-GATE-11, CRIT-A-18: Aufklapp-Zeichen
  async A23_icon_abstand(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'neumond' } });
    await p.click('#btn-quick');
    await p.click('#btn-menu');
    await p.click('#btn-end-open');
    const gap = await p.$eval('#winners button', (b) => { const s = getComputedStyle(b); return `${s.display}|${s.columnGap}`; });
    ok(gap === 'flex|8px', `Sieger-Knopf ohne Abstand zwischen Symbol und Text (${gap})`);
    await p.click('#end-dialog [data-close]:not(.icon)');
    await p.click('#btn-close');
    await toStep(p, 'Ereignis ziehen');
    const mark = await p.$eval('#event-help summary', (s) => getComputedStyle(s, '::before').borderRightStyle);
    await shot(p, 'a23-ereignis');
    await context.close();
    ok(mark === 'solid', 'Ereignis-Hilfe ohne Aufklapp-Zeichen');
    return { errors, info: 'Abstand 8px, Aufklapp-Zeichen da' };
  },
  // CRIT-A-16, IMP-AUDIT-10, SLOP-GATE-21, SLOP-GATE-13, CRIT-A-10, SLOP-AUDIT-11, CRIT-A-30
  async A16_layouts(browser) {
    const fails = [];
    const play = async (viewport, setup = {}) => {
      const o = await open(browser, { viewport, setup: { mode: 'standard', chosen: { standard: STD }, ...setup } });
      await o.page.click('#btn-quick');
      return o;
    };
    // Handy quer: Menü-Spalten passen ins Blatt
    let o = await play({ width: 844, height: 390 });
    await o.page.click('#btn-menu');
    const cut = await o.page.evaluate(() => {
      const m = document.getElementById('menu').getBoundingClientRect();
      return [...document.querySelectorAll('#dead-list label')].filter((l) => l.getBoundingClientRect().right > m.right + 1).length;
    });
    if (cut) fails.push(`quer: ${cut} Menü-Kästchen abgeschnitten`);
    await shot(o.page, 'a16-quer-menu');
    await o.context.close();
    // Tablet hochkant: große Karte, größerer Tipp
    o = await play({ width: 820, height: 1180 });
    const card = await box(o.page, '#step-card');
    const cue = await o.page.$eval('#step-cue', (e) => parseFloat(getComputedStyle(e).fontSize));
    if (card.height < 430) fails.push(`Tablet: Karte nur ${Math.round(card.height)} px hoch`);
    if (cue < 20) fails.push(`Tablet: Tipp nur ${cue} px`);
    await o.context.close();
    // Desktop: Tipp nicht kleiner als Vorschau; Fallkarten nicht breiter als 520 px
    o = await play({ width: 1920, height: 1080 });
    const [c, n] = await o.page.evaluate(() => ['#step-cue', '#up-next'].map((s) => parseFloat(getComputedStyle(document.querySelector(s)).fontSize)));
    if (c < n) fails.push(`Desktop: Tipp ${c} px kleiner als „Als Nächstes“ ${n} px`);
    await toStep(o.page, 'Was ist heute passiert?');
    const cases = await box(o.page, '#cases');
    if (cases.width > 530) fails.push(`Desktop: Fallkarten ${Math.round(cases.width)} px breit`);
    await o.context.close();
    // Desktop, 1 und 3 Fälle: letzter Knopf in voller Breite der Gruppe; die Gruppe steht rechts neben der stehenden Karte
    // (Polish F3: breit und quer legt sich die Karte nicht hin, früher Gruppe mittig unter der liegenden Karte)
    for (const [chosen, n] of [[['werwolf', 'jaeger'], 1], [['werwolf', 'jaeger', 'suendenbock', 'dorfdepp'], 3]]) {
      for (const viewport of [{ width: 1920, height: 1080 }, { width: 1024, height: 768 }]) {
        o = await play(viewport, { mode: 'neumond', chosen: { neumond: chosen } });
        await toStep(o.page, 'Was ist heute passiert?');
        await o.page.waitForTimeout(900);
        const c = await box(o.page, '#step-card');
        const g = await box(o.page, '#cases');
        const all = await o.page.$$eval('#cases button', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, width: r.width }; }));
        const last = all[all.length - 1];
        if (all.length !== n) fails.push(`${n} Fälle erwartet, ${all.length} da`);
        else if (Math.abs(last.x - g.x) > 4 || Math.abs(last.width - g.width) > 4) fails.push(`${viewport.width}, ${n} Fälle: letzter Knopf ${Math.round(last.width)} von ${Math.round(g.width)} px`);
        else if (viewport.width >= 1200 && g.x < c.x + c.width) fails.push(`${viewport.width}, ${n} Fälle: Gruppe nicht rechts der Karte (x ${Math.round(g.x)} < ${Math.round(c.x + c.width)})`);
        else if (viewport.width < 1200 && (Math.abs(g.x + g.width / 2 - (c.x + c.width / 2)) > 4 || Math.abs(g.width - c.width) > 4)) fails.push(`${viewport.width}, ${n} Fälle: Gruppe nicht mittig unter der liegenden Karte`);
        await shot(o.page, `a16-faelle-${n}-${viewport.width}`);
        await o.context.close();
      }
    }
    // Review I2: Schmaler Desktop (1024×768), alle vier Fälle: Die rechte Spalte wäre nur ~300 px breit. Dort bleibt die
    // liegende Karte, alle Fälle und „Als Nächstes“ stehen ohne Scrollen im Bild (nichts unter der Maske)
    for (const viewport of [{ width: 1024, height: 768 }, { width: 1180, height: 820 }, { width: 1280, height: 720 }]) {
      o = await play(viewport, { mode: 'neumond', chosen: { neumond: ['werwolf', 'jaeger', 'suendenbock', 'dorfdepp', 'alter'] } });
      await toStep(o.page, 'Was ist heute passiert?');
      await settled(o.page);
      const r = await o.page.evaluate(() => {
        const st = document.querySelector('#play .stage').getBoundingClientRect();
        const last = [...document.querySelectorAll('#cases button')].pop().getBoundingClientRect();
        const next = document.getElementById('up-next').getBoundingClientRect();
        const masked = [...document.querySelectorAll('#play .more-below')].length;
        return { n: document.querySelectorAll('#cases button').length, cut: Math.round(Math.max(last.bottom, next.bottom) - st.bottom), masked };
      });
      if (r.n !== 4) fails.push(`${viewport.width}: ${r.n} Fälle statt 4`);
      else if (r.cut > 0 || r.masked) fails.push(`${viewport.width}×${viewport.height}, 4 Fälle: ${r.cut} px unter dem Bühnenrand${r.masked ? ', Maske' : ''}`);
      await shot(o.page, `a16-vier-faelle-${viewport.width}`);
      await o.context.close();
    }
    // Spielende am Handy: Medaillon rund
    o = await play({ width: 390, height: 844 });
    await o.page.click('#btn-menu');
    await o.page.click('#btn-end-open');
    await o.page.click('#winners button >> nth=0');
    await o.page.waitForFunction(() => document.getElementById('phase').textContent === 'Spielende');
    await o.page.waitForTimeout(900); // Kartendrehung abwarten, sonst wird die gedrehte Breite gemessen
    const med = await box(o.page, '#step-icon');
    await shot(o.page, 'a16-ende');
    if (Math.abs(med.width / med.height - 1) > 0.05) fails.push(`Spielende: Medaillon ${Math.round(med.width)}×${Math.round(med.height)}`);
    await o.context.close();
    // TV: Titelblock breiter
    o = await open(browser, { viewport: { width: 1920, height: 1080 } });
    const actions = await box(o.page, '.title-actions');
    if (actions.width < 700) fails.push(`TV: Titelblock nur ${Math.round(actions.width)} px`);
    await o.context.close();
    ok(fails.length === 0, fails.join(' · '));
    return { errors: [], info: 'quer, Tablet, Desktop, Spielende, TV ok' };
  },
  // 5.11-Review: Der Abstimmungs-Tipp passt am Handy auf die Bühne (Tag 2, alle Neumond-Rollen, mit und ohne Hausregel)
  async A16b_abstimmung_passt(browser) {
    const errors = [];
    const fails = [];
    const infos = [];
    for (const callDead of [false, true]) {
      for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
        const o = await open(browser, { viewport, setup: { mode: 'neumond', callDead } });
        const p = o.page;
        const all = await p.evaluate(async () => (await import('./js/roles.js')).rolesForMode('neumond').map((r) => r.id));
        await p.evaluate((ids) => {
          const s = JSON.parse(localStorage.getItem('werwolf-setup'));
          localStorage.setItem('werwolf-setup', JSON.stringify({ ...s, chosen: { neumond: ids } }));
        }, all);
        await p.reload();
        await p.click('#btn-quick');
        await toStep(p, 'Diskussion & Abstimmung');
        await advance(p);
        await toStep(p, 'Diskussion & Abstimmung');
        await settled(p);
        const hidden = await p.$eval('#play .stage-text', (e) => e.scrollHeight - e.clientHeight);
        const name = `${viewport.width}x${viewport.height}${callDead ? ' Hausregel' : ''}`;
        infos.push(`${name}: ${hidden}`);
        if (hidden > 0) fails.push(`${name}: ${hidden} px verdeckt`);
        await shot(p, `a16b-${viewport.width}-${callDead ? 'haus' : 'normal'}`);
        errors.push(...o.errors);
        await o.context.close();
      }
    }
    ok(fails.length === 0, fails.join(' · '));
    return { errors, info: infos.join(', ') };
  },
  // PLAYTEST-13, SLOP-AUDIT-12, CRIT-A-24, SLOP-GATE-19, SLOP-GATE-12
  async A13c_titel_einrichtung(browser) {
    const fails = [];
    for (const viewport of [{ width: 390, height: 844 }, { width: 820, height: 1180 }, { width: 1920, height: 1080 }, { width: 1280, height: 720 }]) {
      const o = await open(browser, { viewport, setup: { started: false } });
      const over = await o.page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight);
      if (over > 1) fails.push(`${viewport.width}px Titel: ${over} px Leer-Scroll`);
      await o.page.click('#btn-setup');
      const nav = await box(o.page, '.wiz-nav');
      const navBottom = nav.y + nav.height;
      if (viewport.width < 900 && Math.abs(navBottom - viewport.height) > 1) fails.push(`${viewport.width}px: Leiste endet ${Math.round(viewport.height - navBottom)} px über dem Rand`);
      if (viewport.width >= 900) {
        const modes = await box(o.page, '#modes');
        const gap = nav.y - (modes.y + modes.height);
        if (gap > 120) fails.push(`Desktop: ${Math.round(gap)} px Leere zwischen Spielart und Weiter`);
      }
      const hz = await o.page.$eval('#horizon', (h) => parseFloat(getComputedStyle(h).opacity));
      if (hz > 0.7) fails.push(`${viewport.width}px: Horizont in der Einrichtung ungedimmt (${hz})`);
      // Buchdeckel-Rahmen: die Unterkante liegt über der Leiste und bleibt sichtbar
      if (viewport.width < 900) {
        await settled(o.page);
        const clip = { x: 100, y: viewport.height - 14, width: 100, height: 14 };
        const framed = await o.page.screenshot({ clip });
        const off = await o.page.addStyleTag({ content: 'body::after { display: none !important; }' });
        if (framed.equals(await o.page.screenshot({ clip }))) fails.push(`${viewport.width}px: untere Rahmenlinie verdeckt`);
        await off.evaluate((e) => e.remove());
      }
      // lange Rollenliste: Weiter bleibt ohne Scrollen erreichbar
      await o.page.click('#modes button[data-mode="neumond"]');
      await o.page.click('#btn-wiz-next');
      const next = await box(o.page, '#btn-wiz-next');
      if (next.y + next.height > viewport.height + 1) fails.push(`${viewport.width}px Rollen: Weiter erst nach Scrollen sichtbar`);
      const tabs = await o.page.$$eval('.wiz-dots button', (els) => new Set(els.map((e) => e.scrollHeight)).size + '|' + Math.max(...els.map((e) => e.getBoundingClientRect().height)));
      if (viewport.width < 900 && parseFloat(tabs.split("|")[1]) > 60) fails.push(`${viewport.width}px: Schritt-Reiter zweizeilig (${tabs})`);
      await shot(o.page, `a13c-wiz-${viewport.width}`);
      await o.context.close();
    }
    // Titel mit gespeichertem Spiel: auch kein Leer-Scroll
    for (const viewport of [{ width: 320, height: 568 }, { width: 375, height: 667 }, { width: 390, height: 844 }, { width: 1280, height: 720 }]) {
      const o = await open(browser, { viewport });
      await o.page.click('#btn-quick');
      await o.page.reload();
      await o.page.waitForSelector('#btn-resume');
      const over = await o.page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight);
      if (over > 1) fails.push(`${viewport.width}x${viewport.height} Titel mit Spielstand: ${over} px Scroll`);
      await shot(o.page, `a13c-titel-spielstand-${viewport.width}`);
      await o.context.close();
    }
    ok(fails.length === 0, fails.join(' · '));
    return { errors: [], info: 'kein Leer-Scroll, Leiste am Rand, Rahmen sichtbar, Desktop dicht' };
  },
  // SLOP-GATE-07, IMP-AUDIT-16: am Tag ein Goldton (Weiter = Akzent)
  async A07c_ein_goldton(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD } } });
    await p.click('#btn-quick');
    await toStep(p, 'Opfer verkünden');
    await settled(p); // Farbübergang Nacht → Tag abwarten
    const [bg, accent] = await p.evaluate(() => {
      const probe = document.createElement('i');
      probe.style.color = 'var(--accent)';
      document.body.append(probe);
      const a = getComputedStyle(probe).color;
      probe.remove();
      return [getComputedStyle(document.getElementById('btn-next')).backgroundColor, a];
    });
    await context.close();
    ok(bg === accent, `Tag: Weiter ${bg}, Akzent ${accent}`);
    return { errors, info: bg };
  },
  // SLOP-AUDIT-07: ein Lichtkreis, kein CSS-Sonnenaufgang über WebGL; CRIT-B-02, PLAYTEST-12, IMP-AUDIT-13: keine Preload-Warnung
  async A07d_lichtschichten(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { fx: 'voll', mode: 'standard', chosen: { standard: STD } } });
    const warnings = [];
    p.on('console', (m) => { if (m.type() === 'warning' && /preload/i.test(m.text())) warnings.push(m.text()); });
    await p.reload();
    await p.click('#btn-quick');
    await toStep(p, 'Opfer verkünden');
    await p.waitForTimeout(4000);
    const r = await p.evaluate(() => ({
      gradients: (getComputedStyle(document.querySelector('#step-card .card-front')).backgroundImage.match(/gradient\(/g) ?? []).length,
      figure: getComputedStyle(document.querySelector('#step-icon svg.figure')).filter,
      sunrise: getComputedStyle(document.getElementById('play'), '::before').display,
      preload: !!document.querySelector('link[rel="preload"][href*="sprite.svg"]'),
    }));
    await context.close();
    ok(r.gradients === 1, `Karte mit ${r.gradients} Verläufen (Radial-Schein doppelt)`);
    ok(r.figure === 'none', `Figur mit eigenem Schein: ${r.figure}`);
    ok(r.sunrise === 'none', 'CSS-Sonnenaufgang liegt über der Effekt-Ebene');
    ok(!r.preload && warnings.length === 0, `Sprite-Preload: ${warnings[0] ?? 'Link vorhanden'}`);
    return { errors, info: 'ein Lichtkreis, keine Preload-Warnung' };
  },
  // SLOP-GATE-14, SLOP-AUDIT-09, CRIT-A-25, CRIT-A-20
  async A25_texte(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD }, started: false } });
    await p.click('#btn-setup');
    const notes = await p.locator('.wiz-step[data-step="3"] > p.note').count();
    ok(notes === 0, `Einrichtung Schritt 3: ${notes} wiederholender Absatz`);
    // SLOP-GATE-16: jede Ereignis-Stufe passt in eine Zeile, auch auf dem kleinsten Handy
    await p.click('.wiz-dots button[data-goto="1"]');
    await p.click('#modes button[data-mode="neumond"]');
    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      // nowrap verhindert den Umbruch; dann darf aber kein Text über den Knopf hinausragen
      const over = await p.$$eval('#event-every button', (els) => els.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
      ok(over.length === 0, `${width}px: Ereignis-Stufe läuft über den Knopf: ${over.join(', ')}`);
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(url);
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('werwolf-setup')); s.started = true; localStorage.setItem('werwolf-setup', JSON.stringify(s)); sessionStorage.clear(); });
    await p.reload();
    await p.click('#btn-quick');
    await toStep(p, 'Opfer verkünden');
    await p.click('#dead-chips button[data-role="seherin"]');
    const phase = await p.evaluate(() => JSON.parse(localStorage.getItem('werwolf-game')).chronicle.deaths.find((d) => d.roleId === 'seherin')?.phase);
    ok(phase === 'night', `Nachtopfer in der Chronik als „${phase}“ gebucht`);
    await toStep(p, 'Was ist heute passiert?');
    const small = await p.$eval('#cases button small', (s) => parseFloat(getComputedStyle(s).fontSize));
    ok(small >= 14, `Fall-Hinweis nur ${small} px`);
    const heading = (await p.textContent('#menu-sounds-title')).trim();
    // alles Sichtbare und Versteckte der Seite: Aktionen heißen „Ton“, Einstellungen und Sammlungen „Klang“
    const mixed = await p.evaluate(() => document.body.textContent.match(/[^.\n]{0,30}Sound[^.\n]{0,30}|Jeden Morgen/g) ?? []);
    ok(mixed.length === 0, `gemischte Begriffe: ${mixed.join(' | ')}`);
    await context.close();
    ok(!/Sound/.test(heading), `Begriff gemischt: „${heading}“`);
    return { errors, info: `Fall-Hinweis ${small} px` };
  },
  // Polish 8.2 F1: Jede Antwort auf die Kartenfrage hinterlässt eine Spur am toten Chip, auch „Dorfbewohner“;
  // die Frage blendet weich aus. Lebende bleiben ohne Unterzeile (Verdeckt-Regel 5.8).
  async P1_kartenantwort_spur(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD }, dashboard: true, names: NAMES } });
    await p.click('#btn-quick');
    await toStep(p, 'Opfer verkünden');
    const chip = (n) => p.click(`#track-panel > .chips .chip:has-text("${n}")`);
    const notes = () => p.$$eval('#track-panel > .chips .chip', (cs) => cs.map((c) => `${c.firstChild.textContent}:${c.querySelector('small')?.textContent ?? ''}`));
    await chip('Anna');
    await p.click('.card-q .chip:has-text("Dorfbewohner")');
    // gleich nach dem Tipp: Frage noch da, aber am Ausblenden und nicht mehr antippbar
    const leaving = await p.evaluate(() => {
      const q = document.querySelector('.card-q');
      if (!q) return 'weg';
      if (!q.classList.contains('leaving')) return 'steht ohne .leaving';
      const fading = q.getAnimations().some((a) => a.playState === 'running');
      return `${fading ? 'blendet' : 'steht'}${q.inert ? ',inert' : ''}`;
    });
    ok(leaving === 'blendet,inert', `Frage nach der Antwort: ${leaving} (erwartet: blendet weich aus)`);
    await p.waitForFunction(() => !document.querySelector('.card-q'), null, { timeout: 2000 });
    ok((await notes()).includes('Anna:Dorfbewohner'), `keine Spur nach „Dorfbewohner“: ${(await notes()).join(', ')}`);
    await chip('Ben');
    await p.waitForSelector('.card-q .chip:enabled');
    await p.click('.card-q .chip:has-text("Werwolf")');
    await p.waitForFunction(() => !document.querySelector('.card-q'), null, { timeout: 2000 });
    const all = await notes();
    ok(all.includes('Ben:Werwolf'), `Werwolf ohne Spur: ${all.join(', ')}`);
    const living = all.filter((n) => !/^(Anna|Ben):/.test(n) && !n.endsWith(':'));
    ok(living.length === 0, `Lebende mit Unterzeile: ${living.join(', ')}`);
    await shot(p, 'p1-spur');
    await context.close();
    return { errors, info: all.filter((n) => !n.endsWith(':')).join(', ') };
  },
  // Polish 8.2 F2: Reicht die Bühne unter die Steuerleiste, ist das zu sehen (Ausblend-Maske am unteren Rand),
  // und der Erzähltipp lässt sich ganz hervorscrollen. Passt alles, liegt keine Maske über dem Text.
  async P2_tipp_erreichbar(browser) {
    const errors = [];
    const infos = [];
    for (const viewport of [{ width: 390, height: 844 }, { width: 360, height: 640 }]) {
      const t = await open(browser, { viewport, setup: { mode: 'standard', chosen: { standard: STD }, dashboard: true, names: [...NAMES, 'Greta', 'Hans'] } });
      const p = t.page;
      await p.click('#btn-quick');
      await toStep(p, 'Hexe');
      await settled(p);
      const measure = () => p.evaluate(() => {
        const st = document.querySelector('#play .stage');
        const s = st.getBoundingClientRect();
        const c = document.getElementById('step-cue').getBoundingClientRect();
        const n = document.getElementById('up-next').getBoundingClientRect();
        const m = getComputedStyle(st);
        const mask = (m.maskImage || m.webkitMaskImage || 'none') !== 'none';
        return { below: Math.round(st.scrollHeight - st.clientHeight - st.scrollTop), cut: Math.round(Math.max(c.bottom, n.bottom) - s.bottom), mask };
      });
      const hexe = await measure();
      ok(hexe.below > 0 || !hexe.mask, `${viewport.width}px Hexe: Maske ohne Überlauf`);
      await toStep(p, 'Opfer verkünden');
      await p.click('#track-panel > .chips .chip:has-text("Anna")');
      await settled(p);
      const a = await measure();
      ok(a.cut > 0, `${viewport.width}px: Testlage passt ganz (cut ${a.cut}); der Check prüft nichts`);
      ok(a.mask, `${viewport.width}px: Tipp ${a.cut} px unter dem Bühnenrand abgeschnitten, ohne Hinweis`);
      await shot(p, `p2-abgeschnitten-${viewport.width}`);
      await p.$eval('#play .stage', (st) => { st.scrollTop = st.scrollHeight; });
      await p.waitForTimeout(100);
      const end = await measure();
      ok(end.cut <= 0, `${viewport.width}px: Tipp auch ganz unten nicht erreichbar (${end.cut} px)`);
      ok(!end.mask, `${viewport.width}px: Maske bleibt am Ende stehen`);
      await shot(p, `p2-gescrollt-${viewport.width}`);
      errors.push(...t.errors);
      await t.context.close();
      infos.push(`${viewport.width}px ${a.cut} px verdeckt → Maske, am Ende frei`);
    }
    // Handy quer, Ereignis: Der Text ragt sichtbar über seinen Kasten (kein eigener Scroll-Bereich) und bekommt keine Maske,
    // sonst wäre der untere Teil samt „Karte vorgelesen & erledigt“ unsichtbar und nicht antippbar
    const q = await open(browser, { viewport: { width: 844, height: 390 }, setup: { mode: 'neumond' } });
    await q.page.click('#btn-quick');
    await toStep(q.page, 'Ereignis ziehen');
    await settled(q.page);
    const masked = await q.page.$$eval('#play .more-below', (els) => els.filter((e) => !/auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => e.className));
    ok(masked.length === 0, `844px Ereignis: Maske auf nicht scrollendem Kasten (${masked.join(', ')})`);
    await q.page.click('#event-kind button[data-kind="sofort"]', { timeout: 5000 });
    await q.page.click('#btn-event-done', { timeout: 5000 });
    errors.push(...q.errors);
    await q.context.close();
    infos.push('844px quer: Ereignis antippbar');
    return { errors, info: infos.join('; ') };
  },
  // 8.2-Review b: Die Maske greift schon ab 1 px Überlauf. Bei 1200×750 mit vier Fällen ragte „Als Nächstes“ 4 px unter den
  // Rand der Eingabe-Spalte, ohne Hinweis (Schwelle lag bei über 4 px). Ganz unten gescrollt ist die Maske wieder weg.
  async P2b_maske_ab_1px(browser) {
    const errors = [];
    const t = await open(browser, { viewport: { width: 1200, height: 560 }, setup: { mode: 'neumond', chosen: { neumond: ['werwolf', 'jaeger', 'suendenbock', 'dorfdepp', 'alter'] } } });
    const p = t.page;
    await p.click('#btn-quick');
    await toStep(p, 'Was ist heute passiert?');
    await settled(p);
    const measure = () => p.evaluate(() => [...document.querySelectorAll('#play .stage, #play .stage-text')]
      .filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY))
      .map((e) => ({ cls: e.className, over: e.scrollHeight - e.clientHeight - e.scrollTop, mask: (getComputedStyle(e).maskImage || getComputedStyle(e).webkitMaskImage || 'none') !== 'none' })));
    const before = await measure();
    const cut = before.filter((b) => b.over >= 1);
    ok(cut.length > 0, `1200×560: Testlage passt ganz (${before.map((b) => `${b.cls} ${b.over}`).join(', ')}); der Check prüft nichts`);
    for (const b of cut) ok(b.mask, `1200×560, 4 Fälle: ${b.cls} ragt ${b.over} px über den Rand, ohne Maske`);
    await p.$$eval('#play .stage, #play .stage-text', (els) => els.forEach((e) => { e.scrollTop = e.scrollHeight; }));
    await p.waitForTimeout(100);
    const after = await measure();
    for (const b of after) ok(!b.mask, `1200×560: Maske bleibt ganz unten stehen (${b.cls})`);
    errors.push(...t.errors);
    await t.context.close();
    return { errors, info: `1200×560: ${cut.map((b) => `${b.cls} ${b.over} px → Maske`).join(', ')}, unten frei` };
  },
  // Polish 8.2 F3: Legt sich die Karte hin (Eingabe-Schritt) oder stellt sie sich auf, springt sie nicht:
  // Im ersten Bild steht sie noch an der alten Oberkante und gleitet dann (nur transform) an ihren Platz.
  // Breit und quer bleibt die Karte stehen, Tipp und Eingaben stehen rechts daneben (kein Sprung, F12).
  async P3_karte_ohne_sprung(browser) {
    const errors = [];
    const infos = [];
    const rect = (p) => p.$eval('#step-card', (e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; });
    // Weiter tippen und die Karte im ersten Bild nach dem Wechsel messen (mitsamt laufender Transformation)
    const firstFrame = (p) => p.evaluate(() => new Promise((res) => {
      document.getElementById('btn-next').click();
      requestAnimationFrame(() => {
        const e = document.getElementById('step-card');
        const b = e.getBoundingClientRect();
        const props = e.getAnimations().flatMap((a) => a.effect.getKeyframes().flatMap((k) => Object.keys(k))).filter((k) => !['offset', 'easing', 'composite', 'computedOffset'].includes(k));
        res({ x: Math.round(b.x + b.width / 2), y: Math.round(b.y), props: [...new Set(props)] });
      });
    }));
    for (const viewport of [{ width: 390, height: 844 }, { width: 820, height: 1180 }]) {
      const t = await open(browser, { viewport, setup: { mode: 'standard', chosen: { standard: STD }, dashboard: true, names: NAMES } });
      const p = t.page;
      await p.click('#btn-quick');
      await toStep(p, 'Werwölfe');
      await settled(p);
      const stand = await rect(p);
      const first = await firstFrame(p); // → Hexe: liegende Karte
      await settled(p);
      const lie = await rect(p);
      ok(lie.w > lie.h && stand.h > stand.w, `${viewport.width}px: Testlage stimmt nicht (stehend ${stand.w}×${stand.h}, liegend ${lie.w}×${lie.h})`);
      ok(Math.abs(lie.y - stand.y) > 40, `${viewport.width}px: Oberkante bleibt ohnehin (${stand.y} → ${lie.y}); der Check prüft nichts`);
      ok(Math.abs(first.y - stand.y) <= 12, `${viewport.width}px: Karte springt von y=${stand.y} sofort auf y=${first.y} (Ziel ${lie.y})`);
      ok(first.props.every((k) => k === 'transform' || k === 'opacity'), `${viewport.width}px: Übergang animiert ${first.props.join(', ')}`);
      // zurück zur stehenden Karte (Morgen)
      const back = await firstFrame(p);
      await settled(p);
      const up = await rect(p);
      ok(Math.abs(back.y - lie.y) <= 12, `${viewport.width}px: stehende Karte springt von y=${lie.y} sofort auf y=${back.y} (Ziel ${up.y})`);
      // schnelles Weiter/Zurück (→ ← im 60-ms-Takt, Review I1): Die Karte gleitet von ihrer sichtbaren Lage weiter.
      // Gemessen wird je Tastendruck das erste Bild danach gegen die zuletzt gemalte Lage (Review 8.2: ein Bild-zu-Bild-
      // Vergleich schlug unter Last fehl, weil ausgelassene Bilder den Schritt verdoppeln). Zwischen zwei Bildern steht
      // die Zeitleiste still, die Lage beim Tastendruck ist also die zuletzt gemalte; ohne Abbruch der alten Bewegung
      // springt die Karte im ersten Bild um die halbe Strecke.
      if (viewport.width === 820) {
        for (let i = 0; i < 4 && (await label(p)) !== 'Werwölfe'; i++) await p.click('#btn-prev'); // Morgen → Hexe → Werwölfe
        await settled(p);
        const steps = await p.evaluate(async (keys) => {
          // nach dem Bild messen (rAF, dann Task): alle rAF-Rückrufe des Bildes, auch der Gleitstart, sind dann gelaufen
          const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
          const y = () => document.getElementById('step-card').getBoundingClientRect().y;
          const out = [];
          await frame();
          for (const key of keys) {
            const last = y();
            const t0 = performance.now();
            document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
            await frame();
            out.push({ last, first: y() });
            await new Promise((r) => setTimeout(r, Math.max(0, 60 - (performance.now() - t0))));
          }
          return out;
        }, ['ArrowRight', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight']);
        await settled(p);
        const jumps = steps.map((s) => Math.abs(s.first - s.last));
        const jump = Math.max(...jumps);
        ok(jump <= 30, `${viewport.width}px → ← im 60-ms-Takt: Karte springt im ersten Bild ${Math.round(jump)} px (${jumps.map(Math.round).join(' ')})`);
        infos.push(`${viewport.width}px schnell → ←: erstes Bild höchstens ${Math.round(jump)} px`);
      }
      errors.push(...t.errors);
      await t.context.close();
      infos.push(`${viewport.width}px ${stand.y}→${lie.y} gleitet (erstes Bild ${first.y})`);
    }
    // reduzierte Bewegung: sofort am Ziel
    {
      const t = await open(browser, { ctx: { reducedMotion: 'reduce' }, setup: { mode: 'standard', chosen: { standard: STD }, dashboard: true, names: NAMES } });
      await t.page.click('#btn-quick');
      await toStep(t.page, 'Werwölfe');
      const first = await firstFrame(t.page);
      ok(first.props.length === 0, `reduzierte Bewegung: Karte gleitet (${first.props.join(', ')})`);
      errors.push(...t.errors);
      await t.context.close();
    }
    // breit und quer: Karte bleibt stehen und an ihrem Platz, Tipp rechts daneben
    for (const viewport of [{ width: 1920, height: 1080 }, { width: 1366, height: 768 }]) {
      const t = await open(browser, { viewport, setup: { mode: 'standard', chosen: { standard: STD }, dashboard: true, names: NAMES } });
      const p = t.page;
      await p.click('#btn-quick');
      await toStep(p, 'Werwölfe');
      await settled(p);
      const a = await rect(p);
      await p.click('#btn-next');
      await settled(p);
      const b = await rect(p);
      const cue = await box(p, '#step-cue');
      const panel = await box(p, '#track-panel');
      ok(Math.abs(a.x - b.x) <= 2 && Math.abs(a.y - b.y) <= 2 && Math.abs(a.h - b.h) <= 2, `${viewport.width}px: Karte wandert ${a.x},${a.y} ${a.w}×${a.h} → ${b.x},${b.y} ${b.w}×${b.h}`);
      ok(cue.x > b.x + b.w / 2 && panel.x > b.x + b.w / 2, `${viewport.width}px: Tipp/Eingaben nicht rechts der Karte (Tipp x=${Math.round(cue.x)}, Eingaben x=${Math.round(panel.x)})`);
      ok(cue.y < panel.y, `${viewport.width}px: Tipp steht unter den Eingaben`);
      await shot(p, `p3-breit-${viewport.width}`);
      errors.push(...t.errors);
      await t.context.close();
      infos.push(`${viewport.width}px Karte bleibt`);
    }
    return { errors, info: infos.join('; ') };
  },
  // Polish 8.2 F4: Menü aufgeräumt. Zwei Schnellaktionen (Nochmal steht unten), Lautstärke als erste Zeile der
  // Klang-Mischung, Spieler-Dashboard, Tipps und Effekte unter eingeklapptem „Darstellung“; ein Begriff: „Ton aus“.
  async P4_menue_aufgeraeumt(browser) {
    const errors = [];
    const { context, page: p, errors: e } = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD }, dashboard: true, names: NAMES, volume: 0.6 } });
    errors.push(...e);
    await p.click('#btn-quick');
    await p.click('#btn-menu');
    const m = await p.evaluate(() => {
      const menu = document.getElementById('menu');
      const shown = (el) => el.checkVisibility(); // auch nicht im zugeklappten <details>
      const quick = [...menu.querySelectorAll('#quick-title ~ .quick button')].filter(shown).map((b) => b.id);
      const mixer = document.getElementById('menu-volume')?.closest('details');
      const firstRange = mixer?.querySelector('input[type="range"]')?.id;
      const fold = (id) => { const d = document.getElementById(id)?.closest('details'); return d ? `${d.querySelector('summary').textContent.trim()}:${d.open ? 'offen' : 'zu'}` : 'frei'; };
      const controls = [...menu.querySelectorAll('button, input, select, summary, label.switch')].filter(shown).length;
      return { quick, mixer: mixer?.querySelector('summary').textContent.trim() ?? 'frei', firstRange, dash: fold('dash-toggle-menu'), cues: fold('cues-toggle'), fx: fold('fx-quality'), controls };
    });
    ok(m.quick.join() === 'btn-skip,btn-mute', `Schnellaktionen: ${m.quick.join(', ')}`);
    ok(/^Klang-Mischung/.test(m.mixer) && m.firstRange === 'menu-volume', `Lautstärke nicht erste Zeile der Klang-Mischung (${m.mixer}, erste: ${m.firstRange})`);
    ok([m.dash, m.cues, m.fx].every((f) => f === 'Darstellung:zu'), `Darstellung: Dashboard ${m.dash}, Tipps ${m.cues}, Effekte ${m.fx}`);
    ok(m.controls <= 18, `noch ${m.controls} Bedienelemente im zugeklappten Menü`);
    // die Zusammenfassung nennt die Lautstärke auch zugeklappt
    ok((await p.textContent('#menu .mixer summary')).includes('60 %'), `Lautstärke im zugeklappten Abschnitt nicht zu sehen: ${await p.textContent('#menu .mixer summary')}`);
    // alles bleibt erreichbar: Darstellung aufklappen, Tipps umschalten, Effekte wählen
    await p.click('#menu summary:has-text("Darstellung")');
    await p.click('#cues-toggle + span');
    ok(!(await p.isChecked('#cues-toggle')), 'Tipps lassen sich nicht abschalten');
    await p.click('#fx-quality button[data-fx="sparsam"]');
    ok((await p.getAttribute('#fx-quality button[data-fx="sparsam"]', 'aria-pressed')) === 'true', 'Effekte nicht wählbar');
    await shot(p, 'p4-menu-offen');
    await context.close();
    // ein Begriff für den Ohne-Ton-Modus, in Einrichtung, Menü, Hilfe und Hinweisen (auch eingeschaltet)
    const t = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD }, silent: true } });
    errors.push(...t.errors);
    await t.page.click('#btn-quick');
    await t.page.click('#btn-menu');
    const words = await t.page.evaluate(() => document.body.textContent.match(/[^.\n]{0,20}(Ohne Ton(?! weiter)|ohne Ton|Ohne-Ton|stumm schalten)[^.\n]{0,20}/g) ?? []);
    ok(words.length === 0, `weitere Begriffe für „Ton aus“: ${words.join(' | ')}`);
    ok((await t.page.textContent('label:has(#silent-setup)')).trim().startsWith('Ton aus'), 'Einrichtung heißt nicht „Ton aus“');
    await t.context.close();
    return { errors, info: `${m.controls} Elemente zugeklappt, Schnellaktionen ${m.quick.length}` };
  },
  // IMP-AUDIT-06: senkrechtes Wischen auf einem Regler scrollt, verstellt aber nichts; waagerechtes Ziehen regelt
  // Review M1: Am Desktop bleibt die Sonne vom Morgen bis zur Abstimmung knapp über den Hügeln stehen (Eingabe-Spalte
  // oben bündig mit der Karte, der Horizont rechts bleibt frei) und blinkt nicht; ein kleiner Umzug gleitet.
  async P5_sonne_desktop(browser) {
    const infos = [];
    const errors = [];
    for (const viewport of [{ width: 1920, height: 1080 }, { width: 1366, height: 768 }]) {
      const { context, page: p, errors: e } = await open(browser, { viewport, setup: { fx: 'voll', mode: 'standard', chosen: { standard: STD }, dashboard: true, names: NAMES } });
      await p.click('#btn-quick');
      await toStep(p, 'Morgen');
      await p.waitForTimeout(3500);
      await p.evaluate(() => {
        const fx = window.__fx;
        window.__swaps = 0;
        const orig = fx.tween.bind(fx);
        fx.tween = (key, to, ...rest) => { if (key === 'sunSwap' && to === 1) window.__swaps++; return orig(key, to, ...rest); };
      });
      const pos = () => p.evaluate(() => {
        const fx = window.__fx, h = innerHeight, w = innerWidth;
        const x = w / 2 + fx.sun.x * h, y = h * (1 - fx.sun.y), rad = fx.sun.r * h * 1.6;
        const hits = fx.obstacles().filter((b) => { const dx = Math.max(b.left - x, 0, x - b.right), dy = Math.max(b.top - y, 0, y - b.bottom); return dx * dx + dy * dy <= rad * rad; }).length;
        return { x: Math.round(x), y: Math.round(y), disc: fx.sun.disc, hits };
      });
      const morgen = await pos();
      const seen = [];
      for (const step of ['Opfer verkünden', 'Bürgermeister-Wahl', 'Diskussion & Abstimmung']) {
        await p.click('#btn-next');
        await p.waitForTimeout(2500);
        ok((await label(p)) === step, `${viewport.width}: Schritt ${await label(p)} statt ${step}`);
        const s = await pos();
        ok(s.disc && s.hits === 0, `${viewport.width} ${step}: Sonne bei ${s.x},${s.y} ${s.disc ? `berührt ${s.hits} Inhalte` : 'ohne Scheibe'}`);
        seen.push(`${step.split(' ')[0]} ${s.x},${s.y}`);
        ok(Math.abs(s.y - morgen.y) <= 8, `${viewport.width} ${step}: Sonne steigt von ${morgen.y} auf ${s.y} (nicht mehr knapp über den Hügeln)`);
      }
      const swaps = await p.evaluate(() => window.__swaps);
      ok(swaps === 0, `${viewport.width}: Sonne blinkt ${swaps}-mal (Umzug mit Ausblenden) zwischen Morgen und Abstimmung`);
      // kleiner Umzug (8 px, unter einem halben Radius): gleitet ohne Ausblenden, kommt genau an
      const glide = await p.evaluate(async () => {
        const fx = window.__fx, h = innerHeight;
        window.__swaps = 0;
        const next = { ...fx.sun, y: fx.sun.y + 8 / h };
        fx.setSun(next);
        const mid = [];
        for (let i = 0; i < 4; i++) { await new Promise((r) => setTimeout(r, 60)); mid.push(fx.skyMat.uniforms.uSunDisc.value); }
        await new Promise((r) => setTimeout(r, 600));
        return { swaps: window.__swaps, minDisc: Math.min(...mid), y: fx.skyMat.uniforms.uSunY.value, want: next.y };
      });
      ok(glide.swaps === 0 && glide.minDisc > 0.99, `${viewport.width}: 8-px-Umzug blendet aus (${glide.swaps} Ausblendungen, Scheibe bis ${glide.minDisc.toFixed(2)})`);
      ok(Math.abs(glide.y - glide.want) < 1e-6, `${viewport.width}: 8-px-Umzug kommt nicht an (${glide.y} statt ${glide.want})`);
      await shot(p, `p5-sonne-${viewport.width}`);
      infos.push(`${viewport.width} Morgen ${morgen.x},${morgen.y}, ${seen.join(', ')}, 0 Umzüge`);
      errors.push(...e);
      await context.close();
    }
    return { errors, info: infos.join('; ') };
  },
  // Task 8.3 (animate): Jede Bewegung läuft normal und fehlt bei reduzierter Bewegung. Nur transform/opacity.
  // Gemessen werden die laufenden Animationen selbst (Name, Dauer, Eigenschaften der Keyframes), nicht Bilder.
  async M1_umblaettern_richtung(browser) {
    const errors = [];
    const infos = [];
    // Animationen von el (Selektor) samt Keyframe-Eigenschaften, direkt nach dem Tastendruck bzw. Klick im selben Task
    const anims = (p, act, sel) => p.evaluate(([act, sel]) => {
      if (act === 'next') document.getElementById('btn-next').click();
      else if (act === 'prev') document.getElementById('btn-prev').click();
      const e = document.querySelector(sel);
      return e.getAnimations().map((a) => ({
        name: a.animationName ?? null,
        ms: a.effect.getTiming().duration,
        props: [...new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k)).filter((k) => !['offset', 'easing', 'composite', 'computedOffset'].includes(k)))],
        from: a.effect.getKeyframes()[0]?.transform ?? null,
      }));
    }, [act, sel]);
    for (const reduced of [false, true]) {
      const t = await open(browser, { viewport: { width: 1920, height: 1080 }, ctx: reduced ? { reducedMotion: 'reduce' } : {}, setup: { mode: 'standard', chosen: { standard: STD } } });
      const p = t.page;
      await p.click('#btn-quick');
      await toStep(p, 'Werwölfe');
      await settled(p);
      const fwd = await anims(p, 'next', '#play .card-inner');
      await settled(p);
      const bwd = await anims(p, 'prev', '#play .card-inner');
      await settled(p);
      const all = [...fwd, ...bwd];
      ok(all.every((a) => a.props.every((k) => k === 'transform' || k === 'opacity')), `${reduced ? 'reduziert' : 'normal'}: Umblättern animiert ${all.flatMap((a) => a.props).join(', ')}`);
      if (!reduced) {
        ok(fwd.length === 1 && fwd[0].name === 'flip', `Weiter: Karte dreht nicht auf (${JSON.stringify(fwd)})`);
        ok(bwd.length === 1 && bwd[0].name === 'flip-back', `Zurück: Karte dreht nicht andersherum auf (${JSON.stringify(bwd)})`);
        infos.push(`normal: → ${fwd[0].name}, ← ${bwd[0].name}`);
      } else {
        ok(all.every((a) => !a.props.includes('transform')), `reduziert: Karte dreht sich (${JSON.stringify(all)})`);
        ok(!all.some((a) => a.name === 'flip-back' || a.name === 'flip'), `reduziert: Drehung läuft (${all.map((a) => a.name).join(', ')})`);
        infos.push(`reduziert: ${[...new Set(all.map((a) => a.name))].join(', ')} ohne Drehung`);
      }
      errors.push(...t.errors);
      await t.context.close();
    }
    return { errors, info: infos.join('; ') };
  },
  // Tod: Ein eben tot markierter Chip glüht einmal aus (Glutrot verlischt, 0,55 s). Gleich für jede Rolle und jeden Spieler
  // (verrät nichts), nicht beim Zurücknehmen, nicht bei reduzierter Bewegung.
  async M2_tod_glut(browser) {
    const errors = [];
    const infos = [];
    // Klick und Messung im selben Task: render() läuft synchron, die Glut steht sofort am Chip
    const tap = (p, sel) => p.evaluate((sel) => {
      document.querySelector(sel).click();
      return [...document.querySelectorAll('#play .chip .ember')].map((r) => {
        const a = r.getAnimations()[0];
        return {
          chip: r.parentElement.dataset.role ?? r.parentElement.dataset.id,
          running: a?.playState === 'running',
          ms: a?.effect.getTiming().duration,
          props: a ? [...new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k)).filter((k) => !['offset', 'easing', 'composite', 'computedOffset'].includes(k)))] : [],
          kf: a ? a.effect.getKeyframes().map((k) => k.opacity).join('/') : '',
        };
      });
    }, sel);
    for (const reduced of [false, true]) {
      // Rollen-Chips (ohne Dashboard)
      const t = await open(browser, { ctx: reduced ? { reducedMotion: 'reduce' } : {}, setup: { mode: 'standard', chosen: { standard: STD } } });
      const p = t.page;
      await p.click('#btn-quick');
      await toStep(p, 'Opfer verkünden');
      await settled(p);
      const seherin = await tap(p, '#dead-chips button[data-role="seherin"]');
      await p.waitForTimeout(700);
      const gone = await p.$$eval('#play .chip .ember', (els) => els.length);
      const jaeger = await tap(p, '#dead-chips button[data-role="jaeger"]');
      await p.waitForTimeout(700);
      const revive = await tap(p, '#dead-chips button[data-role="seherin"]'); // zurücknehmen: keine Glut
      // Tod über die Menü-Liste: Die Bühne liegt hinter dem Dialog, dort glüht nichts
      await p.waitForTimeout(700);
      await p.click('#btn-menu');
      const viaMenu = await p.evaluate(() => {
        document.querySelector('#dead-list input[value="hexe"]').click();
        return { dead: document.querySelector('#dead-chips button[data-role="hexe"]')?.getAttribute('aria-pressed'), embers: document.querySelectorAll('#play .chip .ember').length };
      });
      await p.click('#btn-close');
      if (!reduced) {
        ok(seherin.length === 1 && seherin[0].chip === 'seherin' && seherin[0].running, `Seherin tot: keine Glut (${JSON.stringify(seherin)})`);
        ok(seherin[0].props.every((k) => k === 'transform' || k === 'opacity'), `Glut animiert ${seherin[0].props.join(', ')}`);
        ok(gone === 0, `Glut bleibt nach der Animation stehen (${gone})`);
        ok(jaeger.length === 1 && jaeger[0].ms === seherin[0].ms && jaeger[0].kf === seherin[0].kf, `Glut je Rolle verschieden: ${JSON.stringify([seherin, jaeger])}`);
        ok(revive.length === 0, `Zurücknehmen glüht (${JSON.stringify(revive)})`);
        ok(viaMenu.dead === 'true', `Menü: Hexe nicht tot (${JSON.stringify(viaMenu)})`);
        ok(viaMenu.embers === 0, `Tod über das Menü glüht hinter dem Dialog (${viaMenu.embers})`);
        infos.push(`Rollen-Chip: ${seherin[0].ms} ms, ${seherin[0].props.join('+')}, Jäger gleich, Zurücknehmen und Menü still`);
      } else {
        ok(seherin.length + jaeger.length + revive.length === 0, `reduziert: Glut läuft (${JSON.stringify([seherin, jaeger])})`);
        ok(await p.$eval('#dead-chips button[data-role="jaeger"]', (b) => b.getAttribute('aria-pressed') === 'true'), 'reduziert: Tot-Stil fehlt');
        infos.push('reduziert: keine Glut, Tot-Stil sofort');
      }
      errors.push(...t.errors);
      await t.context.close();
    }
    // Spieler-Chips (Dashboard): dieselbe Glut am Spieler-Chip
    const t = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD }, dashboard: true, names: NAMES } });
    const p = t.page;
    await p.click('#btn-quick');
    await giveRoles(p, ['werwolf', 'seherin']);
    await toStep(p, 'Opfer verkünden');
    await settled(p);
    const anna = await tap(p, '#track-panel > .chips .chip.death[data-id]');
    errors.push(...t.errors);
    await t.context.close();
    ok(anna.length === 1 && anna[0].running, `Spieler-Chip tot: keine Glut (${JSON.stringify(anna)})`);
    infos.push('Spieler-Chip: Glut');
    return { errors, info: infos.join('; ') };
  },
  // Spielende: Die Siegerkarte dreht sich langsamer aus der Tiefe auf (0,8 s), Bilanz und Chronik folgen danach.
  async M3_sieg_auftritt(browser) {
    const errors = [];
    const infos = [];
    for (const reduced of [false, true]) {
      for (const viewport of [{ width: 390, height: 844 }, { width: 1920, height: 1080 }]) {
        const t = await open(browser, { viewport, ctx: reduced ? { reducedMotion: 'reduce' } : {}, setup: { mode: 'standard', chosen: { standard: STD } } });
        const p = t.page;
        await p.click('#btn-quick');
        await settled(p);
        await p.click('#btn-menu');
        await p.click('#btn-end-open');
        const r = await p.evaluate(() => new Promise((res) => {
          document.querySelector('#winners button').click();
          const pick = (sel) => document.querySelector(sel).getAnimations().map((a) => ({ name: a.animationName, ms: a.effect.getTiming().duration, delay: a.effect.getTiming().delay,
            props: [...new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k)).filter((k) => !['offset', 'easing', 'composite', 'computedOffset'].includes(k)))] }));
          res({ ended: document.body.classList.contains('ended'), card: pick('#play .card-inner'), text: pick('#play .stage-text') });
        }));
        ok(r.ended, 'Spielende nicht erreicht');
        const all = [...r.card, ...r.text];
        ok(all.every((a) => a.props.every((k) => k === 'transform' || k === 'opacity')), `Sieg animiert ${all.flatMap((a) => a.props).join(', ')}`);
        if (!reduced) {
          ok(r.card.length === 1 && r.card[0].name === 'flip-win' && r.card[0].ms === 800, `${viewport.width}px: Siegerkarte ohne eigenen Auftritt (${JSON.stringify(r.card)})`);
          ok(r.text.length === 1 && r.text[0].delay === 550, `${viewport.width}px: Bilanz wartet nicht auf die Karte (${JSON.stringify(r.text)})`);
          if (viewport.width === 390) infos.push(`normal: ${r.card[0].name} ${r.card[0].ms} ms, Bilanz ab ${r.text[0].delay} ms`);
        } else {
          ok(all.every((a) => !a.props.includes('transform') && a.name !== 'flip-win'), `reduziert ${viewport.width}px: Siegerkarte bewegt sich (${JSON.stringify(all)})`);
          if (viewport.width === 390) infos.push(`reduziert: ${[...new Set(all.map((a) => a.name))].join(', ')} ohne Bewegung`);
        }
        await settled(p);
        // „Zurück ins Spiel“ blättert zurück: Breit und quer steht die Karte, sie dreht sich andersherum auf
        if (viewport.width === 1920) {
          const back = await p.evaluate(() => { document.getElementById('btn-unend').click(); return document.querySelector('#play .card-inner').getAnimations().map((a) => a.animationName); });
          if (!reduced) ok(back.length === 1 && back[0] === 'flip-back', `Zurück ins Spiel: Karte dreht nicht andersherum auf (${back.join(', ')})`);
          else ok(!back.includes('flip-back'), `reduziert: Zurück ins Spiel dreht (${back.join(', ')})`);
          if (!reduced) infos.push('Zurück ins Spiel: flip-back');
          await settled(p);
        }
        errors.push(...t.errors);
        await t.context.close();
      }
    }
    return { errors, info: infos.join('; ') };
  },
  // 8.3-Bewegungsprüfung: Die Siegerkarte bleibt während der ganzen Drehung innerhalb der Bühne (vorher bei 1000×760
  // oben und unten abgeschnitten: die Karte füllt die Bühne, die Perspektive vergrößert die nahe Kante).
  // Gescrubbt in 10-ms-Schritten über flip-win; Box von .card-inner (mit Perspektive) gegen den Rand von .stage.
  async M5_sieg_im_rahmen(browser) {
    const errors = [];
    const infos = [];
    for (const viewport of [{ width: 1000, height: 760 }, { width: 1024, height: 768 }, { width: 1280, height: 720 }, { width: 390, height: 844 }, { width: 1920, height: 1080 }]) {
      const t = await open(browser, { viewport, setup: { mode: 'standard', chosen: { standard: STD } } });
      const p = t.page;
      await p.click('#btn-quick');
      await settled(p);
      await p.click('#btn-menu');
      await p.click('#btn-end-open');
      const r = await p.evaluate(() => {
        document.querySelector('#winners button').click();
        const inner = document.querySelector('#play .card-inner');
        const a = inner.getAnimations().find((x) => x.animationName === 'flip-win');
        if (!a) return { none: true };
        a.pause();
        const st = document.querySelector('#play .stage').getBoundingClientRect();
        let worst = { over: -Infinity };
        for (let ms = 0; ms <= 800; ms += 10) {
          a.currentTime = ms;
          const b = inner.getBoundingClientRect();
          const over = Math.max(st.top - b.top, b.bottom - st.bottom, st.left - b.left, b.right - st.right);
          if (over > worst.over) worst = { over, ms, top: Math.round(b.top), bottom: Math.round(b.bottom) };
        }
        a.finish();
        return { worst, stage: [Math.round(st.top), Math.round(st.bottom)] };
      });
      ok(!r.none, `${viewport.width}×${viewport.height}: keine flip-win-Animation`);
      ok(r.worst.over <= 0.5, `${viewport.width}×${viewport.height}: Siegerkarte bei ${r.worst.ms} ms ${Math.round(r.worst.over)} px über dem Bühnenrand (Karte ${r.worst.top}–${r.worst.bottom}, Bühne ${r.stage.join('–')})`);
      infos.push(`${viewport.width}×${viewport.height} ${Math.round(-r.worst.over)} px Luft`);
      errors.push(...t.errors);
      await t.context.close();
    }
    return { errors, info: infos.join(', ') };
  },
  // Kartenfrage beantwortet: Sie blendet aus, dann rückt der Rest per FLIP nach (nur transform; früher height/margin)
  async M4_kartenfrage_platz(browser) {
    const errors = [];
    const infos = [];
    for (const reduced of [false, true]) {
      const t = await open(browser, { ctx: reduced ? { reducedMotion: 'reduce' } : {}, setup: { mode: 'standard', chosen: { standard: STD }, dashboard: true, names: NAMES } });
      const p = t.page;
      await p.click('#btn-quick');
      await toStep(p, 'Opfer verkünden');
      await p.click('#track-panel > .chips .chip:has-text("Anna")');
      await p.waitForSelector('.card-q .chip:enabled');
      await settled(p);
      // alle Animationen auf der Bühne mitschreiben, bis die Frage weg ist
      const seen = await p.evaluate(() => new Promise((res) => {
        const log = new Map();
        const stage = document.querySelector('#play .stage');
        document.querySelector('.card-q .chip').click();
        const t0 = performance.now();
        const look = () => {
          for (const a of stage.getAnimations({ subtree: true }).filter((x) => x.playState === 'running')) {
            const props = a.effect.getKeyframes().flatMap((k) => Object.keys(k)).filter((k) => !['offset', 'easing', 'composite', 'computedOffset'].includes(k));
            log.set(a, { target: a.effect.target.id || a.effect.target.className, props: [...new Set(props)] });
          }
          if (performance.now() - t0 < 900) requestAnimationFrame(look);
          else res({ anims: [...log.values()], q: !!document.querySelector('.card-q') });
        };
        look();
      }));
      ok(!seen.q, `${reduced ? 'reduziert' : 'normal'}: Kartenfrage bleibt stehen`);
      const bad = seen.anims.filter((a) => a.props.some((k) => k !== 'transform' && k !== 'opacity'));
      ok(bad.length === 0, `Kartenfrage animiert ${bad.map((a) => `${a.target}: ${a.props.join('+')}`).join(', ')}`);
      if (!reduced) {
        const fade = seen.anims.filter((a) => /card-q/.test(a.target) && a.props.includes('opacity'));
        const moved = seen.anims.filter((a) => a.props.includes('transform') && !/card-q/.test(a.target));
        ok(fade.length === 1, `Kartenfrage blendet nicht aus (${JSON.stringify(seen.anims)})`);
        ok(moved.length > 0, `nichts rückt nach (${JSON.stringify(seen.anims)})`);
        infos.push(`normal: Ausblenden, ${moved.length} Teile rücken per transform nach`);
      } else {
        ok(seen.anims.length === 0, `reduziert: ${JSON.stringify(seen.anims)}`);
        infos.push('reduziert: sofort weg');
      }
      errors.push(...t.errors);
      await t.context.close();
    }
    return { errors, info: infos.join('; ') };
  },
  // Kartenfrage beantwortet, nachgerückt: Die Maske (.more-below) darf nicht stehen bleiben, wenn nichts mehr
  // übersteht. Sie wurde während der FLIP-Verschiebung gemessen (transform zählt zum Scroll-Bereich) und blieb dann.
  async M4b_maske_nach_kartenfrage(browser) {
    const errors = [];
    const infos = [];
    const names = ['Anna', 'Ben', 'Cem', 'Dana', 'Emil', 'Fina', 'Gerd', 'Hanna', 'Ida', 'Jan', 'Kim', 'Lea', 'Mia', 'Nils', 'Olaf'];
    const fails = [];
    const all = ['werwolf', 'seherin', 'hexe', 'jaeger', 'amor', 'dieb', 'maedchen', 'hauptmann', 'heiler', 'floetenspieler', 'alter', 'suendenbock', 'dorfdepp'];
    for (const viewport of [{ width: 390, height: 844 }, { width: 1920, height: 1080 }]) {
      const t = await open(browser, { viewport, setup: { mode: 'neumond', chosen: { neumond: all }, dashboard: true, names, volume: 0.9 } });
      const p = t.page;
      await p.click('#btn-quick');
      await toStep(p, 'Opfer verkünden');
      await p.click('#track-panel > .chips .chip:has-text("Hanna")');
      await p.waitForSelector('.card-q .chip:enabled');
      await settled(p);
      await p.click('.card-q .chip:has-text("Dieb")');
      await p.waitForSelector('.card-q', { state: 'detached' });
      await settled(p);
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const boxes = await p.$$eval('#play .stage, #play .stage-text', (els) => els.map((e) => ({ cls: e.className, sh: e.scrollHeight, ch: e.clientHeight, mask: e.classList.contains('more-below') })));
      await shot(p, `m4b-nach-kartenfrage-${viewport.width}`);
      const stale = boxes.filter((b) => b.mask && b.sh <= b.ch);
      if (stale.length) fails.push(`${viewport.width}px: Maske bleibt ohne Überstand (${stale.map((b) => `${b.cls}: ${b.sh}/${b.ch}`).join(', ')})`);
      errors.push(...t.errors);
      await t.context.close();
      infos.push(`${viewport.width}px frei`);
    }
    ok(fails.length === 0, fails.join(' · '));
    return { errors, info: infos.join(', ') };
  },
  async A26_regler_wischen(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD }, volume: 0.8, started: false }, ctx: { hasTouch: true } });
    const cdp = await context.newCDPSession(p);
    const fails = [];
    // Finger von der Reglermitte um (dx, dy) ziehen
    const swipe = async (sel, dx, dy) => {
      await p.locator(sel).scrollIntoViewIfNeeded();
      const b = await p.locator(sel).boundingBox();
      const x = b.x + b.width / 2, y = b.y + b.height / 2;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 10, y: y + (dy * i) / 10 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await p.waitForTimeout(250);
    };
    const check = async (sel) => {
      const before = await p.inputValue(sel);
      for (const [dx, dy, was] of [[2, -250, 'hoch'], [2, 250, 'runter'], [0, 0, 'angetippt']]) {
        await swipe(sel, dx, dy);
        const after = await p.inputValue(sel);
        if (after !== before) fails.push(`${sel} ${was}: ${before} → ${after}`);
      }
      const dir = Number(before) > 0.5 ? -1 : 1;
      await swipe(sel, 60 * dir, 3);
      const dragged = await p.inputValue(sel);
      if (!((Number(dragged) - Number(before)) * dir > 0)) fails.push(`${sel} waagerecht: bleibt ${dragged} (vorher ${before})`);
      const fill = await p.$eval(sel, (e) => [parseFloat(e.style.getPropertyValue('--fill')), Number(e.value) * 100]);
      if (Math.abs(fill[0] - fill[1]) > 0.5) fails.push(`${sel}: Spur ${fill[0]} %, Wert ${fill[1]} %`);
    };
    await p.click('#btn-setup');
    await p.click('.wiz-dots button[data-goto="4"]');
    await check('#volume');
    await check('#atmo-volume');
    await p.click('#btn-start');
    await p.click('#btn-menu');
    await p.click('#menu .mixer summary');
    const sliders = await p.$$eval('#menu input[type="range"]', (els) => els.map((e) => `#${e.id}`));
    ok(sliders.length === 5, `Regler im Menü: ${sliders.join(' ')}`);
    for (const sel of sliders) await check(sel);
    // das Blatt scrollt trotz Start auf dem Regler (aufgeklappte Darstellung gibt dem kürzeren Menü genug Weg, Polish F4)
    await p.click('#menu summary:has-text("Darstellung")');
    await p.$eval('#menu', (m) => { m.scrollTop = 0; });
    await p.locator('#menu-volume').scrollIntoViewIfNeeded();
    const pos = () => p.$eval('#menu-volume', (e) => e.getBoundingClientRect().top);
    const top = await pos();
    await swipe('#menu-volume', 0, -200);
    if (Math.abs((await pos()) - top) < 40) fails.push('Menü scrollt beim Wischen auf dem Regler nicht');
    await context.close();
    ok(fails.length === 0, fails.join(' · '));
    return { errors, info: `7 Regler: Wischen ohne Wirkung, Ziehen regelt, Blatt scrollt` };
  },
  // Kleinere Karten: Auf jedem Schritt bleibt das Medaillon rund und der Name ganz auf der Karte, ohne Überlappung
  async W0_kleine_karten(browser) {
    const errors = [];
    const chosen = { neumond: ['werwolf', ...STD, 'heiler', 'floetenspieler', 'alter', 'suendenbock', 'dorfdepp'] };
    await Promise.all([[320, 568], [360, 640], [390, 844], [667, 375], [844, 390], [1366, 768], [1920, 1080]].map(async ([width, height]) => {
      const t = await open(browser, { viewport: { width, height }, ctx: { reducedMotion: 'reduce' }, setup: { mode: 'neumond', chosen } });
      const p = t.page;
      await p.click('#btn-quick');
      for (let last = false; !last; await advance(p)) {
        const name = await label(p);
        last = name === 'Was ist heute passiert?';
        const bad = await p.evaluate(() => {
          const l = document.getElementById('step-label');
          const f = document.querySelector('#step-card .card-front').getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(l);
          const n = range.getBoundingClientRect();
          const i = document.getElementById('step-icon').getBoundingClientRect();
          return [
            (n.left < f.left + 4 || n.right > f.right - 4 || n.bottom > f.bottom - 4 || l.scrollWidth > l.clientWidth + 1) && 'Name angeschnitten',
            Math.abs(i.width - i.height) > 2 && `Medaillon oval (${Math.round(i.width)}×${Math.round(i.height)})`,
            f.height > f.width && (i.top < f.top + 2 || i.bottom > n.top + 2) && 'Medaillon überlappt',
          ].filter(Boolean).join(', ');
        });
        if (bad) errors.push(`${width}×${height} ${name}: ${bad}`);
      }
      errors.push(...t.errors);
      await t.context.close();
    }));
    ok(errors.length === 0, errors.join(' · '));
    return { errors, info: '7 Größen, alle Schritte der ersten Runde' };
  },
  // Nur der Amor-Schritt zeigt ein kleines liegendes Rechteck, auf jedem Bildschirm, mit und ohne Spielerliste
  async W1_amor_rechteck(browser) {
    const errors = [];
    const infos = [];
    for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 820, height: 1180 }, { width: 1024, height: 768 }, { width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
      for (const dashboard of [false, true]) {
        const at = `${viewport.width}×${viewport.height}${dashboard ? ' mit Spielern' : ''}`;
        const t = await open(browser, { viewport, setup: { mode: 'standard', chosen: { standard: STD }, dashboard, names: NAMES } });
        const p = t.page;
        await p.click('#btn-quick');
        await toStep(p, 'Amor');
        await settled(p);
        const card = await box(p, '#step-card');
        const stage = await box(p, '#play .stage');
        ok(card.width > card.height * 2 && card.width <= 420 && card.height <= 120, `${at}: Amor-Karte ${Math.round(card.width)}×${Math.round(card.height)}`);
        ok(card.y >= stage.y - 1, `${at}: Amor-Karte oben abgeschnitten`);
        const name = await p.$eval('#step-label', (e) => e.scrollWidth <= e.clientWidth + 1);
        ok(name, `${at}: Name abgeschnitten`);
        const cue = await box(p, '#step-cue');
        const panel = dashboard ? await box(p, '#track-panel') : cue;
        ok(Math.min(cue.y, panel.y) >= card.y + card.height, `${at}: Tipp oder Auswahl nicht unter der Karte`);
        await shot(p, `w1-amor-${viewport.width}${dashboard ? '-spieler' : ''}`);
        if (!dashboard) {
          await p.click('#btn-next'); // Liebende: wieder die stehende Karte
          await settled(p);
          const next = await box(p, '#step-card');
          ok(next.height > next.width, `${at}: Liebende liegt ebenfalls`);
          await shot(p, `w1-liebende-${viewport.width}`);
        }
        infos.push(`${at} ${Math.round(card.width)}×${Math.round(card.height)}`);
        errors.push(...t.errors);
        await t.context.close();
      }
    }
    return { errors, info: infos.join('; ') };
  },
  // Früher Gestorbene bleiben bei der Abstimmung sichtbar: Totenkopf, „bereits tot“, nicht antippbar; Korrektur im Menü
  async W2_tote_gesperrt(browser) {
    const errors = [];
    for (const viewport of [{ width: 390, height: 844 }, { width: 1920, height: 1080 }]) {
      const t = await open(browser, { viewport, setup: { mode: 'standard', chosen: { standard: STD }, dashboard: true, names: NAMES } });
      const p = t.page;
      const chip = (n) => p.locator(`#track-panel > .chips .chip:has-text("${n}")`);
      await p.click('#btn-quick');
      await toStep(p, 'Opfer verkünden');
      await chip('Anna').click();
      await p.click('.card-q .chip:has-text("Seherin")');
      await toStep(p, 'Diskussion & Abstimmung');
      await chip('Ben').click();
      await p.waitForSelector('.card-q .chip:enabled');
      await p.click('.card-q .chip:has-text("Dorfbewohner")');
      const look = (n) => chip(n).evaluate((e) => ({ off: e.disabled, skull: !!e.querySelector('use[href="#totenkopf"]'), text: e.textContent, h: e.getBoundingClientRect().height, opacity: +getComputedStyle(e).opacity, strike: getComputedStyle(e.querySelector('span:not(.sr-only)')).textDecorationLine }));
      let anna = await look('Anna');
      ok(anna.off && anna.skull && /bereits tot/.test(anna.text) && /Seherin/.test(anna.text), `Anna: ${JSON.stringify(anna)}`);
      ok(anna.opacity < 1 && anna.strike === 'line-through' && anna.h >= 44, `Anna sieht nicht gesperrt aus: ${JSON.stringify(anna)}`);
      let ben = await look('Ben');
      ok(!ben.off && !ben.skull, `eben Verurteilter gesperrt: ${JSON.stringify(ben)}`);
      await settled(p);
      await shot(p, `w2-tag1-${viewport.width}`);
      // zurück zum Opfer: der Tod vom Tag ist dort gesperrt, der aus der Nacht änderbar
      while ((await label(p)) !== 'Opfer verkünden') await p.click('#btn-prev');
      ok((await look('Ben')).off && !(await look('Anna')).off, 'Opfer nach dem Zurückblättern falsch gesperrt');
      // nächste Runde: beide gesperrt
      await toStep(p, 'Nacht beginnt');
      await toStep(p, 'Diskussion & Abstimmung');
      anna = await look('Anna'); ben = await look('Ben');
      ok(anna.off && ben.off && ben.skull, `Runde 2: ${JSON.stringify([anna, ben])}`);
      await shot(p, `w2-tag2-${viewport.width}`);
      // Korrektur über das Menü
      await p.click('#btn-menu');
      await p.click('#players-summary button');
      await p.locator('#players-list li:has-text("Ben") input[type="checkbox"]').click();
      await p.keyboard.press('Escape');
      await p.keyboard.press('Escape');
      ben = await look('Ben');
      ok(!ben.off && !ben.skull, `Ben nach der Korrektur: ${JSON.stringify(ben)}`);
      errors.push(...t.errors);
      await t.context.close();
    }
    // ohne Spielerliste: Rollen-Chips beim Opfer, tote Rolle aus Runde 1 in Runde 2 gesperrt
    const t = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD } } });
    const p = t.page;
    await p.click('#btn-quick');
    await toStep(p, 'Opfer verkünden');
    const role = p.locator('#dead-chips .chip[data-role="seherin"]');
    await role.click();
    ok(await role.isEnabled(), 'eben gestorbene Rolle gesperrt');
    await toStep(p, 'Nacht beginnt');
    await toStep(p, 'Opfer verkünden');
    ok(await role.isDisabled() && /bereits tot/.test(await role.textContent()), 'tote Rolle aus Runde 1 nicht gesperrt');
    await settled(p);
    await shot(p, 'w2-rollen-390');
    errors.push(...t.errors);
    await t.context.close();
    return { errors, info: 'gesperrt mit Totenkopf, eigene Hälfte änderbar, Korrektur im Menü' };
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
