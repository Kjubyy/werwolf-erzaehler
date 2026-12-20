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
  xs: "8px"
  sm: "14px"
  md: "20px"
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
  button-tool:
    backgroundColor: "{colors.nachtblau-flaeche}"
    textColor: "{colors.papierweiss}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: "62px"
  card-role:
    backgroundColor: "{colors.nachtblau-flaeche}"
    textColor: "{colors.papierweiss}"
    rounded: "{rounded.s}"
    padding: "10px"
  dialog:
    backgroundColor: "{colors.nachtblau-flaeche}"
    textColor: "{colors.papierweiss}"
    rounded: "{rounded.l}"
    padding: "18px"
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
- Gotik für Namen, Buch-Serif kursiv für Erzähltexte, Systemschrift für Bedienung
- Hauptknopf unten in Daumenreichweite; jede Bildschirmgröße mit eigenem Layout

## Colors
Nachtblau und Kerzengold, am Tag Morgenrot.
- **Kerzengold** (#e2b45a), nachts gedimmt (#bf9446): Figuren, Kapitel, Fortschritt, Hauptknopf am Tag, Fokusring.
- **Bernstein dunkel / Bernstein-Schrift** (#2d2412 / #e0c178): Hauptknopf in der Nacht und am Spielende.
- **Nachtblau** (#0b1020), **Fläche** (#151c33), **Linie** (#4e5a80, ≥ 3:1).
- **Papierweiß** (#efe6d2), nachts (#c4b9a2); **Nebel** (#b2a994), nachts (#a0977f) für Nebentexte: warmes Grau, kein Lila-Grau. **Bernstein-Rand** (#b8913f) umrandet nachts den Weiter-Knopf.
- **Morgenrot** (#2a1518 / #3c2022 / #976a5e / #d9bcad), Akzent #f0ad6e, Schrift #f1e2d0: die Tag-Variante.
- **Scherenschnitt** (#05070f): Silhouette des Dorfes. **Tinte** (#1d1505): Schrift auf goldenen Knöpfen.
- **Glutrot** (#e58a72): zerstörerische Aktionen, Stumm-Hinweis.
- **Siegfarben** nur als Hintergrund am Spielende.

**The Kerzen Rule.** Pro Seite leuchtet nur ein Element hell; nachts keins.

## Typography
- **Grenze Gotisch** (lokal, OFL): Schrittname (Display), App-Titel mit goldener Initiale (Headline), Kapitel und Dialog-Titel (Title), Hauptknöpfe.
- **Buch-Serif kursiv** (Systemschriften Iowan/Palatino/Georgia): Erzähler-Tipps, Tagline, „Als Nächstes“, Ablauf-Liste, kleine Etiketten.
- **Systemschrift**: Bedienung, Rollenkarten, Beschriftungen.

## Spielkarten (Phase 4)
- **Schrittkarte:** Jeder Schritt ist eine Spielkarte (5:7) mit Doppelrahmen, Eck-Rauten, Medaillon mit Figur und Namensband. Beim Schrittwechsel dreht sie sich von der Rückseite auf (0,6s), bei `prefers-reduced-motion` nur Einblenden.
- **Liegende Karte:** Sonderfall- und Ereignis-Schritt zeigen eine flache, quer liegende Karte, damit Fall-Knöpfe bzw. Formular Platz haben.
- **Rückseite:** schlicht, Doppellinie und Mond, kein Muster.
- **Läuft ein Sound:** der innere Kartenrand glimmt (kein farbiger Außenschein).
- **Kapitel-Banner** beim Wechsel Nacht/Tag (1,9s), blockiert nichts.
- **Rollenwahl:** aufgedeckte Karte = dabei, gestrichelt und gedimmt = nicht dabei.
- **Steuerung bleibt sichtbar:** Der Spiel-Bildschirm ist genau so hoch wie das Display; nur die Bühne scrollt, *Weiter* ist immer erreichbar.

## Bildsprache
- **Figuren:** Scherenschnitte von game-icons.net (CC BY 3.0, Nachweis in `icons/LICENSES.md` und in der Hilfe), gebündelt in `icons/sprite.svg`, eingefärbt per `currentColor`. Neue Figuren nur aus derselben Quelle oder im selben Stil.
- **Bedien-Icons:** eigene Linien-Icons (24px Raster, 1,8 Strich, runde Enden).
- **Vignette:** Figur im weichen Lichtkreis (radialer Verlauf), Ring pulsiert, solange ein Sound läuft.
- **Zierlinie** unter Titel und Kapitel, **Doppelrahmen** auf dem Start (Buchdeckel).
- **Papierkorn:** feines Rauschen, Deckkraft ~0,07, nie über Inhalten.
- **Dorf-Horizont:** Höhe 18,33vw (max. 22vh); im Querformat-Spiel ausgeblendet.

## Layout
Eine Spalte (max. 640px, ab 700px 760px), Abstände 8/14/20px.
- **Handy hochkant:** Kopf · Bühne · Werkzeuge (4 Spalten) · Weiter.
- **Handy quer** (Höhe ≤ 540px): Bühne links, Steuerung rechts.
- **Tablet** (ab 700px): Rollen und Menü in 3 Spalten.
- **Breit** (ab 900px, quer): Start zweispaltig; Spiel mit Ablauf-Seitenleiste wie ein Inhaltsverzeichnis.
- **TV** (ab 1600px): Grundschrift 125 %, ab 2400px 160 %, Fokusring 5px.

## Motion
- **Umblättern** beim Schrittwechsel: 0,45s, leichte Drehung vom linken Rand. Bei `prefers-reduced-motion` nur Einblenden.
- **Tag/Nacht:** 2–2,5s (Hintergrund, Sonnenaufgangs-Schein, Mond/Sonne im Horizont).
- **Sieger:** Figur wächst 0,7s auf.
- **Effekt-Ebene (Three.js, Phase 5):** Nacht 2,6s (abdunkeln, Mond geht an freier Stelle auf, Nebel), Tag 3,2s (Mond verblasst, Morgenrot mit Strahlen, Nebel löst sich), Funken beim Aufdecken nach 0,25s, Ring um die Ereigniskarte, Sieg je Partei (Dorf: Morgenrot in Gold, Werwölfe: Blutmond, Verliebte: Rosa, Flötenspieler: Blau). Liegt hinter allen Inhalten, blockiert nie. Stufen *Aus / Sparsam / Voll*; bei reduzierter Bewegung 0,6s Überblendung ohne Funken und ohne Drift.

## Do's and Don'ts
- **Do** nachts alles dimmen, auch Hauptknopf und Spielende.
- **Do** Ziele ≥ 44px, Hauptknopf ≥ 76px unten.
- **Do** Figuren mit `aria-hidden` einbinden und den Text vorlesen lassen.
- **Don't** Emoji oder Figuren aus anderen Stilen mischen.
- **Don't** Gotik für Fließtext oder Bedienung.
- **Don't** Sprachausgabe, Konten oder Tracking (siehe PRODUCT.md).
- **Don't** Material aus anderen Werwolf-Apps übernehmen.
