---
name: Werwolf-Erzähler
description: Erzähler-Hilfe für Die Werwölfe von Düsterwald – ein Märchenbuch, das man nachts aufschlägt.
colors:
  kerzengold: "#e2b45a"
  kerzengold-gedimmt: "#bf9446"
  nachtblau: "#0b1020"
  nachtblau-flaeche: "#151c33"
  nachtblau-linie: "#4e5a80"
  papierweiss: "#efe6d2"
  papierweiss-gedimmt: "#c4b9a2"
  nebel: "#b2a994"
  nebel-gedimmt: "#a0977f"
  morgenrot: "#2a1518"
  morgenrot-flaeche: "#3c2022"
  morgenrot-linie: "#976a5e"
  morgenrot-nebel: "#d9bcad"
  morgenrot-akzent: "#f0ad6e"
  morgenrot-schrift: "#f1e2d0"
  tinte: "#1d1505"
  bernstein-dunkel: "#2d2412"
  bernstein-schrift: "#e0c178"
  bernstein-rand: "#b8913f"
  scherenschnitt: "#05070f"
  glutrot: "#e58a72"
  sieg-werwoelfe: "#1b0a0e"
  sieg-dorf: "#1d1710"
  sieg-verliebte: "#1e0d1a"
  sieg-floete: "#0c1222"
  schatten: "#000000"
  sonne: "#f2a46a"
  morgenschein: "#f0965a"
typography:
  display:
    fontFamily: "Grenze Gotisch, Palatino Linotype, Palatino, Georgia, serif"
    fontSize: "clamp(2.4rem, 7.5vmin, 4.6rem)"
    fontWeight: 700
    lineHeight: 1.05
  headline:
    fontFamily: "Grenze Gotisch, Palatino Linotype, Palatino, Georgia, serif"
    fontSize: "clamp(2.4rem, 10vw, 3.4rem)"
    fontWeight: 700
    lineHeight: 1
  title:
    fontFamily: "Grenze Gotisch, Palatino Linotype, Palatino, Georgia, serif"
    fontSize: "1.75rem"
    fontWeight: 700
  lead:
    fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.3rem"
    fontWeight: 600
  book:
    fontFamily: "Iowan Old Style, Palatino Linotype, Palatino, Book Antiqua, Georgia, serif"
    fontSize: "1.12rem"
    fontStyle: italic
    lineHeight: 1.45
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.4
  small:
    fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.9rem"
    lineHeight: 1.3
  label:
    fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.78rem"
    lineHeight: 1.15
rounded:
  s: "8px"
  md: "12px"
  l: "16px"
  pill: "999px"
spacing:
  space-1: "4px"
  space-2: "8px"
  space-3: "12px"
  space-4: "16px"
  space-5: "24px"
  space-6: "48px"
  gutter: "20px"
  tap: "44px"
components:
  button-primary:
    backgroundColor: "{colors.kerzengold}"
    textColor: "{colors.tinte}"
    typography: "{typography.title}"
    rounded: "{rounded.md}"
    height: "76px"
  button-primary-night:
    backgroundColor: "{colors.bernstein-dunkel}"
    textColor: "{colors.bernstein-schrift}"
    rounded: "{rounded.md}"
    height: "76px"
  card-role:
    backgroundColor: "{colors.nachtblau-flaeche}"
    textColor: "{colors.papierweiss}"
    rounded: "{rounded.s}"
    padding: "{spacing.space-2} {spacing.space-3}"
  dialog:
    backgroundColor: "{colors.nachtblau-flaeche}"
    textColor: "{colors.papierweiss}"
    rounded: "{rounded.l}"
    padding: "{spacing.space-4}"
  switch:
    backgroundColor: "{colors.kerzengold}"
    rounded: "{rounded.pill}"
    width: "48px"
    height: "28px"
  checkbox:
    rounded: "6px"
    size: "24px"
  range-thumb:
    backgroundColor: "{colors.kerzengold}"
    rounded: "50%"
    size: "26px"
---

# Design System: Werwolf-Erzähler

## Overview
**Creative North Star: „Märchenbuch bei Nacht“**

