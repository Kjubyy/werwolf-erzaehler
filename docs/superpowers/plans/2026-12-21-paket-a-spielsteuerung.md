# Paket A · Spiel-Steuerung – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Im Spiel nur noch Weiter, einen kleinen Zurück-Knopf und ☰ oben rechts; Nochmal/Ohne Ton ins Menü; tote Rollen beim Schritt „Opfer verkünden“ abhaken; Hausregel „Tote Rollen trotzdem aufrufen“.

**Architecture:** Statische PWA ohne Build (ES-Module). Die Hausregel ist ein Feld im Spielstand (`callDead`), das `flow.js` beim Erzeugen der Nacht auswertet; alles Übrige ist Markup, CSS und Verdrahtung in `js/app.js`.

**Tech Stack:** HTML/CSS/JS, `node --test` (Unit), Playwright (`tests/e2e/smoke.cjs`, `tests/e2e/journeys.cjs`).

## Global Constraints

- Spec: `docs/superpowers/specs/2026-12-21-produkt-look-design.md`, Abschnitt „Paket A“.
- Deutsche Oberfläche; keine Emoji; Symbole nur aus `icons/sprite.svg`.
- Tippflächen mindestens 44 × 44 px; jeder Knopf ohne sichtbaren Text hat `aria-label`.
- Spielstand bleibt abwärtskompatibel: alte Stände ohne `callDead` laden mit `callDead: false`.
- Nach jeder Aufgabe: `npm test` grün; nach Aufgabe 4 zusätzlich Smoke und Journeys lokal und live.
- Service Worker: `CACHE` am Ende auf `werwolf-v22`.
- Commit-Nachrichten enden mit den Co-Authored-By/Claude-Session-Zeilen.

---

### Task 1: Hausregel `callDead` in Ablauf, Spielstand und Speicher

**Files:**
- Modify: `js/flow.js` (`context`, `pick`), `js/game.js` (`createGame`, neu `setCallDead`), `js/storage.js` (`parseGame`)
- Test: `tests/flow.test.js`, `tests/game.test.js`, `tests/storage.test.js`

**Interfaces:**
- Produces: `buildRound({ ..., callDead })` – bei `callDead: true` bleiben tote Rollen in der Nacht, Schritt trägt `dead: true`; sonst wie bisher (`dead: false`).
- Produces: `createGame(mode, roles, { eventEvery, callDead })`, `setCallDead(g, on) → g` (aktueller Schritt bleibt erhalten).

- [ ] **Step 1: Failing tests**

`tests/flow.test.js`:
```js
test('Hausregel: tote Rollen werden weiter aufgerufen und markiert', () => {
  const cfg = { mode: 'neumond', roles: all('neumond'), round: 2, dead: ['seherin'] };
  assert.ok(!buildRound(cfg).some((s) => s.id === 'seherin'));
  const s = buildRound({ ...cfg, callDead: true }).find((x) => x.id === 'seherin');
  assert.equal(s.dead, true);
  assert.equal(buildRound({ ...cfg, callDead: true }).find((x) => x.id === 'werwolf').dead, false);
});
```
`tests/game.test.js`:
```js
test('setCallDead behält den aktuellen Schritt', () => {
  let g = createGame('standard', ['seherin', 'hexe']);
  g = setDead(g, 'seherin', true);
  while (currentStep(g).id !== 'hexe') g = next(g);
  const h = setCallDead(g, true);
  assert.equal(h.callDead, true);
  assert.equal(currentStep(h).id, 'hexe');
});
```
`tests/storage.test.js`:
```js
test('callDead: alter Stand ohne Feld lädt als false, true bleibt true', () => {
  const base = { mode: 'standard', roles: [], dead: [], round: 1, index: 0, ended: null };
  assert.equal(parseGame(JSON.stringify(base)).callDead, false);
  assert.equal(parseGame(JSON.stringify({ ...base, callDead: true })).callDead, true);
});
```

