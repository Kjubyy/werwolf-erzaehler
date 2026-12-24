// Phase 6: Animationen und Akku. Jede Messung zählt Aufwachvorgänge, Bilder, Draw-Calls,
// Style-Recalcs und Timer und vergleicht mit einem Zielwert.
// Aufruf: node tests/e2e/perf.cjs <url> [Name-Präfix]
const { chromium } = require('playwright');

const url = process.argv[2] || 'http://localhost:8080/';
const only = process.argv[3];
const ok = (c, m) => { if (!c) throw new Error(m); };

// Zähler im Seitenkontext, vor allen App-Skripten
const INSTRUMENT = `(() => {
  const P = window.__perf = { raf: 0, frames: 0, draws: 0, timers: {}, sources: 0, gl: [] };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => { P.raf++; return raf((t) => { const d = P.draws; cb(t); if (P.draws > d) P.frames++; }); };
  const st = window.setTimeout.bind(window);
  window.setTimeout = (fn, ms, ...a) => {
    const m = (new Error().stack || '').match(/\\/js\\/([\\w-]+\\.js)/);
    const k = m ? m[1] : 'andere';
    P.timers[k] = (P.timers[k] || 0) + 1;
    return st(fn, ms, ...a);
  };
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!C) continue;
    for (const f of ['drawArrays', 'drawElements']) {
      const o = C.prototype[f];
      C.prototype[f] = function (...a) { P.draws++; return o.apply(this, a); };
    }
  }
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t, ...a) {
    const c = gc.call(this, t, ...a);
    if (c && /webgl/.test(t) && !P.gl.includes(c)) P.gl.push(c);
    return c;
  };
  const AC = window.AudioContext;
  if (AC) {
    const o = AC.prototype.createBufferSource;
    AC.prototype.createBufferSource = function () { P.sources++; return o.call(this); };
  }
})();`;

// query: optionaler Suchteil, z. B. '?audiolog' (stellt window.__audio bereit)
async function open(browser, { setup = {}, viewport = { width: 390, height: 844 }, ctx = {}, query = '' } = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, ...ctx });
  await context.addInitScript(INSTRUMENT);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + query);
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('werwolf-setup', JSON.stringify({ volume: 0, fx: 'voll', mode: 'standard', started: true, ...s }));
  }, setup);
  await page.reload();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  return { context, page, cdp, errors };
}

async function sample(p, cdp) {
  const { metrics } = await cdp.send('Performance.getMetrics');
  const m = Object.fromEntries(metrics.map((x) => [x.name, x.value]));
  const P = await p.evaluate(() => {
    const { gl, ...rest } = window.__perf;
    return { ...rest, timers: { ...rest.timers }, live: gl.filter((g) => !g.isContextLost()).length };
  });
  return { m, P };
}
// Werte je Sekunde über ein Messfenster von ms Millisekunden
async function measure(p, cdp, ms = 5000) {
  const a = await sample(p, cdp);
  await p.waitForTimeout(ms);
  const b = await sample(p, cdp);
  const s = ms / 1000;
  const rate = (k) => +((b.P[k] - a.P[k]) / s).toFixed(1);
  const timers = {};
  for (const k of Object.keys(b.P.timers)) timers[k] = +((b.P.timers[k] - (a.P.timers[k] || 0)) / s).toFixed(1);
  return {
    raf: rate('raf'), frames: rate('frames'), draws: rate('draws'),
    recalcs: +((b.m.RecalcStyleCount - a.m.RecalcStyleCount) / s).toFixed(1),
    task: +((b.m.TaskDuration - a.m.TaskDuration) / s).toFixed(3),
    timers, sources: b.P.sources - a.P.sources, live: b.P.live,
  };
}
const fmt = (r) => `raf ${r.raf}/s · Bilder ${r.frames}/s · Draws ${r.draws}/s · Recalcs ${r.recalcs}/s · Timer ${JSON.stringify(r.timers)} · Kontexte ${r.live}`;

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
// verborgenen Tab nachstellen (Headless kennt keinen echten Tab-Wechsel)
const hide = (p, on) => p.evaluate((h) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
  document.dispatchEvent(new Event('visibilitychange'));
}, on);

const STD = ['werwolf', 'seherin', 'hexe', 'jaeger', 'amor', 'hauptmann'];

