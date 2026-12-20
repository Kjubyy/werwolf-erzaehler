---
name: Werwolf-Erzähler
description: Erzähler-Hilfe für Die Werwölfe von Düsterwald – Reihenfolge und Klang für den Spielleiter im Halbdunkel.
colors:
  laternengold: "#d6ab3c"
  laternengold-gedimmt: "#b08b33"
  mitternacht: "#090b12"
  mitternacht-flaeche: "#151927"
  mitternacht-linie: "#5d6485"
  pergament: "#ece6d8"
  pergament-gedimmt: "#b8ae9a"
  nebel: "#a29eb4"
  daemmerglut: "#2a1f18"
  daemmerglut-flaeche: "#3a2c22"
  daemmerglut-linie: "#8f7a63"
  daemmer-nebel: "#c8b8a4"
  bernstein-dunkel: "#2c2410"
  bernstein-schrift: "#dcbc6c"
  glutrot: "#e0806b"
  sieg-werwoelfe: "#1b0a0d"
  sieg-dorf: "#1d1710"
  sieg-verliebte: "#1d0d18"
  sieg-floete: "#0c1220"
typography:
  display:
    fontFamily: "Grenze Gotisch, Palatino Linotype, Palatino, Georgia, serif"
    fontSize: "clamp(2.3rem, 7vmin, 4.5rem)"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "0.01em"
  headline:
    fontFamily: "Grenze Gotisch, Palatino Linotype, Palatino, Georgia, serif"
    fontSize: "clamp(2.2rem, 9vw, 3rem)"
    fontWeight: 700
    lineHeight: 1
  title:
    fontFamily: "Grenze Gotisch, Palatino Linotype, Palatino, Georgia, serif"
    fontSize: "1.6rem"
    fontWeight: 700
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.78rem"
    fontWeight: 400
    lineHeight: 1.15
rounded:
  s: "10px"
  md: "14px"
  l: "18px"
  pill: "999px"
spacing:
  xs: "8px"
  sm: "14px"
  md: "20px"
components:
  button-primary:
    backgroundColor: "{colors.laternengold}"
    textColor: "{colors.mitternacht}"
    rounded: "{rounded.md}"
    height: "76px"
  button-primary-night:
    backgroundColor: "{colors.bernstein-dunkel}"
    textColor: "{colors.bernstein-schrift}"
    rounded: "{rounded.md}"
    height: "76px"
  button-tool:
    backgroundColor: "{colors.mitternacht-flaeche}"
    textColor: "{colors.pergament}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: "60px"
  button-danger:
    backgroundColor: "{colors.mitternacht-flaeche}"
    textColor: "{colors.glutrot}"
    rounded: "{rounded.md}"
  chip-roles:
    textColor: "{colors.nebel}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  card-role:
    backgroundColor: "{colors.mitternacht-flaeche}"
    textColor: "{colors.pergament}"
    rounded: "{rounded.s}"
    padding: "10px"
  dialog:
    backgroundColor: "{colors.mitternacht-flaeche}"
    textColor: "{colors.pergament}"
    rounded: "{rounded.l}"
    padding: "18px"
---

# Design System: Werwolf-Erzähler

## Overview
**Creative North Star: "Laterne im Dorf"**

Der Erzähler sitzt im Halbdunkel und schaut auf die Spieler, nicht aufs Handy. Die App ist eine Laterne: ein sparsames, warmes Licht, das genau den nächsten Schritt beleuchtet und sonst im Dunkeln bleibt. Sie blendet nie, drängt sich nie vor die Runde und verschwindet, sobald der Blick wieder zu den Spielern geht.

Licht ist das Gestaltungsmittel. Nachts wird alles gedimmt – Schrift, Akzent, sogar der Hauptknopf wird zu dunklem Bernstein. Der Morgen bringt einen warmen Schein vom unteren Rand, nie grelles Weiß. Gotische Schrift (Grenze Gotisch) gibt Düsterwald eine Stimme, aber nur für Titel, Phase und Schrittnamen; alles Bedienbare bleibt in nüchterner Systemschrift.

Abgelehnt: helle Flächen, grelle Vollfarben in der Nacht, verspielte Fantasy-Ornamente, Pergament-Texturen, Glassmorphism, Bewegung um der Bewegung willen.

**Key Characteristics:**
- Ein Schritt pro Bildschirm, auf einen Blick lesbar
- Dunkel als Grundzustand, Licht nur für das Wichtigste
- Gotik für Namen, Systemschrift für Bedienung
- Hauptknopf unten in Daumenreichweite
- Jede Größe hat ein eigenes Layout (Handy hoch/quer, Tablet, Laptop, TV)

## Colors
Eine Nachtpalette aus Mitternacht und Laternengold mit einer warmen Dämmerglut-Variante für den Tag.

