# Sound-Design: atmosphärische Game-Audio-Engine – Design

> **Delta vom 2026-12-22:** Budget, Lautheit, Stinger, Musik, Szenen und Quellen sind in
> `2026-12-22-sound-design-delta.md` neu gefasst. Bei Widerspruch gilt das Delta.

**Datum:** 2026-12-20
**Status:** Design freigegeben (Teil 1–3 im Gespräch), Spezifikation zur Durchsicht

## Ziel

Der Werwolf-Erzähler soll klingen wie ein Spiel: **tief, finster und geheimnisvoll** in der Nacht,
**erleichtert und fröhlich** im Morgengrauen, **angespannt** bei Diskussion und Abstimmung.
Der Hintergrund ist **nie monoton**, die Übergänge sind **flüssig**, und Musik, Atmosphäre und
Schritt-Sounds passen zueinander. Die Sounds sind **echte Aufnahmen** (Tiere, Glocken, Wind) und
**echte Instrumente**, keine reinen Synthesizer-Klänge.

## Rahmenbedingungen

- Der Erzähler spricht ständig. Die Musik bleibt dezent, Sprache ist immer gut verständlich.
- Nur **CC0 oder gemeinfrei**. Kein CC BY, kein SA, kein NC.
- Netzwerk: nur GitHub-Quellen erreichbar (kein Freesound, kein ElevenLabs).
- Offline-PWA: alle Sounds zusammen **≤ 6 MB**, jede Datei **< 1,5 MB**.
- Bedienung bleibt gleich: ein Lautstärkeregler, *Weiter*, *Zurück*, *Nochmal*, *Ohne Ton*.

## Nicht-Ziele (YAGNI)

- Keine getrennten Regler für Musik/Atmo/Effekte
- Keine Live-Synthese von Musik im Browser
- Keine Sprachausgabe
- Kein Hochladen eigener Sounds

## Teil 1: Klangwelt

### Tonart

Alles musikalische steht in **d-Moll**; Morgengrauen und Tag wechseln nach **D-Dur** (mit F-Dur-Färbung).
Stinger, Musik-Schichten und Übergänge sind darauf abgestimmt, damit sie sich nie beißen.

### Zustände

| Zustand | Stimmung | Musik (dezent, echte Instrumente) | Atmo-Bett | Zufallsgeräusche |
|---|---|---|---|---|
| `night` | finster, geheim, gruselig | tiefes D-Dröhnen (Kontrabass/Streicher), dunkle Streicherfläche, seltener ferner Glockenton | Grillen + Wind; Grillen mit Waldkauz | Eule, Windböe, Knarren, fernes Heulen, Rabe, Krähe, Fledermaus, Tür |
| `dawn` | hoffnungsvoll, erleichtert | Fläche hellt von Moll nach Dur auf, Flöte | Vögel setzen nach und nach ein | Hahn, Hühner, Hund, Kirchenglocke |
| `day` | fröhlich, lebendig | leichte Zupf-Figur (Streicher pizzicato), Flöte | Vögel, Dorf mit Hahn | Vogelvarianten, Schafe, Pferd, Hund |
| `tension` | Spannung steigt | pulsierendes tiefes Ostinato, langsamer Herzschlag-Puls | Vögel gedämpft | Holzklopfen, Krähe, Menschenmenge leise |
| `dusk` | es wird unheimlich | Dur kippt nach Moll | Vögel → Grillen | erstes fernes Heulen, Glocke |

### Steigerung pro Runde (nur `night`)

| Runde | Musik-Schichten |
|---|---|
| 1 | Dröhnen + Streicherfläche, Heulen weit weg |
| 2 | + leiser Herzschlag-Puls, Heulen näher |
| 3 | + dissonante Streicher-Schicht, mehr Knarren |
| ≥ 4 | + tiefe Trommel, Gewitter-Grollen, Heulen nah |

### Stinger (Schritt-Sounds)

Jeder Schritt bekommt einen kurzen Spiel-Jingle aus **echter Aufnahme + Musikakzent in der Tonart**,
mit **2–3 Varianten**. Gute alte Sounds werden wiederverwendet.