- [ ] **Step 2:** `npm test` → die drei Tests schlagen fehl (`setCallDead` fehlt, `dead` undefined, `callDead` undefined).

- [ ] **Step 3: Implementierung**

`js/flow.js`:
```js
function context({ mode, roles = [], round = 1, dead = [], eventEvery = 1, callDead = false }) {
  const allowed = new Set(rolesForMode(mode).map((r) => r.id));
  const has = (id) => allowed.has(id) && roles.includes(id);
  const isDead = (id) => dead.includes(id);
  return { neumond: mode === 'neumond', round, eventEvery, has, isDead,
    // Hausregel: Karten bleiben verdeckt, tote Rollen werden zum Schein weiter aufgerufen
    alive: (id) => has(id) && (callDead || !isDead(id)),
    living: (id) => has(id) && !isDead(id) };
}
```
In `pick` den Schritt um `dead: c.isDead(id)` ergänzen; Sonderfall-Knöpfe nutzen weiter `c.living` (ein toter Jäger schießt nicht):
```js
      dead: phase === 'night' && c.isDead(id),
      cases: optional
        ? CASES.filter((x) => c.living(x.id)).map((x) => caseItem(x))
        : (cases ?? []).filter((x) => c.living(x.id)).map((x) => caseItem(CASES.find((k) => k.id === x.id), x.hint)),
```
und in `DAY` bei `sonderfaelle`: `when: (c) => CASES.some((x) => c.living(x.id))`, bei `abstimmung` im Cue `c.living('suendenbock')`.

`js/game.js`:
```js
export function createGame(mode, roles, { eventEvery = 1, callDead = false } = {}) {
  return { mode, roles: [...roles], dead: [], round: 1, index: 0, ended: null, eventEvery, callDead, events: {} };
}
// Wie setDead: den aktuellen (oder nächsten vorhandenen) Schritt behalten
function keepStep(g, updated) {
  const oldList = steps(g);
  const list = steps(updated);
  for (let i = g.index; i < oldList.length; i++) {
    const found = list.findIndex((s) => s.id === oldList[i].id);
    if (found >= 0) return { ...updated, index: found };
  }
  return { ...updated, round: g.round + 1, index: 0 };
}
export function setCallDead(g, on) {
  return keepStep(g, { ...g, callDead: !!on });
}
```
`setDead` nutzt danach ebenfalls `keepStep(g, { ...g, dead })`.

`js/storage.js` in `out`: `callDead: g.callDead === true,`

- [ ] **Step 4:** `npm test` → alles grün.
- [ ] **Step 5:** Commit `Hausregel: tote Rollen trotzdem aufrufen (Spielstand, Ablauf, Speicher)`.

---

### Task 2: Steuerung umbauen (Kopfzeile ☰, unten ← + Weiter, Menü-Schnellaktionen)

**Files:**
- Modify: `index.html` (Playbar, `#controls`, `#end-controls`, `#first-hint`, `#dead-strip`, Menü-Kopf), `styles.css`, `js/app.js`
- Test: `tests/e2e/smoke.cjs`, `tests/e2e/journeys.cjs`

**Interfaces:**
- Consumes: bestehende `doNext`, `doPrev`, `doRepeat`, `openMenu`, `go(next(game), false)`.
- Produces: IDs `#btn-menu` (jetzt in der Kopfzeile), `#btn-prev` (rund, nur Symbol), `#btn-repeat` und `#btn-skip` (jetzt im Menü, Klick schließt das Menü und führt aus).

- [ ] **Step 1: Tests anpassen (schlagen zunächst fehl)**

