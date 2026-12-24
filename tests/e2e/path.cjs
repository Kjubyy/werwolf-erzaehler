// Schrittleiste „Glühwürmchen-Pfad“ auf breiten Bildschirmen.
// Aufruf: node tests/e2e/path.cjs <url> [Name-Präfix]   (SHOTS=<ordner> legt Belegbilder ab)
const { open, run, ok, label, endWith } = require('./lib.cjs');

const out = process.env.SHOTS;
const ROLES = ['seherin', 'hexe', 'amor', 'dieb', 'hauptmann'];
const ALL = [...ROLES, 'jaeger', 'maedchen', 'heiler', 'floetenspieler', 'alter', 'suendenbock', 'dorfdepp'];
const start = async (browser, { fx = 'voll', size = [1440, 810], mode = 'standard', chosen = ROLES, reduced = true } = {}) => {
  const t = await open(browser, { setup: { fx, mode, chosen: { [mode]: chosen } }, ctx: { viewport: { width: size[0], height: size[1] }, reducedMotion: reduced ? 'reduce' : 'no-preference' } });
  await t.page.click('#btn-quick');
  await t.page.waitForSelector('#round-list li.now');
  return t;
};
const shot = (p, name) => out && p.screenshot({ path: `${out}/${name}.png` });
const classes = (p) => p.$$eval('#round-list li', (els) => els.map((e) => ['past', 'now', 'next', 'far'].find((c) => e.classList.contains(c))));
const landed = (p) => p.waitForFunction(() => !document.querySelector('#round-list.swap') && !document.querySelector('#round-list .flying'), null, { timeout: 8000 });
// Abstand des Glühwürmchens zur Mitte des aktuellen Schritts (senkrecht)
const off = (p) => p.evaluate(() => {
  const r = (s) => document.querySelector(s).getBoundingClientRect();
  return Math.abs(r('#round-list .fly').top - (r('#round-list li.now').top + r('#round-list li.now').height / 2));
});
const next = async (p) => {
  if (await p.isDisabled('#btn-next')) { await p.click('#event-kind button[data-kind="sofort"]'); await p.click('#btn-event-done'); }
  await p.click('#btn-next');
};

