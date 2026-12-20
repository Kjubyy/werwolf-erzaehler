# Werwolf-Erzähler – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web-App (PWA) unter `/werwolf`, die den Erzähler bei *Die Werwölfe von Düsterwald* (Standard / Neumond) Schritt für Schritt durch Nacht und Tag führt und zu jedem Schritt einen Sound spielt.

**Architecture:** Statische Seite ohne Build. Reine, getestete Logik (`roles.js`, `flow.js`, `game.js`) erzeugt die Schrittliste und verwaltet den Spielzustand als unveränderliche Objekte. Dünne Browser-Schicht: `audio.js` (Web Audio: Effekte + Atmo-Schleifen) und `app.js` (DOM). Service Worker cacht App + Sounds für den Offline-Betrieb.

**Tech Stack:** HTML/CSS/ES-Module, Web Audio API, Screen Wake Lock API, Node `node --test`, Playwright (vorinstalliert, Smoke-Test).

Spezifikation: `docs/specs/2026-12-20-werwolf-erzaehler-design.md`

## Global Constraints

- Kein Build-Schritt, keine Server-Komponente; läuft auf GitHub Pages unter `/framed-web-test/werwolf/`.
- Alles liegt in `werwolf/` (App) bzw. `tests/werwolf/` (Tests). *Framed Web* bleibt unverändert, nur `package.json` (Test-Skript) und `README.md` (Abschnitt) werden ergänzt.
- UI-Sprache Deutsch. Keine Sprachausgabe, keine Vorlesetexte.
- Nacht-Reihenfolge (offiziell): Dieb¹ → Amor¹ → Liebende¹ → Heiler² → Seherin → Werwölfe → Hexe → Flötenspieler² → Verzauberte² (¹ nur Runde 1, ² nur Neumond).
- Ereignis-Schritt nur im Modus Neumond und erst ab Tag 2.
- Sounds: MP3 unter `werwolf/sounds/<name>.mp3`, Lizenz **CC0**, jede Datei in `werwolf/sounds/LICENSES.md` belegt.
- Atmo-Schleifen: 2 s Überblendung, Pegel 50 % der Hauptlautstärke.
- Fehlende Sounds dürfen den Ablauf nie blockieren (Schritt zeigt 🔇).
- Spielzustand in `localStorage` unter dem Schlüssel `werwolf-game`.

## Dateiübersicht

| Datei | Aufgabe |
|---|---|
| `werwolf/js/roles.js` | Rollendaten, `rolesForMode()` |
| `werwolf/js/flow.js` | Schrittdefinitionen, `buildRound()`, Sieger, Soundliste |
| `werwolf/js/game.js` | Spielzustand: `createGame`, `next`, `prev`, `peekNext`, `setDead`, `endGame` |
| `werwolf/js/audio.js` | `SoundBoard`: Laden, Effekt abspielen, Atmo mit Überblendung |
| `werwolf/js/app.js` | DOM-Verdrahtung, Speichern, Wake Lock, SW-Registrierung |
| `werwolf/index.html`, `werwolf/styles.css` | Oberfläche |
| `werwolf/manifest.webmanifest`, `werwolf/sw.js`, `werwolf/icons/*` | PWA |
| `werwolf/sounds/*.mp3`, `werwolf/sounds/LICENSES.md` | Sounds + Nachweise |
| `tests/werwolf/*.test.js` | Unit-Tests |
| `tests/e2e/werwolf-smoke.cjs` | Browser-Smoke-Test |

---

### Task 1: Rollen & Ablauf-Logik

**Files:**
- Create: `werwolf/js/roles.js`, `werwolf/js/flow.js`
- Test: `tests/werwolf/flow.test.js`
- Modify: `package.json` (Test-Skript)

**Interfaces:**
- Produces:
  - `ROLES: Array<{id, name, icon, mode: 'standard'|'neumond', fixed?: true, canDie?: true}>`
  - `rolesForMode(mode: 'standard'|'neumond') → Role[]`
  - `buildRound({mode, roles: string[], round: number, dead: string[]}) → Step[]`, wobei `Step = {id, label, icon, phase: 'night'|'day', optional: boolean, sound: string}`
  - `winnersFor(mode) → Array<{id, label, icon, sound}>`
  - `SOUND_NAMES: string[]` (alle Sound-Dateinamen ohne `.mp3`)

- [ ] **Step 1: Test-Skript erweitern**

In `package.json` die Zeile `"test"` ersetzen durch:

```json
    "test": "node --test tests/*.test.js tests/werwolf/*.test.js",
```

- [ ] **Step 2: Failing Test schreiben** – `tests/werwolf/flow.test.js`

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rolesForMode } from '../../werwolf/js/roles.js';
import { buildRound, winnersFor, SOUND_NAMES } from '../../werwolf/js/flow.js';

const ids = (steps) => steps.map((s) => s.id);
const all = (mode) => rolesForMode(mode).map((r) => r.id);
const night = (cfg) => ids(buildRound(cfg).filter((s) => s.phase === 'night'));
const day = (cfg) => ids(buildRound(cfg).filter((s) => s.phase === 'day'));

test('rolesForMode: Standard 8 Rollen, Neumond 13', () => {
  assert.equal(rolesForMode('standard').length, 8);
  assert.equal(rolesForMode('neumond').length, 13);
  assert.ok(!all('standard').includes('heiler'));
});

test('Standard, Nacht 1: offizielle Reihenfolge', () => {
  assert.deepEqual(night({ mode: 'standard', roles: all('standard'), round: 1, dead: [] }),
    ['nacht', 'dieb', 'amor', 'liebende', 'seherin', 'werwolf', 'hexe']);
});

test('Neumond, Nacht 1: Heiler vor Seherin, Flötenspieler + Verzauberte nach Hexe', () => {
  assert.deepEqual(night({ mode: 'neumond', roles: all('neumond'), round: 1, dead: [] }),
    ['nacht', 'dieb', 'amor', 'liebende', 'heiler', 'seherin', 'werwolf', 'hexe', 'floetenspieler', 'verzauberte']);
});

test('Ab Nacht 2 kein Dieb, Amor, Liebende', () => {
  assert.deepEqual(night({ mode: 'neumond', roles: all('neumond'), round: 2, dead: [] }),
    ['nacht', 'heiler', 'seherin', 'werwolf', 'hexe', 'floetenspieler', 'verzauberte']);
});

test('Tote Rollen werden übersprungen', () => {
  assert.deepEqual(night({ mode: 'neumond', roles: all('neumond'), round: 2, dead: ['seherin', 'floetenspieler'] }),
    ['nacht', 'heiler', 'werwolf', 'hexe']);
});

test('Nicht gewählte Rollen fehlen, Werwölfe sind immer dabei', () => {
  assert.deepEqual(night({ mode: 'standard', roles: [], round: 1, dead: [] }), ['nacht', 'werwolf']);
});

test('Standard-Modus ignoriert Neumond-Rollen', () => {
  assert.deepEqual(night({ mode: 'standard', roles: ['heiler', 'floetenspieler'], round: 1, dead: [] }), ['nacht', 'werwolf']);
});

