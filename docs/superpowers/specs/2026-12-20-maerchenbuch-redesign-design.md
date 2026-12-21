# Märchenbuch bei Nacht: Redesign

**Ziel:** Die App wirkt gemütlich wie ein Märchenbuch, das man nachts aufschlägt. Alle Emoji werden durch einheitliche Scherenschnitt-Figuren ersetzt.

## Entscheidungen (mit dem Nutzer abgestimmt)

| Thema | Entscheidung |
|---|---|
| Stimmung | Märchenbuch |
| Bildstil | Scherenschnitt-Silhouetten, einfarbig |
| Grundton | „Nachtbuch“: tiefes Nachtblau, Figuren in Kerzengold, Tag in Morgenrot |
| Elemente | Dorf-Horizont, Blättern, Buch-Typografie (Kapitel, Initiale, Buchdeckel), Papier-Struktur |
| Bildquelle | Figuren von game-icons.net (CC BY 3.0, Namensnennung). Horizont, Ornamente und Bedien-Icons selbst gezeichnet |

## Figuren (Symbol-ID → game-icons, Künstler)

| ID | Für | game-icons | Künstler |
|---|---|---|---|
| nacht | Nacht beginnt | night-sky | Lorc |
| dieb | Dieb | hooded-figure | DarkZaitzev |
| amor | Amor | cupidon-arrow | Lorc |
| liebende | Liebende, Sieg Verliebte | lovers | Delapouite |
| heiler | Heiler | angel-outfit | Lorc |
| seherin | Seherin | crystal-ball | Lorc |
| werwolf | Werwölfe (Schritt, Rolle) | wolf-howl | Lorc |
| hexe | Hexe | witch-flight | Lorc |
| floete | Flötenspieler, Sieg Flöte | pan-flute | Delapouite |
| verzauberte | Verzauberte | fairy-wand | Lorc |
| morgen | Morgen | rooster | Delapouite |
| opfer | Opfer verkünden | grave-flowers | Delapouite |
| ereignis | Ereignis ziehen | evil-moon | Lorc |
| buergermeister | Bürgermeister (früher Hauptmann) | top-hat | Lorc |
| abstimmung | Diskussion & Abstimmung | discussion | Delapouite |
| glocke | Was ist heute passiert? | ringing-bell | Lorc |
| jaeger | Jäger | bow-arrow | Delapouite |
| suendenbock | Sündenbock | goat | Skoll |
| dorfdepp | Dorfdepp | jester-hat | Delapouite |
| alter | Der Alte | beard | Lorc |
| maedchen | Mädchen | semi-closed-eye | Lorc |
| dorf | Sieg Dorf | village | Delapouite |
| werwolf-sieg | Sieg Werwölfe | werewolf | Lorc |

Selbst gezeichnet (24×24, Linie): i-menu, i-back, i-repeat, i-skip, i-next, i-close, i-volume, i-atmo, i-muted, i-edit.

## Umsetzung

- **Sprite** `icons/sprite.svg`: alle Symbole, `fill/stroke: currentColor`. Einbindung per `<svg><use href="icons/sprite.svg#id"></svg>`. Erzeugt von `tools/build-sprite.py` aus `@iconify-json/game-icons`.
- **Daten:** `icon:` (Emoji) wird in `roles.js` und `flow.js` zu `art:` (Symbol-ID). `app.js` bekommt `art(id)` statt Emoji-Spans. Kein Emoji mehr in HTML, CSS oder JS-Oberflächentexten.
- **Horizont:** Inline-SVG `#horizon` unten (Fachwerkhäuser, Kirchturm, Tannen), Mond nachts, Sonne am Tag. Im Querformat flacher, nie über Bedienelementen.
- **Typografie:** Phase als Kapitel („Die erste Nacht“, „Der zweite Tag“; ab 13 „Nacht 13“). Zierlinie unter dem Kapitel. Start-Titel mit Initiale, Startseite als Buchdeckel mit Doppelrahmen und Eckornamenten.
- **Papier:** feine Körnung als SVG-Data-URI (feTurbulence), sehr geringe Deckkraft.
- **Blättern:** Schrittwechsel als Seitenumschlag (~0,4 s, vom linken Rand). Bei `prefers-reduced-motion` nur Einblenden.
- **Farben:** Nachtblau-Basis, Kerzengold-Akzent; Tag: Morgenrot-Töne; Nacht bleibt gedimmt; Sieger-Farben bleiben.
- **Lizenz:** `icons/LICENSES.md` mit Figur, Künstler, CC BY 3.0. Hinweis in Hilfe-Dialog und README.
- **Doku:** DESIGN.md → „Märchenbuch bei Nacht“, Regel gegen Pergament-Texturen entfällt.
- **Service Worker:** Sprite in SHELL, Cache-Version erhöhen.

## Tests

- Unit: jede Rolle, jeder Schritt, jeder Fall und jeder Sieger hat ein `art`, das als Symbol im Sprite existiert; kein Emoji in `index.html`, `js/*.js`-Labels.
- Smoke: bestehende Abläufe, „Als Nächstes: Nacht 2“ ohne Emoji, Sprite-Symbole werden gerendert, alle 4 Größen ohne Überlauf.
- Impeccable detect: 0 Funde.

## Nicht Teil davon

Abläufe, Knopf-Positionen, Sounds, Offline-Verhalten bleiben unverändert.
