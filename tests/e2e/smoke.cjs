// Browser-Smoke-Test für den Werwolf-Erzähler. Aufruf: node tests/e2e/smoke.cjs <url> [screenshot-ordner]
// Fehlende Sound-Dateien (404 unter /sounds/) werden ignoriert, alle anderen Konsolenfehler lassen den Test scheitern.
const { chromium } = require('playwright');

(async () => {
  const url = process.argv[2] || 'http://localhost:8080/';
  const out = process.argv[3];
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: out ? 2 : 1 })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !(m.location().url || '').includes('/sounds/')) errors.push(m.text());
  });
  const text = (sel) => page.textContent(sel).then((t) => t.trim());
  const expect = (actual, wanted, what) => { if (actual !== wanted) throw new Error(`${what}: "${actual}" statt "${wanted}"`); };

  await page.goto(url);
  // Titelbild → Einrichtung in vier Schritten
  if (!(await page.isVisible('#btn-setup')) || (await page.isVisible('#btn-quick'))) throw new Error('Titelbild beim ersten Besuch falsch');
  await page.click('#btn-setup');
  await page.waitForSelector('#wizard:not([hidden])');
  await page.click('#modes button[data-mode="neumond"]');
  await page.click('#btn-wiz-next');
  const roleCount = await page.locator('#roles li').count();
  expect(roleCount, 13, 'Rollen im Neumond-Modus');
  expect(await text('#role-count'), '13 Rollen gewählt', 'Rollen-Zähler');
  if (out) await page.screenshot({ path: `${out}/start.png` });
  await page.reload(); // Schritt und Auswahl überstehen Neuladen
  if (!(await page.isVisible('#roles li'))) throw new Error('Einrichtungs-Schritt nach Neuladen verloren');
  await page.click('#btn-wiz-back');
  expect(await page.getAttribute('#modes button[data-mode="neumond"]', 'aria-pressed'), 'true', 'Spielart nach Neuladen');
  await page.click('.wiz-dots button[data-goto="4"]');
  if (!(await page.isVisible('#btn-start')) || (await page.isVisible('#btn-wiz-next'))) throw new Error('Schritt 4 ohne Startknopf');

  await page.click('#btn-start');
  expect(await text('#phase'), 'Die erste Nacht', 'Phase');
  if (!(await page.isDisabled('#btn-prev'))) throw new Error('Zurück am ersten Schritt nicht gesperrt');
  if ((await page.locator('#first-hint, #dead-strip').count()) !== 0) throw new Error('Alter Hinweis/Rollenleiste noch da');
  expect(await page.getAttribute('#btn-prev', 'aria-label'), 'Zurück', 'Zurück-Beschriftung');
  const pb = await page.locator('#btn-prev').boundingBox();
  if (pb.width < 44 || pb.height < 44) throw new Error('Zurück-Knopf zu klein');
  expect(await text('#step-label'), 'Nacht beginnt', 'Schritt');
  expect(await text('#up-next'), 'Als Nächstes: Dieb', 'Vorschau');

  // Nacht 1 Neumond hat 10 Schritte → 9× Weiter + 1× Tastatur = Morgen
  for (let i = 0; i < 9; i++) await page.click('#btn-next');
  expect(await text('#up-next'), 'Als Nächstes: Morgen', 'Vorschau vor dem Morgen');
  await page.locator('body').focus();
  await page.keyboard.press('ArrowRight');
  expect(await text('#phase'), 'Der erste Tag', 'Phase nach der Nacht');
  expect(await text('#step-label'), 'Morgen', 'Schritt nach der Nacht');
  if (!(await page.evaluate(() => document.body.classList.contains('day')))) throw new Error('Tag-Klasse fehlt am Morgen');
  if (out) await page.screenshot({ path: `${out}/tag.png` });

  await page.click('#btn-prev');
  expect(await text('#step-label'), 'Verzauberte', 'Zurück');

  // Neu laden → Spiel fortsetzen
  await page.reload();
  if (await page.isHidden('#btn-resume')) throw new Error('"Spiel fortsetzen" fehlt nach Neuladen');
  await page.click('#btn-resume');
  expect(await text('#step-label'), 'Verzauberte', 'Fortgesetzter Schritt');

  // Seherin als tot markieren, Spiel beenden
  await page.click('#btn-menu');
  // Sound-Buttons im Menü (Neumond, alle Rollen)
  const sounds = page.locator('#menu-sounds');
  if ((await sounds.locator('button:has-text("Jäger schießt")').count()) !== 1) throw new Error('Menü-Button "Jäger schießt" fehlt');
  if ((await sounds.locator('button:has-text("Der Alte")').count()) !== 1) throw new Error('Menü-Button "Der Alte" fehlt');
  const labelBefore = await text('#step-label');
  await sounds.locator('button:has-text("Der Alte")').click();
  if (!(await page.isVisible('#menu'))) throw new Error('Menü schließt nach Sound-Button');
  expect(await text('#step-label'), labelBefore, 'Schritt nach Menü-Sound');
  // Klang-Mischung: vier Regler mit Probe, Werte bleiben gespeichert
  await page.click('.mixer summary');
  if ((await page.locator('.mixer [data-level]').count()) !== 4) throw new Error('Klang-Mischung: nicht 4 Regler');
  await page.fill('#menu-level-bed', '0.3');
  await page.locator('#menu-level-bed').dispatchEvent('input');
  for (const k of ['fx', 'atmo', 'bed', 'ev']) await page.click(`#menu [data-preview="${k}"]`);
  if (!(await page.isVisible('#menu'))) throw new Error('Menü schließt nach Probehören');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('werwolf-setup')).levels);
  if (saved?.bed !== 0.3) throw new Error(`Pegel Spannung nicht gespeichert: ${JSON.stringify(saved)}`);
  await page.check('#dead-list input[value="seherin"]');
  // Spielende im eigenen Dialog: Sieger antippen beendet sofort (ein Fehltipp lässt sich mit „Zurück ins Spiel“ zurücknehmen)
  await page.click('#btn-end-open');
  await page.click('#winners button:has-text("Dorf gewinnt")');
  if (await page.isVisible('#confirm')) throw new Error('Rückfrage beim Sieger');
  await page.waitForFunction(() => document.getElementById('phase').textContent === 'Spielende', null, { timeout: 3000 }).catch(() => {});
  expect(await text('#phase'), 'Spielende', 'Spielende');
  expect(await text('#step-label'), 'Dorf gewinnt', 'Sieger');
  if (!(await text('#end-recap')).includes('Seherin')) throw new Error('Bilanz nennt die tote Seherin nicht');
  if (out) await page.screenshot({ path: `${out}/ende.png` });
  // „Neu einrichten“ behält das beendete Spiel; nach Neuladen noch ansehbar und zurücknehmbar
  await page.click('#btn-again');
  if (!(await page.isVisible('#start'))) throw new Error('Start nach "Neu einrichten" fehlt');
  await page.reload();
  expect(await text('#resume-title'), 'Letztes Spiel ansehen', 'Beendetes Spiel auf dem Start');
  await page.click('#btn-resume');
  expect(await text('#phase'), 'Spielende', 'Beendetes Spiel geöffnet');
  // Spielende zurücknehmen
  await page.click('#btn-unend');
  expect(await text('#step-label'), labelBefore, 'Zurück ins Spiel');
  await page.click('#btn-menu');
  if (!(await page.isChecked('#dead-list input[value="seherin"]'))) throw new Error('Tote Seherin nicht im Menü abgehakt');
  await page.click('#btn-close-x');
  // Sonderfälle: ein Schritt mit Knöpfen je Fall
  while ((await text('#step-label')) !== 'Was ist heute passiert?') await page.click('#btn-next');
  if ((await page.locator('#cases button:visible').count()) !== 4) throw new Error('Sonderfall-Knöpfe fehlen');
  await page.click('#cases button >> nth=0');
  if ((await page.getAttribute('#cases button >> nth=0', 'aria-pressed')) !== 'true') throw new Error('Gespielter Fall nicht markiert');
  expect(await text('#up-next'), 'Als Nächstes: Nacht 2', 'Vorschau nach den Sonderfällen');

  // Tag 2 (Neumond): Jäger am Morgen, Ereigniskarte sperrt Weiter bis zur Bestätigung, übersteht Neuladen
  while ((await text('#step-label')) !== 'Opfer verkünden') await page.click('#btn-next');
  if ((await page.locator('#cases button:visible:has-text("Jäger schießt")').count()) !== 1) throw new Error('Jäger fehlt am Morgen');
  await page.click('#btn-next');
  expect(await text('#step-label'), 'Ereignis ziehen', 'Ereignis an Tag 2');
  if (!(await page.isDisabled('#btn-next'))) throw new Error('Weiter beim Ereignis nicht gesperrt');
  await page.keyboard.press('ArrowRight');
  expect(await text('#step-label'), 'Ereignis ziehen', 'Pfeiltaste überspringt das Ereignis nicht');
  await page.click('#event-kind button[data-kind="dauerhaft"]');
  await page.fill('#event-title', 'Testkarte');
  await page.click('#btn-event-done');
  if (await page.isDisabled('#btn-next')) throw new Error('Weiter nach Bestätigung noch gesperrt');
  if (!(await text('#event-summary')).includes('Testkarte · Dauerhaft')) throw new Error('Ereignis-Zusammenfassung fehlt');
  expect(await text('#events-badge'), '1 Ereignis', 'Ereignis-Anzeige');
  await page.reload();
  await page.click('#btn-resume');
  expect(await text('#step-label'), 'Ereignis ziehen', 'Ereignis nach Neuladen');
  if (await page.isDisabled('#btn-next')) throw new Error('Bestätigung nach Neuladen verloren');
  await page.click('#btn-next');
  await page.click('#btn-prev');
  if (!(await page.isVisible('#event-done'))) throw new Error('Bestätigung nach Zurück verloren');
  await page.click('#events-badge');
  if ((await page.locator('#events-list li').count()) !== 1) throw new Error('Ereignis fehlt im Menü');
  const overLabel = await page.getAttribute('#events-list button:has-text("Ist vorbei")', 'aria-label');
  if (!overLabel.startsWith('Ist vorbei')) throw new Error(`Name weicht vom sichtbaren Text ab: ${overLabel}`);
  await page.click('#events-list button:has-text("Ist vorbei")');
  await page.click('#btn-close');
  if (await page.isVisible('#events-badge')) throw new Error('Beendetes Ereignis noch aktiv angezeigt');
  // Abbrechen ohne Sieger braucht Bestätigung
  await page.click('#btn-menu');
  await page.click('#btn-end-open');
  await page.click('#btn-new');
  expect(await text('#confirm-no'), 'Weiterspielen', 'Ablehnen beim Abbruch ohne Sieger');
  await page.click('#confirm-yes');
  await page.waitForSelector('#start.active', { timeout: 3000 }).catch(() => {});
  if (!(await page.isVisible('#start'))) throw new Error('Start-Bildschirm nach Neues Spiel fehlt');
  if (await page.isVisible('#btn-resume')) throw new Error('Fortsetzen nach Neues Spiel noch sichtbar');
  expect(await page.getAttribute('#modes button[data-mode="neumond"]', 'aria-pressed'), 'true', 'Spielart gemerkt');

  // Beschädigter Spielstand wird verworfen
  await page.evaluate(() => localStorage.setItem('werwolf-game', '{"mode":"neumond","roles":[],"dead":[],"round":1,"index":99,"ended":null}'));
  await page.reload();
  if (await page.isVisible('#btn-resume')) throw new Error('Beschädigter Spielstand wurde nicht verworfen');

  // Layouts: Ablauf-Liste nur breit, kein Überlauf quer/breit
  for (const [w, h, listVisible] of [[390, 844, false], [844, 390, false], [1280, 800, true], [1920, 1080, true]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(() => { localStorage.removeItem('werwolf-game'); sessionStorage.clear(); });
    await page.goto(url);
    await page.click('#btn-quick');
    await page.waitForFunction(() => document.getElementById('step-label').textContent !== '');
    if ((await page.isVisible('#round-list')) !== listVisible) throw new Error(`Ablauf-Liste bei ${w}x${h} falsch`);
    const over = await page.evaluate(() => document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth);
    if (over) throw new Error(`Spiel-Bildschirm läuft bei ${w}x${h} über`);
    if (!(await page.isVisible('#btn-next'))) throw new Error(`Weiter fehlt bei ${w}x${h}`);
  }

  await browser.close();
  if (errors.length) throw new Error(`Konsolenfehler:\n${errors.join('\n')}`);
  console.log('werwolf smoke ok');
})().catch((e) => { console.error(e); process.exit(1); });