run({
  'P1 Sichtbar sind Vergangenes, der aktuelle und der nächste Schritt': async (browser) => {
    const t = await start(browser);
    for (let i = 0; i < 4; i++) {
      const c = await classes(t.page);
      ok(c.every((x, j) => x === (j < i ? 'past' : j === i ? 'now' : j === i + 1 ? 'next' : 'far')), `Schritt ${i}: ${c}`);
      ok((await t.page.textContent('#round-list li.now')).replace(/\u00ad/g, '') === (await label(t.page)).replace(/\u00ad/g, ''), 'Leiste und Karte nennen verschiedene Schritte');
      await t.page.click('#btn-next');
    }
    await landed(t.page);
    await t.page.waitForTimeout(700);
    ok(await t.page.$eval('#round-list li.far svg', (e) => getComputedStyle(e).opacity) === '0', 'spätere Schritte sichtbar');
    await shot(t.page, 'p1-nacht');
    return { errors: t.errors, info: 'ok' };
  },
  'P2 Voll: fliegt trotz „Bewegung reduzieren“ ohne Sprung, danach ruht die Bildschleife': async (browser) => {
    const t = await start(browser);
    await t.page.waitForTimeout(300);
    const track = await t.page.evaluate(() => new Promise((done) => {
      const fly = document.querySelector('#round-list .fly');
      const ys = [];
      document.getElementById('btn-next').click();
      const t0 = performance.now();
      const tick = () => { ys.push(fly.getBoundingClientRect().top); if (performance.now() - t0 < 1900) requestAnimationFrame(tick); else done(ys); };
      tick();
    }));
    const way = Math.abs(track.at(-1) - track[0]);
    const between = track.filter((y) => y > track[0] + 5 && y < track.at(-1) - 5).length;
    ok(way > 20 && between >= 4, `Weg ${way}, Zwischenbilder ${between}`);
    await landed(t.page);
    ok(await off(t.page) < 1, 'landet nicht am Schritt');
    await t.page.waitForTimeout(1500);
    const before = await t.page.$eval('#round-list .fly svg', (e) => e.style.transform);
    ok(before === '', 'Bildschleife läuft nach der Landung weiter');
    return { errors: t.errors, info: `${between} Zwischenbilder` };
  },
  'P3 Sparsam und Aus: sofort am neuen Schritt': async (browser) => {
    const errors = [];
    for (const fx of ['sparsam', 'aus']) {
      const t = await start(browser, { fx });
      await t.page.click('#btn-next');
      ok(await off(t.page) < 1, `${fx}: nicht am Schritt`);
      ok(!(await t.page.$('#round-list .flying')), `${fx}: fliegt`);
      errors.push(...t.errors);
    }
    return { errors, info: 'ok' };
  },
  'P4 Neue Nacht beginnt mit leerem Pfad, Zurück stellt die alte Runde wieder her': async (browser) => {
    const t = await start(browser);
    const n = (await classes(t.page)).length;
    for (let i = 0; i < n - 1; i++) await t.page.click('#btn-next');
    await landed(t.page);
    await t.page.waitForTimeout(900);
    ok(await t.page.$eval('#round-list', (e) => e.classList.contains('sun')), 'Sonne fehlt am Tag');
    await shot(t.page, 'p4-tag');
    await t.page.click('#btn-next');
    await t.page.waitForSelector('#round-list.fresh');
    await landed(t.page);
    ok(!(await t.page.$('#round-list.fresh')) && await off(t.page) < 1, 'neue Nacht: nicht oben angekommen');
    ok((await classes(t.page))[0] === 'now', 'neue Nacht: falscher Schritt');
    await t.page.click('#btn-prev');
    await t.page.waitForTimeout(450);
    await landed(t.page);
    const c = await classes(t.page);
    ok(c.length === n && c.at(-1) === 'now' && await off(t.page) < 1, 'Zurück: falscher Stand');
    // schnelles Tippen über den Rundenwechsel
    await t.page.click('#btn-next'); await t.page.click('#btn-next'); await t.page.click('#btn-next');
    await t.page.waitForTimeout(500);
    await landed(t.page);
    ok((await classes(t.page))[2] === 'now' && await off(t.page) < 1, 'schnelles Tippen: falscher Schritt');
    return { errors: t.errors, info: 'ok' };
  },
  'P5 Alle Rollen: nichts läuft über, kein Name liegt auf Karte oder Knöpfen': async (browser) => {
    const errors = [];
    for (const size of [[900, 600], [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [2560, 1440]]) {
      const t = await start(browser, { fx: 'aus', size, mode: 'neumond', chosen: ALL });
      for (let round = 0; round < 2; round++) {
        const n = (await classes(t.page)).length;
        for (let i = 0; i < n; i++) {
          const bad = await t.page.evaluate(() => {
            const r = (e) => { const b = e.getBoundingClientRect(); return b.width && b.height ? b : null; };
            const others = ['#step-card', '#step-cue', '#track-panel', '#cases', '#event-panel', '#btn-prev', '#btn-next', '.playbar-top', '#dead-chips']
              .map((s) => [s, r(document.querySelector(s))]).filter(([, b]) => b);
            const hits = [];
            for (const li of document.querySelectorAll('#round-list li.now, #round-list li.next')) {
              const range = document.createRange(); range.selectNodeContents(li.querySelector('span'));
              const a = range.getBoundingClientRect();
              for (const [s, b] of others) if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) hits.push(`${li.className}: ${li.textContent} (bis ${Math.round(a.right)}) auf ${s} (ab ${Math.round(b.left)})`);
            }
            const box = document.querySelector('#round-list').getBoundingClientRect();
            if ([...document.querySelectorAll('#round-list li')].at(-1).getBoundingClientRect().bottom > box.bottom + 1) hits.push('Leiste zu hoch');
            if (document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth) hits.push('Seite läuft über');
            return hits;
          });
          ok(!bad.length, `${size.join('x')}: ${bad.join(', ')}`);
          if (round === 1 && i === 3) await shot(t.page, `p5-${size[0]}`);
          await next(t.page);
        }
      }
      errors.push(...t.errors);
    }
    return { errors, info: 'ok' };
  },
  'P6 Spielende leert die Leiste, Zurück ins Spiel stellt sie her; Größenwechsel hält die Stelle': async (browser) => {
    const t = await start(browser);
    await t.page.click('#btn-next');
    await landed(t.page);
    await t.page.setViewportSize({ width: 390, height: 844 });
    ok(!(await t.page.isVisible('#round-list')), 'am Handy sichtbar');
    await t.page.click('#btn-next');
    await t.page.setViewportSize({ width: 1920, height: 1080 });
    await t.page.waitForTimeout(300);
    ok(await off(t.page) < 2, 'nach dem Größenwechsel nicht am Schritt');
    await endWith(t.page, 'Dorf gewinnt');
    await t.page.waitForSelector('#btn-unend', { state: 'visible' });
    ok(await t.page.$eval('#round-list', (e) => !e.children.length), 'Leiste am Spielende nicht leer');
    await t.page.click('#btn-unend');
    await t.page.waitForSelector('#round-list li.now');
    ok(await off(t.page) < 2, 'nach Zurück ins Spiel nicht am Schritt');
    return { errors: t.errors, info: 'ok' };
  },
});