const checks = {
  // ANIM-06, IMP-AUDIT-14: Glimmen ohne Style-Recalcs, nur opacity; CRIT-A-26: Figur antippen stoppt den Ton
  async ANIM06_glimmen(browser) {
    const { context, page: p, cdp, errors } = await open(browser, { setup: { fx: 'aus', chosen: { standard: STD } }, query: '?audiolog' });
    await p.click('#btn-quick');
    await p.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 5000 });
    await p.click('#step-icon');
    const stopped = await p.evaluate(() => !document.body.classList.contains('playing') && window.__audio.fx === null);
    // Himmel und Horizont blenden nach dem Start mehrere Sekunden über (SVG-Übergänge); erst danach messen
    await p.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'), null, { timeout: 15000 });
    // Glimmen dauerhaft an, auch wenn ein noch laufender Ton währenddessen endet und die Klasse abnimmt
    await p.evaluate(() => {
      const b = document.body;
      b.classList.add('playing');
      new MutationObserver(() => { if (!b.classList.contains('playing')) b.classList.add('playing'); })
        .observe(b, { attributes: true, attributeFilter: ['class'] });
    });
    const r = await measure(p, cdp, 4000);
    // nur laufende Animationen: beendete Einblendungen (fill: both) bleiben sonst in der Liste
    const props = await p.evaluate(() => [...new Set(document.getAnimations().filter((a) => a.playState === 'running')
      .flatMap((a) => a.effect.getKeyframes())
      .flatMap((k) => Object.keys(k).filter((x) => !['offset', 'computedOffset', 'easing', 'composite'].includes(x))))]);
    // ohne laufenden Ring wäre props leer und die opacity-Prüfung trivial erfüllt
    const ring = await p.evaluate(() => document.getAnimations().some((a) =>
      a.animationName === 'glow-o' && a.effect.pseudoElement === '::after' && a.playState === 'running'));
    await context.close();
    console.log(`  ANIM06: ${fmt(r)} · animiert: ${props.join(', ')}`);
    ok(stopped, 'Antippen der Figur stoppt den Ton nicht');
    ok(ring, 'Glimm-Ring läuft nicht');
    ok(props.every((x) => x === 'opacity'), `animiert nicht nur opacity: ${props.join(', ')}`);
    ok(r.recalcs <= 5, `Glimmen: ${r.recalcs} Recalcs/s (Ziel ≤ 5)`);
    return { errors, info: `${r.recalcs} Recalcs/s` };
  },
  // ANIM-09: Aufwachvorgänge ≈ Bilder (Ziel raf ≤ 1,2 × Bilder + 1), Spiel und Titel
  async ANIM09_takt(browser) {
    const { context, page: p, cdp, errors } = await open(browser);
    await p.waitForTimeout(1500);
    const title = await measure(p, cdp, 4000);
    await p.click('#btn-quick');
    await p.waitForTimeout(6000); // Nacht-Übergang vorbei
    const game = await measure(p, cdp, 5000);
    await context.close();
    console.log(`  ANIM09 Titel: ${fmt(title)}\n  ANIM09 Spiel: ${fmt(game)}`);
    ok(title.raf <= 1.2 * title.frames + 1, `Titel: ${title.raf} rAF/s für ${title.frames} Bilder/s`);
    ok(game.raf <= 1.2 * game.frames + 1, `Spiel: ${game.raf} rAF/s für ${game.frames} Bilder/s`);
    return { errors, info: `Titel ${title.raf}/${title.frames}, Spiel ${game.raf}/${game.frames}` };
  },
  // ANIM-09, Drosseln: senkt adaptScale die Auflösung (size() → kick()), darf keine zweite Schleife entstehen.
  // „voll“ zeichnet 30 Bilder/s („sparsam“ ruht seit 6.4 ohne Übergang); nach stop() muss die Szene ganz ruhen
  async ANIM09_drossel(browser) {
    const { context, page: p, cdp, errors } = await open(browser, { setup: { fx: 'voll' }, viewport: { width: 320, height: 568 } });
    await p.click('#btn-quick');
    await p.waitForTimeout(6000);
    for (let i = 0; i < 3; i++) { // drei Drosselungen erzwingen: 24 langsame Bilder vortäuschen
      await p.evaluate(() => { window.__fx.ad.samples = Array(24).fill(5); }); // Median 5 × geplanter Abstand
      await p.waitForTimeout(400);
    }
    const scale = await p.evaluate(() => window.__fx.scale);
    const run = await measure(p, cdp, 3000);
    await p.evaluate(() => window.__fx.stop());
    const rest = await measure(p, cdp, 2000);
    await context.close();
    console.log(`  ANIM09d gedrosselt (scale ${scale.toFixed(2)}): ${fmt(run)}\n  ANIM09d nach stop(): ${fmt(rest)}`);
    ok(scale < 0.7, `Drosseln nicht ausgelöst (scale ${scale})`);
    ok(run.frames > 5 && run.frames <= 30 + 8, `gedrosselt: ${run.frames} Bilder/s (Ziel 30)`);
    ok(rest.frames === 0 && rest.raf === 0, `nach stop(): ${rest.frames} Bilder/s, ${rest.raf} rAF/s`);
    return { errors, info: `${run.frames} Bilder/s gedrosselt, ${rest.frames} nach stop()` };
  },
  // ANIM-01, IMP-AUDIT-08: Titel 30 Bilder/s, Spiel „voll“ im Leerlauf 12, „sparsam“ im Leerlauf 0.
  // Schwellen mit Abstand (Titel ≤ 40, Leerlauf ≤ 16): vorher Titel 48–57, Leerlauf 30; Headless streut um ±1
  async ANIM01_leerlauf(browser) {
    const a = await open(browser);
    await a.page.waitForTimeout(1500);
    const title = await measure(a.page, a.cdp, 4000);
    await a.page.click('#btn-quick');
    // Nacht-Übergang (≈ 2,5 s) + 15 s Ruhe, dann erst messen. Nicht fest 19 s warten: unter Last (parallele
    // e2e-Läufe) dauert der Übergang länger, weil der Effekt-Takt je Bild höchstens 0,1 s vorrückt
    const t0 = Date.now();
    await a.page.waitForFunction(() => window.__fx && !window.__fx.tweens.length && performance.now() - window.__fx.activeAt > 15500, null, { timeout: 45000, polling: 250 });
    const waited = Date.now() - t0;
    const idle = await measure(a.page, a.cdp, 5000);
    const idlePlan = await a.page.evaluate(() => window.__fx.planned); // Leerlauf-Bilder sind kein Messwert
    // Regen: kein Leerlauf-Takt, die Striche würden springen. Geprüft wird der geplante Abstand (30 Bilder/s = 33 ms,
    // Leerlauf wären 83 ms), nicht die gemessene Bildrate: die hängt unter Last an der Rechenzeit
    const rainGap = await a.page.evaluate(() => { window.__fx.state.rain = 1; return window.__fx.gap(); });
    const rain = await measure(a.page, a.cdp, 2000);
    await a.context.close();
    const b = await open(browser, { setup: { fx: 'sparsam' } });
    await b.page.click('#btn-quick');
    await b.page.waitForTimeout(6000);
    const sparsam = await measure(b.page, b.cdp, 5000);
    // ruhende Schleife wacht bei einem Übergang auf: Menü öffnen blendet den Mond aus (0,35 s mit 20 Bildern/s)
    const wake = measure(b.page, b.cdp, 1000);
    await b.page.click('#btn-menu');
    const woke = await wake;
    await b.context.close();
    console.log(`  ANIM01 Titel: ${fmt(title)}\n  ANIM01 Spiel-Leerlauf (nach ${((waited) / 1000).toFixed(1)} s): ${fmt(idle)}\n  ANIM01 Regen (Abstand ${rainGap === null ? 'null' : rainGap?.toFixed?.(1)} ms): ${fmt(rain)}\n  ANIM01 sparsam: ${fmt(sparsam)}`);
    ok(title.frames <= 40, `Titel ${title.frames} Bilder/s (Ziel 30, Schwelle 40)`);
    ok(idle.frames <= 16, `Spiel-Leerlauf ${idle.frames} Bilder/s (Ziel 12, Schwelle 16)`);
    ok(idlePlan === 0, `Leerlauf-Bilder zählen für die Auflösung (Plan ${idlePlan} ms)`);
    ok(rainGap > 0 && rainGap < 40, `bei Regen ${rainGap} ms Bildabstand (Ziel 33, Leerlauf wären 83, null = Schleife ruht)`);
    ok(rain.frames > 0, `bei Regen kein Bild (${rain.frames} Bilder/s)`);
    ok(sparsam.frames <= 1, `sparsam im Leerlauf ${sparsam.frames} Bilder/s (Ziel ≤ 1)`);
    ok(woke.frames >= 3, `sparsam wacht beim Übergang nicht auf: ${woke.frames} Bilder/s`);
    return { errors: [...a.errors, ...b.errors], info: `Titel ${title.frames}, Leerlauf ${idle.frames}, sparsam ${sparsam.frames}, beim Übergang ${woke.frames}` };
  },
  // Regen bei „sparsam“ (Nutzerentscheid „Nur abdunkeln“): Das Bild steht still, starre Regenstriche sähen wie Kratzer
  // aus. Also keine Striche, nur die Abdunklung. Drei Bilder desselben Augenblicks: ohne Regen, Regen wie eingestellt,
  // Regen ohne Striche. Unterscheiden sich die letzten beiden, sind Striche zu sehen. „voll“ ist die Gegenprobe.
  async ANIM01b_regen_sparsam(browser) {
    const res = {};
    for (const fx of ['sparsam', 'voll']) {
      const { context, page: p, errors } = await open(browser, { setup: { fx } });
      await p.click('#btn-quick');
      await p.waitForTimeout(4000); // Nacht-Übergang vorbei
      res[fx] = await p.evaluate(() => {
        const f = window.__fx;
        f.setLiving({ ...f.living, weather: 'regen', moonArc: f.arc }); // echter Weg: rainLines aus livingTargets
        f.tweens = []; // Regen sofort voll statt in 6 s
        const gl = f.renderer.getContext();
        const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
        const grab = (rain, lines = f.state.rainLines) => { // im selben Task zeichnen und lesen: der Puffer ist noch gültig
          const keep = f.state.rainLines;
          f.state.rain = rain;
          f.state.rainLines = lines;
          f.draw();
          f.state.rainLines = keep;
          const px = new Uint8Array(w * h * 4);
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
          return px;
        };
        // a: ohne Regen; b: Regen wie eingestellt; c: Regen ohne Striche. b ≠ c heißt: Striche sichtbar
        const a = grab(0), b = grab(1), c = grab(1, 0);
        let streak = 0, sa = 0, sb = 0, n = 0;
        for (let i = 0; i < a.length; i += 4) {
          const la = a[i] + a[i + 1] + a[i + 2], lb = b[i] + b[i + 1] + b[i + 2], lc = c[i] + c[i + 1] + c[i + 2];
          sa += la; sb += lb; n++;
          if (Math.abs(lb - lc) > 6) streak++;
        }
        return { lines: f.state.rainLines, streaks: +(100 * streak / n).toFixed(2), dark: +(sb / sa).toFixed(3) };
      });
      await context.close();
      if (errors.length) throw new Error(`Konsolenfehler: ${errors.join(' | ')}`);
    }
    const { sparsam: s, voll: v } = res;
    console.log(`  ANIM01b sparsam: rainLines ${s.lines}, Strich-Pixel ${s.streaks} %, Helligkeit ×${s.dark}\n  ANIM01b voll: rainLines ${v.lines}, Strich-Pixel ${v.streaks} %, Helligkeit ×${v.dark}`);
    ok(v.streaks >= 1, `Gegenprobe: Messung sieht bei „voll“ keine Striche (${v.streaks} %)`);
    ok(s.streaks <= 0.1, `„sparsam“ zeichnet Regenstriche: ${s.streaks} % Strich-Pixel`);
    ok(s.dark <= 0.95, `„sparsam“ dunkelt bei Regen nicht ab: Helligkeit ×${s.dark}`);
    return { errors: [], info: `sparsam ${s.streaks} % Striche, ×${s.dark}; voll ${v.streaks} % Striche` };
  },
  // ANIM-02: Menü im Spiel und Hilfe auf dem Titel → 0 Bilder/s (Ziel ≤ 0,5)
  async ANIM02_dialoge(browser) {
    const { context, page: p, cdp, errors } = await open(browser);
    await p.waitForTimeout(1500);
    await p.click('#title .help-link');
    await p.waitForTimeout(800);
    const help = await measure(p, cdp, 4000);
    await p.click('#help [data-close]:not(.icon)');
    await p.click('#btn-quick');
    await p.waitForTimeout(6000);
    await p.click('#btn-menu');
    await p.waitForTimeout(800);
    const menu = await measure(p, cdp, 4000);
    await p.click('#btn-close');
    await p.waitForTimeout(1000);
    const back = await measure(p, cdp, 2000);
    await context.close();
    console.log(`  ANIM02 Hilfe: ${fmt(help)}\n  ANIM02 Menü: ${fmt(menu)}\n  ANIM02 danach: ${fmt(back)}`);
    ok(help.frames <= 0.5, `Titel unter Hilfe ${help.frames} Bilder/s`);
    ok(menu.frames <= 0.5, `Spiel unter Menü ${menu.frames} Bilder/s`);
    ok(back.frames >= 5, `nach dem Schließen läuft die Szene nicht weiter (${back.frames} Bilder/s)`);
    return { errors, info: `Hilfe ${help.frames}, Menü ${menu.frames}, danach ${back.frames}` };
  },
  // ANIM-02, Zyklen: jeden Dialog mehrfach öffnen und schließen (auch schnell hintereinander). Danach weder eine
  // zweite Schleife noch eine hängende Szene: Titel und Spiel wieder 30 Bilder/s („voll“, 320×568), nach stop() 0
  async ANIM02_zyklen(browser) {
    const { context, page: p, cdp, errors } = await open(browser, { viewport: { width: 320, height: 568 } });
    const cycle = async (ids) => {
      for (let round = 0; round < 3; round++) {
        for (const id of ids) {
          await p.evaluate((d) => document.getElementById(d).showModal(), id);
          await p.waitForTimeout(round === 1 ? 40 : 450); // Runde 2: schließen, während der Mond noch ausblendet
          await p.evaluate((d) => document.getElementById(d).close(), id);
          await p.waitForTimeout(round === 1 ? 40 : 300);
        }
      }
    };
    await p.waitForTimeout(1500);
    await cycle(['help', 'confirm']); // Dialoge über dem Titelbild
    await p.waitForTimeout(600);
    const title = await measure(p, cdp, 3000);
    await p.click('#btn-quick');
    await p.waitForTimeout(4000);
    await cycle(['menu', 'players-dialog', 'chronicle-dialog', 'end-dialog', 'confirm', 'help']);
    await p.waitForTimeout(800);
    const game = await measure(p, cdp, 3000);
    await p.evaluate(() => window.__fx.stop());
    const rest = await measure(p, cdp, 2000);
    await context.close();
    console.log(`  ANIM02z Titel: ${fmt(title)}\n  ANIM02z Spiel: ${fmt(game)}\n  ANIM02z nach stop(): ${fmt(rest)}`);
    ok(title.frames >= 5 && title.frames <= 30 + 8, `Titel nach Dialogen: ${title.frames} Bilder/s (Ziel 30)`);
    ok(title.raf <= 1.2 * title.frames + 1, `Titel: ${title.raf} rAF/s für ${title.frames} Bilder/s`);
    ok(game.frames >= 5 && game.frames <= 30 + 8, `Spiel nach Dialogen: ${game.frames} Bilder/s (Ziel 30)`);
    ok(rest.frames === 0 && rest.raf === 0, `nach stop(): ${rest.frames} Bilder/s, ${rest.raf} rAF/s`);
    return { errors, info: `Titel ${title.frames}, Spiel ${game.frames}, nach stop() ${rest.frames}` };
  },
  // ANIM-03: reduzierte Bewegung → Titel und Spiel im Leerlauf ≤ 1 Bild/s. Übergänge laufen trotzdem zu Ende und
  // landen im Endzustand (Nacht nach dem Start, danach Tag), dann ruht die Schleife wieder
  async ANIM03_reduziert(browser) {
    const { context, page: p, cdp, errors } = await open(browser, { setup: { fx: 'sparsam' }, ctx: { reducedMotion: 'reduce' } }) /* „Voll“ wäre eine ausdrückliche Wahl für Bewegung */;
    await p.waitForTimeout(1500);
    const title = await measure(p, cdp, 4000);
    await p.click('#btn-quick');
    await p.waitForTimeout(6000);
    const game = await measure(p, cdp, 5000);
    const night = await p.evaluate(() => ({ night: window.__fx.state.night, moon: window.__fx.state.moon, tweens: window.__fx.tweens.length, t: window.__fx.sceneTime }));
    // Tag: Mond sinkt, Morgenrot schwillt an und klingt ab (≈ 9,5 s); läuft er zu Ende?
    const t0 = Date.now();
    await p.evaluate(() => { window.__fx.toDay(false); window.__fx.kick(); });
    await p.waitForFunction(() => window.__fx.tweens.length === 0, null, { timeout: 20000 }).catch(() => {});
    const secs = (Date.now() - t0) / 1000;
    const day = await p.evaluate(() => ({ night: window.__fx.state.night, dawn: window.__fx.state.dawn, tweens: window.__fx.tweens.length, t: window.__fx.sceneTime }));
    await p.waitForTimeout(500);
    const after = await measure(p, cdp, 2000);
    await context.close();
    console.log(`  ANIM03 Titel: ${fmt(title)}\n  ANIM03 Spiel: ${fmt(game)}\n  ANIM03 Nacht: ${JSON.stringify(night)} · Tag nach ${secs.toFixed(1)} s: ${JSON.stringify(day)}\n  ANIM03 danach: ${fmt(after)}`);
    ok(title.frames <= 1, `Titel reduziert ${title.frames} Bilder/s`);
    ok(game.frames <= 1, `Spiel reduziert ${game.frames} Bilder/s`);
    ok(night.night === 1 && night.moon === 1 && night.tweens === 0, `Nacht-Übergang nicht im Endzustand: ${JSON.stringify(night)}`);
    ok(day.tweens === 0 && day.night === 0 && Math.abs(day.dawn - 0.3) < 1e-6, `Tag-Übergang nicht im Endzustand: ${JSON.stringify(day)}`);
    ok(after.frames <= 1, `nach dem Tag-Übergang ${after.frames} Bilder/s`);
    ok(day.t === night.t, `Wolken und Nebel driften während des Übergangs (Szenenzeit ${night.t} → ${day.t})`);
    return { errors, info: `Titel ${title.frames}, Spiel ${game.frames}, Tag in ${secs.toFixed(1)} s, danach ${after.frames}` };
  },
  // ANIM-03, Wechsel zur Laufzeit (Systemeinstellung ändert sich bei offener App), in beide Richtungen,
  // auf dem Titel und im Spiel: danach stimmt die Bildrate, und nach stop() ruht die Effekt-Ebene ganz
  async ANIM03b_wechsel(browser) {
    const { context, page: p, cdp, errors } = await open(browser, { setup: { fx: 'sparsam' } }); // Spiel: „sparsam“ ruht in beiden Fällen
    const rm = (on) => p.emulateMedia({ reducedMotion: on ? 'reduce' : 'no-preference' });
    await p.waitForTimeout(1500);
    await rm(true);
    await p.waitForTimeout(1500); // Titelszene startet neu (three.js liegt im Cache)
    const tRed = await measure(p, cdp, 3000);
    await rm(false);
    await p.waitForTimeout(1500);
    const tBack = await measure(p, cdp, 3000);
    await p.click('#btn-quick');
    await p.waitForTimeout(5000);
    await rm(true);
    await p.waitForTimeout(4500); // Neuaufbau spielt das Aufdecken nach: Funken (≈ 3 s) laufen flüssig aus
    const gRed = await measure(p, cdp, 3000);
    await rm(false);
    await p.waitForTimeout(4500);
    const gBack = await measure(p, cdp, 3000);
    await p.evaluate(() => window.__fx.stop());
    const rest = await measure(p, cdp, 2000);
    await context.close();
    console.log(`  ANIM03b Titel → reduziert: ${fmt(tRed)}\n  ANIM03b Titel → normal: ${fmt(tBack)}\n  ANIM03b Spiel → reduziert: ${fmt(gRed)}\n  ANIM03b Spiel → normal: ${fmt(gBack)}\n  ANIM03b nach stop(): ${fmt(rest)}`);
    ok(tRed.frames <= 1, `Titel nach Wechsel auf reduziert: ${tRed.frames} Bilder/s`);
    ok(tBack.frames >= 5 && tBack.frames <= 38, `Titel nach Wechsel zurück: ${tBack.frames} Bilder/s (Ziel 30)`);
    ok(gRed.frames <= 1, `Spiel nach Wechsel auf reduziert: ${gRed.frames} Bilder/s`);
    ok(gBack.frames <= 1, `Spiel nach Wechsel zurück: ${gBack.frames} Bilder/s (sparsam: 0)`);
    ok(rest.frames === 0 && rest.raf === 0, `nach stop(): ${rest.frames} Bilder/s, ${rest.raf} rAF/s`);
    ok(tBack.live <= 2 && gBack.live <= 2, `zu viele WebGL-Kontexte: Titel ${tBack.live}, Spiel ${gBack.live}`);
    return { errors, info: `Titel ${tRed.frames}/${tBack.frames}, Spiel ${gRed.frames}/${gBack.frames}, nach stop() ${rest.frames}` };
  },
  // ANIM-04: Qualitätswechsel setzt die Auflösung zurück; Dialog-Spitzen senken sie nicht
  async ANIM04_aufloesung(browser) {
    const { context, page: p, cdp, errors } = await open(browser);
    await p.click('#btn-quick');
    await p.waitForTimeout(3000);
    // Skala der Szene und ihrer Messung senken (sonst setzt die nächste Messung die Skala ohnehin zurück)
    await p.evaluate(() => { const fx = window.__fx; fx.scale = 0.5; if (fx.ad) fx.ad.scale = 0.5; fx.size(); });
    await p.click('#btn-menu');
    await p.click('#menu summary:has-text("Darstellung")'); // Effekte liegen eingeklappt (Polish F4)
    await p.click('#fx-quality button[data-fx="sparsam"]');
    await p.click('#fx-quality button[data-fx="voll"]');
    await p.waitForFunction(() => window.__fx?.renderer);
    const after = await p.evaluate(() => window.__fx.scale);
    await p.click('#btn-close');
    await p.waitForTimeout(700);
    await p.click('#btn-menu');
    // Dialog öffnen setzt die Sperrzeit: Spitzen beim Aufbau zählen nicht
    const blocked = await p.evaluate(() => window.__fx.ad.ignoreUntil > performance.now());
    await p.click('#btn-close');
    for (let i = 0; i < 6; i++) { await p.click('#btn-menu'); await p.waitForTimeout(300); await p.click('#btn-close'); await p.waitForTimeout(300); }
    await measure(p, cdp, 2000);
    const spikes = await p.evaluate(() => window.__fx.scale);
    await context.close();
    console.log(`  ANIM04: nach Qualitätswechsel ${after}, nach 6 Dialogen ${spikes}`);
    ok(after === 1, `Qualitätswechsel lässt Auflösung bei ${after}`);
    ok(spikes === 1, `Dialog-Spitzen senken die Auflösung auf ${spikes}`);
    ok(blocked, 'Dialog öffnen setzt keine Sperrzeit');
    return { errors, info: `Skala ${after} / ${spikes}` };
  },
  // ANIM-04, Erholung: dreimal drosseln, dann dreimal hochschalten. Auch das Hochschalten (size() → kick())
  // darf keine zweite Schleife anlegen: danach wieder 30 Bilder/s bei „voll“, nach stop() 0
  async ANIM04_erholung(browser) {
    const { context, page: p, cdp, errors } = await open(browser, { setup: { fx: 'voll' }, viewport: { width: 320, height: 568 } });
    await p.click('#btn-quick');
    await p.waitForTimeout(6000);
    for (let i = 0; i < 3; i++) {
      await p.evaluate(() => { window.__fx.ad.samples = Array(24).fill(5); });
      await p.waitForTimeout(400);
    }
    const low = await p.evaluate(() => window.__fx.scale);
    for (let i = 0; i < 3; i++) { // 10 s pünktlicher Bilder vortäuschen; die 24 Messwerte sammelt die Szene selbst
      await p.evaluate(() => { window.__fx.ad.okSince = -1e9; });
      await p.waitForFunction((s) => window.__fx.scale > s, await p.evaluate(() => window.__fx.scale), { timeout: 6000 }).catch(() => {});
    }
    const high = await p.evaluate(() => window.__fx.scale);
    const run = await measure(p, cdp, 3000);
    await p.evaluate(() => window.__fx.stop());
    const rest = await measure(p, cdp, 2000);
    await context.close();
    console.log(`  ANIM04e Skala ${low.toFixed(2)} → ${high.toFixed(2)}: ${fmt(run)}\n  ANIM04e nach stop(): ${fmt(rest)}`);
    ok(low < 0.7, `Drosseln nicht ausgelöst (Skala ${low})`);
    ok(high > 0.99, `keine Erholung: Skala ${high}`);
    ok(run.frames > 5 && run.frames <= 30 + 8, `nach Erholung: ${run.frames} Bilder/s (Ziel 30)`);
    ok(rest.frames === 0 && rest.raf === 0, `nach stop(): ${rest.frames} Bilder/s, ${rest.raf} rAF/s`);
    return { errors, info: `Skala ${low.toFixed(2)} → ${high.toFixed(2)}, ${run.frames} Bilder/s, ${rest.frames} nach stop()` };
  },
  // ANIM-05: nach Spielende keine Effekt-Bilder in der Einrichtung, keine fx-Timer auf dem Titel, 1 Kontext
  async ANIM05_nach_spiel(browser) {
    const { context, page: p, cdp, errors } = await open(browser);
    await p.click('#btn-quick');
    await p.waitForTimeout(4000);
    await p.click('#btn-menu');
    await p.click('#btn-end-open');
    await p.click('#btn-new');
    await p.click('#confirm-yes');
    await p.waitForSelector('#wizard:not([hidden])');
    await p.waitForTimeout(1500);
    const wiz = await measure(p, cdp, 4000);
    await p.click('#btn-wiz-back');
    await p.waitForTimeout(2000);
    const title = await measure(p, cdp, 4000);
    const shown = await p.evaluate(() => { const c = document.getElementById('fx'); return !!c && getComputedStyle(c).display !== 'none'; });
    await context.close();
    console.log(`  ANIM05 Einrichtung: ${fmt(wiz)}\n  ANIM05 Titel: ${fmt(title)}`);
    // Seit 1.2.0 läuft in der Einrichtung die Titelszene; die Spielebene muss trotzdem stehen
    ok(!(wiz.timers['fx.js'] > 0), `Einrichtung: ${wiz.timers['fx.js']} fx.js-Timer/s`);
    ok(wiz.frames > 0 && wiz.frames <= 32, `Einrichtung nach Spiel ${wiz.frames} Bilder/s`);
    ok(wiz.live === 1, `Einrichtung: ${wiz.live} WebGL-Kontexte`);
    ok(!(title.timers['fx.js'] > 0), `Titel: ${title.timers['fx.js']} fx.js-Timer/s`);
    ok(title.live === 1, `Titel: ${title.live} WebGL-Kontexte`);
    ok(!shown, 'Effekt-Ebene außerhalb des Spiels sichtbar');
    return { errors, info: `Einrichtung ${wiz.frames} Bilder/s, Titel ${title.live} Kontext` };
  },
  // ANIM-05: mehrere Spiele hintereinander, Stufenwahl in der Einrichtung, „Spiel behalten“ und Zurückspulen:
  // die Ebene baut sich jedes Mal neu auf, es lebt nie mehr als ein Kontext je Bildschirm, keine Browser-Warnung
  async ANIM05b_mehrere_spiele(browser) {
    const { context, page: p, cdp, errors } = await open(browser);
    const warn = [];
    p.on('console', (m) => { if (/too many active webgl contexts/i.test(m.text())) warn.push(m.text()); });
    const toTitle = async () => {
      await p.click('#btn-menu');
      await p.click('#btn-end-open');
      await p.click('#btn-new');
      await p.click('#confirm-yes');
      await p.waitForSelector('#wizard:not([hidden])');
      await p.click('#btn-wiz-back');
      await p.waitForTimeout(1500);
    };
    // Himmel nach dem Neuaufbau: Nacht mit Mond, nichts verdeckt, keine Sieger-Tönung
    const sky = () => p.evaluate(() => { const s = window.__fx?.state; return s ? { night: +s.night.toFixed(2), moon: +s.moon.toFixed(2), hide: +s.hide.toFixed(2), tint: +s.tintAmt.toFixed(2) } : null; });
    // auf das Ende der Übergänge warten statt fest: unter Last rückt die Effekt-Uhr höchstens 0,1 s je Bild vor
    const settle = () => p.waitForFunction(() => window.__fx && !window.__fx.tweens.length && window.__fx.state.moon >= 0.99, null, { timeout: 15000, polling: 100 }).catch(() => {});
    const skyOk = (s) => !!s && s.night >= 0.99 && s.moon >= 0.99 && s.hide <= 0.01 && s.tint <= 0.01;
    const toDay = async () => { for (let g = 60; !(await p.evaluate(() => document.body.classList.contains('day'))); g--) { ok(g > 0, 'Tag nicht erreicht'); await advance(p); } };
    const rows = [];
    for (let i = 0; i < 4; i++) {
      await p.click('#btn-quick');
      await settle();
      const state = await sky();
      const play = await measure(p, cdp, 1500);
      if (i % 2 === 0) { await toDay(); await p.waitForTimeout(3000); } // jedes zweite Spiel endet am Tag
      await toTitle();
      const title = await measure(p, cdp, 1500);
      rows.push({ play: play.frames, playLive: play.live, titleLive: title.live, titleFx: title.timers['fx.js'] || 0, state });
    }
    // Sieg → „Neu einrichten“ → neues Spiel: die Sieger-Tönung bleibt nicht hängen
    await p.click('#btn-quick');
    await p.waitForTimeout(2000);
    await p.click('#btn-menu');
    await p.click('#btn-end-open');
    await p.click('#winners button >> nth=1');
    await settle();
    const won = await sky();
    await p.click('#btn-again');
    await p.waitForSelector('#wizard:not([hidden])');
    await p.click('#btn-wiz-back');
    await p.waitForTimeout(800);
    await p.click('#btn-quick');
    await settle();
    const afterWin = await sky();
    await toTitle();
    // Stufe in der Einrichtung wechseln: baut keine Ebene außerhalb des Spiels auf
    await p.click('#btn-quick');
    await p.waitForTimeout(3000);
    await p.click('#btn-menu');
    await p.click('#btn-end-open');
    await p.click('#btn-new');
    await p.click('#confirm-yes');
    await p.waitForSelector('#wizard:not([hidden])');
    await p.evaluate(() => { for (const q of ['sparsam', 'voll']) document.querySelector(`#wizard button[data-fx="${q}"]`).click(); });
    await p.waitForTimeout(1500);
    const wizFx = await p.evaluate(() => ({ canvas: !!document.getElementById('fx'), renderer: !!window.__fx }));
    await p.click('#btn-wiz-back');
    await p.waitForTimeout(1500);
    // „Spiel behalten“: über ein gespeichertes Spiel neu starten wollen, ablehnen, dann fortsetzen
    await p.click('#btn-quick');
    await p.waitForTimeout(3000);
    await p.click('#btn-next');
    await p.reload();
    await p.waitForTimeout(1500);
    await p.click('#btn-quick');
    ok((await p.textContent('#confirm-no')).trim() === 'Spiel behalten', 'Rückfrage „Spiel behalten“ fehlt');
    await p.click('#confirm-no');
    await p.waitForTimeout(500);
    await p.click('#btn-resume');
    await p.waitForTimeout(3000);
    const resumed = await measure(p, cdp, 1500);
    // Zurückspulen im Spiel
    await advance(p);
    await p.waitForTimeout(800);
    await p.click('#btn-prev');
    await p.waitForTimeout(2500);
    const rewound = await measure(p, cdp, 1500);
    // Sieg und sofort „Neu einrichten“ im selben Task: der Sieg-Effekt kommt erst im nächsten Bild an und darf
    // die eben freigegebene Ebene in der Einrichtung nicht wieder aufbauen
    await p.click('#btn-menu');
    await p.click('#btn-end-open');
    await p.evaluate(() => { document.querySelector('#winners button').click(); document.getElementById('btn-again').click(); });
    await p.waitForTimeout(1000);
    const lateWin = await p.evaluate(() => ({ canvas: !!document.getElementById('fx'), renderer: !!window.__fx, wizard: !document.getElementById('wizard').hidden }));
    await context.close();
    for (const [i, r] of rows.entries()) console.log(`  ANIM05b Spiel ${i + 1}: ${r.play} Bilder/s, Kontexte Spiel ${r.playLive}, Titel ${r.titleLive}, fx.js-Timer auf dem Titel ${r.titleFx}/s, Himmel ${JSON.stringify(r.state)}`);
    console.log(`  ANIM05b Sieg: ${JSON.stringify(won)} → nach „Neu einrichten“ neues Spiel: ${JSON.stringify(afterWin)}`);
    console.log(`  ANIM05b Einrichtung nach Stufenwahl: ${JSON.stringify(wizFx)}\n  ANIM05b fortgesetzt nach „Spiel behalten“: ${fmt(resumed)}\n  ANIM05b zurückgespult: ${fmt(rewound)}\n  ANIM05b Sieg + sofort „Neu einrichten“: ${JSON.stringify(lateWin)}\n  ANIM05b Warnungen: ${warn.length}`);
    for (const [i, r] of rows.entries()) {
      ok(r.play >= 5, `Spiel ${i + 1}: Effekt-Ebene zeichnet nicht (${r.play} Bilder/s)`);
      ok(r.playLive === 1 && r.titleLive === 1, `Spiel ${i + 1}: Kontexte Spiel ${r.playLive}, Titel ${r.titleLive}`);
      ok(r.titleFx === 0, `Spiel ${i + 1}: ${r.titleFx} fx.js-Timer/s auf dem Titel`);
      ok(skyOk(r.state), `Spiel ${i + 1}: Himmel nach dem Neuaufbau ${JSON.stringify(r.state)}`);
    }
    ok(won && won.tint > 0.3, `Sieg ohne Tönung (Prüfung greift nicht): ${JSON.stringify(won)}`);
    ok(skyOk(afterWin), `neues Spiel nach Sieg: ${JSON.stringify(afterWin)}`);
    ok(!wizFx.canvas && !wizFx.renderer, `Stufenwahl in der Einrichtung baut die Ebene auf: ${JSON.stringify(wizFx)}`);
    ok(lateWin.wizard && !lateWin.canvas && !lateWin.renderer, `Sieg-Effekt nach „Neu einrichten“ baut die Ebene in der Einrichtung auf: ${JSON.stringify(lateWin)}`);
    ok(resumed.frames >= 5 && resumed.live === 1, `fortgesetztes Spiel: ${resumed.frames} Bilder/s, ${resumed.live} Kontexte`);
    ok(rewound.frames >= 5 && rewound.live === 1, `zurückgespult: ${rewound.frames} Bilder/s, ${rewound.live} Kontexte`);
    ok(warn.length === 0, `Browser-Warnung: ${warn[0]}`);
    return { errors, info: `4 Spiele je 1 Kontext, fortgesetzt ${resumed.frames} Bilder/s, zurückgespult ${rewound.frames} Bilder/s` };
  },
  // ANIM-10: am Tag ohne Funken nur der Himmel (Ziel ≤ 1,05 Draws je Bild)
  async ANIM10_sichtbar(browser) {
    const { context, page: p, cdp, errors } = await open(browser, { setup: { chosen: { standard: STD } } });
    const perFrame = (r) => (r.frames ? r.draws / r.frames : 0);
    // Gegenprobe: was sichtbar ist, wird weiter gezeichnet (Nacht: Himmel + Glühwürmchen, mit Funken + Partikel)
    const burst = () => p.evaluate(() => window.__fx.handle([{ type: 'reveal' }], document.getElementById('step-card').getBoundingClientRect()));
    await p.click('#btn-quick');
    await p.waitForTimeout(6000); // Nacht-Übergang und Funken vorbei
    const night = await measure(p, cdp, 3000);
    await burst();
    const sparks = await measure(p, cdp, 1000);
    while (!(await p.evaluate(() => document.body.classList.contains('day')))) await advance(p);
    await p.waitForTimeout(6000); // Tag-Übergang und Funken vorbei
    await p.evaluate(() => window.__fx.kick()); // ein Bild sicher anstoßen
    const r = await measure(p, cdp, 5000);
    await burst();
    const daySparks = await measure(p, cdp, 1000);
    await context.close();
    const per = perFrame(r);
    console.log(`  ANIM10 Nacht: ${fmt(night)} · ${perFrame(night).toFixed(2)} Draws je Bild\n  ANIM10 Nacht mit Funken: ${fmt(sparks)} · ${perFrame(sparks).toFixed(2)}\n  ANIM10 Tag: ${fmt(r)} · ${per.toFixed(2)} Draws je Bild\n  ANIM10 Tag mit Funken: ${fmt(daySparks)} · ${perFrame(daySparks).toFixed(2)}`);
    ok(r.frames > 0, 'kein Bild gemessen');
    ok(per <= 1.05, `${per.toFixed(2)} Draws je Bild am Tag (Ziel ≤ 1,05)`);
    ok(perFrame(night) >= 1.95 && perFrame(night) <= 2.05, `Nacht ohne Funken: ${perFrame(night).toFixed(2)} Draws je Bild (Himmel + Glühwürmchen erwartet)`);
    ok(perFrame(sparks) >= 2.5, `Nacht mit Funken: ${perFrame(sparks).toFixed(2)} Draws je Bild (Funken fehlen)`);
    ok(perFrame(daySparks) >= 1.5, `Tag mit Funken: ${perFrame(daySparks).toFixed(2)} Draws je Bild (Funken fehlen)`);
    return { errors, info: `Tag ${per.toFixed(2)}, Nacht ${perFrame(night).toFixed(2)}, mit Funken ${perFrame(sparks).toFixed(2)} / ${perFrame(daySparks).toFixed(2)} Draws je Bild` };
  },
  // ANIM-11: kein Misch-Korn über laufender Szene; IMP-AUDIT-11: Vignette liegt über dem Titel-Canvas
  async ANIM11_korn_vignette(browser) {
    // reduzierte Bewegung: die Titelszene steht still, zwei Aufnahmen unterscheiden sich nur in dem, was wir umschalten
    const { context, page: p, errors } = await open(browser, { setup: { fx: 'sparsam' }, ctx: { reducedMotion: 'reduce' } });
    await p.waitForFunction(() => document.body.classList.contains('scene'));
    await p.waitForTimeout(1500);
    // Anteil der Bildpunkte, die b gegenüber a um mehr als 6 Stufen (Summe R+G+B) dunkler ist, im fertig zusammengesetzten Bild
    const shot = async () => (await p.screenshot()).toString('base64');
    const darker = (a, b) => p.evaluate(async ([a, b]) => {
      const px = async (b64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        return g.getImageData(0, 0, img.width, img.height).data;
      };
      const [da, db] = [await px(a), await px(b)];
      let n = 0;
      for (let i = 0; i < da.length; i += 4) if (da[i] + da[i + 1] + da[i + 2] - (db[i] + db[i + 1] + db[i + 2]) > 6) n++;
      return n / (da.length / 4);
    }, [a, b]);
    const withV = await shot();
    const again = await shot();
    await p.addStyleTag({ content: 'body.scene .title-view::before { display: none !important; }' });
    await p.waitForTimeout(300);
    const withoutV = await shot();
    const dark = await darker(withoutV, withV);
    const noise = Math.max(await darker(withV, again), await darker(again, withV));
    const r = await p.evaluate(() => {
      const grain = getComputedStyle(document.body, '::before').display;
      const tv = document.querySelector('.title-view');
      const z = getComputedStyle(tv, '::before').zIndex;
      const canvasZ = getComputedStyle(document.getElementById('title-canvas')).zIndex;
      return { grain, z, canvasZ };
    });
    await context.close();
    // Querformat: die Vignette legt keinen Schleier über den Mond (Mondhelligkeit mit / ohne Vignette)
    const moon = {};
    for (const [w, h] of [[960, 540], [844, 390]]) {
      const q = await open(browser, { viewport: { width: w, height: h }, setup: { fx: 'sparsam' }, ctx: { reducedMotion: 'reduce' } });
      await q.page.waitForFunction(() => document.body.classList.contains('scene'));
      await q.page.waitForTimeout(1500);
      // mittlere Luminanz 13×13 um den hellsten Punkt außerhalb von Titel und Knöpfen (das ist der Mond)
      const lum = (b64, at) => q.page.evaluate(async ([b64, at]) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        const { data: d, width: W } = g.getImageData(0, 0, img.width, img.height);
        const L = (x, y) => { const k = (y * W + x) * 4; return 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]; };
        if (!at) {
          const rects = [...document.querySelectorAll('.masthead, .title-actions')].map((e) => e.getBoundingClientRect());
          const inText = (x, y) => rects.some((r) => x > r.left - 8 && x < r.right + 8 && y > r.top - 8 && y < r.bottom + 8);
          let best = -1;
          for (let y = 0; y < img.height * 0.5; y += 2) for (let x = 0; x < W; x += 2) if (!inText(x, y) && L(x, y) > best) { best = L(x, y); at = [x, y]; }
        }
        let sum = 0, n = 0;
        for (let y = at[1] - 6; y <= at[1] + 6; y++) for (let x = at[0] - 6; x <= at[0] + 6; x++) if (x >= 0 && y >= 0 && x < W && y < img.height) { sum += L(x, y); n++; }
        return { at, lum: sum / n };
      }, [b64, at]);
      const tag = await q.page.addStyleTag({ content: 'body.scene .title-view::before { display: none !important; }' });
      await q.page.waitForTimeout(300);
      const without = await lum((await q.page.screenshot()).toString('base64'));
      await tag.evaluate((e) => e.remove());
      await q.page.waitForTimeout(300);
      const withV = await lum((await q.page.screenshot()).toString('base64'), without.at);
      await q.context.close();
      errors.push(...q.errors);
      moon[`${w}×${h}`] = { ohne: Math.round(without.lum), mit: Math.round(withV.lum) };
    }
    const pct = (v) => `${(v * 100).toFixed(1)} %`;
    console.log(`  ANIM11 Mond im Querformat: ${JSON.stringify(moon)}`);
    for (const [k, m] of Object.entries(moon)) ok(m.mit >= 0.95 * m.ohne, `Vignette legt bei ${k} einen Schleier über den Mond (${m.mit} statt ${m.ohne})`);
    console.log(`  ANIM11: Korn ${r.grain}, Vignette z ${r.z}, Canvas z ${r.canvasZ}; Vignette dunkelt ${pct(dark)} der Bildpunkte ab (Rauschen ${pct(noise)})`);
    ok(r.grain === 'none', 'Papierkorn mischt über der Titelszene');
    ok(Number(r.z) > Number(r.canvasZ), `Vignette (z ${r.z}) liegt unter dem Canvas (z ${r.canvasZ})`);
    ok(noise < 0.005, `Titelbild steht nicht still (Rauschen ${pct(noise)}), Vergleich ungültig`);
    ok(dark > 0.1, `Vignette dunkelt nur ${pct(dark)} der Bildpunkte ab (über der Szene erwartet: ≈ 30 %)`);
    return { errors, info: 'Korn aus, Vignette über der Szene' };
  },
  // IMP-AUDIT-12: Ring der Ereigniskarte am richtigen Ort (Abweichung ≤ 2 px)
  async IMP12_rechteck(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'neumond' } });
    await p.click('#btn-quick');
    await toStep(p, 'Ereignis ziehen');
    await p.waitForTimeout(800);
    const r = await p.evaluate(() => {
      const a = window.__fx.lastRect, b = document.getElementById('step-card').getBoundingClientRect();
      return a ? Math.max(Math.abs(a.top - b.top), Math.abs(a.left - b.left), Math.abs(a.height - b.height)) : -1;
    });
    await context.close();
    console.log(`  IMP12: Abweichung ${r} px`);
    ok(r >= 0 && r <= 2, `Funken-Rechteck weicht um ${r} px von der Karte ab`);
    return { errors, info: `${r} px` };
  },
  // ANIM-08: kein externer Sprite mehr; Dokumentzahl bleibt nach vielen Schritten konstant
  async ANIM08_sprite(browser) {
    const { context, page: p, cdp, errors } = await open(browser, { setup: { fx: 'aus' } });
    const ext = await p.locator('use[href*="sprite.svg"]').count();
    await p.click('#btn-quick');
    const docs = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'Documents').value;
    const before = await docs();
    for (let i = 0; i < 30; i++) await advance(p);
    const after = await docs();
    // jedes <use> findet sein Ziel im Inline-Sprite (Seite und von art() gebaute Figuren)
    const uses = await p.evaluate(() => {
      const all = [...document.querySelectorAll('use')];
      return { n: all.length, missing: [...new Set(all.filter((u) => !document.querySelector(u.getAttribute('href'))).map((u) => u.getAttribute('href')))] };
    });
    await context.close();
    console.log(`  ANIM08: externe <use> ${ext}, Dokumente ${before} → ${after}, <use> ${uses.n}, ohne Ziel ${uses.missing.length}`);
    ok(ext === 0, `${ext} externe Sprite-Verweise`);
    ok(after <= before, `Dokumente wachsen ${before} → ${after}`);
    ok(uses.n > 0 && uses.missing.length === 0, `<use> ohne Ziel: ${uses.missing.join(', ')}`);
    return { errors, info: `Dokumente ${before} → ${after}` };
  },
  // ANIM-09 im kleinen Fenster: Titel und Spiel zeichnen 30 Bilder/s, deutlich unter dem Bildschirmtakt (60 Hz),
  // so dass sich zeigt, ob die Szenen zwischen zwei Bildern ruhen. Seit 6.4 „voll“: „sparsam“ ruht im Spiel ganz
  async ANIM09_takt_klein(browser) {
    const { context, page: p, cdp, errors } = await open(browser, { setup: { fx: 'voll' }, viewport: { width: 320, height: 568 } });
    await p.waitForTimeout(1500);
    const title = await measure(p, cdp, 4000);
    await p.click('#btn-quick');
    await p.waitForTimeout(6000);
    const game = await measure(p, cdp, 5000);
    await context.close();
    console.log(`  ANIM09k Titel: ${fmt(title)}\n  ANIM09k Spiel: ${fmt(game)}`);
    ok(title.frames > 5 && game.frames > 5, `Szene zeichnet nicht: Titel ${title.frames}, Spiel ${game.frames} Bilder/s`);
    ok(title.raf <= 1.2 * title.frames + 1, `Titel: ${title.raf} rAF/s für ${title.frames} Bilder/s`);
    ok(game.raf <= 1.2 * game.frames + 1, `Spiel: ${game.raf} rAF/s für ${game.frames} Bilder/s`);
    return { errors, info: `Titel ${title.raf}/${title.frames}, Spiel ${game.raf}/${game.frames}` };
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