`smoke.cjs`: Zeilen zum Erst-Hinweis (`#first-hint`, `#btn-hint-ok`) entfernen; Rollenleisten-Prüfung (`#dead-strip .dead`) ersetzen durch
```js
  await page.click('#btn-menu');
  if (!(await page.isChecked('#dead-list input[value="seherin"]'))) throw new Error('Tote Seherin nicht im Menü abgehakt');
  await page.click('#btn-close');
```
und neu prüfen:
```js
  for (const id of ['#first-hint', '#dead-strip']) if (await page.$(id)) throw new Error(`${id} sollte entfernt sein`);
  const box = await page.locator('#btn-prev').boundingBox();
  if (box.width < 44 || box.height < 44) throw new Error('Zurück-Knopf zu klein');
  if (await page.getAttribute('#btn-prev', 'aria-label') !== 'Zurück') throw new Error('Zurück ohne Beschriftung');
```
`journeys.cjs` C_back_repeat: `await p.click('#btn-repeat')` ersetzen durch
```js
await p.click('#btn-menu'); await p.click('#btn-repeat');
```

- [ ] **Step 2:** Smoke lokal → schlägt fehl (`#first-hint sollte entfernt sein`).

- [ ] **Step 3: Markup**

Playbar:
```html
    <header class="playbar">
      <div class="playbar-top">
        <h1 id="phase"></h1>
        <span id="count" aria-hidden="true"></span>
        <span id="mode-badge" hidden>Neumond</span>
        <button id="events-badge" class="quiet" hidden></button>
        <button id="btn-menu" class="icon menu-btn" aria-label="Menü" aria-haspopup="dialog"><svg class="art" aria-hidden="true" focusable="false"><use href="icons/sprite.svg#i-menu"/></svg></button>
      </div>
      <div class="flourish small" aria-hidden="true"></div>
      <ol id="dots" aria-hidden="true"></ol>
    </header>
```
`#first-hint` und `#dead-strip` löschen. Steuerung:
```html
    <footer id="controls">
      <button id="btn-prev" class="round-btn" aria-label="Zurück"><svg class="art" aria-hidden="true" focusable="false"><use href="icons/sprite.svg#i-back"/></svg></button>
      <button id="btn-next" class="primary">…unverändert…</button>
    </footer>
    <footer id="end-controls" hidden>
      <button id="btn-unend" class="round-btn" aria-label="Zurück ins Spiel"><svg class="art" aria-hidden="true" focusable="false"><use href="icons/sprite.svg#i-back"/></svg></button>
      <button id="btn-again" class="primary">Neues Spiel einrichten</button>
    </footer>
```
(`#btn-end-menu`, `#btn-end-repeat` entfallen: ☰ oben bleibt am Spielende sichtbar, Nochmal steht im Menü.)
Menü direkt unter `.dialog-head`:
```html
    <div class="quick grid2">
      <button id="btn-repeat"><svg class="art" aria-hidden="true" focusable="false"><use href="icons/sprite.svg#i-repeat"/></svg> Nochmal abspielen</button>
      <button id="btn-skip"><svg class="art" aria-hidden="true" focusable="false"><use href="icons/sprite.svg#i-skip"/></svg> Ohne Ton weiter</button>
    </div>
```
`button[data-help]` im Menü heißt „Hilfe“.

- [ ] **Step 4: CSS** (ans Ende von `styles.css`):
```css
/* ===== Paket A: Steuerung ===================================================== */
.playbar-top { display: flex; align-items: center; gap: 10px; }
.menu-btn { margin-left: auto; width: 48px; height: 48px; border-radius: var(--radius); }
.menu-btn svg.art { width: 26px; height: 26px; color: var(--text); }
#controls, #end-controls { display: flex; align-items: stretch; gap: 12px; }
#controls #btn-next, #end-controls #btn-again { flex: 1; }
.round-btn { flex: none; width: 64px; min-height: 64px; border-radius: 50%; padding: 0; display: grid; place-items: center; align-self: center; }
.round-btn svg.art { width: 26px; height: 26px; }
.quick { margin: 12px 0 4px; }
.quick button { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 52px; }
```
Alte Regeln für `.tools`, `#dead-strip`, `#first-hint` aus `styles.css` entfernen (Suche nach den Selektoren).