test('Tag 1 Standard', () => {
  assert.deepEqual(day({ mode: 'standard', roles: all('standard'), round: 1, dead: [] }),
    ['morgen', 'opfer', 'hauptmann', 'abstimmung', 'jaeger']);
});

test('Neumond: Ereignis erst ab Tag 2, Hauptmann nur Tag 1', () => {
  assert.deepEqual(day({ mode: 'neumond', roles: all('neumond'), round: 1, dead: [] }),
    ['morgen', 'opfer', 'hauptmann', 'abstimmung', 'jaeger', 'suendenbock', 'dorfdepp', 'alter']);
  assert.deepEqual(day({ mode: 'neumond', roles: all('neumond'), round: 2, dead: [] }),
    ['morgen', 'opfer', 'ereignis', 'abstimmung', 'jaeger', 'suendenbock', 'dorfdepp', 'alter']);
});

test('Jäger, Sündenbock, Dorfdepp, Alter sind optional, Rest nicht', () => {
  const steps = buildRound({ mode: 'neumond', roles: all('neumond'), round: 1, dead: [] });
  const optional = steps.filter((s) => s.optional).map((s) => s.id);
  assert.deepEqual(optional, ['jaeger', 'suendenbock', 'dorfdepp', 'alter']);
});

test('Jeder Schritt hat label, icon und sound', () => {
  for (const s of buildRound({ mode: 'neumond', roles: all('neumond'), round: 2, dead: [] })) {
    assert.ok(s.label && s.icon && s.sound, s.id);
  }
});

test('Sieger: Flötenspieler nur im Neumond-Modus', () => {
  assert.deepEqual(winnersFor('standard').map((w) => w.id), ['dorf', 'werwoelfe', 'verliebte']);
  assert.deepEqual(winnersFor('neumond').map((w) => w.id), ['dorf', 'werwoelfe', 'verliebte', 'floete']);
});

test('SOUND_NAMES enthält alle Schritt-, Sieg- und Atmo-Sounds, ohne Duplikate', () => {
  const steps = buildRound({ mode: 'neumond', roles: all('neumond'), round: 1, dead: [] });
  for (const s of steps) assert.ok(SOUND_NAMES.includes(s.sound), s.sound);
  for (const n of ['ereignis', 'sieg-dorf', 'sieg-werwoelfe', 'atmo-nacht', 'atmo-tag']) assert.ok(SOUND_NAMES.includes(n), n);
  assert.equal(new Set(SOUND_NAMES).size, SOUND_NAMES.length);
});
```

- [ ] **Step 3: Test laufen lassen, muss fehlschlagen**

Run: `node --test tests/werwolf/flow.test.js`
Expected: FAIL mit `Cannot find module '.../werwolf/js/roles.js'`

- [ ] **Step 4: `werwolf/js/roles.js` schreiben**

```js
// Rollen des Basisspiels und der Erweiterung Neumond.
// fixed: immer dabei (nicht abwählbar). canDie: kann im Menü als tot markiert werden (hat eigene Schritte).
export const ROLES = [
  { id: 'werwolf', name: 'Werwölfe', icon: '🐺', mode: 'standard', fixed: true },
  { id: 'seherin', name: 'Seherin', icon: '🔮', mode: 'standard', canDie: true },
  { id: 'hexe', name: 'Hexe', icon: '🧪', mode: 'standard', canDie: true },
  { id: 'jaeger', name: 'Jäger', icon: '🏹', mode: 'standard', canDie: true },
  { id: 'amor', name: 'Amor', icon: '💘', mode: 'standard' },
  { id: 'dieb', name: 'Dieb', icon: '🃏', mode: 'standard' },
  { id: 'maedchen', name: 'Mädchen', icon: '👧', mode: 'standard' },
  { id: 'hauptmann', name: 'Hauptmann', icon: '🎖️', mode: 'standard' },
  { id: 'heiler', name: 'Heiler', icon: '🩺', mode: 'neumond', canDie: true },
  { id: 'floetenspieler', name: 'Flötenspieler', icon: '🎶', mode: 'neumond', canDie: true },
  { id: 'alter', name: 'Der Alte', icon: '👴', mode: 'neumond', canDie: true },
  { id: 'suendenbock', name: 'Sündenbock', icon: '🐐', mode: 'neumond', canDie: true },
  { id: 'dorfdepp', name: 'Dorfdepp', icon: '🤪', mode: 'neumond', canDie: true },
];

export function rolesForMode(mode) {
  return ROLES.filter((r) => r.mode === 'standard' || mode === 'neumond');
}
```

- [ ] **Step 5: `werwolf/js/flow.js` schreiben**

```js
// Erzeugt die Schrittliste einer Runde (Nacht + Tag) aus Modus, gewählten Rollen, Runde und toten Rollen.
// Reihenfolge der Nacht laut Neumond-Anleitung S. 30.
import { rolesForMode } from './roles.js';

const NIGHT = [
  { id: 'nacht', label: 'Nacht beginnt', icon: '🌙', when: () => true },
  { id: 'dieb', label: 'Dieb', icon: '🃏', when: (c) => c.round === 1 && c.has('dieb') },
  { id: 'amor', label: 'Amor', icon: '💘', when: (c) => c.round === 1 && c.has('amor') },
  { id: 'liebende', label: 'Liebende', icon: '💑', when: (c) => c.round === 1 && c.has('amor') },
  { id: 'heiler', label: 'Heiler', icon: '🩺', when: (c) => c.alive('heiler') },
  { id: 'seherin', label: 'Seherin', icon: '🔮', when: (c) => c.alive('seherin') },
  { id: 'werwolf', label: 'Werwölfe', icon: '🐺', when: () => true },
  { id: 'hexe', label: 'Hexe', icon: '🧪', when: (c) => c.alive('hexe') },
  { id: 'floetenspieler', label: 'Flötenspieler', icon: '🎶', when: (c) => c.alive('floetenspieler') },
  { id: 'verzauberte', label: 'Verzauberte', icon: '✨', when: (c) => c.alive('floetenspieler') },
];

const DAY = [
  { id: 'morgen', label: 'Morgen', icon: '🌅', when: () => true },
  { id: 'opfer', label: 'Opfer verkünden', icon: '💀', when: () => true },
  { id: 'ereignis', label: 'Ereignis ziehen', icon: '🌑', when: (c) => c.neumond && c.round >= 2 },
  { id: 'hauptmann', label: 'Hauptmann-Wahl', icon: '🎖️', when: (c) => c.round === 1 && c.has('hauptmann') },
  { id: 'abstimmung', label: 'Diskussion & Abstimmung', icon: '⚖️', when: () => true },
  { id: 'jaeger', label: 'Jäger schießt', icon: '🏹', optional: true, when: (c) => c.alive('jaeger') },
  { id: 'suendenbock', label: 'Sündenbock', icon: '🐐', optional: true, when: (c) => c.alive('suendenbock') },
  { id: 'dorfdepp', label: 'Dorfdepp aufgedeckt', icon: '🤪', optional: true, when: (c) => c.alive('dorfdepp') },
  { id: 'alter', label: 'Der Alte', icon: '👴', optional: true, when: (c) => c.alive('alter') },
];

