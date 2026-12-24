// Ohne-Ton-Modus und „Eigene Musik weiterlaufen lassen“: Schalter, Speicherung und iOS-Audio-Sitzung.
// Aufruf: node tests/e2e/audio-mode.cjs <url>
const { ok, open, setupState, run } = require('./lib.cjs');

// navigator.audioSession nachstellen (nur Safari hat es) und an den AudioContext kommen
async function start(browser, opts) {
  const r = await open(browser, opts);
  const p = r.page;
  await p.addInitScript(() => {
    Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' }, configurable: true });
    const AC = window.AudioContext;
    window.AudioContext = class extends AC { constructor() { super(); window.__ctx = this; } };
  });
  r.sounds = [];
  p.on('request', (q) => { if (q.url().includes('/sounds/')) r.sounds.push(q.url()); });
  await p.reload();
  return r;
}
const session = (p) => p.evaluate(() => navigator.audioSession.type);
const toggle = (p, id) => p.$eval(id, (el) => el.click()); // Schalter liegen in einem Einrichtungs-Schritt
const ctxState = async (p, state) => { await p.waitForFunction((s) => window.__ctx?.state === s, state, { timeout: 3000 }); };

run({
  async A_standard_und_eigene_musik(browser) {
    const { page: p, errors } = await start(browser);
    await p.click('#btn-quick');
    await ctxState(p, 'running');
    ok((await session(p)) === 'playback', `Sitzung ${await session(p)} statt playback`);
    await toggle(p, '#ownmusic-setup');
    ok((await session(p)) === 'ambient', `Sitzung ${await session(p)} statt ambient`);
    ok((await setupState(p)).ownMusic === true, 'nicht gespeichert');
    await p.reload();
    ok(await p.isChecked('#ownmusic-setup'), 'nach Neuladen nicht angehakt');
    return { errors, info: 'ambient, gespeichert' };
  },

  async B_ohne_ton(browser) {
    const r = await start(browser, { setup: { silent: true } });
    const { page: p, errors } = r;
    ok(await p.isChecked('#silent-setup'), 'gespeicherter Ohne-Ton-Modus nicht angehakt');
    ok((await setupState(p)).silent === true, 'Ohne-Ton-Modus beim Start verloren');
    await p.click('#btn-quick');
    await p.click('#btn-next');
    await ctxState(p, 'suspended');
    ok((await session(p)) === 'auto', `Sitzung ${await session(p)} statt auto`);
    ok(r.sounds.length === 0, `trotzdem geladen: ${r.sounds.length}`);
    ok(!(await p.isVisible('#step-muted')), 'Hinweis im Ohne-Ton-Modus');
    await p.keyboard.press('t');
    await ctxState(p, 'running');
    ok((await session(p)) === 'playback', 'Taste T: Sitzung nicht zurück');
    ok((await setupState(p)).silent === false, 'Taste T nicht gespeichert');
    await toggle(p, '#btn-mute');
    await ctxState(p, 'suspended');
    ok((await p.getAttribute('#btn-mute', 'aria-pressed')) === 'true', 'Knopf nicht gedrückt');
    return { errors, info: 'still, angehalten, nichts geladen' };
  },

  async C_standard_lautstaerke(browser) {
    const fresh = await open(browser, { setup: { volume: undefined } });
    for (const id of ['#volume', '#menu-volume']) {
      const v = await fresh.page.inputValue(id);
      ok(v === '0.9', `${id} steht auf ${v} statt 0.9`);
    }
    ok((await setupState(fresh.page)).volume === 0.9, 'Standard nicht 0.9 gespeichert');
    const kept = await open(browser, { setup: { volume: 0.8, curve: 2 } });
    ok((await kept.page.inputValue('#volume')) === '0.8', 'bewusst gewählte 0.8 überschrieben');
    const old = await open(browser, { setup: { volume: 0.8 } }); // Stand aus der linearen Zeit
    ok((await old.page.inputValue('#volume')) === '0.9', 'alter Standard 0.8 nicht angehoben');
    ok((await setupState(old.page)).curve === 2, 'Marke nicht gespeichert');
    await old.page.$eval('#volume', (el) => { el.value = '0.8'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
    await old.page.reload();
    ok((await old.page.inputValue('#volume')) === '0.8', 'selbst gewählte 0.8 erneut angehoben');
    return { errors: [...fresh.errors, ...kept.errors, ...old.errors], info: 'neu 0.9, alter Standard einmalig angehoben' };
  },

  async D_ohne_audiositzung_kein_musikschalter(browser) {
    const { page: p, errors } = await open(browser);
    const hidden = await p.$eval('#ownmusic-setup', (el) => el.closest('label').hidden);
    ok(hidden === !(await p.evaluate(() => 'audioSession' in navigator)), 'Musik-Schalter trotz fehlender Audio-Sitzung sichtbar');
    const stubbed = await start(browser);
    ok(!(await stubbed.page.$eval('#ownmusic-setup', (el) => el.closest('label').hidden)), 'Schalter mit Audio-Sitzung versteckt');
    return { errors: [...errors, ...stubbed.errors], info: 'Schalter nur mit Audio-Sitzung' };
  },

  async E_ohne_ton_probe_gesperrt(browser) {
    const { page: p, errors } = await open(browser, { setup: { silent: true } });
    const disabled = () => p.$$eval('[data-preview]', (bs) => bs.map((b) => b.disabled));
    ok((await disabled()).every(Boolean), 'Probe-Knöpfe im Ohne-Ton-Modus nicht gesperrt');
    ok((await p.textContent('#test-tone-note')).includes('„Ton aus“'), 'kein Hinweis am Testton');
    await toggle(p, '#silent-setup');
    ok((await disabled()).every((d) => !d), 'Probe-Knöpfe bleiben gesperrt');
    ok((await p.textContent('#test-tone-note')).includes('Stummschalter'), 'alter Hinweis fehlt');
    return { errors, info: 'gesperrt mit Hinweis, danach wieder frei' };
  },

  async G_ohne_ton_menue(browser) {
    const { page: p, errors } = await open(browser, { setup: { silent: true } });
    await p.click('#btn-quick');
    await p.click('#btn-menu'); // baut das Menü neu auf
    const sounds = () => p.$$eval('#menu-sounds button', (bs) => bs.map((b) => b.disabled));
    ok((await sounds()).length > 0, 'keine Einzel-Sounds im Menü');
    ok((await sounds()).every(Boolean), 'Einzel-Sounds im Ohne-Ton-Modus nicht gesperrt');
    ok((await p.textContent('#mix-note')).includes('Bei „Ton aus“ ist keine Probe möglich.'), 'kein Hinweis an der Klang-Mischung');
    await toggle(p, '#btn-mute'); // bei offenem Menü
    ok((await sounds()).every((d) => !d), 'Einzel-Sounds bleiben gesperrt');
    ok(!(await p.textContent('#mix-note')).includes('Ton aus'), 'Hinweis bleibt stehen');
    return { errors, info: 'gesperrt mit Hinweis, auch nach Neuaufbau' };
  },

  async H_probe_waehrend_rollen_sound(browser) {
    const { page: p, errors } = await open(browser);
    await p.click('#btn-quick');
    await p.waitForFunction(() => document.body.classList.contains('playing'));
    await p.click('#btn-menu');
    await p.click('#menu summary:has-text("Klang-Mischung")');
    await p.click('#menu [data-preview="atmo"]');
    const note = () => p.textContent('#mix-note');
    await p.waitForFunction(() => document.getElementById('mix-note').textContent === 'Probe geht erst, wenn der Rollen-Ton fertig ist.', null, { timeout: 2000 })
      .catch(async () => { throw new Error(`kein Hinweis: ${await note()}`); });
    await p.waitForFunction(() => document.getElementById('mix-note').textContent.startsWith('Jede Ebene'), null, { timeout: 6000 });
    return { errors, info: 'kurzer Hinweis, danach wieder der alte Text' };
  },

  async F_hilfe_nennt_taste_t(browser) {
    const { page: p, errors } = await open(browser);
    const help = await p.$$eval('#help li', (ls) => ls.map((l) => l.textContent).find((t) => t.includes('Klicker')));
    ok(/T Ton aus\/an/.test(help), `Hilfe nennt T nicht: ${help}`);
    return { errors, info: 'T steht in der Hilfe' };
  },

  // „Nochmal“ kann ohne Ton nichts tun: unten gesperrt, sofort beim Umschalten (im Menü steht es nicht mehr, Polish F4)
  async G_ohne_ton_nochmal_gesperrt(browser) {
    const { page: p, errors } = await open(browser, { setup: { silent: true } });
    const off = async () => [await p.isDisabled('#btn-replay')];
    await p.click('#btn-quick');
    ok((await off()).every(Boolean), `ohne Ton nicht gesperrt: ${await off()}`);
    // die Schnellaktionen bleiben bei „Ton aus“ nutzbar, deshalb kein Sperr-Hinweis
    const note = () => p.$eval('#quick-note', (el) => (el.hidden ? '' : el.textContent));
    ok((await note()) === '', `Hinweis ohne Ton: „${await note()}“`);
    ok(!(await p.isDisabled('#btn-skip')), '„Ohne Ton weiter“ bei „Ton aus“ gesperrt');
    await p.keyboard.press('t');
    ok((await off()).every((v) => !v), `mit Ton noch gesperrt: ${await off()}`);
    ok((await note()) === '', `Hinweis mit Ton: „${await note()}“`);
    await toggle(p, '#btn-mute');
    ok((await off()).every(Boolean), `nach „Ton aus“ nicht gesperrt: ${await off()}`);
    return { errors, info: 'gesperrt ohne Ton, frei mit Ton' };
  },
});