| Schritt | Inhalt |
|---|---|
| `nacht` | Glocke (alt) + tiefer Moll-Akkord, Wind schwillt an |
| `dieb` | Schleichen (alt) + Zupfstreicher |
| `amor` | Harfe (alt) + warmer Akkord |
| `liebende` | Herzschlag (alt) + Streicher |
| `heiler` | Glockenspiel (alt) + heller Akkord |
| `seherin` | Glitzern (alt) + aufsteigende Harfe/Flöte |
| `werwolf` | Werwolf-Knurren → Heulen (alt + Stendhal) + tiefer Moll-Schlag |
| `hexe` | **Hexenlachen** + Blubbern (alt) + schräger Akzent |
| `floetenspieler` | Flötenphrase (alt) + Begleitung |
| `verzauberte` | Schimmern (alt) + Flöte |
| `morgen` | **Hahn kräht** + Glocke + aufblühender Dur-Akkord |
| `opfer` | Gong (alt) / Totenglocke + Moll-Akkord |
| `ereignis` | unheimlicher Wind (alt) + Streicher-Cluster |
| `hauptmann` | Trommelwirbel (alt) + Horn |
| `abstimmung` | **dumpfer Trommelschlag + kurzer Spannungsakkord** (ersetzt Uhrticken) |
| `jaeger` | Schuss (alt) + Nachhall |
| `suendenbock` | augenzwinkernd: Schafsblöken + Klarinetten-Abwärtslauf (statt Rutschpfeife) |
| `dorfdepp` | augenzwinkernd: Pizzicato-Stolperer (statt Party-Horn) |
| `alter` | Holzknarren (alt) + tiefer Ton |
| `sieg-dorf` | Fanfare (alt) + Kirchenglocken + Dur |
| `sieg-werwoelfe` | Rudelheulen (alt) + Moll-Schluss |

## Teil 2: Audio-Engine

### Bausteine

| Datei | Aufgabe |
|---|---|
| `js/audio.js` | **Mischpult**: Master + vier Busse `music`, `ambience`, `sweeteners`, `stinger`. Ducking: spielt ein Stinger, sinken `music` und `ambience` um 6 dB (Attack 0,3 s, Release 1,5 s). Nahtlose Schleifen durch überlappendes Planen (Crossfade-Loop), da MP3 Lücken am Dateiende hat. Öffentliche API bleibt kompatibel: `unlock`, `resume`, `setVolume`, `play(name)`, `stopFx`, `onPlaying`, `lastFail`. |
| `js/soundscape.js` | **Klangwelt-Steuerung**: Zustandsautomat (`night`, `dawn`, `day`, `tension`, `dusk`) + Intensität (Runde). Überblendet Musik- und Atmo-Schichten gleich-leistungsbasiert (3–6 s). Enthält den **Zufalls-Planer**. Reine Logik mit injizierter Uhr und Zufallsquelle, damit sie ohne Browser testbar ist. |
| `js/sound-manifest.js` | **Daten**: Schichten je Zustand und Stufe, Zufallsgeräusche mit Intervall (8–40 s), Lautstärke- und Stereo-Spanne, Stinger mit Varianten. |

### Zustand aus dem Ablauf

| Schritt | Zustand |
|---|---|
| alle Nacht-Schritte | `night`, Intensität = Runde (max. 4) |
| `morgen` | `dawn`; nach ~20 s automatisch `day` |
| `opfer` | `day`, Musik kurz ausgedünnt (ernster Moment) |
| `ereignis`, `hauptmann` | `day` |
| `abstimmung` und optionale Tag-Schritte | `tension` |
| Wechsel Tag → nächste Nacht | `dusk` (~8 s), dann `night` |
| Spielende | Musik und Atmo blenden aus, Sieg-Stinger |

`app.js` ruft statt `audio.atmo(...)` künftig `soundscape.set(zustand, runde)` auf.

### Zufalls-Planer

- Pro Zustand eine Liste möglicher Geräusche mit Gewicht.
- Abstand zufällig 8–40 s (je Zustand einstellbar); nie dasselbe Geräusch zweimal hintereinander.
- Lautstärke ±3 dB und Stereo-Position zufällig in einer Spanne.
- Pausiert, solange ein Stinger spielt.

### Stinger-Varianten

Dateien `name-1.mp3`, `name-2.mp3`, … Auswahl zufällig, nie dieselbe Variante zweimal hintereinander.
*Nochmal* spielt eine (andere) Variante desselben Schritts.

### Laden und Fehler

- Vorgeladen werden der aktuelle und der wahrscheinlich nächste Zustand.
- Fehlt eine Datei oder schlägt das Dekodieren fehl: diese Schicht bzw. dieses Geräusch entfällt still,
  alles andere läuft weiter. Fehlt jede Stinger-Variante, gilt wie bisher `lastFail = 'missing'`.