const WINNERS = [
  { id: 'dorf', label: 'Dorf gewinnt', icon: '🏠', sound: 'sieg-dorf' },
  { id: 'werwoelfe', label: 'Werwölfe gewinnen', icon: '🐺', sound: 'sieg-werwoelfe' },
  { id: 'verliebte', label: 'Verliebte gewinnen', icon: '💑', sound: 'sieg-dorf' },
  { id: 'floete', label: 'Flötenspieler gewinnt', icon: '🎶', sound: 'floetenspieler', neumond: true },
];

export const SOUND_NAMES = [
  ...NIGHT.map((d) => d.id),
  ...DAY.map((d) => d.id),
  'sieg-dorf',
  'sieg-werwoelfe',
  'atmo-nacht',
  'atmo-tag',
];

function context({ mode, roles = [], round = 1, dead = [] }) {
  const allowed = new Set(rolesForMode(mode).map((r) => r.id));
  const has = (id) => allowed.has(id) && roles.includes(id);
  return { neumond: mode === 'neumond', round, has, alive: (id) => has(id) && !dead.includes(id) };
}

function pick(defs, phase, c) {
  return defs
    .filter((d) => d.when(c))
    .map(({ id, label, icon, optional }) => ({ id, label, icon, phase, optional: !!optional, sound: id }));
}

export function buildRound(cfg) {
  const c = context(cfg);
  return [...pick(NIGHT, 'night', c), ...pick(DAY, 'day', c)];
}

export function winnersFor(mode) {
  return WINNERS.filter((w) => !w.neumond || mode === 'neumond').map(({ neumond, ...w }) => w);
}
```

*Hinweis:* Neumond-Rollen brauchen kein eigenes `c.neumond` in `when`, weil `has()` im Standard-Modus nur Basisrollen erlaubt.

- [ ] **Step 6: Tests laufen lassen**

Run: `npm test`
Expected: PASS, alle Tests grün (auch die bestehenden Framed-Tests)

- [ ] **Step 7: Commit**

```bash
git add package.json werwolf/js/roles.js werwolf/js/flow.js tests/werwolf/flow.test.js
git commit -m "Werwolf: Rollen und Ablauf-Logik (Standard + Neumond)"
```

---

### Task 2: Spielzustand

**Files:**
- Create: `werwolf/js/game.js`
- Test: `tests/werwolf/game.test.js`

**Interfaces:**
- Consumes: `buildRound(cfg)` aus Task 1
- Produces (alle rein, liefern neue Objekte):
  - `createGame(mode, roles: string[]) → Game`, `Game = {mode, roles, dead: string[], round: number, index: number, ended: string|null}`
  - `currentStep(game) → Step`
  - `peekNext(game) → Step` (kann der erste Schritt der nächsten Runde sein)
  - `next(game) → Game`, `prev(game) → Game`
  - `setDead(game, roleId, isDead: boolean) → Game` (bleibt auf demselben Schritt, falls er noch existiert)
  - `endGame(game, winnerId) → Game`

- [ ] **Step 1: Failing Test schreiben** – `tests/werwolf/game.test.js`

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, currentStep, peekNext, next, prev, setDead, endGame } from '../../werwolf/js/game.js';

const STD = ['werwolf', 'seherin', 'hexe', 'jaeger', 'amor', 'dieb', 'maedchen', 'hauptmann'];
const times = (g, n, fn) => { for (let i = 0; i < n; i++) g = fn(g); return g; };
const goTo = (g, id) => { while (currentStep(g).id !== id) g = next(g); return g; };

test('Neues Spiel startet in Runde 1 bei "Nacht beginnt"', () => {
  const g = createGame('standard', STD);
  assert.deepEqual({ round: g.round, index: g.index, dead: g.dead, ended: g.ended }, { round: 1, index: 0, dead: [], ended: null });
  assert.equal(currentStep(g).id, 'nacht');
});

test('Nach dem letzten Tag-Schritt beginnt Runde 2 mit der Nacht', () => {
  // Runde 1 Standard: 7 Nacht- + 5 Tag-Schritte = 12
  const g = times(createGame('standard', STD), 12, next);
  assert.equal(g.round, 2);
  assert.equal(currentStep(g).id, 'nacht');
});

test('peekNext am Rundenende zeigt die nächste Nacht', () => {
  const g = goTo(createGame('standard', STD), 'jaeger');
  assert.equal(peekNext(g).id, 'nacht');
  assert.equal(peekNext(createGame('standard', STD)).id, 'dieb');
});

test('prev über die Rundengrenze zurück zum letzten Tag-Schritt', () => {
  const g = prev(times(createGame('standard', STD), 12, next));
  assert.equal(g.round, 1);
  assert.equal(currentStep(g).id, 'jaeger');
});

test('prev am Spielanfang bleibt stehen', () => {
  const g = createGame('standard', STD);
  assert.deepEqual(prev(g), g);
});

test('setDead einer früheren Rolle lässt den aktuellen Schritt unverändert', () => {
  let g = goTo(createGame('standard', STD), 'werwolf');
  g = setDead(g, 'seherin', true);
  assert.equal(currentStep(g).id, 'werwolf');
  assert.deepEqual(g.dead, ['seherin']);
});

test('setDead der aktuellen Rolle springt auf den nachrückenden Schritt', () => {
  let g = goTo(createGame('standard', STD), 'seherin');
  g = setDead(g, 'seherin', true);
  assert.equal(currentStep(g).id, 'werwolf');
});

test('setDead(false) belebt wieder, doppeltes Markieren erzeugt keine Duplikate', () => {
  let g = setDead(setDead(createGame('standard', STD), 'hexe', true), 'hexe', true);
  assert.deepEqual(g.dead, ['hexe']);
  g = setDead(g, 'hexe', false);
  assert.deepEqual(g.dead, []);
});

test('Nach endGame bewegen next/prev nichts mehr', () => {
  const g = endGame(next(createGame('standard', STD)), 'dorf');
  assert.equal(g.ended, 'dorf');
  assert.deepEqual(next(g), g);
  assert.deepEqual(prev(g), g);
});

test('Funktionen verändern das Eingabeobjekt nicht', () => {
  const g = createGame('standard', STD);
  const copy = structuredClone(g);
  next(g); setDead(g, 'hexe', true); endGame(g, 'dorf');
  assert.deepEqual(g, copy);
});
```

- [ ] **Step 2: Test laufen lassen, muss fehlschlagen**

Run: `node --test tests/werwolf/game.test.js`
Expected: FAIL mit `Cannot find module '.../werwolf/js/game.js'`

- [ ] **Step 3: `werwolf/js/game.js` schreiben**