Der Erzähler schlägt ein altes Märchenbuch auf, im Halbdunkel, bei Kerzenlicht. Jede Seite zeigt einen Schritt: eine Scherenschnitt-Figur im Lichtkreis, den Namen in Gotik, darunter ein kursiver Satz wie aus dem Buch. Nacht und Tag sind Kapitel („Die erste Nacht“). Am unteren Rand liegt Düsterwald als Scherenschnitt, nachts mit Mond und erleuchteten Fenstern, am Tag im Morgenrot.

Gemütlich, aber nie grell: Licht bleibt sparsam, nachts ist alles gedimmt, auch der Hauptknopf.

Abgelehnt: Emoji, bunte Clipart, helle Flächen in der Nacht, Glassmorphism, Bewegung um der Bewegung willen.

**Key Characteristics:**
- Ein Schritt pro Seite, auf einen Blick lesbar
- Scherenschnitt-Figuren in Kerzengold, einheitlich aus einem Sprite
- Gotik für Namen, Buch-Serif aufrecht für Erzähltexte, Systemschrift für Bedienung
- Hauptknopf unten in Daumenreichweite; jede Bildschirmgröße mit eigenem Layout

## Colors
Nachtblau und Kerzengold, am Tag Morgenrot.
- **Kerzengold** (#e2b45a), nachts gedimmt (#bf9446): Figuren, Kapitel, Fortschritt, Hauptknopf auf Start und Einrichtung, Fokusring.
- **Bernstein dunkel / Bernstein-Schrift** (#2d2412 / #e0c178): Hauptknopf in der Nacht und am Spielende.
- **Nachtblau** (#0b1020), **Fläche** (#151c33), **Linie** (#4e5a80, ≥ 3:1).
- **Papierweiß** (#efe6d2), nachts (#c4b9a2); **Nebel** (#b2a994), nachts (#a0977f) für Nebentexte: warmes Grau, kein Lila-Grau. **Bernstein-Rand** (#b8913f) umrandet nachts die Hauptknöpfe.
- **Morgenrot** (#2a1518 / #3c2022 / #976a5e / #d9bcad), Akzent #f0ad6e, Schrift #f1e2d0: die Tag-Variante.
- **Scherenschnitt** (#05070f): Silhouette des Dorfes. **Tinte** (#1d1505): Schrift auf goldenen Knöpfen.
- **Glutrot** (#e58a72): zerstörerische Aktionen, Stumm-Hinweis, Rand bei „tot“.
- **Siegfarben** nur als Hintergrund am Spielende.
- **Chronik:** Nacht-Balken #5a6cb4 (`--chron-night`), Tag-Balken im Morgenrot-Akzent #f0ad6e (`--chron-day`).
- **Hauptknopf:** folgt dem Akzent des Bildschirms (Tag Morgenrot, Start Kerzengold); nachts dunkler Bernstein mit Rand #b8913f.

**The Kerzen Rule.** Pro Seite leuchtet nur ein Element hell; nachts keins. Gewählt heißt deshalb überall: getönte Fläche (18 % Akzent; Spielart-Karte 12 %), 2 px Akzentrand, Text in `--text`, nie eine volle Goldfläche und kein Schein. Verbraucht (Hexentrank) ist gestrichelt, gedimmt und durchgestrichen; ab der nächsten Nacht dazu gesperrt mit grauer Fläche und Schloss. Tot sieht überall gleich aus: 1 px Glutrot-Rand, gedimmt, durchgestrichen, keine Fläche (mit Hausregel zeigt die Bühne keine toten Rollen). Tote Spieler-Chips nennen darunter klein ihre aufgedeckte Karte, auch „Dorfbewohner“; gestrichen ist nur der Name. **Gesperrte Tote** (früher gestorben, bei der Abstimmung und beim Opfer) sind zusätzlich abgedunkelt (60 % Deckkraft), tragen links einen schlichten Totenkopf und sind nicht antippbar; Screenreader hören „bereits tot“. Änderbar ist ein Tod auf der Bühne nur in derselben Runde und Hälfte (Nacht oder Tag), danach nur über das Menü. Der Mond ist nachts auf 78 % gedämpft.

## Typography
- **Grenze Gotisch** (lokal, OFL): Schrittname (Display), App-Titel mit goldener Initiale (Headline), Kapitel und Dialog-Titel (Title), Hauptknöpfe.
- **Buch-Serif aufrecht** (Systemschriften Iowan/Palatino/Georgia; aufrecht liest sich im Halbdunkel besser): Erzähler-Tipps, Tagline, Ablauf-Liste, kleine Etiketten. Kursiv nur für Menü-Überschriften, Zeitangaben im Verlauf und den Hinweis „Nur zum Schein aufrufen“.
- **Systemschrift**: Bedienung, Rollenkarten, Beschriftungen.

## Spielkarten (Phase 4)
- **Schrittkarte:** Jeder Schritt ist eine Spielkarte (5:7) mit Doppelrahmen, Eck-Rauten, Medaillon mit Figur und Namensband. Beim Schrittwechsel dreht sie sich von der Rückseite auf (0,6s), bei `prefers-reduced-motion` nur Einblenden.
- **Größe:** Alle stehenden Karten tragen den Faktor `--card-scale` (0,8), jede `--card-h` rechnet damit. Auf schmalen Handys und quer ist das Medaillon kleiner, es bleibt immer rund.
- **Liegende Karte:** Sonderfall-, Ereignis- und Abfrage-Schritt zeigen in einer Spalte (Handy, Tablet, Handy quer, Desktop unter 1200px) eine flache, quer liegende Karte, damit Fall-Knöpfe bzw. Formular Platz haben. Beim Wechsel stehend ↔ liegend gleitet die Karte von der alten Oberkante an ihren Platz (0,35s, nur `transform`; reduzierte Bewegung: sofort). Breit und quer ab 1200px bleibt die Karte stehen und an ihrem Platz; Tipp und Eingaben stehen rechts daneben (schmaler wäre die Spalte für die Fall-Knöpfe zu eng, dort liegt die Karte wie auf dem Tablet).
- **Mehr unter dem Rand:** Reicht die Bühne unter die Steuerleiste, blendet ihr unterer Rand über 56px aus (Maske); ganz unten angekommen steht der Text wieder voll da.
- **Rückseite:** schlicht, Doppellinie und Mond, kein Muster.
- **Läuft ein Sound:** der innere Kartenrand glimmt (kein farbiger Außenschein).
- **Kapitel-Banner** beim Wechsel Nacht/Tag (1,9s), blockiert nichts.
- **Rollenwahl:** aufgedeckte Karte = dabei, gestrichelt und gedimmt = nicht dabei.
- **Steuerung bleibt sichtbar:** Der Spiel-Bildschirm ist genau so hoch wie das Display; nur die Bühne scrollt, *Weiter* ist immer erreichbar.

## Bildsprache
- **Figuren:** Scherenschnitte von game-icons.net (CC BY 3.0, Nachweis in `icons/LICENSES.md` und in der Hilfe), gebündelt in `icons/sprite.svg` (die Oberfläche nutzt die Inline-Kopie `<svg id="sprite">` in `index.html`, die `tools/build-sprite.py` mitschreibt), eingefärbt per `currentColor`. Neue Figuren nur aus derselben Quelle oder im selben Stil.
- **Bedien-Icons:** eigene Linien-Icons (24px Raster, 1,8 Strich, runde Enden).
- **Vignette:** Figur im weichen Lichtkreis (radialer Verlauf). Läuft ein Ton, glimmt ein Ring um die Karte weich auf und ab (nur Deckkraft); Antippen der Figur beendet den Ton.
- **Zierlinie** unter Titel und Kapitel, **Doppelrahmen** auf dem Start (Buchdeckel).
- **Papierkorn:** feines Rauschen, Deckkraft ~0,07, nie über Inhalten; über der WebGL-Szene (Titel, Spiel mit Effekten) zeichnet der Shader das Korn selbst, die CSS-Ebene ist dann aus. Auf dem Titel liegt über der Szene ein weicher dunkler Verlauf (Lese-Vignette) unter Titel und Knöpfen: eine Ellipse von höchstens 70vw × 40vh um Titel und Knöpfe, die Kirche und Dorf frei lässt; im Querformat bis 650 px Höhe schmaler (42vw × 46vh), damit der Mond ohne Schleier bleibt.
- **Dorf-Horizont:** Höhe 18,33vw (max. 22vh); im Querformat-Spiel ausgeblendet. Mit WebGL ersetzt ihn im Spiel die Düsterwald-Szene (siehe Lebendiger Hintergrund); das SVG bleibt der Rückfall für „Aus“ und Geräte ohne WebGL.

## Tokens
Alle Werte stehen als CSS-Variablen in `:root` (styles.css). Neue Regeln verwenden nur diese Stufen.
- **Abstände** (8er-Raster mit Halbschritt): `--space-1` 4px · `--space-2` 8px · `--space-3` 12px · `--space-4` 16px · `--space-5` 24px · `--space-6` 48px. Seitenrand `--gutter` 20px. 12px nur für dichte Bedienzeilen und Lücken zwischen Knöpfen.
- **Schriftstufen:** `--text-xs` 0,78rem (Etiketten) · `--text-s` 0,9rem (Hinweise, Zähler) · `--text-m` 1rem (Grundschrift) · `--text-l` 1,12rem (Erzähltext, Menü-Überschriften) · `--text-xl` 1,3rem (große Knöpfe, Bestätigung) · `--text-2xl` 1,75rem (Kapitel, Dialog-Titel, Weiter). Fließend: `--text-headline` (App-Titel) und `--text-display` (Kapitel-Banner).
- **Ecken:** `--radius-s` 8px (Rollenkarten, Listen) · `--radius` 12px (Knöpfe) · `--radius-l` 16px (Dialoge, Spielkarte, Seitenleiste) · `--pill` (Schalter, Fortschritt).
- **Rahmen:** `--border-w` (1px) mit `var(--line)` für Flächen, `--border-w-strong` (2px) für betonte Knöpfe und Auswahl (Rahmen immer ausgeschrieben, keine Sammel-Variable: sonst greift die Tag-/Siegerfarbe von `--line` nicht); Fokusring `--focus-w` 3px in Kerzengold (TV 5px).
- **Ziele:** `--tap` 44px Mindestgröße für alles Antippbare (geprüft von `tests/e2e/controls.cjs`).
- **Bewegung:** `--press` 0,97 (Knopf gibt nach), `--dur-fast` 0,12s, `--dur` 0,2s.

## Bedienelemente
- **Schalter** (`label.switch`): Text links, eigene Wippe rechts (48 × 28px, an = getönte Fläche mit Akzentrand, Griff in Kerzengold). Die ganze Zeile ist antippbar und mindestens 44px hoch; das `<input type="checkbox">` bleibt darunter, Tastatur und Vorlesen funktionieren wie gewohnt.
- **Kästchen** (Tote Rollen, Dashboard „tot“): eigener Rahmen (24px, 2px Linie), abgehakt mit goldenem Haken.
- **Regler:** goldene Spur bis zum Griff, Rest in gedämpfter Linie; runder Griff 26px in Kerzengold. Die Spur liest `--fill`, das `js/controls.js` aus dem Wert setzt (Firefox: `::-moz-range-progress`).
- **Menü in Gruppen:** Schnellaktionen (nur *Ohne Ton weiter* und *Ton aus/an*; *Nochmal* steht unten) · Spieler (nur mit Dashboard) · Tote Rollen · Sonder-Klänge · Ereignisse (Neumond) · Einstellungen (zwei eingeklappte Abschnitte: *Klang-Mischung* mit der Lautstärke als erster Zeile, die Zusammenfassung nennt sie auch zugeklappt; *Darstellung* mit Spieler-Dashboard, Erzähler-Tipps und Effekten) · Spiel. Für den stillen Modus gibt es nur einen Begriff: „Ton aus“. Jede Gruppe hat dieselbe Überschrift: kursive Buch-Serif, kleines Symbol in Kerzengold aus dem Sprite, feine Linie bis zum Rand. Gruppen ohne Inhalt verschwinden ganz. Unter der letzten Gruppe steht dezent die Version (ruhiger Textknopf in Buch-Serif); sie öffnet „Was ist neu“, einen Dialog wie die Hilfe mit den Versionen aus `js/version.js` (einzige Quelle der Version).
- **Spiel beenden** ist ein ruhiger Textknopf; der Sieger wird im eigenen Dialog gewählt. Rot (Glutrot) bleibt nur für das endgültige „Ohne Sieger abbrechen“.

## Layout
Eine Spalte (max. 640px, ab 700px 760px), Abstände aus dem 8er-Raster (siehe Tokens).
- **Handy hochkant:** Kopf · Bühne · unten Zurück, Weiter und Nochmal.
- **Handy quer** (Höhe ≤ 540px): Bühne links, Steuerung rechts.
- **Tablet** (ab 700px): Rollen und Menü in 3 Spalten.
- **Breit** (ab 900px, quer): Start zweispaltig; Spiel mit Kopf oben, links dem Glühwürmchen-Pfad, Karte und Hinweisen daneben, Knöpfen über die ganze Breite.
- **TV** (ab 1600px): Grundschrift 125 %, ab 2400px 160 %, Fokusring 5px.

## Glühwürmchen-Pfad (Schrittleiste, breite Bildschirme)
Von Lukas freigegebener Entwurf. Kein Kasten, kein „Erste Nacht/Erster Tag“ in der Leiste.
- **Sichtbar:** vergangene Schritte blass, der aktuelle groß mit Namen in Gotik, der nächste mit Namen in Buch-Serif. Alles danach ist ausgeblendet. Vergangene Namen erscheinen beim Überfahren.
- **Linie:** durchgehend und weich, zwei zufällige Wellen (höchstens 8px), beim Glühwürmchen hell, nach oben blasser. Sie entsteht erst beim Vorbeifliegen; in einer neuen Nacht beginnt sie leer. Eine kleine Sonne trennt Nacht und Tag.
- **Flug:** folgt dem Pfad mit höchstens 3px Abweichung, keine Schleifen, 1,5s je Schritt, bis 2,8s bei neuer Nacht; dahinter ein Lichtschweif, der in 1,15s ausläuft. In Ruhe schwebt es rein per CSS. Nur bei Effekten „Voll“ (auch wenn das Gerät „Bewegung reduzieren“ meldet); „Sparsam“ blendet am neuen Schritt ein, „Aus“ steht sofort.
- Der Pfad ersetzt auf breiten Bildschirmen die Fortschrittsstriche.

## Motion
- **Umblättern** beim Schrittwechsel: 0,6s, die Karte dreht sich von der Rückseite auf; beim Zurückblättern andersherum, wie eine Seite, die man zurückschlägt. Auf Eingabe-Schritten mit liegender Karte (Handy, Tablet, schmaler Desktop) hebt sie sich stattdessen nur ein (`rise`), auch rückwärts. Bei `prefers-reduced-motion` nur Einblenden.
- **Tag/Nacht:** 2–2,5s (Hintergrund, Sonnenaufgangs-Schein, Mond/Sonne im Horizont).
- **Sieger:** Siegerkarte größer, Hintergrund in der Siegerfarbe. Als letzte Seite hebt sie sich langsamer aus der Tiefe und dreht sich auf (0,8s, schwer wie eine Buchseite: sanft anlaufen, lang ausrollen, ohne Nachfedern), Bilanz und Chronik folgen nach 0,55s; gleich für jede Partei. Bei `prefers-reduced-motion` nur Einblenden.
- **Tod:** Ein eben tot markierter Chip auf der Bühne (Opfer, Abstimmung) glüht einmal aus: Glutrot füllt ihn und verlischt (0,55s, nur `opacity`, innerhalb des Chips). Gleich für jede Rolle und jeden Spieler, nur auf Antippen (nicht beim Blättern, nicht beim Zurücknehmen); bei `prefers-reduced-motion` keine Glut, der Tot-Stil steht sofort.
- **Kartenfrage beantwortet:** Sie blendet aus (0,2s), dann rückt der Rest per FLIP nach (0,16s, nur `transform`); bei `prefers-reduced-motion` sofort weg.
- **Mikro-Bewegungen:** Knöpfe und Karten geben beim Drücken auf 0,97 nach, aufgedeckte Rollenkarten heben sich 2px mit weichem Schatten, Schalter-Griff gleitet 0,2s, Haken wächst ein. Nur `transform`/`opacity`; bei `prefers-reduced-motion` alles sofort und ohne Nachgeben.
- **Effekt-Ebene (Three.js, Phase 5):** Nacht 2,6s (abdunkeln, Mond geht an freier Stelle auf, Nebel), Tag 4,4s (Mond verblasst, Morgenrot mit Strahlen, Nebel löst sich), Funken beim Aufdecken nach 0,25s, Ring um die Ereigniskarte, Sieg je Partei (Dorf: Morgenrot in Gold, Werwölfe: Blutmond, Verliebte: Rosa, Flötenspieler: Blau). Liegt hinter allen Inhalten, blockiert nie.
- **Mond-Platzierung:** Die Mondscheibe sitzt nur dort, wo kein Text, Knopf oder Bedienelement liegt (Kandidaten im oberen Teil gegen die Rechtecke der sichtbaren Inhalte, mit Abstand). Ab 1200px bleibt rechts neben der Textspalte ein Streifen Himmel frei: Dort steht er die ganze Nacht an derselben Stelle. Sonst gilt: Bleibt die Stelle frei, bleibt der Mond; muss er umziehen, blendet er kurz aus und an der neuen Stelle ein. Ist ein Dialog offen, ist er ausgeblendet. Ohne freien Platz bleibt nur sein Schein am oberen Rand. Geprüft wird nur bei Größenänderung, Schrittwechsel, Bildschirm- oder Inhaltsänderung, nach dem Ende der Auftritts-Animation (sie verschiebt Inhalte, ohne ihre Größe zu ändern) und Dialog auf/zu, nie pro Bild. Stufen *Aus / Sparsam / Voll*; bei reduzierter Bewegung Standbild ohne Drift (außer bei ausdrücklich gewähltem „Voll“) und halb so großer Partikelvorrat (große Effekte fallen kleiner aus).

## Lebendiger Hintergrund (Paket D)
Im Spiel liegt hinter allem **dieselbe Szene wie auf dem Titelbild** („Düsterwald bei Nacht“: Kirche, Dorf, Wald, Hügel, Nebelbänder, Glühwürmchen, Mond mit Wolken), damit man das Dorf wiedererkennt. Ein Shader für beide (`js/title-scene.js`, Spielmodus `GAME`), gezeichnet von der Effekt-Ebene (`js/fx.js`); während des Spiels gibt es nur diesen einen WebGL-Kontext.
- **Ruhiger als das Titelbild:** Landschaft klein am unteren Rand (so hoch wie der SVG-Horizont: 18,33vw, max. 22vh), keine Parallaxe, keine Kamerafahrt, Fenster gedämpft, leichtere Vignette. Hinter Text, Karte und Knöpfen liegt nur dunkler Himmel.
- **Tag und Nacht:** Nachts Nachtblau mit Sternen; beim Morgen sinkt der Mond schräg ab, die Sonne geht an einer freien Stelle auf (möglichst knapp über den Hügeln, auf schmalen Geräten kleiner; ohne Platz nur gedämpftes Morgenrot mit Strahlen; am Desktop beginnt die Eingabe-Spalte oben, ab 1600px auf Höhe der Kartenoberkante, darunter bis 10 % der Bühnenhöhe höher, damit der Horizont rechts frei bleibt; kleine Umzüge unter einem halben Radius gleiten statt zu blinken), Morgenrot, die Scherenschnitte werden rötlich (#140809-Familie). Siegesfarben färben Mond und Dorfschein (Werwölfe: Blutmond).
- **Mondlauf:** Runde 1 Vollmond tief rechts, jede Nacht ein Stück höher und weiter nach links, die Phase nimmt ab (Vollmond → Halbmond → Sichel, beleuchtet links wie ein abnehmender Mond). Neumond-Modus ab Runde 3: nur eine schmale Sichel, Himmel dunkler. Die Mond-Platzierung (nie unter Inhalten) gilt weiter; die Bahn ist nur die bevorzugte Stelle.
- **Himmel und Dorf leben:** Alle 9s zieht eine Sternschnuppe schräg abwärts (nur in klaren Nächten, nicht bei „Sparsam“ im Spiel). Jedes Fenster glimmt ruhig für sich (höchstens ein Fünftel dunkler, kein Zucken), Bewohner machen in eigenem Takt weich Licht an und aus (45 bis 120s).
- **Morgen:** Nebelbänder, Nebelwetter und der Dunst vieler Toter gehen am Tag auf etwa ein Drittel zurück.
- **Einrichtung:** dieselbe Szene wie der Titel unter einem gleichmäßigen Schleier, ohne Mond (dort liegen Reiter und Schalter). Titel und Einrichtung tragen das gedämpfte Gold der Nacht.
- **Wetter:** höchstens eine Lage je Runde, etwa jede dritte Runde, nie in Runde 1, fest aus Runde, Modus und Rollen (Neuladen zeigt dasselbe): dichter Nebel über dem Dorf oder leichter Regen in feinen schrägen Fäden (Deckkraft ≤ 0,17; bei „Sparsam“ und reduzierter Bewegung ohne Fäden, nur abgedunkelt, weil das Bild dort still steht), Wolken dichter, Sterne verschwinden. Ein- und Ausblenden über 6s.
- **Dorf wird düsterer:** Mit jeder toten Rolle bzw. jedem toten Spieler erlöschen Fenster nacheinander (Kirche zuletzt), Nebel wird dichter, Farben eine Spur kälter und blasser.
- **Himmel je Schritt:** Am Anfang der Nacht ein Hauch Abendrot am Horizont, in der Mitte am dunkelsten, vor dem Morgen erste fahle Dämmerung; am Tag gegen Ende leicht abendlich. Nur am unteren Rand, nie hinter Text aufhellend.
- **Bewegung und Akku:** Titel 30 Bilder/s. Im Spiel „Voll“ 30 Bilder/s, nach 15 s Ruhe 12; „Sparsam“ zeichnet nur bei Übergängen (20 Bilder/s); Funken flüssig. Offene Dialoge halten die Szene an, im Hintergrund pausiert sie, bei langsamen Geräten sinkt die Auflösung und erholt sich wieder. „Bewegung reduzieren“: Standbild ohne Drift, außer der Nutzer wählt in der App „Voll“ (dort nie die Vorgabe); Übergänge (Nacht, Tag, Wetter) laufen zu Ende und bleiben dann stehen. Nach dem Spiel wird die Effekt-Ebene freigegeben: Titel und Einrichtung zeigen gemeinsam die Titelszene.
- **Ohne WebGL / Aus:** SVG-Dorf mit denselben Signalen in CSS: Fenster erlöschen (3s Überblendung), Mondsichel und Bahn, Nebelband vor dem Dorf, Abendrot/Dämmerung als Verlauf, Hügel kälter.
- **Nur Darstellung:** `js/living.js` liest den Spielstand, schreibt nie. Zustand ist rein (kein Zufall); Übergänge 3–6s.

## Do's and Don'ts
- **Do** nachts alles dimmen, auch Hauptknopf und Spielende.
- **Do** Ziele ≥ 44px, Hauptknopf ≥ 76px unten.
- **Do** Figuren mit `aria-hidden` einbinden und den Text vorlesen lassen.
- **Don't** Emoji oder Figuren aus anderen Stilen mischen.
- **Don't** Gotik für Fließtext oder Bedienung.
- **Don't** Sprachausgabe, Konten oder Tracking (siehe PRODUCT.md).
- **Don't** Material aus anderen Werwolf-Apps übernehmen.