### Primary
- **Laternengold** (#d6ab3c): Akzent für Phase, aktuellen Fortschritt, Hauptknopf am Tag, Fokusring.
- **Laternengold gedimmt** (#b08b33): derselbe Akzent in der Nacht.
- **Bernstein dunkel / Bernstein-Schrift** (#2c2410 / #dcbc6c): Hauptknopf in der Nacht und am Spielende – Fläche dunkel, nur die Schrift leuchtet.

### Neutral
- **Mitternacht** (#090b12): Grundhintergrund.
- **Mitternacht-Fläche** (#151927): Knöpfe, Karten, Dialoge.
- **Mitternacht-Linie** (#5d6485): Ränder, mindestens 3:1 zum Hintergrund.
- **Pergament** (#ece6d8) / **Pergament gedimmt** (#b8ae9a): Text am Tag / in der Nacht.
- **Nebel** (#a29eb4): Nebentexte, Beschriftungen, Hinweise.
- **Dämmerglut** (#2a1f18), **Dämmerglut-Fläche** (#3a2c22), **Dämmerglut-Linie** (#8f7a63), **Dämmer-Nebel** (#c8b8a4): die Tag-Variante.
- **Glutrot** (#e0806b): zerstörerische Aktionen und Fehlhinweise (🔇).
- **Siegfarben**: Werwölfe (#1b0a0d), Dorf (#1d1710), Verliebte (#1d0d18), Flötenspieler (#0c1220) – nur als Hintergrund am Spielende.

### Named Rules
**The Laternen Rule.** Pro Bildschirm leuchtet nur ein Element hell; in der Nacht gar keins – auch der Hauptknopf wird dunkel.
**The No Opacity Rule.** Zustände (erledigt, vergangen, gedimmt) werden mit eigenen Farbtokens gezeigt, nicht mit Deckkraft – Deckkraft bricht den Kontrast. Ausnahme: deaktivierte Knöpfe und tote Rollen.

## Typography
**Display Font:** Grenze Gotisch (lokal eingebunden, OFL), Fallback Palatino/Georgia. Gibt Düsterwald eine Stimme.
**Body Font:** Systemschrift. Ruhig und auf jedem Gerät scharf.

### Hierarchy
- **Display** (700, clamp(2.3rem, 7vmin, 4.5rem), 1.05): Name des aktuellen Schritts.
- **Headline** (700, clamp(2.2rem, 9vw, 3rem), 1): App-Titel auf dem Start.
- **Title** (700, 1.6rem): Phase („Nacht 2“) und Dialog-Titel.
- **Body** (400, 1rem, 1.4, max. ~34ch): Tipps, Hinweise, Hilfe.
- **Label** (400, 0.78rem, 1.15): Beschriftung unter den Werkzeug-Icons.

## Layout
Eine Spalte (max. 640px, ab 700px 760px) mit dem Hauptknopf unten. Abstände in drei Stufen (8px, 14px, 20px).
- **Handy hochkant:** Kopf (Phase, Fortschritt, Rollenleiste) · Bühne · Werkzeugleiste (4 Spalten) · Weiter.
- **Handy quer** (Querformat, Höhe ≤ 540px): Bühne links, Steuerung rechts (Werkzeuge 2×2, Weiter darunter).
- **Tablet** (ab 700px): Rollen und Menü in 3 Spalten.
- **Breit und quer** (ab 900px, Querformat): Start zweispaltig; im Spiel Bühne + Steuerung links, Ablauf der Runde als Seitenleiste rechts.
- **TV** (ab 1600px): Grundschrift 125 %, ab 2400px 160 %; Fokusring 5px.

## Elevation & Depth
Flach mit tonalen Ebenen: Hintergrund → Fläche → Rand. Keine Schatten, außer dem ruhigen Ring um das Sieger-Icon am Spielende (`box-shadow: 0 0 0 12px var(--panel)`). Tiefe entsteht durch Licht: der Sonnenaufgangs-Schein vom unteren Rand am Tag.

## Shapes
Weich gerundet: Karten 10px, Knöpfe 14px, Dialoge 18px, Rollenleiste und Badges als Pille. Das Schritt-Icon sitzt in einem runden Ring (Seitenverhältnis 1), der pulsiert, solange ein Sound läuft, und gestrichelt ist, wenn der Schritt optional ist.

## Components
- **Hauptknopf (Weiter):** 76px hoch, volle Breite, unten. Tag: Laternengold mit dunkler Schrift. Nacht/Ende: dunkler Bernstein mit goldener Schrift. Fokus: 3px Laternengold-Ring.
- **Werkzeugknöpfe:** Icon über kleiner Beschriftung, 60px hoch, Fläche + Rand. Auf dem Sonderfall-Schritt werden „Nochmal“ und „Ohne Ton“ ausgeblendet (Platz bleibt).
- **Sonderfall-Knöpfe:** je Fall Icon, Name und „nur falls …“; nach dem Antippen goldener Rand und „✓ gespielt“.
- **Rollenleiste:** Pille mit „Im Spiel“, Rollen-Emoji (tote durchgestrichen, grau) und ✎; öffnet das Menü.
- **Rollenkarten:** Checkbox, Emoji, Name, optional Unterzeile („immer dabei“, „kein eigener Schritt“).
- **Dialoge:** native `<dialog>`, Titel in Gotik, ✕ oben rechts; zerstörerische Aktionen in Glutrot-Umriss, immer mit Rückfrage.

## Do's and Don'ts
### Do:
- **Do** nachts alle Spielzustände dimmen – inklusive Hauptknopf (#2c2410 / #dcbc6c) und Spielende.
- **Do** den Hauptknopf unten halten (≥ 76px) und alle Ziele ≥ 44px.
- **Do** jede neue Bildschirmgröße mit eigenem Layout denken, nicht nur skalieren.
- **Do** Emoji mit `aria-hidden` versehen und den Text vorlesen lassen.
- **Do** Bewegung kurz halten (≤ 0,4s für Schritte, 2–2,5s nur für Tag/Nacht) und bei `prefers-reduced-motion` abschalten.
- **Do** zerstörerische Aktionen bestätigen lassen und, wo möglich, umkehrbar machen.

### Don't:
- **Don't** helle Vollflächen in der Nacht einsetzen.
- **Don't** Gotik für Bedienelemente oder Fließtext verwenden.
- **Don't** Zustände nur über Deckkraft zeigen.
- **Don't** Sprachausgabe, Konten oder Tracking einbauen (siehe PRODUCT.md).
- **Don't** Texte, Grafiken oder Sounds aus anderen Werwolf-Apps übernehmen.