```js
// Spielzustand als unveränderliches Objekt. Die Schrittliste wird bei Bedarf aus dem Zustand erzeugt.
import { buildRound } from './flow.js';

export function createGame(mode, roles) {
  return { mode, roles: [...roles], dead: [], round: 1, index: 0, ended: null };
}

const steps = (g) => buildRound(g);

export function currentStep(g) {
  return steps(g)[g.index];
}

export function peekNext(g) {
  const list = steps(g);
  return g.index + 1 < list.length ? list[g.index + 1] : buildRound({ ...g, round: g.round + 1 })[0];
}

export function next(g) {
  if (g.ended) return g;
  return g.index + 1 < steps(g).length ? { ...g, index: g.index + 1 } : { ...g, round: g.round + 1, index: 0 };
}

export function prev(g) {
  if (g.ended) return g;
  if (g.index > 0) return { ...g, index: g.index - 1 };
  if (g.round === 1) return g;
  const round = g.round - 1;
  return { ...g, round, index: buildRound({ ...g, round }).length - 1 };
}

export function setDead(g, roleId, isDead) {
  const current = currentStep(g).id;
  const dead = isDead ? [...new Set([...g.dead, roleId])] : g.dead.filter((id) => id !== roleId);
  const updated = { ...g, dead };
  const list = steps(updated);
  const found = list.findIndex((s) => s.id === current);
  return { ...updated, index: found >= 0 ? found : Math.min(g.index, list.length - 1) };
}

export function endGame(g, winnerId) {
  return { ...g, ended: winnerId };
}
```

- [ ] **Step 4: Tests laufen lassen**

Run: `npm test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add werwolf/js/game.js tests/werwolf/game.test.js
git commit -m "Werwolf: Spielzustand (Weiter, Zurück, tote Rollen, Spielende)"
```

---

### Task 3: Oberfläche & Audio

**Files:**
- Create: `werwolf/index.html`, `werwolf/styles.css`, `werwolf/js/audio.js`, `werwolf/js/app.js`
- Test: `tests/e2e/werwolf-smoke.cjs`

**Interfaces:**
- Consumes: `rolesForMode` (Task 1), `winnersFor` (Task 1), `createGame, currentStep, peekNext, next, prev, setDead, endGame` (Task 2)
- Produces:
  - `SoundBoard` (in `audio.js`): `new SoundBoard(base)`, `unlock(): Promise`, `setVolume(v: 0..1)`, `play(name): Promise<boolean>` (false = Datei fehlt), `atmo(name)`, `stopAtmo()`
  - DOM-IDs, die der Smoke-Test nutzt: `#modes button[data-mode]`, `#roles`, `#btn-start`, `#btn-resume`, `#phase`, `#step-label`, `#up-next`, `#btn-next`, `#btn-prev`, `#btn-skip`, `#btn-repeat`, `#btn-menu`, `#menu`, `#winners`, `#dead-list`, `#btn-new`

- [ ] **Step 1: Failing Smoke-Test schreiben** – `tests/e2e/werwolf-smoke.cjs`

```js
// Browser-Smoke-Test für den Werwolf-Erzähler. Aufruf: node tests/e2e/werwolf-smoke.cjs <url> [screenshot-ordner]
// Fehlende Sound-Dateien (404 unter /sounds/) werden ignoriert, alle anderen Konsolenfehler lassen den Test scheitern.
const { chromium } = require('playwright');

(async () => {
  const url = process.argv[2] || 'http://localhost:8080/werwolf/';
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
  await page.click('#modes button[data-mode="neumond"]');
  const roleCount = await page.locator('#roles li').count();
  expect(roleCount, 13, 'Rollen im Neumond-Modus');
  if (out) await page.screenshot({ path: `${out}/werwolf-start.png` });

  await page.click('#btn-start');
  expect(await text('#phase'), 'Nacht 1', 'Phase');
  expect(await text('#step-label'), 'Nacht beginnt', 'Schritt');
  expect(await text('#up-next'), 'Als Nächstes: 🃏 Dieb', 'Vorschau');

  // Nacht 1 Neumond hat 10 Schritte → 10× Weiter = Morgen
  for (let i = 0; i < 10; i++) await page.click('#btn-next');
  expect(await text('#phase'), 'Tag 1', 'Phase nach der Nacht');
  expect(await text('#step-label'), 'Morgen', 'Schritt nach der Nacht');
  if (out) await page.screenshot({ path: `${out}/werwolf-tag.png` });

  await page.click('#btn-prev');
  expect(await text('#step-label'), 'Verzauberte', 'Zurück');

  // Neu laden → Spiel fortsetzen
  await page.reload();
  if (await page.isHidden('#btn-resume')) throw new Error('"Spiel fortsetzen" fehlt nach Neuladen');
  await page.click('#btn-resume');
  expect(await text('#step-label'), 'Verzauberte', 'Fortgesetzter Schritt');

  // Seherin als tot markieren, Spiel beenden
  await page.click('#btn-menu');
  await page.check('#dead-list input[value="seherin"]');
  await page.click('#winners button:has-text("Dorf gewinnt")');
  expect(await text('#phase'), 'Spielende', 'Spielende');
  expect(await text('#step-label'), 'Dorf gewinnt', 'Sieger');

  await browser.close();
  if (errors.length) throw new Error(`Konsolenfehler:\n${errors.join('\n')}`);
  console.log('werwolf smoke ok');
})().catch((e) => { console.error(e); process.exit(1); });
```

- [ ] **Step 2: Test laufen lassen, muss fehlschlagen**

Run (zwei Terminals oder Hintergrund):
```bash
python3 -m http.server 8080 &
node tests/e2e/werwolf-smoke.cjs http://localhost:8080/werwolf/
```
Expected: FAIL (`Timeout ... waiting for locator('#modes button[data-mode="neumond"]')`, die Seite existiert noch nicht)

- [ ] **Step 3: `werwolf/index.html` schreiben**

```html
<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="theme-color" content="#0b0d17" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <title>Werwolf-Erzähler</title>
  <link rel="manifest" href="manifest.webmanifest" />
  <link rel="icon" href="icons/icon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="icons/icon-180.png" />
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <section id="start" class="screen active">
    <h1>🐺 Werwolf-Erzähler</h1>
    <div id="modes" class="seg">
      <button data-mode="standard">Standard</button>
      <button data-mode="neumond">Neumond</button>
    </div>
    <h2>Rollen</h2>
    <ul id="roles" class="checklist"></ul>
    <label class="vol">🔊 <input id="volume" type="range" min="0" max="1" step="0.05" value="0.8" /></label>
    <button id="btn-start" class="primary">Spiel starten</button>
    <button id="btn-resume" class="secondary" hidden>Spiel fortsetzen</button>
  </section>

  <section id="play" class="screen">
    <header>
      <span id="phase"></span>
      <button id="btn-menu" aria-label="Menü">☰</button>
    </header>
    <main>
      <div id="step-icon"></div>
      <div id="step-label"></div>
      <div id="step-muted" hidden>🔇 Kein Sound</div>
      <button id="btn-opt-play" class="secondary" hidden>Sound abspielen</button>
      <div id="up-next"></div>
    </main>
    <footer>
      <button id="btn-prev" aria-label="Zurück">↩️</button>
      <button id="btn-repeat" aria-label="Sound wiederholen">🔁</button>
      <button id="btn-skip" aria-label="Überspringen ohne Sound">⏭️</button>
      <button id="btn-next" class="primary">▶️ Weiter</button>
    </footer>
  </section>

  <dialog id="menu">
    <h2>Tote Rollen</h2>
    <ul id="dead-list" class="checklist"></ul>
    <h2>Spiel beenden</h2>
    <div id="winners"></div>
    <button id="btn-new" class="secondary">Neues Spiel</button>
    <button id="btn-close" class="primary">Schließen</button>
  </dialog>

  <script type="module" src="js/app.js"></script>
</body>
</html>
```