- [ ] **Step 5: `js/app.js`**
- `renderDeadStrip` und Aufruf, `HINT_KEY`-Logik, `btn-hint-ok`, `dead-strip`-Listener, `toolButtons()` und die Pfeil-Hoch/Runter-Logik der Werkzeugleiste löschen; Tasten bleiben: →/Leertaste Weiter, ← Zurück, `M` Menü, `R` Nochmal.
- In `render()`: `$('btn-repeat').disabled = step.optional;` und `$('btn-skip').disabled = step.optional || blocked;` bleiben (Knöpfe stehen jetzt im Menü); am Spielende `$('btn-skip').disabled = true`.
- Listener:
```js
$('btn-repeat').addEventListener('click', () => { $('menu').close(); doRepeat(); });
$('btn-skip').addEventListener('click', () => { $('menu').close(); audio.resume(); go(next(game), false); });
```
- `#btn-end-menu`/`#btn-end-repeat`-Listener löschen.

- [ ] **Step 6:** `npm test`, Smoke und Journeys lokal → grün.
- [ ] **Step 7:** Commit `Spiel-Steuerung: ☰ oben, unten nur Zurück und Weiter, Nochmal/Ohne Ton im Menü`.

---

### Task 3: „Wer ist gestorben?“ beim Opfer-Schritt und Hausregel-Schalter

**Files:**
- Modify: `index.html` (Stage, Menü), `styles.css`, `js/app.js` (Einstellungen, Render, Start)
- Test: `tests/e2e/journeys.cjs` (neue Reise `J_dead_chips`)

**Interfaces:**
- Consumes: `setDead(g, id, on)`, `setCallDead(g, on)`, `createGame(..., { callDead })`, Schritt-Feld `dead`.
- Produces: `#dead-chips` (Container, `hidden` außer bei Schritt `opfer`), Knöpfe `button.chip[data-role]` mit `aria-pressed`; Schalter `#calldead-toggle` im Menü; Einstellung `setup.callDead`.

- [ ] **Step 1: Failing journey**
```js
  async J_dead_chips(browser) {
    const { page: p, errors } = await open(browser, { setup: { fx: 'aus', mode: 'standard' } });
    await p.click('#btn-start');
    while ((await p.textContent('#step-label')) !== 'Opfer verkünden') await advance(p);
    await p.click('#dead-chips button[data-role="seherin"]');
    ok((await p.getAttribute('#dead-chips button[data-role="seherin"]', 'aria-pressed')) === 'true', 'Chip nicht gedrückt');
    while ((await p.textContent('#phase')) !== 'Die zweite Nacht') await advance(p);
    const seen = [];
    for (let i = 0; i < 6; i++) { seen.push(await p.textContent('#step-label')); await advance(p); }
    ok(!seen.includes('Seherin'), 'Tote Seherin wird aufgerufen');
    await p.click('#btn-menu'); await p.check('#calldead-toggle'); await p.click('#btn-close');
    const g = await state(p);
    ok(g.callDead === true, 'Hausregel nicht gespeichert');
    return { errors, info: 'Abhaken beim Opfer, Hausregel an' };
  },
```
- [ ] **Step 2:** `node tests/e2e/journeys.cjs http://localhost:8080/ J_dead` → FAIL (`#dead-chips` fehlt).