- Service Worker cacht alle Sounds; `CACHE` wird hochgezählt.

## Teil 3: Sound-Werkstatt, Lizenzen, Tests

### Werkstatt `tools/sound/`

Ein Python-Build-Script (ffmpeg, numpy) erzeugt alle Dateien reproduzierbar:

1. **Quellen holen**: CC0-Aufnahmen von GitHub, auf feste Commits/Releases gepinnt, mit Prüfsumme.
2. **Schneiden und veredeln**: Zuschnitt, Rauschminderung, Hall, EQ (nachts dunkler), Fades.
3. **Musik rendern**: Noten als Daten im Code, gespielt mit den Orchester-Samples (VSCO 2 CE);
   je Zustand und Stufe eine eigene, schleifenfähige Schicht.
4. **Stinger mischen**: Aufnahme + Musikakzent, je 2–3 Varianten.
5. **Mastern**: Stinger −16 LUFS, Musik- und Atmo-Schichten leiser (Zielwerte im Script), True Peak ≤ −1,5 dBTP.
6. **Export**: MP3 nach `sounds/`, `sounds/LICENSES.md` automatisch mit Quelle je Datei.

Rohquellen werden **nicht** eingecheckt (nur das Script und die Ergebnisse).

### Quellen (alle laut Quellangabe CC0 bzw. gemeinfrei)

| Quelle | Genutzt für |
|---|---|
| bisherige Sounds (`sounds/LICENSES.md`) | Glocke, Harfe, Herzschlag, Glockenspiel, Glitzern, Wolfsheulen, Blubbern, Flöte, Schimmern, Vögel, Gong, Wind, Trommelwirbel, Schuss, Knarren, Fanfare, Rudelheulen, Grillen |
| `off-grid-ai/game-of-crowns` (`realm/assets/audio/CREDITS.md`) | Hahn (2), Eule (2), Grillen mit Waldkauz, Kirchenglocken, Totenglocke, Hunde, Schafe, Pferde, Hühner, Krähen, Dorf mit Hahn, Markt, Menschenmenge, Wind |
| `arianne/stendhal` (`doc/sources/audio-sfx.txt`) | Hexenlachen (`witch-cackle-1`), Werwolf-Knurren/-Heulen/-Fauchen, Wolfsheulen (`wolf-howl-02`), Fledermäuse, Krähe (`bird-crow-02`), böses Lachen (`laugh-evil-01/02/04`) |
| `funcoder/omarchy-ambient` | Grillen, Wind, Vögel, Regen, Gewitter |
| `lavenderdotpet/CC0-Public-Domain-Sounds` | Donner, Türen, Knarren, Glocken |
| `Diabl0269/agentsynth-sound-packs` (Release `core-1.0.0`, VSCO 2 CE) | Orchester-Instrumente für die Musik |

Ausgeschlossen, weil CC BY: u. a. Stendhal `wolf-growl-01`, `wolf-howl-01`, `bird-crow-01`, `laugh-evil-03`.

### Tests

- **Dateien**: jede Datei aus `sound-manifest.js` existiert, ist in `LICENSES.md` als CC0 mit Quell-Link belegt, < 1,5 MB; Summe ≤ 6 MB.
- **Klangwelt-Logik** (`soundscape.js`, simulierte Uhr und Zufall): Schritt → Zustand, Intensität je Runde, Übergänge `dawn → day` und `dusk → night`, Planer wiederholt nie direkt, pausiert bei Stinger.
- **Stinger-Varianten**: keine direkte Wiederholung.
- **Lautheit**: das Build-Script misst jede Ausgabe und bricht bei Abweichung > 1 LU ab.
- **Browser-Smoke-Test** (`tests/e2e/smoke.cjs`): eine Runde durchspielen, keine Konsolenfehler.

### Hörprobe

Eine Seite `hoerprobe.html` spielt jeden Zustand, jede Stufe und jeden Stinger einzeln ab,
inklusive Übergang Nacht → Morgengrauen → Tag → Spannung → Dämmerung. Sie dient der Abnahme
nach Gehör; Klangqualität lässt sich nicht automatisch prüfen.

## Abnahme

1. Alle Tests grün.
2. Hörprobe durch den Nutzer; Rückmeldung fließt in eine Feinschliff-Runde.