- [ ] **Step 4: `werwolf/styles.css` schreiben**

```css
:root {
  --bg: #0b0d17;
  --panel: #161a2b;
  --text: #e8e6f0;
  --muted: #8b8aa3;
  --accent: #c9a227;
  --day-bg: #1d2333;
  color-scheme: dark;
}
* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; background: var(--bg); color: var(--text);
  font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
body { transition: background 2s; }
body.day { background: var(--day-bg); }
button { font: inherit; color: inherit; border: 0; border-radius: 14px; padding: 14px 18px;
  background: var(--panel); min-height: 52px; cursor: pointer; }
button:disabled { opacity: 0.35; }
button.primary { background: var(--accent); color: #1a1405; font-weight: 700; }
button.secondary { background: transparent; border: 2px solid var(--muted); }

.screen { display: none; min-height: 100%; padding: max(20px, env(safe-area-inset-top)) 20px
  max(20px, env(safe-area-inset-bottom)); flex-direction: column; gap: 16px; max-width: 640px; margin: 0 auto; }
.screen.active { display: flex; }

h1 { margin: 8px 0; font-size: 1.8rem; }
h2 { margin: 8px 0 0; font-size: 1rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.08em; }

.seg { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.seg button.on { background: var(--accent); color: #1a1405; font-weight: 700; }

.checklist { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.checklist label { display: flex; align-items: center; gap: 10px; padding: 12px; background: var(--panel);
  border-radius: 12px; font-size: 1.05rem; }
.checklist input { width: 22px; height: 22px; accent-color: var(--accent); }

.vol { display: flex; align-items: center; gap: 12px; font-size: 1.3rem; }
.vol input { flex: 1; accent-color: var(--accent); }

#play header { display: flex; justify-content: space-between; align-items: center; }
#phase { font-size: 1.3rem; font-weight: 700; color: var(--accent); }
#btn-menu { font-size: 1.4rem; padding: 8px 16px; }
#play main { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
  text-align: center; gap: 12px; }
#step-icon { font-size: 7rem; line-height: 1; }
#step-label { font-size: 2.2rem; font-weight: 700; }
#step-muted, #up-next { color: var(--muted); font-size: 1.1rem; }
#play footer { display: grid; grid-template-columns: 1fr 1fr 1fr 2fr; gap: 8px; }
#play footer button { font-size: 1.4rem; min-height: 72px; }

dialog { background: var(--panel); color: var(--text); border: 0; border-radius: 18px; padding: 20px;
  width: min(92vw, 560px); }
dialog::backdrop { background: rgb(0 0 0 / 0.7); }
dialog .checklist label { background: var(--bg); }
#winners { display: grid; gap: 8px; margin-bottom: 16px; }
dialog > button { width: 100%; margin-top: 8px; }
```

- [ ] **Step 5: `werwolf/js/audio.js` schreiben**

```js
// Effekt-Sounds und Atmo-Schleifen über Web Audio.
// play() liefert false, wenn die Datei fehlt oder nicht dekodiert werden kann. Der Ablauf läuft dann ohne Ton weiter.
const FADE = 2; // Sekunden Überblendung zwischen Atmo-Schleifen
const ATMO_LEVEL = 0.5; // Atmo-Pegel relativ zur Hauptlautstärke

export class SoundBoard {
  constructor(base = 'sounds/') {
    this.base = base;
    this.ctx = null;
    this.master = null;
    this.volume = 0.8;
    this.buffers = new Map();
    this.fx = null;
    this.atmoName = null;
    this.atmoNode = null;
  }

  // Muss aus einer Nutzergeste (Tippen) heraus aufgerufen werden, sonst blockiert der Browser den Ton.
  async unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
    }
    await this.ctx.resume();
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  load(name) {
    if (!this.buffers.has(name)) {
      const p = fetch(`${this.base}${name}.mp3`)
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.arrayBuffer();
        })
        .then((b) => this.ctx.decodeAudioData(b))
        .catch(() => null);
      this.buffers.set(name, p);
    }
    return this.buffers.get(name);
  }

  async play(name) {
    if (!this.ctx || !name) return false;
    const buf = await this.load(name);
    if (!buf) return false;
    try { this.fx?.stop(); } catch { /* bereits beendet */ }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.master);
    src.start();
    this.fx = src;
    return true;
  }

  async atmo(name) {
    if (!this.ctx || name === this.atmoName) return;
    this.atmoName = name;
    this.fadeOut();
    const buf = await this.load(name);
    if (!buf || this.atmoName !== name) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = this.ctx.createGain();
    const t = this.ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(ATMO_LEVEL, t + FADE);
    src.connect(gain).connect(this.master);
    src.start();
    this.atmoNode = { src, gain };
  }

  fadeOut() {
    if (!this.atmoNode) return;
    const { src, gain } = this.atmoNode;
    const t = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + FADE);
    src.stop(t + FADE);
    this.atmoNode = null;
  }

  stopAtmo() {
    this.atmoName = null;
    this.fadeOut();
  }
}
```

- [ ] **Step 6: `werwolf/js/app.js` schreiben**

