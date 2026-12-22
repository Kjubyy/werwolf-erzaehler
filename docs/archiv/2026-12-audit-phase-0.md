# Phase 0: Repository-Audit

**Stand:** `main` @ `3c732fe` (2026-12-20). Nicht committet im Arbeitsordner: begonnenes Spielkarten-Design (`index.html`, `js/app.js`, `styles.css`).

## 1. Aufbau

| Schicht | Datei | Größe | Aufgabe |
|---|---|---|---|
| Regeln (rein) | `js/roles.js` | 13 Rollen | Rollen je Modus, `fixed`, `canDie`, `note`, Figur |
| Regeln (rein) | `js/flow.js` | – | `NIGHT`, `DAY`, `CASES`, `WINNERS`, Sound-Varianten, Spannungs-Betten, Atmo-Ereignisse, `buildRound()` |
| Zustand (rein) | `js/game.js` | – | Unveränderlicher Spielzustand `{mode, roles, dead, round, index, ended}`; `next/prev/setDead/endGame/resumeGame/progress` |
| Audio | `js/audio.js` | – | Web Audio `SoundBoard`: Effekte, 2 Loop-Slots (Atmo, Bett) mit 2 s Überblendung, Ducking (0,35), Zufalls-Ereignisse alle 9–26 s, Varianten, Entsperren |
| UI + Persistenz + Eingabe | `js/app.js` | 25 KB | Rendering, Dialoge, `localStorage`, Wake Lock, Tastatur/Fernbedienung, Kapitel-Banner |
| Oberfläche | `index.html`, `styles.css` (31 KB) | – | 2 Bildschirme (Start, Spiel), 4 Dialoge, Dorf-Horizont, Layouts für 5 Größen |
| Bilder | `icons/sprite.svg` | 34 Symbole | game-icons.net (CC BY 3.0) + eigene Bedien-Icons; Generator `tools/build-sprite.py` |
| Sounds | `sounds/` | 37 MP3, 4,2 MB | CC0 bzw. eigene Synthese, Nachweis lückenlos in `sounds/LICENSES.md`; Mix-Werkzeug `tools/mix-sounds.py` |
| PWA | `sw.js`, `manifest.webmanifest` | Cache `werwolf-v8` | Shell stale-while-revalidate, Sounds/Schrift cache-first, offline nach erstem Laden |
| Tests | `tests/*.test.js`, `tests/e2e/smoke.cjs` | 72 grün | Regeln, Zustand, PWA-Liste, Figuren/kein Emoji; Browser-Smoke-Test inkl. 4 Bildschirmgrößen |
| Doku | `README.md`, `DESIGN.md`, `PRODUCT.md`, `docs/` | – | `docs/design.md` und `docs/plan.md` sind **veraltet** (Ordner `/werwolf`, Emoji, „Hauptmann“) |

**Bewertung:** Die Trennung Regeln/Zustand/Präsentation ist bereits sauber und entspricht Abschnitt 9 des Briefs. Einziger Mischblock ist `app.js` (UI, Persistenz, Eingabe in einer Datei).

## 2. Funktionsinventar (alles bleibt erhalten)

**Start:** Spielart Basisspiel/Neumond · Rollenwahl (gemerkt) · Lautstärke + Atmosphäre · Spiel fortsetzen mit Info · „Letztes Spiel ansehen“ · Hilfe · Erst-Hinweis.

**Spiel:** Kapitel-Überschrift + Kapitel-Banner · Fortschritt je Phase (Punkte + „3/7“) · Rollenleiste (tote Rollen gestrichen) · Figur + Schrittname + Erzähler-Tipp · „Als Nächstes“ · Weiter / Zurück / Nochmal / Ohne Ton · Sound-läuft-Anzeige · Stumm-Hinweis mit Ursache · Sonderfall-Schritt mit Fall-Knöpfen · Ablauf-Seitenleiste (breit) · Sonnenaufgangs-Schein, Mond/Sonne im Horizont.

**Menü:** Tote Rollen · Sonder-Sounds (Jäger, Alter) · Lautstärken · Tipps an/aus · Hilfe · Spiel beenden (Sieger, Rückfrage) · Abbrechen + neu (Rückfrage).

**Sicherheit:** Spielende umkehrbar, auch nach Neuladen · Spielstand übersteht Neuladen · beschädigter Spielstand wird verworfen · fehlende Sounds blockieren nie.

**Bedienung:** Touch · Tastatur/Klicker (Leertaste, Pfeile, Bild↑↓, R, M) · TV-Fernbedienung (Fokus-Wechsel) · Screenreader-Ansagen · reduzierte Bewegung.

**Audio:** Rollen-Sound je Schritt · Jäger mit 2 Varianten · Atmo Nacht/Tag als Schleife · Spannungs-Betten (Werwölfe, Abstimmung) · Zufalls-Ereignisse je Phase · Ducking · Sieger-Fanfaren.

