# Umsetzungsplan nach dem Repo-Audit

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die Ergebnisse des Audits (13 Subagenten + Repo-Audit) in geordneten Paketen umsetzen: erst aufräumen und sicher veröffentlichen, dann Fehler, Bedienung, Performance und Sound verbessern, zuletzt ein geprüftes Release.

**Architecture:** Der Orchestrator (Hauptsession) verteilt jedes Paket an frische Subagenten (ein Implementierer pro Task, danach Spec- und Code-Review-Subagent). Pakete mit getrennten Dateien laufen parallel in eigenen Git-Worktrees; Pakete, die dieselben Dateien berühren (`styles.css`, `index.html`, `js/app.js`), laufen nacheinander in einer „Spur“. Jede Spur wird einzeln in den Branch gemergt, danach laufen alle Tests.

**Tech Stack:** HTML, CSS, ES-Module ohne Build · Service Worker · Web Audio · three.js-Ausschnitt (`vendor/`) · Tests mit `node --test` und Playwright (`tests/e2e/*.cjs`) · ffmpeg/numpy für Sound-Werkzeuge · GitHub Pages.

## Global Constraints

- Keine Laufzeit-Abhängigkeiten, kein Build-Schritt; nur `vendor/three-fx.min.js` als eingebundene Bibliothek.
- Deutsche Oberfläche. Die App spricht nie; der Erzähler spricht.
- Nur CC0-Sounds, Nachweis je Datei in `sounds/LICENSES.md`.
- Offline nach dem ersten Öffnen: jede zur Laufzeit geladene Datei steht im Precache von `sw.js`.
- `CACHE` in `sw.js` wird **nur** im Release-Task (Phase 8) hochgezählt, nie in einem Paket.
- Vor jedem Commit: `npm test` grün. Vor jedem Merge einer Spur: zusätzlich `npm run e2e` grün (Server mit `npm run serve` im Hintergrund).
- Kein Material aus anderen Werwolf-Apps oder vom Verlag des Brettspiels.
- Keine internen Container-Pfade (`/tmp/claude-…`, das Verzeichnis `.claude` unter `/root`) in getrackten Dateien.
- Jede neue Datei unter `docs/` wird im selben Commit in `docs/README.md` eingetragen (Test aus Task 2.1).
- Arbeit auf Branch `claude/busy-albattani-ffvh6n`. Kein Pull Request und kein Push auf andere Branches ohne ausdrücklichen Auftrag.
- Commit-Nachrichten enden mit den Zeilen `Co-Authored-By: …` und `Claude-Session: …` aus den Session-Vorgaben.

---

## Stand der Subagenten (21.12.2026)

Alle Audit-Subagenten **lesen nur** und schreiben ihren Bericht in den flüchtigen Session-Scratchpad (`audit/<KÜRZEL>.md`). Phase 1 überträgt die geprüften Ergebnisse dauerhaft nach `docs/audit-2026-12-21.md`.

| # | Kürzel | Bereich | Skill | Stand |
|---|---|---|---|---|
| 0 | C | Repo, Doku, Lizenzen, Hosting | – | ✅ **fertig**: 19 Befunde (C1–C19), umgesetzt in Phase 2 und 3 |
| 1 | LOGIK | Spiel-Logik, Regeln, Testlücken | systematic-debugging | ✅ **fertig**: 13 Befunde (1 hoch, 4 mittel, 8 niedrig) + 23 Testfälle → Phase 4 |
| 2 | UI | Barrierefreiheit, Layouts (5 Viewports) | design:accessibility-review | ⛔ gestoppt (Nutzer: nicht relevant) |
| 3 | PWA | Offline, Cache, Performance, Sicherheit | ship-web-games, optimize-web-animations | ⛔ gestoppt (Nutzer: nicht relevant) |
| 4 | CRIT-A | Design-Review (isoliert) | impeccable critique, Assessment A | ✅ **fertig**: 28/40, 30 Befunde (4× P1) |
| 5 | CRIT-B | Detektor + Browser-Belege | impeccable critique, Assessment B | ✅ **fertig**: Detektor praktisch sauber (1 vermutl. Fehlalarm, 1 Konsolenwarnung) |
| 6 | IMP-AUDIT | 5 Technik-Dimensionen | impeccable audit | ✅ **fertig**: 15/20, 16 Befunde (3× P1) |
| 7 | SLOP-AUDIT | KI-Klischees, Belege, Entfernen-Plan | audit-ai-design-slop | ✅ **fertig**: kein generischer KI-Look, 13 Befunde (2 hoch) |
| 8 | SLOP-GATE | Qualitäts-Gate je Kriterium | no-ai-design-slop | ✅ **fertig**: 2/8 Gates bestanden, 21 Befunde (1 hoch) |
| 9 | FOLEY | Sound-Bestand, Cue-Briefs, Sound-Plan | author-game-foley | ✅ **fertig**: 20 Befunde (3 hoch) + Sound-Plan → Phase 7 |
| 10 | REVIEW | Korrektheitsfehler im Code | code-review (medium) | ✅ **fertig**: 13 bestätigte Befunde (2 hoch) → Phase 4 |
| 11 | PLAYTEST | Komplette Spiele im Browser | test-playable-web-games | ✅ **fertig**: 588 Prüfungen ok, 15 Befunde (2 hoch) + 9 Testvorschläge |
| 12 | AUDIO-FB | Audio-Unlock, Hintergrund, Mischung | build-game-audio-feedback | ✅ **fertig**: 17 Befunde (2 hoch) → Phase 7 |
| 13 | ANIM | Ruckeln, Akku, Speicherlecks | optimize-web-animations | ✅ **fertig**: 11/21 Prüfpunkte bestanden, 13 Befunde (1 hoch) |

---

## Überblick: Phasen, Spuren und Subagenten

| Phase | Paket | Spur | Eingaben (Berichte) | Subagenten | Parallel zu |
|---|---|---|---|---|---|
| 0 | Audit abschließen | – | alle | 13 (laufen) | – |
| 1 | Zusammenführen und prüfen | Orchestrator | alle | 0–2 Prüf-Subagenten für strittige Befunde | – |
| 2 | Repo aufräumen | Doku | C | 1 Implementierer je Task + 1 Reviewer | 4, 7b |
| 3 | Sichere Veröffentlichung (Actions-Deploy) | Doku | C3, PWA | 1 Implementierer + 1 Reviewer | 4, 7b |
| 4 | Fehler beheben | Logik | LOGIK, REVIEW, PLAYTEST, PWA | 1 Subagent je unabhängigem Fehlerbereich (TDD), parallel | 2, 3, 7b |
| 5 | Bedienung und Design (16 Tasks) | UI | IMP-AUDIT, CRIT-A/B, SLOP-*, PLAYTEST | 1 Implementierer je Task, nacheinander | 7b |
| 6 | Animationen und Akku (11 Tasks) | UI | ANIM, IMP-AUDIT | 1 Implementierer je Task, nacheinander | 7b |
| 7a | Audio-Engine | Audio | AUDIO-FB, FOLEY | 1 Implementierer je Task | 5, 6 |
| 7b | Sound-Werkstatt (neue Klänge) | Audio-Assets | FOLEY, Sound-Spec | 2–3 Subagenten parallel je Klanggruppe (nur Scratchpad, bis zur Integration) | alle |
| 7c | Sounds integrieren | Audio | 7a + 7b | 1 Implementierer | 5, 6 |
| 8 | Impeccable *polish*, dann *animate* | UI | Critique-Synthese | 1 Subagent je Befehl, streng nacheinander, mit motion-capture + impeccable-motion-reviewer | – |
| 9 | Release | alle | alle | 1 Subagent (ship-web-games) + 1 Changelog-Subagent | – |

**Spuren und ihre Dateien (bestimmt, was parallel laufen darf):**

| Spur | Dateien | Regel |
|---|---|---|
| Doku | `README.md`, `PRODUCT.md`, `docs/**`, `.gitignore`, `package.json`, Lizenzdateien, `.github/workflows/**`, `tests/repo.test.js`, `tests/deploy.test.js` | darf parallel zu allen Code-Spuren laufen |
| Logik | `js/game.js`, `js/flow.js`, `js/roles.js`, `js/players.js`, `js/storage.js`, `js/chronicle.js`, `js/living.js`, zugehörige Tests | `js/app.js` nur nach Absprache; vor Phase 5 mergen |
| UI | `index.html`, `styles.css`, `js/app.js`, `js/controls.js`, `js/dashboard.js`, `js/fx.js`, `js/fxevents.js`, `js/title-scene.js` | Phasen 5 → 6 → 8 strikt nacheinander |
| Audio | `js/audio.js`, `sounds/**`, `sw.js` (nur Liste `SOUNDS`), `tools/mix-sounds.py`, `docs/audio.md`, Audio-Tests | 7a → 7c nacheinander; 7b frei |

**Ablauf je Task (subagent-driven-development):**
1. Orchestrator gibt dem Implementierer genau einen Task aus diesem Plan oder dem Teilplan (vollständiger Text, keine Verweise auf diese Session).
2. Implementierer arbeitet mit TDD, committet und meldet Commit-Hash und Testergebnis.
3. Spec-Reviewer-Subagent prüft gegen den Task-Text, Code-Reviewer-Subagent prüft die Qualität.
4. Orchestrator prüft selbst (`npm test`, Stichprobe im Browser) und hakt den Task ab.

---

## Phase 1: Zusammenführen und prüfen (Orchestrator)

> **Stand 22.12.2026:** Schritte 1–3 und 6 erledigt: Drei Planungs-Subagenten haben alle Befunde im Code nachgeprüft, Doppelte zusammengelegt und die Phasen 4–7 unten geschrieben (Phase 4 zusätzlich in einer Repo-Kopie vollständig durchgespielt: 214/214 Unit-Tests, alle E2E grün). Offen: Schritt 4 (Impeccable-Snapshots speichern), Schritt 5 (`docs/audit-2026-12-21.md`), Schritt 7 (Commit).

- [ ] **Schritt 1:** Alle 13 Berichte lesen; Befunde in eine Tabelle übernehmen (ID, Schwere, Datei:Zeile, Beleg, Fix, Skill, Quelle).
- [ ] **Schritt 2:** Doppelte Befunde zusammenlegen (z. B. PWA ↔ ANIM, UI ↔ IMP-AUDIT, LOGIK ↔ REVIEW ↔ PLAYTEST).
- [ ] **Schritt 3:** Jeden Befund „kritisch“ oder „hoch“ selbst nachprüfen (Repro-Skript oder Codezeile lesen). Unbelegtes als Hypothese markieren.
- [ ] **Schritt 4:** Impeccable-Critique synthetisieren (A und B getrennt einlesen, A zuerst), Snapshot speichern mit `critique-storage write`; Audit-Scores speichern mit `audit-storage write`.
- [ ] **Schritt 5:** Ergebnis schreiben nach `docs/audit-2026-12-21.md` (Gesamttabelle + Scores + Liste „Was gut funktioniert“).
- [ ] **Schritt 6:** Für Phasen 4–7 je einen Teilplan mit vollständigen Tasks schreiben (siehe Abschnitt „Teilpläne“), dem Nutzer vorlegen.
- [ ] **Schritt 7:** Commit `Audit: geprüfte Gesamtergebnisse und Teilpläne`.

---

## Phase 2: Repo aufräumen (Spur Doku)

### Task 2.1: Prüftest für Repo-Hygiene anlegen

**Files:**
- Create: `tests/repo.test.js`

**Interfaces:**
- Produces: Tests, die Task 2.2–2.5 grün machen.

- [ ] **Schritt 1: Failing Tests schreiben**

```js
// tests/repo.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative, sep } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
const tracked = git('ls-files').split('\n').filter(Boolean);
const textFiles = tracked.filter((f) => /\.(md|js|cjs|mjs|html|css|json|webmanifest|py|sh|txt|yml)$/.test(f) && !f.startsWith('.claude/skills/'));

test('Keine internen Container-Pfade in getrackten Textdateien', () => {
  const pattern = new RegExp(['/tmp/claude', '-\\d'].join('') + '|' + ['/root/', '\\.claude'].join(''));
  for (const f of textFiles) {
    const s = readFileSync(join(root, f), 'utf8');
    assert.ok(!pattern.test(s), `interner Pfad in ${f}`);
  }
});

test('.gitignore deckt Arbeits- und Ausgabeordner ab', () => {
  const samples = ['tools/raw/x.wav', 'tools/out/x.mp3', 'package/x.js', 'paket.tgz', '__pycache__/x.pyc',
    'test-results/x.png', '.impeccable/live/x.json', '.claude/skills/impeccable/scripts/bin/x'];
  for (const p of samples) {
    assert.doesNotThrow(() => git('check-ignore', '-q', '--no-index', p), `nicht ignoriert: ${p}`);
  }
});

const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

test('docs/README.md verlinkt jede Datei in docs/', () => {
  const docs = join(root, 'docs');
  const index = readFileSync(join(docs, 'README.md'), 'utf8');
  for (const f of walk(docs)) {
    const rel = relative(docs, f).split(sep).join('/');
    if (rel === 'README.md') continue;
    assert.ok(index.includes(`](${rel})`), `docs/${rel} fehlt im Index`);
  }
});

test('npm run e2e startet jedes E2E-Skript', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  for (const f of readdirSync(join(root, 'tests/e2e')).filter((n) => n.endsWith('.cjs'))) {
    assert.ok(pkg.scripts.e2e.includes(`tests/e2e/${f}`), `${f} fehlt in npm run e2e`);
  }
  assert.ok(pkg.engines?.node, 'engines.node fehlt');
});

test('Lizenzdateien vorhanden', () => {
  for (const f of ['vendor/LICENSE-three.txt', '.claude/skills/impeccable/LICENSE', 'fonts/OFL.txt', 'sounds/LICENSES.md', 'icons/LICENSES.md']) {
    assert.ok(tracked.includes(f), `${f} fehlt`);
  }
});
```

- [ ] **Schritt 2: Ausführen, Fehlschlag prüfen**

Run: `node --test tests/repo.test.js`
Expected: FAIL in allen 5 Tests (interner Pfad in `docs/plan.md`, `.gitignore`-Lücken, `docs/README.md` fehlt, `controls.cjs`/`engines` fehlen, Lizenztexte von three.js und Impeccable fehlen).

- [ ] **Schritt 3: Commit**

```bash
git add tests/repo.test.js
git commit -m "Tests: Prüfungen für Repo-Hygiene (rot, wird in Phase 2 grün)"
```

> Hinweis: `npm test` ist zwischen Task 2.1 und 2.5 rot. Die Phase 2 läuft deshalb **ohne Pause** am Stück durch, bevor andere Spuren gemergt werden.

### Task 2.2: Veraltete Dateien entfernen, `.gitignore` ergänzen

**Files:**
- Delete: `docs/plan.md` (veraltet, enthält interne Container-Pfade), `docs/design.md` (ersetzt durch `DESIGN.md`), `tools/title-preview.html` (Entwickler-Vorschau, nirgends verlinkt)
- Modify: `.gitignore`

- [ ] **Schritt 1: Verweise prüfen**

Run: `grep -rn --exclude-dir=.git -E 'docs/plan\.md|docs/design\.md|title-preview' . | grep -v '^./docs/plan.md'`
Expected: nur Treffer in `docs/audit.md` und `docs/superpowers/plans/2026-12-21-paket-a-spielsteuerung.md` (beide werden in Task 2.3 archiviert, Verweise dort bleiben als Historie).

- [ ] **Schritt 2: Löschen**

```bash
git rm docs/plan.md docs/design.md tools/title-preview.html
```

- [ ] **Schritt 3: `.gitignore` ersetzen durch**

```gitignore
node_modules/
.DS_Store
.superpowers/
.claude/settings.local.json
.claude/skills/impeccable/scripts/bin/
.impeccable/config.local.json
.impeccable/live/
tools/raw/
tools/out/
package/
*.tgz
__pycache__/
test-results/
```

- [ ] **Schritt 4: Teiltests**

Run: `node --test --test-name-pattern='Container-Pfade|gitignore' tests/repo.test.js`
Expected: beide PASS.

- [ ] **Schritt 5: Commit**

```bash
git add -A .gitignore docs/plan.md docs/design.md tools/title-preview.html
git commit -m "Aufräumen: veraltete Doku und Vorschau entfernt, .gitignore ergänzt"
```

### Task 2.3: `docs/` ordnen: Archiv und Index

**Files:**
- Move: `docs/audit.md` → `docs/archiv/2026-12-audit-phase-0.md`
- Move: `docs/superpowers/plans/2026-12-21-paket-a-spielsteuerung.md` → `docs/archiv/2026-12-21-paket-a-spielsteuerung.md`
- Move: `docs/superpowers/specs/2026-12-20-maerchenbuch-redesign-design.md` → `docs/archiv/2026-12-20-maerchenbuch-redesign-design.md`
- Move: `docs/superpowers/specs/2026-12-21-produkt-look-design.md` → `docs/archiv/2026-12-21-produkt-look-design.md`
- Create: `docs/README.md`

- [ ] **Schritt 1: Prüfen, dass die drei Pläne/Specs umgesetzt sind**

Run: `grep -c -- '- \[ \]' docs/superpowers/plans/2026-12-21-paket-a-spielsteuerung.md`
Expected: Zahl notieren. Bei offenen Kästchen kurz gegen den Code prüfen (z. B. `grep -n 'btn-prev\|btn-next' index.html`). Ist ein Teil nicht umgesetzt: Datei **nicht** archivieren, sondern im Index als „offen“ führen und dem Orchestrator melden.

- [ ] **Schritt 2: Verschieben**

```bash
mkdir -p docs/archiv
git mv docs/audit.md docs/archiv/2026-12-audit-phase-0.md
git mv docs/superpowers/plans/2026-12-21-paket-a-spielsteuerung.md docs/archiv/
git mv docs/superpowers/specs/2026-12-20-maerchenbuch-redesign-design.md docs/archiv/
git mv docs/superpowers/specs/2026-12-21-produkt-look-design.md docs/archiv/
```

- [ ] **Schritt 3: `docs/README.md` anlegen**

```markdown
# Dokumentation

Design-System: [`../DESIGN.md`](../DESIGN.md) · Produkt: [`../PRODUCT.md`](../PRODUCT.md)

## Aktuell

| Datei | Inhalt |
|---|---|
| [audio.md](audio.md) | Audio-Engine: Ebenen, Mischung, Ducking, Varianten |
| [dashboard.md](dashboard.md) | Erzähler-Dashboard: Spieler, Verlauf, Chronik |
| [regeln.md](regeln.md) | Abgleich des Ablaufs mit den Spielregeln |
| [tests.md](tests.md) | Teststrategie: Unit-Tests und Playwright-Durchläufe |
| [vfx.md](vfx.md) | Effekte mit three.js: Aufbau und Zeiten |
| [notes/nach-paket-d.md](notes/nach-paket-d.md) | Offene Notizen nach Paket D |

## Pläne und Spezifikationen

| Datei | Stand |
|---|---|
| [superpowers/plans/2026-12-21-umsetzungsplan-nach-audit.md](superpowers/plans/2026-12-21-umsetzungsplan-nach-audit.md) | aktiv |
| [superpowers/specs/2026-12-20-sound-design-design.md](superpowers/specs/2026-12-20-sound-design-design.md) | teilweise überholt, wird in Phase 7 als Delta neu gefasst |

## Archiv (abgeschlossen)

| Datei | Inhalt |
|---|---|
| [archiv/2026-12-audit-phase-0.md](archiv/2026-12-audit-phase-0.md) | Erstes Repo-Audit (Phase 0) |
| [archiv/2026-12-21-paket-a-spielsteuerung.md](archiv/2026-12-21-paket-a-spielsteuerung.md) | Plan Paket A: Spielsteuerung |
| [archiv/2026-12-20-maerchenbuch-redesign-design.md](archiv/2026-12-20-maerchenbuch-redesign-design.md) | Spec Märchenbuch-Redesign |
| [archiv/2026-12-21-produkt-look-design.md](archiv/2026-12-21-produkt-look-design.md) | Spec Produkt-Look |

## Entwicklungs-Hooks

`.claude/settings.json` startet bei Claude-Code-Sitzungen den Impeccable-Design-Detektor
(`.claude/skills/impeccable/scripts/impeccable hook`) beim Start, nach Datei-Änderungen und am Ende.
Er lädt beim ersten Lauf ein Hilfsprogramm nach `.claude/skills/impeccable/scripts/bin/` (nicht im Repo).
```

Falls Phase 1 schon gelaufen ist, zusätzlich unter „Aktuell“ die Zeile `| [audit-2026-12-21.md](audit-2026-12-21.md) | Geprüfte Audit-Ergebnisse vom 21.12.2026 |` ergänzen.

- [ ] **Schritt 4: Teiltest**

Run: `node --test --test-name-pattern='docs/README' tests/repo.test.js`
Expected: PASS.

- [ ] **Schritt 5: Commit**

```bash
git add -A docs
git commit -m "Doku: Archiv für abgeschlossene Pläne, Index docs/README.md"
```

### Task 2.4: README, PRODUCT.md und package.json auf den aktuellen Stand

**Files:**
- Modify: `README.md` (Abschnitte Funktionen, Auf dem Handy nutzen, Sounds, Entwicklung)
- Modify: `PRODUCT.md:24-28,35-36`
- Modify: `package.json`

- [ ] **Schritt 1: Ist-Stand der Oberfläche prüfen**

Run: `sed -n 30,40p index.html; sed -n 242,320p index.html | grep -oE '>[^<>]{3,}<'`
Expected: „Wie letztes Mal starten“, Einrichtungsschritte 1–4 (Spielart, Rollen, Spieler optional, Klang & Los), Menüpunkte (Nochmal abspielen, Ohne Ton weiter, Spieler, Verlauf mit Rückgängig, Tote Rollen, Sonder-Sounds, Lautstärke je Ebene, Hilfe, Spiel beenden). Weicht etwas ab: Texte in Schritt 2 und 3 entsprechend anpassen.

- [ ] **Schritt 2: README ändern**

Ersetze in „Funktionen“ die Zeile mit „Geführter Ablauf“ durch:

```markdown
- **Einrichtung in 4 Schritten:** Spielart → Rollen → Spieler (optional) → Klang & Los. *Wie letztes Mal starten* übernimmt die letzte Runde
- **Geführter Ablauf** in der offiziellen Reihenfolge: **Weiter** und **Zurück** unten, *Nochmal abspielen* und *Ohne Ton weiter*
  im Menü, mit Fortschrittsbalken je Nacht/Tag und Anzeige, ob ein Sound gerade läuft
- **Spieler-Dashboard und Chronik:** Namen und Rollen der Spieler, Verlauf mit *Letzten Eintrag rückgängig*, Chronik der Runde
```

Ersetze die Zeile mit „**Menü:**“ durch:

```markdown
- **Menü:** Schnellaktionen · Spieler · Verlauf · tote Rollen markieren (oben in der Rollenleiste durchgestrichen) ·
  Sonder-Sounds · Lautstärke je Ebene (Effekte, Atmosphäre, Spannung, Ereignisse) · Tipps an/aus · Hilfe · Spiel beenden
```

Ersetze in „Auf dem Handy nutzen“ Punkt 3 durch:

```markdown
3. Spielart wählen → Rollen anhaken → Spieler eintragen (optional) → **Los** → **Weiter**
```

Ersetze in „Sounds“ die beiden ersten Klang-Ebenen durch:

```markdown
- **Rollen-Sounds** je Schritt, viele mit Varianten (`-2`, `-3`), zufällig gewählt
- **Atmo-Schichten** je Phase (Nacht: Grillen, Bäume, Bach, Wind · Tag: Vögel)
```

Ersetze in „Entwicklung“ die Test-Zeile durch:

```markdown
- Tests: `npm test` (Unit-Tests) · `npm run e2e` (Playwright-Durchläufe; vorher `npm run serve` in einem zweiten Terminal)
- Dokumentation: [`docs/README.md`](docs/README.md)
```

und lösche die Zeile „Design und Umsetzungsplan: [`docs/`](docs/)“.

- [ ] **Schritt 3: PRODUCT.md ändern**

| Alt | Neu |
|---|---|
| `- Modes *Standard* and *Neumond*. Roles are ticked before the game starts` | `- Modes *Basisspiel* and *Mit Neumond*. Setup in four steps: mode, roles, players (optional), sound` |
| `- Guided flow: Weiter, Zurück, Wiederholen, ohne Sound weiter. Menu: mark roles dead, sound buttons for Jäger and Der Alte, end the game, new game` | `- Guided flow: Weiter and Zurück at the bottom. Menu: Nochmal abspielen, Ohne Ton weiter, players, history with undo, mark roles dead, special sounds, volume per layer, help, end the game` |
| `Missing sounds never block the flow (the step shows 🔇)` | `Missing sounds never block the flow (the step shows a muted notice)` |
| `- **May change:** player and name management (not built yet). The current dark look and big buttons` | `- **May change:** the player dashboard and chronicle (built, still evolving). The current dark look and big buttons` |
| ``- 23 CC0 sounds in `sounds/`, sources in `sounds/LICENSES.md` `` | ``- CC0 sounds in `sounds/` with variants and atmo layers, one source entry per file in `sounds/LICENSES.md` `` |
| ``- Design spec and implementation plan in `docs/` `` | ``- Design system in `DESIGN.md`, documentation index in `docs/README.md` `` |

- [ ] **Schritt 4: package.json ersetzen durch**

```json
{
  "name": "werwolf-erzaehler",
  "private": true,
  "type": "module",
  "description": "Web-App für den Erzähler bei Die Werwölfe von Düsterwald: geführter Ablauf mit Sounds.",
  "engines": {
    "node": ">=20"
  },
  "scripts": {
    "test": "node --test tests/*.test.js",
    "serve": "python3 -m http.server 8080",
    "e2e": "node tests/e2e/smoke.cjs http://localhost:8080/ && node tests/e2e/journeys.cjs http://localhost:8080/ && node tests/e2e/controls.cjs http://localhost:8080/"
  }
}
```

- [ ] **Schritt 5: Tests**

Run: `node --test --test-name-pattern='e2e' tests/repo.test.js && npm run serve >/dev/null 2>&1 & sleep 1; npm run e2e; kill %1`
Expected: Teiltest PASS; alle drei E2E-Skripte ohne Fehler.

- [ ] **Schritt 6: Commit**

```bash
git add README.md PRODUCT.md package.json
git commit -m "Doku: README und PRODUCT.md auf aktuellen Stand, e2e startet alle Skripte"
```

### Task 2.5: Lizenzen vervollständigen (E1: keine offene Lizenz für den eigenen Code)

**Files:**
- Create: `vendor/LICENSE-three.txt`
- Create: `.claude/skills/impeccable/LICENSE`
- Modify: `icons/LICENSES.md` (Abschnitt App-Icon)

- [ ] **Schritt 1: three.js-Lizenz holen**

```bash
curl -fsSL https://raw.githubusercontent.com/mrdoob/three.js/r187/LICENSE -o vendor/LICENSE-three.txt
head -3 vendor/LICENSE-three.txt
```
Expected: `The MIT License` und `Copyright © 2010-2026 three.js authors` (Jahr kann abweichen).

- [ ] **Schritt 2: Impeccable-Lizenz (Apache 2.0) holen**

Quelle ist das Upstream-Repository von Impeccable (Version 4.13.16 laut `.claude/skills/impeccable/SKILL.md`). Repository über `gh api -X GET search/repositories -f q='impeccable skill in:name'` finden, dann:

```bash
curl -fsSL https://raw.githubusercontent.com/<owner>/impeccable/main/LICENSE -o .claude/skills/impeccable/LICENSE
grep -m1 'Apache License' .claude/skills/impeccable/LICENSE
```
Expected: `Apache License`. Ist das Repository nicht eindeutig: Orchestrator fragen, nicht raten.

- [ ] **Schritt 3: App-Icon-Herkunft ergänzen**, am Ende von `icons/LICENSES.md` anhängen:

```markdown

## App-Icon und Ladebilder

`icon.svg`, `icon-180.png`, `icon-512.png`, `icon-maskable-512.png`, `splash-1170x2532.png`, `splash-2048x2732.png`:
eigene Zeichnung „Wolf vor Mond“ im Scherenschnitt-Stil (siehe Kommentar in `icon.svg`). Alle Rechte vorbehalten, wie beim Code.
```

- [ ] **Schritt 4: README-Verweis**, am Ende von `README.md` anhängen:

```markdown

## Lizenz
Code: alle Rechte vorbehalten (keine offene Lizenz, Entscheidung E1). Fremdmaterial mit eigenen Lizenzen:
- Sounds: CC0, Nachweis je Datei in [`sounds/LICENSES.md`](sounds/LICENSES.md)
- Figuren von game-icons.net: CC BY 3.0, [`icons/LICENSES.md`](icons/LICENSES.md)
- Schrift Grenze Gotisch: SIL OFL 1.1, [`fonts/OFL.txt`](fonts/OFL.txt)
- three.js (Ausschnitt): MIT, [`vendor/LICENSE-three.txt`](vendor/LICENSE-three.txt)
- Impeccable-Skill: Apache 2.0, [`.claude/skills/impeccable/LICENSE`](.claude/skills/impeccable/LICENSE)
```

- [ ] **Schritt 5: Alle Tests**

Run: `npm test`
Expected: alle Tests PASS (186 bisherige + 5 neue).

- [ ] **Schritt 6: Commit und Push**

```bash
git add vendor/LICENSE-three.txt .claude/skills/impeccable/LICENSE icons/LICENSES.md README.md
git commit -m "Lizenzen: three.js- und Impeccable-Lizenztext, Herkunft App-Icon, Lizenzabschnitt im README"
git push -u origin claude/busy-albattani-ffvh6n
```

---

## Phase 3: Sichere Veröffentlichung über GitHub Actions (Spur Doku)

Heute veröffentlicht GitHub Pages das ganze Repository, also auch `docs/`, `tests/`, `tools/` und `package.json`. Künftig wird nur die App ausgeliefert. **Voraussetzung:** Entscheidung E2. Den Schalter *Settings → Pages → Source → GitHub Actions* stellst **du** um, erst nachdem der Workflow in `main` ist.

### Task 3.1: Deploy-Workflow mit Prüftest

**Files:**
- Create: `tests/deploy.test.js`
- Create: `.github/workflows/pages.yml`
- Modify: `README.md` (Abschnitt Hosting)

**Interfaces:**
- Consumes: Listen `SHELL`, `ASSETS`, `SOUNDS` in `sw.js`.

- [ ] **Schritt 1: Failing Test schreiben**

```js
// tests/deploy.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const workflow = readFileSync(new URL('.github/workflows/pages.yml', root), 'utf8');
const copied = workflow.match(/cp -r (.+) _site\//)[1].trim().split(/\s+/);
const sw = readFileSync(new URL('sw.js', root), 'utf8');
const listed = (name) => [...sw.matchAll(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`, 'g'))]
  .flatMap((m) => [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]));

test('Deploy-Artefakt enthält jede Datei, die der Service Worker cacht', () => {
  for (const f of [...listed('SHELL'), ...listed('ASSETS'), ...listed('SOUNDS')]) {
    if (f === './') continue;
    assert.ok(copied.includes(f.split('/')[0]), `${f} fehlt im Artefakt`);
  }
});

test('Deploy-Artefakt veröffentlicht keine Entwickler-Dateien', () => {
  for (const p of ['docs', 'tests', 'tools', '.claude', '.impeccable', '.github', 'package.json', 'README.md', 'PRODUCT.md', 'DESIGN.md']) {
    assert.ok(!copied.includes(p), `${p} darf nicht veröffentlicht werden`);
  }
});

test('Deploy läuft erst nach grünen Tests', () => {
  assert.match(workflow, /needs:\s*test/);
  assert.match(workflow, /npm test/);
});
```

- [ ] **Schritt 2: Ausführen, Fehlschlag prüfen**

Run: `node --test tests/deploy.test.js`
Expected: FAIL mit `ENOENT … .github/workflows/pages.yml`.

- [ ] **Schritt 3: Workflow anlegen**

```yaml
# .github/workflows/pages.yml
name: Pages
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: false
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm test
  deploy:
    needs: test
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
      - name: Nur App-Dateien sammeln
        run: |
          mkdir _site
          cp -r index.html styles.css sw.js manifest.webmanifest js icons fonts sounds vendor _site/
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: _site
      - id: deployment
        uses: actions/deploy-pages@v4
```

- [ ] **Schritt 4: Tests**

Run: `npm test`
Expected: alle PASS.

- [ ] **Schritt 5: Hosting-Abschnitt im README ersetzen durch**

```markdown
## Hosting
GitHub Pages über GitHub Actions (`.github/workflows/pages.yml`): Bei jedem Push auf `main` laufen die Tests,
danach wird nur die App veröffentlicht (`index.html`, `styles.css`, `sw.js`, `manifest.webmanifest`, `js/`, `icons/`,
`fonts/`, `sounds/`, `vendor/`). Einmalig einstellen: *Settings → Pages → Source → GitHub Actions*.
```

- [ ] **Schritt 6: Commit und Push**

```bash
git add tests/deploy.test.js .github/workflows/pages.yml README.md
git commit -m "Hosting: Deploy über GitHub Actions, nur App-Dateien werden veröffentlicht"
git push -u origin claude/busy-albattani-ffvh6n
```
Wird der Push wegen fehlender Workflow-Berechtigung abgelehnt: Orchestrator meldet es dem Nutzer (Datei bleibt lokal committet).

### Task 3.2: Nach der Umstellung live prüfen (nach Merge in `main` und Schalter E2)

- [ ] **Schritt 1:** `gh api repos/kjubyy/werwolf-erzaehler/actions/runs?per_page=1` → Lauf `Pages` mit `conclusion: success`.
- [ ] **Schritt 2:** `curl -s -o /dev/null -w '%{http_code}\n' https://kjubyy.github.io/werwolf-erzaehler/docs/plan.md` → `404`; dasselbe für `package.json`, `tests/pwa.test.js`.
- [ ] **Schritt 3:** `node tests/e2e/smoke.cjs https://kjubyy.github.io/werwolf-erzaehler/` → ohne Fehler.

---

## Phase 4: Fehlerbehebung (Spur Logik, plus nötige Stellen in js/app.js)

Diese Phase behebt alle bestätigten Logik- und Zustandsfehler aus LOGIK, REVIEW und PLAYTEST. Sie baut die Browser-Tests so um, dass jeder Fix einen dauerhaften Test bekommt. Alle Tasks wurden vorab in einer Kopie des Repos (Stand 5fc3861) durchgespielt. `npm test` lief mit 214 von 214 grün, alle 13 Journeys, smoke, controls und die 8 neuen E2E-Dateien liefen grün, und jeder neue Test schlug vor seinem Fix fehl. Die erwarteten Ausgaben unten stammen aus diesen Läufen.

> **Für Subagenten:** Pflicht-Skill `superpowers:subagent-driven-development` (oder `superpowers:executing-plans`). Jeder Task steht für sich: Er nennt alle Dateien, Signaturen und den vollständigen Code. Schritte mit `- [ ]` abhaken.

**Ziel:** Die App vergisst keine Rolle und keinen Sonderfall mehr, egal in welcher Reihenfolge der Erzähler tippt. Spielstand, Chronik und Einstellungen überstehen Neuladen, zwei Tabs und beschädigten Speicher.

**Architektur:** Der Kern ist ein neues Feld `deadAt` (Todesrunde je Rolle) in `game.js`. `flow.js` liest es aus und hält damit Fall-Knöpfe am Todestag. Danach folgen kleine, voneinander getrennte Fixes in `players.js`, `storage.js`, `chronicle.js` und `sw.js`. Was bisher nur in `app.js` steckte und sich nicht testen ließ (Chronik-Einträge), wandert als reine Funktion nach `chronicle.js`. Die Browser-Tests bekommen mit `tests/e2e/lib.cjs` gemeinsame Helfer, die alle Kontexte schließen.

**Technik:** Vanilla-JS-ES-Module ohne Build und ohne Abhängigkeiten. Unit-Tests laufen mit `node --test` (node:test, assert/strict), E2E-Tests mit Playwright 1.63 (`tests/e2e/*.cjs`, Basis-URL als argv[2]).

## Globale Vorgaben

- Keine Abhängigkeiten, kein Build. `CACHE` in sw.js **nie** hochzählen (das passiert nur im Release).
- E8: Barrierefreiheit und Offline-/Ladezeit-Optimierung entfallen. Bleiben nur echte Funktionsfehler (Fokus löst die falsche Aktion aus, ein Knopf reagiert nicht, Inhalt ist unerreichbar).
- Deutsche Texte und Kommentare im Stil des Codes. Der Erzähler entscheidet, die App schlägt nur vor (PRODUCT-Prinzip 1).
- E2E lokal: `npm run serve` (Port 8080) in einem zweiten Terminal, dann `node tests/e2e/<datei>.cjs http://localhost:8080/`. Jeder neue Browser-Kontext hat einen leeren Service-Worker-Cache, Änderungen sind also sofort aktiv.
- Commit-Nachrichten enden mit den Attributionszeilen aus der Sitzung (`Co-Authored-By: …`, `Claude-Session: …`). In den Commit-Befehlen unten steht dafür `<Attribution>`.
- Zeilenangaben beziehen sich auf den Stand 5fc3861. Nach früheren Tasks verschieben sie sich, besonders in `js/app.js`. Maßgeblich ist der zitierte Code, nicht die Zeilennummer.
- Dateispuren: Logik = js/game.js flow.js roles.js players.js storage.js chronicle.js living.js · UI = index.html styles.css js/app.js controls.js dashboard.js fx.js … · Audio = js/audio.js sounds/ …. Wo ein Task eine fremde Spur berührt, steht es in **Files** mit Grund.

---

### Tasks im Überblick

| Task | Titel | Behebt | Spur / Dateien | Welle | parallelisierbar mit |
|---|---|---|---|---|---|
| 4.1 | Testinfrastruktur: gemeinsame E2E-Helfer, Kontexte schließen, stabile Journey K, rewind-Test | PLAYTEST-15, Testlücken LOGIK (smoke zählt DOM-Knöpfe, Tautologie journeys:254) | Tests: tests/e2e/lib.cjs (neu), journeys.cjs, smoke.cjs, rewind.cjs (neu) | 1 | 4.2, 4.3, 4.4 |
| 4.2 | Todesrunde merken: Fall-Knöpfe bleiben am Todestag | LOGIK-01, REVIEW-07, PLAYTEST-01, PLAYTEST-02, LOGIK-05, LOGIK-06, REVIEW-05 | Logik: game.js, flow.js, storage.js + Tests | 1 | 4.1, 4.3, 4.4 |
| 4.3 | Spieler: Rollenkorrektur, lange und doppelte Namen, Flötenspieler | LOGIK-04, REVIEW-11, REVIEW-12, LOGIK-10 (Flöte) | Logik: players.js · UI: dashboard.js (2 Stellen) | 1 | 4.1, 4.2, 4.4 |
| 4.4 | Service Worker: waitUntil im Handler anmelden | REVIEW-10 | sw.js, tests/sw.test.js (neu) | 1 | 4.1, 4.2, 4.3 |
| 4.5 | Einstellungen beim Laden: Effekte, body.fx, feste Rollen, Namen, Einrichtungs-Schritt | REVIEW-02, REVIEW-03, LOGIK-13 (Wahl), PLAYTEST-14 (Wahl), PLAYTEST-10, PLAYTEST-11 | UI: app.js · Tests: storage-matrix.cjs, second-game.cjs (neu) | 2 (nach 4.1) | 4.6, 4.7, 4.8 |
| 4.6 | Neues Spiel enthält immer die Werwölfe | LOGIK-13, PLAYTEST-14 | Logik: game.js | 2 (nach 4.2) | 4.5, 4.7, 4.8 |
| 4.7 | Sieger nur passend zu den Rollen | LOGIK-11, PLAYTEST-07 | Logik: flow.js · UI: app.js (1 Zeile) | 2 (nach 4.2) | 4.5, 4.6, 4.8 (app.js-Zeile 788 kollidiert nicht mit 4.5) |
| 4.8 | Speicherstand robust: Teilschäden reparieren, Schritt per ID | LOGIK-08, LOGIK-09 (Reparatur) | Logik: storage.js | 2 (nach 4.2) | 4.5, 4.6, 4.7 |
| 4.9 | Hausregel-Schein und Regelhinweise | LOGIK-12, LOGIK-10 | Logik: flow.js | 3 (nach 4.7) | 4.10 |
| 4.10 | Fall-Knöpfe folgen der Fall-Liste | LOGIK-02, REVIEW-08 (E2E auch für PLAYTEST-01/02) | UI: app.js · Tests: dead-cases.cjs (neu) | 3 (nach 4.2, 4.5) | 4.9 |
| 4.11 | Chronik-Einträge genau: Nacht, ein Eintrag pro Tod, Ereignis ohne Angaben | LOGIK-07 | Logik: chronicle.js · UI: app.js | 4 (nach 4.10) | – |
| 4.12 | Neuladen, zwei Tabs, Hinweis auf verworfenen Spielstand | LOGIK-03, REVIEW-01, REVIEW-09, LOGIK-09 (Hinweis) | UI: app.js · Tests: storage-matrix.cjs | 5 (nach 4.11) | – |
| 4.13 | Bedienung: Schnellstart-Info, Fokus am Spielende, Taste auf summary, gesperrter Weiter-Knopf | PLAYTEST-06, PLAYTEST-04, REVIEW-06, PLAYTEST-05 (Funktion) | UI: app.js, styles.css (2 Selektoren) · Tests: quickstart.cjs, endings.cjs, keys.cjs (neu) | 6 (nach 4.12) | – |
| 4.14 | Testdoku und npm-Skript | Doku-Lücke LOGIK (docs/tests.md nur A–I) | docs/tests.md, package.json | 7 | – |

**Parallelisierung:** Welle 1 hat vier unabhängige Subagenten mit getrennten Dateien. In Welle 2 sind es wieder vier. Die app.js-Tasks 4.5, 4.10, 4.11, 4.12 und 4.13 laufen als Kette nacheinander, weil sie alle in `js/app.js` arbeiten. Ausnahme ist 4.7: Der Task ändert nur eine Zeile in `renderEndDialog` und darf neben 4.5 laufen. Jeder Task ist für sich grün und committbar.

---

### Task 4.1: Testinfrastruktur: gemeinsame E2E-Helfer, Kontexte schließen, stabile Journey K, rewind-Test

**Files:**
- Create: `tests/e2e/lib.cjs`
- Create: `tests/e2e/rewind.cjs`
- Modify: `tests/e2e/journeys.cjs:6-73` (Helfer → lib.cjs), `:233-237` (Journey K), `:254` (Tautologie), `:304-324` (Runner → `run`)
- Modify: `tests/e2e/smoke.cjs:113`, `:120` (nur sichtbare Fall-Knöpfe zählen)

**Interfaces:**
- Consumes: nichts
- Produces: `tests/e2e/lib.cjs` exportiert `{ url, ok, fail, canon, open, label, phase, state, setupState, visibleCases, advance, advanceTo, endWith, playRounds, run }`.
  - `open(browser, { setup = {}, game = null, ctx = {}, block = false }) → { context, page, errors }`: leerer local- und sessionStorage. `setup` wird über `{ volume: 0, fx: 'aus', started: true }` gelegt, `game` (Objekt oder Text) wird als `werwolf-game` gespeichert. Jeder Kontext wird gemerkt und von `run` geschlossen.
  - `visibleCases(page) → string[]`: Texte der **sichtbaren** Fall-Knöpfe (ohne Hinweis, ohne weiche Trennstriche)
  - `advanceTo(page, label, max = 60)`: Weiter bis zum Schritt `label`, sonst Fehler
  - `run(tests)`: führt `{ name: async (browser) => ({ errors, info }) }` aus, schließt nach jedem Test alle Kontexte (auch nach Fehlern), `argv[3]` filtert nach Namensanfang, Exit 1 bei Fehlern

- [ ] **Schritt 1: Gemeinsame Helfer anlegen**

`tests/e2e/lib.cjs`:
```js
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
```

- [ ] **Schritt 2: journeys.cjs auf lib.cjs umstellen**

In `tests/e2e/journeys.cjs` alles von `const { chromium } = require('playwright');` (Zeile 6) bis vor `const journeys = {` (Zeile 74) ersetzen durch:
```js
const { ok, canon, open, label, phase, state, advance, endWith, playRounds, run } = require('./lib.cjs');

```
Den ganzen Runner am Dateiende (`(async () => { const browser = await chromium.launch(…` bis `})();`) ersetzen durch:
```js
run(journeys);
```
Journey K (Zeilen 233–237) ohne Wanduhr. Ersetzen:
```js
    const t1 = Date.now();
    await r.click('#btn-setup');
    await r.waitForSelector('#wizard:not([hidden])');
    const rt = Date.now() - t1; ok(rt < Math.max(1000, push * 0.6), `Bewegung reduzieren: Kamerafahrt nicht übersprungen (${rt} ms)`);
```
durch:
```js
    // Ohne Kamerafahrt erscheint die Einrichtung im selben Durchlauf, ohne auf ein Bild zu warten (keine Wanduhr: stabil unter Last)
    const skipped = await r.evaluate(async () => {
      document.getElementById('btn-setup').click();
      await new Promise((res) => setTimeout(res, 0));
      return !document.getElementById('wizard').hidden;
    });
    ok(skipped, 'Bewegung reduzieren: Kamerafahrt nicht übersprungen');
```
Journey L, Zeile 254 (Tautologie `Object.keys(...).length >= 0`):
```js
    ok(g.chronicle.events.length >= 1, 'Ereigniskarte fehlt in der Chronik');
```
Die vorhandenen `context.close()`-Aufrufe in F, G, K und I bleiben stehen. Ein doppeltes Schließen fängt `closeAll` ab. `setOffline(false)` in H ist nicht mehr nötig, weil der Kontext nach H ohnehin geschlossen wird.

- [ ] **Schritt 3: smoke.cjs zählt nur sichtbare Knöpfe**

`tests/e2e/smoke.cjs:113`: `page.locator('#cases button')` → `page.locator('#cases button:visible')`.
`tests/e2e/smoke.cjs:120`: `page.locator('#cases button:has-text("Jäger schießt")')` → `page.locator('#cases button:visible:has-text("Jäger schießt")')`.

- [ ] **Schritt 4: rewind-Test anlegen**

`tests/e2e/rewind.cjs`:
```js
// Zurück über mehrere Rundengrenzen: von Nacht 3 bis zum ersten Schritt, exakt rückwärts.
// Aufruf: node tests/e2e/rewind.cjs <url>
const { ok, open, label, state, advance, run } = require('./lib.cjs');

const where = async (p) => `${(await state(p)).round}:${await label(p)}`;

run({
  async rewind_neumond(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'neumond' } });
    await p.click('#btn-quick');
    const forward = [];
    while ((await state(p)).round < 3) { forward.push(await where(p)); await advance(p); }
    const back = [];
    const keys = ['click', 'ArrowLeft', 'PageUp'];
    for (let i = 0; !(await p.isDisabled('#btn-prev')) && i < 200; i++) {
      const k = keys[i % keys.length];
      if (k === 'click') await p.click('#btn-prev'); else await p.keyboard.press(k);
      back.push(await where(p));
    }
    const expected = [...forward].reverse();
    ok(back.join(' | ') === expected.join(' | '), `rückwärts: ${back.slice(0, 6).join(', ')} … statt ${expected.slice(0, 6).join(', ')} …`);
    ok((await state(p)).index === 0 && (await state(p)).round === 1, 'nicht am ersten Schritt angekommen');
    return { errors, info: `${back.length} Schritte zurück über 2 Rundengrenzen` };
  },
});
```

- [ ] **Schritt 5: Läufe prüfen**

Run: `npm run serve` (zweites Terminal), dann `node tests/e2e/rewind.cjs http://localhost:8080/ && node tests/e2e/smoke.cjs http://localhost:8080/ && node tests/e2e/journeys.cjs http://localhost:8080/`
Expected: `ok   rewind_neumond: 27 Schritte zurück über 2 Rundengrenzen`, `werwolf smoke ok`, 13 Zeilen `ok   A_standard …` bis `ok   I_perf …`, Exit 0. rewind ist ein Rückfall-Schutz und läuft schon vor allen Fixes grün. Der Gesamtlauf darf auch unter Last nicht mehr mit `Timeout 30000ms` ab H kippen.

- [ ] **Schritt 6: Commit**

```bash
git add tests/e2e/lib.cjs tests/e2e/rewind.cjs tests/e2e/journeys.cjs tests/e2e/smoke.cjs
git commit -m "Tests: gemeinsame E2E-Helfer, Kontexte schließen, Journey K ohne Wanduhr, rewind-Test

<Attribution>"
```

**Behebt:** PLAYTEST-15, LOGIK-Testlücken (smoke.cjs:113/120 zählt DOM-Knöpfe, journeys.cjs:254 Tautologie)

---

### Task 4.2: Todesrunde merken: Fall-Knöpfe bleiben am Todestag

**Files:**
- Modify: `js/game.js:7-9` (createGame), `:55-58` (setDead)
- Modify: `js/flow.js:37` (Opfer-Fälle), `:57` (Sonderfall-Schritt), `:120-129` (context), `:143-145` (pick, Fall-Filter)
- Modify: `js/storage.js:72-80` (parseGame übernimmt `deadAt`)
- Test: `tests/game.test.js:4-8` (Helfer), `:74-79` (Test, der den Fehler festschreibt, wird ersetzt), `tests/flow.test.js:127` (aufgeteilt), `tests/storage.test.js`

**Interfaces:**
- Consumes: nichts
- Produces:
  - Spielstand-Feld `deadAt: { [roleId: string]: number }`: Runde, in der die Rolle als tot markiert wurde. `0` steht für „früher/unbekannt“ (alte Spielstände).
  - `setDead(g, roleId, isDead)`: setzt `deadAt[roleId] ??= g.round` bzw. löscht den Eintrag
  - `flow.js` context: `diedIn(id) → number | null` (null = lebt), `needsCase(id) → boolean` (lebt oder ist in dieser oder einer späteren Runde gestorben). Spätere Tasks (4.9) nutzen `c.diedIn`.
  - `buildRound(cfg)` liest `cfg.deadAt` (Standard `{}`)

- [ ] **Schritt 1: Fehlschlagende Tests schreiben**

`tests/game.test.js`, Zeilen 4–8 ersetzen (Import um nichts erweitert, aber `NEU` und ein `goTo` mit Abbruch: sonst läuft die Schleife ewig, wenn ein Schritt fehlt):
```js
import { createGame, currentStep, peekNext, next, prev, setDead, setCallDead, endGame } from '../js/game.js';

const STD = ['werwolf', 'seherin', 'hexe', 'jaeger', 'amor', 'dieb', 'maedchen', 'hauptmann'];
const NEU = rolesForMode('neumond').map((r) => r.id);
const times = (g, n, fn) => { for (let i = 0; i < n; i++) g = fn(g); return g; };
const goTo = (g, id) => {
  for (let i = 0; i < 60 && currentStep(g).id !== id; i++) g = next(g);
  assert.equal(currentStep(g).id, id, `Schritt ${id} nicht erreicht`);
  return g;
};
```
Den Test `setDead des letzten Tagesschritts springt in die nächste Runde statt zurück` (Zeilen 74–79) löschen, weil er genau den Fehler aus LOGIK-01/PLAYTEST-02 festschreibt. An seiner Stelle einfügen:
```js
test('Haken beim Jäger auf „Was ist heute passiert?“ bleibt im Schritt (T2)', () => {
  let g = goTo(createGame('standard', STD), 'sonderfaelle');
  g = setDead(g, 'jaeger', true);
  assert.equal(g.round, 1);
  assert.equal(currentStep(g).id, 'sonderfaelle');
  assert.deepEqual(currentStep(g).cases.map((c) => c.id), ['jaeger']);
  assert.deepEqual(g.deadAt, { jaeger: 1 });
});

test('Jäger, der heute stirbt, behält seinen Fall-Knopf beim Opfer (T1)', () => {
  let g = goTo(createGame('standard', STD), 'opfer');
  g = setDead(g, 'jaeger', true);
  assert.equal(currentStep(g).id, 'opfer');
  assert.deepEqual(currentStep(g).cases.map((c) => c.id), ['jaeger']);
  g = setDead(g, 'jaeger', false);
  assert.deepEqual(g.deadAt, {}, 'Wiederbeleben löscht die Todesrunde');
});

test('Vom Dorf getöteter Alter erscheint im Sonderfall-Schritt (T3)', () => {
  let g = goTo(createGame('neumond', NEU), 'abstimmung');
  g = next(setDead(g, 'alter', true));
  assert.equal(currentStep(g).id, 'sonderfaelle');
  assert.ok(currentStep(g).cases.some((c) => c.id === 'alter'));
});

test('Jäger aus einer Vorrunde schießt in der nächsten Runde nicht mehr', () => {
  let g = setDead(goTo(createGame('standard', STD), 'opfer'), 'jaeger', true);
  g = goTo(next(goTo(g, 'sonderfaelle')), 'opfer');
  assert.equal(g.round, 2);
  assert.deepEqual(currentStep(g).cases, []);
});

test('Zurück nach dem Rundenwechsel erreicht den Sonderfall-Schritt der Vorrunde (T5)', () => {
  let g = setDead(goTo(createGame('standard', STD), 'sonderfaelle'), 'jaeger', true);
  g = next(g);
  assert.deepEqual([g.round, currentStep(g).id], [2, 'nacht']);
  g = prev(g);
  assert.deepEqual([g.round, currentStep(g).id], [1, 'sonderfaelle']);
});

test('Ein zweiter Haken behält die erste Todesrunde', () => {
  let g = setDead(goTo(createGame('standard', STD), 'opfer'), 'hexe', true);
  g = goTo(next(goTo(g, 'sonderfaelle')), 'opfer');
  assert.deepEqual(setDead(g, 'hexe', true).deadAt, { hexe: 1 });
});

test('Tod nach Spielende verschiebt das beendete Spiel nicht (T8)', () => {
  const g = endGame(goTo(createGame('standard', STD), 'sonderfaelle'), 'dorf');
  const d = setDead(g, 'jaeger', true);
  assert.deepEqual([d.round, d.index, d.ended], [1, g.index, 'dorf']);
  assert.deepEqual(d.dead, ['jaeger']);
});
```
`tests/flow.test.js:127`: Die Zeile `assert.deepEqual(get(r('standard', all('standard'), ['jaeger']), 'opfer').cases, [], 'toter Jäger schießt nicht');` löschen (die schließende `});` des Tests bleibt). Direkt nach diesem Test einfügen:
```js
// Fall-Knöpfe hängen an der Todesrunde: früher gestorben → weg, heute gestorben → bleibt (LOGIK-01)
test('Jäger: früher gestorben kein Knopf, heute gestorben Knopf bleibt (T4)', () => {
  const opfer = (deadAt, round = 2) => buildRound({ mode: 'standard', roles: all('standard'), round, dead: ['jaeger'], deadAt }).find((s) => s.id === 'opfer');
  assert.deepEqual(opfer({ jaeger: 1 }).cases, [], 'Jäger aus Runde 1 schießt in Runde 2 nicht');
  assert.deepEqual(opfer({}).cases, [], 'ohne Todesrunde (alter Spielstand) gilt der Tod als früher');
  assert.deepEqual(opfer({ jaeger: 2 }).cases.map((c) => c.id), ['jaeger'], 'heute gestorben: Knopf bleibt');
  const day = buildRound({ mode: 'standard', roles: all('standard'), round: 2, dead: ['jaeger'], deadAt: { jaeger: 1 } }).map((s) => s.id);
  assert.ok(!day.includes('sonderfaelle'), 'kein Sonderfall-Schritt ohne lebende oder heute gestorbene Fall-Rolle');
});

test('Neumond: Der Alte als Fall beim Opfer-Schritt (T9)', () => {
  const opfer = (dead, deadAt) => buildRound({ mode: 'neumond', roles: all('neumond'), round: 2, dead, deadAt }).find((s) => s.id === 'opfer');
  assert.deepEqual(opfer([], {}).cases.map((c) => c.id), ['jaeger', 'alter']);
  assert.match(opfer([], {}).cases[1].hint, /Hexe oder Jäger/);
  assert.deepEqual(opfer(['alter'], { alter: 2 }).cases.map((c) => c.id), ['jaeger', 'alter']);
  assert.deepEqual(opfer(['alter'], { alter: 1 }).cases.map((c) => c.id), ['jaeger']);
});
```
`tests/storage.test.js`: Den Import `import { createGame } from '../js/game.js';` ändern in `import { createGame, setDead } from '../js/game.js';` und am Ende anfügen:
```js
test('Todesrunde übersteht Speichern und Laden, alte Spielstände bekommen 0', () => {
  const g = setDead(base(), 'seherin', true);
  assert.deepEqual(parseGame(serializeGame(g)).deadAt, { seherin: 1 });
  const old = { mode: 'standard', roles: ['werwolf', 'seherin'], dead: ['seherin'], round: 3, index: 0, ended: null };
  assert.deepEqual(parseGame(JSON.stringify(old)).deadAt, { seherin: 0 });
  assert.deepEqual(parseGame(JSON.stringify({ ...old, deadAt: { seherin: 'x', hexe: 2 } })).deadAt, { seherin: 0 });
});
```

- [ ] **Schritt 2: Tests laufen lassen, sie müssen fehlschlagen**

Run: `node --test tests/game.test.js tests/flow.test.js tests/storage.test.js`
Expected: `# fail 10`: `not ok … (T2)`, `… (T1)`, `… (T3)`, `… Jäger aus einer Vorrunde …`, `… (T5)`, `… Ein zweiter Haken …`, `… (T8)`, `… (T4)`, `… (T9)`, `… Todesrunde übersteht Speichern und Laden …`.

- [ ] **Schritt 3: game.js: Todesrunde setzen**

`js/game.js:8`:
```js
  return { mode, roles: [...roles], dead: [], deadAt: {}, round: 1, index: 0, ended: null, eventEvery, callDead, events: {} };
```
`js/game.js:55-58` ersetzen:
```js
// deadAt: in welcher Runde eine Rolle starb. Fall-Knöpfe (Jäger, Alter, Sündenbock, Dorfdepp) bleiben
// bis zum Ende dieser Runde, auch wenn der Tod schon markiert ist.
export function setDead(g, roleId, isDead) {
  const dead = isDead ? [...new Set([...g.dead, roleId])] : g.dead.filter((id) => id !== roleId);
  const deadAt = { ...(g.deadAt ?? {}) };
  if (isDead) deadAt[roleId] ??= g.round;
  else delete deadAt[roleId];
  return keepStep(g, { ...g, dead, deadAt });
}
```

- [ ] **Schritt 4: flow.js: Fälle nach Todesrunde, Alter beim Opfer**

`js/flow.js:37` ersetzen:
```js
    // Neumond S. 25: Tötet der Gifttrank oder der Jäger-Schuss den Alten, verlieren alle ihre Fähigkeiten.
    cases: [
      { id: 'jaeger', hint: 'falls der Jäger ein Opfer ist. Er schießt sofort' },
      { id: 'alter', hint: 'falls Hexe oder Jäger ihn getötet haben. Alle verlieren ihre Fähigkeiten' },
    ],
```
`js/flow.js:57`:
```js
    when: (c) => CASES.some((x) => c.needsCase(x.id)),
```
`js/flow.js:122-129` (Funktion `context`) ersetzen:
```js
// diedIn: Runde des Todes (0 = früher, unbekannt); needsCase: Fall-Knopf zeigen, solange die Rolle lebt
// oder in dieser Runde gestorben ist (beim Zurückblättern auch, wenn sie erst später starb).
function context({ mode, roles = [], round = 1, dead = [], deadAt = {}, eventEvery = 1, callDead = false }) {
  const allowed = new Set(rolesForMode(mode).map((r) => r.id));
  const has = (id) => allowed.has(id) && roles.includes(id);
  const isDead = (id) => dead.includes(id);
  const diedIn = (id) => (isDead(id) ? (Number.isInteger(deadAt?.[id]) ? deadAt[id] : 0) : null);
  const living = (id) => has(id) && !isDead(id);
  return { neumond: mode === 'neumond', round, eventEvery, has, isDead, diedIn, living,
    alive: (id) => has(id) && (callDead || !isDead(id)),
    needsCase: (id) => living(id) || (has(id) && isDead(id) && diedIn(id) >= round) };
}
```
`js/flow.js:144-145` (in `pick`): beide `c.living(x.id)` durch `c.needsCase(x.id)` ersetzen:
```js
        ? CASES.filter((x) => c.needsCase(x.id)).map((x) => caseItem(x))
        : (cases ?? []).filter((x) => c.needsCase(x.id)).map((x) => caseItem(CASES.find((k) => k.id === x.id), x.hint)),
```

- [ ] **Schritt 5: storage.js: deadAt laden**

`js/storage.js:72` (im Objekt `out`), nach `dead: strings(g.dead).filter((id) => roles.includes(id)),` einfügen:
```js
    deadAt: {},
```
Vor `const roleIds = new Set(assignableRoles(out).map((r) => r.id));` (Zeile 80) einfügen:
```js
  // Todesrunde je toter Rolle; fehlt sie (ältere Spielstände), gilt der Tod als früher (0)
  for (const id of out.dead) {
    const r = isObj(g.deadAt) ? g.deadAt[id] : undefined;
    out.deadAt[id] = Number.isInteger(r) && r >= 0 ? r : 0;
  }
```

- [ ] **Schritt 6: Tests grün**

Run: `npm test`
Expected: `# fail 0` (auf 5fc3861 sind es 195 Tests). `players.js` (syncRoles, undo) läuft über `setDead` und bekommt die Todesrunde automatisch.

- [ ] **Schritt 7: Commit**

```bash
git add js/game.js js/flow.js js/storage.js tests/game.test.js tests/flow.test.js tests/storage.test.js
git commit -m "Todesrunde merken: Jäger-, Alter- und Sündenbock-Knopf bleiben am Todestag, kein Sprung in die Nacht

<Attribution>"
```

**Behebt:** LOGIK-01, REVIEW-07, PLAYTEST-01, PLAYTEST-02, LOGIK-05, LOGIK-06, REVIEW-05 (T8: Der Rundensprung im beendeten Spiel kam nur vom wegfallenden Sonderfall-Schritt, mit der Todesrunde fällt er nicht mehr weg. Der E2E-Nachweis steht in 4.13 endings C.)

---

### Task 4.3: Spieler: Rollenkorrektur, lange und doppelte Namen, Flötenspieler

**Files:**
- Modify: `js/players.js:27` (cleanName, neu uniqueNames), `:67-78` (syncRoles), `:81-85` (setPlayers), `:95-101` (setRole-Text), `:145-152` (toggleCharmed)
- Modify (fremde Spur UI, nötig für REVIEW-11 und die Flöten-Regel): `js/dashboard.js:3-6` (Import), `:38-41` (Namenszähler), `:114-117` (Verzaubert-Chips)
- Test: `tests/players.test.js`

**Interfaces:**
- Consumes: `setDead` aus game.js (unverändert nutzbar, mit oder ohne 4.2)
- Produces:
  - `cleanName(s) → string`: Leerraum zusammengefasst, nach **Zeichen** auf 24 gekürzt, danach erneut getrimmt
  - `uniqueNames(names: string[]) → string[]`: leere und doppelte Eingaben fallen weg (ohne Groß-/Kleinschreibung). Kollidieren erst gekürzte Namen, bekommt der zweite ` 2`, ` 3` … Höchstens 40 Einträge. `setPlayers` und `dashboard.namesForNewGame()` nutzen beide diese Funktion.
  - `toggleCharmed(g, id)` lehnt Spieler mit der Rolle `floetenspieler` und tote Spieler ab (Entzaubern bleibt möglich)

- [ ] **Schritt 1: Fehlschlagende Tests schreiben**

`tests/players.test.js`, Import (Zeilen 4–7) ergänzen:
```js
import {
  setPlayers, addPlayer, setRole, setPlayerDead, usePotion, protect, lastProtected, setMayor,
  toggleLover, toggleCharmed, grievingLover, mayorDead, undo, history, assignableRoles, withPlayerFields,
  cleanName, uniqueNames,
} from '../js/players.js';
```
Am Ende anfügen:
```js
test('Rolle eines toten Spielers korrigieren belebt die alte Rolle (T7)', () => {
  const dead = setPlayerDead(setRole(base(), 'p3', 'seherin'), 'p3', true);
  assert.deepEqual(dead.dead, ['seherin']);
  const fixed = setRole(dead, 'p3', 'hexe');
  assert.deepEqual(fixed.dead, ['hexe']);
  assert.deepEqual(undo(fixed).dead, ['seherin'], 'Rückgängig stellt den alten Stand her');
  assert.deepEqual(setRole(dead, 'p3', null).dead, [], 'Rolle entfernt: alte Rolle lebt wieder');
});

test('Rolle korrigieren lässt einen von Hand gesetzten Tod stehen', () => {
  const g = setRole(setDead(setRole(base(), 'p3', 'seherin'), 'hexe', true), 'p3', 'heiler');
  assert.deepEqual(g.dead, ['hexe']);
});

test('setRole(null) und setMayor(null): Verlauf und Rückgängig (T20)', () => {
  const g = setRole(base(), 'p1', 'seherin');
  const none = setRole(g, 'p1', null);
  assert.equal(none.log.at(-1).text, 'Anna hat keine Rolle');
  assert.equal(undo(none).players[0].role, 'seherin');
  const m = setMayor(g, 'p2');
  const off = setMayor(m, null);
  assert.equal(off.log.at(-1).text, 'Kein Bürgermeister');
  assert.equal(undo(off).track.mayor, 'p2');
});

test('Flötenspieler kann sich nicht selbst verzaubern, Tote werden nicht verzaubert (T17)', () => {
  let g = setPlayers(createGame('neumond', ['werwolf', 'floetenspieler']), ['Anna', 'Ben', 'Cem']);
  g = setRole(g, 'p1', 'floetenspieler');
  assert.equal(toggleCharmed(g, 'p1'), g);
  const dead = setPlayerDead(g, 'p3', true);
  assert.equal(toggleCharmed(dead, 'p3'), dead);
  assert.deepEqual(toggleCharmed(g, 'p2').track.charmed, ['p2']);
});

test('Lange Namen: nach dem Kürzen ohne Leerzeichen am Ende, Kollisionen nummeriert', () => {
  assert.equal(cleanName('abcdefghijklmnopqrstuvw xyz'), 'abcdefghijklmnopqrstuvw');
  assert.equal(cleanName(`${'a'.repeat(23)}😀😀`), `${'a'.repeat(23)}😀`, 'Emoji wird nicht zerteilt');
  assert.deepEqual(uniqueNames(['Maximilian Mustermann-Schulze', 'Maximilian Mustermann-Schmidt', 'Anna', ' anna ', '']),
    ['Maximilian Mustermann-Sc', 'Maximilian Mustermann- 2', 'Anna']);
  const g = setPlayers(createGame('standard', ['werwolf']), ['Maximilian Mustermann-Schulze', 'Maximilian Mustermann-Schmidt']);
  assert.equal(g.players.length, 2, 'kein Spieler fällt still weg');
});
```

- [ ] **Schritt 2: Tests laufen lassen, sie müssen fehlschlagen**

Run: `node --test tests/players.test.js`
Expected: `not ok 1 - tests/players.test.js` mit `SyntaxError: The requested module '../js/players.js' does not provide an export named 'uniqueNames'`.

- [ ] **Schritt 3: players.js umsetzen**

`js/players.js:27` ersetzen:
```js
const squash = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
// nach Zeichen kürzen (nicht nach UTF-16-Einheiten, sonst zerfallen Emoji), danach erneut trimmen
const cut = (s, n) => [...s].slice(0, n).join('').trim();
export const cleanName = (s) => cut(squash(s), MAX_NAME);

// Namensliste bereinigen: leere und doppelte Eingaben (ohne Rücksicht auf Groß- und Kleinschreibung) fallen weg.
// Werden zwei verschiedene lange Namen durch das Kürzen gleich, bekommt der zweite eine Nummer („… 2“).
export function uniqueNames(names) {
  const typed = new Set();
  const taken = new Set();
  const out = [];
  for (const raw of names) {
    const full = squash(raw);
    if (!full || typed.has(full.toLowerCase())) continue;
    typed.add(full.toLowerCase());
    let name = cut(full, MAX_NAME);
    for (let k = 2; taken.has(name.toLowerCase()); k++) name = `${cut(full, MAX_NAME - String(k).length - 1)} ${k}`;
    taken.add(name.toLowerCase());
    out.push(name);
    if (out.length === MAX_PLAYERS) break;
  }
  return out;
}
```
`js/players.js:67-73` (Anfang von `syncRoles` bis `if (!holders.length) continue;`) ersetzen:
```js
function syncRoles(g, changedId, oldRole) {
  let out = g;
  const changed = g.players.find((p) => p.id === changedId);
  const affected = new Set([oldRole, changed?.role]);
  for (const id of g.roles) {
    if (!affected.has(id)) continue;
    const holders = g.players.filter((p) => p.role === id);
    if (!holders.length) {
      // Rolle eines toten Spielers korrigiert: Der Tod der alten Rolle kam nur von ihm, also zurücknehmen
      if (id === oldRole && changed?.dead && out.dead.includes(id)) out = setDead(out, id, false);
      continue;
    }
```
(Die Zeilen 74–78 `const allDead = …` bis `return out; }` bleiben.)
`js/players.js:81-84` (`setPlayers`) ersetzen:
```js
export function setPlayers(g, names) {
  const list = uniqueNames(names);
  return { ...withPlayerFields(g), players: list.map((name, i) => ({ id: `p${i + 1}`, name, role: null, dead: false })) };
}
```
`js/players.js:99-100` (in `setRole`) ersetzen:
```js
  const text = role ? `${p.name} ist ${assignableRoles(g).find((r) => r.id === role).name}` : `${p.name} hat keine Rolle`;
  return act(g, text, (x) => syncRoles({ ...x, players: x.players.map((q) => (q.id === id ? { ...q, role } : q)) }, id, p.role));
```
`js/players.js:149` (in `toggleCharmed`), nach `const on = charmed.includes(id);` einfügen:
```js
  // Neumond S. 28: Der Flötenspieler verzaubert sich nicht selbst; Tote werden nicht mehr verzaubert
  if (!on && (p.dead || p.role === 'floetenspieler')) return g;
```

- [ ] **Schritt 4: dashboard.js an dieselbe Regel hängen**

`js/dashboard.js:5`: im Import `cleanName,` durch `uniqueNames,` ersetzen (`cleanName` wird in dashboard.js sonst nicht benutzt).
`js/dashboard.js:38-40` ersetzen:
```js
  // dieselbe Regel wie setPlayers: Zähler, Schnellstart-Info und neues Spiel nennen dieselbe Zahl
  const names = () => uniqueNames($('player-names').value.split('\n'));
  const countText = () => {
    const n = names().length;
```
`js/dashboard.js:115-116` (Verzaubert-Chips) ersetzen:
```js
        parts.push(el('p', { class: 'track-q' }, 'Verzaubert'), chips(alive, {
          pressed: (p) => t.charmed.includes(p.id),
          disabled: (p) => p.role === 'floetenspieler' && !t.charmed.includes(p.id), // verzaubert sich nicht selbst
          note: (p) => (p.role === 'floetenspieler' ? 'Flötenspieler' : null),
```

- [ ] **Schritt 5: Tests grün**

Run: `npm test`
Expected: `# fail 0` (5 neue Tests). Der Browser-Nachweis für die doppelten Namen folgt in 4.13 (quickstart B).

- [ ] **Schritt 6: Commit**

```bash
git add js/players.js js/dashboard.js tests/players.test.js
git commit -m "Spieler: korrigierte Rolle belebt die alte, Namen sauber gekürzt und eindeutig, Flötenspieler verzaubert sich nicht

<Attribution>"
```

**Behebt:** LOGIK-04, REVIEW-11, REVIEW-12, LOGIK-10 (Flötenspieler verzaubert sich selbst)

---

### Task 4.4: Service Worker: waitUntil im Handler anmelden

**Files:**
- Modify: `sw.js:132-150` (fetch-Handler). `CACHE` bleibt unverändert.
- Create: `tests/sw.test.js`

**Interfaces:**
- Consumes: nichts
- Produces: Der fetch-Handler ruft `e.respondWith(answer)` und `e.waitUntil(…)` synchron im Handler auf. Das Verhalten bleibt gleich: Shell stale-while-revalidate, Sounds/Schrift/vendor nur aus dem Cache, Seiten mit `?…` werden nicht doppelt gecacht.

- [ ] **Schritt 1: Fehlschlagenden Test schreiben**

`tests/sw.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const ORIGIN = 'https://werwolf.test';
const later = (value, ms = 5) => new Promise((res) => setTimeout(() => res(value), ms));

// sw.js in einer Sandbox laden: Cache und Netz sind Attrappen, die Handler landen in `handlers`
function loadWorker({ cached = null } = {}) {
  const handlers = {};
  const puts = [];
  const cache = {
    match: async (req) => (cached && (typeof req === 'string' ? req : req.url) === cached.url ? cached.res : undefined),
    put: (req, res) => later(null).then(() => { puts.push(req.url); }),
    addAll: async () => {}, add: async () => {},
  };
  const net = { ok: true, status: 200, clone() { return this; } };
  vm.runInNewContext(code, {
    self: { addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: async () => cache, keys: async () => [], delete: async () => true },
    fetch: () => later(net),
    location: { origin: ORIGIN },
    URL, Request: class { constructor(u) { this.url = u; } }, Response: { error: () => ({ error: true }) },
  });
  return { handlers, puts, net };
}

// Nachbau der Browser-Regel: waitUntil nach dem Handler nur, solange respondWith oder ein waitUntil offen ist
function fetchEvent(url) {
  let open = 0;
  let finished = false;
  const errors = [];
  const promises = [];
  const track = (p) => { open++; const t = Promise.resolve(p).finally(() => { open--; if (open === 0) finished = true; }); promises.push(t); return t; };
  const ev = {
    request: { url, method: 'GET', mode: 'cors' },
    respondWith(p) { ev.response = track(p); },
    waitUntil(p) {
      if (finished) { errors.push('InvalidStateError'); throw new Error('InvalidStateError'); }
      track(p);
    },
  };
  return { ev, errors, settle: async () => { for (let i = 0; i < 5; i++) await Promise.allSettled(promises); await later(null, 30); } };
}

test('Service Worker: Aktualisierung im Hintergrund ist mit waitUntil abgesichert (aus dem Cache)', async () => {
  const url = `${ORIGIN}/js/app.js`;
  const old = { tag: 'alt' };
  const { handlers, puts } = loadWorker({ cached: { url, res: old } });
  const { ev, errors, settle } = fetchEvent(url);
  handlers.fetch(ev);
  assert.ok(ev.response, 'respondWith muss sofort im Handler laufen');
  assert.equal(await ev.response, old, 'Antwort kommt aus dem Cache');
  await settle();
  assert.deepEqual(errors, [], 'waitUntil nach dem Ende des Handlers');
  assert.deepEqual(puts, [url], 'Cache wurde nicht aktualisiert');
});

test('Service Worker: ohne Cache kommt die Antwort aus dem Netz und wird gespeichert', async () => {
  const url = `${ORIGIN}/styles.css`;
  const { handlers, puts, net } = loadWorker();
  const { ev, errors, settle } = fetchEvent(url);
  handlers.fetch(ev);
  assert.equal(await ev.response, net);
  await settle();
  assert.deepEqual(errors, []);
  assert.deepEqual(puts, [url]);
});
```

- [ ] **Schritt 2: Test laufen lassen, er muss fehlschlagen**

Run: `node --test tests/sw.test.js`
Expected: `not ok 1 - Service Worker: Aktualisierung im Hintergrund ist mit waitUntil abgesichert (aus dem Cache)` mit `+ 'InvalidStateError'`, `# pass 1`, `# fail 1`.

- [ ] **Schritt 3: fetch-Handler umbauen**

`sw.js:132` bis Dateiende (`self.addEventListener('fetch', …` bis `});`) ersetzen:
```js
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  let update = Promise.resolve(); // Hintergrund-Aktualisierung des Caches (stale-while-revalidate)
  const answer = caches.open(CACHE).then(async (cache) => {
    const nav = e.request.mode === 'navigate';
    const cached = (await cache.match(e.request, { ignoreSearch: nav })) || (nav ? await cache.match('./index.html') : undefined);
    const immutable = url.pathname.includes('/sounds/') || url.pathname.includes('/fonts/') || url.pathname.includes('/vendor/');
    if (cached && immutable) return cached;
    const fresh = fetch(e.request);
    // Seiten mit ?… nicht doppelt cachen
    update = fresh.then((res) => (res.ok && !(nav && url.search) ? cache.put(e.request, res.clone()) : undefined)).catch(() => {});
    return cached || fresh.catch(() => cached || Response.error());
  });
  e.respondWith(answer);
  // Noch im Handler anmelden: Ein späteres waitUntil (nach der Antwort aus dem Cache) wirft InvalidStateError
  e.waitUntil(answer.then(() => update, () => {}));
});
```
(`res.clone()` läuft im ersten `.then` auf `fresh`, also bevor der Browser den Body der Antwort liest.)

- [ ] **Schritt 4: Tests grün**

Run: `node --test tests/sw.test.js tests/pwa.test.js && npm test`
Expected: `# pass 5`, `# fail 0`, danach `npm test` mit `# fail 0`. Optional: `node tests/e2e/journeys.cjs http://localhost:8080/ H` → `ok   H_offline: …`.

- [ ] **Schritt 5: Commit**

```bash
git add sw.js tests/sw.test.js
git commit -m "Service Worker: Cache-Aktualisierung mit waitUntil im Handler absichern

<Attribution>"
```

**Behebt:** REVIEW-10

---

### Task 4.5: Einstellungen beim Laden: Effekte, body.fx, feste Rollen, Namen, Einrichtungs-Schritt

**Files:**
- Modify (UI-Spur, Kern dieses Tasks): `js/app.js:57-60` (loadSetup), `:371` (goStart), `:979-994` (Init)
- Create: `tests/e2e/storage-matrix.cjs` (Szenarien A–E. 4.12 ergänzt F–H)
- Create: `tests/e2e/second-game.cjs`

**Interfaces:**
- Consumes: `tests/e2e/lib.cjs` aus 4.1 (`open`, `setupState`, `state`, `run`, `ok`)
- Produces: `fx.quality` steht vor dem ersten `saveSetup()` fest. `chosenByMode[m]` enthält immer die festen Rollen. `body.fx` überlebt `goStart()`.

- [ ] **Schritt 1: Fehlschlagende E2E-Tests schreiben**

`tests/e2e/storage-matrix.cjs`:
```js
// Einstellungen und Spielstände beim Laden: was gespeichert ist, bleibt; Beschädigtes wird repariert oder mit Hinweis verworfen.
// Aufruf: node tests/e2e/storage-matrix.cjs <url>
const { ok, open, label, state, setupState, advance, run } = require('./lib.cjs');

const reloadTwice = async (p) => { await p.reload(); await p.reload(); };

run({
  async A_effekte_bleiben(browser) {
    const { page: p, errors } = await open(browser, { setup: { fx: 'sparsam' } });
    await reloadTwice(p);
    ok((await setupState(p)).fx === 'sparsam', `gespeichert: ${(await setupState(p)).fx}`);
    ok((await p.getAttribute('button[data-fx="sparsam"]', 'aria-pressed')) === 'true', 'Anzeige stimmt nicht');
    return { errors, info: '„sparsam“ übersteht zwei Neuladen' };
  },

  async B_bewegung_reduzieren(browser) {
    const { page: p, errors } = await open(browser, { setup: { fx: undefined }, ctx: { reducedMotion: 'reduce' } });
    await reloadTwice(p);
    ok((await setupState(p)).fx === 'sparsam', `gespeichert: ${(await setupState(p)).fx}`);
    return { errors, info: 'ohne Wahl bei reduzierter Bewegung: sparsam, auch beim 2. Besuch' };
  },

  async C_namen_sofort_gespeichert(browser) {
    const { page: p, errors } = await open(browser, { setup: { dashboard: true, started: false } });
    await p.click('#btn-setup');
    await p.click('.wiz-dots button[data-goto="3"]');
    await p.type('#player-names', 'Anna\nBen\nCem');
    await p.waitForTimeout(500); // entprellt speichern, ohne das Feld zu verlassen
    await p.reload();
    ok((await setupState(p)).names.join() === 'Anna,Ben,Cem', `Namen nach Neuladen: ${(await setupState(p)).names}`);
    ok((await p.inputValue('#player-names')) === 'Anna\nBen\nCem', 'Feld nach Neuladen leer');
    return { errors, info: 'Namen ohne Verlassen des Felds gespeichert' };
  },

  async D_werwoelfe_immer_dabei(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: [] } } });
    await p.click('#btn-setup');
    await p.click('.wiz-dots button[data-goto="2"]');
    ok((await p.textContent('#role-count')).trim() === '1 Rolle gewählt', `Rollenzahl: ${await p.textContent('#role-count')}`);
    await p.click('.wiz-dots button[data-goto="4"]');
    await p.click('#btn-start');
    ok((await state(p)).roles.includes('werwolf'), `Rollen: ${(await state(p)).roles}`);
    return { errors, info: 'leere Rollenwahl: Werwölfe trotzdem im Spiel' };
  },

  async E_einrichtungsschritt_kaputt(browser) {
    const { page: p, errors } = await open(browser);
    await p.evaluate(() => sessionStorage.setItem('werwolf-wizard', '2.5'));
    await p.reload();
    ok(await p.isVisible('#title'), 'Titelbild fehlt bei Schritt „2.5“');
    return { errors, info: '„2.5“ führt zum Titelbild' };
  },
});
```
`tests/e2e/second-game.cjs`:
```js
// Zweites Spiel in derselben Sitzung: Effekt-Ebene bleibt allein, kein SVG-Dorf darüber (doppelter Mond).
// Aufruf: node tests/e2e/second-game.cjs <url>
const { ok, open, run } = require('./lib.cjs');

const look = (p) => p.evaluate(() => ({
  canvas: !!document.getElementById('fx'),
  bodyFx: document.body.classList.contains('fx'),
  horizon: getComputedStyle(document.getElementById('horizon')).display,
}));

run({
  async zweites_spiel_effekte(browser) {
    const { page: p, errors } = await open(browser, { setup: { fx: 'voll', mode: 'standard' } });
    await p.click('#btn-quick');
    await p.waitForFunction(() => document.body.classList.contains('fx'), null, { timeout: 8000 });
    const first = await look(p);
    await p.click('#btn-menu');
    await p.click('#btn-end-open');
    await p.click('#btn-new'); // „Ohne Sieger abbrechen und neu beginnen“
    await p.click('#confirm-yes');
    await p.click('.wiz-dots button[data-goto="4"]');
    await p.click('#btn-start');
    await p.waitForTimeout(300);
    const second = await look(p);
    ok(first.bodyFx && first.horizon === 'none', `Spiel 1: ${JSON.stringify(first)}`);
    ok(second.canvas && second.bodyFx && second.horizon === 'none', `Spiel 2: ${JSON.stringify(second)}`);
    return { errors, info: 'Spiel 2 ohne doppeltes Dorf' };
  },
});
```

- [ ] **Schritt 2: Tests laufen lassen, sie müssen fehlschlagen**

Run: `node tests/e2e/storage-matrix.cjs http://localhost:8080/; node tests/e2e/second-game.cjs http://localhost:8080/`
Expected:
```
FAIL A_effekte_bleiben: gespeichert: voll
FAIL B_bewegung_reduzieren: gespeichert: voll
FAIL C_namen_sofort_gespeichert: Namen nach Neuladen: 
FAIL D_werwoelfe_immer_dabei: Rollenzahl: 0 Rollen gewählt
FAIL E_einrichtungsschritt_kaputt: Titelbild fehlt bei Schritt „2.5“
FAIL zweites_spiel_effekte: Spiel 2: {"canvas":true,"bodyFx":false,"horizon":"block"}
```

- [ ] **Schritt 3: loadSetup ergänzt feste Rollen**

`js/app.js:57-60` ersetzen:
```js
    const valid = (m) => new Set(rolesForMode(m).map((r) => r.id));
    // feste Rollen (Werwölfe) immer dazu, auch wenn eine alte oder leere Wahl sie nicht enthält
    const fixed = (m) => rolesForMode(m).filter((r) => r.fixed).map((r) => r.id);
    for (const m of ['standard', 'neumond']) {
      if (Array.isArray(s.chosen?.[m])) chosenByMode[m] = new Set([...fixed(m), ...s.chosen[m].filter((id) => valid(m).has(id))]);
    }
```

- [ ] **Schritt 4: goStart behält body.fx**

`js/app.js:371` (`document.body.className = '';`) ersetzen:
```js
  // Spielklassen löschen, aber „fx“ behalten: sonst liegt ab dem 2. Spiel das SVG-Dorf über der Effekt-Szene
  document.body.className = document.body.classList.contains('fx') ? 'fx' : '';
```

- [ ] **Schritt 5: Init: Effekte zuerst, Namen beim Tippen, Schritt als Ganzzahl**

`js/app.js:979-982` ersetzen:
```js
const setup = loadSetup();
fx.quality = setup.fx; // vor dem ersten saveSetup(), sonst wird die gespeicherte Wahl mit „voll“ überschrieben
dash.setNames(setup.names);
dash.setEnabled(setup.dashboard);
// Namen auch beim Tippen speichern (entprellt): ein verworfener Tab verliert sie sonst
let namesTimer = 0;
$('player-names').addEventListener('input', () => { clearTimeout(namesTimer); namesTimer = setTimeout(saveSetup, 300); });
$('player-names').addEventListener('change', saveSetup);
```
`js/app.js:987` (`fx.quality = setup.fx;`) löschen, `syncFxButtons();` in Zeile 988 bleibt.
`js/app.js:993` ersetzen:
```js
if (!game) {
  try { const n = Number(sessionStorage.getItem(WIZ_KEY)); savedStep = Number.isInteger(n) ? n : 0; } catch { /* gesperrt */ }
}
```

- [ ] **Schritt 6: Tests grün**

Run: `node tests/e2e/storage-matrix.cjs http://localhost:8080/ && node tests/e2e/second-game.cjs http://localhost:8080/ && node tests/e2e/journeys.cjs http://localhost:8080/ E && npm test`
Expected: 5× `ok   A_…` bis `ok   E_…`, `ok   zweites_spiel_effekte: Spiel 2 ohne doppeltes Dorf`, `ok   E_reduced_motion: …`, `# fail 0`.

- [ ] **Schritt 7: Commit**

```bash
git add js/app.js tests/e2e/storage-matrix.cjs tests/e2e/second-game.cjs
git commit -m "Einstellungen: Effekte-Wahl und body.fx bleiben, Werwölfe immer gewählt, Namen sofort gespeichert

<Attribution>"
```

**Behebt:** REVIEW-02, REVIEW-03, LOGIK-13 (Rollenwahl, Rollenzahl), PLAYTEST-14 (Rollenwahl), PLAYTEST-10, PLAYTEST-11

---

### Task 4.6: Neues Spiel enthält immer die Werwölfe

**Files:**
- Modify: `js/game.js:1-9` (Import, createGame)
- Test: `tests/game.test.js`

**Interfaces:**
- Consumes: `ROLES` aus roles.js (Feld `fixed`); `deadAt` aus 4.2
- Produces: `createGame(mode, roles, opts).roles` beginnt immer mit allen festen Rollen (heute `['werwolf']`), ohne Duplikate. Damit lassen sich die Werwölfe im Spieler-Dialog zuordnen (`assignableRoles`), auch bei alten Einstellungen.

- [ ] **Schritt 1: Fehlschlagende Tests schreiben**

`tests/game.test.js`, Import Zeile 4 um `isLastOfRound` erweitern:
```js
import { createGame, currentStep, peekNext, next, prev, setDead, setCallDead, endGame, isLastOfRound } from '../js/game.js';
```
Am Ende anfügen:
```js
test('Neues Spiel enthält immer die Werwölfe (T21)', () => {
  assert.deepEqual(createGame('standard', ['seherin', 'hexe']).roles, ['werwolf', 'seherin', 'hexe']);
  assert.deepEqual(createGame('neumond', []).roles, ['werwolf']);
  assert.deepEqual(createGame('standard', ['werwolf', 'seherin']).roles, ['werwolf', 'seherin']);
});

test('isLastOfRound: nur am letzten Tag-Schritt (T19)', () => {
  const g = goTo(createGame('standard', STD), 'sonderfaelle');
  assert.equal(isLastOfRound(g), true);
  assert.equal(isLastOfRound(prev(g)), false);
  const ohneJaeger = goTo(createGame('standard', ['werwolf', 'seherin']), 'abstimmung');
  assert.equal(isLastOfRound(ohneJaeger), true, 'ohne Fall-Rollen endet der Tag mit der Abstimmung');
});
```

- [ ] **Schritt 2: Tests laufen lassen, sie müssen fehlschlagen**

Run: `node --test tests/game.test.js`
Expected: `not ok … - Neues Spiel enthält immer die Werwölfe (T21)`, `# fail 1` (T19 ist ein reiner Abdeckungstest und läuft grün).

- [ ] **Schritt 3: createGame umsetzen**

`js/game.js:2` (`import { buildRound } from './flow.js';`) ersetzen:
```js
import { buildRound } from './flow.js';
import { ROLES } from './roles.js';

// Feste Rollen (Werwölfe) sind immer dabei, auch wenn eine alte oder leere Rollenwahl sie nicht enthält.
const FIXED = ROLES.filter((r) => r.fixed).map((r) => r.id);
```
In `createGame` `roles: [...roles]` ersetzen durch `roles: [...new Set([...FIXED, ...roles])]`.

- [ ] **Schritt 4: Tests grün**

Run: `npm test`
Expected: `# fail 0`.

- [ ] **Schritt 5: Commit**

```bash
git add js/game.js tests/game.test.js
git commit -m "Neues Spiel enthält immer die Werwölfe, auch bei alter oder leerer Rollenwahl

<Attribution>"
```

**Behebt:** LOGIK-13, PLAYTEST-14 (Spielstand). Den Teil in der Rollenwahl und Rollenzahl erledigt 4.5.

---

### Task 4.7: Sieger nur passend zu den Rollen

**Files:**
- Modify: `js/flow.js:64-65` (WINNERS), `:154-156` (winnersFor)
- Modify (fremde Spur UI, eine Zeile): `js/app.js:788` (renderEndDialog übergibt `game.roles`)
- Test: `tests/flow.test.js`

**Interfaces:**
- Consumes: nichts
- Produces: `winnersFor(mode, roles = null)`. Ohne `roles` liefert die Funktion alle Sieger der Spielart wie bisher (nötig für `storage.js:66` und `winnerOf` in app.js:189, damit alte Spielstände gültig bleiben). Mit `roles` kommt „Verliebte“ nur mit `amor`, „Flötenspieler“ nur mit `floetenspieler`. Interne Felder (`neumond`, `needs`) werden nicht ausgegeben.

- [ ] **Schritt 1: Fehlschlagenden Test schreiben**

`tests/flow.test.js`, nach dem Test `Sieger: Flötenspieler nur im Neumond-Modus` einfügen:
```js
test('Sieger passend zu den Rollen (T18)', () => {
  assert.deepEqual(winnersFor('standard', ['werwolf', 'seherin']).map((w) => w.id), ['dorf', 'werwoelfe']);
  assert.deepEqual(winnersFor('neumond', ['werwolf', 'heiler']).map((w) => w.id), ['dorf', 'werwoelfe']);
  assert.deepEqual(winnersFor('neumond', ['werwolf', 'amor', 'floetenspieler']).map((w) => w.id), ['dorf', 'werwoelfe', 'verliebte', 'floete']);
  assert.deepEqual(winnersFor('standard', ['werwolf', 'floetenspieler']).map((w) => w.id), ['dorf', 'werwoelfe'], 'Flöte nur bei Neumond');
  assert.ok(!('needs' in winnersFor('neumond')[3]), 'interne Felder bleiben verborgen');
});
```

- [ ] **Schritt 2: Test laufen lassen, er muss fehlschlagen**

Run: `node --test tests/flow.test.js`
Expected: `not ok … - Sieger passend zu den Rollen (T18)`, die Ist-Liste enthält `'verliebte'`.

- [ ] **Schritt 3: winnersFor umsetzen**

`js/flow.js:64-65` ersetzen:
```js
  { id: 'verliebte', label: 'Verliebte gewinnen', art: 'liebende', sound: 'sieg-verliebte', needs: 'amor' },
  { id: 'floete', label: 'Flötenspieler gewinnt', art: 'floete', sound: 'sieg-floete', neumond: true, needs: 'floetenspieler' },
```
`js/flow.js:154-156` ersetzen:
```js
// roles: nur Sieger anbieten, die mit diesen Rollen möglich sind (ohne Amor keine Verliebten).
// Ohne roles alle der Spielart, damit gespeicherte Spiele mit jedem Sieger gültig bleiben (storage.js).
export function winnersFor(mode, roles = null) {
  return WINNERS
    .filter((w) => (!w.neumond || mode === 'neumond') && (!roles || !w.needs || roles.includes(w.needs)))
    .map(({ neumond, needs, ...w }) => w);
}
```
`js/app.js:788`:
```js
  $('winners').replaceChildren(...winnersFor(game.mode, game.roles).map((w) =>
```

- [ ] **Schritt 4: Tests grün**

Run: `npm test`
Expected: `# fail 0`. Den Browser-Nachweis liefert 4.13 (endings A).

- [ ] **Schritt 5: Commit**

```bash
git add js/flow.js js/app.js tests/flow.test.js
git commit -m "Ende-Dialog: nur Sieger, die mit den gewählten Rollen möglich sind

<Attribution>"
```

**Behebt:** LOGIK-11, PLAYTEST-07

---

### Task 4.8: Speicherstand robust: Teilschäden reparieren, Schritt per ID

**Files:**
- Modify: `js/storage.js:3` (Import), `:65-66` (Prüfungen), `:75` (ended), `:97-98` (Schritt-ID), `:105` (serializeGame)
- Test: `tests/storage.test.js`

**Interfaces:**
- Consumes: `roundSteps(g)` aus game.js (vorhanden), `deadAt` aus 4.2
- Produces:
  - `serializeGame(g)` schreibt zusätzlich `stepId` (ID des aktuellen Schritts)
  - `parseGame(text)`: Eine kaputte Totenliste wird zu `[]`, ein fehlendes `ended` zu `null`. Passt `stepId` nicht zum Index, wird der Schritt per ID gesucht. Bei unbekannter ID gilt der Index. Ein unbekannter Sieger bleibt ungültig (`null`).

- [ ] **Schritt 1: Fehlschlagende Tests schreiben**

`tests/storage.test.js`, die Importe (nach 4.2) ersetzen:
```js
import { parseGame, serializeGame, MAX_LOG, SCHEMA } from '../js/storage.js';
import { createGame, setDead, next, prev, currentStep, progress, peekNext, canNext, canPrev, eventList, roundSteps, confirmEvent } from '../js/game.js';
import { setPlayers, setRole, usePotion, setPlayerDead, toggleLover, protect, undo, history, grievingLover, mayorDead, toggleCharmed, addPlayer } from '../js/players.js';
import { summarize, finish } from '../js/chronicle.js';
```
Am Ende anfügen:
```js
test('Teilschäden werden repariert: dead kaputt → [], ended fehlt → null (T11)', () => {
  const g = JSON.parse(serializeGame(setDead(base(), 'seherin', true)));
  for (const bad of [null, 'x', {}, 5]) assert.deepEqual(parseGame(JSON.stringify({ ...g, dead: bad })).dead, [], `dead=${JSON.stringify(bad)}`);
  const { ended, ...ohne } = g;
  assert.equal(parseGame(JSON.stringify(ohne)).ended, null);
  assert.equal(parseGame(JSON.stringify({ ...g, ended: 'erfunden' })), null, 'unbekannter Sieger bleibt ungültig');
});

test('Schritt wird über seine ID wiedergefunden, wenn sich die Schrittfolge ändert (T12)', () => {
  let g = base();
  while (currentStep(g).id !== 'werwolf') g = next(g);
  const saved = JSON.parse(serializeGame(g));
  assert.equal(saved.stepId, 'werwolf');
  // Simuliert ein Update, das einen Schritt davor einfügt oder entfernt: Index verschoben, ID gleich
  for (const index of [saved.index - 1, saved.index + 1]) {
    assert.equal(currentStep(parseGame(JSON.stringify({ ...saved, index }))).id, 'werwolf');
  }
  assert.equal(parseGame(JSON.stringify({ ...saved, stepId: 'gibtsnicht' })).index, saved.index, 'unbekannte ID: Index gilt');
});

// Fuzz (T10): jede Feld-Mutation eines vollen Spielstands ergibt null oder ein Spiel, mit dem alle Aufrufe laufen
test('Fuzz: beschädigte Spielstände stürzen nie ab (T10)', () => {
  let g = setPlayers(createGame('neumond', ['werwolf', 'seherin', 'hexe', 'heiler', 'amor', 'hauptmann', 'jaeger', 'floetenspieler']), ['Anna', 'Ben', 'Cem', 'Dora']);
  g = protect(toggleLover(toggleLover(usePotion(setPlayerDead(setRole(g, 'p1', 'seherin'), 'p1', true), 'heal', true), 'p2'), 'p3'), 'p4');
  for (let i = 0; i < 14; i++) g = next(g);
  const valid = JSON.parse(serializeGame(g));
  const junk = [null, undefined, 0, -1, 1.5, 1e9, NaN, '', 'x', true, [], [1, 'a'], {}, { a: 1 }, [null], [{}], '__proto__'];
  const paths = [];
  (function walk(o, p) { for (const k of Object.keys(o)) { paths.push([...p, k]); if (o[k] && typeof o[k] === 'object' && p.length < 3) walk(o[k], [...p, k]); } })(valid, []);
  const setAt = (o, p, v) => { const c = structuredClone(o); let x = c; for (const k of p.slice(0, -1)) x = x[k]; if (v === undefined) delete x[p.at(-1)]; else x[p.at(-1)] = v; return c; };
  let rejected = 0;
  for (const p of paths) for (const v of junk) {
    const back = parseGame(JSON.stringify(setAt(valid, p, v)));
    if (!back) { rejected++; continue; }
    if (!back.ended) { currentStep(back).cases.forEach((c) => c.hint); progress(back); peekNext(back); }
    canNext(back); canPrev(back); eventList(back); roundSteps(back); confirmEvent(back, { kind: 'sofort' });
    let x = back; for (let i = 0; i < 20; i++) x = next(x); for (let i = 0; i < 30; i++) x = prev(x);
    summarize(back.chronicle, 100); finish(back.chronicle, 100);
    history(back); undo(undo(back)); grievingLover(back); mayorDead(back); addPlayer(back, 'Neu');
    for (const pl of back.players) { setPlayerDead(back, pl.id, !pl.dead); setRole(back, pl.id, 'dorf'); toggleCharmed(back, pl.id); }
    for (const r of back.roles) setDead(back, r, true);
    assert.ok(parseGame(serializeGame(back)), `Rundlauf verwirft ${p.join('.')}`);
  }
  assert.ok(rejected < paths.length * junk.length / 4, `zu viel verworfen: ${rejected}`);
});
```

- [ ] **Schritt 2: Tests laufen lassen, sie müssen fehlschlagen**

Run: `node --test tests/storage.test.js`
Expected: `not ok … Teilschäden werden repariert … (T11)` und `not ok … Schritt wird über seine ID wiedergefunden … (T12)`. Der Fuzz-Test T10 ist ein Rückfall-Schutz und läuft schon vorher grün (Audit: 0 Abstürze).

- [ ] **Schritt 3: storage.js umsetzen**

`js/storage.js:3`:
```js
import { currentStep, roundSteps, EVENT_KINDS } from './game.js';
```
`js/storage.js:65-66` ersetzen:
```js
  if (!Array.isArray(g.roles)) return null;
  // eindeutig reparierbar: fehlendes Spielende = läuft noch; kaputte Totenliste = niemand tot (strings() unten)
  const ended = g.ended === undefined ? null : g.ended;
  if (ended !== null && !winnersFor(g.mode).some((w) => w.id === ended)) return null;
```
Im Objekt `out` `ended: g.ended,` durch `ended,` ersetzen.
`js/storage.js:97-98` (`out.chronicle = …` und `if (!currentStep(out)) return null;`) ersetzen:
```js
  out.chronicle = parseChronicle(g.chronicle);
  // Schritt über seine ID wiederfinden: Hat ein Update die Schrittfolge geändert, zeigt der Index sonst daneben
  if (typeof g.stepId === 'string' && currentStep(out)?.id !== g.stepId) {
    const found = roundSteps(out).findIndex((s) => s.id === g.stepId);
    if (found >= 0) out.index = found;
  }
  if (!currentStep(out)) return null;
```
`js/storage.js:105` (in `serializeGame`):
```js
  return JSON.stringify({ ...g, v: SCHEMA, log, stepId: currentStep(g)?.id });
```

- [ ] **Schritt 4: Tests grün**

Run: `npm test`
Expected: `# fail 0`. Optional `node tests/e2e/journeys.cjs http://localhost:8080/ B` (nach jedem Schritt neu geladen) → `ok   B_neumond: …`.

- [ ] **Schritt 5: Commit**

```bash
git add js/storage.js tests/storage.test.js
git commit -m "Spielstand: Teilschäden reparieren statt verwerfen, Schritt über seine ID wiederfinden

<Attribution>"
```

**Behebt:** LOGIK-08 (Schritt-ID; Migrationskette siehe „Verworfen“), LOGIK-09 (Reparatur; der Hinweis beim Verwerfen kommt in 4.12)

---

### Task 4.9: Hausregel-Schein und Regelhinweise

**Files:**
- Modify: `js/flow.js:11` (Heiler), `:23` (Dorfdepp-Hinweis), `:49-52` (Abstimmungs-Tipp), `:141` (Schein-Markierung)
- Test: `tests/flow.test.js`

**Interfaces:**
- Consumes: `c.diedIn(id)` aus 4.2
- Produces: `step.dead` ist bei `werwolf` nie `true`. Bei `verzauberte` ist es `true`, sobald `floetenspieler` tot ist (nur mit Hausregel sichtbar, weil die Verzauberten sonst gar nicht aufgerufen werden).

- [ ] **Schritt 1: Fehlschlagende Tests schreiben**

`tests/flow.test.js`, am Ende anfügen:
```js
test('Hausregel: Verzauberte nach Tod des Flötenspielers zum Schein, Werwölfe nie (T22)', () => {
  const steps = buildRound({ mode: 'neumond', roles: all('neumond'), round: 2, dead: ['floetenspieler', 'werwolf'], callDead: true });
  const get = (id) => steps.find((s) => s.id === id);
  assert.equal(get('floetenspieler').dead, true);
  assert.equal(get('verzauberte').dead, true);
  assert.equal(get('werwolf').dead, false);
});

test('Regelhinweise: Heiler und Mädchen, Sündenbock-Vorrecht, Tod bei der Abstimmung, Dorfdepp (LOGIK-10)', () => {
  const r = (round, extra = {}) => buildRound({ mode: 'neumond', roles: all('neumond'), round, dead: [], ...extra });
  const get = (list, id) => list.find((s) => s.id === id);
  assert.match(get(r(1), 'heiler').cue, /Mädchen schützt er nicht/); // S. 27
  const ohneMaedchen = buildRound({ mode: 'neumond', roles: ['werwolf', 'heiler'], round: 1, dead: [] });
  assert.doesNotMatch(get(ohneMaedchen, 'heiler').cue, /Mädchen/);
  const tag3 = r(3, { dead: ['suendenbock'], deadAt: { suendenbock: 2 } });
  assert.match(get(tag3, 'abstimmung').cue, /nur die von ihm Bestimmten/); // S. 26
  assert.doesNotMatch(get(r(4, { dead: ['suendenbock'], deadAt: { suendenbock: 2 } }), 'abstimmung').cue, /Bestimmten/);
  assert.doesNotMatch(get(r(1, { dead: ['suendenbock'] }), 'abstimmung').cue, /Bestimmten/, 'alter Spielstand ohne Todesrunde');
  assert.match(get(r(2), 'abstimmung').cue, /Verliebter.*Bürgermeister/); // Basis S. 6, 8
  assert.match(get(r(2), 'sonderfaelle').cases.find((c) => c.id === 'dorfdepp').hint, /Bürgermeister, ist er es nicht mehr/); // S. 24
});
```

- [ ] **Schritt 2: Tests laufen lassen, sie müssen fehlschlagen**

Run: `node --test tests/flow.test.js`
Expected: `not ok … Hausregel: Verzauberte … (T22)` (verzauberte.dead ist false, werwolf.dead ist true) und `not ok … Regelhinweise … (LOGIK-10)` (`/Mädchen schützt er nicht/` passt nicht).

- [ ] **Schritt 3: flow.js umsetzen**

`js/flow.js:11` ersetzen:
```js
  { id: 'heiler', label: 'Heiler', art: 'heiler', cue: (c) => `Der Heiler zeigt, wen er heute Nacht schützt. Sich selbst ist erlaubt, nicht zweimal hintereinander dieselbe Person.${c.has('maedchen') ? ' Das Mädchen schützt er nicht.' : ''}`, when: (c) => c.alive('heiler') },
```
`js/flow.js:23` ersetzen:
```js
  { id: 'dorfdepp', label: 'Dorfdepp aufgedeckt', art: 'dorfdepp', hint: 'falls das Dorf ihn verurteilt hat. Begnadigt, ohne Stimme, keine neue Abstimmung. War er Bürgermeister, ist er es nicht mehr' },
```
`js/flow.js:49-52` (`cue` von `abstimmung`) ersetzen:
```js
    cue: (c) => [
      `Das Dorf diskutiert und stimmt ab, wer stirbt. Gleichstand: ${
        c.living('suendenbock') ? 'Der Sündenbock stirbt.'
          : c.has('hauptmann') ? 'Die Stimme des Bürgermeisters entscheidet, sonst neu abstimmen. Wieder Gleichstand: Niemand stirbt.'
            : 'Neu abstimmen. Wieder Gleichstand: Niemand stirbt.'}`,
      // Neumond S. 26: Vorrecht des Sündenbocks am Tag nach seinem Tod
      c.round >= 2 && c.diedIn('suendenbock') === c.round - 1
        ? 'Starb der Sündenbock gestern bei Gleichstand, stimmen heute nur die von ihm Bestimmten ab. Wurde der einzige Bestimmte gefressen, entfällt die Abstimmung.' : '',
      // Basisspiel S. 6, 8: auch bei der Abstimmung
      c.has('amor') ? 'Stirbt ein Verliebter, stirbt der andere mit.' : '',
      c.has('hauptmann') ? 'Stirbt der Bürgermeister, ernennt er einen Nachfolger.' : '',
    ].filter(Boolean).join(' '),
```
`js/flow.js:141` (Feld `dead` in `pick`) ersetzen:
```js
      // nur mit Hausregel sichtbar: Rolle wird zum Schein aufgerufen. Werwölfe nie (die Gruppe wacht immer auf),
      // Verzauberte, sobald der Flötenspieler tot ist.
      dead: phase === 'night' && id !== 'werwolf' && (c.isDead(id) || (id === 'verzauberte' && c.isDead('floetenspieler'))),
```

- [ ] **Schritt 4: Tests grün**

Run: `npm test`
Expected: `# fail 0`. Die bestehenden Regel-Tests (`/keine neue Abstimmung/`, `/Bürgermeisters entscheidet/`, `/Sündenbock stirbt/`, `/Neu abstimmen/`) bleiben grün.

- [ ] **Schritt 5: Commit**

```bash
git add js/flow.js tests/flow.test.js
git commit -m "Regelhinweise: Heiler und Mädchen, Sündenbock-Vorrecht, Tod bei der Abstimmung, Dorfdepp; Schein-Markierung stimmig

<Attribution>"
```

**Behebt:** LOGIK-12, LOGIK-10 (Heiler/Mädchen, Sündenbock-Vorrecht, Verliebter/Bürgermeister bei der Abstimmung, Dorfdepp als Bürgermeister. Den Flötenspieler erledigt 4.3.)

---

### Task 4.10: Fall-Knöpfe folgen der Fall-Liste

**Files:**
- Modify (UI-Spur): `js/app.js:448-460` (renderCases), `:621-622` (render)
- Create: `tests/e2e/dead-cases.cjs`

**Interfaces:**
- Consumes: 4.1 (`lib.cjs`: `open`, `visibleCases`, `advanceTo`, `advance`, `label`, `phase`, `state`, `run`), 4.2 (Fälle am Todestag)
- Produces: `#cases` wird neu gebaut, sobald sich `step.cases` (ID und Hinweis) ändert. „Gespielt“ (`aria-pressed`, Klasse `played`) bleibt je Fall-ID bis zum Schrittwechsel.

- [ ] **Schritt 1: Fehlschlagenden E2E-Test schreiben**

`tests/e2e/dead-cases.cjs`:
```js
// Tod markieren ↔ Fall-Knöpfe ↔ Position: Die Knöpfe bleiben am Todestag, folgen der Fall-Liste und schieben nichts weiter.
// Aufruf: node tests/e2e/dead-cases.cjs <url>
const { ok, open, label, phase, state, visibleCases, advanceTo, advance, run } = require('./lib.cjs');

const ALL_STD = ['werwolf', 'seherin', 'hexe', 'jaeger', 'amor', 'dieb', 'maedchen', 'hauptmann'];

async function toggleDeadInMenu(p, role, on) {
  await p.click('#btn-menu');
  if (on) await p.check(`#dead-list input[value="${role}"]`); else await p.uncheck(`#dead-list input[value="${role}"]`);
  await p.click('#btn-close');
}

run({
  async A_jaeger_chip_am_opfer(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: ALL_STD } } });
    await p.click('#btn-quick');
    await advanceTo(p, 'Opfer verkünden');
    ok((await visibleCases(p)).join() === 'Jäger schießt', 'Jäger-Knopf fehlt vor dem Abhaken');
    await p.click('#dead-chips button[data-role="jaeger"]');
    ok((await visibleCases(p)).join() === 'Jäger schießt', `nach dem Abhaken: ${await visibleCases(p)}`);
    await p.click('#cases button:has-text("Jäger schießt")');
    ok((await p.getAttribute('#cases button', 'aria-pressed')) === 'true', 'gespielter Fall nicht markiert');
    return { errors, info: 'Jäger-Knopf bleibt nach dem Chip' };
  },

  async B_kein_sprung_in_die_nacht(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: ALL_STD } } });
    await p.click('#btn-quick');
    await advanceTo(p, 'Was ist heute passiert?');
    await p.click('#cases button:has-text("Jäger schießt")');
    await toggleDeadInMenu(p, 'jaeger', true);
    ok((await label(p)) === 'Was ist heute passiert?', `Sprung nach ${await phase(p)} / ${await label(p)}`);
    ok((await state(p)).round === 1, 'Runde hat gewechselt');
    ok((await p.getAttribute('#cases button', 'aria-pressed')) === 'true', 'Markierung „gespielt“ verloren');
    await advance(p);
    await p.click('#btn-prev');
    ok((await label(p)) === 'Was ist heute passiert?', 'Zurück erreicht den Sonderfall-Schritt nicht');
    return { errors, info: 'Haken im Menü: Schritt und Runde bleiben' };
  },

  async C_knoepfe_folgen_der_liste(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'neumond' } });
    await p.click('#btn-quick');
    await advanceTo(p, 'Was ist heute passiert?');
    ok((await visibleCases(p)).length === 4, `Runde 1: ${await visibleCases(p)}`);
    await toggleDeadInMenu(p, 'jaeger', true); // stirbt heute: Knopf bleibt
    ok((await visibleCases(p)).includes('Jäger schießt'), 'Jäger-Knopf am Todestag verschwunden');
    await advance(p);
    await advanceTo(p, 'Opfer verkünden');
    ok((await visibleCases(p)).join() === 'Der Alte stirbt', `Runde 2 mit totem Jäger: ${await visibleCases(p)}`);
    await toggleDeadInMenu(p, 'jaeger', false); // Fehltipp zurücknehmen
    const now = await visibleCases(p);
    ok(now.join() === 'Jäger schießt,Der Alte stirbt', `nach dem Wiederbeleben: ${now}`);
    const hint = await p.textContent('#cases button:has-text("Jäger schießt") small');
    ok(hint.includes('falls der Jäger ein Opfer ist'), `falscher Hinweis: ${hint}`);
    return { errors, info: 'Knöpfe neu gebaut ohne Schrittwechsel' };
  },
});
```

- [ ] **Schritt 2: Test laufen lassen, er muss fehlschlagen**

Run: `node tests/e2e/dead-cases.cjs http://localhost:8080/`
Expected (mit 4.2, ohne 4.10):
```
ok   A_jaeger_chip_am_opfer: Jäger-Knopf bleibt nach dem Chip
ok   B_kein_sprung_in_die_nacht: Haken im Menü: Schritt und Runde bleiben
FAIL C_knoepfe_folgen_der_liste: nach dem Wiederbeleben: Der Alte stirbt
```
(Auf 5fc3861 ohne 4.2 scheitern alle drei: `nach dem Abhaken: ` / `Sprung nach Die zweite Nacht / Nacht beginnt` / `Runde 2 mit totem Jäger: `.)

- [ ] **Schritt 3: renderCases an die Fall-Liste binden**

`js/app.js:448-460` (Kommentar und Funktion `renderCases`) ersetzen:
```js
// Sonderfälle als eigene Knöpfe: nur antippen, was passiert ist.
// Neu gebaut, sobald sich die Fall-Liste ändert (auch ohne Schrittwechsel, z. B. Tod markiert oder zurückgenommen);
// „gespielt“ bleibt je Fall erhalten, bis der Schritt wechselt.
let lastCasesKey = null;
let playedCases = new Set();
function renderCases(step) {
  $('cases').replaceChildren(...step.cases.map((c) => {
    const b = button(c.art, c.label, async () => {
      audio.resume();
      playedCases.add(c.id);
      b.classList.add('played');
      b.setAttribute('aria-pressed', 'true');
      await playSound(c.sound);
    }, `nur ${c.hint}`);
    const played = playedCases.has(c.id);
    b.classList.toggle('played', played);
    b.setAttribute('aria-pressed', String(played));
    return b;
  }));
}
```
`js/app.js:621-622` ersetzen:
```js
  const casesKey = step.cases.map((c) => `${c.id}:${c.hint}`).join('|');
  if (changed) playedCases = new Set();
  if (changed || casesKey !== lastCasesKey) { renderCases(step); lastCasesKey = casesKey; }
  $('cases').hidden = step.cases.length === 0;
```

- [ ] **Schritt 4: Tests grün**

Run: `node tests/e2e/dead-cases.cjs http://localhost:8080/ && node tests/e2e/smoke.cjs http://localhost:8080/`
Expected: 3× `ok`, `werwolf smoke ok`.

- [ ] **Schritt 5: Commit**

```bash
git add js/app.js tests/e2e/dead-cases.cjs
git commit -m "Fall-Knöpfe folgen der Fall-Liste statt nur dem Schrittwechsel

<Attribution>"
```

**Behebt:** LOGIK-02, REVIEW-08. Der E2E-Nachweis gilt auch für PLAYTEST-01 und PLAYTEST-02 (Szenarien A, B).

---

### Task 4.11: Chronik-Einträge genau: Nacht, ein Eintrag pro Tod, Ereignis ohne Angaben

**Files:**
- Modify: `js/chronicle.js:76` (vor `finish`: neue Funktionen `deathPhase`, `recordChanges`)
- Modify (UI-Spur, Verdrahtung): `js/app.js:18` (Import), `:651-673` (chronicled), `:693-696` (chronName), `:726` (Text)
- Test: `tests/chronicle.test.js`

**Interfaces:**
- Consumes: nichts aus früheren Tasks (läuft auch ohne 4.2–4.10)
- Produces:
  - `deathPhase(step: { id, phase }) → 'night' | 'day'`: `morgen` und `opfer` gehören zur Nacht davor
  - `recordChanges(chron, prev, next, { round, phase }, now) → chron`: `prev` und `next` sind `{ dead, players?, events? }`, `prev` darf `null` sein. Stirbt ein Spieler und dadurch seine Rolle, entsteht nur der Spieler-Eintrag `p:<id>`. Ein Ereignis zählt ab der ersten Bestätigung, auch ohne Art und Titel. Rücknahmen werden ausgetragen.
  - app.js zeigt `p:`-Einträge als „Cem (Seherin) stirbt“ und den Werwolf-Rollentod als „Die Werwölfe sind alle tot“

- [ ] **Schritt 1: Fehlschlagende Tests schreiben**

`tests/chronicle.test.js`, Import Zeilen 3–6 ersetzen:
```js
import {
  PAUSE_LIMIT, MAX_ENTRIES, createChronicle, enterStep, leaveApp, returnApp, noteDeath, unnoteDeath,
  noteEvent, finish, summarize, formatDuration, parseChronicle, recordChanges, deathPhase,
} from '../js/chronicle.js';
```
Am Ende anfügen:
```js
// --- Tode und Ereignisse aus Zustandswechseln (früher chronicled() in app.js) ---
const players = (cemDead, annaDead = false) => [
  { id: 'p1', name: 'Anna', role: 'werwolf', dead: annaDead },
  { id: 'p3', name: 'Cem', role: 'seherin', dead: cemDead },
];

test('Tod beim Opfer-Schritt wird als Nacht verbucht (T14)', () => {
  assert.equal(deathPhase({ id: 'opfer', phase: 'day' }), 'night');
  assert.equal(deathPhase({ id: 'morgen', phase: 'day' }), 'night');
  assert.equal(deathPhase({ id: 'abstimmung', phase: 'day' }), 'day');
  assert.equal(deathPhase({ id: 'hexe', phase: 'night' }), 'night');
  const c = recordChanges(createChronicle(), { dead: [] }, { dead: ['seherin'] }, { round: 1, phase: deathPhase({ id: 'opfer', phase: 'day' }) }, 5);
  assert.equal(c.deaths[0].phase, 'night');
});

test('Spieler- und Rollentod ergeben einen Eintrag (T15)', () => {
  const prev = { dead: [], players: players(false) };
  const next = { dead: ['seherin', 'werwolf'], players: players(true, true) };
  const c = recordChanges(createChronicle(), prev, next, { round: 1, phase: 'night' }, 5);
  assert.deepEqual(c.deaths.map((d) => d.roleId).sort(), ['p:p1', 'p:p3']);
  const back = recordChanges(c, next, prev, { round: 1, phase: 'night' }, 6);
  assert.deepEqual(back.deaths, [], 'Wiederbeleben nimmt den Eintrag zurück');
});

test('Rollentod ohne Spieler bleibt ein eigener Eintrag', () => {
  const c = recordChanges(createChronicle(), { dead: [] }, { dead: ['jaeger'], players: [] }, { round: 2, phase: 'day' }, 5);
  assert.deepEqual(c.deaths.map((d) => d.roleId), ['jaeger']);
});

test('Ereignis ohne Art und Titel erscheint in der Chronik (T16)', () => {
  const next = { dead: [], events: { 2: { kind: null, title: '', active: false } } };
  const c = recordChanges(createChronicle(), { dead: [], events: {} }, next, { round: 2, phase: 'day' }, 5);
  assert.equal(c.events.length, 1);
  assert.equal(recordChanges(c, next, next, { round: 2, phase: 'day' }, 6), c, 'unverändert: kein zweiter Eintrag');
});
```

- [ ] **Schritt 2: Tests laufen lassen, sie müssen fehlschlagen**

Run: `node --test tests/chronicle.test.js`
Expected: `not ok 1 - tests/chronicle.test.js` mit `SyntaxError: The requested module '../js/chronicle.js' does not provide an export named 'recordChanges'`.

- [ ] **Schritt 3: chronicle.js: reine Funktionen**

In `js/chronicle.js` direkt vor `// Spielende: laufenden Eintrag schließen` (Zeile 76) einfügen:
```js
// Tode bei „Morgen“ und „Opfer verkünden“ geschahen in der Nacht davor
export function deathPhase(step) {
  return step.id === 'morgen' || step.id === 'opfer' ? 'night' : step.phase;
}

// Tode und Ereigniskarten aus einem Zustandswechsel prev → next festhalten (prev darf null sein).
// Stirbt ein Spieler und dadurch seine Rolle, gibt es nur den Eintrag des Spielers („Cem (Seherin) stirbt“).
// Eine Ereigniskarte zählt ab der ersten Bestätigung, auch ohne Art und Titel.
export function recordChanges(chron, prev, next, { round, phase }, now) {
  let c = chron;
  const before = new Map((prev?.players ?? []).map((p) => [p.id, p.dead]));
  const viaPlayer = new Set();
  for (const p of next.players ?? []) {
    const old = before.get(p.id) ?? false;
    if (p.dead && !old) {
      c = noteDeath(c, { round, phase, roleId: `p:${p.id}` }, now);
      if (p.role) viaPlayer.add(p.role);
    } else if (!p.dead && old) c = unnoteDeath(c, `p:${p.id}`);
  }
  const was = new Set(prev?.dead ?? []);
  const is = new Set(next.dead ?? []);
  for (const id of is) if (!was.has(id) && !viaPlayer.has(id)) c = noteDeath(c, { round, phase, roleId: id }, now);
  for (const id of was) if (!is.has(id)) c = unnoteDeath(c, id);
  for (const [r, e] of Object.entries(next.events ?? {})) {
    const old = prev?.events?.[r];
    if (!old || old.kind !== e.kind || old.title !== e.title) c = noteEvent(c, { round: Number(r), kind: e.kind, title: e.title }, now);
  }
  return c;
}

```

- [ ] **Schritt 4: Unit-Tests grün**

Run: `node --test tests/chronicle.test.js`
Expected: `# fail 0`.

- [ ] **Schritt 5: app.js verdrahten**

`js/app.js:18`:
```js
import { createChronicle, enterStep, leaveApp, returnApp, recordChanges, deathPhase, finish, summarize, formatDuration } from './chronicle.js';
```
`js/app.js:651-673` (Funktion `chronicled`) ersetzen:
```js
function chronicled(prev, g) {
  if (!g) return g;
  const now = Date.now();
  let c = g.chronicle ?? createChronicle();
  c = recordChanges(c, prev, g, { round: g.round, phase: g.ended ? 'day' : deathPhase(currentStep(g)) }, now);
  if (g.ended) c = finish(c, now);
  else { const s = currentStep(g); c = enterStep(c, { round: g.round, phase: s.phase, stepId: s.id, label: s.label }, now); }
  return c === g.chronicle ? g : { ...g, chronicle: c };
}
```
`js/app.js:693-696` (Funktion `chronName`) ersetzen:
```js
function chronName(id) {
  const roleName = (r) => rolesForMode(game.mode).find((x) => x.id === r)?.name;
  if (!id.startsWith('p:')) return roleName(id) ?? id;
  const p = (game.players ?? []).find((q) => `p:${q.id}` === id);
  if (!p) return 'Spieler';
  const role = p.role && p.role !== 'dorf' ? roleName(p.role) : null;
  return role ? `${p.name} (${role})` : p.name;
}
// „Werwölfe stirbt“ wäre falsch: die Gruppe bekommt einen eigenen Satz
const deathText = (id) => (id === 'werwolf' ? 'Die Werwölfe sind alle tot' : `${chronName(id)} stirbt`);
```
`js/app.js:726`:
```js
    ...s.deaths.map((x) => ({ round: x.round, at: x.at, text: `${when(x.round, x.phase)}: ${deathText(x.roleId)}` })),
```

- [ ] **Schritt 6: Gesamtlauf grün**

Run: `node --check js/app.js && npm test && node tests/e2e/journeys.cjs http://localhost:8080/ L`
Expected: `# fail 0`, `ok   L_chronicle: 3 Runden, Tod und Ereignis erfasst, Menü und Ende` (L prüft weiter „Seherin stirbt“: Rollentod ohne Spieler).

- [ ] **Schritt 7: Commit**

```bash
git add js/chronicle.js js/app.js tests/chronicle.test.js
git commit -m "Chronik: Nachttode als Nacht, ein Eintrag je Tod, Ereignis auch ohne Angaben

<Attribution>"
```

**Behebt:** LOGIK-07

---

### Task 4.12: Neuladen, zwei Tabs, Hinweis auf verworfenen Spielstand

**Files:**
- Modify (UI-Spur): `js/app.js:42-52` (loadGame/saveGame), `:109-117` (visibilitychange), nach `:121` (neuer `storage`-Listener), `:885` (startGame), `:989-990` (Init)
- Modify: `tests/e2e/storage-matrix.cjs` (Szenarien F–H)
- Test: `tests/chronicle.test.js` (T6 sichert die Reihenfolge ab)

**Interfaces:**
- Consumes: `returnApp` aus chronicle.js (vorhanden), `lib.cjs` aus 4.1 (`url`, `open` mit `game`)
- Produces: `savedText` (letzter selbst gelesener oder geschriebener Spielstand). `visibilitychange` schreibt nur, wenn im Speicher noch genau dieser Stand liegt. Ein `storage`-Ereignis übernimmt den Stand eines anderen Tabs. Beim Laden wird eine offene Hintergrund-Lücke mit `returnApp` geschlossen. Ein verworfener Stand erzeugt einmal `#storage-note`.

- [ ] **Schritt 1: Fehlschlagende Tests schreiben**

`tests/e2e/storage-matrix.cjs`: Den Import in Zeile 3 ersetzen durch
```js
const { url, ok, open, label, state, setupState, advance, run } = require('./lib.cjs');
```
und vor dem abschließenden `});` anfügen:
```js
  async F_chronik_nach_neuladen(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard' } });
    await p.click('#btn-quick');
    await advance(p);
    await p.reload(); // Chromium meldet dabei visibilitychange → hidden
    await p.click('#btn-resume');
    await advance(p);
    const c = (await state(p)).chronicle;
    ok(c.hidden === null, `hidden nach dem Fortsetzen: ${c.hidden}`);
    return { errors, info: 'Neuladen gilt als Rückkehr, Spielzeit zählt weiter' };
  },

  async G_zwei_tabs(browser) {
    const { page: a, context, errors } = await open(browser, { setup: { mode: 'standard' } });
    await a.click('#btn-quick');
    await advance(a);
    const b = await context.newPage();
    await b.goto(url);
    await b.click('#btn-resume');
    for (let i = 0; i < 4; i++) await advance(b);
    const newest = (await state(b)).index;
    const want = await label(b);
    await a.waitForFunction((l) => document.getElementById('step-label').textContent.trim() === l, want, { timeout: 3000 }).catch(() => {});
    ok((await label(a)) === (await label(b)), `Tab A zeigt ${await label(a)}, Tab B ${await label(b)}`);
    await a.reload(); // verbirgt Tab A: darf den neueren Stand nicht überschreiben
    ok((await state(a)).index === newest, `nach Neuladen von Tab A: Index ${(await state(a)).index} statt ${newest}`);
    return { errors, info: 'Tab A übernimmt den Stand von Tab B und überschreibt ihn nicht' };
  },

  async H_beschaedigt_mit_hinweis(browser) {
    const { page: p, errors } = await open(browser, { game: '{"mode":"standard","kaputt":true}' });
    ok(await p.isVisible('#storage-note'), 'kein Hinweis auf den verworfenen Spielstand');
    ok((await p.textContent('#storage-note')).includes('beschädigt'), 'Hinweistext fehlt');
    ok(!(await p.isVisible('#resume-box')), 'Fortsetzen trotz beschädigtem Stand');
    await p.reload();
    ok(!(await p.isVisible('#storage-note')), 'Hinweis erscheint bei jedem Laden');
    return { errors, info: 'einmaliger Hinweis, Stand entfernt' };
  },
```
`tests/chronicle.test.js`, am Ende anfügen (Unit-Absicherung der Reihenfolge, läuft sofort grün):
```js
test('Neuladen: returnApp beim Laden lässt die Spielzeit danach zählen (T6)', () => {
  let c = enterStep(createChronicle(), step(1, 'night', 'nacht'), 0);
  c = leaveApp(c, 6 * MIN); // Neuladen feuert visibilitychange → hidden
  c = returnApp(c, 6 * MIN + 2 * S); // Fix: beim Laden zurückkehren
  c = finish(c, 36 * MIN);
  assert.deepEqual(c.pauses, []);
  assert.ok(summarize(c).total > 35 * MIN, `erfasst ${summarize(c).total / MIN} min`);
});
```

- [ ] **Schritt 2: Tests laufen lassen, sie müssen fehlschlagen**

Run: `node tests/e2e/storage-matrix.cjs http://localhost:8080/`
Expected: A–E `ok`, dann:
```
FAIL F_chronik_nach_neuladen: hidden nach dem Fortsetzen: 1797907799150
FAIL G_zwei_tabs: Tab A zeigt Dieb, Tab B Werwölfe
FAIL H_beschaedigt_mit_hinweis: kein Hinweis auf den verworfenen Spielstand
```
(Die Zahl bei F ist ein Zeitstempel und weicht ab.)

- [ ] **Schritt 3: Speichern merkt sich den eigenen Stand**

`js/app.js:42-52` (von `// --- Speichern ---` bis zum Ende von `saveGame`) ersetzen:
```js
// --- Speichern ---------------------------------------------------------
// savedText: der Spielstand, den dieser Tab zuletzt gelesen oder geschrieben hat. Steht etwas anderes im Speicher,
// hat ein anderer Tab weitergespielt: dann nichts zurückschreiben (siehe visibilitychange und storage).
let savedText = null;
let discarded = false; // ein gespeicherter Spielstand war beschädigt und wurde verworfen
function loadGame() {
  try {
    const text = localStorage.getItem(KEY);
    const g = parseGame(text);
    savedText = text;
    discarded = text !== null && g === null;
    return g;
  } catch { return null; }
}
// Speichern darf das Spiel nie blockieren (privater Modus, voller Speicher): Fehler nur merken
function saveGame() {
  try {
    if (game) { savedText = serializeGame(game); localStorage.setItem(KEY, savedText); }
    else { savedText = null; localStorage.removeItem(KEY); }
  } catch { /* Spiel läuft ohne Speichern weiter */ }
}
```

- [ ] **Schritt 4: visibilitychange nur auf den eigenen Stand, storage-Ereignis übernehmen**

`js/app.js:111-114` ersetzen:
```js
  // (nur, solange im Speicher noch genau unser Stand liegt: ein woanders verworfenes oder weitergespieltes Spiel
  // nicht mit einem veralteten Stand überschreiben)
  let stored = null;
  try { stored = localStorage.getItem(KEY); } catch { /* gesperrt */ }
  if (game && !game.ended && game.chronicle && stored !== null && stored === savedText) {
```
Direkt vor `// --- Hilfen ---` (Zeile 123) einfügen:
```js
// Ein anderer Tab hat gespeichert: dessen Stand übernehmen statt ihn später zu überschreiben
window.addEventListener('storage', (e) => {
  if (e.storageArea !== localStorage || (e.key !== KEY && e.key !== null)) return;
  game = loadGame();
  if (!playActive()) { renderStart(); return; }
  if (!game) { goStart(); return; }
  render(false);
  dash.refresh();
});

```

- [ ] **Schritt 5: Init: Neuladen als Rückkehr, Hinweis bei verworfenem Stand**

`js/app.js:989-990` (`game = loadGame();` und `renderStart();`) ersetzen:
```js
game = loadGame();
// Neuladen zählt als Rückkehr in die App: Chromium meldet beim Neuladen „hidden“, sonst ginge die Spielzeit danach als Pause verloren
if (game && !game.ended && game.chronicle?.hidden != null) {
  game = { ...game, chronicle: returnApp(game.chronicle, Date.now()) };
  saveGame();
}
if (discarded) {
  // einmal sagen, statt still zu verlieren; danach ist der beschädigte Stand weg
  const note = document.createElement('p');
  note.id = 'storage-note';
  note.className = 'note';
  note.setAttribute('role', 'status');
  note.textContent = 'Das gespeicherte Spiel war beschädigt und wurde verworfen.';
  document.querySelector('#title .title-actions').prepend(note);
  saveGame();
}
renderStart();
```
In `startGame` (Zeile 885), nach `stopTitleScene();` einfügen:
```js
  $('storage-note')?.remove();
```
(Der Hinweis wird per JS erzeugt, damit index.html unberührt bleibt. Die Klasse `note` gibt es schon in styles.css.)

- [ ] **Schritt 6: Tests grün**

Run: `node --check js/app.js && node tests/e2e/storage-matrix.cjs http://localhost:8080/ && node tests/e2e/journeys.cjs http://localhost:8080/ B && node tests/e2e/journeys.cjs http://localhost:8080/ L && npm test`
Expected: 8× `ok` (A–H), `ok   B_neumond …`, `ok   L_chronicle …`, `# fail 0`.

- [ ] **Schritt 7: Commit**

```bash
git add js/app.js tests/e2e/storage-matrix.cjs tests/chronicle.test.js
git commit -m "Speichern: Neuladen zählt als Rückkehr, zweiter Tab überschreibt nichts, Hinweis bei beschädigtem Spielstand

<Attribution>"
```

**Behebt:** LOGIK-03, REVIEW-01, REVIEW-09, LOGIK-09 (Hinweis beim Verwerfen)

---

### Task 4.13: Bedienung: Schnellstart-Info, Fokus am Spielende, Taste auf summary, gesperrter Weiter-Knopf

**Files:**
- Modify (UI-Spur): `js/app.js:338-339` (setWizStep), `:638` (Weiter gesperrt), `:688-689` (focusMain), `:912-913` (doNext), `:961-964` (keydown)
- Modify (UI-Spur, fremd, nötig, weil der Knopf nicht mehr `disabled` ist): `styles.css:404`, `:406`
- Create: `tests/e2e/quickstart.cjs`, `tests/e2e/endings.cjs`, `tests/e2e/keys.cjs`

**Interfaces:**
- Consumes: 4.1 (`lib.cjs`), 4.3 (`uniqueNames` im Dashboard, für quickstart B), 4.7 (`winnersFor(mode, roles)`, für endings A), 4.2 (für endings C)
- Produces: `#btn-next` ist im gesperrten Zustand nicht mehr `disabled`, sondern hat `aria-disabled="true"` und die Klasse `locked`. Playwright 1.63 wertet `aria-disabled` bei `isDisabled()` als gesperrt, deshalb bleiben `advance()`, smoke.cjs und controls.cjs unverändert. Ein Tipp auf den gesperrten Knopf holt `#btn-event-done` ins Bild und fokussiert ihn. `#step-label` hat `tabindex="-1"` und bekommt am Spielende den Fokus.

- [ ] **Schritt 1: Fehlschlagende E2E-Tests schreiben**

`tests/e2e/quickstart.cjs`:
```js
// „Wie letztes Mal starten“: Die Info auf dem Knopf beschreibt genau das Spiel, das startet.
// Aufruf: node tests/e2e/quickstart.cjs <url>
const { ok, open, state, run } = require('./lib.cjs');

const info = (p) => p.textContent('#quick-info').then((t) => t.trim());

run({
  async A_info_nach_spielartwechsel(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'neumond' } });
    ok((await info(p)).startsWith('Neumond'), `vorher: ${await info(p)}`);
    await p.click('#btn-setup');
    await p.click('#modes button[data-mode="standard"]');
    await p.click('#btn-wiz-back');
    ok((await info(p)).startsWith('Basisspiel'), `nach dem Wechsel: ${await info(p)}`);
    await p.click('#btn-quick');
    ok((await state(p)).mode === 'standard', 'gestartet wird eine andere Spielart');
    return { errors, info: await info(p) || 'Info folgt der Spielart' };
  },

  async B_doppelte_namen(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard', dashboard: true, names: ['Anna', 'anna', 'Ben'] } });
    ok((await info(p)).endsWith('2 Spieler'), `Info: ${await info(p)}`);
    await p.click('#btn-quick');
    ok((await state(p)).players.length === 2, 'Spielerzahl im Spiel weicht ab');
    return { errors, info: 'Duplikate zählen nicht mit' };
  },
});
```
`tests/e2e/endings.cjs`:
```js
// Spielende: Siegerliste passend zu den Rollen, ein Enter nimmt das Ende nicht zurück, ein später Tod verschiebt nichts.
// Aufruf: node tests/e2e/endings.cjs <url>
const { ok, open, label, phase, advanceTo, endWith, run } = require('./lib.cjs');

const winnerLabels = async (p) => {
  await p.click('#btn-menu');
  await p.click('#btn-end-open');
  const list = await p.$$eval('#winners button .txt', (xs) => xs.map((x) => x.textContent.replace(/\u00ad/g, '').trim()));
  await p.click('#end-dialog .secondary[data-close]');
  return list;
};

run({
  async A_siegerliste_nach_rollen(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: ['werwolf', 'seherin'] } } });
    await p.click('#btn-quick');
    const std = await winnerLabels(p);
    ok(std.join() === 'Dorf gewinnt,Werwölfe gewinnen', `Basis ohne Amor: ${std}`);
    const { page: q } = await open(browser, { setup: { mode: 'neumond', chosen: { neumond: ['werwolf', 'heiler'] } } });
    await q.click('#btn-quick');
    const neu = await winnerLabels(q);
    ok(neu.join() === 'Dorf gewinnt,Werwölfe gewinnen', `Neumond ohne Amor und Flöte: ${neu}`);
    return { errors, info: 'nur mögliche Sieger' };
  },

  async B_enter_nach_spielende(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard' } });
    await p.click('#btn-quick');
    await endWith(p, 'Dorf gewinnt');
    ok((await p.evaluate(() => document.activeElement.id)) !== 'btn-unend', 'Fokus liegt auf „Zurück ins Spiel“');
    await p.keyboard.press('Enter');
    ok((await phase(p)) === 'Spielende', `Enter nimmt das Ende zurück: ${await phase(p)}`);
    return { errors, info: 'Enter nach dem Ende ohne Wirkung' };
  },

  async C_tod_nach_spielende(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: ['werwolf', 'seherin', 'jaeger'] } } });
    await p.click('#btn-quick');
    await advanceTo(p, 'Was ist heute passiert?');
    await endWith(p, 'Dorf gewinnt');
    await p.click('#btn-menu');
    await p.check('#dead-list input[value="jaeger"]');
    await p.click('#btn-close');
    ok((await p.textContent('#end-recap')).includes('Nach 1 Nacht'), `Rückblick: ${await p.textContent('#end-recap')}`);
    await p.click('#btn-unend');
    ok((await label(p)) === 'Was ist heute passiert?', `Zurück ins Spiel landet bei ${await label(p)}`);
    return { errors, info: 'später Tod verschiebt das beendete Spiel nicht' };
  },
});
```
`tests/e2e/keys.cjs`:
```js
// Tasten und gesperrter Weiter-Knopf beim Ereignis: nichts springt ungewollt weiter, die Bestätigung ist immer erreichbar.
// Aufruf: node tests/e2e/keys.cjs <url>
const { ok, open, label, advanceTo, run } = require('./lib.cjs');

run({
  async A_summary_mit_enter(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'neumond' } });
    await p.click('#btn-quick');
    await advanceTo(p, 'Ereignis ziehen');
    await p.click('#btn-event-done'); // bestätigt: Weiter wäre jetzt erlaubt
    await p.focus('#event-help summary');
    await p.keyboard.press('Enter');
    ok((await label(p)) === 'Ereignis ziehen', `Enter auf der Hilfe springt weiter: ${await label(p)}`);
    ok(await p.evaluate(() => document.getElementById('event-help').open), 'Hilfe öffnet sich nicht');
    return { errors, info: 'Enter öffnet die Spiritismus-Hilfe' };
  },

  async B_gesperrter_weiter_im_querformat(browser) {
    const { page: p, errors } = await open(browser, { setup: { mode: 'neumond' }, ctx: { viewport: { width: 844, height: 390 } } });
    await p.click('#btn-quick');
    await advanceTo(p, 'Ereignis ziehen');
    ok(await p.isDisabled('#btn-next'), 'Weiter nicht gesperrt');
    await p.click('#btn-next', { force: true }); // ein echter Tipp auf den gesperrten Knopf
    await p.waitForTimeout(600); // sanftes Scrollen
    const r = await p.evaluate(() => {
      const b = document.getElementById('btn-event-done').getBoundingClientRect();
      return { focus: document.activeElement.id, inView: b.top >= 0 && b.bottom <= innerHeight };
    });
    ok(r.focus === 'btn-event-done', `Fokus: ${r.focus}`);
    ok(r.inView, 'Bestätigung bleibt außerhalb des Bildes');
    ok((await label(p)) === 'Ereignis ziehen', 'Tipp hat das Ereignis übersprungen');
    return { errors, info: 'Tipp auf „Erst Karte bestätigen“ holt die Bestätigung' };
  },
});
```

- [ ] **Schritt 2: Tests laufen lassen, sie müssen fehlschlagen**

Run: `for f in quickstart endings keys; do node tests/e2e/$f.cjs http://localhost:8080/; done`
Expected (nach 4.2, 4.3, 4.7):
```
FAIL A_info_nach_spielartwechsel: nach dem Wechsel: Neumond · 13 Rollen
ok   B_doppelte_namen: Duplikate zählen nicht mit
ok   A_siegerliste_nach_rollen: nur mögliche Sieger
FAIL B_enter_nach_spielende: Fokus liegt auf „Zurück ins Spiel“
ok   C_tod_nach_spielende: später Tod verschiebt das beendete Spiel nicht
FAIL A_summary_mit_enter: Enter auf der Hilfe springt weiter: Diskussion & Abstimmung
FAIL B_gesperrter_weiter_im_querformat: Fokus: 
```
(quickstart B, endings A und C sichern 4.3, 4.7 und 4.2 im Browser ab. Ohne diese Tasks scheitern sie mit `Info: Basisspiel · 8 Rollen · 3 Spieler` bzw. `Basis ohne Amor: …,Verliebte gewinnen`.)

- [ ] **Schritt 3: Schnellstart-Info beim Zurück zum Titel**

`js/app.js:339`:
```js
  if (n === 0) { renderStart(); startTitleScene(); return; } // Schnellstart-Info nach einem Wechsel der Spielart neu
```

- [ ] **Schritt 4: Gesperrter Weiter-Knopf nimmt Tipps an**

`js/app.js:638` ersetzen:
```js
  // gesperrt nur optisch (aria-disabled): ein Tipp muss ankommen, damit doNext die Bestätigung ins Bild holt
  $('btn-next').setAttribute('aria-disabled', String(blocked));
```
`js/app.js:912-913` ersetzen:
```js
const doNext = () => {
  if (!canNext(game)) {
    // Weiter ist gesperrt: die Bestätigung der Ereigniskarte holen (im Querformat liegt sie oft außerhalb des Bildes)
    const done = $('btn-event-done');
    done.scrollIntoView({ block: 'center', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    done.focus({ preventScroll: true });
    return;
  }
```
`styles.css:404`: `body.night #btn-next:not(:disabled) {` → `body.night #btn-next:not(.locked) {`
`styles.css:406`: `#btn-next.locked:disabled {` → `#btn-next.locked {`

- [ ] **Schritt 5: Fokus am Spielende und Tasten auf summary**

`js/app.js:688-689` ersetzen:
```js
// Nach dem Rendern den Fokus auf den Hauptknopf setzen (Tastatur, Screenreader). Am Spielende auf die
// Sieger-Überschrift: Ein Enter oder OK auf „Zurück ins Spiel“ nähme das Ende sonst sofort zurück.
$('step-label').setAttribute('tabindex', '-1');
const focusMain = () => (game.ended ? $('step-label') : $('btn-next')).focus({ preventScroll: true });
```
`js/app.js:962-964` ersetzen:
```js
  if (t.closest?.('input, textarea, select, [contenteditable]')) return;
  const k = e.key;
  // fokussierter Knopf, Link oder Aufklapper (Spiritismus-Hilfe) reagiert selbst
  if ((k === ' ' || k === 'Enter') && t.closest?.('button, summary, a[href]')) return;
```

- [ ] **Schritt 6: Tests grün**

Run: `node --check js/app.js && for f in quickstart endings keys smoke controls; do node tests/e2e/$f.cjs http://localhost:8080/ || break; done && node tests/e2e/journeys.cjs http://localhost:8080/`
Expected: alle Zeilen `ok`, `werwolf smoke ok`, `werwolf controls ok`, 13 Journeys `ok`.

- [ ] **Schritt 7: Commit**

```bash
git add js/app.js styles.css tests/e2e/quickstart.cjs tests/e2e/endings.cjs tests/e2e/keys.cjs
git commit -m "Bedienung: Schnellstart-Info aktuell, Enter nach dem Ende ohne Wirkung, Hilfe per Taste, gesperrtes Weiter holt die Bestätigung

<Attribution>"
```

**Behebt:** PLAYTEST-06, PLAYTEST-04, REVIEW-06, PLAYTEST-05 (Funktion: Knopf reagiert, Bestätigung erreichbar. Das kompaktere Querformat-Layout gehört zum Layout-Abschnitt.)

---

### Task 4.14: Testdoku und npm-Skript

**Files:**
- Modify: `docs/tests.md`
- Modify: `package.json` (Skript `e2e`)

**Interfaces:**
- Consumes: alle E2E-Dateien aus 4.1, 4.5, 4.10, 4.12, 4.13
- Produces: `npm run e2e` führt alle Browser-Tests nacheinander aus

- [ ] **Schritt 1: package.json**

Skript `e2e` ersetzen:
```json
    "e2e": "for f in smoke journeys dead-cases endings rewind storage-matrix quickstart keys second-game; do node tests/e2e/$f.cjs http://localhost:8080/ || exit 1; done"
```

- [ ] **Schritt 2: docs/tests.md**

Die Zeile zu `npm run e2e` ersetzen durch:
```markdown
| `npm run e2e` | Browser: smoke, Spielverläufe und die Prüfungen unten (Server auf :8080 nötig, `npm run serve`) |
```
In der Tabelle „Spielverläufe“ nach Zeile `I Leistung` ergänzen:
```markdown
| J Tote Rollen | Chip beim Opfer abhaken: Seherin wird übersprungen; Hausregel im Menü an |
| K Titelbild | WebGL-Szene, Kamerafahrt, Rückfall ohne Effekte; Bewegung reduzieren überspringt die Fahrt (ohne Zeitmessung) |
| L Chronik | Schritte, Tod und Ereignis erfasst, Pause im Hintergrund, Anzeige im Menü und am Ende, übersteht Neuladen |
```
Danach einen neuen Abschnitt anfügen:
```markdown
## Weitere Browser-Prüfungen (`tests/e2e/*.cjs`)

Alle nutzen `tests/e2e/lib.cjs`: leerer Speicher je Test, alle Browser-Kontexte werden nach jedem Test geschlossen. Einzeln: `node tests/e2e/<datei>.cjs http://localhost:8080/ [Namensanfang]`.

| Datei | Prüft |
|---|---|
| `dead-cases.cjs` | Jäger am Opfer abhaken → „Jäger schießt“ bleibt; Haken im Sonderfall-Schritt → kein Sprung in die Nacht; Knöpfe folgen der Fall-Liste ohne Schrittwechsel (nur sichtbare Knöpfe) |
| `endings.cjs` | Siegerliste passend zu den Rollen; Enter nach dem Spielende nimmt es nicht zurück; Tod nach dem Ende verschiebt nichts |
| `rewind.cjs` | Von Nacht 3 bis zum ersten Schritt zurück (Klick, ←, Bild↑), exakt rückwärts |
| `storage-matrix.cjs` | Effekte-Wahl und „Bewegung reduzieren“ überstehen Neuladen; Namen beim Tippen gespeichert; leere Rollenwahl; Einrichtungs-Schritt „2.5“; Chronik nach Neuladen; zwei Tabs; Hinweis bei beschädigtem Spielstand |
| `quickstart.cjs` | Schnellstart-Info nach Wechsel der Spielart; doppelte Namen zählen nicht |
| `keys.cjs` | Enter auf der Spiritismus-Hilfe öffnet sie, statt weiterzuschalten; Tipp auf gesperrtes Weiter im Querformat holt die Bestätigung |
| `second-game.cjs` | Zweites Spiel in derselben Sitzung: Effekt-Ebene ohne SVG-Dorf darüber |
| `controls.cjs` | Tippflächen aller Bildschirme, Mond in 4 Größen (eigener Aufruf, nicht in `npm run e2e`) |

Unit-Tests ohne Browser: `tests/sw.test.js` prüft den fetch-Handler des Service Workers in einer Sandbox (waitUntil im Handler, Cache-Aktualisierung).
```

- [ ] **Schritt 3: Prüfen**

Run: `npm test && npm run e2e`
Expected: `# fail 0`, danach nur `ok`-Zeilen, `werwolf smoke ok`, Exit 0.

- [ ] **Schritt 4: Commit**

```bash
git add docs/tests.md package.json
git commit -m "Testdoku: Journeys J–L und neue Browser-Prüfungen, npm run e2e führt alle aus

<Attribution>"
```

**Behebt:** LOGIK-Testlücke (docs/tests.md listet nur A–I), PLAYTEST-15 (Doku zum Kontext-Schließen)

---

### Verworfen

| Befund / Vorschlag | Grund |
|---|---|
| LOGIK-08, Teil „Migrationskette `migrate[v]()` statt Verwerfen“ | YAGNI: `SCHEMA` ist 1, es gibt keine Migration. Das belegte Risiko (verschobener Index) behebt `stepId` in 4.8. Die Kette kommt mit der ersten Schemaänderung. |
| LOGIK-12, optionaler Vorschlag „Alle Werwölfe tot: Dorf gewinnt?“ | ausdrücklich optional und eine neue UI-Funktion, kein Fehler. Die Schein-Markierung selbst ist behoben (4.9). |
| LOGIK-01, Zusatz „`prev()` behandelt Rollen mit `deadAt > Zielrunde` als lebend“ | nicht nötig: `needsCase` nimmt `diedIn(id) >= round`, damit zeigt die Vorrunde ihre Fall-Knöpfe beim Zurückblättern ohne Sonderlogik in `prev()` (T5). |
| PLAYTEST-02, Fix-Vorschlag „keepStep behält den Schritt, solange er vorher existierte“ | ersetzt durch die Todesrunde (4.2). Der Sonderfall-Schritt fällt am Todestag gar nicht mehr weg, damit entfällt der Sprung an der Wurzel. |
| PLAYTEST-04, Zusatz „Zurück ins Spiel nur mit Rückfrage“ | nicht nötig: Der Fokus liegt nicht mehr auf dem Knopf, ein Klick bleibt rückgängig machbar. |
| PLAYTEST-05, Teil „Ereignis-Formular im Querformat kompakter setzen“ | Layout, gehört zum Abschnitt Layout/Design. Hier nur der Funktionsfehler. |
| Hypothesen LOGIK H1–H3, REVIEW H-1–H-3, PLAYTEST H-1–H-3 | nicht belegt. H1 (zwei Tabs) ist als REVIEW-09 belegt und in 4.12 behoben. |
| Fundstellen mit falschen Zeilen (keine Verwerfung, nur korrigiert) | REVIEW-05 nennt game.js:214–231, richtig sind 46–63 (keepStep/setDead). REVIEW-07 nennt flow.js:234/249–251/163, richtig sind 122–129/143–145/57. LOGIK-08/09 nennen storage.js:250–254, richtig sind 62–66. Die Ursachen stimmen jeweils. |

---

## Phase 5: Bedienung und Design

Diese Phase behebt die Befunde aus Kritik, Slop-Audit und Spieltest an der Spieloberfläche: Geheimnisse bleiben verdeckt, der Opfer-Schritt zeigt eine Frage über dem Falz, die Sonne liegt nie hinter Text, die Kerzen-Regel gilt auch nachts. Dazu kommen klare Labels und Layouts je Bildschirm.

**Spur UI, streng nacheinander.** Phase 6 folgt in derselben Spur. Start erst nach dem Merge von Phase 4 (Spur Logik), weil Phase 4 `js/flow.js` (Jäger-Fall, PLAYTEST-01) ändert und Task 5.2 auf dem Opfer-Schritt aufsetzt.

**Gemeinsam für alle Tasks**
- Server für die Browser-Prüfungen in einem eigenen Terminal: `python3 -m http.server 8080` (entspricht `npm run serve`).
- Browser-Prüfungen stehen in `tests/e2e/design.cjs` (Task 5.1 legt die Datei an, jeder weitere Task fügt eine Prüfung im Objekt `checks` vor der schließenden Zeile `};` ein). Aufruf einer Prüfung: `node tests/e2e/design.cjs http://localhost:8080/ <Name>`. Mit `SHOTS=<ordner>` legt das Skript Belegbilder ab.
- Vor jedem Commit muss `npm test` grün sein. `CACHE` in `sw.js` wird **nicht** hochgezählt.
- Zeilenangaben beziehen sich auf den Stand vor Phase 5. Frühere Tasks verschieben Zeilen. Die Stelle findet man über den zitierten Code.
- Jeder Task nennt den tragenden Impeccable-Befehl bzw. Skill. Er wird beim Umsetzen vor dem Code-Schritt geladen (`/impeccable <befehl>` bzw. Skill `no-ai-design-slop`).

### Tasks im Überblick

| Task | Titel | Behebt | Spur | parallelisierbar mit |
|---|---|---|---|---|
| 5.1 | Rollen lebender Spieler nicht auf der Bühne zeigen | CRIT-A-01 | UI | – (sequenziell) |
| 5.2 | Opfer-Schritt: eine Frage, eine Liste, über dem Falz | CRIT-A-02, CRIT-A-03, CRIT-A-04, SLOP-AUDIT-01, SLOP-GATE-05, PLAYTEST-03 | UI | – |
| 5.3 | Sonne nur an freier Stelle, sonst nur Morgenrot | CRIT-A-06, SLOP-GATE-01, SLOP-AUDIT-02, IMP-AUDIT-01 | UI | – |
| 5.4 | Kerzen-Regel: keine goldenen Auswahlflächen, Mond nachts gedämpft | CRIT-A-05, CRIT-A-17, SLOP-GATE-02, SLOP-GATE-03, SLOP-AUDIT-03, CRIT-B-01 | UI | – |
| 5.5 | Kopfzeile bricht nicht um | CRIT-A-08, SLOP-GATE-04, IMP-AUDIT-15 | UI | – |
| 5.6 | „Nochmal“ unten in Daumenreichweite, Hinweis bei gesperrten Schnellaktionen | CRIT-A-07, SLOP-GATE-20 | UI | – |
| 5.7 | Spielende und Dialoge: sichtbare Labels, eine Hauptaktion | CRIT-A-13, CRIT-A-14, CRIT-A-22, SLOP-GATE-06, SLOP-GATE-08, SLOP-GATE-15, SLOP-GATE-16, SLOP-GATE-18, SLOP-AUDIT-06, SLOP-AUDIT-10 | UI | – |
| 5.8 | „Tot“ sieht überall gleich aus, Hausregel verrät nichts | CRIT-A-09, CRIT-A-12, PLAYTEST-08 | UI | – |
| 5.9 | Icons: ein Symbol, eine Bedeutung; Abstand zum Text | SLOP-GATE-09, SLOP-GATE-10, SLOP-GATE-11, SLOP-AUDIT-05, SLOP-AUDIT-08, CRIT-A-18, CRIT-A-19, CRIT-A-23 | UI | – |
| 5.10 | Hilfe, README und DESIGN.md beschreiben die echte Oberfläche | CRIT-A-15, CRIT-A-21, PLAYTEST-09, IMP-AUDIT-03, IMP-AUDIT-16 (Doku), SLOP-AUDIT-13 (Doku) | UI + Doku | – |
| 5.11 | Layout je Bildschirm: Querformat-Menü, Tablet, Fallkarten, Medaillon, TV | CRIT-A-16, IMP-AUDIT-10, SLOP-GATE-21, SLOP-GATE-13, CRIT-A-10, SLOP-AUDIT-11, CRIT-A-30 | UI | – |
| 5.12 | Titel und Einrichtung: kein Leer-Scroll, Leiste bis zum Rand, Desktop zentriert | PLAYTEST-13, SLOP-AUDIT-12, SLOP-GATE-19, CRIT-A-24, SLOP-GATE-12 | UI | – |
| 5.13 | Token-Drift: Primärfarben, Chronik, Titel und Einrichtung | IMP-AUDIT-09, IMP-AUDIT-16 (CSS), SLOP-GATE-07, SLOP-GATE-17 | UI | – |
| 5.14 | Gestapelte Lichtschichten und Sprite-Preload entfernen | SLOP-AUDIT-07, CRIT-B-02, PLAYTEST-12, IMP-AUDIT-13, SLOP-AUDIT-13 (CSS) | UI | – |
| 5.15 | Kleinere Texte: Fall-Hinweise, Einrichtung, Chronik-Buchung, Begriffe | SLOP-GATE-14, SLOP-AUDIT-09, CRIT-A-25, CRIT-A-20 | UI | – |

---

### Task 5.1: Rollen lebender Spieler nicht auf der Bühne zeigen

**Impeccable:** `/impeccable harden` (Geheimhaltung als Randfall der Bühne).

**Befund geprüft:** `js/dashboard.js:129` setzt `note` für **jeden** Spieler mit Rolle. Beim „Opfer verkünden“ (alle Augen offen) steht unter „Ben“ also „Seherin“. Das stimmt.

**Files:**
- Modify: `js/dashboard.js:3-6` (Import `VILLAGER`), neue Funktion nach `chips()` (nach Zeile 31), `js/dashboard.js:129`
- Create: `tests/dashboard.test.js`
- Create: `tests/e2e/design.cjs`

**Interfaces:**
- Produces: `export function stageNote(g, p)` in `js/dashboard.js` → `string | null` (Rollenname nur bei toten Spielern mit echter Rolle).
- Produces: Prüf-Gerüst `tests/e2e/design.cjs` mit den Helfern `open(browser, { setup, viewport, ctx })`, `label(p)`, `advance(p)`, `toStep(p, name)`, `giveRoles(p, roles)`, `box(p, sel)`, `shot(p, name)`, `lum(p, sel, prop)`, `maxLum(p, clip)`, den Konstanten `STD`, `NAMES` und dem Objekt `checks`. Spätere Tasks verwenden genau diese Namen.

- [ ] **Schritt 1: Unit-Test schreiben**

`tests/dashboard.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../js/game.js';
import { setPlayers, setRole, setPlayerDead } from '../js/players.js';
import { stageNote } from '../js/dashboard.js';

const game = () => setRole(setRole(setPlayers(createGame('standard', ['werwolf', 'seherin', 'hexe']), ['Anna', 'Ben', 'Cem']), 'p2', 'seherin'), 'p3', 'dorf');

test('Bühne: Rolle lebender Spieler bleibt verdeckt', () => {
  const g = game();
  assert.equal(stageNote(g, g.players[1]), null);
  assert.equal(stageNote(g, g.players[0]), null); // keine Rolle
});

test('Bühne: Tote zeigen ihre Rolle, Dorfbewohner nie', () => {
  let g = setPlayerDead(game(), 'p2', true);
  assert.equal(stageNote(g, g.players[1]), 'Seherin');
  g = setPlayerDead(g, 'p3', true);
  assert.equal(stageNote(g, g.players[2]), null);
});
```

- [ ] **Schritt 2: Test laufen lassen, er schlägt fehl**

Run: `node --test tests/dashboard.test.js`
Expected: FAIL mit `SyntaxError: The requested module '../js/dashboard.js' does not provide an export named 'stageNote'`

- [ ] **Schritt 3: Browser-Prüfung anlegen**

`tests/e2e/design.cjs`:
```js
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
const shot = (p, name) => (out ? p.screenshot({ path: `${out}/${name}.png` }) : null);
// Relative Leuchtdichte (0–1) einer berechneten Farbe, z. B. lum(p, '#btn-next', 'backgroundColor')
const lum = (p, sel, prop) => p.$eval(sel, (el, k) => {
  const [r, g, b] = getComputedStyle(el)[k].match(/[\d.]+/g).map(Number).map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}, prop);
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
    ok(after.length === 1 && after[0] === 'Seherin', `Toter Ben ohne Rolle: ${after.join(', ')}`);
    await context.close();
    return { errors, info: 'Lebende ohne Rolle, Tote mit Rolle' };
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
```

- [ ] **Schritt 4: Browser-Prüfung zeigt den Befund**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A01`
Expected: `FAIL A01_rollen_verdeckt: Rollen lebender Spieler sichtbar: Werwölfe, Seherin, Hexe, Jäger, Amor`

- [ ] **Schritt 5: Implementierung**

In `js/dashboard.js` den Import um `VILLAGER` ergänzen:
```js
import {
  assignableRoles, alivePlayers, player, setRole, setPlayerDead, addPlayer, usePotion, protect, lastProtected,
  setMayor, toggleLover, toggleCharmed, grievingLover, mayorDead, undo, history, withPlayerFields, cleanName, VILLAGER,
} from './players.js';
```
Nach der Funktion `chips()` einfügen:
```js
// Unterzeile eines Spieler-Chips auf der Bühne: Die Bühne sehen alle mit offenen Augen,
// deshalb steht die Rolle nur bei Toten (deren Karte ist aufgedeckt).
export function stageNote(g, p) {
  if (!p.dead || !p.role || p.role === VILLAGER) return null;
  return assignableRoles(g).find((r) => r.id === p.role)?.name ?? null;
}
```
Zeile 129 ersetzen:
```js
          note: (p) => stageNote(g, p),
```

- [ ] **Schritt 6: Tests grün**

Run: `node --test tests/dashboard.test.js && node tests/e2e/design.cjs http://localhost:8080/ A01 && npm test`
Expected: `# pass 2`, `ok   A01_rollen_verdeckt: Lebende ohne Rolle, Tote mit Rolle`, `npm test` ohne `fail`.

- [ ] **Schritt 7: Commit**

```bash
git add js/dashboard.js tests/dashboard.test.js tests/e2e/design.cjs
git commit -m "Bühne: Rollen lebender Spieler bleiben verdeckt, nur Tote zeigen ihre Rolle" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** CRIT-A-01

---

### Task 5.2: Opfer-Schritt: eine Frage, eine Liste, über dem Falz

**Impeccable:** `/impeccable distill` (eine Abfrage statt zwei), `/impeccable layout` (liegende Karte, Reihenfolge), `/impeccable clarify` (eine Frage, ein Satzbau).

**Befunde geprüft:**
- Ohne Dashboard: `#dead-chips` steht nach `#cases` in der `.stage-text`. Die scrollt bei `overflow: hidden` der Bühne (`styles.css:367-371, 540`), die Frage liegt unter dem Falz (CRIT-A-02, PLAYTEST-03).
- Mit Dashboard: `renderDeadChips` (`js/app.js:740-754`) zeigt Rollen-Chips, `renderTrack` (`js/dashboard.js:126-131`) zusätzlich Spieler-Chips. Das sind zwei Fragen in zwei Schriftstilen (`.event-q` 1rem gegen `.track-q` 0,9rem/600, `styles.css:428, 453`) (CRIT-A-04, SLOP-AUDIT-01, SLOP-GATE-05).
- `pressed: (p) => p.dead` über **alle** Spieler: Tote aus früheren Runden stehen unter „heute Nacht gestorben?“ gedrückt (CRIT-A-03).
- Der Erzähltipp des Opfer-Schritts (bis 3 Sätze, `js/flow.js:31-35`) bleibt unverändert, weil `flow.js` zur Spur Logik gehört und `tests/flow.test.js:118-119` seinen Inhalt prüft. Er rückt per CSS hinter die Abfrage.

**Files:**
- Modify: `js/dashboard.js` (neue Funktion nach `stageNote`, Zeilen 126-131)
- Modify: `js/app.js:624-625` (Reihenfolge), `js/app.js:740-754` (`renderDeadChips`)
- Modify: `index.html:146-150` (`#dead-chips` und `#track-panel` vor `#cases`)
- Modify: `styles.css:428` (`.event-q`), `styles.css:453` (`.track-q`), neue Regel nach `styles.css:541`
- Test: `tests/dashboard.test.js`, `tests/e2e/design.cjs`

**Interfaces:**
- Consumes: `stageNote(g, p)` aus Task 5.1.
- Produces: `export function victimChoices(g)` in `js/dashboard.js` → Spieler-Array (Lebende plus Spieler, die in `g.round` gestorben sind, in Spielerreihenfolge).
- Produces: Auf dem Opfer-Schritt setzt `renderDeadChips` `body.track`, wenn Rollen-Chips sichtbar sind. Alle bestehenden Regeln für die liegende Karte (`body.track …`) greifen dann.

- [ ] **Schritt 1: Unit-Test ergänzen**

An `tests/dashboard.test.js` anhängen (Import oben um `victimChoices` erweitern: `import { stageNote, victimChoices } from '../js/dashboard.js';`):
```js
test('Opfer-Auswahl: Lebende und in dieser Runde Gestorbene, keine alten Toten', () => {
  let g = setPlayers(createGame('standard', ['werwolf', 'seherin']), ['Anna', 'Ben', 'Cem']);
  g = setPlayerDead(g, 'p1', true); // Runde 1
  assert.deepEqual(victimChoices(g).map((p) => p.name), ['Anna', 'Ben', 'Cem']);
  g = { ...g, round: 2 };
  assert.deepEqual(victimChoices(g).map((p) => p.name), ['Ben', 'Cem']);
  g = setPlayerDead(g, 'p2', true); // Runde 2: bleibt sichtbar, damit man den Haken zurücknehmen kann
  assert.deepEqual(victimChoices(g).map((p) => p.name), ['Ben', 'Cem']);
});
```

- [ ] **Schritt 2: Test schlägt fehl**

Run: `node --test tests/dashboard.test.js`
Expected: FAIL mit `does not provide an export named 'victimChoices'`

- [ ] **Schritt 3: Browser-Prüfung ergänzen**

In `tests/e2e/design.cjs` im Objekt `checks` einfügen:
```js
  // CRIT-A-02/03/04, SLOP-AUDIT-01, SLOP-GATE-05, PLAYTEST-03: eine Frage, erste Chip-Reihe über „Weiter“, keine alten Toten
  async A02_opfer_eine_frage(browser) {
    const infos = [];
    for (const viewport of [{ width: 390, height: 844 }, { width: 360, height: 640 }]) {
      // ohne Dashboard: Rollen-Chips
      const a = await open(browser, { viewport, setup: { mode: 'standard', chosen: { standard: STD } } });
      await a.page.click('#btn-quick');
      await toStep(a.page, 'Opfer verkünden');
      await shot(a.page, `a02-basis-${viewport.width}`);
      const chipA = await box(a.page, '#dead-chips .chip');
      const ctrlA = await box(a.page, '#controls');
      ok(chipA && chipA.y + chipA.height <= ctrlA.y, `${viewport.width}px ohne Dashboard: Chips unter dem Falz (${Math.round(chipA?.y)} > ${Math.round(ctrlA.y)})`);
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
      await b.context.close();
      infos.push(`${viewport.width}px ok`);
    }
    return { errors: [], info: infos.join(', ') };
  },
```

- [ ] **Schritt 4: Prüfung zeigt den Befund**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A02`
Expected: `FAIL A02_opfer_eine_frage: 390px ohne Dashboard: Chips unter dem Falz (…)` (der genaue Pixelwert hängt vom Gerät ab)

- [ ] **Schritt 5: Implementierung `js/dashboard.js`**

Nach `stageNote` einfügen:
```js
// Wer steht unter „Wer ist heute Nacht gestorben?“ bzw. „Wer wurde verurteilt?“:
// alle Lebenden und alle, die in dieser Runde gestorben sind (ihr Haken lässt sich so zurücknehmen).
// Wer früher starb, war in einem Verlaufs-Eintrag dieser Runde schon tot und fällt heraus.
export function victimChoices(g) {
  const w = withPlayerFields(g);
  const fresh = new Set();
  for (const e of w.log) {
    if (e.round !== g.round || !e.before?.players) continue;
    for (const p of e.before.players) if (!p.dead) fresh.add(p.id);
  }
  return w.players.filter((p) => !p.dead || fresh.has(p.id));
}
```
Zeilen 126-131 ersetzen:
```js
      if (has() && (step.id === 'opfer' || step.id === 'abstimmung')) {
        parts.push(el('p', { class: 'track-q' }, step.id === 'opfer' ? 'Wer ist heute Nacht gestorben?' : 'Wer wurde verurteilt?'), chips(victimChoices(g), {
          pressed: (p) => p.dead,
          note: (p) => stageNote(g, p),
          onPick: (p) => go(setPlayerDead(getGame(), p.id, !p.dead)),
        }));
      }
```

- [ ] **Schritt 6: Implementierung `js/app.js`**

In `render()` die beiden Zeilen tauschen (Stand vorher `renderDeadChips(step);` / `dash.renderTrack(step);`):
```js
  dash.renderTrack(step);
  renderDeadChips(step); // nach dem Dashboard: setzt bei sichtbarer Abfrage ebenfalls die liegende Karte
```
`renderDeadChips` ersetzen:
```js
function renderDeadChips(step) {
  const box = $('dead-chips');
  const roles = roleState();
  // Haben Spieler Rollen, fragt die Spielerliste des Dashboards; Rollen-Chips wären dieselbe Frage zweimal
  const byPlayers = dash.enabled && withPlayerFields(game).players.some((p) => p.role);
  box.hidden = !step || step.id !== 'opfer' || roles.length === 0 || byPlayers;
  if (box.hidden) return;
  document.body.classList.add('track'); // Abfrage auf der Bühne: liegende Karte, Frage über dem Falz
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

- [ ] **Schritt 7: Implementierung `index.html` und `styles.css`**

In `index.html` innerhalb von `.stage-text` den Block `#dead-chips` und die Zeile `<div id="track-panel" hidden></div>` direkt hinter `<div id="step-muted" role="status" hidden></div>` verschieben (vor `<div id="cases" hidden></div>`). Die Frage bekommt dieselbe Klasse wie die Dashboard-Frage:
```html
        <div id="step-muted" role="status" hidden></div>
        <div id="dead-chips" class="dead-chips" hidden>
          <p class="track-q">Wer ist heute Nacht gestorben?</p>
          <div class="chips" role="group" aria-label="Tote Rollen abhaken"></div>
        </div>
        <div id="track-panel" hidden></div>
        <div id="cases" hidden></div>
```
(Die alte Zeile `<div id="track-panel" hidden></div>` hinter `#event-panel` entfällt.)

In `styles.css` Zeile 453 ersetzen. Beide Fragen werden gleich gesetzt:
```css
.track-q, .event-q { margin: 0; color: var(--text); font-size: var(--text-m); font-weight: 600; }
```
Zeile 428 (`.event-q { … }`) löschen. Nach Zeile 541 (`body.optional #play .stage .stage-text, …`) einfügen:
```css
/* Abfrage-Schritt: erst die Frage, dann Tipp und Vorschau */
body.track #step-cue { order: 1; }
body.track #up-next { order: 2; }
```

- [ ] **Schritt 8: Bestehende Browser-Tests anpassen**

`tests/e2e/journeys.cjs` J_dead_chips und L_chronicle klicken `#dead-chips button[data-role="seherin"]` ohne Dashboard. Das bleibt gültig, es ist keine Änderung nötig.

- [ ] **Schritt 9: Tests grün**

Run: `node --test tests/dashboard.test.js && node tests/e2e/design.cjs http://localhost:8080/ A0 && npm test && node tests/e2e/journeys.cjs http://localhost:8080/ J`
Expected: `# pass 3`; `ok   A01_…`, `ok   A02_opfer_eine_frage: 390px ok, 360px ok`; `ok   J_dead_chips: …`

- [ ] **Schritt 10: Commit**

```bash
git add js/dashboard.js js/app.js index.html styles.css tests/dashboard.test.js tests/e2e/design.cjs
git commit -m "Opfer-Schritt: eine Frage, eine Liste über dem Falz, alte Tote nicht mehr auswählbar" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** CRIT-A-02, CRIT-A-03, CRIT-A-04, SLOP-AUDIT-01, SLOP-GATE-05, PLAYTEST-03

---

### Task 5.3: Sonne nur an freier Stelle, sonst nur Morgenrot

**Impeccable:** `/impeccable layout` (Komposition: Licht nie unter Inhalt), danach `/impeccable polish`. Das ist kein Kontrast-Task: Die Scheibe wird wie der Mond als Fläche gegen die Inhalte geprüft.

**Befund geprüft:** `js/fx.js:294-296` prüft nur zwei Punkte mit Radius 1 px bei 60 % und 72 % Höhe. Die Scheibe sitzt aber laut Shader (`js/title-scene.js:316`, Mitte y = −0,1 + (0,3·uScale + 0,16)·uDawn, Radius 0,055) in Horizonthöhe, also unter „Als Nächstes“, den Chips und „Weiter“. Das stimmt.

**Files:**
- Modify: `js/fx.js` (neue exportierte Funktion `sunSpot` nach `arcTarget`, Zeilen 294-296 in `placeMoon()`, `build()`-Uniforms neben `uSunX`)
- Modify: `js/title-scene.js:90` (Uniform), `:319-322` (Sonnen-Shader)
- Create: `tests/fx.test.js`
- Test: `tests/e2e/design.cjs`

**Interfaces:**
- Produces: `export function sunSpot(rects, w, h, scale)` → `{ x: number, disc: boolean }`. `x` in Szenenkoordinaten (ab Bildmitte, in Bildhöhen), `disc` false heißt: keine Scheibe, keine Strahlen, kein Hof, nur Morgenrot am Horizont.
- Produces: Uniform `uSunDisc` (0/1) im Himmels-Material der Effekt-Ebene.

- [ ] **Schritt 1: Unit-Test schreiben**

`tests/fx.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sunSpot, gameScale } from '../js/fx.js';

const sunY = (h, s) => h * (1 - (0.06 + 0.3 * s)); // Mitte der Scheibe in CSS-Pixeln bei voller Dämmerung

test('Sonne: ohne Inhalte rechts mit Scheibe', () => {
  const w = 390, h = 844;
  assert.deepEqual(sunSpot([], w, h, gameScale(w, h)), { x: (0.86 - 0.5) * (w / h), disc: true });
});

test('Sonne: weicht Inhalten in Horizonthöhe aus', () => {
  const w = 390, h = 844, s = gameScale(w, h), y = sunY(h, s);
  const r = sunSpot([{ left: 200, right: 390, top: y - 20, bottom: y + 20 }], w, h, s);
  assert.equal(r.disc, true);
  assert.ok(r.x < 0, `x=${r.x} liegt nicht links`);
});

test('Sonne: kein freier Platz → nur Morgenrot, keine Scheibe', () => {
  const w = 390, h = 844, s = gameScale(w, h), y = sunY(h, s);
  assert.equal(sunSpot([{ left: 0, right: w, top: y - 10, bottom: y + 10 }], w, h, s).disc, false);
});
```

- [ ] **Schritt 2: Test schlägt fehl**

Run: `node --test tests/fx.test.js`
Expected: FAIL mit `does not provide an export named 'sunSpot'`

- [ ] **Schritt 3: Browser-Prüfung ergänzen**

In `checks` einfügen:
```js
  // CRIT-A-06, SLOP-GATE-01, SLOP-AUDIT-02, IMP-AUDIT-01: Sonnenscheibe samt Hof berührt keinen Inhalt
  async A06_sonne_frei(browser) {
    const infos = [];
    for (const viewport of [{ width: 390, height: 844 }, { width: 360, height: 640 }, { width: 1920, height: 1080 }]) {
      const { context, page: p, errors } = await open(browser, { viewport, setup: { fx: 'voll', mode: 'standard', chosen: { standard: STD } } });
      await p.click('#btn-quick');
      await toStep(p, 'Opfer verkünden');
      await p.waitForTimeout(5000); // Tag-Übergang (TIMING.day 4,4 s)
      const r = await p.evaluate(() => {
        const fx = window.__fx;
        const u = fx.skyMat.uniforms;
        const w = innerWidth, h = innerHeight;
        const x = w / 2 + u.uSunX.value * h;
        const y = h * (1 - (0.06 + 0.3 * u.uScale.value));
        const rad = 0.055 * h * 1.8;
        const disc = u.uSunDisc ? u.uSunDisc.value : 1;
        const hits = fx.obstacles().filter((b) => {
          const dx = Math.max(b.left - x, 0, x - b.right), dy = Math.max(b.top - y, 0, y - b.bottom);
          return dx * dx + dy * dy <= rad * rad;
        }).length;
        return { disc, hits, x: Math.round(x), y: Math.round(y) };
      });
      await shot(p, `a06-sonne-${viewport.width}`);
      await context.close();
      if (errors.length) return { errors, info: '' };
      ok(r.disc === 0 || r.hits === 0, `${viewport.width}px: Sonnenscheibe bei ${r.x},${r.y} berührt ${r.hits} Inhalte`);
      infos.push(`${viewport.width}px ${r.disc ? `frei bei ${r.x},${r.y}` : 'nur Morgenrot'}`);
    }
    return { errors: [], info: infos.join(', ') };
  },
```

- [ ] **Schritt 4: Prüfung zeigt den Befund**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A06`
Expected: `FAIL A06_sonne_frei: 390px: Sonnenscheibe bei …,… berührt … Inhalte`

- [ ] **Schritt 5: Implementierung `js/fx.js`**

Nach `arcTarget` einfügen:
```js
// Sonne: Scheibe nur dort, wo sie samt hellem Hof keinen Inhalt berührt (Rechtecke in CSS-Pixeln).
// Mitte bei voller Dämmerung in Szenenhöhe -0,1 + 0,3·scale + 0,16 (title-scene.js), Radius 0,055 Bildhöhen.
// Ohne freie Stelle: keine Scheibe, nur Morgenrot am Horizont (DESIGN.md: hinter Text nur dunkler Himmel).
export function sunSpot(rects, w, h, scale) {
  const y = h * (1 - (0.06 + 0.3 * scale));
  const r = 0.055 * h * 1.8;
  const clear = (x) => rects.every((b) => {
    const dx = Math.max(b.left - x, 0, x - b.right), dy = Math.max(b.top - y, 0, y - b.bottom);
    return dx * dx + dy * dy > r * r;
  });
  const f = [0.86, 0.14, 0.7, 0.3, 0.5].find((k) => clear(k * w));
  return { x: ((f ?? 0.86) - 0.5) * (w / h), disc: f !== undefined };
}
```
In `placeMoon()` die letzten drei Zeilen (Kommentar „Sonne: …“, `const sx = …`, `this.skyMat.uniforms.uSunX.value = …`) ersetzen:
```js
    // Sonne: Scheibe nur an einer Stelle, an der sie samt Hof keinen Inhalt berührt; sonst nur Morgenrot
    const sun = sunSpot(rects, w, h, gameScale(w, h));
    this.skyMat.uniforms.uSunX.value = sun.x;
    this.skyMat.uniforms.uSunDisc.value = sun.disc ? 1 : 0;
```
In `build()` im `uniforms`-Objekt des Himmels direkt hinter `uSunX: { value: 0.4 },` einfügen: `uSunDisc: { value: 1 },`

- [ ] **Schritt 6: Implementierung `js/title-scene.js`**

Zeile 90 ersetzen:
```glsl
uniform float uScale, uNight, uDawn, uSunX, uSunDisc, uMoonA, uMoonSet, uDisc, uPhase, uMist, uRain, uRainLines, uGloom, uShift, uDark, uTintAmt;
```
Zeilen 319-322 ersetzen:
```glsl
    float sunRays = smoothstep(0.5, 1.0, noise(vec2(sang * 9.0, uTime * 0.05))) * exp(-sl * 3.2) * uSunDisc; // Strahlen nur mit freier Scheibe
    float sunHalo = (exp(-sl * 9.0) * 0.55 + exp(-sl * 2.6) * 0.22) * uSunDisc;
    float glow = exp(-max(s.y, 0.0) / 0.3) * (0.55 + 0.45 * exp(-abs(s.x - sunC.x) * 1.4));
    col += vec3(0.62, 0.3, 0.16) * (glow * 0.45 + sunRays * 0.22 + sunHalo) * uDawn;
    col = mix(col, vec3(0.98, 0.78, 0.52), fill(sl - 0.055, px * 1.5) * uDawn * 0.9 * uSunDisc);
```
(Die Titelszene setzt `uSunDisc` nicht. Der Zweig liegt nur unter `#ifdef GAME`, deshalb ist das ohne Wirkung.)

- [ ] **Schritt 7: Tests grün**

Run: `node --test tests/fx.test.js && node tests/e2e/design.cjs http://localhost:8080/ A06 && npm test && node tests/e2e/controls.cjs http://localhost:8080/`
Expected: `# pass 3`; `ok   A06_sonne_frei: 390px …, 360px …, 1920px …`; Mond-Prüfung in `controls.cjs` weiter ohne `FAIL`.

- [ ] **Schritt 8: Commit**

```bash
git add js/fx.js js/title-scene.js tests/fx.test.js tests/e2e/design.cjs
git commit -m "Effekt-Ebene: Sonnenscheibe nur an freier Stelle, sonst nur Morgenrot" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** CRIT-A-06, SLOP-GATE-01, SLOP-AUDIT-02, IMP-AUDIT-01

---

### Task 5.4: Kerzen-Regel: keine goldenen Auswahlflächen, Mond nachts gedämpft

**Impeccable:** `/impeccable quieter`, Skill `no-ai-design-slop` (farbiger Außenschein).

**Befunde geprüft:**
- `styles.css:246` (`.seg … on`), `:345` (Schalter), `:457` (`.chip[aria-pressed=true]`): volle Akzentfläche. Nachts ist `--accent` #bf9446 heller als der gedimmte Hauptknopf #2d2412 (CRIT-A-05, SLOP-GATE-02, SLOP-AUDIT-03).
- `styles.css:232`: `box-shadow: 0 0 28px var(--accent-glow)` um die gewählte Spielart (CRIT-B-01, SLOP-GATE-02).
- Trank „verbraucht“ (`js/dashboard.js:91-98`) nutzt denselben gedrückten Stil wie „aktiv“ (SLOP-AUDIT-03).
- Spiel-Mond `js/title-scene.js:344` (`moonCol` 0,93/0,89/0,79) ohne Nacht-Dämpfung im GAME-Zweig: Pixel bis (231,221,197) liegen über dem Nachttext #c4b9a2 (SLOP-GATE-03, CRIT-A-17).

**Files:**
- Modify: `styles.css:232`, `:246`, `:345-346`, `:457-458`, neue Regel nach `:458`
- Modify: `js/title-scene.js` (GAME-Zweig nach der Blutmond-Zeile, ca. `:352`)
- Test: `tests/e2e/design.cjs`

**Interfaces:**
- Consumes: Helfer `lum`, `maxLum` aus Task 5.1.
- Produces: Gewählt heißt überall: getönte Fläche (18 % Akzent), 2 px Akzentrand, Text in `--text`. Verbrauchter Trank heißt gestrichelt, gedimmt, durchgestrichen.

- [ ] **Schritt 1: Browser-Prüfung ergänzen**

```js
  // CRIT-A-05, SLOP-GATE-02, SLOP-AUDIT-03, CRIT-B-01: nachts leuchtet keine Auswahl; kein Goldschein um die Spielart
  async A05_kerzen_nachts(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD }, dashboard: true, names: NAMES, started: false } });
    await p.click('#btn-setup');
    const glow = await p.$eval('#modes button.on', (b) => getComputedStyle(b).boxShadow);
    ok(!/28px/.test(glow), `Goldschein um gewählte Spielart: ${glow}`);
    await p.goto(url);
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('werwolf-setup')); s.started = true; localStorage.setItem('werwolf-setup', JSON.stringify(s)); });
    await p.reload();
    await p.click('#btn-quick');
    await toStep(p, 'Hexe');
    await p.click('#track-panel .potion >> nth=0');
    const potion = await p.$eval('#track-panel .potion[aria-pressed="true"]', (b) => getComputedStyle(b).textDecorationLine);
    ok(potion.includes('line-through'), `verbrauchter Trank sieht aktiv aus (${potion})`);
    await p.click('#btn-menu');
    const seg = await lum(p, '#fx-quality [aria-pressed="true"]', 'backgroundColor');
    const sw = await lum(p, '#cues-toggle', 'backgroundColor');
    await shot(p, 'a05-menu-nacht');
    ok(seg < 0.05 && sw < 0.05, `nachts helle Auswahl: Segment ${seg.toFixed(3)}, Schalter ${sw.toFixed(3)} (Ziel < 0,05)`);
    await context.close();
    return { errors, info: `Segment ${seg.toFixed(3)}, Schalter ${sw.toFixed(3)}` };
  },
  // SLOP-GATE-03, CRIT-A-17: der Spiel-Mond ist nachts nicht heller als der Nachttext (#c4b9a2 ≈ 186)
  async A17_mond_gedaempft(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { fx: 'voll', mode: 'standard', chosen: { standard: STD } } });
    await p.click('#btn-quick');
    await toStep(p, 'Seherin');
    await p.waitForTimeout(4000);
    const m = await p.evaluate(() => window.__fx.moon);
    if (!m?.disc) { await context.close(); return { errors, info: 'keine Mondscheibe (kein Platz)' }; }
    const v = await maxLum(p, { x: Math.max(0, m.x - m.r), y: Math.max(0, m.y - m.r), width: 2 * m.r, height: 2 * m.r });
    await context.close();
    ok(v < 186, `Mond hellster Punkt ${v.toFixed(0)} ≥ Nachttext 186`);
    return { errors, info: `Mond max ${v.toFixed(0)}` };
  },
```

- [ ] **Schritt 2: Prüfung zeigt den Befund**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A05 ; node tests/e2e/design.cjs http://localhost:8080/ A17`
Expected: `FAIL A05_kerzen_nachts: Goldschein um gewählte Spielart: rgba(226, 180, 90, 0.14) 0px 0px 28px 0px` und `FAIL A17_mond_gedaempft: Mond hellster Punkt 2xx ≥ Nachttext 186`

- [ ] **Schritt 3: Implementierung `styles.css`**

Zeile 232 ersetzen (Schein entfällt, Rand und Tönung tragen die Auswahl):
```css
.mode-cards button.on { border: 2px solid var(--accent); background: color-mix(in srgb, var(--accent) 12%, var(--panel)); }
```
Zeile 246 ersetzen:
```css
/* Gewählt: getönte Fläche und Akzentrand statt voller Goldfläche (Kerzen-Regel: nur der Hauptknopf leuchtet) */
.seg button.on, .seg button[aria-pressed="true"] { background: color-mix(in srgb, var(--accent) 18%, var(--panel)); border: var(--border-w-strong) solid var(--accent); color: var(--text); font-weight: 700; }
```
Zeilen 345-346 ersetzen:
```css
.switch input[type="checkbox"]:checked { background: color-mix(in srgb, var(--accent) 18%, var(--panel)); border-color: var(--accent); }
.switch input[type="checkbox"]:checked::before { translate: 20px 0; background: var(--accent); }
```
Zeilen 457-458 ersetzen und danach die Trank-Regel einfügen:
```css
.chip[aria-pressed="true"] { background: color-mix(in srgb, var(--accent) 18%, var(--panel)); border: var(--border-w-strong) solid var(--accent); color: var(--text); font-weight: 700; }
.chip[aria-pressed="true"] small { color: var(--text); }
/* Trank verbraucht: weg ist weg (gestrichelt, gedimmt), nicht „aktiv“ */
.chip.potion[aria-pressed="true"] { background: transparent; border: var(--border-w) dashed var(--line); color: var(--muted); text-decoration: line-through; font-weight: 400; }
.chip.potion[aria-pressed="true"] small { color: var(--muted); }
```

- [ ] **Schritt 4: Implementierung `js/title-scene.js`**

Im GAME-Zweig direkt hinter der Zeile `moonCol = mix(moonCol, moonCol * uTint * 1.6, uTintAmt * 0.6); // Blutmond …` einfügen:
```glsl
  moonCol *= mix(1.0, 0.78, uNight); // Kerzen-Regel: nachts ist der Mond nicht heller als der gedimmte Text
```

- [ ] **Schritt 5: Tests grün**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A05 && node tests/e2e/design.cjs http://localhost:8080/ A17 && npm test && node tests/e2e/smoke.cjs http://localhost:8080/`
Expected: `ok   A05_kerzen_nachts: Segment 0.0xx, Schalter 0.0xx`, `ok   A17_mond_gedaempft: Mond max 1xx` (bzw. „keine Mondscheibe“), Smoke grün.

- [ ] **Schritt 6: Commit**

```bash
git add styles.css js/title-scene.js tests/e2e/design.cjs
git commit -m "Kerzen-Regel: Auswahl getönt statt golden, verbrauchter Trank gedimmt, Mond nachts gedämpft" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** CRIT-A-05, CRIT-A-17, SLOP-GATE-02, SLOP-GATE-03, SLOP-AUDIT-03, CRIT-B-01

---

### Task 5.5: Kopfzeile bricht nicht um

**Impeccable:** `/impeccable layout`.

**Befund geprüft:** `#events-badge` hat kein `white-space: nowrap` (`styles.css:425`). „1 Ereignis aktiv“ bricht bei 390 px dreizeilig um, der Kopf wächst von 76 auf 90 px, die Karte springt. `#mode-badge` (`styles.css:357`) schrumpft dabei auf „·…“.

**Files:**
- Modify: `styles.css:425`, neue Regel nach `:358`
- Modify: `js/app.js:508` (`renderEventsBadge`)
- Modify: `tests/e2e/smoke.cjs:131` (Text der Anzeige)
- Test: `tests/e2e/design.cjs`

**Interfaces:**
- Produces: Anzeige-Text `1 Ereignis` / `n Ereignisse`. Unter 700 px Breite entfällt „· Neumond“, solange die Ereignis-Anzeige sichtbar ist.

- [ ] **Schritt 1: Browser-Prüfung ergänzen**

```js
  // CRIT-A-08, SLOP-GATE-04, IMP-AUDIT-15: Kopfzeile bleibt einzeilig, auch mit aktivem Ereignis
  async A08_kopfzeile(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'neumond' } });
    await p.click('#btn-quick');
    const before = (await box(p, '.playbar-top')).height;
    await toStep(p, 'Ereignis ziehen');
    await p.click('#event-kind button[data-kind="dauerhaft"]');
    await p.click('#btn-event-done');
    await p.click('#btn-next');
    await shot(p, 'a08-kopf');
    const after = (await box(p, '.playbar-top')).height;
    const cut = await p.$eval('#mode-badge', (b) => getComputedStyle(b).display !== 'none' && b.scrollWidth > b.clientWidth + 1);
    await context.close();
    ok(after <= before + 1, `Kopfzeile wächst von ${before} auf ${after} px`);
    ok(!cut, 'Spielart abgeschnitten („·…“)');
    return { errors, info: `Kopf ${before} → ${after} px` };
  },
```

- [ ] **Schritt 2: Prüfung zeigt den Befund**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A08`
Expected: `FAIL A08_kopfzeile: Kopfzeile wächst von … auf … px`

- [ ] **Schritt 3: Implementierung**

`styles.css:425` ersetzen:
```css
#events-badge { min-height: var(--tap); padding: 0 var(--space-2); font-size: var(--text-s); color: var(--accent); white-space: nowrap; }
```
Nach Zeile 358 (`#mode-badge::before { … }`) einfügen:
```css
/* Handy: mit aktivem Ereignis ist kein Platz für die Spielart; die Ereignis-Anzeige zeigt Neumond ohnehin an */
@media (max-width: 699px) { .playbar-top:has(#events-badge:not([hidden])) #mode-badge { display: none; } }
```
`js/app.js:508` ersetzen:
```js
  badge.textContent = active.length === 1 ? '1 Ereignis' : `${active.length} Ereignisse`;
```
`tests/e2e/smoke.cjs:131` ersetzen:
```js
  expect(await text('#events-badge'), '1 Ereignis', 'Ereignis-Anzeige');
```

- [ ] **Schritt 4: Tests grün**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A08 && npm test && node tests/e2e/smoke.cjs http://localhost:8080/`
Expected: `ok   A08_kopfzeile: Kopf 5x → 5x px`, Smoke grün.

- [ ] **Schritt 5: Commit**

```bash
git add styles.css js/app.js tests/e2e/smoke.cjs tests/e2e/design.cjs
git commit -m "Kopfzeile bleibt einzeilig: Ereignis-Anzeige kurz und ohne Umbruch, Spielart weicht" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** CRIT-A-08, SLOP-GATE-04, IMP-AUDIT-15

---

### Task 5.6: „Nochmal“ unten in Daumenreichweite, Hinweis bei gesperrten Schnellaktionen

**Impeccable:** `/impeccable layout`, für den Hinweistext `/impeccable clarify`.

**Befunde geprüft:** „Nochmal“ gibt es nur im Menü (`index.html:250`). Der Stumm-Hinweis sagt aber „tippe auf ‚Nochmal‘“ (`js/app.js:388`), der Weg dorthin braucht zwei Tipps (CRIT-A-07). Auf „Was ist heute passiert?“ sind beide Schnellaktionen ohne Erklärung ausgegraut (`js/app.js:634-637`, SLOP-GATE-20).

**Files:**
- Modify: `index.html:180-183` (`#controls`), `index.html:249-252` (Hinweis unter den Schnellaktionen)
- Modify: `js/app.js:634` (Sperre), `:594` (Spielende), Listener nach `:913`
- Modify: `styles.css` (nach `:400`)
- Test: `tests/e2e/design.cjs`

**Interfaces:**
- Produces: Knopf `#btn-replay` (rund, `aria-label="Nochmal"`, Symbol `i-repeat`) rechts neben Weiter. Er ruft dasselbe `doRepeat()` wie Taste R und `#btn-repeat`. Hinweis `#quick-note` im Menü.

- [ ] **Schritt 1: Browser-Prüfung ergänzen**

```js
  // CRIT-A-07, SLOP-GATE-20: Nochmal unten erreichbar; gesperrte Schnellaktionen erklärt
  async A07_nochmal_unten(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD } } });
    await p.click('#btn-quick');
    ok(await p.isVisible('#btn-replay'), 'kein Nochmal-Knopf unten');
    const b = await box(p, '#btn-replay');
    ok(b.y > 844 * 0.75, `Nochmal nicht in Daumenreichweite (y=${Math.round(b.y)})`);
    const before = await label(p);
    await p.click('#btn-replay');
    ok((await label(p)) === before, 'Nochmal wechselt den Schritt');
    await toStep(p, 'Was ist heute passiert?');
    ok(await p.isDisabled('#btn-replay'), 'Nochmal auf dem Sonderfall-Schritt nicht gesperrt');
    await p.click('#btn-menu');
    ok(await p.isVisible('#quick-note'), 'gesperrte Schnellaktionen ohne Hinweis');
    await shot(p, 'a07-menu-sonderfall');
    await context.close();
    return { errors, info: `Nochmal bei y=${Math.round(b.y)}` };
  },
```

- [ ] **Schritt 2: Prüfung zeigt den Befund**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A07`
Expected: `FAIL A07_nochmal_unten: kein Nochmal-Knopf unten`

- [ ] **Schritt 3: Implementierung `index.html`**

`#controls` ersetzen:
```html
    <footer id="controls">
      <button id="btn-prev" class="round-btn" aria-label="Zurück"><svg class="art" aria-hidden="true" focusable="false"><use href="icons/sprite.svg#i-back"/></svg></button>
      <button id="btn-next" class="primary"><span class="next-label">Weiter</span> <svg class="art next" aria-hidden="true" focusable="false"><use href="icons/sprite.svg#i-next"/></svg><span class="lock-label"><svg class="art" aria-hidden="true" focusable="false"><use href="icons/sprite.svg#i-lock"/></svg> Erst Karte bestätigen</span></button>
      <button id="btn-replay" class="round-btn" aria-label="Nochmal"><svg class="art" aria-hidden="true" focusable="false"><use href="icons/sprite.svg#i-repeat"/></svg></button>
    </footer>
```
Direkt nach `<div class="quick grid2"> … </div>` (Schnellaktionen) einfügen:
```html
      <p class="note" id="quick-note" hidden>Hier spielen die Fall-Knöpfe den Ton.</p>
```

- [ ] **Schritt 4: Implementierung `js/app.js`**

Zeile 634 ersetzen:
```js
  $('btn-repeat').disabled = $('btn-replay').disabled = step.optional;
  $('quick-note').hidden = !step.optional;
```
Im Spielende-Zweig (Zeile 594, `if (locked) { $('btn-repeat').disabled = false; … }`) ersetzen:
```js
  if (locked) { $('btn-repeat').disabled = false; $('btn-skip').disabled = true; $('dead-chips').hidden = true; $('quick-note').hidden = true; }
```
Nach `$('btn-prev').addEventListener('click', doPrev);` einfügen:
```js
$('btn-replay').addEventListener('click', doRepeat);
```

- [ ] **Schritt 5: Implementierung `styles.css`**

Nach Zeile 400 (`.round-btn:disabled { … }`) einfügen:
```css
/* Drei Knöpfe unten: Zurück · Weiter · Nochmal (Weiter bleibt der breite Hauptknopf) */
#controls { gap: var(--space-2); }
```

- [ ] **Schritt 6: Tests grün**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A07 && npm test && node tests/e2e/controls.cjs http://localhost:8080/`
Expected: `ok   A07_nochmal_unten: Nochmal bei y=7xx`; `controls.cjs` meldet keine zu kleinen Tippflächen und keinen verdeckten Mond.

- [ ] **Schritt 7: Commit**

```bash
git add index.html js/app.js styles.css tests/e2e/design.cjs
git commit -m "Nochmal als runder Knopf neben Weiter, Hinweis bei gesperrten Schnellaktionen" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** CRIT-A-07, SLOP-GATE-20

---

### Task 5.7: Spielende und Dialoge: sichtbare Labels, eine Hauptaktion

**Impeccable:** `/impeccable clarify` (Labels), Skill `design:ux-copy` für die Knopftexte.

**Befunde geprüft:**
- `#btn-unend` ist nur ein Pfeil mit `aria-label` (`index.html:185`). Texte zitieren „Zurück ins Spiel“ an vier Stellen (`index.html:346`, `js/app.js:606, 790`, Hilfe) (CRIT-A-13, SLOP-GATE-08, SLOP-AUDIT-06).
- Sieger-Wahl fragt per `ask()` nach, obwohl `resumeGame` das Ende umkehrt (`js/app.js:787-799`, CRIT-A-22).
- „beendet“ als Knopf (`js/app.js:523`), „Abbrechen“ neben „Abbrechen und neu“ im Rückfrage-Dialog (`index.html:355`, `js/app.js:939`) (CRIT-A-14).
- `renderStart` macht „Letztes Spiel ansehen“ zum goldenen Hauptknopf, weil `has` beendete Spiele einschließt (`js/app.js:302-305`, SLOP-GATE-06).
- „Weiterspielen“ mit 2 px Goldrand ist stärker als die Sieger-Knöpfe (`index.html:349`, SLOP-GATE-18).
- Gotisch auf 16 px-Dialogknöpfen (`styles.css:137-140`, SLOP-GATE-15, SLOP-AUDIT-10). „Neues Spiel einrichten“ bricht am Handy zweizeilig um (90 px), ebenso „Ohne Sieger abbrechen und neu beginnen“ (SLOP-GATE-16).

**Files:**
- Modify: `index.html:184-187`, `:346-349`, `:355`
- Modify: `js/app.js:302-305` (`renderStart`), `:603-607` (Spielende), `:523`, `:787-799` (`renderEndDialog`), `:939`
- Modify: `styles.css` (nach `:140` und nach `:401`)
- Modify: `tests/e2e/smoke.cjs:85-92, 98-100, 141`, `tests/e2e/journeys.cjs:49` (Rückfrage beim Sieger entfällt, Texte)
- Test: `tests/e2e/design.cjs`

**Interfaces:**
- Produces: `#btn-unend` als sichtbarer Textknopf „Zurück ins Spiel“ (Klasse `secondary`), `#btn-again` „Neu einrichten“. Sieger-Knopf beendet sofort. Rückfrage-Knopf `#confirm-no` heißt „Weiterspielen“.

- [ ] **Schritt 1: Browser-Prüfung ergänzen**

```js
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
    await p.click('#btn-again');
    await p.click('#btn-wiz-back');
    const resumePrimary = await p.$eval('#btn-resume', (b) => b.classList.contains('primary'));
    ok(!resumePrimary, '„Letztes Spiel ansehen“ ist der goldene Hauptknopf');
    await context.close();
    return { errors, info: `Neu einrichten ${again.height} px hoch` };
  },
```

- [ ] **Schritt 2: Prüfung zeigt den Befund**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A13`
Expected: `FAIL A13_spielende: Gotisch auf Dialogknopf „Zurück zum Spiel“: "Grenze Gotisch", …`

- [ ] **Schritt 3: Implementierung `index.html`**

`#end-controls` ersetzen:
```html
    <footer id="end-controls" hidden>
      <button id="btn-unend" class="secondary"><svg class="art" aria-hidden="true" focusable="false"><use href="icons/sprite.svg#i-back"/></svg> Zurück ins Spiel</button>
      <button id="btn-again" class="primary">Neu einrichten</button>
    </footer>
```
Im Ende-Dialog Zeilen 346-349 ersetzen:
```html
    <p class="note">Wer hat gewonnen? Ein Fehltipp lässt sich danach unten mit „Zurück ins Spiel“ zurücknehmen.</p>
    <div id="winners" class="grid2"></div>
    <button id="btn-new" class="danger">Ohne Sieger abbrechen</button>
    <button class="quiet" data-close>Weiterspielen</button>
```
Zeile 355 ersetzen:
```html
      <button id="confirm-no">Weiterspielen</button>
```

- [ ] **Schritt 4: Implementierung `js/app.js`**

In `renderStart` die drei `classList.toggle`-Zeilen unter „Ein Hauptknopf …“ ersetzen:
```js
  // Ein Hauptknopf: laufendes Spiel fortsetzen, sonst Schnellstart, sonst Neues Spiel (ein beendetes Spiel ist nur Rückblick)
  const live = has && !game.ended;
  $('btn-resume').classList.toggle('primary', live);
  $('btn-resume').classList.toggle('secondary', !live);
  $('btn-quick').classList.toggle('primary', !live && started);
  $('btn-setup').classList.toggle('primary', !live && !started);
  $('btn-setup').classList.toggle('secondary', live || started);
```
Im Spielende-Zweig von `render()` diese vier Zeilen
```js
    const undo = document.createElement('small');
    undo.textContent = 'Fehltipp? „Zurück ins Spiel“ nimmt das Ende zurück.';
    $('end-recap').hidden = false;
    $('end-recap').replaceChildren(recap.join(''), document.createElement('br'), undo);
```
ersetzen durch:
```js
    $('end-recap').hidden = false;
    $('end-recap').replaceChildren(recap.join('')); // „Zurück ins Spiel“ steht als Knopf direkt darunter
```

In `renderEventsMenu` Zeile 523 ersetzen:
```js
      b.textContent = 'Ist vorbei';
```
`renderEndDialog` ersetzen:
```js
function renderEndDialog() {
  // Sieger antippen beendet sofort: ein Fehltipp lässt sich mit „Zurück ins Spiel“ zurücknehmen, eine Rückfrage wäre doppelt
  $('winners').replaceChildren(...winnersFor(game.mode).map((w) =>
    button(w.art, w.label, () => {
      audio.resume();
      for (const d of document.querySelectorAll('dialog[open]')) d.close();
      audio.stopAtmo();
      go(endGame(game, w.id), false);
      playSound(w.sound);
      focusMain();
    }),
  ));
}
```
Zeile 939 ersetzen:
```js
  if (!(await ask('Laufendes Spiel ohne Sieger abbrechen? Der Spielstand wird gelöscht.', 'Spiel löschen'))) return;
```

- [ ] **Schritt 5: Implementierung `styles.css`**

Nach Zeile 140 (Ende von `button.primary { … }`) einfügen:
```css
/* Gotisch nur auf den großen Hauptknöpfen; in Dialogen trägt die Systemschrift */
dialog button.primary { font-family: var(--ui); letter-spacing: 0; }
```
Nach Zeile 401 (`#btn-next, #btn-again { … }`) einfügen:
```css
#btn-unend { min-height: 76px; display: inline-flex; align-items: center; gap: var(--space-2); padding-inline: var(--space-3); font-size: var(--text-l); }
#btn-unend svg.art { width: 22px; height: 22px; color: currentColor; }
```

- [ ] **Schritt 6: Bestehende Browser-Tests anpassen**

`tests/e2e/smoke.cjs` Zeilen 85-92 ersetzen:
```js
  // Spielende im eigenen Dialog: Sieger antippen beendet sofort (ein Fehltipp lässt sich mit „Zurück ins Spiel“ zurücknehmen)
  await page.click('#btn-end-open');
  await page.click('#winners button:has-text("Dorf gewinnt")');
  if (await page.isVisible('#confirm')) throw new Error('Rückfrage beim Sieger');
```
Zeilen 98-100 ersetzen:
```js
  // „Neu einrichten“ behält das beendete Spiel; nach Neuladen noch ansehbar und zurücknehmbar
  await page.click('#btn-again');
  if (!(await page.isVisible('#start'))) throw new Error('Start nach "Neu einrichten" fehlt');
```
Zeile 141 ersetzen:
```js
  await page.click('#events-list button:has-text("Ist vorbei")');
```
`tests/e2e/journeys.cjs` Zeile 49 (`await p.click('#confirm-yes');` in `endWith`) löschen.

- [ ] **Schritt 7: Tests grün**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A13 && npm test && npm run e2e`
Expected: `ok   A13_spielende: Neu einrichten 7x px hoch`; Smoke und alle Journeys `ok`.

- [ ] **Schritt 8: Commit**

```bash
git add index.html js/app.js styles.css tests/e2e/smoke.cjs tests/e2e/journeys.cjs tests/e2e/design.cjs
git commit -m "Spielende: sichtbares „Zurück ins Spiel“, Sieger ohne Rückfrage, klare Dialogknöpfe" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** CRIT-A-13, CRIT-A-14, CRIT-A-22, SLOP-GATE-06, SLOP-GATE-08, SLOP-GATE-15, SLOP-GATE-16, SLOP-GATE-18, SLOP-AUDIT-06, SLOP-AUDIT-10

---

### Task 5.8: „Tot“ sieht überall gleich aus, Hausregel verrät nichts

**Impeccable:** `/impeccable harden` (Hausregel als Geheimnis-Randfall), `/impeccable polish` (ein Tot-Stil).

**Befunde geprüft:**
- Drei Tot-Stile: Ablaufliste nur durchgestrichen (`styles.css:421`), Rollen-Chips mit Glutrot-Rand (`:463`), Spielerliste nur Name durchgestrichen (`:469`), dazu Menü-Kästchen mit Glutrot (`:687-689`) (CRIT-A-12).
- `js/app.js:440` streicht tote Rollen in der Ablaufliste auch bei Hausregel („Tote trotzdem aufrufen“, `callDead`). Auf dem TV sieht so jeder, wer tot ist. Am Handy fehlt dem Erzähler der Hinweis „zum Schein“ (CRIT-A-09, PLAYTEST-08). `flow.js:141` setzt `dead` nur nachts und nur mit `callDead`. Das ist genau der Fall.
- Der Teil von CRIT-A-09 zu den Tränken auf der Bühne: verworfen (siehe Liste am Ende).

**Files:**
- Modify: `js/app.js:440` (Ablaufliste), `render()` Schritt-Zweig (nach `$('step-cue').textContent = step.cue;`)
- Modify: `index.html` (neue Zeile vor `<p id="step-cue" hidden></p>`)
- Modify: `styles.css:421`, `:463`, `:469`, `:687-689`, neue Regeln nach `:538`
- Modify: `js/dashboard.js` (Spieler-Chips des Opfer-Schritts bekommen die Klasse `death`)
- Test: `tests/e2e/design.cjs`

**Interfaces:**
- Produces: einheitlicher Tot-Stil: Glutrot-Rand (`--danger`), Text gedimmt (`--muted`), durchgestrichen, ohne Fläche. Gilt für `#round-list li.dead`, `.dead-chips .chip[aria-pressed=true]`, `.chip.death[aria-pressed=true]`, `.players-list li.is-dead` und die Menü-Kästchen.
- Produces: `#step-sham` („Nur zum Schein aufrufen“). Sichtbar, wenn `step.dead`. Auf breiten Bildschirmen (TV, Ablauf sichtbar) ausgeblendet.

- [ ] **Schritt 1: Browser-Prüfung ergänzen**

```js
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
      await t.page.click('#dead-chips button[data-role="seherin"]');
      await t.page.click('#btn-next');
      await toStep(t.page, 'Seherin');
      await shot(t.page, `a12-hausregel-${viewport.width}`);
      if (viewport.width > 900) {
        const struck = await t.page.locator('#round-list li.dead').count();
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
```

- [ ] **Schritt 2: Prüfung zeigt den Befund**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A12`
Expected: `FAIL A12_tot_einheitlich: Tot-Stil verschieden: Chip rgb(229, 138, 114)|true, Menü …` oder `FAIL … Hausregel: 1 gestrichene Rolle(n) in der Ablaufliste`

- [ ] **Schritt 3: Implementierung `index.html` und `js/app.js`**

In `.stage-text` vor `<p id="step-cue" hidden></p>` einfügen:
```html
        <p id="step-sham" hidden>Nur zum Schein aufrufen: Die Rolle ist tot.</p>
```
`js/app.js:440` ersetzen:
```js
      if (st.dead && !game.callDead) li.classList.add('dead'); // Hausregel: niemand soll sehen, wer tot ist
```
Im Schritt-Zweig von `render()` nach `$('step-cue').textContent = step.cue;` einfügen:
```js
  $('step-sham').hidden = !step.dead; // nur mit Hausregel: der Erzähler ruft eine tote Rolle zum Schein auf
```
Im Spielende-Zweig nach `$('step-cue').hidden = true;` einfügen:
```js
    $('step-sham').hidden = true;
```

- [ ] **Schritt 4: Implementierung `js/dashboard.js`**

`chips()` um eine optionale Klasse erweitern:
```js
function chips(list, { pressed = () => false, disabled = () => false, note = () => null, onPick, cls = '' }) {
  return el('div', { class: 'chips' }, ...list.map((p) => {
    const n = note(p);
    return el('button', {
      class: `chip ${cls}`.trim(), 'aria-pressed': String(pressed(p)), disabled: disabled(p),
      onclick: () => onPick(p),
    }, p.name, n ? el('small', {}, n) : null);
  }));
}
```
Im Opfer/Abstimmungs-Block (`chips(victimChoices(g), { … })`) als erste Option `cls: 'death',` ergänzen.

- [ ] **Schritt 5: Implementierung `styles.css`**

Zeile 421 (`#round-list li.dead …`), Zeile 463 (`.dead-chips .chip[aria-pressed="true"] …`), Zeile 469 (`.players-list li.is-dead .p-name …`) und Zeilen 687-689 (drei Regeln `dialog .checklist label:has(input:checked) …`) löschen. Nach Zeile 538 (`#step-cue { … }`) einfügen:
```css
/* Tot sieht überall gleich aus: Glutrot-Rand, gedimmt, durchgestrichen, keine Fläche */
#round-list li.dead, .dead-chips .chip[aria-pressed="true"], .chip.death[aria-pressed="true"],
.players-list li.is-dead, dialog .checklist label:has(input:checked) {
  border-color: var(--danger); background: transparent; color: var(--muted); font-weight: 400;
}
#round-list li.dead, .dead-chips .chip[aria-pressed="true"], .chip.death[aria-pressed="true"],
.players-list li.is-dead .p-name, dialog .checklist label:has(input:checked) { text-decoration: line-through; }
.chip.death[aria-pressed="true"] small { color: var(--muted); }
#round-list li.dead svg.art, .dead-chips .chip[aria-pressed="true"] svg.art, dialog .checklist label:has(input:checked) svg.art { color: var(--muted); opacity: 0.45; }
/* Hausregel: Hinweis nur für den Erzähler; auf dem großen Bildschirm (TV) sehen ihn alle, dort entfällt er */
#step-sham { margin: 0; color: var(--muted); font-size: var(--text-s); font-style: italic; font-family: var(--book); }
@media (min-width: 900px) and (min-aspect-ratio: 1/1) and (min-height: 541px) { #step-sham { display: none; } }
```
(Die Durchstreichung sitzt beim Menü-Haken auf dem ganzen Label, bei der Spielerliste nur auf dem Namen, damit die Rollen-Auswahl daneben lesbar bleibt.)

- [ ] **Schritt 6: Tests grün**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A12 && npm test && node tests/e2e/journeys.cjs http://localhost:8080/ J`
Expected: `ok   A12_tot_einheitlich: 1920px ok, 390px ok`; `ok   J_dead_chips`

- [ ] **Schritt 7: Commit**

```bash
git add index.html js/app.js js/dashboard.js styles.css tests/e2e/design.cjs
git commit -m "Ein Tot-Stil überall; Hausregel streicht nichts öffentlich, Erzähler sieht „zum Schein“" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** CRIT-A-09, CRIT-A-12, PLAYTEST-08

---

### Task 5.9: Icons: ein Symbol, eine Bedeutung; Abstand zum Text

**Impeccable:** `/impeccable polish`, Skill `no-ai-design-slop` (Icon-Semantik, Erklärsatz als Krücke).

**Befunde geprüft:**
- `i-repeat` steht für vier Bedeutungen: Testton (`index.html:101`), Überschrift Schnellaktionen (`:248`), Nochmal (`:250`), Chronik (`:310`). Probehören nutzt den Weiter-Chevron `i-next` (`:286-295`) und braucht den Erklärsatz „Der Pfeil spielt eine kurze Probe.“ (`:283`) (SLOP-GATE-10, SLOP-AUDIT-05, CRIT-A-19).
- `button()` (`js/app.js:145-164`) baut Symbol und Text ohne Abstand. `.grid2` (`styles.css:678-680`) setzt kein `gap`. Sieger und Sonder-Sounds kleben (SLOP-GATE-09, SLOP-AUDIT-08, CRIT-A-23).
- `.event-help summary` ist `display:flex` ohne Marker (`styles.css:442`), also ohne Aufklapp-Zeichen (SLOP-GATE-11, CRIT-A-18). `▸` ist durch `tests/art.test.js` (EMOJI) verboten, deshalb wird das Zeichen per CSS-Rahmen gezeichnet.

**Files:**
- Modify: `icons/sprite.svg` (zwei neue Symbole vor `</svg>`; Datei ohne Spur, Grund: neue Bedien-Icons)
- Modify: `index.html:101`, `:248`, `:283`, `:286-295` (vier Probe-Knöpfe), `:310`
- Modify: `styles.css` (nach `:680` und `:442`)
- Test: `tests/art.test.js`, `tests/e2e/design.cjs`

**Interfaces:**
- Produces: Sprite-Symbole `i-play` (Abspielen/Probe) und `i-book` (Chronik). `i-repeat` nur noch für Nochmal (`#btn-repeat`, `#btn-replay`).

- [ ] **Schritt 1: Unit-Test ergänzen**

An `tests/art.test.js` anhängen:
```js
test('Ein Symbol, eine Bedeutung: Wiederholen nur für Nochmal, Abspielen für Proben', () => {
  const html = readFileSync(new URL('index.html', root), 'utf8').split('\n');
  for (const l of html.filter((x) => x.includes('#i-repeat'))) assert.match(l, /id="btn-(repeat|replay)"/, `i-repeat zweckentfremdet: ${l.trim().slice(0, 70)}`);
  for (const l of html.filter((x) => x.includes('data-preview'))) assert.match(l, /#i-play"/, `Probe ohne Abspiel-Symbol: ${l.trim().slice(0, 70)}`);
  assert.ok(symbols.has('i-play') && symbols.has('i-book'));
  assert.ok(!html.some((l) => l.includes('Der Pfeil spielt')), 'Erklärsatz als Krücke');
});
```

- [ ] **Schritt 2: Test schlägt fehl**

Run: `node --test tests/art.test.js`
Expected: FAIL mit `i-repeat zweckentfremdet: <button class="test-tone" data-preview="fx">…`

- [ ] **Schritt 3: Browser-Prüfung ergänzen**

```js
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
```

- [ ] **Schritt 4: Prüfung zeigt den Befund**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A23`
Expected: `FAIL A23_icon_abstand: Sieger-Knopf ohne Abstand zwischen Symbol und Text (block|normal)` (Anzeige-Wert je nach Browser `block|normal`)

- [ ] **Schritt 5: Implementierung `icons/sprite.svg`**

Vor `</svg>` einfügen:
```xml
<symbol id="i-play" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M8 5.5v13l10.5-6.5z"/></symbol>
<symbol id="i-book" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M4 5.5c3-1 5.5-1 8 1 2.5-2 5-2 8-1V19c-3-1-5.5-1-8 1-2.5-2-5-2-8-1zM12 6.5V20"/></symbol>
```

- [ ] **Schritt 6: Implementierung `index.html`**

- Zeile 101: `#i-repeat` → `#i-play` (Testton).
- Zeile 248 (Überschrift Schnellaktionen): `#i-repeat` → `#i-volume`.
- Zeile 283 ersetzen: `<p class="note">Jede Ebene einzeln einstellen.</p>`
- Zeilen 286-295: in allen vier `button class="icon preview"` `#i-next` → `#i-play`.
- Zeile 310 (Chronik ansehen): `#i-repeat` → `#i-book`.

- [ ] **Schritt 7: Implementierung `styles.css`**

Nach Zeile 680 (`.grid2 button:not(.primary)… { … }`) einfügen:
```css
/* Knöpfe mit Symbol (Sieger, Sonder-Sounds): Symbol und Text mit festem Abstand, auch beim Umbruch */
.grid2 button:has(> svg.art) { display: flex; align-items: center; justify-content: center; gap: var(--space-2); text-align: left; }
```
Nach Zeile 442 (`.event-help summary, .players-setup summary { … }`) einfügen:
```css
/* Aufklapp-Zeichen als gezeichneter Winkel (zeigt nach rechts, offen nach unten) */
.event-help summary::before, .players-setup summary::before {
  content: ''; flex: none; width: 0.45em; height: 0.45em; margin-right: var(--space-1);
  border-right: var(--border-w-strong) solid currentColor; border-bottom: var(--border-w-strong) solid currentColor;
  rotate: -45deg; transition: rotate var(--dur);
}
.event-help[open] summary::before, .players-setup[open] summary::before { rotate: 45deg; }
.event-help summary::-webkit-details-marker, .players-setup summary::-webkit-details-marker { display: none; }
```

- [ ] **Schritt 8: Tests grün**

Run: `node --test tests/art.test.js && node tests/e2e/design.cjs http://localhost:8080/ A23 && npm test`
Expected: alle `art.test.js`-Tests `ok`; `ok   A23_icon_abstand: Abstand 8px, Aufklapp-Zeichen da`

- [ ] **Schritt 9: Commit**

```bash
git add icons/sprite.svg index.html styles.css tests/art.test.js tests/e2e/design.cjs
git commit -m "Icons: Abspielen für Proben, Buch für Chronik, Wiederholen nur für Nochmal; Abstand und Aufklapp-Zeichen" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** SLOP-GATE-09, SLOP-GATE-10, SLOP-GATE-11, SLOP-AUDIT-05, SLOP-AUDIT-08, CRIT-A-18, CRIT-A-19, CRIT-A-23

---

### Task 5.10: Hilfe, README und DESIGN.md beschreiben die echte Oberfläche

**Impeccable:** `/impeccable clarify` (Hilfetexte), `/impeccable document` (DESIGN.md).

**Befunde geprüft:**
- Hilfe `index.html:372`: „oben auf die Rollenleiste tippen“. Die Rollenleiste gibt es nicht mehr. `index.html:375`: „↓ springt zu den Knöpfen, dort mit ←/→ wählen“. Diese Steuerung wurde entfernt, ←/→ blättern immer (`js/app.js:958-971`) (CRIT-A-15, PLAYTEST-09, IMP-AUDIT-03).
- Das Tastenverhalten bleibt: Bluetooth-Klicker und Fernbedienungen senden ←/→ und brauchen genau das. Nur der Text wird richtig.
- README.md:17 und :28 beschreiben dasselbe Entfernte. DESIGN.md:196 („Werkzeuge (4 Spalten)“), :96 (`button-tool`), :140/:158 („Buch-Serif kursiv“, Code aufrecht, CRIT-A-21, SLOP-AUDIT-13), :173 („Ring pulsiert“ → Phase 6 Task 6.1), :203 (Umblättern 0,45 s, Code 0,6 s), :205 („Sieger wächst 0,7 s“, nicht umgesetzt), :207 (Tag 3,2 s, Code `TIMING.day` 4,4 s) (IMP-AUDIT-16). docs/vfx.md:20 (Tag 3,2 s).

**Files:**
- Modify: `index.html:369, 372, 375` (Hilfe)
- Modify: `README.md:17, 28` (fremde Spur **Doku**, Grund: beschreibt dieselbe UI; falls Phase 2 die Zeilen schon geändert hat, nur die verbliebenen Aussagen anpassen)
- Modify: `DESIGN.md:96-100, 140, 158, 196, 203, 205, 207` (fremde Spur **Doku**, Grund: Design-Spezifikation der UI)
- Modify: `docs/vfx.md:20` (fremde Spur **Doku**, Grund: Effekt-Zeiten)
- Create: `tests/docs.test.js`

**Interfaces:**
- Consumes: `#btn-replay` aus Task 5.6 (Hilfetext nennt „Nochmal“ unten rechts).

- [ ] **Schritt 1: Test schreiben**

`tests/docs.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
// Aussagen über Oberfläche, die es nicht (mehr) gibt
const STALE = [
  ['index.html', /Rollenleiste/], ['index.html', /springt zu den Knöpfen/],
  ['README.md', /Rollenleiste/], ['README.md', /↓ zu den Knöpfen/],
  ['DESIGN.md', /Werkzeuge \(4 Spalten\)/], ['DESIGN.md', /button-tool/], ['DESIGN.md', /Buch-Serif kursiv/],
  ['DESIGN.md', /Umblättern\*\* beim Schrittwechsel: 0,45s/], ['DESIGN.md', /Figur wächst 0,7s/], ['DESIGN.md', /Tag 3,2s/],
  ['docs/vfx.md', /\| Tag \| 3,2 s \|/],
];

test('Hilfe und Doku beschreiben nur vorhandene Oberfläche', () => {
  for (const [f, re] of STALE) assert.ok(!re.test(read(f)), `${f}: veraltet ${re}`);
});
```

- [ ] **Schritt 2: Test schlägt fehl**

Run: `node --test tests/docs.test.js`
Expected: FAIL mit `index.html: veraltet /Rollenleiste/`

- [ ] **Schritt 3: Implementierung `index.html` (Hilfe)**

Zeile 369 ersetzen:
```html
      <li><b>Zurück</b> (links unten) geht einen Schritt zurück, ohne Ton. <b>Nochmal</b> (rechts unten) wiederholt den Ton. <b>Ohne Ton weiter</b> steht im Menü.</li>
```
Zeile 372 ersetzen:
```html
      <li><b>Tote Rollen</b> beim Schritt <b>Opfer verkünden</b> antippen oder im Menü abhaken: Sie werden nachts übersprungen.</li>
```
Zeile 375 ersetzen:
```html
      <li><b>TV-Fernbedienung:</b> → oder OK weiter, ← zurück. Das Menü öffnet die Taste M bzw. die Menütaste der Fernbedienung, falls sie M sendet.</li>
```

- [ ] **Schritt 4: Implementierung `README.md`**

Zeile 17 ersetzen:
```markdown
- **Menü:** tote Rollen markieren (auch direkt beim Opfer-Schritt antippbar) · Sonder-Sounds · Lautstärke ·
```
Zeile 28 ersetzen:
```markdown
- **TV-Fernbedienung:** → oder OK weiter, ← zurück, M Menü
```

- [ ] **Schritt 5: Implementierung `DESIGN.md`**

- Zeilen 96-100 (Komponente `button-tool:` mit ihren vier Unterzeilen) löschen.
- Zeile 140: `Buch-Serif kursiv für Erzähltexte` → `Buch-Serif aufrecht für Erzähltexte`.
- Zeile 158: `- **Buch-Serif kursiv** (Systemschriften …` → `- **Buch-Serif aufrecht** (Systemschriften Iowan/Palatino/Georgia; aufrecht liest sich im Halbdunkel besser): Erzähler-Tipps, Tagline, „Als Nächstes“, Ablauf-Liste, kleine Etiketten. Kursiv nur für Etiketten wie Menü-Überschriften und Zeitangaben im Verlauf.`
- Zeile 196 ersetzen: `- **Handy hochkant:** Kopf · Bühne · unten Zurück, Weiter und Nochmal.`
- Zeile 203: `0,45s` → `0,6s`.
- Zeile 205 (`- **Sieger:** Figur wächst 0,7s auf.`) ersetzen: `- **Sieger:** Siegerkarte größer, Hintergrund in der Siegerfarbe (ohne eigene Animation).`
- Zeile 207: `Tag 3,2s` → `Tag 4,4s`.

- [ ] **Schritt 6: Implementierung `docs/vfx.md`**

Zeile 20: `| Tag | 3,2 s |` → `| Tag | 4,4 s |`; im selben Satz `Sonnenstrahlen vom unteren Rand` → `Sonne an freier Stelle (sonst nur Morgenrot)`.

- [ ] **Schritt 7: Tests grün**

Run: `node --test tests/docs.test.js && npm test`
Expected: `# pass 1`, `npm test` ohne `fail`.

- [ ] **Schritt 8: Commit**

```bash
git add index.html README.md DESIGN.md docs/vfx.md tests/docs.test.js
git commit -m "Hilfe, README und DESIGN.md auf die echte Oberfläche gebracht" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** CRIT-A-15, CRIT-A-21, PLAYTEST-09, IMP-AUDIT-03 (Hilfetext), IMP-AUDIT-16 (Doku-Teil), SLOP-AUDIT-13 (Doku-Teil)

---

### Task 5.11: Layout je Bildschirm: Querformat-Menü, Tablet, Fallkarten, Medaillon, TV

**Impeccable:** `/impeccable layout` (Querformat, Fallkarten), `/impeccable adapt` (Tablet, TV), `/impeccable typeset` (Tipp gegen Vorschau).

**Befunde geprüft:**
- Handy quer: Menü `width: min(420px, 60vw)` (`styles.css:727`), aber die Tablet-Regel ab 700 px setzt `dialog .checklist` auf 3 Spalten mit `1fr` (`:738`). Bei 844 px Breite wird die 3. Spalte abgeschnitten (CRIT-A-16).
- Tablet hochkant 820×1180: Karte `min(46vh, …, 460px)` (`:484`), Tipp 17,9 px, Punkte `max-width: 40px` (`:360`) (IMP-AUDIT-10, CRIT-A-10).
- Desktop: `#play .stage #cases { max-width: none }` (`:804`). Die Fallgruppe ist 1340 px breit unter einer 520 px-Karte (SLOP-GATE-21).
- Desktop: `#up-next` 26 px > `#step-cue` 22,4 px (`:384, :538`) (SLOP-GATE-13, CRIT-A-10).
- Spielende am Handy: Medaillon 115×152 px oval. `#step-icon { width: 78%; aspect-ratio: 1 }` wird in der kleinen Karte (`:845-847`) in der Höhe gestaucht (SLOP-AUDIT-11).
- TV ab 1600 px: Titelblock max. 380 px, Chronik `--text-s` (CRIT-A-30). Das ist eine Layout-Stufe, keine reine Barrierefreiheit.

**Files:**
- Modify: `styles.css:384`, `:538`, `:738`, `:743-773` (Querformat-Block), `:804`, Ende der Datei (neue Blöcke)
- Test: `tests/e2e/design.cjs`

**Interfaces:**
- Keine neuen Namen.

- [ ] **Schritt 1: Browser-Prüfung ergänzen**

```js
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
    if (card.height < 540) fails.push(`Tablet: Karte nur ${Math.round(card.height)} px hoch`);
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
    // Spielende am Handy: Medaillon rund
    o = await play({ width: 390, height: 844 });
    await o.page.click('#btn-menu');
    await o.page.click('#btn-end-open');
    await o.page.click('#winners button >> nth=0');
    await o.page.waitForFunction(() => document.getElementById('phase').textContent === 'Spielende');
    const med = await box(o.page, '#step-icon');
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
```

- [ ] **Schritt 2: Prüfung zeigt den Befund**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A16`
Expected: `FAIL A16_layouts: quer: … Menü-Kästchen abgeschnitten · Tablet: Karte nur 460 px hoch · Tablet: Tipp nur 17.92 px · Desktop: Tipp 22.4 px kleiner als „Als Nächstes“ 26 px · Desktop: Fallkarten … px breit · Spielende: Medaillon …×… · TV: Titelblock nur 4xx px`

- [ ] **Schritt 3: Implementierung `styles.css`**

Zeile 384 ersetzen (Vorschau eine Stufe unter dem Tipp):
```css
#up-next, #end-recap { color: var(--muted); font-size: clamp(var(--text-m), 2.2vmin, var(--text-l)); font-family: var(--book); }
```
In Zeile 538 (`#step-cue { … }`) `font-size: var(--text-l);` ersetzen durch `font-size: clamp(var(--text-l), 2.8vmin, var(--text-xl));`.

Zeile 738 ersetzen:
```css
  dialog .checklist { grid-template-columns: repeat(3, minmax(0, 1fr)); }
```
Im Block `@media (orientation: landscape) and (max-height: 540px)` (Zeilen 743-773) vor der schließenden `}` einfügen:
```css
  dialog#menu .checklist, dialog#menu .grid2 { grid-template-columns: repeat(2, minmax(0, 1fr)); } /* schmales Seitenblatt */
```
Zeile 804 ersetzen:
```css
  #play .stage #cases { max-width: 520px; grid-template-columns: repeat(2, minmax(0, 1fr)); } /* so breit wie die liegende Karte */
```
Am Dateiende anfügen:
```css
/* Tablet hochkant: Spiel aus Armlänge lesbar */
@media (min-width: 700px) and (orientation: portrait) {
  #step-card { --card-h: min(52vh, 620px, 72cqh); }
  #step-cue { font-size: var(--text-xl); max-width: 40ch; }
  #up-next { font-size: var(--text-l); }
  #dots li { max-width: none; }
}
/* Spielende: Medaillon bleibt rund, auch in der kleinen Karte */
body.ended #step-icon { width: auto; height: 56%; }
/* Großer TV: Titel und Chronik für den Sitzabstand */
@media (min-width: 1600px) and (min-height: 800px) {
  .title-actions { width: min(40vw, 760px); }
  .chron { font-size: var(--text-m); }
}
```

- [ ] **Schritt 4: Tests grün**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A16 && npm test && node tests/e2e/controls.cjs http://localhost:8080/`
Expected: `ok   A16_layouts: quer, Tablet, Desktop, Spielende, TV ok`; `controls.cjs` ohne `FAIL`.

- [ ] **Schritt 5: Commit**

```bash
git add styles.css tests/e2e/design.cjs
git commit -m "Layouts: Querformat-Menü zweispaltig, Tablet-Stufe, Fallkarten so breit wie die Karte, Medaillon rund, TV-Titel" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** CRIT-A-16, IMP-AUDIT-10, SLOP-GATE-21, SLOP-GATE-13, CRIT-A-10, SLOP-AUDIT-11, CRIT-A-30

---

### Task 5.12: Titel und Einrichtung: kein Leer-Scroll, Leiste bis zum Rand, Desktop zentriert

**Impeccable:** `/impeccable layout`.

**Befunde geprüft:**
- `#start { padding-bottom: max(120px, 16vh) }` (`styles.css:167`) kommt zusätzlich zur `min-height` von `.title-view`/`.wizard` (`:189, :210`) dazu. Ergebnis: 115–175 px Leerweg (PLAYTEST-13, SLOP-AUDIT-12). Im Querformat gilt dasselbe (`:767`).
- `.wiz-nav { bottom: max(12px, …) }` (`:236-239`): Unter der Leiste scheinen Rollenkarten durch (CRIT-A-24).
- Desktop: `.wizard { min-height: calc(100dvh - 40px) }` plus Leiste unten. Zwischen Inhalt und Weiter liegen etwa 600 px Leere (SLOP-GATE-19).
- Einrichtung: SVG-Horizont mit hellem Sichelmond neben „Weiter“ (`:612-638`). Im Spiel ist er auf 0,7 gedimmt, in der Einrichtung nicht (SLOP-GATE-12).

**Files:**
- Modify: `styles.css:167`, `:236-239`, `:640` (Horizont), `:767`, Block `@media (min-width: 900px) and (min-aspect-ratio: 1/1) and (min-height: 541px)` (`:776-811`)
- Test: `tests/e2e/design.cjs`

**Interfaces:**
- Keine neuen Namen.

- [ ] **Schritt 1: Browser-Prüfung ergänzen**

```js
  // PLAYTEST-13, SLOP-AUDIT-12, CRIT-A-24, SLOP-GATE-19, SLOP-GATE-12
  async A13b_titel_einrichtung(browser) {
    const fails = [];
    for (const viewport of [{ width: 390, height: 844 }, { width: 820, height: 1180 }, { width: 1920, height: 1080 }]) {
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
      await shot(o.page, `a13b-wiz-${viewport.width}`);
      await o.context.close();
    }
    ok(fails.length === 0, fails.join(' · '));
    return { errors: [], info: 'kein Leer-Scroll, Leiste am Rand, Desktop dicht' };
  },
```

- [ ] **Schritt 2: Prüfung zeigt den Befund**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A13b`
Expected: `FAIL A13b_titel_einrichtung: 390px Titel: 115 px Leer-Scroll · …`

- [ ] **Schritt 3: Implementierung `styles.css`**

Zeile 167 ersetzen:
```css
#start { position: relative; }
```
Zeile 767 (`#start { padding-bottom: 64px; }` im Querformat-Block) löschen.
Zeilen 236-239 (`.wiz-nav { … }`) ersetzen:
```css
.wiz-nav {
  position: sticky; bottom: 0; z-index: 3; display: flex; align-items: center; gap: 12px;
  padding: 16px 0 max(12px, env(safe-area-inset-bottom)); background: linear-gradient(to top, var(--bg) 70%, transparent);
  margin-bottom: calc(-1 * max(var(--gutter), env(safe-area-inset-bottom))); /* hebt den unteren Rand des Bildschirms auf: Leiste reicht bis zur Kante */
}
```
Nach Zeile 640 (`body:has(#play.active) #horizon { opacity: 0.7; }`) einfügen:
```css
/* Einrichtung: Horizont so ruhig wie im Spiel, der Sichelmond konkurriert nicht mit „Weiter“ */
body.wiz #horizon { opacity: 0.7; }
body.wiz #horizon .moon { opacity: 0.45; }
```
Im Breit-Block (`@media (min-width: 900px) and (min-aspect-ratio: 1/1) and (min-height: 541px)`) nach `body.wiz #start.active { max-width: 980px; }` einfügen:
```css
  /* Einrichtung: Inhalt und Leiste bleiben beisammen, statt dass Weiter am unteren Rand klebt */
  .wizard { min-height: auto; justify-content: center; }
  .wiz-step { flex: none; }
  .wiz-nav { position: static; margin: var(--space-6) 0 0; background: none; }
```

- [ ] **Schritt 4: Tests grün**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A13b && npm test && node tests/e2e/journeys.cjs http://localhost:8080/ K`
Expected: `ok   A13b_titel_einrichtung: …`; `ok   K_title: …`

- [ ] **Schritt 5: Commit**

```bash
git add styles.css tests/e2e/design.cjs
git commit -m "Titel und Einrichtung: kein Leer-Scroll, Leiste bis zum Rand, Desktop ohne Leere, Horizont gedimmt" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** PLAYTEST-13, SLOP-AUDIT-12, SLOP-GATE-19, CRIT-A-24, SLOP-GATE-12

---

### Task 5.13: Token-Drift: Primärfarben, Chronik, Titel und Einrichtung

**Impeccable:** `/impeccable typeset` (Schriftstufen), Skill `design:design-system` (Tokens).

**Befunde geprüft:**
- `--primary-bg/--primary-line: var(--accent)` wird in `:root` aufgelöst (`styles.css:21-23`). `body.day` setzt nur `--accent` (`:95-98`). Am Tag ist Weiter deshalb #e2b45a neben dem Morgenrot-Akzent #f0ad6e: zwei Goldtöne (SLOP-GATE-07, IMP-AUDIT-16).
- Nachts `--primary-line #8f7030` (`:106`), Weiter dagegen per Sonderregel `#b8913f` (`:404`) (SLOP-GATE-17, IMP-AUDIT-16).
- Chronik-Farben `#3c4a86`/`#d9935a` außerhalb der Palette (`:837-838`).
- Block „Start/Paket B“ (`:166-241`): 13 Schriftgrößen in rem und 26 px-Abstände außerhalb der Stufen (IMP-AUDIT-09, SLOP-GATE-17).

**Files:**
- Modify: `styles.css:9-28` (Tokens), `:95-107` (`body.day`, `body.night`), `:166-241` (Block komplett), `:404` (löschen), `:837-838`
- Modify: `DESIGN.md` Farben-Abschnitt (fremde Spur **Doku**, Grund: neue Tokens dokumentieren)
- Create: `tests/css.test.js`
- Test: `tests/e2e/design.cjs`

**Interfaces:**
- Produces: Tokens `--chron-night: #5a6cb4`, `--chron-day: #f0ad6e`. `--primary-*` folgen dem Tag. Nachts gilt `--primary-line: #b8913f` (Weiter ohne Sonderregel).

- [ ] **Schritt 1: Unit-Test schreiben**

`tests/css.test.js`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const block = (from, to) => css.slice(css.indexOf(from), css.indexOf(to));

test('Titel und Einrichtung nutzen nur Schrift- und Abstandsstufen', () => {
  const b = block('/* --- Start: Buchdeckel', '/* ===== Bedienelemente');
  assert.ok(b.length > 1000, 'Block nicht gefunden');
  const sizes = b.match(/font-size:\s*[\d.]+rem/g) ?? [];
  assert.deepEqual(sizes, [], `Schriftgrößen außerhalb der Stufen: ${sizes.join(', ')}`);
  const spaces = b.match(/(?:^|[;{\s])(?:gap|padding[\w-]*|margin[\w-]*)\s*:[^;]*\d+px/gm) ?? [];
  assert.deepEqual(spaces, [], `px-Abstände: ${spaces.join(' | ')}`);
});

test('Primärfarben folgen Tag und Nacht, keine Sonderfarbe für Weiter', () => {
  assert.match(block('body.day {', '/* Nachts gedimmt'), /--primary-bg:/);
  assert.match(block('body.night {', '/* Spielende'), /--primary-line: #b8913f/);
  assert.ok(!/#btn-next[^{]*\{[^}]*#b8913f/.test(css), 'Sonderregel für den Weiter-Rand');
  assert.ok(!/#3c4a86|#d9935a/.test(css), 'Chronik-Farben außerhalb der Tokens');
});
```

- [ ] **Schritt 2: Test schlägt fehl**

Run: `node --test tests/css.test.js`
Expected: FAIL mit `Schriftgrößen außerhalb der Stufen: font-size: 1rem, font-size: 1.3rem, …`

- [ ] **Schritt 3: Browser-Prüfung ergänzen**

```js
  // SLOP-GATE-07, IMP-AUDIT-16: am Tag ein Goldton (Weiter = Akzent)
  async A07b_ein_goldton(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD } } });
    await p.click('#btn-quick');
    await toStep(p, 'Opfer verkünden');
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
```

- [ ] **Schritt 4: Prüfung zeigt den Befund**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A07b`
Expected: `FAIL A07b_ein_goldton: Tag: Weiter rgb(226, 180, 90), Akzent rgb(240, 173, 110)`

- [ ] **Schritt 5: Implementierung Tokens**

In `:root` nach `--day-muted: #d9bcad;` einfügen:
```css
  /* Chronik-Balken: Nacht in hellerem Nachtblau, Tag im Morgenrot-Akzent */
  --chron-night: #5a6cb4;
  --chron-day: #f0ad6e;
```
`body.day { … }` ersetzen:
```css
body.day {
  --bg: var(--day-bg); --panel: var(--day-panel); --line: var(--day-line); --muted: var(--day-muted);
  --text: #f1e2d0; --accent: #f0ad6e; --accent-glow: rgb(240 173 110 / 0.16); --silhouette: #140809;
  --primary-bg: var(--accent); --primary-line: var(--accent); /* ein Goldton je Seite */
}
```
In `body.night` die Zeile `--primary-line: #8f7030;` ersetzen durch `--primary-line: #b8913f;   /* Bernstein-Rand des Weiter-Knopfs */`.
Zeile 404 (`body.night #btn-next:not(:disabled) { border: … #b8913f; }`) samt Kommentarzeile 403 löschen. Der Kommentar zu „gesperrt“ wandert auf die nächste Regel:
```css
/* Weiter gesperrt: eindeutig anders (gestrichelt, Schloss-Text) */
```
Zeilen 837-838 ersetzen:
```css
.chron i.n { background: var(--chron-night); }
.chron i.d { background: var(--chron-day); }
```

- [ ] **Schritt 6: Implementierung Block Titel/Einrichtung**

`styles.css` von `/* --- Start: Buchdeckel` bis vor `/* ===== Bedienelemente` (Zeilen 166-241, Stand nach Task 5.4 und 5.12) komplett ersetzen:
```css
/* --- Start: Buchdeckel ---------------------------------------------------- */
#start { position: relative; }
/* Doppelter Rahmen wie auf einem alten Buchdeckel */
/* am Body verankert: scrollt mit dem Inhalt mit und umschließt die ganze Seite */
body:has(#start.active) { position: relative; }
body:has(#start.active)::after {
  content: ''; position: absolute; inset: max(var(--space-2), env(safe-area-inset-top)) var(--space-2) max(var(--space-2), env(safe-area-inset-bottom)); z-index: -1;
  pointer-events: none; border: 3px double color-mix(in srgb, var(--accent) 38%, transparent); border-radius: var(--radius-l);
}
.masthead { text-align: center; padding: var(--space-2) 0 var(--space-1); display: flex; flex-direction: column; align-items: center; }
.cover-art { width: clamp(64px, 18vw, 96px); height: auto; aspect-ratio: 1; color: var(--accent);
  filter: drop-shadow(0 0 24px var(--accent-glow)); margin-top: var(--space-2); }
.overline { margin: var(--space-3) 0 0; font-family: var(--book); font-style: italic; color: var(--muted); font-size: var(--text-m); letter-spacing: 0.04em; }
.initial { color: var(--accent); font-size: 1.35em; line-height: 0.8; }
.tagline { margin: var(--space-2) auto 0; color: var(--muted); max-width: 34ch; line-height: 1.45; text-wrap: pretty; font-family: var(--book); }
.help-link { padding: 0 var(--space-2); margin-top: var(--space-1); }
#resume-box { display: flex; flex-direction: column; gap: var(--space-1); }
#btn-resume { width: 100%; display: flex; flex-direction: column; align-items: center; gap: var(--space-1); min-height: 68px; font-size: var(--text-xl); }
#btn-resume small { font-family: var(--ui); font-weight: 500; font-size: var(--text-xs); opacity: 0.85; letter-spacing: 0; }

/* --- Titelbild ------------------------------------------------------------ */
.title-view {
  position: relative; flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: var(--space-5); text-align: center; min-height: calc(100dvh - 2 * var(--gutter)); padding-bottom: 18vh;
}
#title-canvas { position: fixed; inset: 0; width: 100%; height: 100%; z-index: -1; display: none; pointer-events: none; }
body.scene #title-canvas { display: block; }
body.scene #horizon, body.scene #fx { display: none; }
body.scene .title-view .cover-art { display: none; }
body.scene:has(#start.active)::after { display: none; }
/* weicher dunkler Verlauf hinter Titel und Knöpfen: Text bleibt auf der bewegten Szene lesbar */
body.scene .title-view::before {
  content: ''; position: fixed; inset: 0; z-index: -1; pointer-events: none;
  background: radial-gradient(ellipse min(70vw, 720px) min(48vh, 420px) at 50% 42%, rgb(5 7 15 / 0.72), rgb(5 7 15 / 0.35) 55%, transparent 80%);
}
body.scene .title-view h1 { text-shadow: 0 2px 18px rgb(0 0 0 / 0.6); }
.title-actions { display: grid; gap: var(--space-3); width: min(100%, 380px); }
.title-actions button { min-height: 60px; font-size: var(--text-xl); }
.quick-start { display: flex; flex-direction: column; align-items: center; gap: var(--space-1); }
.quick-start:not(.primary) { background: color-mix(in srgb, var(--panel) 85%, transparent); border: var(--border-w) solid var(--line); }
.quick-start small, #btn-resume small { font-family: var(--ui); font-weight: 500; font-size: var(--text-s); opacity: 0.85; }
.title-actions .secondary { border-width: var(--border-w); border-color: var(--line); background: color-mix(in srgb, var(--panel) 70%, transparent); }

/* --- Einrichtung in vier Schritten ---------------------------------------- */
.wizard { display: flex; flex-direction: column; gap: var(--space-4); min-height: calc(100dvh - 2 * var(--gutter)); }
.wiz-dots { display: flex; gap: var(--space-2); }
.wiz-dots button {
  flex: 1; min-width: 0; min-height: 48px; padding: var(--space-2) var(--space-1); background: transparent; box-shadow: none; border: 0;
  border-bottom: 3px solid var(--line); border-radius: 0; color: var(--muted); font-size: var(--text-s); font-weight: 600;
  display: flex; flex-direction: column; align-items: center; gap: var(--space-1); line-height: 1.1;
}
.wiz-dots button span { font-family: var(--display); font-size: var(--text-l); }
.wiz-dots button.done { border-bottom-color: color-mix(in srgb, var(--accent) 55%, var(--bg)); color: var(--text); }
.wiz-dots button[aria-current="step"] { border-bottom-color: var(--accent); color: var(--accent); }
.wiz-step { flex: 1; display: flex; flex-direction: column; gap: var(--space-3); }
.wiz-title { margin: var(--space-1) 0 0; font-family: var(--display); font-size: clamp(var(--text-2xl), 6.5vw, 2.3rem); line-height: 1.1; color: var(--accent); font-weight: 700; }
.wiz-title:focus { outline: none; }
.wiz-title small { display: block; margin-top: var(--space-1); font-family: var(--ui); font-size: var(--text-s); font-weight: 500; color: var(--muted); }
.mode-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); }
.mode-cards button {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-2);
  min-height: 168px; padding: var(--space-5) var(--space-3); text-align: center; line-height: 1.2;
}
.mode-cards svg.art { width: 56px; height: 56px; color: var(--muted); }
.mode-cards b { font-family: var(--display); font-size: var(--text-xl); font-weight: 700; }
.mode-cards small { color: var(--muted); font-size: var(--text-s); }
.mode-cards button.on { border: var(--border-w-strong) solid var(--accent); background: color-mix(in srgb, var(--accent) 12%, var(--panel)); }
.mode-cards button.on svg.art, .mode-cards button.on b { color: var(--accent); }
.test-tone { align-self: flex-start; display: inline-flex; align-items: center; gap: var(--space-2); min-height: 48px; }
.test-tone svg.art { width: 20px; height: 20px; }
.wiz-nav {
  position: sticky; bottom: 0; z-index: 3; display: flex; align-items: center; gap: var(--space-3);
  padding: var(--space-4) 0 max(var(--space-3), env(safe-area-inset-bottom)); background: linear-gradient(to top, var(--bg) 70%, transparent);
  margin-bottom: calc(-1 * max(var(--gutter), env(safe-area-inset-bottom))); /* hebt den unteren Rand des Bildschirms auf: Leiste reicht bis zur Kante */
}
#btn-wiz-next, #btn-start { flex: 1; min-height: 68px; font-size: var(--text-2xl); font-family: var(--display); display: flex; align-items: center; justify-content: center; gap: var(--space-2); }
#btn-wiz-next svg.next { width: 24px; height: 24px; }

```

- [ ] **Schritt 7: DESIGN.md ergänzen**

Im Farben-Abschnitt nach der Zeile `- **Siegfarben** nur als Hintergrund am Spielende.` einfügen:
```markdown
- **Chronik:** Nacht-Balken #5a6cb4 (`--chron-night`), Tag-Balken im Morgenrot-Akzent #f0ad6e (`--chron-day`).
- **Hauptknopf:** folgt dem Akzent des Bildschirms (Tag Morgenrot, Start Kerzengold); nachts dunkler Bernstein mit Rand #b8913f.
```

- [ ] **Schritt 8: Tests grün**

Run: `node --test tests/css.test.js && node tests/e2e/design.cjs http://localhost:8080/ && npm test`
Expected: `# pass 2`; **alle** bisherigen Design-Prüfungen `ok` (der Block-Ersatz darf A05, A13b, A16 nicht brechen).

- [ ] **Schritt 9: Commit**

```bash
git add styles.css DESIGN.md tests/css.test.js tests/e2e/design.cjs
git commit -m "Tokens: Hauptknopf folgt Tag und Nacht, Chronik-Farben als Tokens, Titel und Einrichtung auf Stufen" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** IMP-AUDIT-09, IMP-AUDIT-16 (CSS-Teil), SLOP-GATE-07, SLOP-GATE-17

---

### Task 5.14: Gestapelte Lichtschichten und Sprite-Preload entfernen

**Impeccable:** `/impeccable quieter` (Lichtschichten), `/impeccable distill` (tote Reste). Der Preload wird nicht als Ladezeit-Optimierung entfernt (E8). Grund ist die Konsolenwarnung bei jedem Laden.

**Befunde geprüft:**
- Drei Lichtschichten für einen Lichtkreis: Karten-Radial (`styles.css:496`), Medaillon-Radial (`:522`), Figur-Glow `drop-shadow` (`:524`). Der Medaillon-Radial bleibt (DESIGN.md „Figur im weichen Lichtkreis“), die anderen beiden entfallen (SLOP-AUDIT-07).
- CSS-Sonnenaufgang `#play::before` (`:642-647`) liegt zusätzlich über dem WebGL-Sonnenaufgang, wenn die Effekt-Ebene läuft (SLOP-AUDIT-07).
- `index.html:15` `<link rel="preload" href="icons/sprite.svg" as="image">` passt nicht zur Nutzung per `<use>`. Folge: Warnung „preloaded … but not used“ und zwei Anfragen (CRIT-B-02, PLAYTEST-12, IMP-AUDIT-13).
- Tote CSS-Reste: leerer Kommentar `/* Spielende: Sieger erscheint größer */` (`:648`), doppelte Zeile `.menu-group > * { margin: 0; }` (`:704-705`) (SLOP-AUDIT-13).

**Files:**
- Modify: `index.html:15` (löschen)
- Modify: `styles.css:494-497` (`.card-front` Hintergrund), `:524`, nach `:647`, `:648` (löschen), `:705` (löschen)
- Test: `tests/e2e/design.cjs`

**Interfaces:**
- Keine neuen Namen.

- [ ] **Schritt 1: Browser-Prüfung ergänzen**

```js
  // SLOP-AUDIT-07: ein Lichtkreis, kein CSS-Sonnenaufgang über WebGL; CRIT-B-02, PLAYTEST-12, IMP-AUDIT-13: keine Preload-Warnung
  async A07c_lichtschichten(browser) {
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
```

- [ ] **Schritt 2: Prüfung zeigt den Befund**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A07c`
Expected: `FAIL A07c_lichtschichten: Karte mit 2 Verläufen (Radial-Schein doppelt)`

- [ ] **Schritt 3: Implementierung**

`index.html:15` (`<link rel="preload" href="icons/sprite.svg" as="image" …>`) löschen.

In `styles.css` den Hintergrund von `.card-front` ersetzen (die Zeilen `background:` / `radial-gradient(…)` / `linear-gradient(…)`):
```css
  background: linear-gradient(170deg, color-mix(in srgb, var(--panel) 92%, white 3%), var(--panel));
```
Zeile 524 ersetzen:
```css
#step-icon svg.figure { width: 70%; height: 70%; fill: currentColor; color: var(--accent); }
```
Nach Zeile 647 (`body.day #play::before { … }`) einfügen:
```css
/* Mit Effekt-Ebene geht die Sonne in der Szene auf; der CSS-Schein ist nur der Rückfall ohne WebGL */
body.fx #play::before { display: none; }
```
Zeile 648 (`/* Spielende: Sieger erscheint größer */`) und die doppelte Zeile 705 (`.menu-group > * { margin: 0; }`, zweites Vorkommen) löschen.

- [ ] **Schritt 4: Tests grün**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A07c && npm test && node tests/e2e/smoke.cjs http://localhost:8080/`
Expected: `ok   A07c_lichtschichten: ein Lichtkreis, keine Preload-Warnung`; `tests/pwa.test.js` bleibt grün (Sprite steht weiter in `SHELL` von `sw.js`).

- [ ] **Schritt 5: Commit**

```bash
git add index.html styles.css tests/e2e/design.cjs
git commit -m "Ein Lichtkreis statt drei, kein CSS-Sonnenaufgang über der Szene, Sprite-Preload entfernt" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** SLOP-AUDIT-07, CRIT-B-02, PLAYTEST-12, IMP-AUDIT-13, SLOP-AUDIT-13 (CSS-Teil)

---

### Task 5.15: Kleinere Texte: Fall-Hinweise, Einrichtung, Chronik-Buchung, Begriffe

**Impeccable:** `/impeccable clarify`, `/impeccable typeset`, Skill `design:ux-copy`.

**Befunde geprüft:**
- Fall-Hinweise 12,48 px, bis zu vier Zeilen (`styles.css:380`) (SLOP-GATE-14). Die Texte selbst stehen in `js/flow.js:20-25` (Spur Logik). Hier wird nur die Größe angehoben, das Kürzen gehört in die Logik-Planung.
- Einrichtung Schritt 3: Der Absatz `index.html:84` wiederholt die Unterzeile des Schalters (`:85`) und die Hilfe (SLOP-AUDIT-09).
- Chronik bucht einen Tod mit der Phase des Markierens (`js/app.js:655`). Beim „Opfer verkünden“ (Tag) markierte Nachtopfer erscheinen als „Tag 1: Seherin stirbt“ (CRIT-A-25). Der Kontrast-Teil von CRIT-A-25 ist mit `--chron-night` in Task 5.13 erledigt.
- „Sound“ und „Ton“ gemischt: „Für diesen Schritt fehlt der Sound“ (`js/app.js:389`), Überschrift „Sonder-Sounds“ (`index.html:268`) (CRIT-A-20). Festlegung: „Ton“ für Aktionen und Meldungen, „Klang“ für Einstellungen und Sammlungen.
- „Jeden Morgen“ bricht neben „Jeden 2.“/„Jeden 3.“ um (`index.html:69`, SLOP-GATE-16, der Rest dieses Befunds steckt in Task 5.7).

**Files:**
- Modify: `styles.css:380`
- Modify: `index.html:69`, `:84`, `:268`
- Modify: `js/app.js:389`, `:655`
- Modify: `package.json:9` (Design-Prüfungen in `npm run e2e`; Datei ohne Spur, Grund: Regressionsschutz)
- Test: `tests/e2e/design.cjs`

**Interfaces:**
- Keine neuen Namen.

- [ ] **Schritt 1: Browser-Prüfung ergänzen**

```js
  // SLOP-GATE-14, SLOP-AUDIT-09, CRIT-A-25, CRIT-A-20
  async A25_texte(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { mode: 'standard', chosen: { standard: STD }, started: false } });
    await p.click('#btn-setup');
    const notes = await p.locator('.wiz-step[data-step="3"] > p.note').count();
    ok(notes === 0, `Einrichtung Schritt 3: ${notes} wiederholender Absatz`);
    await p.goto(url);
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('werwolf-setup')); s.started = true; localStorage.setItem('werwolf-setup', JSON.stringify(s)); });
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
    await context.close();
    ok(!/Sound/.test(heading), `Begriff gemischt: „${heading}“`);
    return { errors, info: `Fall-Hinweis ${small} px` };
  },
```

- [ ] **Schritt 2: Prüfung zeigt den Befund**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A25`
Expected: `FAIL A25_texte: Einrichtung Schritt 3: 1 wiederholender Absatz`

- [ ] **Schritt 3: Implementierung**

`styles.css:380` ersetzen:
```css
#cases button small { font-size: var(--text-s); color: var(--muted); line-height: 1.3; }
```
`index.html:69` ersetzen: `<button data-every="1" aria-pressed="true">Jeden Tag</button>`
`index.html:84` (`<p class="note">Mit Namen zeigt die App …</p>`) löschen.
`index.html:268`: Überschrift `Sonder-Sounds` → `Sonder-Klänge`.
`js/app.js:389` ersetzen:
```js
  return 'Für diesen Schritt fehlt der Ton';
```
`js/app.js:655` ersetzen:
```js
  // Beim Opfer-Schritt markierte Tode geschahen in der Nacht davor (verkündet wird nur am Morgen)
  const phase = g.ended ? 'day' : currentStep(g).id === 'opfer' ? 'night' : currentStep(g).phase;
```
`package.json:9` ersetzen:
```json
    "e2e": "node tests/e2e/smoke.cjs http://localhost:8080/ && node tests/e2e/journeys.cjs http://localhost:8080/ && node tests/e2e/design.cjs http://localhost:8080/"
```

- [ ] **Schritt 4: Tests grün**

Run: `node tests/e2e/design.cjs http://localhost:8080/ A25 && npm test && npm run e2e`
Expected: `ok   A25_texte: Fall-Hinweis 14.4 px`; Smoke, alle Journeys (L_chronicle prüft „Seherin stirbt“ weiter) und **alle** Design-Prüfungen `ok`.

- [ ] **Schritt 5: Commit**

```bash
git add styles.css index.html js/app.js package.json tests/e2e/design.cjs
git commit -m "Texte: größere Fall-Hinweise, kein doppelter Einrichtungstext, Nachtopfer als Nacht gebucht, Ton/Klang einheitlich" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** SLOP-GATE-14, SLOP-AUDIT-09, CRIT-A-25, CRIT-A-20

---

### Verworfen

| Befund | Grund |
|---|---|
| CRIT-A-11, IMP-AUDIT-02, SLOP-AUDIT-04 | Linienfarbe unter 3:1 ist ein reiner Kontrast-Befund. Fällt unter E8 (keine Barrierefreiheits-Tasks). |
| IMP-AUDIT-04 | Textskalierung 150/200 % fällt unter E8 (Textzoom). |
| IMP-AUDIT-05 | Forced Colors fällt unter E8. |
| IMP-AUDIT-06 | Senkrechtes Wischen auf Reglern: Touch-Bedienung, nach E8 ausgeklammert. Hinweis an den Orchestrator: Wird das als echter Funktionsfehler eingestuft (Lautstärke verstellt sich beim Scrollen), gehört es als eigener Task in `js/controls.js`. |
| IMP-AUDIT-07 | Service Worker lädt bei jeder Cache-Version alles neu: Offline/Ladezeit, E8. |
| CRIT-A-29 | Fokusring überdeckt Label: Fokus-Darstellung, E8. |
| CRIT-A-09 (Teil Tränke auf der Bühne) | Der Hexen-Stand ist Erzähler-Wissen und auf dem Handy gewollt. Der vorgeschlagene „TV-Modus“ ist eine neue Funktion, kein Fehler. Der Teil Hausregel ist in Task 5.8 behoben. |
| CRIT-A-26 (Teil Ring pulsiert / Antippen stoppt) | Nicht verworfen, nur verschoben: Phase 6, Task 6.1 (Glimmen per `opacity`, Medaillon stoppt den Ton). |
| CRIT-A-27 | Menü in Unterblätter aufteilen ist ein Umbau der Informationsarchitektur, kein Befund-Fix. Gehört in Phase 8 (Impeccable polish/animate) und braucht eine Entscheidung des Nutzers. |
| CRIT-A-28 | Werwolf-Opfer im Dashboard erfassen ist eine neue Funktion (Skill `shape`), kein Fehler. |
| IMP-AUDIT-03 (Teil „→ auf fokussiertem Knopf blättert“) | Gewollt: Klicker und Fernbedienungen senden ←/→ und müssen immer blättern. Nur der Hilfetext war falsch (Task 5.10). |
| SLOP-GATE-14 (Teil Texte kürzen) | Die Fall-Texte stehen in `js/flow.js` (Spur Logik). Hier wird nur die Größe angehoben (Task 5.15). Das Kürzen geht an die Logik-Planung. |


### Task 5.16: Regler verstellen sich nicht beim Scrollen (Entscheidung des Nutzers am 22.12.2026)

**Skill:** `impeccable` (adapt), `test-playable-web-games` (Touch-Gesten). Läuft als letzter Task der Phase 5.

**Befund geprüft:** Im Menü (5 Regler, `index.html:278–295`) und im Einrichtungsschritt „Klang & Los“ (`#volume`) verändert ein senkrechtes Wischen, das auf einem Regler beginnt, den Wert, während das Menü scrollt (IMP-AUDIT-06: „Atmosphäre“ 0,7 → 0,5 bei −250 px Wischen, gemessen mit CDP-Touch).

**Files:**
- Create: `js/slider-guard.js` (reine Richtungsentscheidung + Wächter für ein `<input type="range">`)
- Modify: `js/app.js` (nach der Regler-Verdrahtung um Zeile 813–840: Wächter für `#volume`, `#menu-volume` und alle `[data-level]` anmelden)
- Modify: `styles.css:282` (`touch-action: pan-y` für `input[type="range"]`)
- Modify: `sw.js` (Liste `SHELL`: `js/slider-guard.js` ergänzen; `CACHE` NICHT ändern; tests/pwa.test.js verlangt jede Datei in `js/`)
- Test: `tests/slider-guard.test.js`, `tests/e2e/design.cjs` (Abschnitt „Regler-Wischen“)

**Interfaces:**
- Produces: `gestureAxis(dx: number, dy: number, threshold = 8): 'x' | 'y' | null`, `guardSlider(el: HTMLInputElement): () => void` (gibt eine Abmeldefunktion zurück).

- [ ] **Schritt 1: Failing Unit-Test**

```js
// tests/slider-guard.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gestureAxis, guardSlider } from '../js/slider-guard.js';

test('gestureAxis: unter der Schwelle noch keine Richtung', () => {
  assert.equal(gestureAxis(3, 5), null);
});

test('gestureAxis: waagerecht und senkrecht', () => {
  assert.equal(gestureAxis(12, 4), 'x');
  assert.equal(gestureAxis(-2, -30), 'y');
});

function fakeSlider(value) {
  const handlers = {};
  return {
    value,
    addEventListener: (type, fn) => { (handlers[type] ||= []).push(fn); },
    removeEventListener: (type, fn) => { handlers[type] = (handlers[type] || []).filter((h) => h !== fn); },
    fire(type, ev = {}) {
      let stopped = false;
      const e = { pointerType: 'touch', clientX: 0, clientY: 0, ...ev, stopImmediatePropagation: () => { stopped = true; } };
      for (const h of handlers[type] || []) h(e);
      return stopped;
    },
  };
}

test('guardSlider: senkrechtes Wischen setzt den Wert zurück und schluckt input', () => {
  const el = fakeSlider('0.7');
  guardSlider(el);
  el.fire('pointerdown', { clientX: 100, clientY: 300 });
  el.fire('pointermove', { clientX: 102, clientY: 250 });
  el.value = '0.5';
  assert.equal(el.fire('input'), true);
  assert.equal(el.value, '0.7');
  el.fire('pointerup', { clientX: 102, clientY: 50 });
  assert.equal(el.value, '0.7');
});

test('guardSlider: waagerechtes Ziehen ändert den Wert', () => {
  const el = fakeSlider('0.7');
  guardSlider(el);
  el.fire('pointerdown', { clientX: 100, clientY: 300 });
  el.fire('pointermove', { clientX: 140, clientY: 302 });
  el.value = '0.9';
  assert.equal(el.fire('input'), false);
  el.fire('pointerup', { clientX: 140, clientY: 302 });
  assert.equal(el.value, '0.9');
});

test('guardSlider: Maus und Tastatur bleiben unberührt', () => {
  const el = fakeSlider('0.7');
  guardSlider(el);
  el.fire('pointerdown', { pointerType: 'mouse', clientX: 100, clientY: 300 });
  el.value = '0.2';
  assert.equal(el.fire('input'), false);
  assert.equal(el.value, '0.2');
});
```

- [ ] **Schritt 2: Ausführen, Fehlschlag prüfen**

Run: `node --test tests/slider-guard.test.js`
Expected: FAIL mit `Cannot find module '…/js/slider-guard.js'`.

- [ ] **Schritt 3: Implementierung**

```js
// js/slider-guard.js
// Schützt Regler vor Fehlbedienung beim Scrollen: Ein Touch-Wischen, das senkrecht beginnt,
// verändert den Wert nicht. Waagerechtes Ziehen, Maus und Tastatur funktionieren wie gewohnt.

export function gestureAxis(dx, dy, threshold = 8) {
  if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return null;
  return Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
}

export function guardSlider(el) {
  let start = null;
  let axis = null;
  const down = (e) => {
    if (e.pointerType !== 'touch') { start = null; return; }
    start = { x: e.clientX, y: e.clientY, value: el.value };
    axis = null;
  };
  const move = (e) => {
    if (!start || axis) return;
    axis = gestureAxis(e.clientX - start.x, e.clientY - start.y);
  };
  const input = (e) => {
    if (!start || axis === 'x') return;
    el.value = start.value;
    e.stopImmediatePropagation();
  };
  const up = () => {
    if (start && axis !== 'x') el.value = start.value;
    start = null;
    axis = null;
  };
  const pairs = [['pointerdown', down], ['pointermove', move], ['input', input], ['pointerup', up], ['pointercancel', up]];
  for (const [type, fn] of pairs) el.addEventListener(type, fn, type === 'input' ? { capture: true } : undefined);
  return () => { for (const [type, fn] of pairs) el.removeEventListener(type, fn, type === 'input' ? { capture: true } : undefined); };
}
```

Hinweis: Ein einzelnes Antippen der Leiste ohne Ziehen ändert den Wert bewusst nicht mehr (Schutz im Dunkeln); Ziehen am Griff waagerecht funktioniert.

- [ ] **Schritt 4: Unit-Test grün**

Run: `node --test tests/slider-guard.test.js`
Expected: 5 Tests PASS.

- [ ] **Schritt 5: Anmelden in `js/app.js`** (oben bei den Importen und nach der Regler-Verdrahtung)

```js
import { guardSlider } from './slider-guard.js';
// … nach $('menu-volume').addEventListener(...) und der [data-level]-Schleife:
for (const el of document.querySelectorAll('#volume, #menu-volume, [data-level]')) guardSlider(el);
```

In `styles.css` im Block `input[type="range"] {` (Zeile 282) ergänzen: `touch-action: pan-y;`
In `sw.js` in `SHELL` nach `'js/roles.js',` ergänzen: `'js/slider-guard.js',`

- [ ] **Schritt 6: Browser-Prüfung** in `tests/e2e/design.cjs` als eigener Abschnitt (CDP-Touch wie im Audit):

```js
// Abschnitt „Regler-Wischen“ in tests/e2e/design.cjs
async function swipeOnSlider(page, selector, dy) {
  const cdp = await page.context().newCDPSession(page);
  const box = await page.locator(selector).boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 10; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 2, y: y + (dy * i) / 10 }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
// Menü öffnen (#btn-menu bzw. Selektor aus tests/e2e/controls.cjs), dann:
const before = await page.inputValue('#menu-level-atmo');
await swipeOnSlider(page, '#menu-level-atmo', -250);
const after = await page.inputValue('#menu-level-atmo');
if (before !== after) throw new Error(`Regler verstellt beim Wischen: ${before} → ${after}`);
```

Der Browser-Kontext dafür braucht `hasTouch: true` und `viewport: { width: 390, height: 844 }`.

Run: `npm run serve >/dev/null 2>&1 & sleep 1; node tests/e2e/design.cjs http://localhost:8080/; kill %1`
Expected: kein Fehler; vor dem Fix (mit `git stash`) wirft der Abschnitt „Regler verstellt beim Wischen: 0.7 → 0.5“.

- [ ] **Schritt 7: Alle Tests, Commit**

```bash
npm test
git add js/slider-guard.js js/app.js styles.css sw.js tests/slider-guard.test.js tests/e2e/design.cjs
git commit -m "Regler: senkrechtes Wischen verstellt keine Lautstärke mehr"
```

**Behebt:** IMP-AUDIT-06

---

## Phase 6: Animationen und Akku

Diese Phase senkt die Dauerlast der beiden WebGL-Szenen und der CSS-Animationen über einen Spielabend von ein bis zwei Stunden. Wo nichts passiert, wird seltener oder gar nicht gezeichnet. Die Schleifen wachen nicht mehr bei jedem Bildschirmtakt auf, und nach dem Spiel wird freigegeben, was keiner mehr braucht. Jeder Task misst vorher und nachher mit einem Skript und hat einen festen Zielwert.

**Spur UI, streng nacheinander, nach Phase 5.** Task 6.11 ändert `index.html` großflächig (Sprite inline). Deshalb liegt er spät, damit Phase-5-Änderungen an `index.html` nicht kollidieren.

**Gemeinsam für alle Tasks**
- Server: `python3 -m http.server 8080` (eigenes Terminal).
- Messungen stehen in `tests/e2e/perf.cjs` (Task 6.1 legt die Datei an, jeder Task fügt eine Messung im Objekt `checks` vor der schließenden Zeile `};` ein). Aufruf: `node tests/e2e/perf.cjs http://localhost:8080/ <Name>`. Jede Messung gibt ihre Werte aus und schlägt fehl, wenn der Zielwert verfehlt wird. Messgrößen je Sekunde: `raf` (rAF-Aufrufe), `frames` (rAF-Rückrufe mit mindestens einem WebGL-Draw), `draws` (drawArrays/drawElements), `recalcs` (CDP `RecalcStyleCount`), `task` (CDP `TaskDuration`, s/s), `timers` (setTimeout je Datei unter `/js/`), dazu `sources` (AudioBufferSources im Messfenster) und `live` (nicht verlorene WebGL-Kontexte).
- Gemessen wird in Chromium mit SwiftShader. Absolute Zeiten sind überzeichnet, Takt- und Zählwerte sind belastbar. Zielwerte sind Obergrenzen mit Puffer.
- Vor jedem Commit: `npm test` grün, danach `npm run e2e` (smoke, journeys, design) grün. `CACHE` in `sw.js` wird **nicht** hochgezählt.
- Zeilenangaben beziehen sich auf den Stand vor Phase 5. Die Stelle findet man über den zitierten Code.
- Ausgangswerte aus `audit/ANIM.md`: Titel 60 rAF/s, 60 Bilder/s, 120 Draws/s. Spiel „voll“ 60 rAF/s, 30 Bilder/s, 90 Draws/s, im Menü gleich. „Sparsam“ 20 Bilder/s, reduziert 20–30 Bilder/s. Einrichtung nach einem Spiel 30 Bilder/s, 2 Kontexte auf dem Titel. Glimmen 60 Recalcs/s.

### Tasks im Überblick

| Task | Titel | Behebt | Spur | parallelisierbar mit |
|---|---|---|---|---|
| 6.1 | Glimmen nur über `opacity`, Antippen der Figur stoppt den Ton | ANIM-06, IMP-AUDIT-14, CRIT-A-26 | UI (+ Doku) | – (sequenziell) |
| 6.2 | Schleifen wachen per Zeitgeber auf statt bei jedem Bildschirmtakt | ANIM-09 | UI | – |
| 6.3 | Auflösungs-Anpassung misst gegen den Plan und erholt sich | ANIM-04 | UI | – |
| 6.4 | Leerlauf-Takt, „sparsam“ auf Abruf, Titel 30 Bilder/s | ANIM-01, IMP-AUDIT-08 | UI (+ Doku) | – |
| 6.5 | Offene Dialoge halten die Szenen an | ANIM-02 | UI | – |
| 6.6 | „Bewegung reduzieren“: Standbild statt Zeitlupe | ANIM-03 | UI (+ Doku) | – |
| 6.7 | Effekt-Ebene nach dem Spiel freigeben | ANIM-05 | UI | – |
| 6.8 | Nur zeichnen, was sichtbar ist | ANIM-10 | UI | – |
| 6.9 | Papierkorn aus dem Shader, Titel-Vignette über der Szene | ANIM-11, IMP-AUDIT-11 | UI | – |
| 6.10 | Funken-Rechteck erst nach dem Rendern lesen | IMP-AUDIT-12 | UI | – |
| 6.11 | Sprite inline: keine wachsenden Dokument-Kopien | ANIM-08 | UI | – |
| 6.12 | Umgebungsgeräusche im Hintergrund aus, nächsten Ton vorladen | ANIM-12, ANIM-13 | UI | – |

---

### Task 6.1: Glimmen nur über `opacity`, Antippen der Figur stoppt den Ton

**Skill:** `optimize-web-animations`, `/impeccable animate`.

**Befunde geprüft:** `styles.css:534-537` animiert `box-shadow` mit vier gegen drei Schatten. Der Browser interpoliert das diskret (harter Wechsel) und rechnet trotzdem 60 Style-Recalcs/s (ANIM-06, IMP-AUDIT-14). DESIGN.md:173 verspricht einen pulsierenden Ring, und es gibt keinen Weg, einen laufenden Ton durch Antippen zu stoppen (CRIT-A-26).

**Files:**
- Create: `tests/e2e/perf.cjs`
- Modify: `styles.css:533-537` (Glimmen), `:655` (reduzierte Bewegung)
- Modify: `js/app.js` (Listener nach `$('btn-replay').addEventListener('click', doRepeat);` aus Task 5.6)
- Modify: `DESIGN.md:173` (fremde Spur **Doku**, Grund: Beschreibung des Glimmens)
- Modify: `package.json` (Skript `perf`)

**Interfaces:**
- Produces: Mess-Gerüst `tests/e2e/perf.cjs` mit `open(browser, { setup, viewport, ctx })` → `{ context, page, cdp, errors }`, `measure(page, cdp, ms)` → `{ raf, frames, draws, recalcs, task, timers, sources, live }`, `label(p)`, `advance(p)`, `toStep(p, name)`, `hide(p, on)` (simuliert verborgenen Tab), `STD`, Objekt `checks`.
- Produces: Pseudo-Element `#step-card::after` als Glimm-Ring.

- [ ] **Schritt 1: Mess-Gerüst und erste Messung anlegen**

`tests/e2e/perf.cjs`:
```js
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

async function open(browser, { setup = {}, viewport = { width: 390, height: 844 }, ctx = {} } = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, ...ctx });
  await context.addInitScript(INSTRUMENT);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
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
    const { context, page: p, cdp, errors } = await open(browser, { setup: { fx: 'aus', chosen: { standard: STD } } });
    await p.click('#btn-quick');
    await p.waitForFunction(() => document.body.classList.contains('playing'), null, { timeout: 5000 });
    await p.click('#step-icon');
    const stopped = await p.evaluate(() => !document.body.classList.contains('playing'));
    await p.waitForTimeout(1500);
    await p.evaluate(() => document.body.classList.add('playing')); // Glimmen dauerhaft an
    const r = await measure(p, cdp, 4000);
    const props = await p.evaluate(() => [...new Set(document.getAnimations()
      .flatMap((a) => a.effect.getKeyframes())
      .flatMap((k) => Object.keys(k).filter((x) => !['offset', 'computedOffset', 'easing', 'composite'].includes(x))))]);
    await context.close();
    console.log(`  ANIM06: ${fmt(r)} · animiert: ${props.join(', ')}`);
    ok(stopped, 'Antippen der Figur stoppt den Ton nicht');
    ok(props.every((x) => x === 'opacity'), `animiert nicht nur opacity: ${props.join(', ')}`);
    ok(r.recalcs <= 5, `Glimmen: ${r.recalcs} Recalcs/s (Ziel ≤ 5)`);
    return { errors, info: `${r.recalcs} Recalcs/s` };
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
```

- [ ] **Schritt 2: Messung zeigt den Befund**

Run: `node tests/e2e/perf.cjs http://localhost:8080/ ANIM06`
Expected: `FAIL ANIM06_glimmen: Antippen der Figur stoppt den Ton nicht` (danach in der Konsolenzeile `animiert: box-shadow`, Recalcs um 60/s)

- [ ] **Schritt 3: Implementierung `styles.css`**

Zeilen 533-537 (Kommentar „Läuft ein Sound …“, `body.playing #step-card .card-front { animation: glow … }`, `@keyframes glow { … }`) ersetzen:
```css
/* Läuft ein Ton: ein Ring glimmt weich auf und ab. Nur opacity, damit der Compositor das allein erledigt */
#step-card { position: relative; }
#step-card::after {
  content: ''; position: absolute; inset: 7px; border-radius: calc(var(--radius-l) - 7px); pointer-events: none; opacity: 0;
  box-shadow: 0 0 0 1px var(--accent), inset 0 0 0 2px color-mix(in srgb, var(--accent) 30%, transparent);
}
body.playing #step-card::after { animation: glow-o 1.6s ease-in-out infinite; }
@keyframes glow-o { 50% { opacity: 1; } }
#step-icon { cursor: pointer; } /* Antippen stoppt den laufenden Ton */
```
In `@media (prefers-reduced-motion: reduce)` Zeile 655 ersetzen:
```css
  body.playing #step-card::after { animation: none; opacity: 1; } /* ruhiger Ring statt Glimmen */
```

- [ ] **Schritt 4: Implementierung `js/app.js`**

Nach `$('btn-replay').addEventListener('click', doRepeat);` einfügen:
```js
// Figur antippen: laufenden Ton beenden (Glimm-Ring zeigt, dass einer läuft)
$('step-icon').addEventListener('click', () => { if (document.body.classList.contains('playing')) audio.stopFx(); });
```

- [ ] **Schritt 5: Doku und Skript**

`DESIGN.md:173` ersetzen:
```markdown
- **Vignette:** Figur im weichen Lichtkreis (radialer Verlauf). Läuft ein Ton, glimmt ein Ring um die Karte weich auf und ab (nur Deckkraft); Antippen der Figur beendet den Ton.
```
In `package.json` unter `"scripts"` nach der Zeile `"e2e": …` einfügen:
```json
    "perf": "node tests/e2e/perf.cjs http://localhost:8080/",
```
(Beim Einfügen das Komma an der vorherigen Zeile beachten.)

- [ ] **Schritt 6: Messung grün**

Run: `node tests/e2e/perf.cjs http://localhost:8080/ ANIM06 && npm test && npm run e2e`
Expected: `ok   ANIM06_glimmen: ≤5 Recalcs/s`, Konsolenzeile `animiert: opacity`.

- [ ] **Schritt 7: Commit**

```bash
git add styles.css js/app.js DESIGN.md package.json tests/e2e/perf.cjs
git commit -m "Glimmen nur über Deckkraft, Antippen der Figur stoppt den Ton, Mess-Skript für Akku" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** ANIM-06, IMP-AUDIT-14, CRIT-A-26

---

### Task 6.2: Schleifen wachen per Zeitgeber auf statt bei jedem Bildschirmtakt

**Skill:** `optimize-web-animations`.

**Befund geprüft:** `js/fx.js:553` hängt den nächsten rAF vor der Takt-Prüfung ein: 60 Aufwachvorgänge/s für 30 Bilder/s (bei 120 Hz 120/s). `js/title-scene.js:699` macht dasselbe.

**Files:**
- Modify: `js/fx.js` (neue Funktion `frameGap` nach `arcTarget`; Konstruktor; `kick()` :521-526; `stop()` :539-542; `frame()` :544-575; `dispose()` :609-611)
- Modify: `js/title-scene.js` (neue Funktion `titleGap` nach `sceneSettings`; `kick()` :676-681; `stop()`; `frame()` :698-720)
- Test: `tests/fx.test.js`, `tests/title-scene.test.js`, `tests/e2e/perf.cjs`

**Interfaces:**
- Produces: `export function frameGap({ quality, sparks })` in `js/fx.js` → Millisekunden bis zum nächsten Bild (`0` = nächster vsync, `null` = Schleife ruht bis `kick()`). Spätere Tasks erweitern das Argument-Objekt.
- Produces: `export function titleGap(settings, { push })` in `js/title-scene.js` → gleiche Bedeutung.
- Produces: Methode `schedule(gap)` und Feld `timer` in `FxLayer` und `TitleScene`. `kick()` bricht einen wartenden Zeitgeber ab und zeichnet sofort.

- [ ] **Schritt 1: Unit-Tests schreiben**

An `tests/fx.test.js` anhängen (Import oben um `frameGap` und `GAME_FPS` erweitern: `import { sunSpot, gameScale, frameGap, GAME_FPS } from '../js/fx.js';`):
```js
test('Takt: Funken flüssig, sonst gedeckelt je Qualität', () => {
  assert.equal(frameGap({ quality: 'voll', sparks: true }), 0);
  assert.equal(frameGap({ quality: 'voll' }), 1000 / GAME_FPS.voll);
  assert.equal(frameGap({ quality: 'sparsam' }), 1000 / GAME_FPS.sparsam);
});
```
An `tests/title-scene.test.js` anhängen (Import um `titleGap` erweitern):
```js
test('Titelszene: Takt aus der Bildrate, Kamerafahrt flüssig', () => {
  const st = sceneSettings('sparsam');
  assert.equal(titleGap(st), 1000 / st.fps);
  assert.equal(titleGap(st, { push: true }), 0);
});
```

- [ ] **Schritt 2: Tests schlagen fehl**

Run: `node --test tests/fx.test.js tests/title-scene.test.js`
Expected: FAIL mit `does not provide an export named 'frameGap'`

- [ ] **Schritt 3: Messung ergänzen**

In `checks` von `tests/e2e/perf.cjs`:
```js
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
```

- [ ] **Schritt 4: Messung zeigt den Befund**

Run: `node tests/e2e/perf.cjs http://localhost:8080/ ANIM09`
Expected: `FAIL ANIM09_takt: Spiel: 6x rAF/s für 3x Bilder/s` (der Titel besteht vorher knapp, weil er mit 60 Bildern/s zeichnet)

- [ ] **Schritt 5: Implementierung `js/fx.js`**

Nach `arcTarget` einfügen:
```js
// Abstand bis zum nächsten Bild in ms: 0 = nächster Bildschirmtakt, null = Schleife ruht bis kick()
export function frameGap({ quality, sparks = false }) {
  if (sparks) return 0; // Funken laufen flüssig
  return 1000 / (GAME_FPS[quality] ?? 20);
}
```
Im Konstruktor nach `this.raf = 0;` einfügen: `this.timer = 0; // wartender Zeitgeber bis zum nächsten Bild`
`kick()` und `stop()` ersetzen:
```js
  // Schleife anstoßen: zeichnet sofort; ein wartender Zeitgeber wird abgebrochen
  kick() {
    if (!this.renderer || this.raf || document.hidden) return;
    if (this.timer) { clearTimeout(this.timer); this.timer = 0; } else this.last = performance.now();
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  // nächstes Bild planen: kurz vor Ablauf per Zeitgeber, dann im Bildschirmtakt zeichnen
  schedule(gap) {
    if (gap === null || !this.renderer || document.hidden) return;
    if (gap <= 0) { this.raf = requestAnimationFrame((t) => this.frame(t)); return; }
    const wait = Math.max(0, gap - (performance.now() - this.last) - 4);
    this.timer = setTimeout(() => { this.timer = 0; this.raf = requestAnimationFrame((t) => this.frame(t)); }, wait);
  }

  gap() {
    return frameGap({ quality: this.quality, sparks: this.clock < this.alive });
  }
```
```js
  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    clearTimeout(this.timer);
    this.raf = this.timer = 0;
  }
```
In `frame()` die Zeilen von `this.raf = requestAnimationFrame((t) => this.frame(t));` bis einschließlich `this.lastDraw = now;` ersetzen:
```js
    const sparks = this.clock < this.alive;
    const real = now - this.last;
    const dt = Math.min(0.1, real / 1000) * this.speed;
    this.last = now;
```
Am Ende von `frame()` die Zeile `this.draw();` ersetzen:
```js
    this.draw();
    this.schedule(this.gap());
```
Die Zeile `this.lastDraw = 0;` gibt es danach nicht mehr (sie stand nur in `kick()`).

- [ ] **Schritt 6: Implementierung `js/title-scene.js`**

Nach `sceneSettings` einfügen:
```js
// Abstand bis zum nächsten Bild in ms: 0 = nächster Bildschirmtakt (Kamerafahrt), null = ruht bis kick()
export function titleGap(st, { push = false } = {}) {
  if (push) return 0;
  return 1000 / st.fps;
}
```
Im Konstruktor nach `this.raf = 0;` einfügen: `this.timer = 0;`
`kick()` und `stop()` ersetzen:
```js
  kick() {
    if (!this.renderer || this.raf || this.entered || document.hidden) return;
    if (this.timer) { clearTimeout(this.timer); this.timer = 0; } else this.last = performance.now();
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  schedule(gap) {
    if (gap === null || !this.renderer || this.entered || document.hidden) return;
    if (gap <= 0) { this.raf = requestAnimationFrame((t) => this.frame(t)); return; }
    const wait = Math.max(0, gap - (performance.now() - this.last) - 4);
    this.timer = setTimeout(() => { this.timer = 0; this.raf = requestAnimationFrame((t) => this.frame(t)); }, wait);
  }

  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    clearTimeout(this.timer);
    this.raf = this.timer = 0;
  }
```
In `frame()` die ersten vier Zeilen (`this.raf = requestAnimationFrame(…)`, `const minGap = …`, `if (this.lastDraw && …) return;`, `const real = now - this.last;`) und die Zeile `this.lastDraw = now;` ersetzen:
```js
    this.raf = 0;
    const real = now - this.last;
```
Am Ende von `frame()` `this.draw();` ersetzen:
```js
    this.draw();
    this.schedule(titleGap(this.settings, { push: !!this.push }));
```

- [ ] **Schritt 7: Tests grün**

Run: `node --test tests/fx.test.js tests/title-scene.test.js && node tests/e2e/perf.cjs http://localhost:8080/ ANIM09 && npm test && npm run e2e`
Expected: alle Unit-Tests `ok`; `ok   ANIM09_takt: Titel ≈60/60, Spiel ≈31/30` (rAF und Bilder gleich auf); E2E grün (Mond-Platzierung in `controls.cjs` ebenfalls: `node tests/e2e/controls.cjs http://localhost:8080/`).

- [ ] **Schritt 8: Commit**

```bash
git add js/fx.js js/title-scene.js tests/fx.test.js tests/title-scene.test.js tests/e2e/perf.cjs
git commit -m "Szenen planen das nächste Bild per Zeitgeber statt bei jedem Bildschirmtakt aufzuwachen" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** ANIM-09

---

### Task 6.3: Auflösungs-Anpassung misst gegen den Plan und erholt sich

**Skill:** `optimize-web-animations`.

**Befund geprüft:** `js/fx.js:529-537` und `js/title-scene.js:689-696` haben folgende Fehler: gleitender Mittelwert, Werte über 250 ms werden verworfen (das langsame TV passt sich nie an), es geht nur nach unten, und einzelne Spitzen bei Dialog oder Schrittwechsel senken dauerhaft. `setQuality` (`js/fx.js:126-131`) setzt `scale` nicht zurück. Das ist wichtig vor Task 6.4: Mit Leerlauf-Takt (12 Bilder/s) würde der alte Vergleich gegen 30 Bilder/s die Auflösung fälschlich senken.

**Files:**
- Modify: `js/fx.js` (Import und Weiterreichen von `adaptScale`/`adaptState`; Konstruktor; `setQuality()`; `handle()`; `watchLayout()` in `onDialog`; `schedule()`; `kick()`; `adapt()` löschen; `frame()`)
- Modify: `js/title-scene.js` (neue Funktionen `adaptState`/`adaptScale` nach `titleGap`, Konstruktor, `adapt()` löschen, `frame()`, `schedule()`, `kick()`)
- Test: `tests/fx.test.js`, `tests/e2e/perf.cjs`

**Interfaces:**
- Consumes: `schedule(gap)`, `frameGap`, `titleGap` aus Task 6.2.
- Produces: `export function adaptScale(st, ms, target, now)` in `js/title-scene.js`, von `js/fx.js` weitergereicht. `st = { scale, samples, okSince, ignoreUntil }` wird verändert, Rückgabe ist die neue Skala (0,5 bis 1). `export function adaptState()` → frischer Zustand. Feld `planned` (geplanter Abstand des laufenden Bildes, 0 = nicht messen).

- [ ] **Schritt 1: Unit-Tests schreiben**

An `tests/fx.test.js` anhängen (Import um `adaptScale, adaptState` erweitern):
```js
test('Auflösung: senkt bei wiederholt langsamen Bildern, auch über 250 ms', () => {
  const st = adaptState();
  for (let i = 0; i < 24; i++) adaptScale(st, 400, 33, i * 400);
  assert.equal(st.scale, 0.8);
});

test('Auflösung: einzelne Spitzen und Sperrzeit ändern nichts', () => {
  const st = adaptState();
  for (let i = 0; i < 24; i++) adaptScale(st, i % 6 ? 34 : 500, 33, i * 34);
  assert.equal(st.scale, 1);
  st.ignoreUntil = 10_000;
  for (let i = 0; i < 48; i++) adaptScale(st, 200, 33, 9000 + i);
  assert.equal(st.scale, 1);
});

test('Auflösung: erholt sich nach 10 s pünktlicher Bilder, nie über 1', () => {
  const st = adaptState();
  for (let i = 0; i < 24; i++) adaptScale(st, 100, 33, i * 100);
  assert.equal(st.scale, 0.8);
  let t = 2400;
  for (; t < 2400 + 9000; t += 34) adaptScale(st, 34, 33, t);
  assert.equal(st.scale, 0.8);
  for (; t < 2400 + 12000; t += 34) adaptScale(st, 34, 33, t);
  assert.equal(st.scale, 1);
});

test('Auflösung: ohne geplanten Abstand (erstes Bild nach Pause) keine Messung', () => {
  const st = adaptState();
  for (let i = 0; i < 48; i++) adaptScale(st, 5000, 0, i);
  assert.equal(st.scale, 1);
  assert.equal(st.samples.length, 0);
});
```

- [ ] **Schritt 2: Tests schlagen fehl**

Run: `node --test tests/fx.test.js`
Expected: FAIL mit `does not provide an export named 'adaptScale'`

- [ ] **Schritt 3: Messung ergänzen**

```js
  // ANIM-04: Qualitätswechsel setzt die Auflösung zurück; Dialog-Spitzen senken sie nicht
  async ANIM04_aufloesung(browser) {
    const { context, page: p, cdp, errors } = await open(browser);
    await p.click('#btn-quick');
    await p.waitForTimeout(3000);
    await p.evaluate(() => { window.__fx.scale = 0.5; window.__fx.size(); });
    await p.click('#btn-menu');
    await p.click('#fx-quality button[data-fx="sparsam"]');
    await p.click('#fx-quality button[data-fx="voll"]');
    await p.waitForFunction(() => window.__fx?.renderer);
    const after = await p.evaluate(() => window.__fx.scale);
    await p.click('#btn-close');
    for (let i = 0; i < 6; i++) { await p.click('#btn-menu'); await p.waitForTimeout(300); await p.click('#btn-close'); await p.waitForTimeout(300); }
    await measure(p, cdp, 2000);
    const spikes = await p.evaluate(() => window.__fx.scale);
    await context.close();
    console.log(`  ANIM04: nach Qualitätswechsel ${after}, nach 6 Dialogen ${spikes}`);
    ok(after === 1, `Qualitätswechsel lässt Auflösung bei ${after}`);
    ok(spikes === 1, `Dialog-Spitzen senken die Auflösung auf ${spikes}`);
    return { errors, info: `Skala ${after} / ${spikes}` };
  },
```

- [ ] **Schritt 4: Messung zeigt den Befund**

Run: `node tests/e2e/perf.cjs http://localhost:8080/ ANIM04`
Expected: `FAIL ANIM04_aufloesung: Qualitätswechsel lässt Auflösung bei 0.5`

- [ ] **Schritt 5: Implementierung `js/title-scene.js` (gemeinsame Messung) und `js/fx.js`**

Die Funktionen stehen in `js/title-scene.js`, weil `js/fx.js` dieses Modul ohnehin importiert. So entsteht kein Import-Kreis. In `js/title-scene.js` nach `titleGap` einfügen:
```js
// Auflösung an das Gerät anpassen (nur die Optik). Gemessen wird das Verhältnis echter zu geplanter Bildabstand:
// Median über 24 Bilder > 1,5 → Auflösung × 0,8 (min. 0,5); 10 s lang ≤ 1,2 → × 1,25 (max. 1).
// Bilder ohne Plan (erstes nach Pause/kick) und während der Sperrzeit nach Schrittwechsel oder Dialog zählen nicht.
export function adaptState() {
  return { scale: 1, samples: [], okSince: 0, ignoreUntil: 0 };
}
export function adaptScale(st, ms, target, now) {
  if (!(target > 0) || now < st.ignoreUntil) return st.scale;
  st.samples.push(Math.min(10, ms / target));
  if (st.samples.length > 24) st.samples.shift();
  if (st.samples.length < 24) return st.scale;
  const median = [...st.samples].sort((a, b) => a - b)[12];
  if (median > 1.5) {
    st.okSince = now;
    if (st.scale > 0.5) { st.scale = Math.max(0.5, st.scale * 0.8); st.samples = []; }
  } else if (median > 1.2) {
    st.okSince = now;
  } else if (st.scale < 1 && now - st.okSince >= 10_000) {
    st.scale = Math.min(1, st.scale * 1.25);
    st.okSince = now;
    st.samples = [];
  }
  return st.scale;
}
```
In `js/fx.js` die Import-Zeile 7 ersetzen und die beiden Funktionen für Tests weiterreichen:
```js
import { SCENE_VERT, sceneFrag, FLY_VERT, FLY_FRAG, fireflyData, fireflyDensity, FOCUS, adaptScale, adaptState } from './title-scene.js';
export { adaptScale, adaptState }; // Tests prüfen die Anpassung über fx.js
```
Im Konstruktor von `FxLayer` die Zeilen `this.slow = 0; …` und `this.frames = 0;` ersetzen:
```js
    this.ad = adaptState(); // Messwerte der Auflösungs-Anpassung
    this.planned = 0; // geplanter Abstand des laufenden Bildes (0 = nicht messen)
```
`setQuality` ersetzen:
```js
  async setQuality(q) {
    if (!QUALITIES.includes(q) || q === this.quality) return;
    this.quality = q;
    this.scale = 1; // neue Stufe, neue Messung
    this.ad = adaptState();
    if (q === 'aus') return this.dispose();
    if (this.renderer) { this.dispose(); await this.ensure(); }
  }
```
In `handle()` als erste Zeile einfügen:
```js
    this.ad.ignoreUntil = performance.now() + 500; // Aufbau der Oberfläche ist kein Messwert
```
In `watchLayout()` in `onDialog` als erste Zeile einfügen:
```js
      this.ad.ignoreUntil = performance.now() + 500;
```
In `schedule()` als erste Zeile einfügen: `this.planned = gap ?? 0;`
In `kick()` vor `this.raf = requestAnimationFrame(…)` einfügen: `this.planned = 0;`
Die Methode `adapt(ms)` komplett löschen. In `frame()` die Zeile `if (!sparks) this.adapt(real);` ersetzen:
```js
    const s = adaptScale(this.ad, real, this.planned, now);
    if (s !== this.scale) { this.scale = s; this.size(); }
```
(`const sparks = …` darüber wird danach nicht mehr gebraucht und entfällt.)

- [ ] **Schritt 6: Implementierung `js/title-scene.js`**

(`adaptScale` und `adaptState` stehen seit Schritt 5 in derselben Datei.) Im Konstruktor `this.slow = 0;` und `this.frames = 0;` ersetzen:
```js
    this.ad = adaptState();
    this.planned = 0;
```
`adapt(ms)` löschen. In `frame()` `this.adapt(real);` ersetzen:
```js
    const s = adaptScale(this.ad, real, this.planned, now);
    if (s !== this.scale) { this.scale = s; this.size(); }
```
In `schedule()` als erste Zeile `this.planned = gap ?? 0;`, in `kick()` vor `this.raf = …` `this.planned = 0;` einfügen.

Prüfen, dass der Weiterreicher lädt: `node -e "import('./js/fx.js').then(m => console.log(typeof m.adaptScale))"` muss `function` ausgeben.

- [ ] **Schritt 7: Tests grün**

Run: `node --test tests/fx.test.js tests/title-scene.test.js && node tests/e2e/perf.cjs http://localhost:8080/ ANIM0 && npm test && npm run e2e`
Expected: Unit-Tests `ok`; `ok   ANIM04_aufloesung: Skala 1 / 1`, `ok   ANIM06_…`, `ok   ANIM09_…`

- [ ] **Schritt 8: Commit**

```bash
git add js/fx.js js/title-scene.js tests/fx.test.js tests/e2e/perf.cjs
git commit -m "Auflösungs-Anpassung: Median gegen geplanten Takt, Sperrzeit nach Wechseln, Erholung nach oben" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** ANIM-04

---

### Task 6.4: Leerlauf-Takt, „sparsam“ auf Abruf, Titel 30 Bilder/s

**Skill:** `optimize-web-animations`, `/impeccable optimize`.

**Befunde geprüft:** Das Spiel zeichnet im Leerlauf 30 Bilder/s, „sparsam“ 20, der Titel 60 bei DPR 1,5 (`js/title-scene.js:10-11`, `js/fx.js:12`). docs/vfx.md:31-36 verspricht „Sparsam: keine Bilder, solange nichts passiert“, DESIGN.md:218 „läuft durchgehend“. Beides passt nicht zum Code (ANIM-01, IMP-AUDIT-08). Die Bewegung bleibt, nur der Takt sinkt.

**Files:**
- Modify: `js/title-scene.js:9-11` (SETTINGS), neue Konstanten nach SETTINGS, `titleGap`, Konstruktor, `setPointer()` :646-648, `frame()`
- Modify: `js/fx.js` (`frameGap`, `gap()`, Konstruktor, `handle()`, `setLiving()`, `size()`, `frame()`)
- Modify: `docs/vfx.md:28-35`, `DESIGN.md:218` (fremde Spur **Doku**, Grund: Akku-Verhalten)
- Test: `tests/fx.test.js`, `tests/title-scene.test.js`, `tests/e2e/perf.cjs`

**Interfaces:**
- Produces: `export const IDLE_MS = 15000`, `export const IDLE_FPS = 12` in `js/title-scene.js` (fx.js importiert sie).
- Produces: `frameGap({ quality, sparks, busy, idle })`, `titleGap(st, { push, idle })`. `busy` = Übergänge laufen, `idle` = ms seit der letzten Aktivität.
- Produces: Feld `activeAt` in beiden Szenen.

- [ ] **Schritt 1: Unit-Tests ergänzen**

An `tests/fx.test.js` anhängen (Import um `IDLE_MS` und `IDLE_FPS` aus `../js/title-scene.js` erweitern: `import { IDLE_MS, IDLE_FPS } from '../js/title-scene.js';`):
```js
test('Takt: Leerlauf nach 15 s mit 12 Bildern/s, „sparsam“ ruht ohne Übergang', () => {
  assert.equal(frameGap({ quality: 'voll', idle: IDLE_MS - 1 }), 1000 / GAME_FPS.voll);
  assert.equal(frameGap({ quality: 'voll', idle: IDLE_MS }), 1000 / IDLE_FPS);
  assert.equal(frameGap({ quality: 'voll', busy: true, idle: IDLE_MS }), 1000 / GAME_FPS.voll);
  assert.equal(frameGap({ quality: 'sparsam' }), null);
  assert.equal(frameGap({ quality: 'sparsam', busy: true }), 1000 / GAME_FPS.sparsam);
  assert.equal(frameGap({ quality: 'sparsam', sparks: true }), 0);
});
```
An `tests/title-scene.test.js` anhängen (Import um `IDLE_MS, IDLE_FPS` erweitern):
```js
test('Titelszene: „voll“ 30 Bilder/s, DPR ≤ 1,25, Leerlauf 12 Bilder/s', () => {
  const st = sceneSettings('voll');
  assert.equal(st.fps, 30);
  assert.ok(st.dpr <= 1.25);
  assert.equal(titleGap(st, { idle: IDLE_MS }), 1000 / IDLE_FPS);
  assert.equal(titleGap(st, { idle: IDLE_MS, push: true }), 0);
});
```

- [ ] **Schritt 2: Tests schlagen fehl**

Run: `node --test tests/fx.test.js tests/title-scene.test.js`
Expected: FAIL mit `does not provide an export named 'IDLE_MS'`

- [ ] **Schritt 3: Messung ergänzen**

```js
  // ANIM-01, IMP-AUDIT-08: Titel ≤ 31 Bilder/s; Spiel „voll“ im Leerlauf ≤ 13; „sparsam“ im Leerlauf ≤ 1
  async ANIM01_leerlauf(browser) {
    const a = await open(browser);
    await a.page.waitForTimeout(1500);
    const title = await measure(a.page, a.cdp, 4000);
    await a.page.click('#btn-quick');
    await a.page.waitForTimeout(17000);
    const idle = await measure(a.page, a.cdp, 5000);
    await a.context.close();
    const b = await open(browser, { setup: { fx: 'sparsam' } });
    await b.page.click('#btn-quick');
    await b.page.waitForTimeout(6000);
    const sparsam = await measure(b.page, b.cdp, 5000);
    await b.context.close();
    console.log(`  ANIM01 Titel: ${fmt(title)}\n  ANIM01 Spiel-Leerlauf: ${fmt(idle)}\n  ANIM01 sparsam: ${fmt(sparsam)}`);
    ok(title.frames <= 31, `Titel ${title.frames} Bilder/s (Ziel ≤ 31)`);
    ok(idle.frames <= 13, `Spiel-Leerlauf ${idle.frames} Bilder/s (Ziel ≤ 13)`);
    ok(sparsam.frames <= 1, `sparsam im Leerlauf ${sparsam.frames} Bilder/s (Ziel ≤ 1)`);
    return { errors: [...a.errors, ...b.errors], info: `Titel ${title.frames}, Leerlauf ${idle.frames}, sparsam ${sparsam.frames}` };
  },
```

- [ ] **Schritt 4: Messung zeigt den Befund**

Run: `node tests/e2e/perf.cjs http://localhost:8080/ ANIM01`
Expected: `FAIL ANIM01_leerlauf: Titel 6x Bilder/s (Ziel ≤ 31)`

- [ ] **Schritt 5: Implementierung `js/title-scene.js`**

`SETTINGS` (Zeilen 9-12) ersetzen und die Konstanten anfügen:
```js
const SETTINGS = {
  sparsam: { fireflies: 18, dpr: 1, fps: 30 },
  voll: { fireflies: 60, dpr: 1.25, fps: 30 }, // die Szene bewegt sich langsam: 30 Bilder/s genügen, die Parallaxe glättet
};
// Leerlauf: keine Übergänge, kein Zeiger, keine Ereignisse seit 15 s → nur noch 12 Bilder/s (Nebel und Funkeln laufen weiter)
export const IDLE_MS = 15000;
export const IDLE_FPS = 12;
```
`titleGap` ersetzen:
```js
export function titleGap(st, { push = false, idle = 0 } = {}) {
  if (push) return 0;
  return idle >= IDLE_MS ? 1000 / IDLE_FPS : 1000 / st.fps;
}
```
Im Konstruktor nach `this.timer = 0;` einfügen: `this.activeAt = 0; // letzte Zeigerbewegung oder Kamerafahrt`
`setPointer` ersetzen:
```js
  setPointer(x, y) {
    this.target = clampPointer(x, y);
    const idle = performance.now() - this.activeAt >= IDLE_MS;
    this.activeAt = performance.now();
    if (idle && this.timer) this.kick(); // aus dem Leerlauf-Takt sofort zurück
  }
```
In `start()` nach `this.build(T, canvas);` einfügen: `this.activeAt = performance.now();`
In `frame()` die letzte Zeile (`this.schedule(titleGap(…))`) ersetzen:
```js
    if (this.push) this.activeAt = now;
    this.schedule(titleGap(this.settings, { push: !!this.push, idle: now - this.activeAt }));
```

- [ ] **Schritt 6: Implementierung `js/fx.js`**

Import-Zeile 7 ersetzen:
```js
import { SCENE_VERT, sceneFrag, FLY_VERT, FLY_FRAG, fireflyData, fireflyDensity, FOCUS, adaptScale, adaptState, IDLE_MS, IDLE_FPS } from './title-scene.js';
```
`frameGap` ersetzen:
```js
// Abstand bis zum nächsten Bild in ms: 0 = nächster Bildschirmtakt, null = Schleife ruht bis kick().
// Funken flüssig; Übergänge im Takt der Stufe; „sparsam“ ruht ohne Übergang; „voll“ fällt nach 15 s Ruhe auf 12 Bilder/s.
export function frameGap({ quality, sparks = false, busy = false, idle = 0 }) {
  if (sparks) return 0;
  const fps = GAME_FPS[quality] ?? 20;
  if (busy) return 1000 / fps;
  if (quality === 'sparsam') return null;
  return idle >= IDLE_MS ? 1000 / IDLE_FPS : 1000 / fps;
}
```
`gap()` ersetzen:
```js
  gap(now = performance.now()) {
    return frameGap({ quality: this.quality, sparks: this.clock < this.alive, busy: this.tweens.length > 0, idle: now - this.activeAt });
  }
```
Im Konstruktor nach `this.timer = 0;` einfügen: `this.activeAt = 0; // letzte Änderung (Ereignis, Übergang, Funken, Größe)`
In `handle()` nach der Zeile `this.ad.ignoreUntil = …` einfügen: `this.activeAt = performance.now();`
In `setLiving()` vor dem abschließenden `this.kick();` einfügen: `this.activeAt = performance.now();`
In `size()` vor `this.draw();` einfügen: `this.activeAt = performance.now();`
In `frame()` vor `this.draw();` einfügen:
```js
    if (this.tweens.length || this.clock < this.alive) this.activeAt = now;
```
und `this.schedule(this.gap());` ersetzen durch `this.schedule(this.gap(now));`.
`kick()` setzt bei ruhender Schleife `this.last` neu, damit die Szene beim Aufwachen nicht springt. Das ist schon so (Task 6.2).

- [ ] **Schritt 7: Doku**

`docs/vfx.md` Zeilen 31-33 und 35 ersetzen:
```markdown
| Sparsam | 90, 40 % der Funken | DPR 1 | keine Bilder, solange nichts passiert; Übergänge mit 20 Bildern/s |
| Voll (Standard) | 260 | DPR ≤ 1,5 (Titel ≤ 1,25) | Wolken und Nebel driften mit 30 Bildern/s, nach 15 s Ruhe mit 12 |
| Bewegung reduzieren (System) | keine | wie Stufe | 0,6 s Überblendung, Standbild ohne Drift |

Weitere Punkte: Die Schleife wacht per Zeitgeber zum nächsten Bild auf, ruht bei „sparsam“, offenem Dialog und „Bewegung reduzieren“ ganz und pausiert im Hintergrund-Tab. Unterbrochene Übergänge laufen vom aktuellen Wert weiter. Ohne WebGL läuft das Spiel still ohne Effekte weiter. Der Partikel-Pool ist ein fester Ringpuffer ohne Speicherzuwachs.
```
`DESIGN.md:218` ersetzen:
```markdown
- **Bewegung und Akku:** Titel 30 Bilder/s. Im Spiel „Voll“ 30 Bilder/s, nach 15 s Ruhe 12; „Sparsam“ zeichnet nur bei Übergängen (20 Bilder/s); Funken flüssig. Offene Dialoge halten die Szene an, im Hintergrund pausiert sie, bei langsamen Geräten sinkt die Auflösung und erholt sich wieder. „Bewegung reduzieren“: Standbild, Übergänge als Überblendung.
```

- [ ] **Schritt 8: Tests grün**

Run: `node --test tests/fx.test.js tests/title-scene.test.js && node tests/e2e/perf.cjs http://localhost:8080/ && npm test && npm run e2e`
Expected: Unit-Tests `ok`; `ok   ANIM01_leerlauf: Titel ≤31, Leerlauf ≤13, sparsam ≤1`, ANIM04/06/09 weiter `ok`; `node tests/e2e/controls.cjs http://localhost:8080/` ohne `FAIL` (Mond-Platzierung bei ruhender Schleife: `size()` und `schedulePlace()` zeichnen selbst).

- [ ] **Schritt 9: Commit**

```bash
git add js/fx.js js/title-scene.js tests/fx.test.js tests/title-scene.test.js tests/e2e/perf.cjs docs/vfx.md DESIGN.md
git commit -m "Akku: Leerlauf-Takt 12 Bilder/s, „sparsam“ zeichnet nur bei Übergängen, Titel 30 Bilder/s" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** ANIM-01, IMP-AUDIT-08

---

### Task 6.5: Offene Dialoge halten die Szenen an

**Skill:** `optimize-web-animations`.

**Befund geprüft:** `onDialog` (`js/fx.js:328-333`) blendet nur den Mond aus und stößt die Schleife an: Mit offenem Menü laufen 30 Bilder/s hinter 75 % Abdunkelung. Die Titelszene kennt keine Dialoge (Hilfe 60 Bilder/s).

**Files:**
- Modify: `js/fx.js` (`frameGap`, `gap()`, `watchLayout()` `onDialog`, Konstruktor)
- Modify: `js/title-scene.js` (`titleGap`, neue Methode `pause(on)`, `frame()`)
- Modify: `js/app.js` (Beobachter nach `stopTitleScene()`)
- Test: `tests/fx.test.js`, `tests/title-scene.test.js`, `tests/e2e/perf.cjs`

**Interfaces:**
- Produces: `frameGap({ …, dialog })`, `titleGap(st, { …, paused })`, `TitleScene.pause(on: boolean)`, Feld `FxLayer.dialog`.

- [ ] **Schritt 1: Unit-Tests ergänzen**

`tests/fx.test.js`:
```js
test('Takt: offener Dialog → Schleife ruht nach dem Ausblenden', () => {
  assert.equal(frameGap({ quality: 'voll', dialog: true }), null);
  assert.equal(frameGap({ quality: 'voll', dialog: true, busy: true }), 1000 / GAME_FPS.voll); // Mond blendet noch aus
});
```
`tests/title-scene.test.js`:
```js
test('Titelszene: pausiert unter offenem Dialog', () => {
  assert.equal(titleGap(sceneSettings('voll'), { paused: true }), null);
});
```

- [ ] **Schritt 2: Tests schlagen fehl**

Run: `node --test tests/fx.test.js tests/title-scene.test.js`
Expected: FAIL mit `AssertionError … 33.333333333333336 !== null`

- [ ] **Schritt 3: Messung ergänzen**

```js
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
```

- [ ] **Schritt 4: Messung zeigt den Befund**

Run: `node tests/e2e/perf.cjs http://localhost:8080/ ANIM02`
Expected: `FAIL ANIM02_dialoge: Titel unter Hilfe 3x Bilder/s`

- [ ] **Schritt 5: Implementierung `js/fx.js`**

`frameGap` ersetzen:
```js
export function frameGap({ quality, sparks = false, busy = false, idle = 0, dialog = false }) {
  if (sparks) return 0;
  const fps = GAME_FPS[quality] ?? 20;
  if (busy) return 1000 / fps;
  if (dialog || quality === 'sparsam') return null; // unter offenem Dialog genügt ein Standbild
  return idle >= IDLE_MS ? 1000 / IDLE_FPS : 1000 / fps;
}
```
`gap()` ersetzen:
```js
  gap(now = performance.now()) {
    return frameGap({ quality: this.quality, sparks: this.clock < this.alive, busy: this.tweens.length > 0, idle: now - this.activeAt, dialog: this.dialog });
  }
```
Im Konstruktor nach `this.activeAt = 0;` einfügen: `this.dialog = false; // offener Dialog: Standbild`
In `watchLayout()` `onDialog` ersetzen:
```js
    const onDialog = () => {
      this.ad.ignoreUntil = performance.now() + 500;
      const open = !!document.querySelector('dialog[open]');
      this.dialog = open;
      if (!open) this.schedulePlace();
      this.tween('hide', open ? 1 : 0, this.reduced ? 0.15 : 0.35); // läuft noch, danach ruht die Schleife
      this.kick();
    };
```
Am Ende von `watchLayout()` nach `this.state.hide = …` einfügen: `this.dialog = !!document.querySelector('dialog[open]');`

- [ ] **Schritt 6: Implementierung `js/title-scene.js`**

`titleGap` ersetzen:
```js
export function titleGap(st, { push = false, idle = 0, paused = false } = {}) {
  if (push) return 0;
  if (paused) return null;
  return idle >= IDLE_MS ? 1000 / IDLE_FPS : 1000 / st.fps;
}
```
Im Konstruktor nach `this.activeAt = 0;` einfügen: `this.paused = false;`
Nach `stop()` einfügen:
```js
  // Unter offenem Dialog: Standbild; beim Schließen weiter
  pause(on) {
    this.paused = !!on;
    if (!on) { this.activeAt = performance.now(); this.kick(); }
  }
```
In `frame()` die `schedule`-Zeile ersetzen:
```js
    this.schedule(titleGap(this.settings, { push: !!this.push, idle: now - this.activeAt, paused: this.paused }));
```

- [ ] **Schritt 7: Implementierung `js/app.js`**

Nach der Funktion `stopTitleScene()` einfügen:
```js
// Offener Dialog über dem Titelbild (Hilfe, Rückfrage): Szene hält an
new MutationObserver(() => titleScene?.pause(!!document.querySelector('dialog[open]')))
  .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
```

- [ ] **Schritt 8: Tests grün**

Run: `node --test tests/fx.test.js tests/title-scene.test.js && node tests/e2e/perf.cjs http://localhost:8080/ && npm test && npm run e2e`
Expected: `ok   ANIM02_dialoge: Hilfe 0, Menü 0, danach ≥5`, übrige Messungen `ok`; in `controls.cjs` wird der Mond nach dem Schließen des Menüs neu platziert (kein `FAIL`).

- [ ] **Schritt 9: Commit**

```bash
git add js/fx.js js/title-scene.js js/app.js tests/fx.test.js tests/title-scene.test.js tests/e2e/perf.cjs
git commit -m "Offene Dialoge halten Titel- und Spielszene als Standbild an" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** ANIM-02

---

### Task 6.6: „Bewegung reduzieren“: Standbild statt Zeitlupe

**Skill:** `optimize-web-animations`.

**Befund geprüft:** Bei reduzierter Bewegung läuft die Szene mit 20–30 Bildern/s weiter, nur vierfach langsamer (`js/fx.js:564`, `js/title-scene.js:22`). docs/vfx.md:34 verspricht „keine Drift“. Funktional falsch gegenüber der eigenen Spezifikation, deshalb ist das kein reiner Barrierefreiheits-Task.

**Files:**
- Modify: `js/fx.js` (`frameGap`, `gap()`, `frame()` Zeile `this.sceneTime += …`)
- Modify: `js/title-scene.js:22` (`timeScale`), `titleGap`
- Test: `tests/fx.test.js`, `tests/title-scene.test.js`, `tests/e2e/perf.cjs`

**Interfaces:**
- Produces: `frameGap({ …, reduced })`. `sceneSettings(q, true).timeScale === 0`. `titleGap` gibt `null` bei `timeScale === 0`.

- [ ] **Schritt 1: Unit-Tests ergänzen**

`tests/fx.test.js`:
```js
test('Takt: reduzierte Bewegung → nur Übergänge werden gezeichnet', () => {
  assert.equal(frameGap({ quality: 'voll', reduced: true }), null);
  assert.equal(frameGap({ quality: 'voll', reduced: true, busy: true }), 1000 / GAME_FPS.voll);
});
```
`tests/title-scene.test.js`:
```js
test('Titelszene: reduzierte Bewegung ist ein Standbild', () => {
  const r = sceneSettings('voll', true);
  assert.equal(r.timeScale, 0);
  assert.equal(titleGap(r), null);
});
```

- [ ] **Schritt 2: Tests schlagen fehl**

Run: `node --test tests/fx.test.js tests/title-scene.test.js`
Expected: FAIL mit `AssertionError … 0.25 !== 0`

- [ ] **Schritt 3: Messung ergänzen**

```js
  // ANIM-03: reduzierte Bewegung → Titel und Spiel im Leerlauf ≤ 1 Bild/s
  async ANIM03_reduziert(browser) {
    const { context, page: p, cdp, errors } = await open(browser, { ctx: { reducedMotion: 'reduce' } });
    await p.waitForTimeout(1500);
    const title = await measure(p, cdp, 4000);
    await p.click('#btn-quick');
    await p.waitForTimeout(6000);
    const game = await measure(p, cdp, 5000);
    await context.close();
    console.log(`  ANIM03 Titel: ${fmt(title)}\n  ANIM03 Spiel: ${fmt(game)}`);
    ok(title.frames <= 1, `Titel reduziert ${title.frames} Bilder/s`);
    ok(game.frames <= 1, `Spiel reduziert ${game.frames} Bilder/s`);
    return { errors, info: `Titel ${title.frames}, Spiel ${game.frames}` };
  },
```

- [ ] **Schritt 4: Messung zeigt den Befund**

Run: `node tests/e2e/perf.cjs http://localhost:8080/ ANIM03`
Expected: `FAIL ANIM03_reduziert: Titel reduziert 3x Bilder/s`

- [ ] **Schritt 5: Implementierung `js/fx.js`**

`frameGap` ersetzen:
```js
export function frameGap({ quality, sparks = false, busy = false, idle = 0, dialog = false, reduced = false }) {
  if (sparks) return 0;
  const fps = GAME_FPS[quality] ?? 20;
  if (busy) return 1000 / fps;
  if (dialog || reduced || quality === 'sparsam') return null; // Standbild: Dialog, „Bewegung reduzieren“, „sparsam“
  return idle >= IDLE_MS ? 1000 / IDLE_FPS : 1000 / fps;
}
```
`gap()` ersetzen:
```js
  gap(now = performance.now()) {
    return frameGap({
      quality: this.quality, sparks: this.clock < this.alive, busy: this.tweens.length > 0,
      idle: now - this.activeAt, dialog: this.dialog, reduced: this.reduced,
    });
  }
```
In `frame()` `this.sceneTime += dt * (this.reduced ? 0.25 : 1);` ersetzen:
```js
    if (!this.reduced) this.sceneTime += dt; // „Bewegung reduzieren“: Wolken, Nebel und Funkeln stehen still
```
Kopfkommentar Zeile 6 anpassen: `// Qualität: 'aus' | 'sparsam' | 'voll'. „Bewegung reduzieren“: halb so viele Partikel, Szene als Standbild.`

- [ ] **Schritt 6: Implementierung `js/title-scene.js`**

Zeile 22 ersetzen:
```js
  return { ...base, parallax: !reduced, push: !reduced, timeScale: reduced ? 0 : 1 }; // reduziert: Standbild
```
`titleGap` ersetzen:
```js
export function titleGap(st, { push = false, idle = 0, paused = false } = {}) {
  if (push) return 0;
  if (paused || !st.timeScale) return null; // Dialog offen oder Standbild („Bewegung reduzieren“)
  return idle >= IDLE_MS ? 1000 / IDLE_FPS : 1000 / st.fps;
}
```
Bestehender Test `tests/title-scene.test.js` („`r.timeScale < 0.5`“) bleibt gültig.

- [ ] **Schritt 7: Tests grün**

Run: `node --test tests/fx.test.js tests/title-scene.test.js && node tests/e2e/perf.cjs http://localhost:8080/ && npm test && npm run e2e`
Expected: `ok   ANIM03_reduziert: Titel ≤1, Spiel ≤1`; übrige Messungen `ok`.

- [ ] **Schritt 8: Commit**

```bash
git add js/fx.js js/title-scene.js tests/fx.test.js tests/title-scene.test.js tests/e2e/perf.cjs
git commit -m "„Bewegung reduzieren“: Szenen als Standbild, gezeichnet wird nur bei Übergängen" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** ANIM-03

---

### Task 6.7: Effekt-Ebene nach dem Spiel freigeben

**Skill:** `optimize-web-animations`.

**Befund geprüft:** `goStart()` (`js/app.js:364-376`) räumt Ton und Klassen auf, nicht aber `fx`. Die Einrichtung nach einem Spiel zeichnet 30 Bilder/s Mondszene. Auf dem Titel pollt `frame()` alle 500 ms (`js/fx.js:547-551`), und es leben zwei WebGL-Kontexte. `#fx` hat außerhalb des Spiels kein `display:none` (`styles.css:87`).

**Files:**
- Modify: `js/app.js:364-376` (`goStart`)
- Modify: `js/fx.js` (`frame()` :547-551, `dispose()` :610-611)
- Modify: `styles.css:87`
- Test: `tests/e2e/perf.cjs`

**Interfaces:**
- Consumes: `FxLayer.dispose()`. Die Ebene entsteht beim nächsten `fx.handle()` über `ensure()` neu.

- [ ] **Schritt 1: Messung ergänzen**

```js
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
    ok(wiz.frames <= 0.5, `Einrichtung nach Spiel ${wiz.frames} Bilder/s`);
    ok(!(title.timers['fx.js'] > 0), `Titel: ${title.timers['fx.js']} fx.js-Timer/s`);
    ok(title.live === 1, `Titel: ${title.live} WebGL-Kontexte`);
    ok(!shown, 'Effekt-Ebene außerhalb des Spiels sichtbar');
    return { errors, info: `Einrichtung ${wiz.frames} Bilder/s, Titel ${title.live} Kontext` };
  },
```

- [ ] **Schritt 2: Messung zeigt den Befund**

Run: `node tests/e2e/perf.cjs http://localhost:8080/ ANIM05`
Expected: `FAIL ANIM05_nach_spiel: Einrichtung nach Spiel 3x Bilder/s`

- [ ] **Schritt 3: Implementierung `js/app.js`**

In `goStart()` die Zeile `applyLiving(livingState(null), fx); // Dorf nach dem Spiel wieder ruhig` ersetzen:
```js
  applyLiving(livingState(null), fx); // Dorf nach dem Spiel wieder ruhig (wirkt auch auf den SVG-Horizont)
  fx.dispose(); // Effekt-Ebene samt WebGL-Kontext freigeben; das nächste Spiel baut sie neu auf
  fxPrev = null; // nächstes Spiel beginnt mit sofortiger Nacht
```

- [ ] **Schritt 4: Implementierung `js/fx.js`**

In `frame()` den Block
```js
    if (document.body.classList.contains('scene')) {
      // Titelbild läuft (eigene Szene, #fx ausgeblendet): nicht zeichnen, nur gelegentlich nachsehen
      clearTimeout(this.paused);
      this.paused = setTimeout(() => { this.paused = 0; this.kick(); }, 500);
      return;
    }
```
ersetzen durch:
```js
    // Außerhalb des Spiels nicht zeichnen und nicht nachsehen: das nächste handle() stößt wieder an
    if (!document.getElementById('play')?.classList.contains('active')) return;
```
In `dispose()` die Zeilen `clearTimeout(this.paused);` und `this.paused = 0;` löschen (`this.paused` gibt es nicht mehr).

- [ ] **Schritt 5: Implementierung `styles.css`**

Nach Zeile 87 (`#fx { … }`) einfügen:
```css
body:not(.fx) #fx { display: none; } /* Einrichtung nach einem Spiel sieht aus wie vorher (SVG-Horizont) */
```

- [ ] **Schritt 6: Tests grün**

Run: `node tests/e2e/perf.cjs http://localhost:8080/ && npm test && npm run e2e`
Expected: `ok   ANIM05_nach_spiel: Einrichtung 0 Bilder/s, Titel 1 Kontext`; Smoke (Neustart nach Spielende, Effekte wieder da) und Journeys `ok`.

- [ ] **Schritt 7: Commit**

```bash
git add js/app.js js/fx.js styles.css tests/e2e/perf.cjs
git commit -m "Effekt-Ebene nach Spielende freigeben, kein Nachsehen auf dem Titel" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** ANIM-05

---

### Task 6.8: Nur zeichnen, was sichtbar ist

**Skill:** `optimize-web-animations`.

**Befund geprüft:** `draw()` (`js/fx.js:577-581`) rendert immer Himmel, Glühwürmchen und den Partikel-Pool: 3 Draws je Bild. Das gilt auch ohne lebende Funken (`clock >= alive`) und am Tag oder bei Regen, wenn `uFade` = 1 alle Glühwürmchen verwirft (`:604`).

**Files:**
- Modify: `js/fx.js` (`draw()`)
- Test: `tests/e2e/perf.cjs`

**Interfaces:**
- Keine neuen Namen.

- [ ] **Schritt 1: Messung ergänzen**

```js
  // ANIM-10: am Tag ohne Funken nur der Himmel (Ziel ≤ 1,05 Draws je Bild)
  async ANIM10_sichtbar(browser) {
    const { context, page: p, cdp, errors } = await open(browser, { setup: { chosen: { standard: STD } } });
    await p.click('#btn-quick');
    while (!(await p.evaluate(() => document.body.classList.contains('day')))) await advance(p);
    await p.waitForTimeout(6000); // Tag-Übergang und Funken vorbei
    await p.evaluate(() => window.__fx.kick()); // ein Bild sicher anstoßen
    const r = await measure(p, cdp, 5000);
    await context.close();
    const per = r.frames ? r.draws / r.frames : 0;
    console.log(`  ANIM10: ${fmt(r)} · ${per.toFixed(2)} Draws je Bild`);
    ok(r.frames > 0, 'kein Bild gemessen');
    ok(per <= 1.05, `${per.toFixed(2)} Draws je Bild am Tag (Ziel ≤ 1,05)`);
    return { errors, info: `${per.toFixed(2)} Draws je Bild` };
  },
```
(Am Tag mit „voll“ zeichnet die Szene nach Task 6.4 weiter mit 30 bzw. 12 Bildern/s, die Messung hat also Bilder.)

- [ ] **Schritt 2: Messung zeigt den Befund**

Run: `node tests/e2e/perf.cjs http://localhost:8080/ ANIM10`
Expected: `FAIL ANIM10_sichtbar: 3.00 Draws je Bild am Tag (Ziel ≤ 1,05)`

- [ ] **Schritt 3: Implementierung**

`draw()` in `js/fx.js` ersetzen:
```js
  draw() {
    if (!this.renderer) return;
    this.apply();
    // Nur zeichnen, was man sieht: Partikel nur mit lebenden Funken, Glühwürmchen nur in trockenen Nächten
    if (this.points) this.points.visible = this.clock < this.alive;
    this.flies.visible = this.flyMat.uniforms.uFade.value < 0.999;
    this.renderer.render(this.scene, this.camera);
  }
```

- [ ] **Schritt 4: Tests grün**

Run: `node tests/e2e/perf.cjs http://localhost:8080/ && npm test && npm run e2e`
Expected: `ok   ANIM10_sichtbar: 1.00 Draws je Bild`; Journeys mit Funken (Aufdecken, Sieg) laufen ohne Fehler.

- [ ] **Schritt 5: Commit**

```bash
git add js/fx.js tests/e2e/perf.cjs
git commit -m "Effekt-Ebene zeichnet Partikel und Glühwürmchen nur, wenn sie sichtbar sind" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** ANIM-10

---

### Task 6.9: Papierkorn aus dem Shader, Titel-Vignette über der Szene

**Skill:** `optimize-web-animations`, `/impeccable polish`.

**Befunde geprüft:**
- `body::before` (`styles.css:90-93`) mischt bei jedem Bild ein Vollbild-Korn mit `mix-blend-mode: soft-light` über das Canvas. Der Shader zeichnet bereits eigenes Korn (`js/title-scene.js:385, :475`) (ANIM-11).
- Die Lese-Vignette `body.scene .title-view::before` (`styles.css:197-200`, `z-index:-1`) liegt unter dem deckenden Titel-Canvas (ebenfalls `z-index:-1`, später im DOM) und wirkt nicht (IMP-AUDIT-11).

**Files:**
- Modify: `styles.css` (nach `:93`; `:197-200`)
- Test: `tests/e2e/perf.cjs`

**Interfaces:**
- Keine neuen Namen.

- [ ] **Schritt 1: Messung ergänzen**

```js
  // ANIM-11: kein Misch-Korn über laufender Szene; IMP-AUDIT-11: Vignette liegt über dem Titel-Canvas
  async ANIM11_korn_vignette(browser) {
    const { context, page: p, errors } = await open(browser);
    await p.waitForFunction(() => document.body.classList.contains('scene'));
    const r = await p.evaluate(() => {
      const grain = getComputedStyle(document.body, '::before').display;
      const tv = document.querySelector('.title-view');
      const z = getComputedStyle(tv, '::before').zIndex;
      const canvasZ = getComputedStyle(document.getElementById('title-canvas')).zIndex;
      // was liegt in der Bildmitte (Titelbereich) obenauf, wenn man Knöpfe/Text ignoriert?
      return { grain, z, canvasZ };
    });
    await context.close();
    console.log(`  ANIM11: Korn ${r.grain}, Vignette z ${r.z}, Canvas z ${r.canvasZ}`);
    ok(r.grain === 'none', 'Papierkorn mischt über der Titelszene');
    ok(Number(r.z) > Number(r.canvasZ), `Vignette (z ${r.z}) liegt unter dem Canvas (z ${r.canvasZ})`);
    return { errors, info: 'Korn aus, Vignette über der Szene' };
  },
```

- [ ] **Schritt 2: Messung zeigt den Befund**

Run: `node tests/e2e/perf.cjs http://localhost:8080/ ANIM11`
Expected: `FAIL ANIM11_korn_vignette: Papierkorn mischt über der Titelszene`

- [ ] **Schritt 3: Implementierung**

Nach Zeile 93 (Ende von `body::before { … }`) einfügen:
```css
body.fx::before, body.scene::before { display: none; } /* mit WebGL-Szene zeichnet der Shader das Korn selbst */
```
Zeilen 197-200 (`body.scene .title-view::before { … }`) ersetzen:
```css
/* weicher dunkler Verlauf über der Szene, unter Titel und Knöpfen: Text bleibt auf der bewegten Szene lesbar */
body.scene .title-view::before {
  content: ''; position: fixed; inset: 0; z-index: 0; pointer-events: none;
  background: radial-gradient(ellipse min(70vw, 720px) min(48vh, 420px) at 50% 42%, rgb(5 7 15 / 0.72), rgb(5 7 15 / 0.35) 55%, transparent 80%);
}
body.scene .title-view > * { position: relative; z-index: 1; }
```

- [ ] **Schritt 4: Tests grün**

Run: `node tests/e2e/perf.cjs http://localhost:8080/ && npm test && npm run e2e`
Expected: `ok   ANIM11_korn_vignette: Korn aus, Vignette über der Szene`; `K_title` in den Journeys `ok` (Knöpfe bleiben klickbar, weil die Vignette `pointer-events: none` hat).

- [ ] **Schritt 5: Commit**

```bash
git add styles.css tests/e2e/perf.cjs
git commit -m "Kein Misch-Korn über WebGL, Lese-Vignette des Titels wirkt über der Szene" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** ANIM-11, IMP-AUDIT-11

---

### Task 6.10: Funken-Rechteck erst nach dem Rendern lesen

**Skill:** `/impeccable animate`.

**Befund geprüft:** `js/app.js:579` misst `#step-card` mitten in `render()`, bevor Fall-Knöpfe, Ereignis-Formular und Abfrage gebaut sind. Das erzwingt ein Layout, und auf Ereignis-Schritten sitzt der Ring über statt um die Karte (Beleg IMP-AUDIT: Ring y 150–270, Karte y 280–370).

**Files:**
- Modify: `js/app.js:578-580`
- Modify: `js/fx.js` (`handle()` merkt das Rechteck für Tests)
- Test: `tests/e2e/perf.cjs`

**Interfaces:**
- Produces: `FxLayer.lastRect` (zuletzt an `handle()` übergebenes Rechteck, nur für Tests).

- [ ] **Schritt 1: Messung ergänzen**

```js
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
```

- [ ] **Schritt 2: `lastRect` merken und Befund zeigen**

In `js/fx.js` in `handle()` als erste Zeile einfügen:
```js
    this.lastRect = rect; // für Tests: wo Funken und Ring ansetzen
```
Run: `node tests/e2e/perf.cjs http://localhost:8080/ IMP12`
Expected: `FAIL IMP12_rechteck: Funken-Rechteck weicht um 1xx px von der Karte ab`

- [ ] **Schritt 3: Implementierung `js/app.js`**

Zeilen 578-580 ersetzen:
```js
    const snap = snapshot(game);
    const ev = fxEvents(fxPrev, snap);
    fxPrev = snap;
    // erst nach dem vollständigen Aufbau messen (Fall-Knöpfe, Ereignis-Formular, Abfrage verschieben die Karte)
    requestAnimationFrame(() => fx.handle(ev, $('step-card').getBoundingClientRect()));
```

- [ ] **Schritt 4: Tests grün**

Run: `node tests/e2e/perf.cjs http://localhost:8080/ && npm test && npm run e2e && node tests/e2e/controls.cjs http://localhost:8080/`
Expected: `ok   IMP12_rechteck: 0 px` (bis 2 px); alle übrigen Messungen und E2E `ok`.

- [ ] **Schritt 5: Commit**

```bash
git add js/app.js js/fx.js tests/e2e/perf.cjs
git commit -m "Funken und Ring setzen an der fertig aufgebauten Karte an" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** IMP-AUDIT-12

---

### Task 6.11: Sprite inline: keine wachsenden Dokument-Kopien

**Skill:** `optimize-web-animations`.

**Befund geprüft:** `art()` (`js/app.js:130-139`) und alle statischen `<use>` verweisen auf `icons/sprite.svg#…`. Läuft der Cache-Eintrag ab, lädt jedes neue `<use>` eine neue Dokument-Kopie. Langzeit-Test: Documents 5 → 12, DOM-Knoten +79 %. Die Preload-Zeile ist seit Task 5.14 entfernt. Kein Ladezeit-Task (E8): Es geht um Speicherwachstum in langer Sitzung.

**Files:**
- Modify: `index.html` (Sprite als erstes Kind von `<body>`, alle `href="icons/sprite.svg#` → `href="#`)
- Modify: `js/app.js:136`
- Modify: `tests/art.test.js` (Symbole aus der Inline-Kopie; Gleichstand mit `icons/sprite.svg`)
- `icons/sprite.svg` bleibt als Quelle (Pflege, Lizenzen, `sw.js`-Liste unverändert, kein `CACHE`-Hochzählen)
- Test: `tests/e2e/perf.cjs`

**Interfaces:**
- Produces: `<svg id="sprite" …>` direkt nach `<body>`. Symbole werden per `href="#id"` referenziert. Neue Symbole müssen in `icons/sprite.svg` **und** inline stehen (der Test erzwingt das).

- [ ] **Schritt 1: Unit-Test ändern**

In `tests/art.test.js` die Zeilen
```js
const sprite = readFileSync(new URL('icons/sprite.svg', root), 'utf8');
const symbols = new Set([...sprite.matchAll(/<symbol id="([^"]+)"/g)].map((m) => m[1]));
```
ersetzen durch:
```js
const sprite = readFileSync(new URL('icons/sprite.svg', root), 'utf8');
const html = readFileSync(new URL('index.html', root), 'utf8');
const ids = (s) => [...s.matchAll(/<symbol id="([^"]+)"/g)].map((m) => m[1]);
// Die Oberfläche nutzt die Inline-Kopie in index.html; icons/sprite.svg ist die Quelle
const symbols = new Set(ids(html));
```
Im Test „Alle im HTML und JS benutzten Sprite-Symbole existieren“ die Zeile mit `sprite\.svg#` ersetzen:
```js
    for (const [, id] of src.matchAll(/href="#([\w-]+)"/g)) assert.ok(symbols.has(id), `${f}: #${id}`);
    assert.ok(!/sprite\.svg#/.test(src), `${f}: externer Sprite-Verweis`);
```
Am Ende anhängen:
```js
test('Inline-Sprite in index.html entspricht icons/sprite.svg', () => {
  assert.deepEqual(ids(html), ids(sprite));
  assert.match(html, /<body>\s*<svg id="sprite"/);
});
```
Im Test aus Task 5.9 die Zeile `const html = readFileSync(new URL('index.html', root), 'utf8').split('\n');` ersetzen durch `const lines = html.split('\n');` und dort `html.` → `lines.` (drei Stellen: zwei `filter`, ein `some`).

- [ ] **Schritt 2: Test schlägt fehl**

Run: `node --test tests/art.test.js`
Expected: FAIL mit `Jede Rolle … Symbol „werwolf“ fehlt im Sprite` (es gibt noch keine Inline-Symbole)

- [ ] **Schritt 3: Messung ergänzen**

```js
  // ANIM-08: kein externer Sprite mehr; Dokumentzahl bleibt nach vielen Schritten konstant
  async ANIM08_sprite(browser) {
    const { context, page: p, cdp, errors } = await open(browser, { setup: { fx: 'aus' } });
    const ext = await p.locator('use[href*="sprite.svg"]').count();
    await p.click('#btn-quick');
    const docs = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'Documents').value;
    const before = await docs();
    for (let i = 0; i < 30; i++) await advance(p);
    const after = await docs();
    await context.close();
    console.log(`  ANIM08: externe <use> ${ext}, Dokumente ${before} → ${after}`);
    ok(ext === 0, `${ext} externe Sprite-Verweise`);
    ok(after <= before, `Dokumente wachsen ${before} → ${after}`);
    return { errors, info: `Dokumente ${before} → ${after}` };
  },
```

- [ ] **Schritt 4: Messung zeigt den Befund**

Run: `node tests/e2e/perf.cjs http://localhost:8080/ ANIM08`
Expected: `FAIL ANIM08_sprite: 4x externe Sprite-Verweise`

- [ ] **Schritt 5: Sprite einbetten (einmaliges Skript)**

Run (im Repo-Wurzelverzeichnis):
```bash
node -e '
const fs = require("fs");
const sprite = fs.readFileSync("icons/sprite.svg", "utf8");
const inner = sprite.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").trim();
let html = fs.readFileSync("index.html", "utf8");
if (html.includes("id=\"sprite\"")) throw new Error("Sprite schon eingebettet");
html = html.replaceAll("href=\"icons/sprite.svg#", "href=\"#");
html = html.replace("<body>\n", `<body>\n  <svg id="sprite" width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute">\n${inner}\n  </svg>\n`);
fs.writeFileSync("index.html", html);
console.log("eingebettet:", (inner.match(/<symbol /g) || []).length, "Symbole");
'
```
Expected: `eingebettet: 4x Symbole` (Anzahl wie in `icons/sprite.svg`, inklusive `i-play`, `i-book` aus Task 5.9).

- [ ] **Schritt 6: `art()` umstellen**

`js/app.js:136` ersetzen:
```js
  use.setAttribute('href', `#${id}`); // Inline-Sprite in index.html: keine externen Dokument-Kopien
```

- [ ] **Schritt 7: Tests grün**

Run: `node --test tests/art.test.js && node tests/e2e/perf.cjs http://localhost:8080/ && npm test && npm run e2e`
Expected: alle `art.test.js`-Tests `ok`; `ok   ANIM08_sprite: Dokumente n → n`; E2E (Figuren sichtbar) `ok`. `tests/pwa.test.js` bleibt grün, `sw.js` unverändert.

- [ ] **Schritt 8: Commit**

```bash
git add index.html js/app.js tests/art.test.js tests/e2e/perf.cjs
git commit -m "Sprite inline in index.html: keine nachgeladenen Dokument-Kopien in langen Sitzungen" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** ANIM-08

---

### Task 6.12: Umgebungsgeräusche im Hintergrund aus, nächsten Ton vorladen

> **Entfällt (Orchestrator):** vollständig in Task 7.6 (Vorladen) und Task 7.9 (Hintergrund) der Spur Audio enthalten. Nicht umsetzen; nur zur Nachvollziehbarkeit stehen gelassen.

**Skill:** `build-game-audio-feedback`. Änderung nur in `js/app.js` (Spur UI). Die Spur Audio bleibt unberührt, es werden nur bestehende öffentliche Methoden (`ambience`, `load`, `ctx`) genutzt.

**Befunde geprüft:**
- `visibilitychange` (`js/app.js:109-121`) behandelt nur Chronik und Wake-Lock. Umgebungs-Ereignisse (`audio.js:384-390`, Zeitgeber 6–18 s nachts) spielen bei verborgenem Tab weiter. ANIM-12 bittet um eine bewusste Entscheidung. Entscheidung hier: Einzel-Ereignisse (Eule, Tür, Hund) pausieren im Hintergrund, Atmo und Wind laufen weiter, damit ein kurzer App-Wechsel des Erzählers die Stimmung nicht abreißt. Die Wind-Wellen (`swellTimer`) bleiben deshalb unverändert.
- Laden und Dekodieren des Schritt-Tons fallen in den Tipp und damit in den Funken-Frame (ANIM-13: Long Animation Frames 158–228 ms, davon `decodeAudioData` 24–53 ms).

**Files:**
- Modify: `js/app.js:109-121` (`visibilitychange`), Ende von `render()` (nach `if (autoplay && !step.optional) playSound(step.sound);`)
- Test: `tests/e2e/perf.cjs`

**Interfaces:**
- Consumes: `audio.ambience(names, gap)`, `audio.load(name)`, `audio.ctx` (SoundBoard, `js/audio.js`), `peekNext(g)` und `currentStep(g)` (`js/game.js`, schon importiert), `AMBIENT_EVENTS`, `EVENT_GAP` (schon importiert).
- Produces: Funktion `preloadNext()` in `js/app.js`.

- [ ] **Schritt 1: Messung ergänzen**

```js
  // ANIM-12: verborgener Tab → keine Umgebungs-Ereignisse (0 neue Tonquellen in 40 s)
  async ANIM12_hintergrund(browser) {
    const { context, page: p, cdp, errors } = await open(browser, { setup: { fx: 'aus', chosen: { standard: STD } } });
    await p.click('#btn-quick');
    await p.waitForTimeout(4000); // Schritt-Ton vorbei
    await hide(p, true);
    const r = await measure(p, cdp, 40000);
    await hide(p, false);
    await context.close();
    console.log(`  ANIM12: ${r.sources} neue Tonquellen in 40 s verborgen · Timer ${JSON.stringify(r.timers)}`);
    ok(r.sources === 0, `${r.sources} Umgebungs-Ereignisse bei verborgenem Tab`);
    return { errors, info: `${r.sources} Tonquellen` };
  },
  // ANIM-13: der Ton des nächsten Schritts ist vor dem Tipp geladen
  async ANIM13_vorladen(browser) {
    const { context, page: p, errors } = await open(browser, { setup: { fx: 'aus', chosen: { standard: STD } } });
    const requested = new Set();
    p.on('request', (r) => { const m = r.url().match(/\/sounds\/([\w-]+)\.mp3/); if (m) requested.add(m[1]); });
    await p.click('#btn-quick');
    let next = [];
    for (let i = 0; i < 6 && !next.length; i++) {
      next = await p.evaluate(async () => {
        const { peekNext } = await import('/js/game.js');
        const { parseGame } = await import('/js/storage.js');
        return [].concat(peekNext(parseGame(localStorage.getItem('werwolf-game'))).sound ?? []);
      });
      if (!next.length) await advance(p);
    }
    ok(next.length > 0, 'kein Folgeschritt mit Ton gefunden');
    await p.waitForTimeout(2500); // Leerlauf nach dem Rendern
    const missing = next.filter((n) => !requested.has(n));
    await context.close();
    console.log(`  ANIM13: nächster Ton ${next.join('/')}, vor dem Tipp geladen: ${missing.length ? 'nein' : 'ja'}`);
    ok(missing.length === 0, `nicht vorgeladen: ${missing.join(', ')}`);
    return { errors, info: `${next.join('/')} vorgeladen` };
  },
```

- [ ] **Schritt 2: Messung zeigt den Befund**

Run: `node tests/e2e/perf.cjs http://localhost:8080/ ANIM1`
Expected: `FAIL ANIM12_hintergrund: n Umgebungs-Ereignisse bei verborgenem Tab` (n ≥ 1) und `FAIL ANIM13_vorladen: nicht vorgeladen: …`. (`ANIM10`/`ANIM11` laufen mit dem Präfix mit und bleiben `ok`.)

- [ ] **Schritt 3: Implementierung `visibilitychange`**

Den Listener `document.addEventListener('visibilitychange', () => { … });` ersetzen:
```js
document.addEventListener('visibilitychange', () => {
  // Pausen (App im Hintergrund) zählen nicht zur Spielzeit
  // (nur, solange der Spielstand noch gespeichert ist: ein woanders verworfenes Spiel nicht wieder anlegen)
  let stored = false;
  try { stored = !!localStorage.getItem(KEY); } catch { /* gesperrt */ }
  if (game && !game.ended && game.chronicle && stored) {
    game = { ...game, chronicle: (document.hidden ? leaveApp : returnApp)(game.chronicle, Date.now()) };
    saveGame();
  }
  // Einzelne Umgebungs-Geräusche (Eule, Tür, Hund) nur bei sichtbarer App; Atmo und Wind laufen weiter
  const live = game && !game.ended && playActive();
  if (document.visibilityState !== 'visible') { audio.ambience([]); return; }
  if (live) { const ph = currentStep(game).phase; audio.ambience(AMBIENT_EVENTS[ph], EVENT_GAP[ph]); }
  audio.resume();
  if (game && playActive()) keepAwake();
});
```

- [ ] **Schritt 4: Implementierung Vorladen**

Vor der Funktion `render()` einfügen:
```js
// Ton des nächsten Schritts im Leerlauf laden und dekodieren: beim Tipp fällt dann kein Dekodieren in den Funken-Effekt
let preloadTimer = 0;
function preloadNext() {
  clearTimeout(preloadTimer);
  preloadTimer = setTimeout(() => {
    if (!audio.ctx || !game || game.ended) return;
    for (const n of [].concat(peekNext(game).sound ?? [])) audio.load(n);
  }, 1500);
}
```
In `render()` nach `if (autoplay && !step.optional) playSound(step.sound);` einfügen:
```js
  preloadNext();
```

- [ ] **Schritt 5: Tests grün**

Run: `node tests/e2e/perf.cjs http://localhost:8080/ && npm test && npm run e2e`
Expected: `ok   ANIM12_hintergrund: 0 Tonquellen`, `ok   ANIM13_vorladen: … vorgeladen`; alle anderen Messungen `ok`; Smoke (Ton-Schritte, Stumm-Hinweis) `ok`.

- [ ] **Schritt 6: Commit**

```bash
git add js/app.js tests/e2e/perf.cjs
git commit -m "Umgebungs-Geräusche pausieren im Hintergrund, Ton des nächsten Schritts wird vorgeladen" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01YNaWA4UGaQEyVJEY92tPfn"
```

**Behebt:** ANIM-12, ANIM-13

---

### Verworfen

| Befund | Grund |
|---|---|
| ANIM-07 | Laut Auftrag Teil der Audio-Planung (Puffer-Cache in `js/audio.js`, Spur Audio). Hinweis: Task 6.12 lädt je Schritt zusätzlich die Varianten des nächsten Tons. Die Obergrenze des Puffer-Caches aus ANIM-07 deckelt das mit. |
| ANIM-12 (Teil Wind-Wellen `swellTimer`) | Bewusst beibehalten: Atmo und Wind sollen bei kurzem App-Wechsel weiterlaufen. Kosten laut Audit gering (0,1–0,3 Timer/s). Pausiert werden nur die Einzel-Ereignisse (Task 6.12). |
| IMP-AUDIT-08 (Teil „Standard auf ‚sparsam‘ per `getBattery`/`saveData`/`deviceMemory`“) | Automatische Geräte-Erkennung ist eine neue Funktion mit unsicherer Datenlage (`getBattery` nur in Chromium). Takt und DPR sind in Task 6.4 gesenkt. |
| ANIM-04 (Teil „bei Skala 0,5 weiter langsam → automatisch sparsam“) | Wechselt ohne Zutun die vom Nutzer gewählte Stufe. Nach Task 6.3 und 6.4 ist der Fall selten; der Hinweis „‚Sparsam‘ schont den Akku“ im Menü bleibt. |

---

## Phase 7: Sound-Design und Audio-Engine

Diese Phase behebt zuerst die nachgewiesenen Fehler der Audio-Engine (7a, TDD mit einem kleinen Web-Audio-Ersatz in Node und einer Playwright-Messung). Parallel dazu baut eine Sound-Werkstatt mit festgehaltenen CC0-Quellen die Klänge neu oder überarbeitet sie (7b). Am Ende verdrahtet 7c Szenen, Musik und die Steigerung von Runde zu Runde in der App. Ziel des Nutzers: nachts tief, finster, gruselig und geheim. Im Morgengrauen fröhlich mit Hahn. Tagsüber erst fröhlich, dann angespannt. Dazu echte Tieraufnahmen, gamifizierte Stinger mit 2–3 Fassungen, flüssige Übergänge, leise und nicht monotone Musik und eine Steigerung Runde für Runde.

**Globale Vorgaben dieser Phase** (gelten für jeden Task zusätzlich zum BRIEF):
- Nur CC0. Alle Sounds zusammen ≤ 20 MB (E4), jede Datei ≤ 1 MiB. `CACHE` in `sw.js` nie hochzählen (das passiert erst beim Release). Hinweis: Überarbeitete Dateien mit gleichem Namen erreichen installierte Clients erst mit dem Release-Sprung von `CACHE`.
- Neue Sound-Dateien kommen in `SOUNDS` (sw.js) und in `SOUND_NAMES` (js/flow.js). Neue JS-Dateien kommen in `SHELL` (sw.js), weil `tests/pwa.test.js` jede Datei in `js/` dort verlangt.
- Rohquellen liegen in `tools/raw/` (gitignored). Eingecheckt werden nur die Skripte, `tools/sound/sources.json`, `tools/sound/sources.lock.json` (festgehaltener Commit und SHA-256 je Datei) und die Ergebnisse in `sounds/`.
- Lautheitsziele (aus FOLEY.md, Kap. 8.3), geprüft von `tools/sound/check.py` und `tests/sounds.test.js`:

| Klasse | LUFS-I der Datei | True Peak | Format |
|---|---|---|---|
| Schritt- und Knopf-Stinger | −16 ± 1 (Seherin −19,5 ± 1) | ≤ −1,0 dBTP gemessen (Ziel −1,5) | Stereo 96 kbps, Mono-Malus ≤ 1,5 dB, Stille vorn ≤ 10 ms, hinten ≤ 150 ms, Knopf-Stinger mit Einsatz ≤ 20 ms |
| Finale | −16 ± 1 | ≤ −1,0 | Stereo 112 kbps |
| Musik-Stem | −24 ± 1 | ≤ −3 | Mono 64 kbps (Tag hell: Stereo 80 kbps) |
| Musik-Akzent | −23 ± 2 | ≤ −3 | Mono 64 kbps |
| Atmo-Schleife | −31,5 … −24 | ≤ −5 | Mono 64 / Stereo 96 kbps, Naht-Einbruch ≤ 3 dB |
| Bett | −25 ± 1 | ≤ −6 | Mono 64 kbps |
| Umgebung | −29 … −19,5 | ≤ −3 | Mono 64 kbps |

- Hintergrund (Musik + Atmo) liegt effektiv bei −30 … −33 LUFS, also 12–15 LU unter den Stingern. Die Steigerung kommt aus der Dichte, nicht aus der Lautstärke einzelner Dateien.
- Tonart: Nacht und Spannung in d-Moll, Morgen und heller Tag in D-Dur, der unruhige Tag in d-dorisch.
- Geheimhaltung: Kein Klang darf geheimes Wissen verraten. Die Stufe hängt nur an der Runde und den öffentlichen Toten.
- Commit-Nachrichten auf Deutsch. Sie enden mit den Attributionszeilen aus dem System-Hinweis der ausführenden Sitzung.
- Python-Skripte der Werkstatt laufen mit `python3` (numpy 2.x und ffmpeg sind vorhanden). Sie fügen ihren eigenen Ordner selbst zu `sys.path` hinzu.

### Tasks im Überblick

| Task | Titel | Behebt | Spur | parallelisierbar mit |
|---|---|---|---|---|
| 7.1 | Web-Audio-Ersatz für Tests, Einblend-Fehler von `glide` | AUDIO-FB-01, AUDIO-FB-17 | Audio | 7b (alle) |
| 7.2 | Probehören: Freigabe am Ende, Generationsprüfung | REVIEW-04, REVIEW-13 | Audio | 7b |
| 7.3 | Schleifen-Stimmen begrenzen, fehlende Schleife nicht dauernd anfragen | AUDIO-FB-06, AUDIO-FB-14 | Audio | 7b |
| 7.4 | Überblendzeit an den Bildwechsel koppeln | FOLEY-10 | Audio (+ UI: app.js) | 7b |
| 7.5 | Puffer-Cache mit Byte-Budget (LRU), Dekodieren mit Callback-Fallback | AUDIO-FB-03, ANIM-07, FOLEY-15, AUDIO-FB-16 | Audio | 7b |
| 7.6 | Vorladen des nächsten Schritts, Rollen-Sound zuerst dekodieren | AUDIO-FB-04, FOLEY-12, ANIM-13 | Audio (+ UI: app.js) | 7b |
| 7.7 | „Nochmal“ spielt denselben Sound | AUDIO-FB-11 | Audio (+ UI: app.js) | 7b |
| 7.8 | Ducking je Ebene, Freigabe ab dem Ausklang | FOLEY-09, AUDIO-FB-15 (Teil Ducking) | Audio (+ UI: app.js) | 7b |
| 7.9 | Hintergrund (`visibilitychange`) und Unterbrechung (`statechange`) | AUDIO-FB-07, AUDIO-FB-08, ANIM-12 | Audio (+ UI: app.js) | 7b |
| 7.10 | iOS-Stummschalter: `audioSession.type = 'playback'` und Hinweis | AUDIO-FB-02 | Audio (+ UI: index.html) | 7b |
| 7.11 | Ohne-Ton-Modus, Stumm-Schalter, hörgerechte Regler | AUDIO-FB-10, AUDIO-FB-15 | Audio (+ UI: app.js, index.html) | 7b |
| 7.12 | Testton auf Referenzpegel | AUDIO-FB-12, FOLEY-13 | Audio (+ UI: app.js) | 7b |
| 7.13 | Audio-Protokoll und Playwright-Messung `tests/e2e/audio.cjs` | AUDIO-FB-17 (Prüfung im Browser für 01/06/07/11, REVIEW-04) | Audio (+ UI: app.js) | 7b |
| 7.14 | Neufassung der Sound-Spec als Delta | FOLEY Kap. 4, FOLEY-18 | Audio (Doku) | 7a, 7.15 |
| 7.15 | Werkstatt-Basis: DSP-Bausteine, Quellen mit Pin, Messung, Lizenz-Generator, Größenbudget-Test | FOLEY-11 (Teil Budget), FOLEY-16 (Teil Prüfregel) | Audio | 7a, 7.14 |
| 7.16 | Schleifen reparieren: Naht `atmo-nacht`, Klick `bett-wolf`, Dual-Mono, Sprachband `atmo-tag` | FOLEY-04, AUDIO-FB-05, AUDIO-FB-13, FOLEY-14, FOLEY-20 | Audio | 7.17, 7.18, 7a |
| 7.17 | Stinger überarbeiten: Hit auf 0,25 s, Stille weg, mono-tauglich, Obertöne; Grenzwert-Test | FOLEY-02, FOLEY-05, FOLEY-06, FOLEY-16 | Audio | 7.16, 7.18, 7a |
| 7.18 | VSCO-2-CE-Sampler (echte Instrumente) | Voraussetzung für FOLEY-01, -03 | Audio | 7.16, 7.17, 7a |
| 7.19 | Abstimmung: Trommel + Spannungsakkord, 3 + 1 Fassungen | FOLEY-03 | Audio | 7.20–7.24 |
| 7.20 | Hexe: drei verschiedene Lacher | FOLEY-08 | Audio | 7.19, 7.21–7.24 |
| 7.21 | Jäger: Gewehr + Vögel in drei Fassungen | FOLEY-07 | Audio | 7.19, 7.20, 7.22–7.24 |
| 7.22 | Morgen: drei Fassungen mit verschiedenen Hähnen | FOLEY-17, FOLEY-02 (Morgen) | Audio | 7.19–7.21, 7.23, 7.24 |
| 7.23 | Harte Fassungen (Stufe ≥ 2), `bett-wolf-2`, neue Umgebungs-Ereignisse, Regen | FOLEY-01 (Steigerung, Material) | Audio | 7.19–7.22, 7.24 |
| 7.24 | Musik-Stems je Zustand und Stufe, Akzente | FOLEY-01, FOLEY-18 | Audio | 7.19–7.23 |
| 7.25 | Musik in der Engine: phasengleiche Stems, Taktgrenze, Hintergrund-EQ, Nebel, `scene()` | FOLEY-01, FOLEY-09 (Musik-Bus) | Audio | 7b (nach 7a) |
| 7.26 | Klang-Manifest in `flow.js`, `sw.js` und `LICENSES.md` nachziehen | FOLEY-01, FOLEY-07, FOLEY-19 | Logik (flow.js, Grund: Manifest liegt dort) + Audio | 7.25 (nach 7b) |
| 7.27 | `js/soundscape.js`: Szenen und Stufen 0–3, rein und getestet | FOLEY-01 | Audio | 7.25 (nach 7.26) |
| 7.28 | Verdrahtung in `app.js`: Szene je Schritt, gestufter Stinger, Label „Musik“ | FOLEY-01 | UI (app.js, index.html) + Audio | – |
| 7.29 | Hörprobe-Seite `tools/hoerprobe.html`, `docs/audio.md`, Schlussprüfung | AUDIO-FB-17 (Doku), FOLEY Kap. 12 | Audio | – |

**Einsatz von Subagenten:** A1 arbeitet 7.1 → 7.13 nacheinander ab (dieselbe Datei `js/audio.js`). A2 übernimmt 7.14, 7.15, 7.16, 7.17. A3 übernimmt 7.18, danach 7.19 → 7.22. Sobald 7.18 fertig ist, übernimmt A4 die Tasks 7.23 und 7.24. A1 macht anschließend 7.25. Danach erledigt einer 7.26 → 7.29 nacheinander. Konflikte in `sounds/metrics.json` löst `python3 tools/sound/check.py` (die Datei neu schreiben), nicht von Hand.

---

### Task 7.1: Web-Audio-Ersatz für Tests, Einblend-Fehler von `glide`

**Files:**
- Create: `tests/helpers/fake-audio.js`
- Modify: `js/audio.js:45-51` (`glide`), `js/audio.js:92-94` (`LoopSlot.set`)
- Modify: `docs/audio.md:25`
- Test: `tests/audio.test.js`

**Interfaces:**
- Produces: `installFakeAudio(files) → { ctxs, fetched, hold(name) → release() }`, `FakeBuffer`, `FakeParam.at(t)`, `flush()` (für alle weiteren Engine-Tests). `glide(param, to, t, secs, from = param.value)` (intern in audio.js).

- [ ] **Step 1: Web-Audio-Ersatz anlegen** (`tests/helpers/fake-audio.js`)

```js
// Kleiner Ersatz für Web Audio in Node: zeichnet AudioParam-Ereignisse auf und rechnet den Wert zu jeder Zeit aus.
// Nur so viel, wie js/audio.js braucht. Keine echte Klangberechnung.
export class FakeParam {
  constructor(ctx, v = 1) { this.ctx = ctx; this.base = v; this.events = []; }
  get value() { return this.at(this.ctx.currentTime); }
  set value(v) { this.base = v; this.events = []; }
  setValueAtTime(v, t) { return this.add({ type: 'set', v, t }); }
  linearRampToValueAtTime(v, t) { return this.add({ type: 'ramp', v, t }); }
  cancelScheduledValues(t) { this.events = this.events.filter((e) => e.t < t); return this; }
  add(e) { this.events.push(e); this.events.sort((a, b) => a.t - b.t); return this; }
  // Wert zur Zeit t (Sprünge und lineare Rampen wie in Web Audio)
  at(t) {
    let v = this.base;
    let t0 = 0;
    for (const e of this.events) {
      if (e.t <= t) { v = e.v; t0 = e.t; continue; }
      if (e.type === 'ramp') return v + (e.v - v) * ((t - t0) / (e.t - t0));
      break;
    }
    return v;
  }
}

class FakeNode {
  constructor(ctx) { this.ctx = ctx; this.outputs = []; }
  connect(n) { this.outputs.push(n); return n; }
  disconnect() { this.outputs = []; }
}

export class FakeBuffer {
  // tail: bis hierhin (s) ist das Signal hörbar (0,5), danach Stille
  constructor({ duration = 1, channels = 1, sampleRate = 8000, tail = duration } = {}) {
    this.duration = duration;
    this.numberOfChannels = channels;
    this.sampleRate = sampleRate;
    this.length = Math.round(duration * sampleRate);
    this.tailAt = tail;
    this.data = null;
  }
  getChannelData() {
    if (!this.data) {
      this.data = new Float32Array(this.length);
      this.data.fill(0.5, 0, Math.round(this.tailAt * this.sampleRate));
    }
    return this.data;
  }
}

export class FakeSource extends FakeNode {
  constructor(ctx) {
    super(ctx);
    this.buffer = null;
    this.loop = false;
    this.playbackRate = new FakeParam(ctx, 1);
    this.onended = null;
    this.startedAt = null;
    this.offset = 0;
    this.stopAt = null;
  }
  start(when = 0, offset = 0) { this.startedAt = Math.max(when, this.ctx.currentTime); this.offset = offset; this.ctx.started.push(this); }
  stop(when = 0) { this.stopAt = Math.max(when, this.ctx.currentTime); }
  get name() { return this.buffer?.name ?? null; }
  end() { this.stopAt ??= this.ctx.currentTime; this.onended?.(); }
}

export class FakeCtx {
  constructor() {
    this.currentTime = 0;
    this.state = 'running';
    this.sampleRate = 8000;
    this.outputLatency = 0;
    this.destination = new FakeNode(this);
    this.started = [];
    this.listeners = {};
  }
  createGain() { const n = new FakeNode(this); n.gain = new FakeParam(this, 1); return n; }
  createStereoPanner() { const n = new FakeNode(this); n.pan = new FakeParam(this, 0); return n; }
  createBiquadFilter() {
    const n = new FakeNode(this);
    n.type = 'lowpass';
    n.frequency = new FakeParam(this, 350);
    n.Q = new FakeParam(this, 1);
    n.gain = new FakeParam(this, 0);
    return n;
  }
  createBufferSource() { return new FakeSource(this); }
  createBuffer(ch, len, sr) { return new FakeBuffer({ duration: len / sr, channels: ch, sampleRate: sr }); }
  decodeAudioData(data) { return Promise.resolve(Object.assign(new FakeBuffer(data.__spec), { name: data.__name })); }
  resume() { return this.setState('running'); }
  suspend() { return this.setState('suspended'); }
  setState(s) {
    if (this.state !== s) { this.state = s; for (const f of this.listeners.statechange ?? []) f(); }
    return Promise.resolve();
  }
  addEventListener(type, f) { (this.listeners[type] ??= []).push(f); }
  advance(dt) { this.currentTime += dt; }
}

// Installiert den Ersatz global. files: Name → { duration, channels, tail }; fehlende Namen antworten mit 404.
// hold(name) hält das Laden einer Datei an, bis die zurückgegebene Funktion aufgerufen wird.
export function installFakeAudio(files = {}) {
  const ctxs = [];
  const fetched = [];
  const gates = new Map();
  class Ctx extends FakeCtx { constructor() { super(); ctxs.push(this); } }
  globalThis.window = { AudioContext: Ctx };
  globalThis.fetch = async (url) => {
    const name = String(url).split('/').pop().replace(/\.mp3$/, '');
    fetched.push(name);
    if (gates.has(name)) await gates.get(name);
    const spec = files[name];
    if (!spec) return { ok: false, status: 404 };
    return { ok: true, arrayBuffer: async () => ({ __name: name, __spec: spec }) };
  };
  const hold = (name) => {
    let release;
    gates.set(name, new Promise((r) => { release = r; }));
    return () => { gates.delete(name); release(); };
  };
  return { ctxs, fetched, hold };
}

// Wartet, bis alle anstehenden Promise-Fortsetzungen gelaufen sind (setImmediate wird von mock.timers nicht ersetzt).
export const flush = () => new Promise((r) => setImmediate(r));
```

- [ ] **Step 2: Fehlschlagenden Test schreiben** (in `tests/audio.test.js` die Imports oben ersetzen, Rest anhängen)

```js
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { pickEvent, EVENT_COOLDOWN, EVENT_AFTER_FX, LEVELS, DEFAULT_LEVELS, SoundBoard } from '../js/audio.js';
import { SOUND_NAMES } from '../js/flow.js';
import { installFakeAudio, FakeBuffer, flush } from './helpers/fake-audio.js';

// Engine-Tests: Zeitgeber kontrolliert, damit Wind-Wellen und Ereignis-Zeitgeber den Lauf nicht offen halten.
test.beforeEach(() => mock.timers.enable({ apis: ['setTimeout'] }));
test.afterEach(() => mock.timers.reset());
```

```js
test('Schleife blendet ab 0 ein (kein Start mit voller Verstärkung)', async () => {
  const fake = installFakeAudio({ 'atmo-nacht': { duration: 30, channels: 2 } });
  const b = new SoundBoard('sounds/');
  await b.unlock();
  await b.atmo('atmo-nacht');
  const g = b.atmoSlot.node.gain.gain;
  assert.ok(g.at(0.05) <= 0.05, `Startpegel ${g.at(0.05)}`);
  assert.ok(Math.abs(g.at(b.atmoSlot.fade) - 0.5) < 1e-6, 'Zielpegel nach der Überblendung');
  assert.equal(fake.ctxs.length, 1);
  b.stopAtmo();
});
```

- [ ] **Step 3: Test laufen lassen**

Run: `node --test tests/audio.test.js`
Expected: FAIL in „Schleife blendet ab 0 ein“ mit `Startpegel 0.99…`. Ursache: `cancelScheduledValues(t)` löscht das `setValueAtTime(0, t)`, `param.value` liefert dann den Standardwert 1.

- [ ] **Step 4: Minimal beheben** (`js/audio.js`)

```js
// Weiche Überblendung als Kette kurzer linearer Stücke entlang der Gleiche-Leistung-Kurve.
// (Kein setValueCurveAtTime: das bricht ab, wenn eine neue Überblendung eine laufende unterbricht.)
// from: Startwert. Muss beim Einblenden ausdrücklich 0 sein, weil cancelScheduledValues(t) ein setValueAtTime(…, t) mitlöscht.
function glide(param, to, t, secs, from = param.value) {
  param.cancelScheduledValues(t);
  param.setValueAtTime(from, t);
  const c = fadeCurve(from, to, 9);
  for (let i = 1; i < c.length; i++) param.linearRampToValueAtTime(c[i], t + (secs * i) / (c.length - 1));
}
```

In `LoopSlot.set` die Zeilen 92-94

```js
    const t = b.ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    glide(gain.gain, this.level, t, this.fade);
```

ersetzen durch

```js
    const t = b.ctx.currentTime;
    glide(gain.gain, this.level, t, this.fade, 0); // ab 0 einblenden
```

In `docs/audio.md:25` die Zelle `Schleifen 2 s` ersetzen durch `Atmo 7 s, Bett 4 s`.

- [ ] **Step 5: Tests grün**

Run: `node --test tests/audio.test.js`
Expected: PASS (alle bisherigen Tests und der neue).

- [ ] **Step 6: Commit**

```bash
git add tests/helpers/fake-audio.js tests/audio.test.js js/audio.js docs/audio.md
git commit -m "Audio: Schleifen blenden ab 0 ein (glide mit Startwert), Web-Audio-Ersatz für Tests"
```

**Behebt:** AUDIO-FB-01, AUDIO-FB-17 (Doku-Zeile und erster Engine-Test)

---

### Task 7.2: Probehören: Freigabe am Ende, Generationsprüfung

**Files:**
- Modify: `js/audio.js:159` (Konstruktor), `js/audio.js:265-270` (`play`-Anfang), `js/audio.js:321-348` (`preview`, `stopPreview`)
- Test: `tests/audio.test.js`

**Interfaces:**
- Consumes: `installFakeAudio`, `flush` (Task 7.1)
- Produces: `SoundBoard.previewGen` (Zähler). `stopPreview(bump = true)`.

- [ ] **Step 1: Fehlschlagende Tests**

```js
test('Probehören gibt die Umgebungs-Ereignisse nach dem Ende wieder frei', async () => {
  const fake = installFakeAudio({ 'atmo-nacht': { duration: 30 }, 'ev-eule-1': { duration: 3 } });
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  await b.preview('atmo', 'atmo-nacht');
  ctx.advance(5);
  ctx.started.at(-1).end();
  assert.equal(b.previewNode, null);
  b.events = ['ev-eule-1'];
  await b.playEvent();
  assert.equal(ctx.started.at(-1).name, 'ev-eule-1');
});

test('Probehören, das noch lädt, startet nicht mehr nach einem Rollen-Sound', async () => {
  const fake = installFakeAudio({ 'atmo-nacht': { duration: 30 }, seherin: { duration: 3 } });
  const b = new SoundBoard();
  await b.unlock();
  const release = fake.hold('atmo-nacht');
  const probe = b.preview('atmo', 'atmo-nacht');
  await flush();
  await b.play('seherin');
  release();
  assert.equal(await probe, false);
  assert.deepEqual(fake.ctxs[0].started.map((s) => s.name).filter(Boolean), ['seherin']);
});

test('Zwei schnelle Probe-Taps erzeugen nur eine Quelle', async () => {
  const fake = installFakeAudio({ 'atmo-nacht': { duration: 30 } });
  const b = new SoundBoard();
  await b.unlock();
  const release = fake.hold('atmo-nacht');
  const first = b.preview('atmo', 'atmo-nacht');
  const second = b.preview('atmo', 'atmo-nacht');
  await flush();
  release();
  assert.deepEqual([await first, await second], [false, true]);
  assert.equal(fake.ctxs[0].started.filter((s) => s.name === 'atmo-nacht').length, 1);
});
```

- [ ] **Step 2: Laufen lassen**

Run: `node --test tests/audio.test.js`
Expected: FAIL. Im ersten Test bleibt `previewNode` gesetzt, im zweiten startet `atmo-nacht` nach `seherin`, im dritten gibt es zwei Quellen.

- [ ] **Step 3: Implementieren**

Im Konstruktor nach `this.previewNode = null;` ergänzen:

```js
    this.previewGen = 0; // jede neue Probe und jeder Rollen-Sound macht ältere, noch ladende Proben ungültig
```

Am Anfang von `play()` nach `if (!this.ctx || !sound) return false;` ergänzen:

```js
    this.previewGen++;
```

`preview` und `stopPreview` ersetzen:

```js
  // Probehören einer Ebene in den Einstellungen: kurzer Ausschnitt mit Ein- und Ausblenden.
  async preview(kind, name, secs = 4) {
    if (!this.ctx || !LEVELS.includes(kind) || !name) return false;
    const gen = ++this.previewGen;
    await this.resume();
    this.stopPreview(false);
    const pickName = this.pick(name);
    const buf = await this.load(pickName);
    if (gen !== this.previewGen || this.fx || !buf || this.ctx.state !== 'running') return false; // überholt
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    const level = kind === 'atmo' ? ATMO_LEVEL : kind === 'bed' ? BED_LEVEL : 1;
    const len = Math.min(secs, buf.duration);
    const t = this.ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + 0.3);
    gain.gain.setValueAtTime(level, t + Math.max(0.3, len - 0.6));
    gain.gain.linearRampToValueAtTime(0, t + len);
    src.connect(gain).connect(this.bus[kind]);
    src.start(t, kind === 'fx' || kind === 'ev' ? 0 : Math.random() * Math.max(0, buf.duration - len));
    src.stop(t + len + 0.05);
    const node = { src, gain, name: pickName };
    src.onended = () => { if (this.previewNode === node) this.previewNode = null; }; // Ende der Probe gibt Ereignisse frei
    this.previewNode = node;
    return true;
  }

  stopPreview(bump = true) {
    if (bump) this.previewGen++;
    if (this.previewNode) this.fadeNode(this.previewNode, 0.2);
    this.previewNode = null;
  }
```

- [ ] **Step 4: Grün**

Run: `node --test tests/audio.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add js/audio.js tests/audio.test.js
git commit -m "Audio: Probehören gibt Ereignisse wieder frei und überholt keine Rollen-Sounds"
```

**Behebt:** REVIEW-04, REVIEW-13

---

### Task 7.3: Schleifen-Stimmen begrenzen, fehlende Schleife nicht dauernd anfragen

**Files:**
- Modify: `js/audio.js:53-136` (Klasse `LoopSlot` komplett), `js/audio.js:228-243` (`load`), Konstruktor `SoundBoard`
- Test: `tests/audio.test.js`

**Interfaces:**
- Produces: `RETRY_MISSING = 60` (export). `SoundBoard.clock()` (s, überschreibbar). `SoundBoard.failedAt` (Map). `LoopSlot.set(name, { level, swell, fade })`, `LoopSlot.fading` (höchstens eine auslaufende Quelle), `LoopSlot.revive(node)`, `LoopSlot.kill(node, secs)`, Knoten `{ src, gain, wave, name, kill }`.

- [ ] **Step 1: Fehlschlagende Tests**

Import-Zeile von `../js/audio.js` um `RETRY_MISSING` erweitern, dann:

```js
test('Schnelles Hin und Her: dieselbe auslaufende Schleife wird wiederbelebt', async () => {
  const fake = installFakeAudio({ a: { duration: 30 }, b: { duration: 30 } });
  const board = new SoundBoard();
  await board.unlock();
  const ctx = fake.ctxs[0];
  for (let i = 0; i < 8; i++) {
    await board.atmo('a'); ctx.advance(0.2);
    await board.atmo('b'); ctx.advance(0.2);
  }
  assert.equal(ctx.started.filter((s) => s.loop).length, 2);
  board.stopAtmo();
});

test('Höchstens eine auslaufende Quelle je Platz: die ältere stoppt in 0,3 s', async () => {
  const fake = installFakeAudio({ a: { duration: 30 }, b: { duration: 30 }, c: { duration: 30 } });
  const board = new SoundBoard();
  await board.unlock();
  const ctx = fake.ctxs[0];
  await board.atmo('a'); ctx.advance(0.1);
  await board.atmo('b'); ctx.advance(0.1);
  await board.atmo('c');
  const a = ctx.started.find((s) => s.name === 'a');
  assert.ok(Math.abs(a.stopAt - (ctx.currentTime + 0.3)) < 1e-9, `Stopp bei ${a.stopAt}`);
  board.stopAtmo();
});

test('Fehlende Schleife wird erst nach 60 s erneut angefragt', async () => {
  const fake = installFakeAudio({});
  const b = new SoundBoard();
  await b.unlock();
  let now = 1000;
  b.clock = () => now;
  await b.atmo('atmo-nacht');
  await b.atmo('atmo-nacht');
  await b.atmo('atmo-nacht');
  assert.equal(fake.fetched.filter((n) => n === 'atmo-nacht').length, 1);
  now += RETRY_MISSING + 1;
  await b.atmo('atmo-nacht');
  assert.equal(fake.fetched.filter((n) => n === 'atmo-nacht').length, 2);
});
```

- [ ] **Step 2: Laufen lassen**

Run: `node --test tests/audio.test.js`
Expected: FAIL. Es sind 16 Schleifen-Quellen statt 2, `a.stopAt` liegt bei +7,05 s, und es gibt 3 bzw. 4 Anfragen.

- [ ] **Step 3: Implementieren**

Oben bei den Konstanten ergänzen:

```js
export const RETRY_MISSING = 60; // s, bis eine fehlende Datei erneut angefragt wird
const KILL_PAD = 0.1; // s nach dem Ausblenden, dann wird die Quelle gestoppt
```

Klasse `LoopSlot` vollständig ersetzen:

```js
// Eine Schleife (Atmo-Schicht oder Bett), die bei Wechseln weich überblendet.
// swell: Lautstärke wandert träge in zufälligen Wellen (Wind in den Bäumen).
// Je Platz klingen höchstens zwei Quellen: die aktuelle und eine auslaufende.
class LoopSlot {
  constructor(board, level, kind, fade = FADE) {
    this.board = board;
    this.level = level;
    this.kind = kind;
    this.fade = fade;
    this.swell = false;
    this.name = null;
    this.req = 0;
    this.node = null;
    this.fading = null;
    this.loading = null;
  }

  async set(name, { level = this.level, swell = false, fade = this.fade } = {}) {
    const b = this.board;
    if (!b.ctx) return;
    this.fade = fade;
    if (name === this.name && (this.node || this.loading === name)) {
      if (level === this.level && swell === this.swell) return;
      this.level = level; // gleiche Datei, nur Pegel/Wellen ändern: sanft nachführen
      this.swell = swell;
      if (this.node) { glide(this.node.gain.gain, level, b.ctx.currentTime, this.fade); this.startSwell(); }
      return;
    }
    this.name = name;
    this.level = level;
    this.swell = swell;
    const req = ++this.req;
    const back = name && this.fading?.name === name ? this.fading : null; // dieselbe Datei läuft gerade noch aus
    if (back) { clearTimeout(back.kill); this.fading = null; }
    this.fadeOut();
    if (!name) return;
    if (back) { this.revive(back); return; }
    this.loading = name;
    const buf = await b.load(name);
    if (req !== this.req) return;
    this.loading = null;
    if (!buf) { this.name = null; return; } // fehlt: load() fragt erst nach RETRY_MISSING erneut
    const src = b.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = b.ctx.createGain();
    const wave = b.ctx.createGain(); // eigene Stufe für die Wellen, damit Überblendung und Wellen sich nicht stören
    glide(gain.gain, this.level, b.ctx.currentTime, this.fade, 0); // ab 0 einblenden
    src.connect(wave).connect(gain).connect(this.bus());
    src.start(0, Math.random() * buf.duration); // zufälliger Einstieg: klingt nicht jedes Mal gleich
    this.node = { src, gain, wave, name };
    this.startSwell();
  }

  // Dieselbe Datei lief gerade aus: wieder hochblenden statt eine zweite Quelle zu starten.
  revive(node) {
    glide(node.gain.gain, this.level, this.board.ctx.currentTime, this.fade);
    this.node = node;
    this.startSwell();
  }

  startSwell() {
    clearTimeout(this.swellTimer);
    const node = this.node;
    if (!node) return;
    const ctx = this.board.ctx;
    if (!this.swell) { glide(node.wave.gain, 1, ctx.currentTime, 3); return; }
    const step = () => {
      if (this.node !== node || !this.swell) return;
      const secs = SWELL[0] + Math.random() * (SWELL[1] - SWELL[0]);
      const to = SWELL_RANGE[0] + Math.random() * (SWELL_RANGE[1] - SWELL_RANGE[0]);
      glide(node.wave.gain, to, ctx.currentTime, secs);
      this.swellTimer = setTimeout(step, secs * 1000);
    };
    step();
  }

  bus() {
    return this.board.bus[this.kind];
  }

  fadeOut() {
    if (!this.node) return;
    clearTimeout(this.swellTimer);
    if (this.fading) this.kill(this.fading, 0.3); // höchstens eine auslaufende Quelle je Platz
    const node = this.node;
    glide(node.gain.gain, 0, this.board.ctx.currentTime, this.fade);
    node.kill = setTimeout(() => {
      if (this.fading === node) this.fading = null;
      try { node.src.stop(); } catch { /* schon beendet */ }
    }, (this.fade + KILL_PAD) * 1000);
    this.fading = node;
    this.node = null;
  }

  kill(node, secs) {
    clearTimeout(node.kill);
    const t = this.board.ctx.currentTime;
    glide(node.gain.gain, 0, t, secs);
    try { node.src.stop(t + secs); } catch { /* schon beendet */ }
    if (this.fading === node) this.fading = null;
  }

  stop() {
    this.name = null;
    this.loading = null;
    this.req++;
    this.fadeOut();
  }
}
```

Im Konstruktor von `SoundBoard` nach `this.buffers = new Map();` ergänzen:

```js
    this.failedAt = new Map(); // Name → Zeitpunkt (s) des letzten Fehlschlags
```

Nach dem Konstruktor ergänzen:

```js
  // Uhr für Wartezeiten (s); in Tests ersetzbar.
  clock() {
    return Date.now() / 1000;
  }
```

`load` ersetzen:

```js
  load(name) {
    if (!this.buffers.has(name)) {
      const failed = this.failedAt.get(name);
      if (failed !== undefined && this.clock() - failed < RETRY_MISSING) return Promise.resolve(null);
      const p = fetch(`${this.base}${name}.mp3`)
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.arrayBuffer();
        })
        .then((b) => this.ctx.decodeAudioData(b))
        .catch(() => {
          this.buffers.delete(name);
          this.failedAt.set(name, this.clock()); // erst nach RETRY_MISSING erneut versuchen
          return null;
        });
      this.buffers.set(name, p);
    }
    return this.buffers.get(name);
  }
```

- [ ] **Step 4: Grün**

Run: `node --test tests/audio.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add js/audio.js tests/audio.test.js
git commit -m "Audio: höchstens zwei Quellen je Schleifen-Platz, fehlende Dateien erst nach 60 s erneut anfragen"
```

**Behebt:** AUDIO-FB-06, AUDIO-FB-14

---

### Task 7.4: Überblendzeit an den Bildwechsel koppeln

**Files:**
- Modify: `js/audio.js:10` (`FADE`), `js/audio.js:350-368` (`atmo`, `layers`)
- Modify (fremde Spur UI, Grund: Aufrufstelle der Atmo): `js/app.js:9` (Import), `js/app.js:642-644`
- Test: `tests/audio.test.js`

**Interfaces:**
- Consumes: `LoopSlot.set(name, { fade })` (Task 7.3)
- Produces: `PHASE_FADE = { night: 3.5, day: 5 }` (export), `atmo(name, { fade, level })`, `layers(list, { fade })`

- [ ] **Step 1: Fehlschlagender Test** (Import um `PHASE_FADE` erweitern)

```js
test('Überblendzeit folgt dem Bildwechsel: Nacht 3,5 s, Tag 5 s', async () => {
  assert.deepEqual(PHASE_FADE, { night: 3.5, day: 5 });
  const fake = installFakeAudio({ a: { duration: 30 }, b: { duration: 30 } });
  const board = new SoundBoard();
  await board.unlock();
  await board.atmo('a', { fade: PHASE_FADE.night });
  const first = board.atmoSlot.node;
  await board.atmo('b', { fade: PHASE_FADE.night });
  assert.ok(first.gain.gain.at(3.5) < 1e-6);
  assert.ok(Math.abs(board.atmoSlot.node.gain.gain.at(3.5) - 0.5) < 1e-6);
  assert.equal(fake.ctxs[0].started.length, 3); // stiller Unlock-Puffer + a + b
  board.stopAtmo();
});
```

- [ ] **Step 2: Laufen lassen**

Run: `node --test tests/audio.test.js`
Expected: FAIL mit `PHASE_FADE is not defined` bzw. einem Import-Fehler.

- [ ] **Step 3: Implementieren** (`js/audio.js`)

```js
const FADE = 5; // Sekunden Überblendung der Atmo-Schichten, wenn der Aufrufer nichts vorgibt
export const PHASE_FADE = { night: 3.5, day: 5 }; // passend zum Bild: Nacht wird in 2,6 s dunkel, der Morgen dauert 4,4 s
```

```js
  atmo(name, opts = {}) {
    return this.atmoSlot.set(name, opts);
  }

  // Zusätzliche Natur-Schichten über der Atmo: [{ name, level, swell }]; fehlende Schichten blenden aus.
  // Schichten nach Namen zuordnen: Was in beiden Phasen läuft (Bäume), spielt in seinem Platz weiter.
  layers(list = [], { fade } = {}) {
    const free = [...this.layerSlots];
    const jobs = [];
    const take = (l, slot) => {
      free.splice(free.indexOf(slot), 1);
      jobs.push(slot.set(l.name, { level: ATMO_LEVEL * (l.level ?? 1), swell: !!l.swell, fade }));
    };
    const rest = [];
    for (const l of list) {
      const same = free.find((s) => s.name === l.name);
      if (same) take(l, same); else rest.push(l);
    }
    for (const l of rest) if (free.length) take(l, free[0]);
    for (const s of free) jobs.push(s.set(null, { fade }));
    return Promise.all(jobs);
  }
```

`js/app.js:9`: `import { SoundBoard, LEVELS, DEFAULT_LEVELS, EVENT_GAP, PHASE_FADE } from './audio.js';`

`js/app.js:642-644` ersetzen:

```js
  const amb = AMBIENT_LAYERS[step.phase];
  const fade = PHASE_FADE[step.phase];
  audio.atmo(amb.atmo, { fade });
  audio.layers(amb.layers, { fade });
```

- [ ] **Step 4: Grün**

Run: `node --test tests/audio.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add js/audio.js js/app.js tests/audio.test.js
git commit -m "Audio: Atmo-Überblendung an den Bildwechsel gekoppelt (Nacht 3,5 s, Tag 5 s)"
```

**Behebt:** FOLEY-10

---

### Task 7.5: Puffer-Cache mit Byte-Budget (LRU), Dekodieren mit Callback-Fallback

**Files:**
- Modify: `js/audio.js` (`load` aus Task 7.3, Konstruktor, neue Funktionen `decode`, `bufferBytes`, Methoden `evict`, `pinned`; in `play` die Zeile `const node = { src, gain };`)
- Test: `tests/audio.test.js`

**Interfaces:**
- Consumes: `LoopSlot.node.name`, `LoopSlot.fading` (Task 7.3)
- Produces: `BUFFER_BUDGET` (export, Bytes), `bufferBytes(buf)`, `decode(ctx, data) → Promise<AudioBuffer>` (export). `SoundBoard.budget`, `SoundBoard.bytes`, `SoundBoard.keep` (Set der vorgemerkten Namen, wird in Task 7.6 gefüllt). Rollen-Knoten `this.fx = { src, gain, name }`.

- [ ] **Step 1: Fehlschlagende Tests** (Import um `BUFFER_BUDGET, bufferBytes, decode` erweitern)

```js
test('Puffer-Cache: älteste Einmal-Sounds fliegen über dem Budget raus, laufende Schleifen bleiben', async () => {
  const one = { duration: 1 }; // 8000 Samples × 1 Kanal × 4 Bytes = 32000 Bytes
  installFakeAudio({ a: one, b: one, c: one, d: one });
  const board = new SoundBoard();
  await board.unlock();
  board.budget = 3 * 32000;
  await board.atmo('a');
  await board.load('b');
  await board.load('c');
  await board.load('d');
  assert.deepEqual([...board.buffers.keys()].sort(), ['a', 'c', 'd']);
  assert.equal(board.bytes, 3 * 32000);
  assert.ok(BUFFER_BUDGET >= 32 * 1024 * 1024 && BUFFER_BUDGET <= 80 * 1024 * 1024);
  assert.equal(bufferBytes(new FakeBuffer({ duration: 2, channels: 2 })), 2 * 8000 * 2 * 4);
  board.stopAtmo();
});

test('decode: funktioniert auch mit Callback-Schnittstelle (altes Safari)', async () => {
  const ctx = { decodeAudioData(data, ok) { setImmediate(() => ok(`dekodiert:${data}`)); } };
  assert.equal(await decode(ctx, 'x'), 'dekodiert:x');
});
```

- [ ] **Step 2: Laufen lassen**

Run: `node --test tests/audio.test.js`
Expected: FAIL (`BUFFER_BUDGET`/`decode` nicht exportiert).

- [ ] **Step 3: Implementieren**

Bei den Konstanten:

```js
export const BUFFER_BUDGET = 64 * 1024 * 1024; // Bytes dekodiertes PCM; darüber werden die ältesten Einmal-Sounds verworfen
export const bufferBytes = (b) => b.length * b.numberOfChannels * 4;

// decodeAudioData mit Callback-Fallback: ältere Safari (webkitAudioContext) liefern kein Promise.
export function decode(ctx, data) {
  return new Promise((resolve, reject) => {
    const p = ctx.decodeAudioData(data, resolve, reject);
    if (p && typeof p.then === 'function') p.then(resolve, reject);
  });
}
```

Im Konstruktor nach `this.failedAt = new Map();`:

```js
    this.budget = BUFFER_BUDGET;
    this.bytes = 0; // belegte Bytes aller dekodierten Puffer
    this.keep = new Set(); // vorgemerkte Namen (Vorladen), werden nicht verworfen
```

`load` ersetzen (die Einträge sind jetzt `{ bytes, promise }`):

```js
  load(name) {
    const hit = this.buffers.get(name);
    if (hit) { // zuletzt benutzt: ans Ende der Reihenfolge
      this.buffers.delete(name);
      this.buffers.set(name, hit);
      return hit.promise;
    }
    const failed = this.failedAt.get(name);
    if (failed !== undefined && this.clock() - failed < RETRY_MISSING) return Promise.resolve(null);
    const entry = { bytes: 0, promise: null };
    entry.promise = fetch(`${this.base}${name}.mp3`)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.arrayBuffer();
      })
      .then((data) => decode(this.ctx, data))
      .then((buf) => {
        if (this.buffers.get(name) === entry) {
          entry.bytes = bufferBytes(buf);
          this.bytes += entry.bytes;
          this.evict();
        }
        return buf;
      })
      .catch(() => {
        if (this.buffers.get(name) === entry) this.buffers.delete(name);
        this.failedAt.set(name, this.clock()); // erst nach RETRY_MISSING erneut versuchen
        return null;
      });
    this.buffers.set(name, entry);
    return entry.promise;
  }

  // Wirft die am längsten nicht benutzten Puffer weg, bis das Budget passt. Laufende und vorgemerkte bleiben.
  evict() {
    if (this.bytes <= this.budget) return;
    const keep = this.pinned();
    for (const [name, e] of this.buffers) {
      if (this.bytes <= this.budget) break;
      if (!e.bytes || keep.has(name)) continue;
      this.buffers.delete(name);
      this.bytes -= e.bytes;
    }
  }

  pinned() {
    const slots = [this.atmoSlot, ...this.layerSlots, this.bedSlot];
    const names = slots.flatMap((s) => [s.name, s.fading?.name]);
    if (this.fx) names.push(this.fx.name);
    return new Set([...names, ...this.keep].filter(Boolean));
  }
```

In `play()` die Zeile `const node = { src, gain };` ersetzen durch `const node = { src, gain, name };`.

- [ ] **Step 4: Grün**

Run: `node --test tests/audio.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add js/audio.js tests/audio.test.js
git commit -m "Audio: Puffer-Cache mit 64-MB-Budget (LRU), Dekodieren auch über Callbacks"
```

**Behebt:** AUDIO-FB-03, ANIM-07, FOLEY-15, AUDIO-FB-16

---

### Task 7.6: Vorladen des nächsten Schritts, Rollen-Sound zuerst dekodieren

**Files:**
- Modify: `js/audio.js` (`play` komplett, neue Methode `preload`, `LoopSlot.set` vor `b.load`, Konstruktor)
- Modify (fremde Spur UI, Grund: nur die App kennt den nächsten Schritt): `js/app.js:3-5` (Imports), `js/app.js:647` (nach `playSound`), `js/app.js:883` (`startGame`), neue Funktion `upcomingSounds`
- Test: `tests/audio.test.js`

**Interfaces:**
- Consumes: `SoundBoard.keep` (Task 7.5)
- Produces: `SoundBoard.preload(names) → Promise` (Namen oder Varianten-Listen, `null` erlaubt). `SoundBoard.fxLoading` (Promise, erfüllt, sobald der laufende Rollen-Sound geladen ist). In app.js `upcomingSounds(g) → Array` (wird in Task 7.28 ersetzt).

- [ ] **Step 1: Fehlschlagende Tests**

```js
test('Rollen-Sound wird vor den Schleifen geladen', async () => {
  const fake = installFakeAudio({ nacht: { duration: 4 }, 'atmo-nacht': { duration: 30 } });
  const b = new SoundBoard();
  await b.unlock();
  const release = fake.hold('nacht');
  const playing = b.play('nacht');
  const atmo = b.atmo('atmo-nacht');
  await flush();
  assert.deepEqual(fake.fetched, ['nacht']);
  release();
  await playing;
  await atmo;
  assert.deepEqual(fake.fetched, ['nacht', 'atmo-nacht']);
  b.stopAtmo();
});

test('preload lädt nacheinander, ohne Doppel, und merkt die Namen vor', async () => {
  const fake = installFakeAudio({ a: { duration: 1 }, b: { duration: 1 }, c: { duration: 1 } });
  const board = new SoundBoard();
  await board.unlock();
  await board.preload([['a', 'b'], 'c', null, 'a']);
  assert.deepEqual(fake.fetched, ['a', 'b', 'c']);
  assert.deepEqual([...board.keep], ['a', 'b', 'c']);
});
```

- [ ] **Step 2: Laufen lassen**

Run: `node --test tests/audio.test.js`
Expected: FAIL. `fetched` ist `['nacht', 'atmo-nacht']`, schon bevor `nacht` freigegeben ist, und `board.preload` gibt es nicht.

- [ ] **Step 3: Implementieren**

Im Konstruktor:

```js
    this.fxLoading = Promise.resolve(); // erfüllt, sobald der laufende Rollen-Sound geladen ist
    this.preloadJob = 0;
```

`play` vollständig ersetzen:

```js
  async play(sound, opts = {}) {
    if (!this.ctx || !sound) return false;
    this.previewGen++;
    this.stopFx();
    const gen = this.fxGen;
    const name = this.pick(sound);
    let ready;
    this.fxLoading = new Promise((r) => { ready = r; }); // Schleifen und Vorladen warten, bis der Rollen-Sound dekodiert ist
    try {
      await this.resume();
      if (this.ctx.state !== 'running') { this.lastFail = 'blocked'; return false; } // Browser sperrt den Ton weiterhin
      if (gen !== this.fxGen) return false;
      const buf = await this.load(name);
      if (!buf && gen === this.fxGen) this.lastFail = 'missing';
      if (!buf || gen !== this.fxGen) return false; // fehlt oder inzwischen überholt
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const gain = this.ctx.createGain();
      src.connect(gain).connect(this.bus.fx);
      const node = { src, gain, name };
      src.onended = () => {
        if (this.fx !== node) return;
        this.fx = null;
        this.fxEnd = this.ctx.currentTime;
        this.setDuck(false);
        this.onPlaying?.(false);
      };
      this.stopPreview();
      this.setDuck(true);
      src.start();
      this.fx = node;
      this.lastFail = null;
      this.onPlaying?.(true);
      return true;
    } finally {
      ready();
    }
  }

  // Lädt und dekodiert Sounds im Voraus: nacheinander (nie mehrere Dekodierungen gleichzeitig)
  // und erst, wenn der laufende Rollen-Sound geladen ist. names: Namen oder Varianten-Listen.
  preload(names = []) {
    const list = [...new Set(names.flat().filter(Boolean))];
    this.keep = new Set(list);
    const job = ++this.preloadJob;
    const run = async () => {
      for (const n of list) {
        if (job !== this.preloadJob || !this.ctx) return;
        await this.fxLoading;
        await this.load(n);
      }
    };
    return run();
  }
```

In `LoopSlot.set` die Zeile `const buf = await b.load(name);` ersetzen durch:

```js
    await b.fxLoading; // der Rollen-Sound wird zuerst dekodiert
    if (req !== this.req) return;
    const buf = await b.load(name);
```

Die Imports in `js/app.js` bleiben unverändert (`peekNext`, `soundFor` und `AMBIENT_LAYERS` sind schon importiert). Vor `let lastKey = null;` (Zeile 549) einfügen:

```js
// Sounds, die als Nächstes gebraucht werden: alle Fassungen des nächsten Schritts, sein Bett und die Schleifen seiner Phase.
function upcomingSounds(g) {
  const n = peekNext(g);
  const amb = AMBIENT_LAYERS[n.phase];
  return [n.sound, n.bed, amb.atmo, ...amb.layers.map((l) => l.name)];
}
```

`js/app.js:647` ersetzen:

```js
  if (autoplay && !step.optional) playSound(step.sound);
  audio.preload(upcomingSounds(game)); // beim nächsten Tippen nichts mehr dekodieren (kein Ruckler im Funken-Effekt)
```

`js/app.js:883` (erste Zeile in `startGame`) ersetzen:

```js
  // sofort in der Geste entsperren (iOS), dann die erste Nacht im Leerlauf vorladen
  const night = AMBIENT_LAYERS.night;
  audio.unlock().then(() => audio.preload([soundFor('nacht'), night.atmo, ...night.layers.map((l) => l.name)])).catch(() => {});
```

- [ ] **Step 4: Grün und Rauchtest**

Run: `node --test tests/*.test.js`
Expected: PASS
Run: `python3 -m http.server 8080 & sleep 1; node tests/e2e/smoke.cjs http://localhost:8080/; kill %1`
Expected: `smoke` ohne Fehler.

- [ ] **Step 5: Commit**

```bash
git add js/audio.js js/app.js tests/audio.test.js
git commit -m "Audio: nächsten Schritt vorladen, Rollen-Sound vor den Schleifen dekodieren"
```

**Behebt:** AUDIO-FB-04, FOLEY-12, ANIM-13

---

### Task 7.7: „Nochmal“ spielt denselben Sound

**Files:**
- Modify: `js/audio.js` (`play`: Signatur und Namenswahl)
- Modify (fremde Spur UI, Grund: Knopf-Handler): `js/app.js:393-395` (`playSound`), `js/app.js:918-923` (`doRepeat`)
- Test: `tests/audio.test.js`

**Interfaces:**
- Produces: `play(sound, { again = false, ...opts })`. Mit `again` und einer Varianten-Liste kommt die zuletzt gewählte Fassung. `playSound(name, opts)` in app.js reicht `opts` durch.

- [ ] **Step 1: Fehlschlagender Test**

```js
test('Nochmal spielt dieselbe Fassung, Weiter wählt eine andere', async () => {
  const one = { duration: 1 };
  const fake = installFakeAudio({ a: one, b: one, c: one });
  const board = new SoundBoard();
  await board.unlock();
  const pool = ['a', 'b', 'c'];
  await board.play(pool);
  const first = board.fx.name;
  for (let i = 0; i < 5; i++) { await board.play(pool, { again: true }); assert.equal(board.fx.name, first); }
  await board.play(pool);
  assert.notEqual(board.fx.name, first);
  assert.ok(fake.fetched.length >= 2);
});
```

- [ ] **Step 2: Laufen lassen**

Run: `node --test tests/audio.test.js`
Expected: FAIL. Die zweite Wiedergabe hat einen anderen Namen.

- [ ] **Step 3: Implementieren**

In `play` die Zeilen

```js
  async play(sound, opts = {}) {
```
und
```js
    const name = this.pick(sound);
```

ersetzen durch

```js
  async play(sound, { again = false, ...opts } = {}) {
```
und
```js
    const key = Array.isArray(sound) ? sound.join('|') : null;
    // „Nochmal“: dieselbe Fassung wie zuletzt; sonst eine neue, nie zweimal hintereinander dieselbe
    const name = again && key && this.lastVariant.has(key) ? this.lastVariant.get(key) : this.pick(sound);
```

`js/app.js:393-395`:

```js
async function playSound(name, opts = {}) {
  const my = ++soundGen;
  const ok = await audio.play(name, opts);
```

`js/app.js:918-923`:

```js
const doRepeat = () => {
  audio.resume();
  if (game.ended) return playSound(winnerOf(game).sound);
  const step = currentStep(game);
  if (step.sound) playSound(step.sound, { again: true }); // dieselbe Fassung, wie die Hilfe verspricht
};
```

- [ ] **Step 4: Grün**

Run: `node --test tests/audio.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add js/audio.js js/app.js tests/audio.test.js
git commit -m "Audio: Nochmal spielt dieselbe Fassung"
```

**Behebt:** AUDIO-FB-11

---

### Task 7.8: Ducking je Ebene, Freigabe ab dem Ausklang

**Files:**
- Modify: `js/audio.js` (Konstante `DUCK`, neue Funktion `tailOf`, `unlock` Signalweg, `play`, `stopFx`, `setDuck` entfällt, neue Methoden `duckFor`, `unduck`, Konstruktor `this.duck` → `this.duckNodes`)
- Modify (fremde Spur UI, Grund: Fall-Knöpfe und Menü sind Knopf-Stinger): `js/app.js:455` (`renderCases`), `js/app.js:777` (Menü-Sounds)
- Test: `tests/audio.test.js`

**Interfaces:**
- Produces: `DUCK = { stinger: {...}, button: {...} }` (export). `tailOf(buffer) → s` (export). `play(sound, { profile: 'stinger' | 'button' })`. `SoundBoard.duckNodes = { bed, atmo, ev }`. `onPlaying(false)` kommt jetzt am Ausklang (Erzähler darf weitersprechen).

- [ ] **Step 1: Fehlschlagende Tests** (Import um `DUCK, tailOf` erweitern)

```js
test('tailOf findet das Ende des Hörbaren', () => {
  assert.equal(tailOf(new FakeBuffer({ duration: 6, tail: 2.5 })), 2.5);
  assert.equal(tailOf(new FakeBuffer({ duration: 3 })), 3);
});

test('Ducking je Ebene: fertig zum Hit, zurück ab dem Ausklang', async () => {
  installFakeAudio({ werwolf: { duration: 6, tail: 2 } });
  const b = new SoundBoard();
  await b.unlock();
  await b.play('werwolf');
  const d = b.duckNodes;
  const p = DUCK.stinger;
  assert.ok(Math.abs(d.bed.gain.at(p.attack) - p.bed) < 1e-6);
  assert.ok(Math.abs(d.atmo.gain.at(1.5) - p.atmo) < 1e-6);
  assert.ok(Math.abs(d.ev.gain.at(2) - p.ev) < 1e-6);
  assert.equal(d.bed.gain.at(2 + p.release), 1);
});

test('Knopf-Stinger duckt schneller und flacher', async () => {
  installFakeAudio({ jaeger: { duration: 3, tail: 1 } });
  const b = new SoundBoard();
  await b.unlock();
  await b.play('jaeger', { profile: 'button' });
  assert.ok(Math.abs(b.duckNodes.bed.gain.at(DUCK.button.attack) - DUCK.button.bed) < 1e-6);
});

test('Rollen-Ebene auf 0: kein Ducking', async () => {
  installFakeAudio({ werwolf: { duration: 6, tail: 2 } });
  const b = new SoundBoard();
  await b.unlock();
  b.setLevel('fx', 0);
  await b.play('werwolf');
  assert.equal(b.duckNodes.bed.gain.at(1), 1);
});

test('„Sound läuft“ endet am Ausklang, nicht erst am Dateiende', async () => {
  installFakeAudio({ werwolf: { duration: 6, tail: 2 } });
  const b = new SoundBoard();
  await b.unlock();
  const seen = [];
  b.onPlaying = (on) => seen.push(on);
  await b.play('werwolf');
  mock.timers.tick(2000);
  assert.deepEqual(seen, [true, false]);
});
```

- [ ] **Step 2: Laufen lassen**

Run: `node --test tests/audio.test.js`
Expected: FAIL (`DUCK`/`tailOf` fehlen, `duckNodes` ist undefined).

- [ ] **Step 3: Implementieren**

Konstante `DUCK = 0.35` ersetzen durch:

```js
// Absenkung je Ebene, solange ein Rollen-Sound läuft (Faktor), Anlauf bis zum Hit und Rückkehr in s.
export const DUCK = {
  stinger: { bed: 0.4, atmo: 0.56, ev: 0.32, attack: 0.2, release: 2.5 }, // Musik −8 dB, Atmo −5 dB, Umgebung −10 dB
  button: { bed: 0.5, atmo: 0.63, ev: 0.32, attack: 0.05, release: 2 }, // Musik −6 dB, Atmo −4 dB, Umgebung −10 dB
};
const DUCKED = ['bed', 'atmo', 'ev'];
const SILENCE = 10 ** (-50 / 20); // −50 dBFS: darunter zählt ein Sample als Ausklang

// Zeitpunkt (s), ab dem ein Puffer nur noch Ausklang unter −50 dBFS enthält. Sucht von hinten, also schnell.
export function tailOf(buf) {
  let last = -1;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = d.length - 1; i > last; i--) if (Math.abs(d[i]) > SILENCE) { last = i; break; }
  }
  return last < 0 ? buf.duration : Math.min(buf.duration, (last + 1) / buf.sampleRate);
}
```

Kommentar oben im Datei-Kopf (Zeilen 4-9) ersetzen:

```js
// Signalweg (vier Ebenen mit eigenem Regler):
//   Rollen-Sound → fx ───────────────────────────────┐
//   Atmo-Schleife → atmo → duckAtmo ┐                 │
//   Bett/Musik → bed → duckBed ─────┼────────────────┴→ master → Ausgang
//   Umgebungs-Ereignis → ev → duckEv ┘
// Die duck-Knoten senken Musik, Atmo und Umgebung je Ebene ab, solange ein Rollen-Sound läuft.
```

Im Konstruktor `this.duck = null;` ersetzen durch `this.duckNodes = {};`.

In `unlock()` die Zeilen ab `this.duck = this.ctx.createGain();` bis zum Ende der `for`-Schleife ersetzen:

```js
      for (const k of LEVELS) {
        const g = this.ctx.createGain();
        g.gain.value = this.levels[k];
        if (k === 'fx') g.connect(this.master);
        else {
          const d = this.ctx.createGain();
          d.connect(this.master);
          g.connect(d);
          this.duckNodes[k] = d;
        }
        this.bus[k] = g;
      }
```

`setDuck` löschen und stattdessen einfügen:

```js
  // Senkt Musik, Atmo und Umgebung ab: fertig zum Hit (attack), zurück ab dem Ausklang (start + tail).
  duckFor(p, start, tail) {
    const t = this.ctx.currentTime;
    for (const k of DUCKED) {
      const g = this.duckNodes[k].gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(p[k], t + p.attack);
      const back = Math.max(t + p.attack, start + tail);
      g.setValueAtTime(p[k], back);
      g.linearRampToValueAtTime(1, back + p.release);
    }
  }

  unduck(release = DUCK.stinger.release) {
    if (!this.duckNodes.bed) return;
    const t = this.ctx.currentTime;
    for (const k of DUCKED) {
      const g = this.duckNodes[k].gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(1, t + release);
    }
  }
```

In `play` die Signatur auf `async play(sound, { again = false, profile = 'stinger' } = {}) {` ändern und den Block von `const node = { src, gain, name };` bis `this.onPlaying?.(true);` ersetzen:

```js
      const node = { src, gain, name, endTimer: null };
      const tail = tailOf(buf);
      src.onended = () => {
        if (this.fx !== node) return;
        clearTimeout(node.endTimer);
        this.fx = null;
        this.fxEnd = this.ctx.currentTime;
        this.onPlaying?.(false);
      };
      this.stopPreview();
      if (this.levels.fx > 0) this.duckFor(DUCK[profile] ?? DUCK.stinger, this.ctx.currentTime, tail);
      src.start();
      this.fx = node;
      this.lastFail = null;
      this.onPlaying?.(true);
      // Ausklang erreicht: der Erzähler darf weitersprechen (Rest der Datei ist nur noch Hall)
      node.endTimer = setTimeout(() => { if (this.fx === node) this.onPlaying?.(false); }, tail * 1000);
```

`stopFx` ersetzen:

```js
  // Beendet den laufenden Effekt und verwirft noch ladende Effekt-Anfragen.
  // Weich ausblenden statt hart abschneiden, damit kein Knacken entsteht.
  stopFx() {
    this.fxGen++;
    const node = this.fx;
    this.fx = null;
    if (!node) return;
    clearTimeout(node.endTimer);
    this.fadeNode(node, FX_FADE);
    this.fxEnd = this.ctx.currentTime;
    this.unduck();
    this.onPlaying?.(false);
  }
```

`js/app.js:455`: `await playSound(c.sound, { profile: 'button' });`
`js/app.js:777`: `audio.play(s.sound, { profile: 'button' }); // Menü-Klicks lassen die Stumm-Anzeige des Schritts unberührt`

- [ ] **Step 4: Grün**

Run: `node --test tests/*.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add js/audio.js js/app.js tests/audio.test.js
git commit -m "Audio: Ducking je Ebene, Rückkehr ab dem Ausklang, kein Ducking bei Rollen-Ebene 0"
```

**Behebt:** FOLEY-09, AUDIO-FB-15 (Teil Ducking)

---

### Task 7.9: Hintergrund (`visibilitychange`) und Unterbrechung (`statechange`)

**Files:**
- Modify: `js/audio.js` (Konstante `BACKGROUND_GRACE`, Konstruktor, `unlock`, `ramp`, `playEvent`, neue Methoden `background`, `sleep`, `slots`, `masterGain`)
- Modify (fremde Spur UI, Grund: Sichtbarkeit und Hinweis-Text leben in der App): `js/app.js:109-121`, `js/app.js:379` (nach `audio.onPlaying`)
- Test: `tests/audio.test.js`

**Interfaces:**
- Produces: `BACKGROUND_GRACE = 30` (export). `background(hidden: boolean)`. `SoundBoard.hidden`, `SoundBoard.grace` (s, für E2E änderbar), `onState(state)`-Rückruf. `masterGain()` (Task 7.11 erweitert ihn). `ramp(node, v, secs = 0.05)`.

- [ ] **Step 1: Fehlschlagende Tests** (Import um `BACKGROUND_GRACE` erweitern)

```js
test('Hintergrund: keine Ereignisse, nach der Gnadenfrist ausblenden und pausieren, zurück wieder an', async () => {
  const fake = installFakeAudio({ 'ev-eule-1': { duration: 3 } });
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  b.ambience(['ev-eule-1'], [6, 18]);
  b.background(true);
  assert.equal(b.eventTimer, null);
  await b.playEvent();
  assert.equal(ctx.started.filter((s) => s.name === 'ev-eule-1').length, 0);
  mock.timers.tick(BACKGROUND_GRACE * 1000);
  assert.ok(b.master.gain.at(1) < 1e-6);
  mock.timers.tick(1100);
  await flush();
  assert.equal(ctx.state, 'suspended');
  b.background(false);
  await flush();
  assert.equal(ctx.state, 'running');
  assert.ok(Math.abs(b.master.gain.at(1) - b.masterGain()) < 1e-6);
  assert.notEqual(b.eventTimer, null);
  b.stopAtmo();
});

test('Zustandswechsel des Kontexts wird gemeldet (Anruf, Unterbrechung)', async () => {
  const fake = installFakeAudio({});
  const b = new SoundBoard();
  await b.unlock();
  const states = [];
  b.onState = (s) => states.push(s);
  await fake.ctxs[0].suspend();
  await fake.ctxs[0].resume();
  assert.deepEqual(states, ['suspended', 'running']);
});
```

- [ ] **Step 2: Laufen lassen**

Run: `node --test tests/audio.test.js`
Expected: FAIL (`background` fehlt).

- [ ] **Step 3: Implementieren**

Konstante:

```js
export const BACKGROUND_GRACE = 30; // s im Hintergrund, bevor der Ton ausblendet und pausiert (kurzer App-Wechsel bleibt hörbar)
```

Konstruktor:

```js
    this.hidden = false;
    this.asleep = false;
    this.grace = BACKGROUND_GRACE;
    this.onState = null; // Rückmeldung: Zustand des AudioContext ('running', 'suspended', 'interrupted')
```

In `unlock()` direkt nach `this.ctx = new AC();`:

```js
      this.ctx.addEventListener?.('statechange', () => this.onState?.(this.ctx.state));
```

und `this.master.gain.value = this.volume;` ersetzen durch `this.master.gain.value = this.masterGain();`.

`setVolume` und `ramp` ersetzen, `masterGain` und `slots` ergänzen:

```js
  masterGain() {
    return this.volume;
  }

  setVolume(v) {
    this.volume = v;
    this.ramp(this.master, this.masterGain());
  }

  // Kurze Rampe statt Sprung: Regler-Bewegungen knacken nicht.
  ramp(node, v, secs = 0.05) {
    if (!node) return;
    const t = this.ctx.currentTime;
    node.gain.cancelScheduledValues(t);
    node.gain.setValueAtTime(node.gain.value, t);
    node.gain.linearRampToValueAtTime(v, t + secs);
  }

  slots() {
    return [this.atmoSlot, ...this.layerSlots, this.bedSlot];
  }

  // App im Hintergrund: sofort keine neuen Ereignisse; nach der Gnadenfrist ausblenden und pausieren.
  // Zurück im Vordergrund: fortsetzen, einblenden, Ereignisse und Wind-Wellen wieder an. Nichts wird nachgeholt.
  background(hidden) {
    this.hidden = hidden;
    clearTimeout(this.graceTimer);
    clearTimeout(this.sleepTimer);
    if (!this.ctx) return;
    if (hidden) {
      clearTimeout(this.eventTimer);
      this.eventTimer = null;
      this.graceTimer = setTimeout(() => this.sleep(), this.grace * 1000);
      return;
    }
    if (this.asleep) {
      this.asleep = false;
      this.ctx.resume().catch(() => {});
      this.ramp(this.master, this.masterGain(), 1);
      for (const s of this.slots()) s.startSwell();
    }
    if (this.events.length && !this.eventTimer) this.scheduleEvent();
  }

  sleep() {
    this.asleep = true;
    for (const s of this.slots()) clearTimeout(s.swellTimer);
    this.ramp(this.master, 0, 1);
    this.sleepTimer = setTimeout(() => { if (this.asleep) this.ctx.suspend().catch(() => {}); }, 1100);
  }
```

In `playEvent` die erste Zeile ersetzen:

```js
    if (!this.ctx || this.hidden || this.ctx.state !== 'running' || this.fx || this.previewNode) return; // nie im Hintergrund, nie über einen Rollen-Sound
```

`js/app.js:109-121` ersetzen:

```js
document.addEventListener('visibilitychange', () => {
  audio.background(document.hidden); // im Hintergrund: keine Ereignisse, nach 30 s Ton pausieren
  // Pausen (App im Hintergrund) zählen nicht zur Spielzeit
  // (nur, solange der Spielstand noch gespeichert ist: ein woanders verworfenes Spiel nicht wieder anlegen)
  let stored = false;
  try { stored = !!localStorage.getItem(KEY); } catch { /* gesperrt */ }
  if (game && !game.ended && game.chronicle && stored) {
    game = { ...game, chronicle: (document.hidden ? leaveApp : returnApp)(game.chronicle, Date.now()) };
    saveGame();
  }
  if (document.visibilityState !== 'visible') return;
  audio.resume();
  if (game && playActive()) keepAwake();
});
```

Nach `audio.onPlaying = …` (Zeile 379) einfügen:

```js
// Anruf oder Unterbrechung: sichtbar machen, dass der Ton pausiert. Jede Berührung setzt ihn fort (pointerdown → resume).
let pausedHint = false;
audio.onState = (state) => {
  if (!game || !playActive() || audio.hidden) return;
  const paused = state !== 'running';
  if (paused) {
    $('step-muted').hidden = false;
    $('step-muted').replaceChildren(artText('i-muted', 'Ton pausiert, tippe irgendwo zum Fortsetzen'));
  } else if (pausedHint) $('step-muted').hidden = true;
  pausedHint = paused;
};
```

- [ ] **Step 4: Grün**

Run: `node --test tests/*.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add js/audio.js js/app.js tests/audio.test.js
git commit -m "Audio: im Hintergrund keine Ereignisse, nach 30 s pausieren; Hinweis bei Unterbrechung"
```

**Behebt:** AUDIO-FB-07, AUDIO-FB-08, ANIM-12

---

### Task 7.10: iOS-Stummschalter: `audioSession.type = 'playback'` und Hinweis

**Files:**
- Modify: `js/audio.js` (`unlock`, Anfang)
- Modify (fremde Spur UI, Grund: Hinweistext): `index.html:101` (nach dem Testton-Knopf), `index.html:367` (Hilfe-Liste)
- Test: `tests/audio.test.js`

**Interfaces:**
- Produces: In `unlock()` wird `navigator.audioSession.type` auf `'playback'` gesetzt, wo vorhanden (Safari 17+).

- [ ] **Step 1: Fehlschlagender Test**

```js
test('iOS: Audio-Sitzung auf „playback“, damit der Stummschalter Web Audio nicht stummschaltet', async () => {
  installFakeAudio({});
  const before = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const session = { type: 'auto' };
  Object.defineProperty(globalThis, 'navigator', { value: { audioSession: session }, configurable: true });
  try {
    await new SoundBoard().unlock();
    assert.equal(session.type, 'playback');
  } finally {
    if (before) Object.defineProperty(globalThis, 'navigator', before);
  }
});
```

- [ ] **Step 2: Laufen lassen**

Run: `node --test tests/audio.test.js`
Expected: FAIL mit `'auto' !== 'playback'`.

- [ ] **Step 3: Implementieren**

Am Anfang von `unlock()`:

```js
    // iOS: In der Kategorie „playback“ spielt Web Audio auch bei eingeschaltetem Stummschalter (Safari 17+).
    const session = globalThis.navigator?.audioSession;
    if (session && session.type !== 'playback') {
      try { session.type = 'playback'; } catch { /* nicht änderbar */ }
    }
```

`index.html`: direkt nach dem Testton-Knopf (Zeile 101):

```html
        <p class="note">Kein Ton? Am iPhone den Stummschalter an der Seite prüfen.</p>
```

In der Hilfe-Liste nach Zeile 367:

```html
      <li><b>Kein Ton am iPhone?</b> Stummschalter an der Seite prüfen und die Lautstärke-Tasten drücken.</li>
```

- [ ] **Step 4: Grün**

Run: `node --test tests/*.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add js/audio.js index.html tests/audio.test.js
git commit -m "Audio: iOS-Audio-Sitzung auf playback, Hinweis zum Stummschalter"
```

**Behebt:** AUDIO-FB-02

---

### Task 7.11: Ohne-Ton-Modus, Stumm-Schalter, hörgerechte Regler

**Files:**
- Modify: `js/audio.js` (neue Funktion `gainFor`, `masterGain`, `setLevel`, `unlock` Pegel, neue Methode `setSilent`, `play`, `LoopSlot.set`, `playEvent`)
- Modify (fremde Spur UI, Grund: Schalter, Knopf, Taste und Speicherung): `index.html:107` (Einrichtung), `index.html:251` (Schnellaktionen), `js/app.js:67-82` (`loadSetup`/`saveSetup`), `js/app.js:386-400` (`mutedText`, `playSound`), `js/app.js:963-970` (Taste `T`), Init nach `js/app.js:986`
- Test: `tests/audio.test.js`

**Interfaces:**
- Produces: `gainFor(v) = v²` (export). `SoundBoard.silent`, `setSilent(on)`. `play()` liefert im Ohne-Ton-Modus sofort `false` mit `lastFail = 'silent'` und lädt nichts. Setup-Feld `silent` in `werwolf-setup`.

- [ ] **Step 1: Fehlschlagende Tests** (Import um `gainFor` erweitern)

```js
test('Ohne Ton: nichts wird geladen; wieder an: Schleifen kommen zurück', async () => {
  const fake = installFakeAudio({ nacht: { duration: 3 }, a: { duration: 30 } });
  const b = new SoundBoard();
  await b.unlock();
  b.setSilent(true);
  assert.equal(await b.play('nacht'), false);
  assert.equal(b.lastFail, 'silent');
  await b.atmo('a');
  assert.deepEqual(fake.fetched, []);
  assert.equal(b.master.gain.at(1), 0);
  b.setSilent(false);
  await flush();
  assert.deepEqual(fake.fetched, ['a']);
  b.stopAtmo();
});

test('Regler wirken hörgerecht (quadratisch)', async () => {
  installFakeAudio({});
  assert.equal(gainFor(0.5), 0.25);
  assert.equal(gainFor(1), 1);
  const b = new SoundBoard();
  await b.unlock();
  b.setVolume(0.5);
  assert.ok(Math.abs(b.master.gain.at(0.05) - 0.25) < 1e-9);
  b.setLevel('atmo', 0.5);
  assert.ok(Math.abs(b.bus.atmo.gain.at(0.05) - 0.25) < 1e-9);
});
```

- [ ] **Step 2: Laufen lassen**

Run: `node --test tests/audio.test.js`
Expected: FAIL (`setSilent`/`gainFor` fehlen).

- [ ] **Step 3: Implementieren** (`js/audio.js`)

```js
// Regler 0…1 → Verstärkung. Quadratisch, damit die untere Reglerhälfte nicht fast den ganzen leisen Bereich abdeckt.
export const gainFor = (v) => v * v;
```

Konstruktor: `this.silent = false; // „Ohne Ton spielen“: nichts laden, nichts abspielen`

`masterGain` und `setLevel` ersetzen, `setSilent` ergänzen:

```js
  masterGain() {
    return this.silent ? 0 : gainFor(this.volume);
  }

  // Lautstärke einer Ebene: 'fx' Rollen-Sounds, 'atmo' Atmosphäre, 'bed' Musik, 'ev' Umgebung.
  setLevel(kind, v) {
    if (!LEVELS.includes(kind)) return;
    this.levels[kind] = v;
    this.ramp(this.bus[kind], gainFor(v));
  }

  // Ohne-Ton-Modus: Ausgabe aus, laufende Schleifen stoppen, nichts mehr laden. Aus: Schleifen der Szene wieder laden.
  setSilent(on) {
    this.silent = on;
    this.ramp(this.master, this.masterGain());
    if (!this.ctx) return;
    if (on) {
      this.stopFx();
      this.stopPreview();
      for (const s of this.slots()) s.fadeOut();
      return;
    }
    for (const s of this.slots()) {
      const name = s.name;
      if (!name || s.node) continue;
      s.name = null;
      s.set(name, { level: s.level, swell: s.swell });
    }
  }
```

In `unlock()`: `g.gain.value = this.levels[k];` ersetzen durch `g.gain.value = gainFor(this.levels[k]);`.

In `play` nach `this.stopFx();` einfügen:

```js
    if (this.silent) { this.lastFail = 'silent'; return false; }
```

In `LoopSlot.set` die Zeile `if (!name) return;` (nach `this.fadeOut();`) ersetzen durch:

```js
    if (!name || b.silent) { if (back) this.kill(back, 0.3); return; } // Ohne Ton: Namen merken, nichts laden
```

In `playEvent` die erste Bedingung um `|| this.silent` erweitern.

`index.html` nach dem Schalter `#calldead-setup` (Zeile 107):

```html
        <label class="switch"><input id="silent-setup" type="checkbox" /> <span>Ohne Ton spielen<br><small class="note">Keine Sounds laden, nur Ablauf und Hinweise</small></span></label>
```

`index.html:251` (nach `#btn-skip`, im Raster der Schnellaktionen):

```html
        <button id="btn-mute" aria-pressed="false"><svg class="art" aria-hidden="true" focusable="false"><use href="icons/sprite.svg#i-muted"/></svg> <span>Ton aus</span></button>
```

`js/app.js` `loadSetup` (im zurückgegebenen Objekt nach `levels:`): `silent: s.silent === true,`. Im `catch`-Rückgabewert `silent: false` ergänzen. In `saveSetup` im JSON-Objekt `silent: audio.silent,` ergänzen.

`mutedText` und `playSound` ersetzen:

```js
function mutedText() {
  if (audio.volume === 0) return 'Lautstärke steht auf 0, im Menü lauter stellen';
  if (audio.levels.fx === 0) return 'Ebene „Rollen“ steht auf 0, im Menü lauter stellen';
  if (audio.lastFail === 'blocked') return 'Ton blockiert, tippe auf „Nochmal“';
  return 'Für diesen Schritt fehlt der Sound';
}

let soundGen = 0;
async function playSound(name, opts = {}) {
  const my = ++soundGen;
  const ok = await audio.play(name, opts);
  if (my !== soundGen) return false; // überholt
  const silent = !audio.silent && (!ok || audio.volume === 0 || audio.levels.fx === 0); // Ohne-Ton-Modus ist gewollt: kein Hinweis
  $('step-muted').hidden = !silent;
  if (silent) $('step-muted').replaceChildren(artText('i-muted', mutedText()));
  return ok;
}
```

Vor `// --- Ereignisse` einfügen:

```js
function setSilent(on) {
  audio.setSilent(on);
  $('silent-setup').checked = on;
  $('btn-mute').setAttribute('aria-pressed', String(on));
  $('btn-mute').querySelector('span').textContent = on ? 'Ton an' : 'Ton aus';
  if (on) $('step-muted').hidden = true;
  saveSetup();
}
$('silent-setup').addEventListener('change', (e) => setSilent(e.target.checked));
$('btn-mute').addEventListener('click', () => { audio.resume(); setSilent(!audio.silent); });
```

Im `keydown`-Handler vor `if (game.ended) return;`:

```js
  if (k === 't' || k === 'T') { e.preventDefault(); setSilent(!audio.silent); return; }
```

Nach `for (const k of LEVELS) setLevel(k, setup.levels[k]);` (Zeile 986): `setSilent(setup.silent);`

- [ ] **Step 4: Grün**

Run: `node --test tests/*.test.js`
Expected: PASS
Run: `python3 -m http.server 8080 & sleep 1; node tests/e2e/journeys.cjs http://localhost:8080/; kill %1`
Expected: alle Abläufe ok (D „fehlende Sounds“ zeigt weiter den Hinweis).

- [ ] **Step 5: Commit**

```bash
git add js/audio.js js/app.js index.html tests/audio.test.js
git commit -m "Audio: Ohne-Ton-Modus mit Schalter und Taste T, Regler hörgerecht, Hinweis bei Rollen-Ebene 0"
```

**Behebt:** AUDIO-FB-10, AUDIO-FB-15

---

### Task 7.12: Testton auf Referenzpegel

**Files:**
- Modify: `js/audio.js` (Konstante `TEST_TONE`)
- Modify (fremde Spur UI, Grund: `previewSound`): `js/app.js:9` (Import), `js/app.js:845`
- Test: `tests/audio.test.js`

**Interfaces:**
- Produces: `TEST_TONE = 'nacht'` (export; Rollen-Sound auf Referenzpegel −16 LUFS)

- [ ] **Step 1: Fehlschlagender Test** (Import um `TEST_TONE` erweitern)

```js
test('Testton ist ein Rollen-Sound auf Referenzpegel, nicht die leise Seherin', () => {
  assert.equal(TEST_TONE, 'nacht');
  assert.ok(SOUND_NAMES.includes(TEST_TONE));
});
```

- [ ] **Step 2: Laufen lassen**

Run: `node --test tests/audio.test.js`
Expected: FAIL (`TEST_TONE` undefined).

- [ ] **Step 3: Implementieren**

`js/audio.js`: `export const TEST_TONE = 'nacht'; // Testton: Stinger auf −16 LUFS (Seherin ist bewusst 3,5 LU leiser)`
`js/app.js:9`: Import um `TEST_TONE` erweitern. `js/app.js:845`:

```js
  if (kind === 'fx') return step && !step.optional ? step.sound : TEST_TONE;
```

- [ ] **Step 4: Grün**

Run: `node --test tests/audio.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add js/audio.js js/app.js tests/audio.test.js
git commit -m "Audio: Testton auf Referenzpegel statt der leisen Seherin"
```

**Behebt:** AUDIO-FB-12, FOLEY-13

---

### Task 7.13: Audio-Protokoll und Playwright-Messung `tests/e2e/audio.cjs`

**Files:**
- Modify: `js/audio.js` (Konstruktor `this.log`, Methode `note`, Aufrufe in `LoopSlot.set`, `LoopSlot.revive`, `play`, `playEvent`, `preview`)
- Modify (fremde Spur UI, Grund: Zugriff für die Messung): `js/app.js:23` (nach `const audio = …`)
- Modify: `package.json` (Skript `e2e`)
- Create: `tests/e2e/audio.cjs`
- Test: `tests/audio.test.js`, `tests/e2e/audio.cjs`

**Interfaces:**
- Produces: `SoundBoard.log = [{ t, kind, name }]` (Ringpuffer, 200 Einträge; `kind` ∈ `loop`, `revive`, `fx`, `ev`, `preview`, `music`). `note(kind, name)`. Mit `?audiolog` in der URL liegt die Engine auf `window.__audio`.

- [ ] **Step 1: Fehlschlagender Unit-Test**

```js
test('Protokoll: Schleifen, Rollen-Sounds und Wiederbelebung werden mitgeschrieben', async () => {
  const fake = installFakeAudio({ a: { duration: 30 }, b: { duration: 30 }, nacht: { duration: 3 } });
  const board = new SoundBoard();
  await board.unlock();
  await board.atmo('a');
  await board.atmo('b');
  await board.atmo('a');
  await board.play('nacht');
  assert.deepEqual(board.log.map((e) => `${e.kind}:${e.name}`), ['loop:a', 'loop:b', 'revive:a', 'fx:nacht']);
  assert.equal(fake.ctxs.length, 1);
  board.stopAtmo();
});
```

- [ ] **Step 2: Laufen lassen**

Run: `node --test tests/audio.test.js`
Expected: FAIL (`board.log` undefined).

- [ ] **Step 3: Implementieren**

Konstruktor: `this.log = []; // die letzten 200 Klang-Ereignisse (Messung, Hörprobe)`

```js
  note(kind, name) {
    this.log.push({ t: this.ctx ? Number(this.ctx.currentTime.toFixed(3)) : 0, kind, name });
    if (this.log.length > 200) this.log.shift();
  }
```

Aufrufe einfügen: in `LoopSlot.set` direkt nach `src.start(0, …);` → `b.note('loop', name);`. Am Ende von `LoopSlot.revive` → `this.board.note('revive', node.name);`. In `play` nach `src.start();` → `this.note('fx', name);`. In `playEvent` nach `src.start();` → `this.note('ev', name);`. In `preview` nach `src.stop(t + len + 0.05);` → `this.note('preview', pickName);`.

`js/app.js` nach Zeile 23:

```js
if (new URLSearchParams(location.search).has('audiolog')) window.__audio = audio; // Messung im Browser (tests/e2e/audio.cjs)
```

`tests/e2e/audio.cjs`:

```js
// Phase 7: Audio im Browser messen (Einblenden, Stimmen-Grenze, Nochmal, Hintergrund, Probehören).
// Aufruf: node tests/e2e/audio.cjs <url>   (Server im Repo-Wurzelordner, z. B. python3 -m http.server 8080)
const { chromium } = require('playwright');

const base = process.argv[2] || 'http://localhost:8080/';
const ok = (c, m) => { if (!c) throw new Error(m); };
const contexts = [];

async function open(browser, setup = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  contexts.push(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const url = new URL(base);
  url.searchParams.set('audiolog', '1');
  await page.goto(url.href);
  await page.evaluate((s) => {
    localStorage.clear();
    localStorage.setItem('werwolf-setup', JSON.stringify({ volume: 0.8, fx: 'aus', started: true, mode: 'standard', ...s }));
  }, setup);
  await page.reload();
  await page.click('#btn-quick');
  await page.waitForFunction(() => window.__audio?.atmoSlot?.node, null, { timeout: 15000 });
  return { page, errors };
}

const label = (p) => p.textContent('#step-label').then((t) => t.trim());
const log = (p) => p.evaluate(() => window.__audio.log.slice());

async function goTo(p, name) {
  await p.locator('body').focus();
  for (let i = 0; i < 30 && (await label(p)) !== name; i++) {
    if (await p.isDisabled('#btn-next')) { // Ereigniskarte erst bestätigen (wie in journeys.cjs)
      await p.click('#event-kind button[data-kind="sofort"]');
      await p.click('#btn-event-done');
    }
    await p.keyboard.press('ArrowRight');
    await p.waitForTimeout(150);
  }
  ok((await label(p)) === name, `Schritt ${name} nicht erreicht`);
}

const checks = {
  async einblenden(b) {
    const { page: p, errors } = await open(b);
    const g = await p.evaluate(() => window.__audio.atmoSlot.node.gain.gain.value);
    ok(g <= 0.2, `Atmo startet mit Gain ${g} statt nahe 0`);
    return { errors, info: `Startpegel ${g.toFixed(3)}` };
  },
  async stimmen(b) {
    const { page: p, errors } = await open(b);
    await goTo(p, 'Morgen');
    const before = (await log(p)).filter((e) => e.kind === 'loop').length;
    for (let i = 0; i < 8; i++) {
      await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(120);
      await p.keyboard.press('ArrowRight'); await p.waitForTimeout(120);
    }
    await p.waitForTimeout(1500);
    const added = (await log(p)).filter((e) => e.kind === 'loop').length - before;
    ok(added <= 3, `${added} neue Schleifen-Quellen beim Hin und Her`);
    return { errors, info: `${added} neue Quellen bei 16 Wechseln` };
  },
  async nochmal(b) {
    const { page: p, errors } = await open(b);
    await goTo(p, 'Werwölfe');
    await p.waitForTimeout(800);
    for (let i = 0; i < 4; i++) { await p.keyboard.press('r'); await p.waitForTimeout(600); }
    const fx = (await log(p)).filter((e) => e.kind === 'fx').slice(-5).map((e) => e.name);
    ok(fx.length === 5 && new Set(fx).size === 1, `Nochmal spielte ${fx.join(', ')}`);
    return { errors, info: fx[0] };
  },
  async hintergrund(b) {
    const { page: p, errors } = await open(b);
    await p.evaluate(() => { window.__audio.grace = 1; });
    const hide = (h) => p.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
      Object.defineProperty(document, 'visibilityState', { value: hidden ? 'hidden' : 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, h);
    await hide(true);
    const n0 = (await log(p)).filter((e) => e.kind === 'ev').length;
    await p.waitForTimeout(2600);
    ok((await p.evaluate(() => window.__audio.ctx.state)) === 'suspended', 'Ton läuft im Hintergrund weiter');
    ok((await log(p)).filter((e) => e.kind === 'ev').length === n0, 'Ereignis im Hintergrund gespielt');
    await hide(false);
    await p.waitForFunction(() => window.__audio.ctx.state === 'running', null, { timeout: 3000 });
    return { errors, info: 'pausiert nach der Gnadenfrist, läuft danach wieder' };
  },
  async probehoeren(b) {
    const { page: p, errors } = await open(b);
    await p.click('#btn-menu');
    await p.click('[data-preview="atmo"]');
    await p.waitForTimeout(4800);
    ok(await p.evaluate(() => window.__audio.previewNode === null), 'Probe bleibt als laufend markiert');
    return { errors, info: 'Probe gibt Ereignisse wieder frei' };
  },
};

(async () => {
  const browser = await chromium.launch();
  let failed = 0;
  for (const [name, fn] of Object.entries(checks)) {
    try {
      const r = await fn(browser);
      ok(!r.errors.length, r.errors.join(' | '));
      console.log(`ok   ${name}: ${r.info}`);
    } catch (e) {
      failed++;
      console.log(`FEHL ${name}: ${e.message}`);
    }
  }
  for (const c of contexts) await c.close();
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
```

`package.json` Skript `e2e` ergänzen: `… && node tests/e2e/audio.cjs http://localhost:8080/`

- [ ] **Step 4: Grün (Unit und Browser)**

Run: `node --test tests/audio.test.js`
Expected: PASS
Run: `python3 -m http.server 8080 & sleep 1; node tests/e2e/audio.cjs http://localhost:8080/; kill %1`
Expected: fünf Zeilen `ok …`, Exit-Code 0. Gegenprobe: Mit `git stash` (alter Stand) meldet `einblenden` einen Startpegel ≈ 1 als `FEHL`.

- [ ] **Step 5: Commit**

```bash
git add js/audio.js js/app.js package.json tests/audio.test.js tests/e2e/audio.cjs
git commit -m "Audio: Klang-Protokoll und Browser-Messung (Einblenden, Stimmen, Nochmal, Hintergrund, Probe)"
```

**Behebt:** AUDIO-FB-17 (Engine-Verhalten im Browser geprüft; sichert AUDIO-FB-01, -06, -07, -11 und REVIEW-04 ab)

---

### Task 7.14: Neufassung der Sound-Spec als Delta

**Files:**
- Create: `docs/superpowers/specs/2026-12-22-sound-design-delta.md`
- Modify: `docs/superpowers/specs/2026-12-20-sound-design-design.md:1-3` (Verweis auf das Delta)

**Interfaces:**
- Produces: verbindliche Entscheidungen für 7.15–7.29 (Szenen, Stufen, Pegel, Quellen, was entfällt)

- [ ] **Step 1: Delta-Dokument anlegen** (`docs/superpowers/specs/2026-12-22-sound-design-delta.md`)

```markdown
# Sound-Design: Delta zur Spec vom 2026-12-20

Stand 2026-12-22, nach dem FOLEY-Audit. Ersetzt die genannten Teile der alten Spec; alles andere gilt weiter.

## Geändert
- **Budget:** alle Sounds zusammen ≤ 20 MB (Entscheidung E4), je Datei ≤ 1 MiB. Geprüft in `tests/sounds.test.js`.
- **Lautheit:** Stinger −16 LUFS (Seherin −19,5), True Peak ≤ −1,5 dBTP, Stereo 96 kbps, Mono-Malus ≤ 1,5 dB;
  Musik-Stems −24 LUFS Mono 64 kbps (Tag hell Stereo 80 kbps); Atmo −27, Bett −25, Umgebung −24 LUFS. Linear gepegelt,
  kein dynamisches `loudnorm` mehr (Pegelsprünge an Schleifen-Nähten). Grenzwerte: `tools/sound/limits.json`.
- **Stinger:** 2,5–4,5 s statt 6–10 s, Erkennungsmerkmal vorn, Hit auf 0,25 s (Knopf-Stinger sofort), Stille vorn ≤ 10 ms,
  hinten ≤ 150 ms. 2–3 Fassungen je wiederkehrendem Schritt, harte Fassungen ab Stufe 2.
- **Pflicht-Cues des Nutzers:** Abstimmung = Trommel + Spannungsakkord (4 Fassungen), Hexe = drei verschiedene Lacher,
  Jäger = drei Gewehrschüsse + Vögel (Bogen `jaeger-2` entfällt), Morgen = drei verschiedene Hahnenschreie mit zweitem
  Akzent bei 3,3 s.
- **Musik:** eigene Stems aus VSCO 2 CE (agentsynth core-1.0.0), Noten als Daten in `tools/sound/cue_music.py`.
  Sets: Nacht (d-Moll, 4 Stems), Tag hell (D-Dur), Tag unruhig (d-dorisch), Spannung (d-Moll, 3 Stems), 4 Akzente.
  Musik-Dateien tragen 0,1 s Polster an beiden Enden (`loopStart`/`loopEnd`), damit MP3-Ränder nicht knacken.
  Das Paket hat keine Harfe, Celli, Pauke und Gran Cassa: Ersatz Klavier leise und hell, Streicher tief, Bassdrum/Tom tiefer.
- **Szenen** (`js/soundscape.js`): night, night.predator (Grillen 25 %, Musik −4 dB, Wolfsbett), dawn (Musik ab 5 s),
  day.grave (Musik aus, Atmo −3 dB), day.uneasy, tension (Abstimmung, kein Gemurmel-Bett mehr), tension.after, end.
- **Steigerung:** Stufe = Runde − 1 (max. 3), mindestens 2 bei halbem Dorf tot, 3 im Endspiel; nur öffentliche Zahlen.
  Mehr Stems, dichtere Ereignisse, harte Stinger, `bett-wolf-2`.
- **Mischung:** Ducking je Ebene (Musik −8, Atmo −5, Umgebung −10 dB), Rückkehr ab dem Ausklang; Hintergrund-EQ
  (Hochpass 60 Hz, −4 dB bei 2,5 kHz), Nebel-Tiefpass 1,8 kHz. Regler-Label „Spannung“ heißt „Musik“.
- **Quellen:** auf Commits gepinnt (`tools/sound/sources.json`, `sources.lock.json` mit SHA-256), Stendhal nur CC0-Dateien
  laut `doc/sources/audio-sfx.txt`; `LICENSES.md` wird für Werkstatt-Dateien generiert.

## Gestrichen
- `off-grid-ai/game-of-crowns` (nicht freigegeben), eigener Sound-Cache im Service Worker und Ladezeit-Optimierung (E8).
- Hit-Sync mit `hitAt`/`sound-meta.js`, Atempausen der Musik, Neumond-Bordun eine Oktave tiefer, UI-Foley,
  Ereigniskarten-Art-Stinger: nicht nötig für die Wünsche des Nutzers (Vorladen und gekürzte Stinger treffen das Bild).
- Zweiter Hahn eines anderen Tiers: in den freigegebenen CC0-Quellen gibt es nur Aufnahmen desselben Urhebers (jsbarrett);
  die drei Fassungen nutzen verschiedene Rufe und eine tiefer gestimmte Fassung.

## Offen (Hörprobe mit dem Nutzer)
- Ob Stufe 3 zu dicht wird; Safari-Schleifen (Encoder-Verzögerung); Handy-Lautsprecher und Bluetooth-Latenz.
```

- [ ] **Step 2: Verweis in der alten Spec** (`docs/superpowers/specs/2026-12-20-sound-design-design.md`, nach der Titelzeile)

```markdown
> **Delta vom 2026-12-22:** Budget, Lautheit, Stinger, Musik, Szenen und Quellen sind in
> `2026-12-22-sound-design-delta.md` neu gefasst. Bei Widerspruch gilt das Delta.
```

- [ ] **Step 3: Prüfen**

Run: `grep -c "Delta vom 2026-12-22" docs/superpowers/specs/2026-12-20-sound-design-design.md && test -f docs/superpowers/specs/2026-12-22-sound-design-delta.md && echo ok`
Expected: `1` und `ok`

- [ ] **Step 4: Commit**

```bash
git add docs/superpowers/specs/2026-12-22-sound-design-delta.md docs/superpowers/specs/2026-12-20-sound-design-design.md
git commit -m "Doku: Sound-Spec als Delta nach dem FOLEY-Audit"
```

**Behebt:** FOLEY Kap. 4 (Spec gegen main), FOLEY-18 (Musik-Konzept festgelegt)

---

### Task 7.15: Werkstatt-Basis: DSP-Bausteine, Quellen mit Pin, Messung, Lizenz-Generator, Größenbudget-Test

**Files:**
- Create: `tools/sound/dsp.py`, `tools/sound/test_dsp.py`, `tools/sound/check.py`, `tools/sound/limits.json`, `tools/sound/sources.json`, `tools/sound/fetch.py`, `tools/sound/licenses.py`, `tools/sound/build.py`
- Create (generiert, eingecheckt): `tools/sound/sources.lock.json`, `tools/sound/alt-licenses.json`, `tools/sound/metrics.json`
- Modify: `.gitignore` (Rohquellen)
- Modify: `tests/sounds.test.js`

**Interfaces:**
- Produces (Python, `tools/sound/dsp.py`): `SR`, `RAW`, `SOUNDS`, `LOOP_PAD = 0.1`, `load(ref, start, dur, gain, rate, norm)` mit `ref = 'quelle:schlüssel' | 'alt:<name>' | Pfad`, `has(ref)`, `trim_lead`, `trim_tail(a, keep, thr_db)`, `fade`, `finish(a, fout, lufs)`, `pan`, `narrow(a, side)`, `corr`, `lp`, `hp`, `peq`, `reverb_ms(a, t60, wet, pre, width)`, `distant`, `presence`, `loopify(a, xf)`, `quiet_seam(a)`, `pad_loop(a)`, `loop_wrap(a, length)`, `xcat`, `extend`, `ring`, `Mix(length).add(a, at, gain, p)`, `loudness(a) → (LUFS, dBTP)`, `decode_file`, `encode(a, name, lufs, tp, mono, br, out)`.
- Produces: `build.py [name …]` erwartet in `tools/sound/cue_*.py` je ein `RECIPES = { name: { 'fn': () -> { 'a', 'lufs', 'tp'?, 'mono'?, 'br'? }, 'note': str, 'refs': [ref, …] } }`; `refs` enthält zusätzlich `'eigen'` für eigene Synthese. Schreibt `tools/sound/credits.json`, ruft `licenses.py` und `check.py --strict`.
- Produces: `tests/sounds.test.js` mit `PENDING` (Dateien, die die Grenzwerte noch verletzen; jeder Werkstatt-Task streicht seine Namen).

- [ ] **Step 1: Rohquellen ignorieren** (`.gitignore` am Ende ergänzen)

```
tools/raw/
tools/sound/__pycache__/
```

- [ ] **Step 2: Fehlschlagender Python-Test** (`tools/sound/test_dsp.py`)

```python
#!/usr/bin/env python3
"""Tests der Werkstatt-Bausteine. Aufruf: python3 tools/sound/test_dsp.py"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402

from dsp import (SR, Mix, corr, decode_file, encode, fade, loop_wrap, loopify, loudness, narrow, parse_ebur,  # noqa: E402
                 presence, reverb_ms, tail_silence, lead_silence, trim_lead, trim_tail)


def tone(f, secs, amp=0.5):
    t = np.arange(int(secs * SR)) / SR
    s = (amp * np.sin(2 * np.pi * f * t)).astype(np.float32)
    return np.stack([s, s], axis=1)


def high_share(a, hz=300):
    spec = np.abs(np.fft.rfft(a.mean(axis=1))) ** 2
    f = np.fft.rfftfreq(len(a), 1 / SR)
    return spec[f > hz].sum() / spec.sum()


def test_narrow_hebt_korrelation():
    a = np.random.default_rng(1).standard_normal((SR, 2)).astype(np.float32)
    assert corr(a) < 0.1
    assert corr(narrow(a, 0.5)) > 0.55


def test_hall_ist_mono_tauglich():
    a = tone(440, 0.5)
    a[int(0.1 * SR):] = 0
    assert corr(reverb_ms(a, 2.0, 0.6)) > 0.3


def test_loopify_ist_nahtlos():
    out = loopify(tone(220, 4.0), 1.0)
    assert len(out) == 3 * SR
    assert abs(float(out[-1, 0] - out[0, 0])) < 0.02


def test_loop_wrap_faltet_den_ausklang():
    a = np.ones((int(1.5 * SR), 2), np.float32)
    out = loop_wrap(a, 1.0)
    assert len(out) == SR
    assert out[0, 0] == 2.0 and out[-1, 0] == 1.0


def test_trim_lead_und_tail():
    a = np.concatenate([np.zeros((int(0.3 * SR), 2), np.float32), tone(440, 1.0), np.zeros((SR, 2), np.float32)])
    t = trim_tail(trim_lead(a), keep=0.1)
    assert lead_silence(t) <= 1
    assert tail_silence(t) <= int(0.1 * SR) + 1


def test_presence_bringt_hoehen():
    a = tone(60, 1.0)
    assert high_share(a) < 0.001
    assert high_share(presence(a)) > 0.004


def test_mix_mit_negativem_start():
    m = Mix(1.0).add(tone(440, 1.0), -0.5)
    assert np.abs(m.buf[: int(0.4 * SR)]).max() > 0.4
    assert np.abs(m.buf[int(0.6 * SR):]).max() == 0


def test_parse_ebur():
    text = '[Parsed_ebur128_0] t: 0.4 I: -70.0 LUFS\nSummary:\n  Integrated loudness:\n    I:         -16.3 LUFS\n  True peak:\n    Peak:       -1.4 dBFS\n'
    assert parse_ebur(text) == (-16.3, -1.4)


def test_encode_trifft_die_lautheit(tmp='/tmp'):
    out = os.environ.get('TMPDIR', tmp)
    path = encode(fade(tone(440, 2.0, 0.1), 0.01, 0.1), 'test-ton', -16.0, out=out)
    lufs, tp = loudness(decode_file(path))
    assert abs(lufs + 16.0) < 0.5, lufs
    assert tp <= -1.0, tp
    os.remove(path)


if __name__ == '__main__':
    failed = 0
    for name, fn in sorted(globals().items()):
        if name.startswith('test_') and callable(fn):
            try:
                fn()
                print(f'ok   {name}')
            except AssertionError as e:
                failed += 1
                print(f'FEHL {name}: {e}')
    sys.exit(1 if failed else 0)
```

Run: `python3 tools/sound/test_dsp.py`
Expected: `ModuleNotFoundError: No module named 'dsp'`

- [ ] **Step 3: DSP-Bausteine** (`tools/sound/dsp.py`)

```python
"""Bausteine der Sound-Werkstatt: Laden, Schneiden, Hall, Lautheit, Kodieren (numpy + ffmpeg).

Alle Signale sind float32-Arrays der Form (Samples, 2) bei 44,1 kHz.
"""
import json
import os
import re
import subprocess

import numpy as np

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
RAW = os.environ.get('RAW') or os.path.join(ROOT, 'tools', 'raw')
SOUNDS = os.environ.get('SOUNDS_OUT') or os.path.join(ROOT, 'sounds')
LOCK = os.path.join(HERE, 'sources.lock.json')


def db(x):
    return 10 ** (x / 20)


def rawpath(ref):
    """'quelle:schlüssel' → Pfad der Rohdatei laut sources.lock.json; 'alt:name' → tools/raw/alt/name.mp3."""
    src, key = ref.split(':', 1)
    if src == 'alt':
        return os.path.join(RAW, 'alt', key + '.mp3')
    with open(LOCK, encoding='utf-8') as f:
        lock = json.load(f)
    return os.path.join(RAW, src, lock[src]['files'][key]['path'])


def has(ref):
    try:
        return os.path.exists(rawpath(ref))
    except (KeyError, FileNotFoundError):
        return False


def load(ref, start=0.0, dur=None, gain=0.0, rate=1.0, norm=True):
    """Datei als Stereo-float32 laden. ref: 'quelle:schlüssel' oder absoluter Pfad.
    rate != 1 verschiebt die Tonhöhe (Bandgeschwindigkeit). norm: Spitze auf 0 dBFS, dann gain."""
    path = ref if os.path.isabs(ref) else rawpath(ref)
    af = f'asetrate={int(SR * rate)},aresample={SR}' if rate != 1 else 'anull'
    cmd = ['ffmpeg', '-v', 'error', '-ss', str(start)]
    if dur is not None:
        cmd += ['-t', str(dur)]
    cmd += ['-i', path, '-af', af, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    out = subprocess.run(cmd, capture_output=True, check=True).stdout
    a = np.frombuffer(out, np.float32).reshape(-1, 2).copy()
    if norm:
        a /= max(float(np.abs(a).max()), 1e-9)
    return (a * db(gain)).astype(np.float32)


def lead_silence(a, thr_db=-50.0):
    """Samples vor dem ersten Sample über thr_db (dBFS)."""
    idx = np.flatnonzero(np.abs(a).max(axis=1) > db(thr_db))
    return int(idx[0]) if len(idx) else len(a)


def tail_silence(a, thr_db=-50.0):
    """Samples nach dem letzten Sample über thr_db (dBFS)."""
    idx = np.flatnonzero(np.abs(a).max(axis=1) > db(thr_db))
    return int(len(a) - 1 - idx[-1]) if len(idx) else len(a)


def trim_lead(a, thr_db=-50.0):
    return a[lead_silence(a, thr_db):]


def trim_tail(a, keep=0.1, thr_db=-50.0):
    """Stille am Ende bis auf keep Sekunden kürzen."""
    end = len(a) - tail_silence(a, thr_db)
    return a[: min(len(a), end + int(keep * SR))]


def fade(a, fin=0.005, fout=0.05):
    a = a.copy()
    n = len(a)
    i, o = min(int(fin * SR), n), min(int(fout * SR), n)
    if i:
        a[:i] *= np.linspace(0, 1, i, dtype=np.float32)[:, None]
    if o:
        a[-o:] *= np.linspace(1, 0, o, dtype=np.float32)[:, None]
    return a


def finish(a, fout=0.5, lufs=-16.0):
    """Schluss jedes Stingers: ausblenden, Stille hinten bis auf 30 ms (MP3 hängt ≈ 50 ms an) und vorn ganz weg.
    Die −50-dBFS-Schwelle gilt für die fertige Datei, also nach der Pegelung auf lufs."""
    a = fade(a, 0.0, fout)
    i, _ = loudness(a)
    thr = -50.0 - (lufs - i)
    return trim_lead(trim_tail(a, keep=0.03, thr_db=thr), thr_db=thr)


def pan(a, p):
    """p: −1 links … +1 rechts (gleiche Leistung), aus der Mitte des Signals."""
    l, r = np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)
    m = a.mean(axis=1)
    return (np.stack([m * l, m * r], axis=1) * np.sqrt(2)).astype(np.float32)


def narrow(a, side=0.5):
    """Stereobild schmaler: Seitenanteil × side (mono-tauglich, FOLEY-05)."""
    m = (a[:, 0] + a[:, 1]) / 2
    s = (a[:, 0] - a[:, 1]) / 2 * side
    return np.stack([m + s, m - s], axis=1).astype(np.float32)


def corr(a):
    """L/R-Korrelation (1 = mono, 0 = unabhängig)."""
    l, r = a[:, 0] - a[:, 0].mean(), a[:, 1] - a[:, 1].mean()
    d = np.sqrt((l * l).sum() * (r * r).sum())
    return float((l * r).sum() / d) if d > 0 else 1.0


def _filter(a, h):
    n = len(a)
    return np.fft.irfft(np.fft.rfft(a, axis=0) * h[:, None], n, axis=0).astype(np.float32)


def lp(a, hz):
    """Tiefpass per FFT (weiche Flanke, kreisförmig: passt auch für Schleifen)."""
    f = np.fft.rfftfreq(len(a), 1 / SR)
    return _filter(a, 1 / np.sqrt(1 + (f / hz) ** 4))


def hp(a, hz):
    f = np.fft.rfftfreq(len(a), 1 / SR)
    return _filter(a, 1 / np.sqrt(1 + (hz / np.maximum(f, 1e-3)) ** 4))


def peq(a, hz, gain_db, octaves=1.0):
    """Glocken-Filter auf logarithmischer Frequenzachse (linear, kreisförmig)."""
    f = np.maximum(np.fft.rfftfreq(len(a), 1 / SR), 1.0)
    h = db(gain_db * np.exp(-0.5 * (np.log2(f / hz) / (octaves / 2)) ** 2))
    return _filter(a, h)


def _convolve(x, ir):
    m = len(x) + len(ir)
    n = 1 << (m - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, n, axis=0) * np.fft.rfft(ir, n, axis=0), n, axis=0)[:m]


def reverb_ms(a, t60=2.0, wet=0.3, pre=0.02, width=0.5, seed=7):
    """Mono-tauglicher Faltungshall: gemeinsame Mitten-Impulsantwort, Seitenanteil × width,
    Nassanteil höchstens × 1,5 (alter reverb() in mix-sounds.py: unabhängiges L/R-Rauschen × 3)."""
    rng = np.random.default_rng(seed)
    n = int(t60 * SR)
    env = np.exp(-6.9 * np.arange(n) / SR / t60)
    mid = rng.standard_normal(n) * env
    side = rng.standard_normal(n) * env * width
    ir = lp(np.stack([mid + side, mid - side], axis=1).astype(np.float32), 5000)
    ir[: int(pre * SR)] = 0
    ir /= np.sqrt((ir ** 2).sum(axis=0))
    x = a.mean(axis=1, keepdims=True)
    wetsig = _convolve(np.repeat(x, 2, axis=1), ir)
    dry = np.zeros_like(wetsig)
    dry[: len(a)] = a
    return (dry * (1 - wet) + wetsig * wet * 1.5).astype(np.float32)


def distant(a, hz=2500, wet=0.5):
    """Fern: Höhen weg, viel Raum."""
    return reverb_ms(lp(a, hz), 2.5, wet)


def presence(a, hz=300, gain=-6.0, drive=8.0):
    """Obertöne für Handy-Lautsprecher (FOLEY-06): Tiefen sättigen (2./3. Harmonische), nur den Teil über hz beimischen."""
    peak = max(float(np.abs(a).max()), 1e-9)
    low = lp(a, hz) / peak
    sat = np.tanh(drive * low) + 0.3 * low ** 2
    return (a + hp(sat.astype(np.float32), hz) * db(gain) * peak).astype(np.float32)


def loopify(a, xf=2.0):
    """Ende in den Anfang überblenden → nahtlose Schleife (Länge − xf)."""
    x = int(xf * SR)
    head, body, tail = a[:x], a[x:-x], a[-x:]
    w = np.linspace(0, 1, x, dtype=np.float32)[:, None]
    return np.concatenate([body, tail * (1 - w) + head * w]).astype(np.float32)


def quiet_seam(a):
    """Schleife so drehen, dass die Naht an einer ruhigen Stelle (20-%-Perzentil des Pegels, kein Loch) auf einem
    Nulldurchgang liegt: MP3-Randartefakte am Dateianfang/-ende knacken dann nicht (AUDIO-FB-13)."""
    m = a.mean(axis=1)
    w = SR // 20
    env = np.convolve(np.abs(m), np.ones(w) / w, 'same')
    mid = env[SR:-SR]
    i = int(np.argmin(np.abs(mid - np.percentile(mid, 20)))) + SR if len(m) > 3 * SR else len(m) // 2
    zc = np.flatnonzero(np.diff(np.sign(m[i - 500:i + 500]))) + i - 500
    return np.roll(a, -int(zc[0] if len(zc) else i), axis=0)


LOOP_PAD = 0.1  # s: Musik-Schleifen tragen vorn das Ende und hinten den Anfang als Polster (Engine: loopStart/loopEnd)


def pad_loop(a, pad=LOOP_PAD):
    """Schleife mit Polster: MP3-Randartefakte liegen im Polster, die Engine spielt nur [pad, Länge − pad] als Schleife."""
    n = int(round(pad * SR))
    return np.concatenate([a[-n:], a, a[:n]]).astype(np.float32)


def loop_wrap(a, length):
    """Musik-Schleife: alles nach length Sekunden (Ausklang, Hall) auf den Anfang falten."""
    n = int(round(length * SR))
    out = a[:n].copy()
    rest = a[n:]
    while len(rest):
        k = min(n, len(rest))
        out[:k] += rest[:k]
        rest = rest[k:]
    return out


def xcat(*parts, xf=0.5):
    """Stücke mit Überblendung aneinanderhängen."""
    out = parts[0]
    for p in parts[1:]:
        x = min(int(xf * SR), len(out), len(p))
        w = np.linspace(0, 1, x, dtype=np.float32)[:, None]
        out = np.concatenate([out[: len(out) - x], out[len(out) - x:] * (1 - w) + p[:x] * w, p[x:]])
    return out.astype(np.float32)


def extend(a, secs, xf=0.5):
    """Auf secs Sekunden verlängern: ab einem Drittel überblendet wiederholen."""
    n = int(secs * SR)
    out = a
    body = a[len(a) // 3:]
    while len(out) < n and len(body) > int(xf * SR) * 2:
        out = xcat(out, body, xf=xf)
    return out[:n]


def ring(a, length, t60=1.8):
    """Zu kurzes Stück mit Hallfahne auf length Sekunden bringen."""
    n = int(length * SR)
    w = reverb_ms(a, t60, 0.35)
    if len(w) >= n:
        return w[:n]
    return np.concatenate([w, np.zeros((n - len(w), 2), np.float32)])


class Mix:
    def __init__(self, length):
        self.buf = np.zeros((int(round(length * SR)), 2), np.float32)

    def add(self, a, at, gain=0.0, p=None):
        """a bei at Sekunden einmischen (negativ: der Anfang wird abgeschnitten)."""
        if p is not None:
            a = pan(a, p)
        i = int(round(at * SR))
        if i < 0:
            a, i = a[-i:], 0
        j = min(len(self.buf), i + len(a))
        if j > i:
            self.buf[i:j] += a[: j - i] * db(gain)
        return self


def parse_ebur(text):
    """(LUFS-I, True Peak) aus der Zusammenfassung von ffmpeg ebur128."""
    i = re.findall(r'I:\s+(-?[\d.]+|-inf) LUFS', text)
    p = re.findall(r'Peak:\s+(-?[\d.]+|-inf) dBFS', text)
    num = lambda s: float('-inf') if s == '-inf' else float(s)
    return num(i[-1]), num(p[-1])


def loudness(a):
    """(LUFS-I, True Peak dBTP) des Arrays (1 oder 2 Kanäle) über ffmpeg ebur128."""
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', str(SR), '-ac', str(a.shape[1]),
                        '-i', '-', '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                       input=np.ascontiguousarray(a, np.float32).tobytes(), capture_output=True, check=True)
    return parse_ebur(r.stderr.decode('utf-8', 'replace'))


def decode_file(path, channels=2):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(channels), '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, channels)


def encode(a, name, lufs, tp=-1.5, mono=False, br='96k', out=None):
    """Linear auf lufs bringen, Spitzen notfalls per Limiter unter tp, dann MP3 44,1 kHz nach sounds/<name>.mp3.
    Linear statt loudnorm-dynamisch: keine Pegelsprünge an Schleifen-Nähten (AUDIO-FB-13).
    Misst die fertige MP3 nach und korrigiert einmal, falls sie mehr als 0,3 LU daneben liegt."""
    x = a.mean(axis=1, keepdims=True) if mono else a
    path = os.path.join(out or SOUNDS, name + '.mp3')
    i, _ = loudness(x)
    gain, margin = lufs - i, 0.5
    for _ in range(3):
        y = (x * db(gain)).astype(np.float32)
        _, peak = loudness(y)
        limit = peak > tp - margin + 0.5
        af = f'alimiter=limit={db(tp - margin):.4f}:attack=2:release=60:level=0' if limit else 'anull'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(y.shape[1]), '-i', '-',
                        '-af', af, '-ar', str(SR), '-b:a', br, path], input=y.tobytes(), check=True)
        got, gtp = loudness(decode_file(path, y.shape[1]))
        if abs(got - lufs) <= 0.3 and gtp <= tp:
            break
        gain += lufs - got
        if gtp > tp:
            margin += gtp - tp + 0.3  # MP3 hebt Spitzen an: Limiter tiefer ansetzen
    print(f'{name:24s} {len(a) / SR:5.1f} s {os.path.getsize(path) // 1024:5d} KB  {got:6.1f} LUFS')
    return path
```

Run: `TMPDIR=$(mktemp -d) python3 tools/sound/test_dsp.py`
Expected: neun Zeilen `ok   test_…`, Exit-Code 0.

- [ ] **Step 4: Quellen mit Pin** (`tools/sound/sources.json`, `tools/sound/fetch.py`)

Die Commits sind geprüft (Stand 2026-12-22). Die Lizenzprüfung läuft je Datei: Stendhal über die Zeile in `doc/sources/audio-sfx.txt` (nur `CC0`; `CC BY 3.0`, `GPL` und „public domain“ ohne CC0 brechen ab), sonst über die Lizenzdatei des Repos. Der VSCO-Download wird über seinen SHA-256 geprüft.

```json
{
  "stendhal": {
    "kind": "git", "repo": "https://github.com/arianne/stendhal", "ref": "95f3971e9974d74b3e2cb4ad877400309fb1284e",
    "license_file": "doc/sources/audio-sfx.txt", "license_check": "stendhal",
    "credit": "arianne/stendhal, Lizenz je Datei laut doc/sources/audio-sfx.txt",
    "files": {
      "witch-cackle-1": "data/sounds/witch-cackle-1.ogg",
      "laugh-evil-01": "data/sounds/laugh-evil-01.ogg",
      "laugh-evil-02": "data/sounds/laugh-evil-02.ogg",
      "laugh-evil-04": "data/sounds/lossless_sources/laugh-evil-04.flac",
      "werewolf_growl-01": "data/sounds/lossless_sources/werewolf_growl-01.flac",
      "werewolf_growl-02": "data/sounds/lossless_sources/werewolf_growl-02.flac",
      "werewolf_howl-01": "data/sounds/lossless_sources/werewolf_howl-01.flac",
      "werewolf_snarl-01": "data/sounds/lossless_sources/werewolf_snarl-01.flac",
      "wolf-howl-02": "data/sounds/lossless_sources/wolf-howl-02.flac",
      "bat-1": "data/sounds/lossless_sources/bat-1.flac",
      "bat-2": "data/sounds/lossless_sources/bat-2.flac",
      "bat-3": "data/sounds/lossless_sources/bat-3.flac",
      "bird-raven-01": "data/sounds/lossless_sources/bird-raven-01.flac",
      "bird-crow-02": "data/sounds/lossless_sources/bird-crow-02.flac",
      "wings-flap-large-1": "data/sounds/lossless_sources/wings-flap-large-1.flac",
      "creak-tree-2": "data/sounds/lossless_sources/creak-tree-2.flac"
    },
    "forbidden": ["wolf-growl-01", "wolf-howl-01", "bird-crow-01", "laugh-evil-03", "bird-woodpecker-01", "bell-1", "creaky-door-open-1"]
  },
  "farm": {
    "kind": "git", "repo": "https://github.com/aniket-patra-1998/farm-game", "ref": "40ee7ed12bd0221724931242eb7b13062ec49be4",
    "license_file": "art/sound/SOURCES.md", "license_check": "contains:CC0",
    "credit": "aniket-patra-1998/farm-game art/sound/SOURCES.md (Freesound-CC0-Aufnahmen)",
    "files": {
      "rooster": "art/sound/voices/rooster_1.ogg",
      "hen-1": "art/sound/voices/hen_1.ogg",
      "hen-3": "art/sound/voices/hen_3.ogg",
      "goat-2": "art/sound/voices/goat_2.ogg",
      "lamb-2": "art/sound/voices/lamb_2.ogg",
      "morning": "art/sound/ambience/morning.ogg"
    }
  },
  "turbofat": {
    "kind": "git", "repo": "https://github.com/Poobslag/turbofat", "ref": "b34a1dc14322d80b07aed0dc6d3042e24385ea73",
    "license_file": "license/asset-license.txt", "license_check": "contains:jsbarrett",
    "credit": "Poobslag/turbofat license/asset-license.txt: \"Rooster crows\" by jsbarrett, CC0 1.0",
    "files": { "rooster-0": "glob:**/onion-rooster0.wav", "rooster-1": "glob:**/onion-rooster1.wav" }
  },
  "sidekick": {
    "kind": "git", "repo": "https://github.com/blkpanfa/sidekick-sounds", "ref": "a3feb1228cb2613effffb58afd052ba2a63cc147",
    "license_file": "LICENSE", "license_check": "contains:CC0",
    "credit": "blkpanfa/sidekick-sounds (The Free Firearm Sound Library, CC0 1.0)",
    "files": {
      "rifle-mid-1": "glob:gun/rifle/model-1894-mid-shot1.flac",
      "rifle-mid-2": "glob:gun/rifle/model-1894-mid-shot2.flac",
      "rifle-near-1": "gun/rifle/model-1894-near-shot1.flac"
    }
  },
  "animater": {
    "kind": "git", "repo": "https://github.com/roileaf/animater", "ref": "12d9eb397f4d369c595b263587a85a46b1d9f022",
    "license_file": "assets/sounds/surfaces/freesound/License.txt", "license_check": "contains:CC0",
    "credit": "roileaf/animater (Freesound-CC0-Aufnahmen, License.txt je Ordner)",
    "files": {
      "wing-362405-0": "assets/sounds/surfaces/freesound/wing-362405-0.ogg",
      "wing-389634-0": "assets/sounds/surfaces/freesound/wing-389634-0.ogg",
      "wing-561364-0": "assets/sounds/surfaces/freesound/wing-561364-0.ogg",
      "hen-233097-0": "assets/sounds/wildlife/town/hen-233097-0.ogg"
    }
  },
  "robj": {
    "kind": "git", "repo": "https://github.com/Robj1925/free-sfx-library", "ref": "813cc8a0956de622a273504a2d173e1462894e3b",
    "license_file": "licenses/lavender-cc0-sounds/LICENSE", "license_check": "contains:CC0",
    "credit": "Spiegel: Robj1925/free-sfx-library; Original https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds (CC0)",
    "files": {
      "bell-01": "sounds/lavender-cc0-sounds/100-CC0-SFX/bell_01.ogg",
      "bell-02": "sounds/lavender-cc0-sounds/100-CC0-SFX/bell_02.ogg",
      "gong-01": "sounds/lavender-cc0-sounds/100-CC0-SFX/gong_01.ogg",
      "thunder-01": "sounds/lavender-cc0-sounds/100-cc0-sfx-2/sfx100v2_thunder_01.ogg"
    }
  },
  "omarchy": {
    "kind": "git", "repo": "https://github.com/funcoder/omarchy-ambient", "ref": "2686c861bff26bc7da55dd8e4e858f6d66d39a41",
    "license_file": "CREDITS.md", "license_check": "contains:CC0",
    "credit": "funcoder/omarchy-ambient CREDITS.md: CC0-Aufnahmen von Freesound",
    "files": { "rain": "sounds/rain.ogg", "storm": "sounds/storm.ogg" }
  },
  "vsco": {
    "kind": "zip", "repo": "https://github.com/Diabl0269/agentsynth-sound-packs",
    "url": "https://github.com/Diabl0269/agentsynth-sound-packs/releases/download/core-1.0.0/core.zip",
    "sha256": "211f6314ea43182aae8351948d98486696b065c9f7f87c283c8534ca40f47a55",
    "license_file": "core/LICENSES/VSCO-2-CE-LICENSE-CC0.txt", "license_check": "contains:CC0",
    "credit": "VSCO 2 Community Edition (Versilian Studios) und Virtuosity Drums, über Diabl0269/agentsynth-sound-packs Release core-1.0.0, CC0 1.0",
    "files": { "pack": "core/pack.json" }
  }
}
```

```python
#!/usr/bin/env python3
"""Holt die Rohquellen aus sources.json nach tools/raw/<quelle>/ und hält sie in sources.lock.json fest
(Commit-SHA, Pfad und SHA-256 je Datei). Prüft je Quelle die Lizenzzeile.
Aufruf: python3 tools/sound/fetch.py [quelle ...] [--alt]
  --alt: kopiert zusätzlich die heutigen sounds/*.mp3 nach tools/raw/alt/ (Material für Überarbeitungen).
Downloads sind fremde Daten: dieses Skript liest sie nur als Dateien, es führt nichts daraus aus."""
import fnmatch
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.request
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
RAW = os.environ.get('RAW') or os.path.join(ROOT, 'tools', 'raw')
LOCK = os.path.join(HERE, 'sources.lock.json')


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def git(*args, cwd=None):
    return subprocess.run(['git', *args], cwd=cwd, capture_output=True, text=True, check=True).stdout


def resolve(repo, ref):
    """Branch/Tag → Commit-SHA (ein voller SHA bleibt, wie er ist)."""
    if re.fullmatch(r'[0-9a-f]{40}', ref):
        return ref
    out = git('ls-remote', repo, ref)
    if not out.strip():
        raise SystemExit(f'{repo}: Ref {ref} nicht gefunden')
    return out.split()[0]


def stendhal_ok(text, name):
    """Lizenz einer Stendhal-Datei aus doc/sources/audio-sfx.txt: Zeile 'muster  urheber; lizenz; quelle'.
    Muster wie 'laugh-evil-[01-02].ogg' oder 'bat-1.*'."""
    for line in text.splitlines():
        parts = line.split(None, 1)
        if len(parts) < 2 or ';' not in parts[1]:
            continue
        pat = re.sub(r'\[(\d+)-(\d+)\]', lambda m: '(' + '|'.join(str(i).zfill(len(m.group(1)))
                                                                   for i in range(int(m.group(1)), int(m.group(2)) + 1)) + ')',
                     re.escape(parts[0]).replace(r'\[', '[').replace(r'\]', ']').replace(r'\-', '-'))
        pat = pat.replace(r'\.\*', r'\..*').replace(r'\*', '.*')
        if re.fullmatch(pat, name + '.ogg') or re.fullmatch(pat, name + '.flac'):
            lic = parts[1].split(';')[1].strip()
            return lic == 'CC0', lic
    return False, 'keine Zeile'


def check_license(src, cfg, lic_text, key, path):
    rule = cfg['license_check']
    if rule == 'stendhal':
        ok, lic = stendhal_ok(lic_text, os.path.splitext(os.path.basename(path))[0])
        if not ok:
            raise SystemExit(f'{src}:{key}: Lizenz {lic} (nur CC0 erlaubt)')
        return 'CC0'
    needle = rule.split(':', 1)[1]
    if needle not in lic_text:
        raise SystemExit(f'{src}: Lizenzdatei enthält „{needle}“ nicht')
    return 'CC0'


def fetch_git(src, cfg, lock):
    sha = lock.get(src, {}).get('commit') or resolve(cfg['repo'], cfg['ref'])
    repo = os.path.join(RAW, src, '.repo')
    if not os.path.isdir(os.path.join(repo, '.git')):
        os.makedirs(repo, exist_ok=True)
        git('init', '-q', repo)
        git('remote', 'add', 'origin', cfg['repo'], cwd=repo)
    git('fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', sha, cwd=repo)
    tree = git('ls-tree', '-r', '--name-only', sha, cwd=repo).splitlines()

    def find(spec):
        if not spec.startswith('glob:'):
            return spec
        hits = [p for p in tree if fnmatch.fnmatch(p, spec[5:])]
        if len(hits) != 1:
            raise SystemExit(f'{src}: Muster {spec} trifft {len(hits)} Dateien: {hits[:5]}')
        return hits[0]

    def blob(path):
        out = os.path.join(RAW, src, path)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        data = subprocess.run(['git', 'show', f'{sha}:{path}'], cwd=repo, capture_output=True, check=True).stdout
        with open(out, 'wb') as f:
            f.write(data)
        return out

    lic_path = find(cfg['license_file'])
    lic_text = open(blob(lic_path), encoding='utf-8', errors='replace').read()
    files = {}
    for key, spec in cfg['files'].items():
        path = find(spec)
        lic = check_license(src, cfg, lic_text, key, path)
        files[key] = {'path': path, 'sha256': sha256(blob(path)), 'license': lic,
                      'url': f"{cfg['repo']}/blob/{sha}/{path}"}
    return {'commit': sha, 'license_file': f"{cfg['repo']}/blob/{sha}/{lic_path}", 'credit': cfg['credit'], 'files': files}


def fetch_zip(src, cfg, lock):
    out = os.path.join(RAW, src)
    os.makedirs(out, exist_ok=True)
    zpath = os.path.join(out, os.path.basename(cfg['url']))
    if not os.path.exists(zpath) or sha256(zpath) != cfg['sha256']:
        with urllib.request.urlopen(cfg['url']) as r, open(zpath, 'wb') as f:
            shutil.copyfileobj(r, f)
    if sha256(zpath) != cfg['sha256']:
        raise SystemExit(f'{src}: SHA-256 des Archivs passt nicht')
    with zipfile.ZipFile(zpath) as z:
        for m in z.namelist():
            if m.startswith('/') or '..' in m.split('/'):
                raise SystemExit(f'{src}: unsicherer Pfad im Archiv: {m}')
        z.extractall(out)
    lic_text = open(os.path.join(out, cfg['license_file']), encoding='utf-8', errors='replace').read()
    files = {}
    for key, path in cfg['files'].items():
        check_license(src, cfg, lic_text, key, path)
        files[key] = {'path': path, 'sha256': sha256(os.path.join(out, path)), 'license': 'CC0', 'url': cfg['url']}
    return {'release': cfg['url'], 'sha256': cfg['sha256'], 'license_file': cfg['license_file'],
            'credit': cfg['credit'], 'files': files}


def copy_alt():
    out = os.path.join(RAW, 'alt')
    os.makedirs(out, exist_ok=True)
    for f in sorted(os.listdir(os.path.join(ROOT, 'sounds'))):
        if f.endswith('.mp3') and not os.path.exists(os.path.join(out, f)):
            shutil.copy2(os.path.join(ROOT, 'sounds', f), out)
    print('alt: heutige Sounds nach tools/raw/alt/ kopiert (vorhandene bleiben unverändert)')


def main(argv):
    with open(os.path.join(HERE, 'sources.json'), encoding='utf-8') as f:
        sources = json.load(f)
    lock = json.load(open(LOCK, encoding='utf-8')) if os.path.exists(LOCK) else {}
    if '--alt' in argv:
        copy_alt()
    names = [a for a in argv if not a.startswith('--')] or (list(sources) if '--alt' not in argv else [])
    for src in names:
        cfg = sources[src]
        entry = (fetch_git if cfg['kind'] == 'git' else fetch_zip)(src, cfg, lock)
        old = lock.get(src, {}).get('files', {})
        for key, f in entry['files'].items():
            if key in old and old[key]['sha256'] != f['sha256']:
                raise SystemExit(f'{src}:{key}: Datei hat sich gegenüber sources.lock.json geändert')
        lock[src] = entry
        with open(LOCK, 'w', encoding='utf-8') as f:  # nach jeder Quelle schreiben: ein späterer Fehler verliert nichts
            json.dump(lock, f, ensure_ascii=False, indent=1, sort_keys=True)
            f.write('\n')
        print(f"{src}: {len(entry['files'])} Dateien, {entry.get('commit', entry.get('sha256'))[:12]}")


if __name__ == '__main__':
    main(sys.argv[1:])
```

Run: `python3 tools/sound/fetch.py --alt && python3 tools/sound/fetch.py`
Expected (Reihenfolge wie in sources.json, ein bis drei Minuten):
```
alt: heutige Sounds nach tools/raw/alt/ kopiert (vorhandene bleiben unverändert)
stendhal: 16 Dateien, 95f3971e9974
farm: 6 Dateien, 40ee7ed12bd0
turbofat: 2 Dateien, b34a1dc14322
sidekick: 3 Dateien, a3feb1228cb2
animater: 4 Dateien, 12d9eb397f4d
robj: 4 Dateien, 813cc8a0956d
omarchy: 2 Dateien, 2686c861bff2
vsco: 1 Dateien, 211f6314ea43
```
Hinweis: Die Repos werden über das Git-Protokoll geholt (Teil-Klon `--filter=blob:none`, nur die genannten Dateien). Antwortet der Proxy mit 403, muss die ausführende Sitzung das Repo erst freischalten (`add_repo`, nur lesen); danach erneut starten. Gegenprobe der Lizenzprüfung: `python3 -c "import sys; sys.path.insert(0,'tools/sound'); import fetch; t=open('tools/raw/stendhal/doc/sources/audio-sfx.txt').read(); print(fetch.stendhal_ok(t,'laugh-evil-03'), fetch.stendhal_ok(t,'laugh-evil-02'))"` → `(False, 'CC BY 3.0') (True, 'CC0')`.

- [ ] **Step 5: Messung und Grenzwerte** (`tools/sound/limits.json`, `tools/sound/check.py`)

```json
{
  "file_max_bytes": 1048576,
  "total_max_bytes": 20000000,
  "rules": [
    ["ev-", "umgebung"], ["atmo-", "atmo"], ["bett-", "bett"], ["mus-akzent", "akzent"], ["mus-", "musik"],
    ["sieg-", "finale"], ["seherin", "stinger_leise"], ["jaeger", "knopf"], ["suendenbock", "knopf"],
    ["dorfdepp", "knopf"], ["alter", "knopf"]
  ],
  "loops": ["atmo-", "bett-", "mus-nacht", "mus-tag", "mus-spannung", "mus-daemmerung"],
  "classes": {
    "stinger":       { "lufs": [-17.0, -15.0], "tp_max": -1.0, "lead_ms_max": 10, "tail_ms_max": 150, "mono_malus_max": 1.5 },
    "stinger_leise": { "lufs": [-20.5, -18.5], "tp_max": -1.0, "lead_ms_max": 10, "tail_ms_max": 150, "mono_malus_max": 1.5 },
    "knopf":         { "lufs": [-17.0, -15.0], "tp_max": -1.0, "lead_ms_max": 10, "tail_ms_max": 150, "mono_malus_max": 1.5, "onset_ms_max": 20 },
    "finale":        { "lufs": [-17.0, -15.0], "tp_max": -1.0, "lead_ms_max": 10, "tail_ms_max": 150, "mono_malus_max": 1.5 },
    "musik":         { "lufs": [-25.0, -23.0], "tp_max": -3.0, "mono_malus_max": 1.5, "seam_click_max": 10 },
    "akzent":        { "lufs": [-25.0, -21.0], "tp_max": -3.0, "mono_malus_max": 1.5 },
    "atmo":          { "lufs": [-31.5, -24.0], "tp_max": -5.0, "mono_malus_max": 1.5, "seam_db_max": 3.0, "seam_click_max": 10 },
    "bett":          { "lufs": [-26.0, -24.0], "tp_max": -6.0, "seam_db_max": 3.0, "seam_click_max": 10 },
    "umgebung":      { "lufs": [-29.0, -19.5], "tp_max": -3.0 }
  }
}
```

```python
#!/usr/bin/env python3
"""Misst sounds/*.mp3 und schreibt sounds/metrics.json (für tests/sounds.test.js, ohne ffmpeg in CI).
Aufruf: python3 tools/sound/check.py [--strict] [name ...]
  ohne Namen: alle Dateien messen; --strict: Exit 1, wenn eine der gemessenen Dateien die Grenzwerte ihrer Klasse verletzt."""
import hashlib
import json
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402

from dsp import HERE, LOOP_PAD, SOUNDS, SR, db, lead_silence, loudness, tail_silence  # noqa: E402

with open(os.path.join(HERE, 'limits.json'), encoding='utf-8') as f:
    LIMITS = json.load(f)
METRICS = os.environ.get('METRICS') or os.path.join(HERE, 'metrics.json')


def class_of(name):
    for prefix, cls in LIMITS['rules']:
        if name.startswith(prefix):
            return cls
    return 'stinger'


def probe(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=channels,sample_rate,bit_rate',
                          '-of', 'json', path], capture_output=True, check=True).stdout
    s = json.loads(out)['streams'][0]
    return int(s['channels']), int(s['sample_rate']), int(s.get('bit_rate', 0)) // 1000


def decode_native(path, ch):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, ch)


def seam_db(a):
    """Wie weit die Naht (je 0,5 s vor und nach dem Umlauf) unter das 5-%-Perzentil der 100-ms-Pegel fällt."""
    m = a.mean(axis=1)
    w = SR // 10
    n = len(m) // w
    rms = 20 * np.log10(np.sqrt((m[: n * w].reshape(n, w) ** 2).mean(axis=1)) + 1e-9)
    seam = np.concatenate([rms[-5:], rms[:5]])
    return round(float(np.percentile(rms, 5) - seam.min()), 1)


def seam_click(a):
    """Knacken an der Naht: größte 2. Differenz über den Umlauf, geteilt durch den Median der 1024er-Fenster-Maxima."""
    m = a.mean(axis=1)
    seam = np.abs(np.diff(np.concatenate([m[-64:], m[:64]]), 2)).max()
    w = np.abs(np.diff(m, 2))
    n = len(w) // 1024
    med = np.median(w[: n * 1024].reshape(n, 1024).max(axis=1))
    return round(float(seam / (med + 1e-9)), 1)


def measure(name):
    path = os.path.join(SOUNDS, name + '.mp3')
    ch, sr, kbps = probe(path)
    a = decode_native(path, ch)
    lufs, tp = loudness(a)
    with open(path, 'rb') as f:
        sha = hashlib.sha256(f.read()).hexdigest()
    peak = np.abs(a).max(axis=1)
    m = {'class': class_of(name), 'sha256': sha, 'bytes': os.path.getsize(path), 'channels': ch, 'sample_rate': sr,
         'kbps': kbps, 'duration': round(len(a) / SR, 3), 'lufs': round(lufs, 1), 'tp': round(tp, 1),
         'lead_ms': round(lead_silence(a) / SR * 1000), 'tail_ms': round(tail_silence(a) / SR * 1000),
         'onset_ms': round(int(np.argmax(peak > peak.max() * db(-20))) / SR * 1000)}
    if ch == 2:
        mono, _ = loudness(a.mean(axis=1, keepdims=True))
        m['mono_malus'] = round(lufs - mono - 3.0, 1)
    if name.startswith(tuple(LIMITS['loops'])):
        if m['class'] == 'musik':  # Musik spielt nur zwischen den Polstern (pad_loop)
            n = int(round(LOOP_PAD * SR))
            a = a[n:-n]
        m['seam_db'] = seam_db(a)
        m['seam_click'] = seam_click(a)
    return m


def violations(m):
    c = LIMITS['classes'][m['class']]
    v = []
    lo, hi = c['lufs']
    if not lo <= m['lufs'] <= hi:
        v.append(f"LUFS {m['lufs']} nicht in {lo} … {hi}")
    if m['tp'] > c['tp_max']:
        v.append(f"True Peak {m['tp']} > {c['tp_max']}")
    for key in ('lead_ms', 'tail_ms', 'mono_malus', 'seam_db', 'seam_click', 'onset_ms'):
        lim = c.get(key + '_max')
        if lim is not None and key in m and m[key] > lim:
            v.append(f'{key} {m[key]} > {lim}')
    if m['sample_rate'] != 44100:
        v.append(f"Abtastrate {m['sample_rate']}")
    if m['bytes'] > LIMITS['file_max_bytes']:
        v.append(f"{m['bytes']} Bytes > {LIMITS['file_max_bytes']}")
    return v


def main(argv):
    strict = '--strict' in argv
    names = [a for a in argv if not a.startswith('--')]
    existing = sorted(f[:-4] for f in os.listdir(SOUNDS) if f.endswith('.mp3'))
    metrics = {}
    if os.path.exists(METRICS):
        with open(METRICS, encoding='utf-8') as f:
            metrics = json.load(f)
    todo = names or existing
    bad = 0
    for n in todo:
        metrics[n] = measure(n)
        v = violations(metrics[n])
        if v:
            bad += 1
            print(f'FEHL {n}: ' + '; '.join(v))
    metrics = {n: metrics[n] for n in existing if n in metrics}
    with open(METRICS, 'w', encoding='utf-8') as f:
        json.dump(metrics, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write('\n')
    total = sum(os.path.getsize(os.path.join(SOUNDS, n + '.mp3')) for n in existing)
    print(f'{len(todo)} gemessen, {bad} mit Verstößen; alle Sounds zusammen {total / 1e6:.2f} MB')
    if total > LIMITS['total_max_bytes']:
        print(f"FEHL Größenbudget: {total} > {LIMITS['total_max_bytes']} Bytes")
        bad += 1
    return 1 if strict and bad else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
```

- [ ] **Step 6: Lizenz-Generator und Bauskript** (`tools/sound/licenses.py`, `tools/sound/build.py`)

```python
#!/usr/bin/env python3
"""Schreibt die Zeilen der Werkstatt-Sounds in sounds/LICENSES.md aus credits.json und sources.lock.json.
Aufruf:
  python3 tools/sound/licenses.py --snapshot   einmalig: heutige Zeilen nach tools/sound/alt-licenses.json sichern
  python3 tools/sound/licenses.py              Zeilen aller Namen aus credits.json ersetzen oder anhängen;
                                               Zeilen ohne Datei in sounds/ entfernen
credits.json: { "<name>": { "note": "kurze Beschreibung", "refs": ["quelle:schlüssel", "alt:<name>", "eigen"] } }"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
SOUNDS = os.environ.get('SOUNDS_OUT') or os.path.join(ROOT, 'sounds')
LIC = os.path.join(SOUNDS, 'LICENSES.md')
ALT = os.path.join(HERE, 'alt-licenses.json')
ROW = re.compile(r'^\| `([^`]+)\.mp3` \|')
OWN = 'Eigene Synthese bzw. Mischung in tools/sound (numpy), CC0 1.0 durch den Projektautor'


def rows(text):
    return {m.group(1): line for line in text.splitlines() if (m := ROW.match(line))}


def describe(ref, lock, alt):
    if ref == 'eigen':
        return OWN
    src, key = ref.split(':', 1)
    if src == 'alt':
        cells = [c.strip() for c in alt[key].split('|')]
        return f'aus der früheren Fassung `{key}.mp3` ({cells[3]})'
    e = lock[src]
    f = e['files'][key]
    return f"`{os.path.basename(f['path'])}` ({f['url']}; {e['credit']}; {f['license']} 1.0)"


def line_for(name, c, lock, alt):
    text = '; '.join(describe(r, lock, alt) for r in c['refs'])
    return f"| `{name}.mp3` | CC0 1.0 | {text} | {c['note']} |"


def main(argv):
    with open(LIC, encoding='utf-8') as f:
        text = f.read()
    if '--snapshot' in argv:
        with open(ALT, 'w', encoding='utf-8') as f:
            json.dump(rows(text), f, ensure_ascii=False, indent=1, sort_keys=True)
            f.write('\n')
        print(f'{len(rows(text))} Zeilen gesichert')
        return
    lock = json.load(open(os.path.join(HERE, 'sources.lock.json'), encoding='utf-8'))
    credits = json.load(open(os.path.join(HERE, 'credits.json'), encoding='utf-8'))
    alt = json.load(open(ALT, encoding='utf-8'))
    existing = {f[:-4] for f in os.listdir(SOUNDS) if f.endswith('.mp3')}
    out, seen = [], set()
    for line in text.splitlines():
        m = ROW.match(line)
        if not m:
            out.append(line)
            continue
        name = m.group(1)
        if name not in existing:
            continue  # Datei entfernt: Zeile fällt weg
        seen.add(name)
        out.append(line_for(name, credits[name], lock, alt) if name in credits else line)
    for name in sorted(set(credits) - seen):
        if name in existing:
            out.append(line_for(name, credits[name], lock, alt))
    with open(LIC, 'w', encoding='utf-8') as f:
        f.write('\n'.join(out) + '\n')
    print(f'LICENSES.md: {len(credits)} Werkstatt-Zeilen geschrieben')


if __name__ == '__main__':
    main(sys.argv[1:])
```

```python
#!/usr/bin/env python3
"""Baut Werkstatt-Sounds nach sounds/, prüft sie (check.py --strict) und schreibt ihre LICENSES-Zeilen.
Aufruf: python3 tools/sound/build.py [name ...]   ohne Namen: alle Rezepte
Rezepte liegen in tools/sound/cue_*.py als RECIPES = { name: { 'fn': () -> dict, 'note': str, 'refs': [...] } };
fn liefert { 'a': Array, 'lufs': float, 'tp': float, 'mono': bool, 'br': str }."""
import importlib
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check  # noqa: E402
import licenses  # noqa: E402
from dsp import HERE, encode  # noqa: E402

MODULES = ['cue_loops', 'cue_stinger', 'cue_abstimmung', 'cue_hexe', 'cue_jaeger', 'cue_morgen', 'cue_extra', 'cue_music']
CREDITS = os.path.join(HERE, 'credits.json')


def recipes():
    out = {}
    for m in MODULES:
        if os.path.exists(os.path.join(HERE, m + '.py')):
            out.update(importlib.import_module(m).RECIPES)
    return out


def main(argv):
    all_recipes = recipes()
    names = argv or sorted(all_recipes)
    unknown = [n for n in names if n not in all_recipes]
    if unknown:
        raise SystemExit(f'Unbekannte Rezepte: {unknown}')
    credits = json.load(open(CREDITS, encoding='utf-8')) if os.path.exists(CREDITS) else {}
    for n in names:
        r = all_recipes[n]
        out = r['fn']()
        encode(out['a'], n, out['lufs'], tp=out.get('tp', -1.5), mono=out.get('mono', False), br=out.get('br', '96k'))
        credits[n] = {'note': r['note'], 'refs': r['refs']}
    with open(CREDITS, 'w', encoding='utf-8') as f:
        json.dump(credits, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write('\n')
    licenses.main([])
    return check.main(['--strict', *names])


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
```

Run: `python3 tools/sound/licenses.py --snapshot && python3 tools/sound/check.py`
Expected: `75 Zeilen gesichert`, dann 40 Zeilen `FEHL …` (abstimmung, abstimmung-2, alter, amor, atmo-nacht, bett-dorf, bett-wolf, dieb, dorfdepp, ereignis, ev-fledermaus, floetenspieler, floetenspieler-2, hauptmann, heiler, heiler-2, hexe, hexe-2, jaeger, jaeger-2, liebende, morgen, morgen-2, morgen-3, nacht, nacht-2, nacht-3, opfer, opfer-2, seherin, seherin-2, sieg-dorf, sieg-floete, sieg-verliebte, sieg-werwoelfe, suendenbock, verzauberte, verzauberte-2, werwolf-2, werwolf-3) und `75 gemessen, 40 mit Verstößen; alle Sounds zusammen 8.47 MB`. `tools/sound/metrics.json` ist geschrieben.

- [ ] **Step 7: Fehlschlagender Node-Test** (an `tests/sounds.test.js` anhängen; Imports oben ersetzen)

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { SOUND_NAMES } from '../js/flow.js';
```

```js
const tools = new URL('../tools/sound/', import.meta.url);
const readJson = (name) => JSON.parse(readFileSync(new URL(name, tools), 'utf8'));
const metrics = readJson('metrics.json');
const limits = readJson('limits.json');
const sources = readJson('sources.json');
const files = readdirSync(dir).filter((f) => f.endsWith('.mp3'));

// Noch nicht überarbeitete Dateien (verletzen die Grenzwerte). Jeder Werkstatt-Task streicht seine Namen; am Ende leer.
const PENDING = new Set([
  'abstimmung', 'abstimmung-2', 'alter', 'amor', 'atmo-nacht', 'bett-dorf', 'bett-wolf', 'dieb', 'dorfdepp', 'ereignis',
  'ev-fledermaus', 'floetenspieler', 'floetenspieler-2', 'hauptmann', 'heiler', 'heiler-2', 'hexe', 'hexe-2', 'jaeger',
  'jaeger-2', 'liebende', 'morgen', 'morgen-2', 'morgen-3', 'nacht', 'nacht-2', 'nacht-3', 'opfer', 'opfer-2', 'seherin',
  'seherin-2', 'sieg-dorf', 'sieg-floete', 'sieg-verliebte', 'sieg-werwoelfe', 'suendenbock', 'verzauberte',
  'verzauberte-2', 'werwolf-2', 'werwolf-3',
]);

test('Alle Sounds zusammen höchstens 20 MB, jede Datei höchstens 1 MiB', () => {
  let total = 0;
  for (const f of files) {
    const size = statSync(new URL(f, dir)).size;
    assert.ok(size <= limits.file_max_bytes, `${f}: ${size} Bytes`);
    total += size;
  }
  assert.ok(total <= limits.total_max_bytes, `zusammen ${total} Bytes`);
});

test('metrics.json ist aktuell (SHA-256 je Datei)', () => {
  for (const f of files) {
    const name = f.slice(0, -4);
    const sha = createHash('sha256').update(readFileSync(new URL(f, dir))).digest('hex');
    assert.equal(metrics[name]?.sha256, sha, `${name}: python3 tools/sound/check.py ${name}`);
  }
});

test('Grenzwerte je Klasse: Lautheit, True Peak, Stille, Mono, Naht, 44,1 kHz', () => {
  const bad = [];
  for (const [name, m] of Object.entries(metrics)) {
    if (PENDING.has(name)) continue;
    const c = limits.classes[m.class];
    const v = [];
    if (m.lufs < c.lufs[0] || m.lufs > c.lufs[1]) v.push(`LUFS ${m.lufs}`);
    if (m.tp > c.tp_max) v.push(`True Peak ${m.tp}`);
    for (const k of ['lead_ms', 'tail_ms', 'mono_malus', 'seam_db', 'seam_click', 'onset_ms']) {
      if (c[`${k}_max`] !== undefined && m[k] !== undefined && m[k] > c[`${k}_max`]) v.push(`${k} ${m[k]}`);
    }
    if (m.sample_rate !== 44100) v.push(`${m.sample_rate} Hz`);
    if (v.length) bad.push(`${name}: ${v.join(', ')}`);
  }
  assert.deepEqual(bad, []);
});

test('PENDING nennt nur vorhandene Dateien', () => {
  for (const n of PENDING) assert.ok(metrics[n], n);
});

test('LICENSES.md: keine CC-BY- oder GPL-Dateien aus Stendhal, keine verwaisten Zeilen', () => {
  for (const n of sources.stendhal.forbidden) assert.ok(!licenses.includes(`${n}.`), n);
  for (const m of licenses.matchAll(/^\| `([^`]+)\.mp3` \|/gm)) assert.ok(files.includes(`${m[1]}.mp3`), `Zeile ohne Datei: ${m[1]}`);
});
```

Run (vor Step 6 ausgeführt): `node --test tests/sounds.test.js`
Expected: FAIL mit `ENOENT … tools/sound/metrics.json`. Nach Step 6: PASS.

- [ ] **Step 8: Alles grün**

Run: `TMPDIR=$(mktemp -d) python3 tools/sound/test_dsp.py && node --test tests/*.test.js`
Expected: alle `ok`, Node-Tests PASS.

- [ ] **Step 9: Commit**

```bash
git add .gitignore tools/sound/ tests/sounds.test.js
git commit -m "Sound-Werkstatt: DSP-Bausteine, gepinnte CC0-Quellen, Messung, Lizenz-Generator, 20-MB-Budget-Test"
```

**Behebt:** FOLEY-11 (nur der Teil Größenbudget, sonst E8), FOLEY-16 (Prüfregel Stille/Hit als Test), FOLEY Kap. 13 (Lizenzpflege)

---

### Task 7.16: Schleifen reparieren: Naht `atmo-nacht`, Klick `bett-wolf`, Dual-Mono, Sprachband `atmo-tag`

**Files:**
- Create: `tools/sound/cue_loops.py`
- Modify (generiert): `sounds/atmo-nacht.mp3`, `sounds/bett-wolf.mp3`, `sounds/atmo-tag.mp3`, `sounds/atmo-baeume.mp3`, `sounds/atmo-grillen.mp3`, `sounds/atmo-bach.mp3`, `sounds/LICENSES.md`, `tools/sound/credits.json`, `tools/sound/metrics.json`
- Modify: `tests/sounds.test.js` (PENDING)

**Interfaces:**
- Consumes: `dsp.load('alt:…')`, `loopify`, `quiet_seam`, `peq`, `narrow`, `build.py` (Task 7.15)
- Produces: Schleifen mit Naht-Einbruch ≤ 3 dB und Naht-Klick ≤ 10 (Messung `seam_db`, `seam_click`)

- [ ] **Step 1: Test verschärfen** (`tests/sounds.test.js`): aus `PENDING` die Namen `'atmo-nacht'` und `'bett-wolf'` streichen.

Run: `node --test tests/sounds.test.js`
Expected: FAIL in „Grenzwerte je Klasse“ mit `atmo-nacht: mono_malus 2.7, seam_db 14.2, …, 48000 Hz` und `bett-wolf: seam_click 49.3`.

- [ ] **Step 2: Rezepte** (`tools/sound/cue_loops.py`)

```python
"""Schleifen reparieren (FOLEY-04, AUDIO-FB-05, AUDIO-FB-13, FOLEY-14, FOLEY-20).
Material: die heutigen Dateien (tools/raw/alt/). Alle Pegel linear (kein dynamisches loudnorm an Nähten)."""
import numpy as np

from dsp import SR, db, load, loopify, loudness, narrow, peq, quiet_seam

SPEECH = (2500, -4.0)  # Sprachlücke: −4 dB bei 2,5 kHz, eine Oktave breit


def level(name):
    lufs, _ = loudness(load('alt:' + name, norm=False))
    return round(lufs, 1)


def atmo_nacht():
    """60-s-Datei blendet an beiden Enden aus und ein (19-dB-Loch): Ränder weg, Ende in den Anfang überblenden."""
    a = load('alt:atmo-nacht', norm=False)  # 48 kHz → 44,1 kHz beim Laden
    a = a[2 * SR: -2 * SR]
    a = quiet_seam(loopify(a, 3.0))
    return {'a': narrow(a, 0.6), 'lufs': -27.0, 'tp': -6.0, 'br': '96k'}


def bett_wolf():
    """Klick an der Naht: Schleife neu überblenden, linear pegeln."""
    a = load('alt:bett-wolf', norm=False)
    return {'a': quiet_seam(loopify(a, 1.5)), 'lufs': -25.0, 'tp': -6.5, 'mono': True, 'br': '64k'}


def mono_loop(name):
    """Dual-Mono (Korrelation 1,0) als Mono 64 kbps: halbe Datei, halber dekodierter Speicher."""
    def fn():
        a = load('alt:' + name, norm=False)
        return {'a': quiet_seam(a), 'lufs': level(name), 'tp': -6.0, 'mono': True, 'br': '64k'}
    return fn


def compress(a, win=2.0, ratio=2.0):
    """Langsamer Kompressor über 2-s-RMS: Pegelspitzen über dem Median im Verhältnis ratio absenken (kreisförmig für Schleifen)."""
    m = (a ** 2).mean(axis=1)
    w = int(win * SR)
    k = np.ones(w) / w
    rms = np.sqrt(np.convolve(np.concatenate([m[-w:], m, m[:w]]), k, 'same')[w:-w]) + 1e-9
    lvl = 20 * np.log10(rms)
    over = np.maximum(0, lvl - np.median(lvl))
    return (a * db(-over * (1 - 1 / ratio))[:, None]).astype(np.float32)


def atmo_tag():
    """Pegelspanne 21 dB und Schwerpunkt im Sprachband: komprimieren, −4 dB bei 2,5 kHz."""
    a = load('alt:atmo-tag', norm=False)
    return {'a': quiet_seam(peq(compress(a), *SPEECH)), 'lufs': -27.0, 'tp': -6.0, 'br': '96k'}


RECIPES = {
    'atmo-nacht': {'fn': atmo_nacht, 'note': 'Schleife neu überblendet (3 s), 44,1 kHz, schmaler', 'refs': ['alt:atmo-nacht']},
    'bett-wolf': {'fn': bett_wolf, 'note': 'Schleife neu überblendet, linear gepegelt', 'refs': ['alt:bett-wolf']},
    'atmo-tag': {'fn': atmo_tag, 'note': 'Komprimiert, Sprachband −4 dB', 'refs': ['alt:atmo-tag']},
}
for n in ('atmo-baeume', 'atmo-grillen', 'atmo-bach'):
    RECIPES[n] = {'fn': mono_loop(n), 'note': 'Als Mono gespeichert (war Dual-Mono)', 'refs': ['alt:' + n]}
```

- [ ] **Step 3: Bauen**

Run: `python3 tools/sound/build.py atmo-nacht bett-wolf atmo-tag atmo-baeume atmo-grillen atmo-bach`
Expected (Größen ±5 %):
```
atmo-nacht                53.0 s   621 KB   -27.0 LUFS
bett-wolf                 22.5 s   176 KB   -25.0 LUFS
atmo-tag                  47.0 s   551 KB   -27.0 LUFS
atmo-baeume               48.0 s   375 KB   -26.5 LUFS
atmo-grillen              30.0 s   234 KB   -31.1 LUFS
atmo-bach                 32.0 s   250 KB   -30.4 LUFS
LICENSES.md: <Anzahl> Werkstatt-Zeilen geschrieben
6 gemessen, 0 mit Verstößen; alle Sounds zusammen …
```

- [ ] **Step 4: Grün und hören**

Run: `node --test tests/*.test.js`
Expected: PASS. Hörprobe: `ffplay -loop 3 -nodisp sounds/atmo-nacht.mp3` und `sounds/bett-wolf.mp3` über die Naht (kein Loch, kein Klick).

- [ ] **Step 5: Commit**

```bash
git add tools/sound/cue_loops.py tools/sound/credits.json tools/sound/metrics.json sounds/ tests/sounds.test.js
git commit -m "Sounds: Schleifen ohne Naht-Loch und Klick, Dual-Mono als Mono, Atmo Tag ruhiger"
```

**Behebt:** FOLEY-04, AUDIO-FB-05, AUDIO-FB-13, FOLEY-14, FOLEY-20

---

### Task 7.17: Stinger überarbeiten: Hit auf 0,25 s, Stille weg, mono-tauglich, Obertöne; Grenzwert-Test

**Files:**
- Create: `tools/sound/cue_stinger.py`
- Modify (generiert): 28 Stinger und Finale aus `CUTS` (siehe Code), `sounds/ev-fledermaus.mp3`, `sounds/LICENSES.md`, `tools/sound/credits.json`, `tools/sound/metrics.json`
- Modify: `tests/sounds.test.js` (PENDING)

**Interfaces:**
- Consumes: `dsp.*`, `build.py` (Task 7.15)
- Produces: alle Bestands-Stinger 2,4–4,5 s (Finale 10 s), −16 LUFS (Seherin −19,5), Mono-Malus ≤ 1,5 dB

- [ ] **Step 1: Test verschärfen** (`tests/sounds.test.js`): aus `PENDING` streichen: `'alter', 'amor', 'dieb', 'dorfdepp', 'ereignis', 'ev-fledermaus', 'floetenspieler', 'floetenspieler-2', 'hauptmann', 'heiler', 'heiler-2', 'liebende', 'nacht', 'nacht-2', 'nacht-3', 'opfer', 'opfer-2', 'seherin', 'seherin-2', 'sieg-dorf', 'sieg-floete', 'sieg-verliebte', 'sieg-werwoelfe', 'suendenbock', 'verzauberte', 'verzauberte-2', 'werwolf-2', 'werwolf-3'`.

Run: `node --test tests/sounds.test.js`
Expected: FAIL mit 28 Zeilen, u. a. `alter: lead_ms 39, mono_malus 3.5, onset_ms 329`, `seherin-2: LUFS -20.9, lead_ms 164, …`.

- [ ] **Step 2: Rezepte** (`tools/sound/cue_stinger.py`)

```python
"""Überarbeitung der vorhandenen Stinger (FOLEY-02, -05, -06, -16): Erkennungsmerkmal nach vorn, Hit auf 0,25 s
(Knopf-Stinger: Einsatz sofort), Stille weg, Länge 2,5–4,5 s, mono-tauglich, Obertöne für Handy-Lautsprecher.
Material: die heutigen Dateien (tools/raw/alt/, über fetch.py --alt)."""
import numpy as np

from dsp import SR, fade, load, loudness, narrow, presence, ring, trim_lead, trim_tail

PRE = 0.25  # s vor dem Hit (Kartendrehung: TIMING.reveal)

# name: (Modus, Länge in s, Optionen)
#   'onset': ab dem ersten Einsatz (Stille vorn weg), Hit ≈ 0
#   'loud':  Hit = stärkster Anstieg vor der lautesten Stelle; die 0,25 s davor bleiben als Vorlauf
#   'rise':  Hit = stärkster Anstieg der ganzen Datei, 0,25 s Vorlauf
#   Optionen: knopf (Einsatz ≤ 20 ms), presence (Obertöne), lufs (Ziel), br (Bitrate)
CUTS = {
    'nacht': ('loud', 4.5, {}), 'nacht-2': ('loud', 4.5, {}), 'nacht-3': ('loud', 4.5, {}),
    'werwolf': ('loud', 4.0, {}), 'werwolf-2': ('loud', 4.0, {}), 'werwolf-3': ('loud', 4.0, {}),
    'dieb': ('rise', 3.0, {}), 'amor': ('rise', 3.5, {}), 'liebende': ('onset', 2.85, {'presence': True}),
    'heiler': ('onset', 3.0, {}), 'heiler-2': ('onset', 3.0, {}),
    'seherin': ('onset', 3.5, {'lufs': -19.5}), 'seherin-2': ('onset', 3.5, {'lufs': -19.5}),
    'floetenspieler': ('onset', 3.5, {}), 'floetenspieler-2': ('onset', 3.5, {}),
    'verzauberte': ('loud', 3.0, {}), 'verzauberte-2': ('loud', 3.0, {}),
    'opfer': ('onset', 4.5, {'presence': True}), 'opfer-2': ('onset', 4.5, {'presence': True}),
    'ereignis': ('onset', 3.0, {'presence': True}), 'hauptmann': ('onset', 4.0, {}),
    'suendenbock': ('onset', 2.5, {'knopf': True}), 'dorfdepp': ('onset', 2.5, {'knopf': True}),
    'alter': ('onset', 3.0, {'knopf': True}),
    'sieg-dorf': ('onset', 10.0, {'br': '112k'}), 'sieg-werwoelfe': ('onset', 10.0, {'br': '112k'}),
    'sieg-verliebte': ('onset', 10.0, {'br': '112k'}), 'sieg-floete': ('onset', 10.0, {'br': '112k'}),
}


def envelope(a, win=0.01):
    m = np.abs(a).max(axis=1)
    w = int(win * SR)
    n = len(m) // w
    return 20 * np.log10(m[: n * w].reshape(n, w).max(axis=1) + 1e-9), win


def onset(a, rel_db=-20.0):
    """Erster Zeitpunkt (s), an dem das Signal rel_db unter seiner Spitze überschreitet."""
    env, win = envelope(a)
    return float(np.argmax(env > env.max() + rel_db) * win)


def rise(a, lo=0.0, hi=None):
    """Zeitpunkt (s) des stärksten Pegelanstiegs (über 50 ms) im Bereich lo … hi."""
    env, win = envelope(a)
    d = env[5:] - env[:-5]
    i0, i1 = int(lo / win), int((hi if hi is not None else len(env) * win) / win)
    i1 = max(i0 + 1, min(i1, len(d)))
    return float((i0 + int(np.argmax(d[i0:i1])) + 5) * win)


def loudest(a, span=0.4):
    m = (a ** 2).mean(axis=1)
    w = int(span * SR)
    c = np.convolve(m, np.ones(w) / w, 'valid')
    return float(np.argmax(c) / SR)


def mono_malus(a):
    st, _ = loudness(a)
    mo, _ = loudness(a.mean(axis=1, keepdims=True))
    return st - mo - 3.0


def mono_safe(a, limit=1.2):
    """Stereobild schrittweise schmaler, bis die Mono-Summe höchstens limit dB leiser ist (FOLEY-05)."""
    for side in (1.0, 0.7, 0.5, 0.35, 0.25, 0.15):
        b = narrow(a, side) if side < 1 else a
        if mono_malus(b) <= limit:
            return b
    return narrow(a, 0.1)


def cut(name):
    mode, length, opt = CUTS[name]
    a = load('alt:' + name)
    if mode == 'onset':
        start = max(0.0, onset(a) - (0.01 if opt.get('knopf') else 0.005))
    else:
        loud = loudest(a)
        hit = rise(a, max(0.0, loud - 0.5), loud + 0.4) if mode == 'loud' else rise(a)
        start = max(0.0, hit - PRE)
    out = a[int(start * SR): int((start + length) * SR)]
    if len(out) < 0.75 * length * SR:  # Höhepunkt lag am Dateiende: mit Hallfahne auf Länge bringen
        out = ring(out, 0.8 * length)
    out = fade(out, 0.003, min(0.6, len(out) / SR / 4))
    out = trim_tail(out, keep=0.03)  # MP3 hängt selbst noch ≈ 50 ms an
    if mode == 'onset':
        out = trim_lead(out)
    if opt.get('presence'):
        out = presence(out)
    out = mono_safe(out)
    return {'a': out, 'lufs': opt.get('lufs', -16.0), 'tp': -1.5, 'br': opt.get('br', '96k')}


def fledermaus():
    """ev-fledermaus: nur True Peak unter −3 dBTP, Lautheit bleibt."""
    a = load('alt:ev-fledermaus', norm=False)
    lufs, _ = loudness(a)
    return {'a': a, 'lufs': lufs, 'tp': -3.5, 'mono': True, 'br': '64k'}


RECIPES = {n: {'fn': (lambda n=n: cut(n)), 'note': f'Überarbeitet: gekürzt ({CUTS[n][1]:g} s), Hit vorn, mono-tauglich',
               'refs': ['alt:' + n]} for n in CUTS}
RECIPES['ev-fledermaus'] = {'fn': fledermaus, 'note': 'True Peak gesenkt', 'refs': ['alt:ev-fledermaus']}
```

- [ ] **Step 3: Bauen**

Run: `python3 tools/sound/build.py $(python3 -c "import sys; sys.path.insert(0, 'tools/sound'); import cue_stinger; print(' '.join(cue_stinger.RECIPES))")`
Expected: 29 Zeilen `name  Länge  KB  -16.0 LUFS` (Seherin `-19.5`, ev-fledermaus `-23.1`), dann `29 gemessen, 0 mit Verstößen`.

- [ ] **Step 4: Grün und hören**

Run: `node --test tests/*.test.js`
Expected: PASS. Hörprobe gegen die alten Fassungen (`tools/raw/alt/`): Erkennungsmerkmal (Glocke, Heulen, Kristall, Flöte) kommt sofort; wo ein Schnitt das Merkmal verfehlt, `CUTS` dieses Namens von `'loud'` auf `'rise'` bzw. `'onset'` ändern und nur diesen Namen neu bauen.

- [ ] **Step 5: Commit**

```bash
git add tools/sound/cue_stinger.py tools/sound/credits.json tools/sound/metrics.json sounds/ tests/sounds.test.js
git commit -m "Sounds: Stinger kürzer, Hit vorn, ohne Stille, mono-tauglich, hörbar auf Handy-Lautsprechern"
```

**Behebt:** FOLEY-02, FOLEY-05, FOLEY-06, FOLEY-16

---

### Task 7.18: VSCO-2-CE-Sampler (echte Instrumente)

**Files:**
- Create: `tools/sound/vsco.py`, `tools/sound/test_vsco.py`

**Interfaces:**
- Consumes: `tools/raw/vsco/core/` (fetch.py vsco, Task 7.15), `dsp.load`, `dsp.SR`
- Produces: `midi(name) → int`, `note(inst, pitch, dur, vel=0.6, release=0.6, attack=0.0) → Array`, `chord(inst, pitches, dur, vel, release, attack, spread)`, `drum(piece, layer=2, rr=1, rate=1.0)` mit `piece ∈ kick, lowtom, hightom, snare, snare-rim, sidestick, crash, crash2, ride, ride-bell, hat-*`. Instrumente: `string-section` (Tasten 34–91), `double-bass-plucked` (26–62), `french-horn` (34–82), `trumpet` (51–86), `flute` (58–98), `clarinet` (48–88), `upright-piano` (21–108), `acoustic-kit`.

- [ ] **Step 1: Fehlschlagender Test** (`tools/sound/test_vsco.py`)

```python
#!/usr/bin/env python3
"""Tests des VSCO-Samplers (braucht tools/raw/vsco/ aus fetch.py vsco). Aufruf: python3 tools/sound/test_vsco.py"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402

from dsp import SR  # noqa: E402
from vsco import chord, drum, midi, note, regions  # noqa: E402


def pitch(a):
    m = a.mean(axis=1)[int(0.2 * SR): int(1.0 * SR)]
    spec = np.abs(np.fft.rfft(m * np.hanning(len(m))))
    f = np.fft.rfftfreq(len(m), 1 / SR)
    band = (f > 50) & (f < 2000)
    return float(f[band][np.argmax(spec[band])])


def test_notennamen():
    assert midi('C4') == 60 and midi('D2') == 38 and midi('F#3') == 54 and midi('Bb2') == 46 and midi('H3') == 59


def test_regionen_gelesen():
    for inst in ('string-section', 'double-bass-plucked', 'french-horn', 'flute', 'clarinet', 'upright-piano', 'acoustic-kit'):
        assert len(regions(inst)) >= 10, inst


def test_tonhoehe_stimmt():
    for inst, name, hz in (('string-section', 'A3', 220.0), ('french-horn', 'D3', 146.8), ('double-bass-plucked', 'A2', 110.0)):
        got = pitch(note(inst, name, 1.2, vel=0.7))
        k = max(1, round(got / hz))  # stärkster Teilton darf ein Oberton sein (Horn: 3. Teilton)
        assert abs(1200 * np.log2(got / (k * hz))) < 60, f'{inst} {name}: {got:.1f} Hz'


def test_gehaltene_note_ist_lang_genug():
    a = note('string-section', 'D3', 8.0, vel=0.5, release=1.0)
    assert len(a) == 9 * SR
    assert np.abs(a[7 * SR: 8 * SR]).max() > 0.01


def test_akkord_und_trommel():
    assert chord('string-section', ['D3', 'F3', 'A3'], 1.0).shape[1] == 2
    assert len(drum('kick', 2, rate=0.6)) > len(drum('kick', 2))


if __name__ == '__main__':
    failed = 0
    for name, fn in sorted(globals().items()):
        if name.startswith('test_') and callable(fn):
            try:
                fn()
                print(f'ok   {name}')
            except AssertionError as e:
                failed += 1
                print(f'FEHL {name}: {e}')
    sys.exit(1 if failed else 0)
```

Run: `python3 tools/sound/test_vsco.py`
Expected: `ModuleNotFoundError: No module named 'vsco'`

- [ ] **Step 2: Sampler** (`tools/sound/vsco.py`)

```python
"""Sampler für das VSCO-2-CE-Paket (agentsynth core): liest die SFZ-Dateien und spielt Noten als numpy-Arrays.
Instrumente: string-section, double-bass-plucked, french-horn, trumpet, flute, clarinet, upright-piano, acoustic-kit.
(Keine Harfe, Celli, Pauke oder Gran Cassa im Paket: Harfe → upright-piano leise und hell, Pauke/Gran Cassa → acoustic-kit
kick/lowtom tiefer gestimmt mit Hall.)"""
import functools
import os
import re

import numpy as np

from dsp import RAW, SR, load

ROOT = os.path.join(RAW, 'vsco', 'core')
NOTES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11, 'H': 11}


def midi(name):
    """'D2' → 38, 'F#3' → 54, 'Bb2' → 46 (C4 = 60)."""
    m = re.fullmatch(r'([A-H])([#b]?)(-?\d)', name)
    if not m:
        raise ValueError(name)
    return 12 * (int(m.group(3)) + 1) + NOTES[m.group(1)] + {'#': 1, 'b': -1, '': 0}[m.group(2)]


@functools.lru_cache(maxsize=None)
def regions(inst):
    text = open(os.path.join(ROOT, inst, inst + '.sfz'), encoding='utf-8').read()
    out = []
    for block in text.split('<region>')[1:]:
        kv = dict(re.findall(r'(\w+)=(\S+)', block))
        key = kv.get('key')
        out.append({'sample': kv['sample'], 'lo': int(kv.get('lokey', key or 0)), 'hi': int(kv.get('hikey', key or 127)),
                    'center': int(kv.get('pitch_keycenter', key or 60)), 'lovel': int(kv.get('lovel', 1)),
                    'hivel': int(kv.get('hivel', 127)), 'loop': (int(kv['loop_start']), int(kv['loop_end']))
                    if 'loop_start' in kv else None})
    return out


@functools.lru_cache(maxsize=None)
def sample(inst, name):
    return load(os.path.join(ROOT, inst, 'samples', name), norm=False)


def region(inst, note, vel):
    v = max(1, min(127, int(vel * 127)))
    hits = [r for r in regions(inst) if r['lo'] <= note <= r['hi'] and r['lovel'] <= v <= r['hivel']]
    if not hits:  # außerhalb des Umfangs: nächstliegende Region
        hits = sorted(regions(inst), key=lambda r: abs(r['center'] - note))[:1]
    return hits[0]


def repitch(a, ratio):
    if ratio == 1:
        return a
    n = int(len(a) / ratio)
    x = np.arange(n) * ratio
    return np.stack([np.interp(x, np.arange(len(a)), a[:, c]) for c in range(2)], axis=1).astype(np.float32)


def note(inst, pitch, dur, vel=0.6, release=0.6, attack=0.0):
    """Eine Note: pitch als Name ('D3') oder MIDI-Zahl; dur in s (gehalten), danach release in s.
    Gehaltene Instrumente schleifen über die SFZ-Loop-Punkte; vel 0…1 wählt leise/laute Aufnahme und Pegel."""
    m = midi(pitch) if isinstance(pitch, str) else pitch
    r = region(inst, m, vel)
    a = sample(inst, r['sample'])
    ratio = 2 ** ((m - r['center']) / 12)
    need = int((dur + release) * SR * ratio) + 1
    if r['loop'] and len(a) < need:
        s, e = r['loop']
        body = a[s:e]
        reps = int(np.ceil((need - s) / max(1, len(body))))
        a = np.concatenate([a[:s]] + [body] * reps)
    y = repitch(a, ratio)
    n = min(len(y), int((dur + release) * SR))
    y = y[:n].copy()
    env = np.ones(n, np.float32)
    k = int(dur * SR)
    if k < n:
        env[k:] = np.linspace(1, 0, n - k, dtype=np.float32)
    if attack:
        a_n = min(n, int(attack * SR))
        env[:a_n] *= np.linspace(0, 1, a_n, dtype=np.float32)
    return (y * env[:, None] * (0.35 + 0.65 * vel)).astype(np.float32)


def drum(piece, layer=2, rr=1, rate=1.0):
    """Schlagzeug-Sample direkt nach Name, z. B. drum('kick', 3) oder drum('lowtom', 2, rate=0.7) (tiefer = Pauken-Ersatz)."""
    names = sorted(f for f in os.listdir(os.path.join(ROOT, 'acoustic-kit', 'samples'))
                   if re.fullmatch(fr'{piece}_L\d+_rr\d+\.flac', f))
    if not names:
        raise FileNotFoundError(piece)
    want = f'{piece}_L{layer}_rr{rr}.flac'
    a = sample('acoustic-kit', want if want in names else names[-1])
    return repitch(a, rate)


def chord(inst, pitches, dur, vel=0.6, release=0.8, attack=0.0, spread=0.0):
    """Mehrere Noten gleichzeitig (spread: Versatz in s je Note, z. B. für ein Arpeggio)."""
    parts = [note(inst, p, dur, vel, release, attack) for p in pitches]
    n = max(len(p) for p in parts) + int(spread * SR * len(parts))
    out = np.zeros((n, 2), np.float32)
    for i, p in enumerate(parts):
        j = int(i * spread * SR)
        out[j:j + len(p)] += p
    return out / np.sqrt(len(parts))


def check():
    """Druckt Umfang und Sample-Anzahl je Instrument (Schritt „Instrumente prüfen“)."""
    for inst in sorted(os.listdir(ROOT)):
        if os.path.exists(os.path.join(ROOT, inst, inst + '.sfz')):
            rs = regions(inst)
            print(f"{inst:22s} {len(rs):3d} Regionen, Tasten {min(r['lo'] for r in rs)}–{max(r['hi'] for r in rs)}")


if __name__ == '__main__':
    check()
```

- [ ] **Step 3: Grün und Umfang prüfen**

Run: `python3 tools/sound/test_vsco.py && python3 tools/sound/vsco.py`
Expected: fünf `ok`, dann
```
acoustic-kit            52 Regionen, Tasten 35–57
clarinet                20 Regionen, Tasten 48–88
double-bass-plucked     10 Regionen, Tasten 26–62
electric-guitar         32 Regionen, Tasten 38–88
flute                   19 Regionen, Tasten 58–98
french-horn             18 Regionen, Tasten 34–82
string-section          30 Regionen, Tasten 34–91
trumpet                 20 Regionen, Tasten 51–86
upright-piano           69 Regionen, Tasten 21–108
```

- [ ] **Step 4: Commit**

```bash
git add tools/sound/vsco.py tools/sound/test_vsco.py
git commit -m "Sound-Werkstatt: Sampler für VSCO 2 CE (Streicher, Horn, Holz, Klavier, Schlagzeug)"
```

**Behebt:** Voraussetzung für FOLEY-01 und FOLEY-03 (kein eigener Befund)

---

### Task 7.19: Abstimmung: Trommel + Spannungsakkord, 3 + 1 Fassungen

**Files:**
- Create: `tools/sound/cue_abstimmung.py`
- Create (generiert): `sounds/abstimmung-3.mp3`, `sounds/abstimmung-4.mp3`; Modify (generiert): `sounds/abstimmung.mp3`, `sounds/abstimmung-2.mp3`, `sounds/LICENSES.md`, `tools/sound/credits.json`, `tools/sound/metrics.json`
- Modify: `tests/sounds.test.js` (PENDING)

**Interfaces:**
- Consumes: `vsco.chord`, `vsco.drum` (Task 7.18), `dsp.*`
- Produces: `abstimmung`, `-2`, `-3` (Grundfassungen), `abstimmung-4` (harte Fassung ab Stufe 2; eingetragen in Task 7.26)

- [ ] **Step 1: Test verschärfen**: aus `PENDING` `'abstimmung'` und `'abstimmung-2'` streichen.

Run: `node --test tests/sounds.test.js`
Expected: FAIL mit `abstimmung: tail_ms 470` und `abstimmung-2: LUFS -17.2`.

- [ ] **Step 2: Rezepte** (`tools/sound/cue_abstimmung.py`)

```python
"""Abstimmung (FOLEY-03, Pflicht des Nutzers): tiefe Trommel + Spannungsakkord, Gemurmel reißt am Hit ab.
Hit auf 0,25 s. V1 ein Schlag · V2 zwei Schläge (Herzschlag) + Cluster · V3 kurzer Wirbel + Schlag, Akkord höher ·
V4 (Stufe ≥ 2) drei Schläge + Blech."""
import numpy as np

from dsp import Mix, SR, fade, finish, load, lp, reverb_ms
from vsco import chord, drum

HIT = 0.25
LEN = 3.5


def gran_cassa(layer=3):
    """Gran-Cassa-Ersatz: Bassdrum tiefer gestimmt, dunkel, mit Raum."""
    k = drum('kick', layer, rate=0.6)
    t = drum('lowtom', 2, rate=0.55)
    n = max(len(k), len(t))
    a = np.zeros((n, 2), np.float32)
    a[: len(k)] += k
    a[: len(t)] += t * 0.5
    return reverb_ms(lp(a, 900), 1.6, 0.3)


def swell(a, dip=0.45, t_dip=0.35, t_up=2.0):
    """sfz → piano → crescendo: Akkord sticht, fällt zurück und wächst wieder bis zum offenen Ende."""
    n = len(a)
    t = np.arange(n) / SR
    env = np.interp(t, [0, 0.05, t_dip, t_dip + t_up, n / SR], [1, 1, dip, 0.9, 0.9]).astype(np.float32)
    return a * env[:, None]


def murmur():
    """0,25 s Gemurmel aus der alten Abstimmung, das am Hit abrupt endet (10 ms)."""
    a = load('alt:abstimmung', start=3.9, dur=HIT)
    return fade(a, 0.02, 0.01)


def stinger(hits, pitches, inst='string-section', roll=False):
    m = Mix(LEN)
    m.add(murmur(), 0, -10)
    if roll:
        for i in range(6):
            m.add(drum('lowtom', 1, rr=1 + i % 2, rate=0.8), HIT - 0.24 + i * 0.04, -14 + i)
    for i, t in enumerate(hits):
        m.add(gran_cassa(3 if i == len(hits) - 1 else 2), HIT + t, 0)
    m.add(swell(chord(inst, pitches, LEN - HIT - 0.4, vel=0.85, release=0.4)), HIT, -4)
    return finish(m.buf, 0.5)


def v(hits, pitches, inst='string-section', roll=False):
    return lambda: {'a': stinger(hits, pitches, inst, roll), 'lufs': -16.0, 'tp': -1.5}


SRC = ['alt:abstimmung', 'vsco:pack', 'eigen']
RECIPES = {
    'abstimmung': {'fn': v([0], ['D3', 'A3', 'F4', 'Eb5']), 'note': 'Trommel + d-Moll mit kleiner None', 'refs': SRC},
    'abstimmung-2': {'fn': v([0, 0.42], ['D3', 'Eb3', 'A3', 'D4']), 'note': 'Zwei Schläge + Cluster', 'refs': SRC},
    'abstimmung-3': {'fn': v([0], ['A3', 'D4', 'F4', 'Bb4'], roll=True), 'note': 'Wirbel + Schlag, Akkord höher', 'refs': SRC},
    'abstimmung-4': {'fn': v([0, 0.4, 0.8], ['D3', 'F3', 'A3', 'Eb4'], inst='french-horn'),
                     'note': 'Stufe ≥ 2: drei Schläge + Blech', 'refs': SRC},
}
```

- [ ] **Step 3: Bauen**

Run: `python3 tools/sound/build.py abstimmung abstimmung-2 abstimmung-3 abstimmung-4`
Expected: vier Zeilen à ≈ 3,4 s und −16,0 LUFS, `4 gemessen, 0 mit Verstößen`.

- [ ] **Step 4: Grün und hören**

Run: `node --test tests/*.test.js`
Expected: PASS. Hörprobe: Gemurmel reißt am Schlag ab, Akkord sticht, fällt zurück und wächst bis zum Ende.

- [ ] **Step 5: Commit**

```bash
git add tools/sound/cue_abstimmung.py tools/sound/credits.json tools/sound/metrics.json sounds/ tests/sounds.test.js
git commit -m "Sounds: Abstimmung mit Trommel und Spannungsakkord in vier Fassungen"
```

**Behebt:** FOLEY-03

---

### Task 7.20: Hexe: drei verschiedene Lacher

**Files:**
- Create: `tools/sound/cue_hexe.py`
- Create (generiert): `sounds/hexe-3.mp3`; Modify (generiert): `sounds/hexe.mp3`, `sounds/hexe-2.mp3`, `sounds/LICENSES.md`, `tools/sound/credits.json`, `tools/sound/metrics.json`
- Modify: `tests/sounds.test.js` (PENDING)

**Interfaces:**
- Consumes: `stendhal:witch-cackle-1`, `stendhal:laugh-evil-01`, `stendhal:laugh-evil-02` (alle CC0), `vsco.chord`
- Produces: `hexe`, `hexe-2`, `hexe-3` (Task 7.26 trägt `hexe-3` ein)

- [ ] **Step 1: Test verschärfen**: aus `PENDING` `'hexe'` und `'hexe-2'` streichen.

Run: `node --test tests/sounds.test.js`
Expected: FAIL mit `hexe: tail_ms 190` und `hexe-2: LUFS -17.1`.

- [ ] **Step 2: Rezepte** (`tools/sound/cue_hexe.py`)

```python
"""Hexe (FOLEY-08): drei verschiedene Lacher (Stendhal, alle CC0) über Kesselblubbern, Hit auf 0,25 s."""
import numpy as np

from dsp import Mix, fade, finish, load, reverb_ms, trim_lead
from vsco import chord

HIT = 0.25
LEN = 3.5


def kessel():
    """Blubbern und Feuer aus der alten Hexe (die ersten 2,4 s)."""
    return fade(load('alt:hexe', start=0.0, dur=2.4), 0.01, 0.8)


def stinger(laugh, accent):
    m = Mix(LEN)
    m.add(kessel(), 0, -12)
    m.add(reverb_ms(trim_lead(load(laugh)), 1.2, 0.2), HIT, 0)
    m.add(chord('double-bass-plucked', accent, 0.6, vel=0.7, release=0.3), HIT, -12)
    return finish(m.buf, 0.5)


def v(laugh, accent):
    return lambda: {'a': stinger(laugh, accent), 'lufs': -16.0, 'tp': -1.5}


RECIPES = {
    'hexe': {'fn': v('stendhal:witch-cackle-1', ['D2', 'Ab2']), 'note': 'Hexenlachen 1 + Kessel',
             'refs': ['stendhal:witch-cackle-1', 'alt:hexe', 'vsco:pack']},
    'hexe-2': {'fn': v('stendhal:laugh-evil-01', ['F2', 'B2']), 'note': 'Hexenlachen 2 + Kessel',
               'refs': ['stendhal:laugh-evil-01', 'alt:hexe', 'vsco:pack']},
    'hexe-3': {'fn': v('stendhal:laugh-evil-02', ['A1', 'Eb2']), 'note': 'Hexenlachen 3 + Kessel',
               'refs': ['stendhal:laugh-evil-02', 'alt:hexe', 'vsco:pack']},
}
```

- [ ] **Step 3: Bauen**

Run: `python3 tools/sound/build.py hexe hexe-2 hexe-3`
Expected: drei Zeilen (2,4–3,0 s, −16 LUFS), `3 gemessen, 0 mit Verstößen`.

- [ ] **Step 4: Grün**

Run: `node --test tests/*.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add tools/sound/cue_hexe.py tools/sound/credits.json tools/sound/metrics.json sounds/ tests/sounds.test.js
git commit -m "Sounds: Hexe mit drei verschiedenen Lachern"
```

**Behebt:** FOLEY-08

---

### Task 7.21: Jäger: Gewehr + Vögel in drei Fassungen

**Files:**
- Create: `tools/sound/cue_jaeger.py`
- Create (generiert): `sounds/jaeger-3.mp3`, `sounds/jaeger-4.mp3`; Modify (generiert): `sounds/jaeger.mp3`, `sounds/LICENSES.md`, `tools/sound/credits.json`, `tools/sound/metrics.json`
- Modify: `tests/sounds.test.js` (PENDING)

**Interfaces:**
- Consumes: `sidekick:rifle-*`, `animater:wing-*`, `stendhal:wings-flap-large-1`, `stendhal:bird-crow-02`, `stendhal:bird-raven-01`, `stendhal:bat-1`
- Produces: `jaeger`, `jaeger-3`, `jaeger-4` (Knopf-Stinger, Einsatz ≤ 20 ms). `jaeger-2` (Bogen) wird in Task 7.26 entfernt.

- [ ] **Step 1: Test verschärfen**: aus `PENDING` `'jaeger'` streichen.

Run: `node --test tests/sounds.test.js`
Expected: FAIL mit `jaeger: lead_ms 155, tail_ms 1745, onset_ms 161`.

- [ ] **Step 2: Rezepte** (`tools/sound/cue_jaeger.py`)

```python
"""Jäger (FOLEY-07): Knopf-Stinger, Gewehrschuss sofort (Einsatz ≤ 20 ms) + Echo über den Wald + Vögel flattern auf."""
from dsp import Mix, distant, fade, finish, load, trim_lead

LEN = 3.0


def stinger(shot, wings, birds):
    s = trim_lead(load(shot))
    m = Mix(LEN)
    m.add(s, 0.0, 0)
    m.add(distant(s, 1800, 0.7), 0.32, -11)
    m.add(distant(s, 1200, 0.8), 0.85, -17)
    m.add(trim_lead(load(wings)), 0.22, -8, p=-0.4)
    m.add(trim_lead(load(birds)), 0.55, -10, p=0.45)
    return finish(m.buf, 0.5)


def v(shot, wings, birds):
    return lambda: {'a': stinger(shot, wings, birds), 'lufs': -16.0, 'tp': -1.5}


RECIPES = {
    'jaeger': {'fn': v('sidekick:rifle-mid-1', 'animater:wing-362405-0', 'stendhal:bird-crow-02'),
               'note': 'Gewehr 1 + Flügel + Krähe', 'refs': ['sidekick:rifle-mid-1', 'animater:wing-362405-0', 'stendhal:bird-crow-02']},
    'jaeger-3': {'fn': v('sidekick:rifle-mid-2', 'stendhal:wings-flap-large-1', 'stendhal:bird-raven-01'),
                 'note': 'Gewehr 2 + großer Flügelschlag + Rabe',
                 'refs': ['sidekick:rifle-mid-2', 'stendhal:wings-flap-large-1', 'stendhal:bird-raven-01']},
    'jaeger-4': {'fn': v('sidekick:rifle-near-1', 'animater:wing-561364-0', 'stendhal:bat-1'),
                 'note': 'Gewehr 3 (nah) + Flügel + Fledermäuse', 'refs': ['sidekick:rifle-near-1', 'animater:wing-561364-0', 'stendhal:bat-1']},
}
```

- [ ] **Step 3: Bauen**

Run: `python3 tools/sound/build.py jaeger jaeger-3 jaeger-4`
Expected: drei Zeilen (2,2–3,0 s, −16 LUFS), `3 gemessen, 0 mit Verstößen`.

- [ ] **Step 4: Grün**

Run: `node --test tests/*.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add tools/sound/cue_jaeger.py tools/sound/credits.json tools/sound/metrics.json sounds/ tests/sounds.test.js
git commit -m "Sounds: Jäger mit drei Gewehrschüssen, Echo und auffliegenden Vögeln"
```

**Behebt:** FOLEY-07

---

### Task 7.22: Morgen: drei Fassungen mit verschiedenen Hähnen

**Files:**
- Create: `tools/sound/cue_morgen.py`
- Modify (generiert): `sounds/morgen.mp3`, `sounds/morgen-2.mp3`, `sounds/morgen-3.mp3`, `sounds/LICENSES.md`, `tools/sound/credits.json`, `tools/sound/metrics.json`
- Modify: `tests/sounds.test.js` (PENDING)

**Interfaces:**
- Consumes: `turbofat:rooster-0`, `turbofat:rooster-1`, `farm:rooster`, `farm:hen-1`, `farm:morning`, `robj:bell-01/02`, `vsco.chord`
- Produces: Hahn am Hit (0,25 s), zweiter Akzent bei 3,3 s (`TIMING.day` 4,4 s × 0,75), immer fröhlich (D-Dur)

- [ ] **Step 1: Test verschärfen**: aus `PENDING` `'morgen'`, `'morgen-2'`, `'morgen-3'` streichen.

Run: `node --test tests/sounds.test.js`
Expected: FAIL mit `morgen: lead_ms 42, tail_ms 371`, `morgen-2: …`, `morgen-3: …`.

- [ ] **Step 2: Rezepte** (`tools/sound/cue_morgen.py`)

```python
"""Morgen (FOLEY-17, FOLEY-02): drei Fassungen mit verschiedenen Hahnenschreien, Hit auf 0,25 s,
zweiter Akzent bei 3,3 s (Morgenrot-Spitze = TIMING.day × 0,75). Bleibt immer fröhlich."""
from dsp import Mix, distant, fade, finish, load, trim_lead
from vsco import chord

HIT = 0.25
SECOND = 3.3
LEN = 5.5


def birds():
    return fade(load('farm:morning', start=5.0, dur=LEN), 0.0, 1.0)


def bluete():
    """D-Dur-Blüte, Horn piano."""
    return chord('french-horn', ['D3', 'F#3', 'A3'], 2.5, vel=0.3, release=1.2, attack=0.4)


def stinger(rooster, second, rate=1.0, extra=None):
    m = Mix(LEN)
    m.add(birds(), 0, -14)
    m.add(trim_lead(load(rooster, rate=rate)), HIT, 0)
    m.add(bluete(), HIT + 0.3, -12)
    m.add(second, SECOND, -6)
    if extra is not None:
        m.add(extra, 1.6, -10, p=0.5)
    return finish(m.buf, 0.8)


RECIPES = {
    'morgen': {'fn': lambda: {'a': stinger('turbofat:rooster-0', trim_lead(load('robj:bell-01'))), 'lufs': -16.0},
               'note': 'Hahn nah (Ruf 1) + Dorfglocke', 'refs': ['turbofat:rooster-0', 'robj:bell-01', 'farm:morning', 'vsco:pack']},
    'morgen-2': {'fn': lambda: {'a': stinger('turbofat:rooster-1', trim_lead(load('robj:bell-02'))), 'lufs': -16.0},
                 'note': 'Hahn (Ruf 2) + helle Glocke', 'refs': ['turbofat:rooster-1', 'robj:bell-02', 'farm:morning', 'vsco:pack']},
    'morgen-3': {'fn': lambda: {'a': stinger('farm:rooster', distant(trim_lead(load('turbofat:rooster-0', rate=1.12)), 2500, 0.6),
                                             rate=0.9, extra=trim_lead(load('farm:hen-1'))), 'lufs': -16.0},
                 'note': 'Hühnerhof: tieferer Hahn, Antwort fern, Hühner',
                 'refs': ['farm:rooster', 'turbofat:rooster-0', 'farm:hen-1', 'farm:morning', 'vsco:pack']},
}
```

- [ ] **Step 3: Bauen**

Run: `python3 tools/sound/build.py morgen morgen-2 morgen-3`
Expected: drei Zeilen (5,3–5,5 s, −16 LUFS), `3 gemessen, 0 mit Verstößen`.

- [ ] **Step 4: Grün und hören**

Run: `node --test tests/*.test.js`
Expected: PASS. Hörprobe: drei unterscheidbare Hahnenschreie (Ruf 1, Ruf 2, tieferer Hahn mit ferner Antwort).

- [ ] **Step 5: Commit**

```bash
git add tools/sound/cue_morgen.py tools/sound/credits.json tools/sound/metrics.json sounds/ tests/sounds.test.js
git commit -m "Sounds: Morgen mit drei verschiedenen Hahnenschreien und zweitem Akzent zur Morgenröte"
```

**Behebt:** FOLEY-17, FOLEY-02 (Morgen-Fassungen)

---

### Task 7.23: Harte Fassungen (Stufe ≥ 2), `bett-wolf-2`, neue Umgebungs-Ereignisse, Regen

**Files:**
- Create: `tools/sound/cue_extra.py`
- Create (generiert): `sounds/nacht-4.mp3`, `sounds/werwolf-4.mp3`, `sounds/werwolf-5.mp3`, `sounds/bett-wolf-2.mp3`, `sounds/ev-rabe.mp3`, `sounds/ev-fledermaus-2.mp3`, `sounds/ev-fledermaus-3.mp3`, `sounds/ev-knarren.mp3`, `sounds/ev-wolf-nah.mp3`, `sounds/ev-werwolf-fern.mp3`, `sounds/ev-lachen-fern.mp3`, `sounds/ev-hahn-2.mp3`, `sounds/ev-huhn-2.mp3`, `sounds/ev-ziege-2.mp3`, `sounds/ev-schaf-2.mp3`, `sounds/atmo-regen.mp3`; Modify (generiert): `sounds/LICENSES.md`, `tools/sound/credits.json`, `tools/sound/metrics.json`

**Interfaces:**
- Consumes: Stendhal (CC0), farm, robj, omarchy, `vsco.*`
- Produces: Material für Stufe 1–3 (eingetragen in Task 7.26: `VARIANTS.*.hard`, `BEDS.werwolf.hard`, `NIGHT_EXTRA`, `AMBIENT_EVENTS`, `RAIN`)

- [ ] **Step 1: Rezepte** (`tools/sound/cue_extra.py`)

```python
"""Material für die Steigerung (FOLEY-01): harte Fassungen (Stufe ≥ 2), dringlicheres Bett, neue Umgebungs-Ereignisse, Regen."""
import numpy as np

from dsp import SR, Mix, distant, finish, load, loopify, lp, quiet_seam, reverb_ms, trim_lead
from vsco import chord, drum

HIT = 0.25


def nacht_4():
    """Sturm: Donner als Hit + Kirchturmglocke + nahes Werwolf-Heulen."""
    m = Mix(4.5)
    m.add(load('alt:nacht', start=0.0, dur=HIT), 0, -8)
    m.add(trim_lead(load('robj:thunder-01')), HIT, 0)
    m.add(reverb_ms(trim_lead(load('robj:bell-01', rate=0.75)), 2.5, 0.4), HIT + 0.1, -8)
    m.add(trim_lead(load('stendhal:werewolf_howl-01')), 1.3, -3, p=0.3)
    return {'a': finish(m.buf, 0.8), 'lufs': -16.0}


def werwolf_4():
    """Heulen ganz nah, das Rudel antwortet nah."""
    m = Mix(4.0)
    m.add(load('alt:werwolf', start=4.6, dur=HIT), 0, -6)
    m.add(trim_lead(load('stendhal:werewolf_howl-01')), HIT, 0)
    m.add(reverb_ms(trim_lead(load('stendhal:wolf-howl-02')), 1.5, 0.3), 1.4, -5, p=-0.6)
    m.add(reverb_ms(trim_lead(load('stendhal:wolf-howl-02', rate=0.9)), 1.5, 0.3), 1.9, -7, p=0.6)
    return {'a': finish(m.buf, 0.6), 'lufs': -16.0}


def werwolf_5():
    """Knurren direkt hinter dem Hörer, trocken, mit Herzschlag-Trommel."""
    m = Mix(3.5)
    m.add(drum('kick', 2, rate=0.6), 0, -10)
    m.add(trim_lead(load('stendhal:werewolf_growl-02')), HIT, 0)
    m.add(trim_lead(load('stendhal:werewolf_snarl-01')), 1.6, -2)
    m.add(drum('kick', 3, rate=0.6), 1.0, -8)
    m.add(drum('kick', 2, rate=0.6), 1.35, -11)
    return {'a': finish(m.buf, 0.5), 'lufs': -16.0}


def bett_wolf_2():
    """Dringlicher Puls: altes Wolfsbett + tiefer Herzschlag (72 Schläge/min) + Kontrabass auf D, als Schleife."""
    base = loopify(load('alt:bett-wolf', norm=False), 1.5)
    n = len(base)
    beat = 60 / 72
    m = Mix(n / SR)
    m.add(base, 0, 0)
    t = 0.0
    while t < n / SR - 0.5:
        m.add(lp(drum('kick', 2, rate=0.55), 400), t, -6)
        m.add(lp(drum('kick', 1, rate=0.55), 400), t + 0.28, -12)
        t += beat
    for i, bar in enumerate(np.arange(0, n / SR - 2, 4 * beat)):
        m.add(chord('double-bass-plucked', ['D1' if i % 2 == 0 else 'A1'], 1.2, vel=0.6, release=0.6), bar, -8)
    return {'a': quiet_seam(m.buf), 'lufs': -25.0, 'tp': -6.5, 'mono': True, 'br': '64k'}


def event(ref, far=False, rate=1.0, hz=2500):
    def fn():
        a = trim_lead(load(ref, rate=rate))
        if far:
            a = distant(a, hz, 0.6)
        return {'a': finish(a, 0.4, -24.0), 'lufs': -24.0, 'tp': -3.5, 'mono': True, 'br': '64k'}
    return fn


def atmo_regen():
    a = load('omarchy:rain', norm=False)[: 33 * SR]
    return {'a': quiet_seam(loopify(a, 3.0)), 'lufs': -28.0, 'tp': -6.0, 'mono': True, 'br': '64k'}


RECIPES = {
    'nacht-4': {'fn': nacht_4, 'note': 'Stufe ≥ 2: Sturm, Glocke, nahes Heulen',
                'refs': ['robj:thunder-01', 'robj:bell-01', 'stendhal:werewolf_howl-01', 'alt:nacht']},
    'werwolf-4': {'fn': werwolf_4, 'note': 'Stufe ≥ 2: Heulen nah, Rudel antwortet',
                  'refs': ['stendhal:werewolf_howl-01', 'stendhal:wolf-howl-02', 'alt:werwolf']},
    'werwolf-5': {'fn': werwolf_5, 'note': 'Stufe ≥ 2: Knurren ganz nah, Herzschlag',
                  'refs': ['stendhal:werewolf_growl-02', 'stendhal:werewolf_snarl-01', 'vsco:pack']},
    'bett-wolf-2': {'fn': bett_wolf_2, 'note': 'Stufe ≥ 2: Wolfsbett mit Herzschlag-Puls', 'refs': ['alt:bett-wolf', 'vsco:pack']},
    'ev-rabe': {'fn': event('stendhal:bird-raven-01', far=True, hz=4000), 'note': 'Rabe', 'refs': ['stendhal:bird-raven-01']},
    'ev-fledermaus-2': {'fn': event('stendhal:bat-2'), 'note': 'Fledermäuse', 'refs': ['stendhal:bat-2']},
    'ev-fledermaus-3': {'fn': event('stendhal:bat-3', rate=0.9), 'note': 'Fledermäuse', 'refs': ['stendhal:bat-3']},
    'ev-knarren': {'fn': event('stendhal:creak-tree-2', far=True, hz=3000), 'note': 'Baum knarrt', 'refs': ['stendhal:creak-tree-2']},
    'ev-wolf-nah': {'fn': event('stendhal:wolf-howl-02'), 'note': 'Wolf nah', 'refs': ['stendhal:wolf-howl-02']},
    'ev-werwolf-fern': {'fn': event('stendhal:werewolf_howl-01', far=True, hz=1200), 'note': 'Werwolf fern',
                        'refs': ['stendhal:werewolf_howl-01']},
    'ev-lachen-fern': {'fn': event('stendhal:laugh-evil-04', far=True, hz=1500), 'note': 'Lachen im Wald, sehr fern',
                       'refs': ['stendhal:laugh-evil-04']},
    'ev-hahn-2': {'fn': event('farm:rooster', far=True, hz=3500), 'note': 'Hahn fern', 'refs': ['farm:rooster']},
    'ev-huhn-2': {'fn': event('farm:hen-3'), 'note': 'Huhn', 'refs': ['farm:hen-3']},
    'ev-ziege-2': {'fn': event('farm:goat-2', far=True, hz=4000), 'note': 'Ziege', 'refs': ['farm:goat-2']},
    'ev-schaf-2': {'fn': event('farm:lamb-2', far=True, hz=4000), 'note': 'Schaf', 'refs': ['farm:lamb-2']},
    'atmo-regen': {'fn': atmo_regen, 'note': 'Regen-Schleife (Wetter regen)', 'refs': ['omarchy:rain']},
}
```

- [ ] **Step 2: Bauen (der Test „Grenzwerte je Klasse“ prüft jede neue Datei automatisch, weil metrics.json sie enthält)**

Run: `python3 tools/sound/build.py nacht-4 werwolf-4 werwolf-5 bett-wolf-2 ev-rabe ev-fledermaus-2 ev-fledermaus-3 ev-knarren ev-wolf-nah ev-werwolf-fern ev-lachen-fern ev-hahn-2 ev-huhn-2 ev-ziege-2 ev-schaf-2 atmo-regen`
Expected: 16 Zeilen, `16 gemessen, 0 mit Verstößen`.

- [ ] **Step 3: Grün**

Run: `node --test tests/*.test.js`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add tools/sound/cue_extra.py tools/sound/credits.json tools/sound/metrics.json sounds/
git commit -m "Sounds: harte Fassungen, dringliches Wolfsbett, neue Nacht- und Tag-Ereignisse, Regen"
```

**Behebt:** FOLEY-01 (Material der Steigerung)

---

### Task 7.24: Musik-Stems je Zustand und Stufe, Akzente

**Files:**
- Create: `tools/sound/cue_music.py`
- Create (generiert): `sounds/mus-nacht-0.mp3` … `mus-nacht-3.mp3`, `mus-tag-hell.mp3`, `mus-tag-unruhig.mp3`, `mus-spannung-0.mp3` … `-2.mp3`, `mus-akzent-horn.mp3`, `-harfe.mp3`, `-glocke.mp3`, `-celli.mp3`; Modify (generiert): `sounds/LICENSES.md`, `tools/sound/credits.json`, `tools/sound/metrics.json`

**Interfaces:**
- Consumes: `vsco.note/chord/drum`, `dsp.pad_loop`, `dsp.loop_wrap`
- Produces: Stems mit Polster `LOOP_PAD = 0.1` s an beiden Enden; schleifbarer Teil: Nacht 56 s (Bordun, frei), 48 s (12 Takte à 4 s), 40 s (Dissonanz, frei); Tag 32 s (12 Takte à 8/3 s); Spannung 30 s (12 Takte à 2,5 s). Engine: `loopStart = 0.1`, `loopEnd = duration − 0.1` (Task 7.25).

- [ ] **Step 1: Rezepte** (`tools/sound/cue_music.py`)

```python
"""Musik-Stems je Zustand und Stufe (FOLEY-01, FOLEY-18): eigene Renderings aus VSCO-2-CE-Samples, Noten als Daten.
Nacht und Spannung d-Moll, heller Tag D-Dur, unruhiger Tag d-dorisch. Taktgebundene Stems eines Sets haben dieselbe
Länge und starten in der Engine phasengleich; freie Stems (56 s, 40 s) sind absichtlich anders lang (gegen Monotonie)."""
import numpy as np

from dsp import SR, Mix, finish, load, loop_wrap, lp, pad_loop, reverb_ms, trim_lead
from vsco import chord, drum, note

NIGHT_BAR = 4.0      # 60 BPM, 4/4
DAY_BAR = 8 / 3      # 90 BPM
TENSION_BAR = 2.5    # 96 BPM


def stem(m, length, wet=0.35, t60=3.0):
    """Hall, dann Ausklang auf den Anfang falten: nahtlose Schleife der exakten Länge, mit Polster (pad_loop).
    Alle Stems eines Sets beginnen auf Takt 1 und tragen dasselbe Polster, bleiben also phasengleich."""
    return pad_loop(loop_wrap(reverb_ms(m.buf, t60, wet), length))


def out(a, mono=True, br='64k'):
    return {'a': a, 'lufs': -24.0, 'tp': -3.0, 'mono': mono, 'br': br}


def tremolo(a, hz=7.0, depth=0.5):
    t = np.arange(len(a)) / SR
    return (a * (1 - depth / 2 + depth / 2 * np.sin(2 * np.pi * hz * t))[:, None]).astype(np.float32)


# --- Nacht -------------------------------------------------------------------------------------------------------
NIGHT_PAD = [(['D2', 'A2', 'D3'], 8), (['D2', 'A2', 'F3'], 8), (['D2', 'Bb2', 'D3'], 8), (['D2', 'A2', 'E3'], 8),
             (['D2', 'A2', 'D3'], 8), (['D2', 'G2', 'Bb2'], 8), (['D2', 'A2', 'C#3'], 8)]  # 56 s


def mus_nacht_0():
    """Bordun: tiefe Streicher auf D, langsam wechselnde Fläche, ferne Hörner."""
    m = Mix(60)
    t = 0.0
    for pitches, dur in NIGHT_PAD:
        m.add(chord('string-section', pitches, dur, vel=0.35, release=3.0, attack=2.5), t, 0)
        t += dur
    for t, p in ((10, ['A3']), (34, ['F3']), (50, ['D3'])):
        m.add(lp(note('french-horn', p[0], 3.0, vel=0.25, release=2.0, attack=1.0), 1500), t, -10)
    return out(stem(m, 56.0, 0.4, 4.0))


def mus_nacht_1():
    """Puls: weiche, tiefe Trommel auf 1 wie ein Herzschlag + Kontrabass-Pizzicato (12 Takte)."""
    m = Mix(52)
    for bar in range(12):
        t = bar * NIGHT_BAR
        m.add(lp(drum('kick', 1, rate=0.55), 300), t, 0)
        m.add(lp(drum('kick', 1, rr=2, rate=0.55), 300), t + 0.32, -8)
        m.add(note('double-bass-plucked', 'D1' if bar % 4 != 3 else 'A1', 1.5, vel=0.5, release=0.8), t, -6)
        if bar % 2:
            m.add(note('double-bass-plucked', 'A1', 1.0, vel=0.4, release=0.6), t + 2 * NIGHT_BAR / 4, -10)
    return out(stem(m, 12 * NIGHT_BAR, 0.3, 2.5))


def mus_nacht_2():
    """Dissonanz: hohe Streicher als Tremolo-Cluster d–es–a, langsam an- und abschwellend (frei, 40 s)."""
    m = Mix(44)
    for t, pitches in ((0, ['D5', 'Eb5', 'A5']), (14, ['C#5', 'D5', 'G#5']), (27, ['D5', 'Eb5', 'Bb5'])):
        m.add(tremolo(chord('string-section', pitches, 11.0, vel=0.25, release=3.0, attack=4.0), 7.5, 0.6), t, 0)
    return out(stem(m, 40.0, 0.5, 4.0))


def mus_nacht_3():
    """Trommel: tiefes Tom-Ostinato + Blech-Swells alle 4 Takte (12 Takte)."""
    m = Mix(52)
    for bar in range(12):
        t = bar * NIGHT_BAR
        for beat, layer, gain in ((0, 3, 0), (1.5, 1, -8), (2, 2, -4), (3.5, 1, -10)):
            m.add(drum('lowtom', layer, rr=1 + bar % 2, rate=0.7), t + beat, gain)
        if bar % 4 == 2:
            m.add(chord('french-horn', ['D3', 'A3'], 5.0, vel=0.55, release=2.0, attack=3.0), t, -6)
    return out(stem(m, 12 * NIGHT_BAR, 0.35, 2.5))


# --- Tag ---------------------------------------------------------------------------------------------------------
DAY_MELODY = [(0, 'A5', 1), (1.5, 'F#5', 0.5), (2, 'E5', 1), (6, 'D5', 1), (7, 'E5', 0.5), (7.5, 'F#5', 1.5),
              (16, 'A5', 1), (17, 'B5', 0.5), (17.5, 'A5', 1), (24, 'F#5', 1), (25, 'E5', 1), (26, 'D5', 2)]  # Schläge
DAY_CHORDS = [['D', 'F#', 'A'], ['G', 'B', 'D'], ['A', 'C#', 'E'], ['D', 'F#', 'A']]


def mus_tag_hell():
    """Heller Tag: Kontrabass-Pizzicato, Harfen-Ersatz (Klavier leise, hell), sparsame Flöte, mit Pausen; Stereo."""
    m = Mix(36)
    beat = DAY_BAR / 4
    for bar in range(12):
        t = bar * DAY_BAR
        root = DAY_CHORDS[bar % 4]
        m.add(note('double-bass-plucked', root[0] + '2', 0.6, vel=0.5, release=0.4), t, -4, p=0.0)
        if bar % 3 != 2:  # jede dritte Takt-Pause: Luft
            for i, n in enumerate([root[0] + '4', root[1] + '4', root[2] + '4', root[1] + '5']):
                m.add(note('upright-piano', n, 0.4, vel=0.25, release=1.2), t + beat * (1 + i * 0.5), -10, p=-0.3)
    for b, p, d in DAY_MELODY:
        m.add(note('flute', p, d * beat, vel=0.3, release=0.5, attack=0.05), b * beat, -8, p=0.3)
    return out(stem(m, 12 * DAY_BAR, 0.3, 2.0), mono=False, br='80k')


def mus_tag_unruhig():
    """Unruhiger Tag (d-dorisch): tiefes Pizzicato, lange tiefe Klarinette, leise Trommel."""
    m = Mix(36)
    beat = DAY_BAR / 4
    for bar in range(12):
        t = bar * DAY_BAR
        m.add(note('double-bass-plucked', 'D2', 0.5, vel=0.5, release=0.3), t, -4)
        m.add(note('double-bass-plucked', 'A1' if bar % 2 else 'C2', 0.5, vel=0.4, release=0.3), t + 2 * beat, -6)
        m.add(lp(drum('kick', 1, rate=0.7), 500), t, -12)
    for t, p, d in ((0, 'D4', 6), (8, 'C4', 5), (16, 'B3', 6), (24, 'A3', 7)):  # H statt B: dorisch
        m.add(note('clarinet', p, d, vel=0.3, release=1.5, attack=0.6), t, -6)
    return out(stem(m, 12 * DAY_BAR, 0.3, 2.0))


# --- Spannung (Abstimmung) ---------------------------------------------------------------------------------------
def mus_spannung_0():
    """Ostinato: Streicher-Achtel kurz (spiccato) auf D, Quinte und Oktave."""
    m = Mix(33)
    eighth = TENSION_BAR / 8
    pattern = ['D2', 'D3', 'D2', 'A2', 'D2', 'D3', 'D2', 'F2']
    for bar in range(12):
        for i, p in enumerate(pattern):
            m.add(note('string-section', p, 0.12, vel=0.6 if i % 4 == 0 else 0.4, release=0.08), bar * TENSION_BAR + i * eighth, 0)
    return out(stem(m, 12 * TENSION_BAR, 0.25, 1.5))


def mus_spannung_1():
    """Trommel: Bassdrum auf 1 und 3, Rand-Schlag auf 4."""
    m = Mix(33)
    q = TENSION_BAR / 4
    for bar in range(12):
        t = bar * TENSION_BAR
        m.add(lp(drum('kick', 2, rate=0.65), 600), t, 0)
        m.add(lp(drum('kick', 1, rate=0.65), 600), t + 2 * q, -4)
        m.add(drum('sidestick', 1), t + 3 * q, -14)
    return out(stem(m, 12 * TENSION_BAR, 0.25, 1.5))


def mus_spannung_2():
    """Hoch: Violinen-Tremolo, die Linie steigt alle 4 Takte um einen Halbton (D → Es → E)."""
    m = Mix(34)
    for k, p in enumerate(['D5', 'Eb5', 'E5']):
        m.add(tremolo(note('string-section', p, 4 * TENSION_BAR, vel=0.3, release=1.0, attack=1.5), 9.0, 0.5),
              k * 4 * TENSION_BAR, 0)
    return out(stem(m, 12 * TENSION_BAR, 0.35, 2.0))


# --- Akzente -----------------------------------------------------------------------------------------------------
def akzent(build):
    def fn():
        return {'a': finish(build(), 1.0, -23.0), 'lufs': -23.0, 'tp': -3.0, 'mono': True, 'br': '64k'}
    return fn


def horn():
    m = Mix(6)
    for t, p, d in ((0, 'A3', 0.8), (0.9, 'D4', 0.6), (1.6, 'F4', 2.0)):
        m.add(note('french-horn', p, d, vel=0.4, release=1.2, attack=0.15), t, 0)
    return reverb_ms(m.buf, 3.0, 0.45)


def harfe():
    return reverb_ms(chord('upright-piano', ['D4', 'F4', 'A4', 'D5', 'F5'], 0.4, vel=0.3, release=2.5, spread=0.18), 2.5, 0.4)


def glocke():
    return reverb_ms(trim_lead(load('robj:bell-02', rate=0.84)), 3.5, 0.5)


def celli():
    return reverb_ms(chord('string-section', ['D2', 'A2'], 3.0, vel=0.45, release=2.0, attack=1.5), 3.0, 0.4)


VSCO = ['vsco:pack', 'eigen']
RECIPES = {
    'mus-nacht-0': {'fn': mus_nacht_0, 'note': 'Musik Nacht, Stufe 0: Bordun (56 s)', 'refs': VSCO},
    'mus-nacht-1': {'fn': mus_nacht_1, 'note': 'Musik Nacht, ab Stufe 1: Puls (12 Takte)', 'refs': VSCO},
    'mus-nacht-2': {'fn': mus_nacht_2, 'note': 'Musik Nacht, ab Stufe 2: Dissonanz (40 s)', 'refs': VSCO},
    'mus-nacht-3': {'fn': mus_nacht_3, 'note': 'Musik Nacht, Stufe 3: Trommel und Blech (12 Takte)', 'refs': VSCO},
    'mus-tag-hell': {'fn': mus_tag_hell, 'note': 'Musik heller Tag, D-Dur (12 Takte)', 'refs': VSCO},
    'mus-tag-unruhig': {'fn': mus_tag_unruhig, 'note': 'Musik unruhiger Tag, d-dorisch (12 Takte)', 'refs': VSCO},
    'mus-spannung-0': {'fn': mus_spannung_0, 'note': 'Musik Spannung: Ostinato (12 Takte)', 'refs': VSCO},
    'mus-spannung-1': {'fn': mus_spannung_1, 'note': 'Musik Spannung, ab Stufe 1: Trommel', 'refs': VSCO},
    'mus-spannung-2': {'fn': mus_spannung_2, 'note': 'Musik Spannung, ab Stufe 2: hohes Tremolo', 'refs': VSCO},
    'mus-akzent-horn': {'fn': akzent(horn), 'note': 'Musik-Akzent Horn', 'refs': VSCO},
    'mus-akzent-harfe': {'fn': akzent(harfe), 'note': 'Musik-Akzent Harfe (Klavier)', 'refs': VSCO},
    'mus-akzent-glocke': {'fn': akzent(glocke), 'note': 'Musik-Akzent Glocke auf D', 'refs': ['robj:bell-02', 'eigen']},
    'mus-akzent-celli': {'fn': akzent(celli), 'note': 'Musik-Akzent tiefe Streicher', 'refs': VSCO},
}
```

- [ ] **Step 2: Bauen**

Run: `python3 tools/sound/build.py $(python3 -c "import sys; sys.path.insert(0, 'tools/sound'); import cue_music; print(' '.join(cue_music.RECIPES))")`
Expected: 13 Zeilen (Stems −24,0 LUFS, Akzente −23 LUFS), `13 gemessen, 0 mit Verstößen; alle Sounds zusammen 9.6 MB` (± 0,3 MB).

- [ ] **Step 3: Grün und hören**

Run: `node --test tests/*.test.js`
Expected: PASS. Hörprobe Nacht-Set gestapelt: `ffmpeg -v error -i sounds/mus-nacht-0.mp3 -i sounds/mus-nacht-1.mp3 -i sounds/mus-nacht-2.mp3 -filter_complex amix=inputs=3:normalize=0 -t 40 -f wav - | ffplay -nodisp -autoexit -` (leise, finster, nicht monoton).

- [ ] **Step 4: Commit**

```bash
git add tools/sound/cue_music.py tools/sound/credits.json tools/sound/metrics.json sounds/
git commit -m "Sounds: Musik-Stems für Nacht, Tag und Abstimmung aus VSCO 2 CE, vier Akzente"
```

**Behebt:** FOLEY-01, FOLEY-18

---

### Task 7.25: Musik in der Engine: phasengleiche Stems, Taktgrenze, Hintergrund-EQ, Nebel, `scene()`

**Files:**
- Modify: `js/audio.js` (Konstruktor, `unlock` Signalweg aus Task 7.8, `ambience`, `background` aus Task 7.9, `setSilent` aus Task 7.11; neue Methoden `makeBgEq`, `fog`, `accents`, `scheduleAccent`, `playAccent`, `scene`; neue Klasse `MusicPlayer` und Funktion `nextBar` am Dateiende)
- Create: `tests/music.test.js`

**Interfaces:**
- Consumes: `glide(param, to, t, secs, from)` (7.1), `load` (7.5), `duckNodes` (7.8), `hidden` (7.9), `silent` (7.11), `note` (7.13)
- Produces: `MUSIC_PAD = 0.1`, `ACCENT_GAP = [25, 60]`, `nextBar(start, now, bar)`, `class MusicPlayer { play(spec | null, { fade }) }` mit `spec = { set, bar, stems: { name: gain }, delay? }`; `SoundBoard.music`, `SoundBoard.scene(s)` mit `s` = Ergebnis von `soundscape()` (Task 7.27): `{ scene, fade, atmo, atmoLevel, layers, bed, events: { list, gap }, music, accents, lowpass }`; `fog(hz | null)`; `fogNode`.

- [ ] **Step 1: Fehlschlagende Tests** (`tests/music.test.js`)

```js
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { SoundBoard, MusicPlayer, nextBar, MUSIC_PAD } from '../js/audio.js';
import { installFakeAudio } from './helpers/fake-audio.js';

test.beforeEach(() => mock.timers.enable({ apis: ['setTimeout'] }));
test.afterEach(() => mock.timers.reset());

const STEMS = { 'mus-a': { duration: 48 + 2 * MUSIC_PAD }, 'mus-b': { duration: 48 + 2 * MUSIC_PAD }, 'mus-c': { duration: 30 + 2 * MUSIC_PAD } };
const A = { set: 'a', bar: 4, stems: { 'mus-a': 1 } };

test('nextBar: nächste Taktgrenze', () => {
  assert.equal(nextBar(10, 10, 4), 10);
  assert.equal(nextBar(10, 11, 4), 14);
  assert.equal(nextBar(10, 14, 4), 14);
});

test('Stems eines Sets laufen phasengleich, auch wenn einer später dazukommt', async () => {
  const fake = installFakeAudio(STEMS);
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  const m = new MusicPlayer(b);
  await m.play(A);
  ctx.advance(10);
  await m.play({ ...A, stems: { 'mus-a': 1, 'mus-b': 0.5 } });
  const [sa, sb] = ['mus-a', 'mus-b'].map((n) => ctx.started.find((s) => s.name === n));
  assert.equal(sa.loopStart, MUSIC_PAD);
  assert.ok(Math.abs(sa.loopEnd - (48 + MUSIC_PAD)) < 1e-9);
  const pos = (s, t) => (s.offset - MUSIC_PAD + (t - s.startedAt)) % 48;
  assert.ok(Math.abs(pos(sa, 20) - pos(sb, 20)) < 1e-6, 'gleiche Stelle im Takt');
});

test('Set-Wechsel beginnt auf der nächsten Taktgrenze, das alte Set blendet aus', async () => {
  const fake = installFakeAudio(STEMS);
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  const m = new MusicPlayer(b);
  await m.play(A);
  const start = m.set.start;
  ctx.advance(5);
  await m.play({ set: 'c', bar: 2.5, stems: { 'mus-c': 1 } });
  const sc = ctx.started.find((s) => s.name === 'mus-c');
  assert.equal(sc.startedAt, nextBar(start, 5.05, 4));
  const sa = ctx.started.find((s) => s.name === 'mus-a');
  assert.ok(sa.stopAt <= 5 + 2.1 + 1e-9);
});

test('Verzögerter Einstieg (Morgen: Musik erst nach 5 s) und Musik aus', async () => {
  const fake = installFakeAudio(STEMS);
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  const m = new MusicPlayer(b);
  await m.play({ ...A, delay: 5 });
  assert.ok(ctx.started.find((s) => s.name === 'mus-a').startedAt >= 5);
  await m.play(null, { fade: 1.5 });
  assert.equal(m.voices.size, 0);
  assert.equal(m.set, null);
});

test('scene: Musik, Ereignisse und Nebel aus dem Klangbild; Spielende stoppt die Musik', async () => {
  const fake = installFakeAudio({ ...STEMS, 'atmo-nacht': { duration: 30 } });
  const b = new SoundBoard();
  await b.unlock();
  const ctx = fake.ctxs[0];
  b.scene({ scene: 'night', fade: 3.5, atmo: 'atmo-nacht', atmoLevel: 1, layers: [], bed: null,
    events: { list: ['ev-eule-1'], gap: [6, 18] }, music: A, accents: ['mus-c'], lowpass: 1800 });
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  assert.ok(b.music.voices.has('mus-a'));
  assert.deepEqual(b.events, ['ev-eule-1']);
  assert.ok(Math.abs(b.fogNode.frequency.at(6) - 1800) < 1e-6);
  assert.notEqual(b.accentTimer, null);
  b.scene({ scene: 'end', fade: 4, atmo: null, layers: [], bed: null, events: { list: [], gap: [9, 26] }, music: null, accents: [], lowpass: null });
  await new Promise((r) => setImmediate(r));
  assert.equal(b.music.voices.size, 0);
  assert.equal(b.accentTimer, null);
  assert.ok(b.fogNode.frequency.at(ctx.currentTime + 6) > 19000);
});
```

Run: `node --test tests/music.test.js`
Expected: FAIL mit `SyntaxError: The requested module '../js/audio.js' does not provide an export named 'MusicPlayer'`.

- [ ] **Step 2: Musik-Klasse** (an das Ende von `js/audio.js` anhängen)

```js
// --- Musik (Phase 7.25) ---------------------------------------------------------------------------------------------
export const MUSIC_PAD = 0.1; // s Polster an beiden Enden jeder Musik-Datei (tools/sound/dsp.py LOOP_PAD)
export const ACCENT_GAP = [25, 60]; // s zwischen zwei Musik-Akzenten
const FOG_SECS = 6; // wie LIVING_SECS.mist in js/fx.js
const OPEN_HZ = 20000;

// Nächste Taktgrenze eines Sets, das bei start begann (für Set-Wechsel auf den Takt).
export function nextBar(start, now, bar) {
  return start + Math.ceil((now - start) / bar - 1e-9) * bar;
}

// Musik-Set: alle Stems eines Sets laufen phasengleich (gemeinsamer Start und Versatz auf der AudioContext-Uhr).
// Neue Stems (höhere Stufe) steigen an der passenden Stelle ein; ein Set-Wechsel beginnt auf der nächsten Taktgrenze.
export class MusicPlayer {
  constructor(board) {
    this.board = board;
    this.set = null; // { name, bar, start, offset }
    this.voices = new Map(); // Stem-Name → { src, gain }
    this.req = 0;
  }

  async play(spec, { fade = 4 } = {}) {
    const b = this.board;
    if (!b.ctx) return;
    const req = ++this.req;
    if (!spec || b.silent) {
      this.stopAll(fade);
      this.set = null;
      return;
    }
    const now = b.ctx.currentTime;
    if (this.set?.name !== spec.set) {
      const old = this.set;
      const at = Math.max(old ? nextBar(old.start, now + 0.05, old.bar) : now + 0.05, now + (spec.delay ?? 0));
      this.stopAll(Math.min(fade, 2));
      this.set = { name: spec.set, bar: spec.bar, start: at, offset: Math.floor(Math.random() * 12) * spec.bar };
    }
    for (const [name, v] of this.voices) if (!(name in spec.stems)) this.stopVoice(name, v, fade);
    for (const [name, gain] of Object.entries(spec.stems)) {
      await this.stem(name, gain, fade);
      if (req !== this.req) return;
    }
  }

  async stem(name, gain, fade) {
    const b = this.board;
    const v = this.voices.get(name);
    if (v) { glide(v.gain.gain, gain, b.ctx.currentTime, fade); return; }
    const set = this.set;
    const buf = await b.load(name);
    if (!buf || set !== this.set || this.voices.has(name)) return;
    const len = buf.duration - 2 * MUSIC_PAD;
    const when = Math.max(b.ctx.currentTime + 0.05, set.start);
    const pos = (((set.offset + when - set.start) % len) + len) % len;
    const src = b.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = MUSIC_PAD;
    src.loopEnd = buf.duration - MUSIC_PAD;
    const g = b.ctx.createGain();
    g.gain.setValueAtTime(0, b.ctx.currentTime);
    glide(g.gain, gain, when, fade, 0);
    src.connect(g).connect(b.bus.bed);
    src.start(when, MUSIC_PAD + pos);
    this.voices.set(name, { src, gain: g });
    b.note?.('music', name);
  }

  stopVoice(name, v, fade) {
    const t = this.board.ctx.currentTime;
    glide(v.gain.gain, 0, t, fade);
    try { v.src.stop(t + fade + 0.1); } catch { /* schon beendet */ }
    this.voices.delete(name);
  }

  stopAll(fade) {
    for (const [name, v] of [...this.voices]) this.stopVoice(name, v, fade);
  }
}
```

- [ ] **Step 3: Szene, Hintergrund-EQ, Nebel, Akzente** (Methoden in `SoundBoard`, direkt vor `stopAtmo()`)

```js
  // Hintergrund-EQ für Musik, Atmo und Umgebung: Hochpass 60 Hz, Sprachlücke −4 dB bei 2,5 kHz, Nebel-Tiefpass.
  makeBgEq() {
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 60;
    const peak = this.ctx.createBiquadFilter();
    peak.type = 'peaking';
    peak.frequency.value = 2500;
    peak.Q.value = 0.7;
    peak.gain.value = -4;
    const fog = this.ctx.createBiquadFilter();
    fog.type = 'lowpass';
    fog.frequency.value = OPEN_HZ;
    hp.connect(peak).connect(fog).connect(this.master);
    this.fogNode = fog;
    return hp;
  }

  // Nebel: Musik, Atmo und Umgebung dumpfer (hz) oder wieder offen (null), in 6 s wie das Bild.
  fog(hz) {
    if (!this.fogNode) return;
    const f = this.fogNode.frequency;
    const t = this.ctx.currentTime;
    f.cancelScheduledValues(t);
    f.setValueAtTime(f.value, t);
    f.linearRampToValueAtTime(hz ?? OPEN_HZ, t + FOG_SECS);
  }

  accents(list = []) {
    if (list.join('|') === this.accentList.join('|')) return;
    this.accentList = list;
    clearTimeout(this.accentTimer);
    this.accentTimer = null;
    if (list.length) this.scheduleAccent();
  }

  scheduleAccent() {
    const [lo, hi] = ACCENT_GAP;
    this.accentTimer = setTimeout(() => {
      this.playAccent();
      this.scheduleAccent();
    }, (lo + Math.random() * (hi - lo)) * 1000);
  }

  async playAccent() {
    if (!this.ctx || this.hidden || this.silent || this.fx || !this.music.set || this.ctx.state !== 'running') return;
    const name = this.pick(this.accentList);
    const buf = await this.load(name);
    if (!buf || this.fx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.value = 0.8;
    src.connect(g).connect(this.bus.bed);
    src.start();
    this.note?.('accent', name);
  }

  // Wendet das Klangbild eines Schritts (js/soundscape.js) in einem Aufruf an.
  scene(s) {
    this.lastScene = s; // für „Ton an“ nach dem Ohne-Ton-Modus
    if (!this.ctx) return;
    const fade = s.fade ?? FADE;
    this.atmo(s.atmo, { fade, level: ATMO_LEVEL * (s.atmoLevel ?? 1) });
    this.layers(s.layers ?? [], { fade });
    this.bed(s.bed);
    this.ambience(s.events?.list ?? [], s.events?.gap);
    this.music.play(s.music, { fade: s.scene === 'end' ? 1.5 : 4 });
    this.accents(s.accents ?? []);
    this.fog(s.lowpass);
  }
```

Im Konstruktor nach `this.previewNode = null;` ergänzen:

```js
    this.music = new MusicPlayer(this); // Musik-Stems im Bus „bed“ (Regler „Musik“)
    this.accentList = [];
    this.accentTimer = null;
    this.lastScene = null;
```

In `unlock()` (Fassung aus Task 7.8) vor der `for`-Schleife über `LEVELS` einfügen `const bg = this.makeBgEq();` und in der Schleife `d.connect(this.master);` ersetzen durch `d.connect(bg); // Musik, Atmo und Umgebung laufen durch den Hintergrund-EQ`. Den Kopfkommentar (Signalweg) ergänzen um die Zeile `//   duckAtmo, duckBed, duckEv → bgEQ (Hochpass 60 Hz · −4 dB bei 2,5 kHz · Nebel-Tiefpass) → master`.

`ambience` beginnt jetzt mit (gleiche Liste, anderer Abstand je Stufe muss neu planen):

```js
  ambience(names = [], gap = EVENT_GAP.day) {
    if (names.join('|') === this.events.join('|') && gap === this.eventGap) return;
```

In `background(hidden)` (Task 7.9) im Zweig `if (hidden) {` nach `this.eventTimer = null;` ergänzen:

```js
      clearTimeout(this.accentTimer);
      this.accentTimer = null;
```

und am Ende der Methode nach `if (this.events.length && !this.eventTimer) this.scheduleEvent();`:

```js
    if (this.accentList.length && !this.accentTimer) this.scheduleAccent();
```

In `setSilent(on)` (Task 7.11) im Zweig `if (on) {` vor `return;` ergänzen `this.music.play(null, { fade: 0.3 });` und am Ende der Methode (Zweig „aus“):

```js
    if (this.lastScene?.music) this.music.play(this.lastScene.music);
```

Konstanten oben bei den übrigen ergänzen (sie stehen in Step 2 bereits als `export const MUSIC_PAD`, `ACCENT_GAP`, `FOG_SECS`, `OPEN_HZ`).

- [ ] **Step 4: Grün**

Run: `node --test tests/*.test.js`
Expected: PASS (5 neue Tests in `music.test.js`)

- [ ] **Step 5: Commit**

```bash
git add js/audio.js tests/music.test.js
git commit -m "Audio: Musik-Stems phasengleich mit Taktwechsel, Hintergrund-EQ, Nebel-Tiefpass, Akzente, scene()"
```

**Behebt:** FOLEY-01 (Musik in der Engine), FOLEY-09 (Musik im geduckten Bus)

---

### Task 7.26: Klang-Manifest in `flow.js`, `sw.js` und `LICENSES.md` nachziehen

**Files:**
- Modify (fremde Spur Logik, Grund: das Klang-Manifest `VARIANTS`/`BEDS`/`SOUND_NAMES` liegt in `js/flow.js`): `js/flow.js:66-118` (von `// Schritte mit mehreren Sound-Varianten` bis vor `// callDead (Hausregel)`), `js/flow.js` in `pick()` die Zeile `bed: BEDS[id] ?? null,`
- Modify (fremde Spur UI, Grund: Probe der Musik-Ebene zeigt sonst auf eine gelöschte Datei): `js/app.js:847`
- Modify: `sw.js` (`SOUNDS`)
- Delete: `sounds/jaeger-2.mp3`, `sounds/bett-dorf.mp3`
- Modify (generiert): `sounds/LICENSES.md`, `tools/sound/metrics.json`
- Test: `tests/flow.test.js`, `tests/sounds.test.js`

**Interfaces:**
- Produces: `VARIANTS` (Liste oder `{ base, hard }`), `soundFor(id, tier = 0)`, `BEDS = { werwolf: { base, hard } }`, `bedFor(id, tier = 0)`, `MUSIC = { nacht, 'tag-hell', 'tag-unruhig', spannung }` je `{ bar, stems, accents }`, `NIGHT_EXTRA[tier]`, `AMBIENT_EVENTS` (erweitert), `AMBIENT_LAYERS` (unverändert, Mono-Pegel × 0,707 aus 7.16), `RAIN = 'atmo-regen'`, `SOUND_NAMES` (107 Namen)

- [ ] **Step 1: Fehlschlagende Tests** (`tests/flow.test.js`: Import erweitern zu `import { buildRound, winnersFor, SOUND_NAMES, soundFor, bedFor } from '../js/flow.js';`, am Ende anhängen)

```js
test('soundFor: harte Fassungen erst ab Stufe 2, ab Stufe 3 bevorzugt', () => {
  assert.deepEqual(soundFor('werwolf'), ['werwolf', 'werwolf-2', 'werwolf-3']);
  assert.deepEqual(soundFor('werwolf', 1), ['werwolf', 'werwolf-2', 'werwolf-3']);
  assert.deepEqual(soundFor('werwolf', 2), ['werwolf', 'werwolf-2', 'werwolf-3', 'werwolf-4', 'werwolf-5']);
  assert.deepEqual(soundFor('werwolf', 3), ['werwolf-4', 'werwolf-5', 'werwolf']);
  assert.deepEqual(soundFor('hexe', 3), ['hexe', 'hexe-2', 'hexe-3']);
  assert.equal(soundFor('dieb', 3), 'dieb');
  assert.ok(!SOUND_NAMES.includes('jaeger-2') && !SOUND_NAMES.includes('bett-dorf'));
});

test('Werwolf-Schritt: Bett je Stufe, Abstimmung ohne Bett', () => {
  assert.equal(bedFor('werwolf'), 'bett-wolf');
  assert.equal(bedFor('werwolf', 2), 'bett-wolf-2');
  assert.equal(bedFor('abstimmung', 3), null);
});
```

In `tests/sounds.test.js` den Block `const PENDING = new Set([...]);` löschen (nur noch `'jaeger-2'` und `'bett-dorf'` standen darin; beide Dateien entfallen) sowie den Test „PENDING nennt nur vorhandene Dateien“ und die Zeile `if (PENDING.has(name)) continue;`.

Run: `node --test tests/flow.test.js tests/sounds.test.js`
Expected: FAIL (`soundFor('werwolf', 2)` liefert die alte Liste; `bedFor` ist kein Export; Grenzwerte melden `bett-dorf` und `jaeger-2`).

- [ ] **Step 2: Manifest** (`js/flow.js`, den Bereich von `// Schritte mit mehreren Sound-Varianten` bis vor `// callDead (Hausregel)` ersetzen)

```js
// Schritte mit mehreren Sound-Fassungen (eine wird zufällig gewählt, nie zweimal dieselbe hintereinander).
// Liste: immer dieselben Fassungen. { base, hard }: ab Stufe 2 (soundscape.tierFor) kommen harte Fassungen dazu,
// ab Stufe 3 werden sie bevorzugt.
export const VARIANTS = {
  jaeger: ['jaeger', 'jaeger-3', 'jaeger-4'], // drei Gewehrschüsse, Vögel flattern auf
  nacht: { base: ['nacht', 'nacht-2', 'nacht-3'], hard: ['nacht-4'] }, // … Stufe ≥ 2: Sturm
  morgen: ['morgen', 'morgen-2', 'morgen-3'], // drei Hahnenschreie
  werwolf: { base: ['werwolf', 'werwolf-2', 'werwolf-3'], hard: ['werwolf-4', 'werwolf-5'] },
  seherin: ['seherin', 'seherin-2'],
  hexe: ['hexe', 'hexe-2', 'hexe-3'], // drei verschiedene Lacher
  heiler: ['heiler', 'heiler-2'],
  opfer: ['opfer', 'opfer-2'],
  abstimmung: { base: ['abstimmung', 'abstimmung-2', 'abstimmung-3'], hard: ['abstimmung-4'] }, // Trommel + Spannungsakkord
  floetenspieler: ['floetenspieler', 'floetenspieler-2'],
  verzauberte: ['verzauberte', 'verzauberte-2'],
};

// Spannungs-Betten: leise Schleifen während eines Schritts (Stufe ≥ 2: dringlichere Fassung).
// Die Abstimmung hat kein Bett mehr: Gemurmel unter echter Diskussion verdeckt die Spieler (FOLEY-19), dort läuft Musik.
export const BEDS = {
  werwolf: { base: 'bett-wolf', hard: 'bett-wolf-2' },
};

// Musik-Sets: Stems je Zustand (Länge in Takten gleich, phasengleich gestartet), Takt in s, Akzente.
export const MUSIC = {
  nacht: { bar: 4, stems: ['mus-nacht-0', 'mus-nacht-1', 'mus-nacht-2', 'mus-nacht-3'],
    accents: ['mus-akzent-horn', 'mus-akzent-glocke', 'mus-akzent-celli'] },
  'tag-hell': { bar: 8 / 3, stems: ['mus-tag-hell'], accents: ['mus-akzent-harfe'] },
  'tag-unruhig': { bar: 8 / 3, stems: ['mus-tag-unruhig'], accents: ['mus-akzent-celli'] },
  spannung: { bar: 2.5, stems: ['mus-spannung-0', 'mus-spannung-1', 'mus-spannung-2'], accents: [] },
};

// Zufällige Einzel-Ereignisse je Phase, damit die Atmo nicht nach Schleife klingt.
// Doppelte Einträge wiegen schwerer: Eulen bleiben das häufigste Nacht-Geräusch.
export const AMBIENT_EVENTS = {
  night: ['ev-eule-1', 'ev-eule-2', 'ev-eule-nah-1', 'ev-eule-nah-2', 'ev-eule-fern-1', 'ev-eule-fern-2',
    'ev-eule-nah-1', 'ev-eule-nah-2', 'ev-eule-fern-1',
    'ev-unterholz-1', 'ev-unterholz-2', 'ev-unterholz-3', 'ev-fuchs', 'ev-wolf-fern', 'ev-rudel-fern', 'ev-hund-fern',
    'ev-wind', 'ev-donner', 'ev-donner-2', 'ev-fledermaus', 'ev-reh', 'ev-frosch', 'ev-rabe'],
  day: ['ev-kraehe', 'ev-huhn', 'ev-kuh', 'ev-pferd', 'ev-hahn-fern', 'ev-hund-fern',
    'ev-rotkehlchen', 'ev-amsel-warn', 'ev-taube', 'ev-ziege', 'ev-schaf', 'ev-katze', 'ev-bussard',
    'ev-hahn-2', 'ev-huhn-2', 'ev-ziege-2', 'ev-schaf-2'],
};

// Zusätzliche Nacht-Ereignisse je Stufe (kumulativ): ab 1 Fledermäuse, ab 2 Knarren und Wolf nah, ab 3 Werwolf und Lachen fern.
export const NIGHT_EXTRA = [
  [],
  ['ev-fledermaus-2', 'ev-fledermaus-3'],
  ['ev-knarren', 'ev-wolf-nah'],
  ['ev-werwolf-fern', 'ev-lachen-fern', 'ev-donner', 'ev-donner-2'],
];

// Dauer-Schichten je Phase: Haupt-Atmo plus Natur-Schichten (level relativ, swell = träge Wind-Wellen).
// Die Schicht-Dateien sind mono und werden auf beide Kanäle kopiert (+3 dB): Pegel deshalb × 0,707 (Task 7.16).
export const AMBIENT_LAYERS = {
  night: { atmo: 'atmo-nacht', layers: [{ name: 'atmo-grillen', level: 0.99 }, { name: 'atmo-baeume', level: 0.71, swell: true }] },
  day: { atmo: 'atmo-tag', layers: [{ name: 'atmo-baeume', level: 0.32, swell: true }, { name: 'atmo-bach', level: 0.64 }] },
};
export const RAIN = 'atmo-regen'; // Schicht bei Wetter „regen“

// Sound eines Schritts je Stufe: Stufe 0–1 Grundfassungen, 2 alle, 3 harte zuerst plus eine Grundfassung.
export function soundFor(id, tier = 0) {
  const v = VARIANTS[id];
  if (!v) return id;
  if (Array.isArray(v)) return v;
  if (tier < 2) return v.base;
  if (tier < 3) return [...v.base, ...v.hard];
  return [...v.hard, v.base[0]];
}

export const bedFor = (id, tier = 0) => {
  const b = BEDS[id];
  return b ? (tier >= 2 ? b.hard : b.base) : null;
};

const variantNames = (v) => (Array.isArray(v) ? v : [...v.base, ...v.hard]);

export const SOUND_NAMES = [...new Set([
  ...NIGHT.map((d) => d.id),
  ...DAY.filter((d) => !d.optional).map((d) => d.id),
  ...CASES.map((d) => d.id),
  ...Object.values(VARIANTS).flatMap(variantNames),
  ...Object.values(BEDS).flatMap((b) => [b.base, b.hard]),
  ...Object.values(AMBIENT_EVENTS).flat(),
  ...NIGHT_EXTRA.flat(),
  ...Object.values(MUSIC).flatMap((m) => [...m.stems, ...m.accents]),
  ...WINNERS.map((w) => w.sound),
  ...Object.values(AMBIENT_LAYERS).flatMap((p) => [p.atmo, ...p.layers.map((l) => l.name)]),
  RAIN,
])];
```

In `pick()` die Zeile `bed: BEDS[id] ?? null,` ersetzen durch `bed: bedFor(id),`.

- [ ] **Step 3: Dateien entfernen, Service Worker und Lizenzen**

```bash
git rm sounds/jaeger-2.mp3 sounds/bett-dorf.mp3
python3 tools/sound/licenses.py && python3 tools/sound/check.py --strict
```

Expected: `LICENSES.md: 77 Werkstatt-Zeilen geschrieben`, `107 gemessen, 0 mit Verstößen; alle Sounds zusammen 9.4 MB` (± 0,3 MB).

In `sw.js` aus `SOUNDS` die Zeilen `'sounds/jaeger-2.mp3',` und `'sounds/bett-dorf.mp3',` löschen und vor `];` von `SOUNDS` anhängen:

```js
  'sounds/abstimmung-3.mp3',
  'sounds/abstimmung-4.mp3',
  'sounds/hexe-3.mp3',
  'sounds/jaeger-3.mp3',
  'sounds/jaeger-4.mp3',
  'sounds/nacht-4.mp3',
  'sounds/werwolf-4.mp3',
  'sounds/werwolf-5.mp3',
  'sounds/bett-wolf-2.mp3',
  'sounds/ev-rabe.mp3',
  'sounds/ev-fledermaus-2.mp3',
  'sounds/ev-fledermaus-3.mp3',
  'sounds/ev-knarren.mp3',
  'sounds/ev-wolf-nah.mp3',
  'sounds/ev-werwolf-fern.mp3',
  'sounds/ev-lachen-fern.mp3',
  'sounds/ev-hahn-2.mp3',
  'sounds/ev-huhn-2.mp3',
  'sounds/ev-ziege-2.mp3',
  'sounds/ev-schaf-2.mp3',
  'sounds/atmo-regen.mp3',
  'sounds/mus-nacht-0.mp3',
  'sounds/mus-nacht-1.mp3',
  'sounds/mus-nacht-2.mp3',
  'sounds/mus-nacht-3.mp3',
  'sounds/mus-tag-hell.mp3',
  'sounds/mus-tag-unruhig.mp3',
  'sounds/mus-spannung-0.mp3',
  'sounds/mus-spannung-1.mp3',
  'sounds/mus-spannung-2.mp3',
  'sounds/mus-akzent-horn.mp3',
  'sounds/mus-akzent-harfe.mp3',
  'sounds/mus-akzent-glocke.mp3',
  'sounds/mus-akzent-celli.mp3',
```

`CACHE` bleibt unverändert (Hochzählen nur im Release).

`js/app.js:847` ersetzen durch:

```js
  if (kind === 'bed') return step?.bed ?? (phase === 'night' ? 'mus-nacht-0' : 'mus-tag-unruhig');
```

- [ ] **Step 4: Grün**

Run: `node --test tests/*.test.js`
Expected: PASS (flow, sounds, pwa: `SOUNDS` gleich `SOUND_NAMES`)

- [ ] **Step 5: Commit**

```bash
git add js/flow.js js/app.js sw.js sounds/ tools/sound/metrics.json tests/flow.test.js tests/sounds.test.js
git commit -m "Sounds: gestufte Fassungen, Musik- und Ereignis-Manifest, Bogen und Dorf-Gemurmel entfernt"
```

**Behebt:** FOLEY-01 (Manifest der Stufen), FOLEY-07 (Bogen aus dem Pool), FOLEY-19 (kein Gemurmel-Bett unter echter Diskussion)

---

### Task 7.27: `js/soundscape.js`: Szenen und Stufen 0–3, rein und getestet

**Files:**
- Create: `js/soundscape.js`, `tests/soundscape.test.js`
- Modify: `sw.js` (`SHELL`: `'js/soundscape.js',` nach `'js/audio.js',`)

**Interfaces:**
- Consumes: `soundFor`, `bedFor`, `MUSIC`, `AMBIENT_EVENTS`, `AMBIENT_LAYERS`, `NIGHT_EXTRA`, `RAIN` (7.26), `gloomFor` (`js/living.js`), `PHASE_FADE` (7.4)
- Produces: `tierFor(game) → 0…3`, `sceneFor(step, ended) → 'night' | 'night.predator' | 'dawn' | 'day.grave' | 'day.uneasy' | 'tension' | 'tension.after' | 'end'`, `soundscape({ game, step, living }) → { scene, tier, fade, atmo, atmoLevel, layers, bed, events: { list, gap }, music: { set, bar, stems, delay } | null, accents, lowpass, stinger }`, `END`, `NIGHT_GAP`

- [ ] **Step 1: Fehlschlagende Tests** (`tests/soundscape.test.js`)

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tierFor, sceneFor, soundscape, END, NIGHT_GAP } from '../js/soundscape.js';
import { buildRound, SOUND_NAMES } from '../js/flow.js';
import { rolesForMode } from '../js/roles.js';

const roles = rolesForMode('standard').map((r) => r.id);
const game = (o = {}) => ({ mode: 'standard', roles, round: 1, dead: [], players: [], index: 0, ...o });
const stepOf = (id, round = 1) => buildRound({ mode: 'standard', roles, round, dead: [] }).find((s) => s.id === id);

test('tierFor: Runde 1 → 0, Runde 2 → 1, Runde 3 → 2, ab Runde 4 → 3', () => {
  assert.deepEqual([1, 2, 3, 4, 9].map((round) => tierFor(game({ round }))), [0, 1, 2, 3, 3]);
  assert.equal(tierFor(null), 0);
});

test('tierFor: halbes Dorf tot → mindestens 2, Endspiel → 3', () => {
  const players = Array.from({ length: 8 }, (_, i) => ({ name: `S${i}`, dead: i < 4 }));
  assert.equal(tierFor(game({ round: 1, players })), 2);
  const late = Array.from({ length: 8 }, (_, i) => ({ name: `S${i}`, dead: i < 5 }));
  assert.equal(tierFor(game({ round: 1, players: late })), 3);
});

test('tierFor: kein geheimes Wissen (gleiche Stufe mit und ohne Hausregel, gleich viele Tote mit anderen Rollen)', () => {
  const a = game({ round: 2, dead: ['seherin'], callDead: true });
  const b = game({ round: 2, dead: ['werwolf'], callDead: false });
  assert.equal(tierFor(a), tierFor(b));
});

test('sceneFor: Szene je Schritt', () => {
  assert.equal(sceneFor(stepOf('nacht')), 'night');
  assert.equal(sceneFor(stepOf('werwolf')), 'night.predator');
  assert.equal(sceneFor(stepOf('morgen')), 'dawn');
  assert.equal(sceneFor(stepOf('opfer')), 'day.grave');
  assert.equal(sceneFor(stepOf('abstimmung')), 'tension');
  assert.equal(sceneFor({ id: 'sonderfaelle', phase: 'day', optional: true }), 'tension.after');
  assert.equal(sceneFor({ id: 'ereignis', phase: 'day' }), 'day.uneasy');
  assert.equal(sceneFor(stepOf('nacht'), true), 'end');
});

test('soundscape Nacht: Stems wachsen mit der Stufe, Ereignis-Abstand schrumpft', () => {
  const at = (round) => soundscape({ game: game({ round }), step: stepOf('nacht', round), living: {} });
  assert.deepEqual(Object.keys(at(1).music.stems), ['mus-nacht-0']);
  assert.deepEqual(Object.keys(at(4).music.stems), ['mus-nacht-0', 'mus-nacht-1', 'mus-nacht-2', 'mus-nacht-3']);
  assert.deepEqual(at(4).events.gap, NIGHT_GAP[3]);
  assert.ok(at(4).events.list.includes('ev-werwolf-fern'));
  assert.ok(!at(1).events.list.includes('ev-werwolf-fern'));
  assert.equal(at(1).fade, 3.5);
});

test('soundscape Werwolf: Grillen auf 25 %, Musik leiser, Bett je Stufe', () => {
  const s0 = soundscape({ game: game(), step: stepOf('werwolf'), living: {} });
  const night = soundscape({ game: game(), step: stepOf('nacht'), living: {} });
  const crickets = (s) => s.layers.find((l) => l.name === 'atmo-grillen').level;
  assert.ok(Math.abs(crickets(s0) - crickets(night) * 0.25) < 1e-9);
  assert.ok(s0.music.stems['mus-nacht-0'] < 1);
  assert.equal(s0.bed, 'bett-wolf');
  assert.equal(soundscape({ game: game({ round: 3 }), step: stepOf('werwolf', 3), living: {} }).bed, 'bett-wolf-2');
});

test('soundscape Tag: Morgen hell, Opfer still, Abstimmung Spannung ohne Bett', () => {
  const dawn = soundscape({ game: game(), step: stepOf('morgen'), living: {} });
  assert.equal(dawn.music.set, 'tag-hell');
  assert.equal(dawn.music.delay, 5);
  assert.equal(dawn.fade, 5);
  const grave = soundscape({ game: game(), step: stepOf('opfer'), living: {} });
  assert.equal(grave.music, null);
  assert.deepEqual(grave.events.list, []);
  const vote = soundscape({ game: game({ round: 3 }), step: stepOf('abstimmung', 3), living: {} });
  assert.equal(vote.music.set, 'spannung');
  assert.equal(vote.bed, null);
  assert.deepEqual(vote.stinger, ['abstimmung', 'abstimmung-2', 'abstimmung-3', 'abstimmung-4']);
});

test('soundscape Wetter: Regen-Schicht, Nebel-Tiefpass', () => {
  const rain = soundscape({ game: game(), step: stepOf('nacht'), living: { weather: 'regen' } });
  assert.ok(rain.layers.some((l) => l.name === 'atmo-regen'));
  const fog = soundscape({ game: game(), step: stepOf('nacht'), living: { weather: 'nebel' } });
  assert.equal(fog.lowpass, 1800);
  assert.equal(soundscape({ game: game(), step: stepOf('nacht'), living: {} }).lowpass, null);
});

test('soundscape Spielende: alles aus', () => {
  assert.deepEqual(soundscape({ game: game({ ended: true }), step: null, living: {} }), END);
});

test('Jeder Name aus soundscape steht in SOUND_NAMES', () => {
  for (const round of [1, 2, 3, 4]) {
    for (const step of buildRound({ mode: 'neumond', roles: rolesForMode('neumond').map((r) => r.id), round, dead: [] })) {
      for (const weather of [null, 'regen']) {
        const s = soundscape({ game: game({ round }), step, living: { weather } });
        const names = [s.atmo, s.bed, ...s.layers.map((l) => l.name), ...s.events.list, ...s.accents,
          ...Object.keys(s.music?.stems ?? {}), ...[s.stinger ?? []].flat()].filter(Boolean);
        for (const n of names) assert.ok(SOUND_NAMES.includes(n), `${step.id}: ${n}`);
      }
    }
  }
});
```

Run: `node --test tests/soundscape.test.js`
Expected: FAIL mit `Cannot find module '…/js/soundscape.js'`.

- [ ] **Step 2: Implementieren** (`js/soundscape.js`)

```js
// Klangbild je Spielschritt: Szene, Steigerungsstufe 0–3, Atmo-Schichten, Ereignisse, Musik-Stems.
// Rein (ohne DOM, ohne Audio): app.js reicht das Ergebnis an audio.scene() weiter.
// Geheimhaltung: Die Stufe hängt nur an der Runde und an der Zahl der Toten, nie an geheimem Wissen.
import { soundFor, bedFor, MUSIC, AMBIENT_EVENTS, AMBIENT_LAYERS, NIGHT_EXTRA, RAIN } from './flow.js';
import { gloomFor } from './living.js';
import { PHASE_FADE } from './audio.js';

const dB = (x) => 10 ** (x / 20);
export const NIGHT_GAP = [[6, 18], [6, 18], [5, 14], [4, 12]]; // Abstand der Nacht-Ereignisse je Stufe (s)
const DAY_GAP = [9, 26];
const RARE_GAP = [20, 50];
const PREDATOR = ['ev-wolf-fern', 'ev-rudel-fern', 'ev-unterholz-1', 'ev-unterholz-2', 'ev-unterholz-3'];

// Stems je Stufe (Faktor). Nacht: Bordun, + Puls −6 dB, + Dissonanz −8 dB, + Trommel −6 dB.
const NIGHT_STEMS = [
  { 'mus-nacht-0': 1 },
  { 'mus-nacht-0': 1, 'mus-nacht-1': dB(-6) },
  { 'mus-nacht-0': 1, 'mus-nacht-1': dB(-6), 'mus-nacht-2': dB(-8) },
  { 'mus-nacht-0': 1, 'mus-nacht-1': dB(-6), 'mus-nacht-2': dB(-8), 'mus-nacht-3': dB(-6) },
];
// Spannung: Ostinato, + Trommel −8 dB, Trommel −4 / Hoch −10 dB, alles.
const TENSION_STEMS = [
  { 'mus-spannung-0': 1 },
  { 'mus-spannung-0': 1, 'mus-spannung-1': dB(-8) },
  { 'mus-spannung-0': 1, 'mus-spannung-1': dB(-4), 'mus-spannung-2': dB(-10) },
  { 'mus-spannung-0': 1, 'mus-spannung-1': 1, 'mus-spannung-2': dB(-4) },
];

export function tierFor(game) {
  if (!game) return 0;
  const round = Math.max(1, game.round | 0);
  let tier = Math.min(3, round - 1);
  const gloom = gloomFor(game);
  if (gloom >= 0.5) tier = Math.max(tier, 2);
  const players = game.players ?? [];
  const dead = players.length ? players.filter((p) => p.dead).length : (game.dead ?? []).length;
  const alive = players.length ? players.length - dead : (game.roles ?? []).length - dead;
  if (gloom >= 0.75 || (dead > 0 && alive <= 3)) tier = 3;
  return tier;
}

export function sceneFor(step, ended = false) {
  if (ended || !step) return 'end';
  if (step.phase === 'night') return step.id === 'werwolf' ? 'night.predator' : 'night';
  if (step.id === 'morgen') return 'dawn';
  if (step.id === 'opfer') return 'day.grave';
  if (step.id === 'abstimmung') return 'tension';
  if (step.optional) return 'tension.after';
  return 'day.uneasy';
}

const scale = (stems, f) => Object.fromEntries(Object.entries(stems).map(([k, v]) => [k, v * f]));
const music = (set, stems, delay = 0) => ({ set, bar: MUSIC[set].bar, stems, delay });

export const END = {
  scene: 'end', tier: 0, fade: 4, atmo: null, atmoLevel: 1, layers: [], bed: null,
  events: { list: [], gap: DAY_GAP }, music: null, accents: [], lowpass: null, stinger: null,
};

export function soundscape({ game, step, living = {} }) {
  const scene = sceneFor(step, !!game?.ended);
  if (scene === 'end') return { ...END };
  const tier = tierFor(game);
  const phase = step.phase;
  const amb = AMBIENT_LAYERS[phase];
  const rain = living.weather === 'regen';
  let layers = amb.layers.map((l) => ({ ...l }));
  let events = { list: AMBIENT_EVENTS[phase], gap: DAY_GAP };
  let m = null;
  let atmoLevel = 1;
  if (phase === 'night') {
    events = { list: [...AMBIENT_EVENTS.night, ...NIGHT_EXTRA.slice(0, tier + 1).flat()], gap: NIGHT_GAP[tier] };
    m = music('nacht', NIGHT_STEMS[tier]);
    if (scene === 'night.predator') {
      layers = layers.map((l) => (l.name === 'atmo-grillen' ? { ...l, level: l.level * 0.25 } : l)); // Grillen verstummen
      events = { list: PREDATOR, gap: NIGHT_GAP[tier] };
      m = music('nacht', scale(NIGHT_STEMS[tier], dB(-4)));
    }
  } else if (scene === 'dawn') {
    m = music('tag-hell', { 'mus-tag-hell': 1 }, 5);
  } else if (scene === 'day.grave') {
    atmoLevel = dB(-3);
    events = { list: [], gap: DAY_GAP };
  } else if (scene === 'day.uneasy') {
    m = music('tag-unruhig', { 'mus-tag-unruhig': 1 });
  } else {
    // Abstimmung: Abend kommt, Vögel leiser, erste Grillen
    const after = scene === 'tension.after' ? dB(-3) : 1;
    layers = [...layers.map((l) => ({ ...l, level: l.level * dB(-4) })), { name: 'atmo-grillen', level: dB(-12) }];
    events = { list: AMBIENT_EVENTS.day, gap: RARE_GAP };
    m = music('spannung', scale(TENSION_STEMS[tier], after));
  }
  if (rain) {
    layers = [...layers, { name: RAIN, level: 1 }];
    if (phase === 'night') events = { ...events, list: [...events.list, 'ev-donner', 'ev-donner-2'] };
  }
  return {
    scene,
    tier,
    fade: PHASE_FADE[phase],
    atmo: amb.atmo,
    atmoLevel,
    layers,
    bed: bedFor(step.id, tier),
    events,
    music: m,
    accents: m ? MUSIC[m.set].accents : [],
    lowpass: living.weather === 'nebel' ? 1800 : null,
    stinger: step.optional || !step.sound ? null : soundFor(step.id, tier),
  };
}
```

`sw.js`: in `SHELL` nach `'js/audio.js',` die Zeile `'js/soundscape.js',` einfügen (sonst schlägt `tests/pwa.test.js` fehl).

- [ ] **Step 3: Grün**

Run: `node --test tests/*.test.js`
Expected: PASS (10 neue Tests)

- [ ] **Step 4: Commit**

```bash
git add js/soundscape.js tests/soundscape.test.js sw.js
git commit -m "Audio: Klangbild je Schritt mit Szenen und Steigerungsstufen 0–3"
```

**Behebt:** FOLEY-01 (Szenen und Steigerung Runde für Runde)

---

### Task 7.28: Verdrahtung in `app.js`: Szene je Schritt, gestufter Stinger, Label „Musik“

**Files:**
- Modify (fremde Spur UI, Grund: Aufrufstellen der Audio-Engine): `js/app.js:3` und `js/app.js:9` (Imports), `render()` Audio-Block (heute `js/app.js:642-647`, nach 7.4/7.6), `upcomingSounds` (aus 7.6), `renderEndDialog` (heute `js/app.js:791-795`), `doRepeat` (aus 7.7)
- Modify (fremde Spur UI): `index.html:290-292` (Label und `aria-label` „Spannung“ → „Musik“)
- Test: `tests/e2e/audio.cjs` (neuer Check `szenen`)

**Interfaces:**
- Consumes: `soundscape`, `tierFor` (7.27), `audio.scene` (7.25), `audio.preload` (7.6), `playSound(name, opts)` (7.7)

- [ ] **Step 1: Fehlschlagender Browser-Check** (in `tests/e2e/audio.cjs` in das Objekt `checks` einfügen)

```js
  async szenen(b) {
    const { page: p, errors } = await open(b);
    await p.waitForFunction(() => window.__audio.music.voices.has('mus-nacht-0'), null, { timeout: 8000 });
    await goTo(p, 'Morgen');
    await p.waitForFunction(() => window.__audio.music.set?.name === 'tag-hell', null, { timeout: 8000 });
    await goTo(p, 'Diskussion & Abstimmung');
    await p.waitForFunction(() => window.__audio.music.set?.name === 'spannung', null, { timeout: 8000 });
    const fx = (await log(p)).filter((e) => e.kind === 'fx').map((e) => e.name);
    ok(fx.some((n) => n.startsWith('abstimmung')), `kein Abstimmungs-Stinger: ${fx.join(', ')}`);
    return { errors, info: `Stinger: ${fx.join(', ')}` };
  },
```

Run: `python3 -m http.server 8080 & sleep 1; node tests/e2e/audio.cjs http://localhost:8080/; kill %1`
Expected: `FEHL szenen: page.waitForFunction: Timeout 8000ms exceeded`, die anderen fünf `ok`.

- [ ] **Step 2: Verdrahten** (`js/app.js`)

Zeile 3 bleibt (`soundFor`, `AMBIENT_EVENTS`, `AMBIENT_LAYERS` braucht das Menü bzw. `previewSound` weiter).
Zeile 9: `import { SoundBoard, LEVELS, DEFAULT_LEVELS, TEST_TONE } from './audio.js';` (`EVENT_GAP` und `PHASE_FADE` braucht `app.js` nicht mehr)
Neu nach den Imports: `import { soundscape, tierFor } from './soundscape.js';`

`upcomingSounds` (aus 7.6) ersetzen:

```js
// Sounds, die als Nächstes gebraucht werden: Fassungen des nächsten Schritts (gleiche Stufe), sein Bett, Schleifen und Musik.
function upcomingSounds(g) {
  const n = peekNext(g);
  const s = soundscape({ game: g, step: n, living: {} });
  return [s.stinger, s.bed, s.atmo, ...s.layers.map((l) => l.name), ...Object.keys(s.music?.stems ?? {})];
}
```

Im Audio-Block von `render()` alles von `const amb = AMBIENT_LAYERS[step.phase];` bis `if (autoplay && !step.optional) playSound(step.sound);` ersetzen:

```js
  const scape = soundscape({ game, step, living: livingState(game) });
  audio.scene(scape); // Atmo, Schichten, Bett, Ereignisse, Musik und Nebel in einem Aufruf
  if (autoplay && scape.stinger) playSound(scape.stinger);
```

(die folgende Zeile `audio.preload(upcomingSounds(game));` aus 7.6 bleibt)

`doRepeat` (aus 7.7):

```js
const doRepeat = () => {
  audio.resume();
  if (game.ended) return playSound(winnerOf(game).sound);
  const step = currentStep(game);
  const s = soundscape({ game, step, living: {} });
  if (s.stinger) playSound(s.stinger, { again: true }); // dieselbe Fassung, wie die Hilfe verspricht
};
```

In `renderEndDialog` die Zeile `audio.stopAtmo();` ersetzen durch `audio.scene(soundscape({ game: { ended: true }, step: null })); // Musik 1,5 s, Atmo 4 s aus`.

`startGame`: die beiden Zeilen aus 7.6 (`const night = AMBIENT_LAYERS.night;` und `audio.unlock().then(…)`) an derselben Stelle ersetzen durch (das `.then` läuft erst, nachdem `startGame` das Spiel angelegt hat):

```js
  // sofort in der Geste entsperren (iOS), dann die erste Nacht samt Musik im Leerlauf vorladen
  audio.unlock().then(() => {
    const s = soundscape({ game, step: currentStep(game), living: {} });
    audio.preload([s.stinger, s.atmo, ...s.layers.map((l) => l.name), ...Object.keys(s.music?.stems ?? {})]);
  }).catch(() => {});
```

`index.html:290` und `:292`: `<span class="vol-text">Spannung</span>` → `<span class="vol-text">Musik</span>`, `aria-label="Probehören: Spannung"` → `aria-label="Probehören: Musik"`.

- [ ] **Step 3: Grün**

Run: `node --test tests/*.test.js && python3 -m http.server 8080 & sleep 1; node tests/e2e/audio.cjs http://localhost:8080/; node tests/e2e/journeys.cjs http://localhost:8080/; kill %1`
Expected: Unit-Tests PASS, sechs Zeilen `ok` in `audio.cjs` (`szenen: Stinger: nacht…, …, abstimmung…`), `journeys` ohne Fehler.

- [ ] **Step 4: Commit**

```bash
git add js/app.js index.html tests/e2e/audio.cjs
git commit -m "Audio: Klangbild je Schritt verdrahtet, gestufte Stinger, Regler heißt Musik"
```

**Behebt:** FOLEY-01 (Steigerung im Spiel hörbar)

---

### Task 7.29: Hörprobe-Seite `tools/hoerprobe.html`, `docs/audio.md`, Schlussprüfung

**Files:**
- Create: `tools/hoerprobe.html` (nicht in `sw.js`, nicht ausgeliefert)
- Modify: `docs/audio.md` (Tabellen und offener Punkt „Steigerung pro Runde“)
- Test: `tests/sounds.test.js`

**Interfaces:**
- Consumes: `soundscape`, `SoundBoard.scene`, `SOUND_NAMES`, `buildRound`

- [ ] **Step 1: Fehlschlagender Test** (an `tests/sounds.test.js` anhängen)

```js
test('Hörprobe-Seite liegt in tools/ und wird nicht ausgeliefert', () => {
  const page = new URL('../tools/hoerprobe.html', import.meta.url);
  assert.ok(existsSync(page), 'tools/hoerprobe.html fehlt');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(!sw.includes('hoerprobe'), 'Hörprobe steht im Service Worker');
});
```

Run: `node --test tests/sounds.test.js`
Expected: FAIL `tools/hoerprobe.html fehlt`

- [ ] **Step 2: Hörprobe-Seite** (`tools/hoerprobe.html`)

```html
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Hörprobe – Werwolf-Erzähler</title>
<style>
  body { font: 16px/1.4 system-ui, sans-serif; background: #111; color: #eee; margin: 1rem; }
  button { margin: 0.2rem; padding: 0.5rem 0.8rem; }
  section { margin-bottom: 1.2rem; }
  #log { font: 12px monospace; white-space: pre; max-height: 12rem; overflow: auto; background: #000; padding: 0.5rem; }
</style>
</head>
<body>
<h1>Hörprobe</h1>
<p>Server im Repo-Wurzelordner starten (<code>python3 -m http.server 8080</code>), dann <code>http://localhost:8080/tools/hoerprobe.html</code> öffnen. Abhör-Protokoll: 1) jeden Stinger mit und ohne Musik, 2) Szenenfolge einer Runde je Stufe, 3) Handy-Lautsprecher und Bluetooth-Box, 4) Tab wechseln, sperren, zurück.</p>
<section><h2>Szene und Stufe</h2>
  <label>Stufe <select id="tier"><option>0</option><option>1</option><option>2</option><option>3</option></select></label>
  <label>Wetter <select id="weather"><option value="">klar</option><option>regen</option><option>nebel</option></select></label>
  <div id="scenes"></div></section>
<section><h2>Stinger</h2><div id="stingers"></div></section>
<section><h2>Musik-Stems einzeln</h2><div id="stems"></div></section>
<section><h2>Protokoll</h2><div id="log"></div></section>
<script type="module">
import { SoundBoard } from '../js/audio.js';
import { soundscape } from '../js/soundscape.js';
import { buildRound, SOUND_NAMES } from '../js/flow.js';
import { rolesForMode } from '../js/roles.js';

const audio = new SoundBoard('../sounds/');
const roles = rolesForMode('neumond').map((r) => r.id);
const $ = (id) => document.getElementById(id);
const btn = (label, fn) => Object.assign(document.createElement('button'), { textContent: label, onclick: async () => { await audio.unlock(); fn(); } });
const show = () => { $('log').textContent = audio.log.map((e) => `${e.t.toFixed(2)}  ${e.kind.padEnd(8)} ${e.name}`).join('\n'); };
setInterval(show, 500);

const SCENES = ['nacht', 'werwolf', 'morgen', 'opfer', 'ereignis', 'abstimmung'];
for (const id of SCENES) {
  $('scenes').append(btn(id, () => {
    const round = Number($('tier').value) + 1;
    const step = buildRound({ mode: 'neumond', roles, round, dead: [] }).find((s) => s.id === id);
    const game = { mode: 'neumond', roles, round, dead: [], players: [] };
    const s = soundscape({ game, step, living: { weather: $('weather').value || null } });
    audio.scene(s);
    if (s.stinger) audio.play(s.stinger);
  }));
}
$('scenes').append(btn('Spielende', () => audio.scene(soundscape({ game: { ended: true }, step: null }))));
for (const n of SOUND_NAMES.filter((x) => !x.startsWith('ev-') && !x.startsWith('atmo-') && !x.startsWith('mus-') && !x.startsWith('bett-'))) {
  $('stingers').append(btn(n, () => audio.play(n)));
}
for (const n of SOUND_NAMES.filter((x) => x.startsWith('mus-'))) $('stems').append(btn(n, () => audio.preview('bed', n, 12)));
</script>
</body>
</html>
```

- [ ] **Step 3: `docs/audio.md` nachziehen**

Die Tabelle der Ebenen und Überblendungen ersetzen durch:

```markdown
| Ebene (Regler) | Inhalt | Pegel der Datei | Überblendung |
|---|---|---|---|
| Rollen (`fx`) | Stinger 2,4–4,5 s, Knopf-Stinger, Finale 10 s | −16 LUFS (Seherin −19,5) | 0,25 s aus |
| Atmosphäre (`atmo`) | `atmo-*` Schleifen, Regen bei Wetter „regen“ | −27 … −31 LUFS | Nacht 3,5 s, Tag 5 s |
| Musik (`bed`) | Stems je Szene und Stufe (`mus-*`), `bett-wolf`/`-2`, Akzente | −24 / −25 / −23 LUFS | 4 s, Set-Wechsel auf den Takt |
| Umgebung (`ev`) | Einzel-Ereignisse, Pool je Phase und Stufe | −24 LUFS | – |
```

Den offenen Punkt „Steigerung pro Runde“ ersetzen durch: „Erledigt in Phase 7: `js/soundscape.js` (Stufe 0–3 aus Runde und Zahl der Toten), harte Fassungen ab Stufe 2, dichtere Ereignisse, mehr Musik-Stems. Werkstatt: `tools/sound/` (`fetch.py` → `build.py` → `check.py`), Grenzwerte `tools/sound/limits.json`, Hörprobe `tools/hoerprobe.html`.“

- [ ] **Step 4: Schlussprüfung**

Run: `node --test tests/*.test.js && python3 tools/sound/check.py --strict && TMPDIR=$(mktemp -d) python3 tools/sound/test_dsp.py && python3 tools/sound/test_vsco.py`
Expected: alles PASS bzw. `ok`, `107 gemessen, 0 mit Verstößen; alle Sounds zusammen 9.4 MB` (≤ 20 MB). Danach Hörprobe mit dem Nutzer über `tools/hoerprobe.html` (Stufe 0 und 3, Regen, Nebel).

- [ ] **Step 5: Commit**

```bash
git add tools/hoerprobe.html docs/audio.md tests/sounds.test.js
git commit -m "Audio: Hörprobe-Seite und Doku zu Szenen, Stufen und Werkstatt"
```

**Behebt:** AUDIO-FB-17 (Doku), FOLEY Kap. 12 (Abhören im Kontext)

---

### Verworfen

| Befund | Grund |
|---|---|
| AUDIO-FB-09 (sichtbare „Sound läuft“-Anzeige) | E8: Barrierefreiheit entfällt. Kein Funktionsfehler, `body.playing` funktioniert; mit Task 7.8 endet der Zustand zudem am Ausklang. |
| FOLEY-11 (eigener Sound-Cache, Ladezeit) | E8: Offline-/Ladezeit-Optimierung entfällt. Übernommen ist nur das Größenbudget ≤ 20 MB (Task 7.15). |
| FOLEY Kap. 11.3/11.4 Hit-Sync (`hitAt`, `js/sound-meta.js`) | YAGNI: Vorladen (7.6) und Hit bei 0,25 s in der Datei (7.17) treffen das Bild; ein zweiter Zeitplan wäre eine weitere Fehlerquelle. |
| FOLEY 7.2 (d) Atempausen der Musik, Neumond-Bordun, UI-Foley, Ereigniskarten-Art-Stinger | Kein Befund, nur Vorschlag; nicht Teil der Wünsche des Nutzers. Im Delta-Dokument (7.14) als gestrichen vermerkt. |
| FOLEY-17 wörtlich („Hahn aus farm als zweite Stimme“) | Die farm-Aufnahme ist dieselbe Quelle (jsbarrett, freesound 200339) wie der vorhandene Hahn. Ein anderes Tier gibt es in den freigegebenen Quellen nicht; 7.22 nutzt drei verschiedene Rufe und eine tiefer gestimmte Fassung. |
| AUDIO-FB H1 / FOLEY 16 (Safari-Lücken, Handy-Lautsprecher, Bluetooth-Latenz) | Hypothesen, im Repo nicht prüfbar. Abgesichert durch das Musik-Polster (7.24/7.25), die ruhige Naht der Atmo (7.16) und die Hörprobe (7.29). |
| FOLEY 6.1 Instrumente Harfe, Celli, Pauke, Gran Cassa | Nicht im VSCO-Paket `core-1.0.0` (geprüft: 8 Instrumente plus Schlagzeug). Ersatz siehe 7.18. |

---

## Phase 8: Impeccable *polish*, danach *animate* (Spur UI, freigegeben: E5)

Läuft erst, wenn Phase 5 und 6 gemergt sind. Beide Befehle ändern dieselben Dateien (`styles.css`, `index.html`, `js/app.js`, `js/fx.js`) und laufen deshalb **streng nacheinander**, je ein Subagent.

### Task 8.1: Neue Critique als Ausgangslage

- [ ] **Schritt 1:** Zwei isolierte Subagenten: Impeccable *critique* Assessment A (Design-Review nach `.claude/skills/impeccable/reference/critique-rubric.md`) und Assessment B (`impeccable detect --json index.html` + Overlay mit `live-server stop --keep-inject`). Viewports 390×844, 820×1180, 1920×1080.
- [ ] **Schritt 2:** Orchestrator synthetisiert, speichert mit `.claude/skills/impeccable/scripts/impeccable critique-storage write` und vergleicht mit dem Ausgangsscore **28/40** (Audit vom 21.12.2026).
- [ ] **Schritt 3:** Befunde mit P1/P2, die nicht unter E8 fallen, werden die Eingabe für Task 8.2.

**Abnahme:** Score ≥ 32/40, kein P1 offen.

### Task 8.2: *polish*

- [ ] **Schritt 1:** Subagent liest `.claude/skills/impeccable/reference/polish.md` und `reference/craft-floor.md`, führt *polish* auf die Liste aus Task 8.1 aus (Refinement: Identität „Märchenbuch bei Nacht“ und Kerzen-Regel aus DESIGN.md bleiben).
- [ ] **Schritt 2:** `npm test` und `npm run e2e` grün; Screenshots vorher/nachher je Viewport im Scratchpad.
- [ ] **Schritt 3:** Commit `Design: Impeccable polish nach Critique`.

**Abnahme:** Critique-Wiederholung (A+B) ≥ 34/40; keine neuen Detektor-Funde.

### Task 8.3: *animate*

- [ ] **Schritt 1:** Subagent liest `.claude/skills/impeccable/reference/animate.md`; Bewegung nur dort, wo sie Bedeutung trägt (Schrittwechsel, Kartendrehung, Tod, Spielende). Nur `transform`/`opacity`, Messwerte aus Phase 6 dürfen nicht schlechter werden (`npm run perf`).
- [ ] **Schritt 2:** Bewegungsaufnahmen mit `.claude/skills/impeccable/scripts/impeccable motion-capture` normal und mit `prefers-reduced-motion: reduce`.
- [ ] **Schritt 3:** Agent `impeccable-motion-reviewer` prüft die Aufnahmen; seine Pflicht-Fixes umsetzen, bis er keine materiellen Fehler mehr meldet.
- [ ] **Schritt 4:** `npm test`, `npm run e2e`, `npm run perf` grün; Commit `Design: Impeccable animate mit Bewegungsprüfung`.

---

## Phase 9: Release

### Task 9.1: Changelog-Ansicht und Version

- [ ] **Schritt 1:** Subagent mit Skill `build-game-changelog`: Versionsnummer `1.0.0` sichtbar im Menü ☰, Ansicht „Was ist neu“ mit den Änderungen aus Phase 2–8 (kurz, deutsch, ohne Fachbegriffe), Schließen per Knopf und Escape.
- [ ] **Schritt 2:** Test in `tests/pwa.test.js`: Version in `index.html`/`js/` stimmt mit dem neuesten Changelog-Eintrag überein.
- [ ] **Schritt 3:** Commit.

### Task 9.2: Cache-Version und Abschlussprüfung

- [ ] **Schritt 1:** `CACHE` in `sw.js` auf den nächsten Wert hochzählen (einziger Task, der das darf).
- [ ] **Schritt 2:** `npm test`, `npm run e2e`, `npm run perf` grün; Skill `test-playable-web-games`: je ein komplettes Spiel Basisspiel und Neumond auf 390×844 und 1920×1080.
- [ ] **Schritt 3:** Commit und Push; Pull Request nach `main` (E7), Beschreibung mit Liste der behobenen Befund-IDs.

### Task 9.3: Live-Prüfung nach dem Merge

- [ ] **Schritt 1:** Task 3.2 ausführen (Actions-Lauf grün, Entwickler-Dateien 404, Live-Smoke-Test grün).
- [ ] **Schritt 2:** Skill `ship-web-games`: Live-URL einmal online, dann offline neu laden; Version im Menü prüfen.
- [ ] **Schritt 3:** Ergebnis dem Nutzer melden; Hörprobe (`tools/hoerprobe.html`, lokal) zur Abnahme durch das Ohr des Nutzers.

---

## Umsetzungswellen (Einsatz der Subagenten)

| Welle | Gleichzeitig laufende Subagenten | Tasks | Voraussetzung |
|---|---|---|---|
| W1 | 4 + 1 + 2 | Doku: 2.1→2.5 (nacheinander, 1 Subagent) · Logik: 4.1, 4.2, 4.3, 4.4 (je 1) · Audio-Assets: 7.14, 7.15 (je 1) | Plan freigegeben |
| W2 | 4 + 2 | Logik: 4.5 (app.js), 4.6, 4.7, 4.8 · Audio-Assets: 7.16, 7.18 | W1 gemergt |
| W3 | 2 + 3 + 1 | Logik: 4.9, 4.10 · Audio-Assets: 7.17, 7.19–7.22 aufgeteilt auf 3 · Doku: 3.1 | W2 gemergt |
| W4 | 1 + 2 | Logik: 4.11 → 4.12 → 4.13 → 4.14 (Kette, app.js) · Audio-Assets: 7.23, 7.24 | W3 gemergt |
| W5 | 1 + 1 | UI: 5.1 → … → 5.16 (Kette) · Audio-Engine: 7.1 → … → 7.13 (Kette) | Phase 4 gemergt |
| W6 | 1 + 1 | UI: 6.1 → … → 6.11 (Kette, 6.12 entfällt) · Audio-Integration: 7.25 → … → 7.29 (Kette) | Phase 5 bzw. 7.13 gemergt |
| W7 | 1 | Phase 8: 8.1 → 8.2 → 8.3 | Phase 6 und 7 gemergt |
| W8 | 1 | Phase 9: 9.1 → 9.2 → (Merge durch PR) → 9.3 | Phase 8 gemergt |

**Regeln für die Wellen:**
- Jeder Implementierer bekommt den vollständigen Task-Text aus diesem Plan und arbeitet in einem eigenen Git-Worktree; danach prüfen ein Spec-Reviewer und ein Code-Reviewer (superpowers:subagent-driven-development).
- Der Orchestrator merged die Worktrees einzeln in `claude/busy-albattani-ffvh6n` und führt nach jedem Merge `npm test` aus; vor dem Abschluss einer Welle zusätzlich `npm run e2e`.
- Überschneiden sich zwei Tasks in einer Datei (Spalte **Files**), laufen sie nacheinander, auch wenn die Tabelle sie in dieselbe Welle legt.
- Nach jeder Welle: kurzer Bericht an den Nutzer (erledigte Tasks, behobene Befund-IDs, Testergebnis).

## Entscheidungen (geklärt am 21.12.2026)

| ID | Frage | Entscheidung | Wirkt auf |
|---|---|---|---|
| E1 | Lizenz für den eigenen Code? | **Keine offene Lizenz**, alle Rechte vorbehalten. Fremdlizenzen (three.js, Impeccable) werden trotzdem beigelegt | Task 2.5 |
| E2 | Deploy auf GitHub Actions umstellen? | **Ja**. Der Nutzer stellt nach dem Merge *Settings → Pages → Source → GitHub Actions* um | Phase 3 |
| E3 | Alte Branches löschen? | Nur Branches, die in `main` enthalten und seit über 10 Stunden unverändert sind. Betroffen: `claude/sweet-hamilton-zjeh61` (42 h, gemergt). Aus dieser Session gesperrt → **löscht der Nutzer** auf GitHub (*Branches → Papierkorb*) | – |
| E4 | Größenbudget aller Sounds? | **höchstens 20 MB** (heute 8,3 MB) | Phase 7 |
| E5 | Impeccable *polish* und *animate*? | **Freigegeben**, Start nach Phase 5 und 6 | Phase 8 |
| E6 | `game-ui-design` oder eigener Skill? | **Eigener Werwolf-Skill**, nach Phase 1 | – |
| E7 | Weg nach `main`? | **Pull Request nach Phase 3** | Task 3.2 |
| E8 | Barrierefreiheit und Offline/Ladezeit? | **Weglassen.** Befunde zu Kontrast, Tippflächen, Tastatur, Screenreader, Offline-Optimierung und Ladezeit kommen nicht in den Plan (Ausnahme: echte Funktionsfehler) | Phasen 5, 6 |

## Reihenfolge auf einen Blick

```text
Phase 0 (läuft) ──► Phase 1 (Orchestrator)
                      │
      ┌───────────────┼──────────────────────┬─────────────────────┐
      ▼               ▼                      ▼                     ▼
 Spur Doku       Spur Logik             Spur Audio-Assets     Spur UI
 Phase 2 → 3     Phase 4 (parallel      Phase 7b (parallel,   wartet auf Merge von Phase 4
                 je Fehlerbereich)      nur Scratchpad)       → Phase 5 → Phase 6
      │               │                      │                     │
      └──── Merge ────┴──── Merge ───► Spur Audio: 7a → 7c ───► Merge
                                                                   │
                                              Phase 8: polish → animate (nacheinander)
                                                                   │
                                                          Phase 9: Release
```