```js
// Verbindet Oberfläche, Spielzustand und Audio.
import { rolesForMode } from './roles.js';
import { winnersFor } from './flow.js';
import { createGame, currentStep, peekNext, next, prev, setDead, endGame } from './game.js';
import { SoundBoard } from './audio.js';

const KEY = 'werwolf-game';
const $ = (id) => document.getElementById(id);
const audio = new SoundBoard('sounds/');

let mode = 'standard';
let chosen = new Set();
let game = null;

// --- Speichern ---------------------------------------------------------
function loadGame() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}
function saveGame() {
  if (game) localStorage.setItem(KEY, JSON.stringify(game));
  else localStorage.removeItem(KEY);
}

// --- Bildschirm an lassen ----------------------------------------------
async function keepAwake() {
  try { await navigator.wakeLock?.request('screen'); } catch { /* nicht unterstützt oder abgelehnt */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && game) keepAwake();
});

// --- Start-Bildschirm ----------------------------------------------------
function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
}

function checkItem({ value, text, checked, disabled, onChange }) {
  const li = document.createElement('li');
  const label = document.createElement('label');
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.value = value;
  cb.checked = checked;
  cb.disabled = !!disabled;
  cb.addEventListener('change', () => onChange(cb.checked));
  label.append(cb, text);
  li.append(label);
  return li;
}

function renderRoles() {
  $('roles').replaceChildren(
    ...rolesForMode(mode).map((r) =>
      checkItem({
        value: r.id,
        text: `${r.icon} ${r.name}`,
        checked: r.fixed || chosen.has(r.id),
        disabled: r.fixed,
        onChange: (on) => (on ? chosen.add(r.id) : chosen.delete(r.id)),
      }),
    ),
  );
}

function setMode(m) {
  mode = m;
  chosen = new Set(rolesForMode(m).map((r) => r.id));
  document.querySelectorAll('#modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
  renderRoles();
}

// --- Spiel-Bildschirm ----------------------------------------------------
async function playSound(name) {
  const ok = await audio.play(name);
  $('step-muted').hidden = ok;
}

function render(autoplay) {
  const locked = !!game.ended;
  for (const id of ['btn-next', 'btn-skip', 'btn-prev']) $(id).disabled = locked;

  if (locked) {
    const w = winnersFor(game.mode).find((x) => x.id === game.ended);
    $('phase').textContent = 'Spielende';
    $('step-icon').textContent = w.icon;
    $('step-label').textContent = w.label;
    $('up-next').textContent = '';
    $('btn-opt-play').hidden = true;
    return;
  }

  const step = currentStep(game);
  const n = peekNext(game);
  $('phase').textContent = `${step.phase === 'night' ? 'Nacht' : 'Tag'} ${game.round}`;
  $('step-icon').textContent = step.icon;
  $('step-label').textContent = step.label;
  $('up-next').textContent = `Als Nächstes: ${n.icon} ${n.label}`;
  $('btn-opt-play').hidden = !step.optional;
  $('step-muted').hidden = true;
  document.body.classList.toggle('day', step.phase === 'day');
  audio.atmo(step.phase === 'night' ? 'atmo-nacht' : 'atmo-tag');
  if (autoplay && !step.optional) playSound(step.sound);
}

function go(state, autoplay) {
  game = state;
  saveGame();
  render(autoplay);
}

async function enterPlay() {
  await audio.unlock();
  keepAwake();
  show('play');
}

// --- Menü ------------------------------------------------------------------
function renderMenu() {
  $('dead-list').replaceChildren(
    ...rolesForMode(game.mode)
      .filter((r) => r.canDie && game.roles.includes(r.id))
      .map((r) =>
        checkItem({
          value: r.id,
          text: `${r.icon} ${r.name}`,
          checked: game.dead.includes(r.id),
          onChange: (on) => go(setDead(game, r.id, on), false),
        }),
      ),
  );
  $('winners').replaceChildren(
    ...winnersFor(game.mode).map((w) => {
      const b = document.createElement('button');
      b.textContent = `${w.icon} ${w.label}`;
      b.addEventListener('click', () => {
        $('menu').close();
        audio.stopAtmo();
        go(endGame(game, w.id), false);
        playSound(w.sound);
      });
      return b;
    }),
  );
}

// --- Ereignisse ----------------------------------------------------------
document.querySelectorAll('#modes button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
$('volume').addEventListener('input', (e) => audio.setVolume(Number(e.target.value)));

$('btn-start').addEventListener('click', async () => {
  await enterPlay();
  go(createGame(mode, [...chosen]), true);
});
$('btn-resume').addEventListener('click', async () => {
  await enterPlay();
  go(game, false);
});

$('btn-next').addEventListener('click', () => go(next(game), true));
$('btn-skip').addEventListener('click', () => go(next(game), false));
$('btn-prev').addEventListener('click', () => go(prev(game), false));
$('btn-repeat').addEventListener('click', () => {
  const sound = game.ended ? winnersFor(game.mode).find((w) => w.id === game.ended).sound : currentStep(game).sound;
  playSound(sound);
});
$('btn-opt-play').addEventListener('click', () => playSound(currentStep(game).sound));

$('btn-menu').addEventListener('click', () => {
  renderMenu();
  $('menu').showModal();
});
$('btn-close').addEventListener('click', () => $('menu').close());
$('btn-new').addEventListener('click', () => {
  $('menu').close();
  audio.stopAtmo();
  game = null;
  saveGame();
  document.body.classList.remove('day');
  $('btn-resume').hidden = true;
  show('start');
});

// --- Init --------------------------------------------------------------------
setMode('standard');
game = loadGame();
$('btn-resume').hidden = !game;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
```

- [ ] **Step 6b: Platzhalter `werwolf/sw.js` anlegen**

Damit die Registrierung keinen 404-Konsolenfehler erzeugt (der Smoke-Test würde daran scheitern), bis Task 4 den echten Service Worker liefert:

```js
// Wird in Task 4 gefüllt.
```

- [ ] **Step 7: Smoke-Test laufen lassen**

Run:
```bash
python3 -m http.server 8080 &
node tests/e2e/werwolf-smoke.cjs http://localhost:8080/werwolf/ /tmp/claude-0/s/275730480705/scratchpad
```
Expected: `werwolf smoke ok`. Die Screenshots `werwolf-start.png` und `werwolf-tag.png` ansehen: dunkles Design, große Buttons, Tag-Hintergrund heller.

- [ ] **Step 8: Unit-Tests erneut laufen lassen**

Run: `npm test`
Expected: PASS

- [ ] **Step 9: Commit**

```bash
git add werwolf/index.html werwolf/styles.css werwolf/js/audio.js werwolf/js/app.js werwolf/sw.js tests/e2e/werwolf-smoke.cjs
git commit -m "Werwolf: Oberfläche, geführter Ablauf und Audio"
```

---

### Task 4: PWA (offline, Home-Bildschirm) & Doku

**Files:**
- Create: `werwolf/manifest.webmanifest`, `werwolf/icons/icon.svg`, `werwolf/icons/icon-180.png`, `werwolf/icons/icon-512.png`
- Modify: `werwolf/sw.js` (komplett ersetzen), `README.md` (Abschnitt anhängen)
- Test: `tests/werwolf/pwa.test.js`

**Interfaces:**
- Consumes: `SOUND_NAMES` aus Task 1 (Test prüft, dass `sw.js` alle Sounds cacht)
- Produces: `werwolf/sw.js` mit den Konstanten `SHELL` und `SOUNDS` (Arrays aus Pfaden relativ zu `werwolf/`)

- [ ] **Step 1: Failing Test schreiben** – `tests/werwolf/pwa.test.js`

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { SOUND_NAMES } from '../../werwolf/js/flow.js';