## 3. Abgleich mit dem Master-Brief

| Anforderung | Stand | Lücke |
|---|---|---|
| Datengetriebener Ablauf, eine Quelle | ✅ `buildRound()` | Kein Ereignis-Log; Aktionen (tot markieren, Ereignis gelesen) sind nicht Teil der Historie |
| Ereignis-Phase Neumond ab Tag 2 | 🟡 ein normaler Schritt | Keine eigene Kartenansicht, keine Bestätigung „gelesen & erledigt“, mit *Weiter* oder *Ohne Ton* versehentlich überspringbar |
| Undo | 🟡 Zurück + Spielende umkehrbar | *Zurück* stellt tote Rollen nicht wieder her (Zustand ≠ Verlauf) |
| 4 getrennte Audio-Regler | 🟡 2 Regler | Rollen, Spannung, Umgebung teilen sich Busse; keine Vorhör-Funktion |
| Spielerverwaltung, Sonderaktionen, Historie | ❌ | bewusst ausgeschlossen (PRODUCT.md erlaubt sie inzwischen optional) |
| VFX (Three.js) | ❌ | nur CSS-Übergänge |
| Regeln gegen Regelheft geprüft | 🟡 Nachtreihenfolge laut Neumond-Anleitung S. 30 | Detailregeln nicht belegt (siehe 4) |

## 4. Regel-Befunde (vorläufig, Quelle fehlt noch)

Ohne Regelheft sind das **Verdachtsfälle**, keine Änderungen. Erst nach Prüfung umsetzen.

| # | Befund | Warum verdächtig |
|---|---|---|
| R1 | **Jäger stirbt nachts**: Sein Schuss wird nur am Tagesende angeboten | Im Basisspiel schießt der Jäger sofort bei seinem Tod, also auch morgens nach „Opfer verkünden“ |
| R2 | **Der Alte** „falls angegriffen“ steht am Tagesende | Der Werwolf-Angriff wird morgens bekannt; passender Zeitpunkt wäre nach „Opfer verkünden“ |
| R3 | **Bürgermeister stirbt**: Nachfolger wird nicht abgefragt | Basisregel: Er bestimmt einen Nachfolger |
| R4 | **Liebende**: Tod des Partners nicht erinnert | Basisregel: Der Partner stirbt sofort aus Kummer |
| R5 | **Hexe**: Tränke werden nicht mitgezählt | Je ein Heil- und Gifttrank pro Spiel; Hinweis wäre hilfreich (Dashboard) |
| R6 | **Heiler**: „nicht zweimal hintereinander dieselbe Person“ nicht erwähnt | Zu prüfen in der Neumond-Anleitung |
| R7 | **Dieb**: Pflicht, einen Werwolf zu nehmen, wenn beide Restkarten Werwölfe sind | Hinweis im Tipp fehlt |
| R8 | **Ereignis ab Tag 2** und genaue Position im Tag | Bisher nach „Opfer verkünden“; Wortlaut prüfen |
| R9 | **Siegbedingungen** werden manuell gewählt | Brief: UI darf Ausgang nicht bestimmen → manuelle Wahl ist korrekt, nur Hilfetexte prüfen |
| R10 | Weitere Neumond-Inhalte (Varianten, Zusatzregeln) | Unbekannt ohne Anleitung |

## 5. Technische Befunde

| # | Befund | Schwere |
|---|---|---|
| T1 | `app.js` mischt UI, Persistenz und Eingabe | mittel – vor VFX in Module trennen (`store.js`, `input.js`) |
| T2 | Kein zentrales Ereignis-System; UI ruft Audio direkt | mittel – für VFX-Synchronisation nötig (`events.js`, kleiner Event-Bus) |
| T3 | `docs/design.md`, `docs/plan.md` veraltet | gering |
| T4 | Begonnenes Kartendesign nicht committet | gering – in Phase 4 fertigstellen oder verwerfen |
| T5 | Three.js würde ~600 KB in den Offline-Cache bringen | Entscheidung Phase 5 (Qualitätsstufen, Lazy-Load) |
| T6 | Sounds 4,2 MB; Atmo-Schleifen groß | gering |
| T7 | Kein Test für Neuladen in *jeder* Phase, kein kompletter Spieldurchlauf | mittel – Phase 7 |

## 6. Offene Voraussetzungen

1. **Regelheft Basisspiel** und **Neumond-Anleitung** (PDF oder Fotos). Der Download von connexxion24.com scheitert an einer Cloudflare-Prüfung.
2. **Texte der 36 Ereigniskarten**, zumindest der Karten, die Ablauf oder Abstimmung verändern.
3. Entscheidung Three.js (Größe, Akku) und Muse Video 2 (hier nicht verfügbar).