- [ ] **Step 3: Markup** – in `.stage-text` nach `#cases`:
```html
        <div id="dead-chips" class="dead-chips" hidden>
          <p class="event-q">Wer ist gestorben?</p>
          <div class="chips" role="group" aria-label="Tote Rollen abhaken"></div>
        </div>
```
Im Menü nach `#dead-list`:
```html
    <label class="switch"><input id="calldead-toggle" type="checkbox" /> <span>Tote Rollen trotzdem aufrufen<br><small class="note">Hausregel, wenn Karten verdeckt bleiben</small></span></label>
```
- [ ] **Step 4: CSS**
```css
.dead-chips { width: 100%; }
.dead-chips .chips { display: flex; flex-wrap: wrap; gap: 8px; }
.dead-chips .chip { flex-direction: row; gap: 6px; }
.dead-chips .chip svg.art { width: 22px; height: 22px; }
.dead-chips .chip[aria-pressed="true"] { background: transparent; color: var(--muted); border-color: var(--danger); text-decoration: line-through; font-weight: 400; }
#round-list li.dead { color: var(--muted); text-decoration: line-through; }
```
- [ ] **Step 5: `js/app.js`**
```js
let callDead = false; // Einstellung für neue Spiele
// loadSetup: callDead = s.callDead === true;   saveSetup: callDead in das JSON aufnehmen
function renderDeadChips(step) {
  const box = $('dead-chips');
  const roles = roleState();
  box.hidden = step.id !== 'opfer' || roles.length === 0;
  if (box.hidden) return;
  box.querySelector('.chips').replaceChildren(...roles.map((r) => {
    const b = document.createElement('button');
    b.className = 'chip';
    b.dataset.role = r.id;
    b.setAttribute('aria-pressed', String(game.dead.includes(r.id)));
    b.append(art(r.art, 'art'), r.name);
    b.addEventListener('click', () => go(setDead(game, r.id, !game.dead.includes(r.id)), false));
    return b;
  }));
}
```
Aufruf in `render()` nach `renderEventPanel(step, changed)`: `renderDeadChips(step);`, am Spielende `$('dead-chips').hidden = true;`.
In `renderRoundList`: `if (st.dead) li.classList.add('dead');`
Menü: `$('calldead-toggle').checked = !!game.callDead;` in `renderMenu`; Listener:
```js
$('calldead-toggle').addEventListener('change', (e) => { callDead = e.target.checked; saveSetup(); go(setCallDead(game, callDead), false); });
```
Spielstart: `createGame(mode, [...chosenByMode[mode]], { eventEvery, callDead })`.
Text `#dead-note`: „Abgehakte Rollen werden nachts nicht mehr aufgerufen, außer mit der Hausregel unten.“
- [ ] **Step 6:** `npm test`, Journeys lokal → grün.
- [ ] **Step 7:** Commit `Tote Rollen beim Opfer abhaken, Hausregel im Menü`.

---

### Task 4: Menü als Blatt/Seitenleiste, Abschluss

**Files:**
- Modify: `styles.css`, `sw.js`, `docs/design.md` (Abschnitt Steuerung), `DESIGN.md` falls neue Farben/Größen
- Test: Sichtprüfung per Playwright-Screenshots

- [ ] **Step 1: CSS**
```css
/* Menü: am Handy Blatt von unten, breit als Seitenleiste rechts */
dialog#menu { margin: auto 0 0; width: 100%; max-width: none; max-height: 88dvh; border-radius: var(--radius-l) var(--radius-l) 0 0; border-bottom: 0; }
dialog#menu[open] { animation: sheet-up 0.28s var(--ease-out); }
@keyframes sheet-up { from { transform: translateY(24px); opacity: 0; } }
@media (min-width: 900px) {
  dialog#menu { margin: 0 0 0 auto; height: 100dvh; max-height: none; width: min(440px, 92vw); border-radius: var(--radius-l) 0 0 var(--radius-l); border: 1px solid var(--line); border-right: 0; }
  dialog#menu[open] { animation: sheet-in 0.28s var(--ease-out); }
  @keyframes sheet-in { from { transform: translateX(24px); opacity: 0; } }
}
@media (prefers-reduced-motion: reduce) { dialog#menu[open] { animation: none; } }
```
- [ ] **Step 2:** Screenshots 390×844, 844×390, 1366×768, 1920×1080 (Spiel, Menü offen, Opfer-Schritt) und ansehen: nichts abgeschnitten, ☰ und ← mindestens 44 px, Weiter dominiert.
- [ ] **Step 3:** `sw.js` → `werwolf-v22`; `npm test`, Smoke, Journeys lokal.
- [ ] **Step 4:** Commit, Push, auf Pages `werwolf-v22` warten, Smoke und Journeys live.