const root = new URL('../../werwolf/', import.meta.url);
const sw = readFileSync(new URL('sw.js', root), 'utf8');
const listed = (name) => [...sw.matchAll(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`, 'g'))]
  .flatMap((m) => [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]));

test('Service Worker cacht jede JS-Datei und die Shell', () => {
  const shell = listed('SHELL');
  for (const f of ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'icons/icon.svg']) assert.ok(shell.includes(f), f);
  for (const f of readdirSync(new URL('js/', root))) assert.ok(shell.includes(`js/${f}`), `js/${f}`);
  for (const f of shell) if (f !== './') assert.ok(existsSync(new URL(f, root)), `Datei fehlt: ${f}`);
});

test('Service Worker cacht jeden Sound aus SOUND_NAMES', () => {
  const sounds = listed('SOUNDS');
  assert.deepEqual([...sounds].sort(), SOUND_NAMES.map((n) => `sounds/${n}.mp3`).sort());
});

test('Manifest: Scope und Start relativ, Icons vorhanden', () => {
  const m = JSON.parse(readFileSync(new URL('manifest.webmanifest', root), 'utf8'));
  assert.equal(m.start_url, './');
  assert.equal(m.scope, './');
  for (const i of m.icons) assert.ok(existsSync(new URL(i.src, root)), i.src);
});
```

- [ ] **Step 2: Test laufen lassen, muss fehlschlagen**

Run: `node --test tests/werwolf/pwa.test.js`
Expected: FAIL (`manifest.webmanifest` fehlt, `SHELL` ist leer)

- [ ] **Step 3: `werwolf/manifest.webmanifest` schreiben**

```json
{
  "name": "Werwolf-Erzähler",
  "short_name": "Werwolf",
  "description": "Geführter Ablauf mit Sounds für den Erzähler bei Die Werwölfe von Düsterwald.",
  "lang": "de",
  "start_url": "./",
  "scope": "./",
  "display": "standalone",
  "background_color": "#0b0d17",
  "theme_color": "#0b0d17",
  "icons": [
    { "src": "icons/icon-180.png", "sizes": "180x180", "type": "image/png" },
    { "src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "icons/icon.svg", "sizes": "any", "type": "image/svg+xml" }
  ]
}
```

- [ ] **Step 4: `werwolf/icons/icon.svg` schreiben** (Mondsichel auf Nachthimmel)

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">
  <rect width="512" height="512" fill="#0b0d17"/>
  <circle cx="256" cy="256" r="170" fill="#c9a227"/>
  <circle cx="330" cy="200" r="150" fill="#0b0d17"/>
  <circle cx="120" cy="110" r="6" fill="#e8e6f0"/>
  <circle cx="420" cy="400" r="5" fill="#e8e6f0"/>
  <circle cx="400" cy="90" r="4" fill="#e8e6f0"/>
</svg>
```

- [ ] **Step 5: PNG-Icons aus dem SVG erzeugen**

Run:
```bash
node -e "
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  for (const s of [180, 512]) {
    await p.setViewportSize({ width: s, height: s });
    await p.goto('file://' + process.cwd() + '/werwolf/icons/icon.svg');
    await p.screenshot({ path: 'werwolf/icons/icon-' + s + '.png' });
  }
  await b.close();
})();"
file werwolf/icons/icon-180.png werwolf/icons/icon-512.png
```
Expected: `PNG image data, 180 x 180` bzw. `512 x 512`

- [ ] **Step 6: `werwolf/sw.js` komplett ersetzen**

```js
// Offline-Cache für den Werwolf-Erzähler: App-Shell + Sounds (stale-while-revalidate).
// Bei Änderungen an Dateien CACHE hochzählen.
const CACHE = 'werwolf-v1';
const SHELL = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-512.png',
  'js/app.js',
  'js/audio.js',
  'js/flow.js',
  'js/game.js',
  'js/roles.js',
];
const SOUNDS = [
  'sounds/nacht.mp3',
  'sounds/dieb.mp3',
  'sounds/amor.mp3',
  'sounds/liebende.mp3',
  'sounds/heiler.mp3',
  'sounds/seherin.mp3',
  'sounds/werwolf.mp3',
  'sounds/hexe.mp3',
  'sounds/floetenspieler.mp3',
  'sounds/verzauberte.mp3',
  'sounds/morgen.mp3',
  'sounds/opfer.mp3',
  'sounds/ereignis.mp3',
  'sounds/hauptmann.mp3',
  'sounds/abstimmung.mp3',
  'sounds/jaeger.mp3',
  'sounds/suendenbock.mp3',
  'sounds/dorfdepp.mp3',
  'sounds/alter.mp3',
  'sounds/sieg-dorf.mp3',
  'sounds/sieg-werwoelfe.mp3',
  'sounds/atmo-nacht.mp3',
  'sounds/atmo-tag.mp3',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then(async (c) => {
      await c.addAll(SHELL);
      // Sounds einzeln: Eine fehlende Datei darf die Installation nicht abbrechen.
      await Promise.all(SOUNDS.map((s) => c.add(s).catch(() => {})));
    }),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('werwolf-') && k !== CACHE).map((k) => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(e.request);
      const fresh = fetch(e.request)
        .then((res) => {
          if (res.ok) cache.put(e.request, res.clone());
          return res;
        })
        .catch(() => cached);
      return cached || fresh;
    }),
  );
});
```

*Hinweis:* `activate` löscht nur Caches mit Präfix `werwolf-`, damit der Cache von *Framed Web* (`framed-v1`) auf derselben Domain erhalten bleibt.

- [ ] **Step 7: Tests laufen lassen**

Run: `npm test && node tests/e2e/werwolf-smoke.cjs http://localhost:8080/werwolf/`
Expected: PASS und `werwolf smoke ok` (Server aus Task 3 läuft noch, sonst `python3 -m http.server 8080 &`)

- [ ] **Step 8: README-Abschnitt anhängen** – ans Ende von `README.md`:

```markdown

## Werwolf-Erzähler (`/werwolf`)

Zweite Web-App im selben Repo: führt den Erzähler bei *Die Werwölfe von Düsterwald* Schritt für Schritt
durch Nacht und Tag und spielt zu jedem Schritt einen Sound.

- **Modi:** *Standard* (Basisspiel) und *Neumond* (Erweiterung mit Heiler, Flötenspieler, Altem, Sündenbock,
  Dorfdepp und Ereignis-Phase)
- **Bedienung:** Rollen anhaken → *Spiel starten* → **▶️ Weiter**. Tote Rollen und Spielende über ☰
- **Offline:** nach dem ersten Öffnen, auch als App auf dem Home-Bildschirm
- **Adresse:** `https://<user>.github.io/<repo>/werwolf/`
- **Sounds:** CC0, Nachweise in `werwolf/sounds/LICENSES.md`
- **Tests:** `npm test` · Smoke: `npm run serve` und `node tests/e2e/werwolf-smoke.cjs http://localhost:8080/werwolf/`
```

- [ ] **Step 9: Commit**

```bash
git add werwolf/manifest.webmanifest werwolf/sw.js werwolf/icons tests/werwolf/pwa.test.js README.md
git commit -m "Werwolf: PWA (Manifest, Offline-Cache, Icons) und README"
```

---

### Task 5: CC0-Sounds beschaffen

**Files:**
- Create: `werwolf/sounds/*.mp3` (23 Dateien), `werwolf/sounds/LICENSES.md`
- Test: `tests/werwolf/sounds.test.js`

**Interfaces:**
- Consumes: `SOUND_NAMES` aus Task 1
- Produces: für jeden Namen `werwolf/sounds/<name>.mp3` + eine Zeile in `LICENSES.md`

**Gewünschter Klang je Datei** (Länge: Effekte 2–6 s, Atmo 30–90 s und nahtlos loopbar):

| Datei | Klang |
|---|---|
| `nacht` | Kirchturmglocke / tiefer Gong |
| `dieb` | Schleichen, leises Klimpern |
| `amor` | Harfe |
| `liebende` | Herzschlag |
| `heiler` | sanftes Glockenspiel |
| `seherin` | mystisches Glitzern / Chime |
| `werwolf` | Wolfsheulen |
| `hexe` | blubbernder Kessel |
| `floetenspieler` | kurze Flötenmelodie |
| `verzauberte` | magisches Schimmern |
| `morgen` | Hahnenschrei + Vögel |
| `opfer` | dramatischer Schlag / Gong |
| `ereignis` | düsterer Wind / Mond-Akzent |
| `hauptmann` | kurze Fanfare / Trommelwirbel |
| `abstimmung` | Uhrticken |
| `jaeger` | Gewehrschuss |
| `suendenbock` | Ziegenmeckern |
| `dorfdepp` | lustiger Effekt (Hupe/Boing) |
| `alter` | tiefes Raunen / Holzknarren |
| `sieg-dorf` | Siegesfanfare |
| `sieg-werwoelfe` | mehrstimmiges Heulen |
| `atmo-nacht` | Grillen, Wind, Käuzchen (Loop) |
| `atmo-tag` | Vogelgezwitscher, Dorfstimmung (Loop) |

- [ ] **Step 1: Failing Test schreiben** – `tests/werwolf/sounds.test.js`

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { SOUND_NAMES } from '../../werwolf/js/flow.js';

const dir = new URL('../../werwolf/sounds/', import.meta.url);
const licenses = existsSync(new URL('LICENSES.md', dir)) ? readFileSync(new URL('LICENSES.md', dir), 'utf8') : '';

for (const name of SOUND_NAMES) {
  test(`Sound ${name}.mp3 vorhanden, CC0 belegt`, () => {
    const file = new URL(`${name}.mp3`, dir);
    assert.ok(existsSync(file), 'Datei fehlt');
    assert.ok(statSync(file).size < 1_500_000, 'größer als 1,5 MB');
    const line = licenses.split('\n').find((l) => l.includes(`\`${name}.mp3\``));
    assert.ok(line, 'Eintrag in LICENSES.md fehlt');
    assert.match(line, /CC0/, 'Lizenz ist nicht CC0');
    assert.match(line, /https?:\/\//, 'Quell-Link fehlt');
  });
}
```

- [ ] **Step 2: Test laufen lassen, muss fehlschlagen**

Run: `node --test tests/werwolf/sounds.test.js`
Expected: FAIL, 23× `Datei fehlt`

- [ ] **Step 3: Quellen auf GitHub suchen** (github.com, raw.githubusercontent.com und codeload.github.com sind erlaubt)

```bash
gh api -X GET search/repositories -f q='cc0 sound effects' -f per_page=30 --jq '.items[] | "\(.full_name)  \(.license.spdx_id)  \(.description)"'
gh api -X GET search/repositories -f q='cc0 sfx ogg wav' -f per_page=30 --jq '.items[] | "\(.full_name)  \(.license.spdx_id)  \(.description)"'
gh api -X GET search/repositories -f q='public domain ambience loop night crickets' -f per_page=30 --jq '.items[] | "\(.full_name)  \(.license.spdx_id)  \(.description)"'
```

Nur Repos nehmen, bei denen die Lizenz-Datei (`LICENSE`, `README`) **ausdrücklich CC0 oder Public Domain** für die Audio-Dateien nennt. Die Lizenz vor dem Download lesen:

```bash
gh api repos/<owner>/<repo>/contents/LICENSE --jq .content | base64 -d | head -20
```

Dateien nach `/tmp/claude-0/s/275730480705/scratchpad/sounds-raw/<repo>/` laden (eigener, leerer Ordner je Quelle), nicht direkt ins Repo.

- [ ] **Step 4: Fallback, falls auf GitHub nicht alles zu finden ist**

Den Nutzer fragen, mit der Liste der noch fehlenden Dateien:
- **Option A:** `pixabay.com` bzw. `cdn.pixabay.com` oder `freesound.org` in den Netzwerkeinstellungen der Umgebung freigeben, oder
- **Option B:** die Dateien selbst herunterladen und hochladen.

**Nicht** auf Nicht-CC0-Sounds ausweichen und keine Platzhalter erfinden. Bis die Sounds da sind, läuft die App ohne Ton (🔇).

- [ ] **Step 5: Zuschneiden, normalisieren, als MP3 speichern**

`ffmpeg` prüfen und notfalls installieren:
```bash
which ffmpeg || (apt-get update && apt-get install -y ffmpeg)
```

Effekt (Beispiel: erste 4 s, Ein-/Ausblenden, Lautheit angleichen, Mono 96 kbit/s):
```bash
ffmpeg -y -i /tmp/claude-0/s/275730480705/scratchpad/sounds-raw/<repo>/<datei> -t 4 \
  -af "afade=t=in:d=0.05,afade=t=out:st=3.5:d=0.5,loudnorm=I=-16:TP=-1.5" \
  -ac 1 -b:a 96k werwolf/sounds/<name>.mp3
```

Atmo (Beispiel: 60 s, leiser, Stereo 128 kbit/s; Anfang und Ende kurz blenden, damit die Schleife nicht knackt):
```bash
ffmpeg -y -i /tmp/claude-0/s/275730480705/scratchpad/sounds-raw/<repo>/<datei> -t 60 \
  -af "afade=t=in:d=0.5,afade=t=out:st=59.5:d=0.5,loudnorm=I=-23:TP=-2" \
  -b:a 128k werwolf/sounds/atmo-nacht.mp3
```

- [ ] **Step 6: `werwolf/sounds/LICENSES.md` schreiben**

Eine Zeile je Datei, genau in diesem Format (der Test sucht nach `` `name.mp3` ``, `CC0` und einem Link):

```markdown
# Sound-Nachweise

Alle Dateien stehen unter **CC0 1.0** (gemeinfrei). Bearbeitet: zugeschnitten, ein-/ausgeblendet, Lautheit angeglichen.

| Datei | Lizenz | Quelle | Original |
|---|---|---|---|
| `nacht.mp3` | CC0 1.0 | https://github.com/<owner>/<repo> | `<pfad/im/repo>` |
```

(Für alle 23 Dateien je eine Zeile mit der tatsächlichen Quelle.)

- [ ] **Step 7: Tests laufen lassen**

Run: `npm test`
Expected: PASS, auch alle 23 Sound-Tests

- [ ] **Step 8: Anhören**

Smoke-Test mit Screenshots erneut laufen lassen und dem Nutzer **3–4 Beispiel-Sounds** (z. B. `werwolf`, `morgen`, `atmo-nacht`, `jaeger`) per `SendUserFile` schicken, damit er sie freigeben kann. Ersetzt wird erst nach seiner Rückmeldung.

- [ ] **Step 9: Commit**

```bash
git add werwolf/sounds tests/werwolf/sounds.test.js
git commit -m "Werwolf: CC0-Sounds mit Lizenznachweisen"
```

---

## Abschluss

- [ ] `npm test` grün, `node tests/e2e/werwolf-smoke.cjs http://localhost:8080/werwolf/` → `werwolf smoke ok`
- [ ] Push auf `claude/sleepy-fermi-w2cnf6`
- [ ] Nutzer informieren: Adresse nach Aktivierung von GitHub Pages, Hinweis *Teilen → Zum Home-Bildschirm*
