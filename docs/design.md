# Werwolf-Erzähler – Design

**Datum:** 2026-12-20
**Status:** Freigegeben (Design), Spezifikation zur Durchsicht

## Ziel

Eine Web-App, die den **Erzähler** (Spielleiter) bei *Die Werwölfe von Düsterwald* unterstützt:
Sie führt Schritt für Schritt durch den Ablauf von Nacht und Tag und spielt zu jeder Phase einen
**stimmungsvollen Sound** (z. B. Hahn bei Sonnenaufgang, Heulen bei den Werwölfen).
Der Erzähler spricht alle Texte **selbst**. Die App liefert nur Ablauf und Atmosphäre.

## Nicht-Ziele (YAGNI)

- Keine Sprachausgabe, keine Vorlesetexte auf dem Bildschirm
- Keine Verbindung zwischen mehreren Geräten (Handy als Fernbedienung o. Ä.)
- Keine digitale Ereigniskarten-Ziehung: Der Erzähler zieht die echte Karte
- Keine Spieler- und Namensverwaltung, keine Zählung, wer lebt
- Kein Hochladen eigener Sounds

## Technik

- **PWA** aus reinem HTML/CSS/JavaScript (ES-Module), gleicher Aufbau wie *Framed Web*
- Ordner **`/werwolf`** in diesem Repo, eigenes `manifest.webmanifest` und eigener Service Worker
  (Scope `/werwolf/`)
- Hosting über GitHub Pages: `https://<user>.github.io/framed-web-test/werwolf/`
- **Offline-fähig:** Der Service Worker cacht App und alle Sounds beim ersten Laden
- Läuft auf Handy, Tablet, Laptop und TV-Browser; Ausgabe über eine Bluetooth-Box erledigt das Gerät

## Spielinhalt

### Modi

| Modus | Rollen, die angeboten werden |
|---|---|
| **Standard** | Basisspiel: Werwölfe, Dorfbewohner, Seherin, Hexe, Jäger, Amor, Dieb, Mädchen, Bürgermeister |
| **Neumond** | Basisspiel + Heiler, Flötenspieler, Alter, Sündenbock, Dorfdepp + Ereignis-Phase |

Im Startbildschirm sind je nach Modus alle Rollen vorausgewählt. Der Erzähler hakt ab, was in der
Runde nicht mitspielt. Werwölfe sind immer dabei.

### Ablauf

Die Schrittliste wird aus Modus, angehakten Rollen und Rundennummer **erzeugt**.
Rollen, die im Menü als *tot* markiert sind, werden übersprungen.

**Nacht** (offizielle Reihenfolge laut Neumond-Anleitung, S. 30):

| # | Schritt | Bedingung |
|---|---|---|
| 1 | Nacht beginnt (Nacht-Atmo startet als Schleife) | immer |
| 2 | Dieb | Rolle aktiv, nur Nacht 1 |
| 3 | Amor | Rolle aktiv, nur Nacht 1 |
| 4 | Liebende | Amor aktiv, nur Nacht 1 |
| 5 | Heiler | Neumond, Rolle aktiv & lebt |
| 6 | Seherin | Rolle aktiv & lebt |
| 7 | Werwölfe (Mädchen darf blinzeln, kein eigener Schritt) | immer |
| 8 | Hexe | Rolle aktiv & lebt |
| 9 | Flötenspieler | Neumond, Rolle aktiv & lebt |
| 10 | Verzauberte | Flötenspieler aktiv & lebt |

**Tag:**

| # | Schritt | Bedingung | Art |
|---|---|---|---|
| 1 | Morgen (Tag-Atmo ersetzt Nacht-Atmo) | immer | Pflicht |
| 2 | Opfer verkünden | immer | Pflicht |
| 3 | Ereignis ziehen | Neumond, ab Tag 2 | Pflicht |
| 4 | Bürgermeister-Wahl | Rolle aktiv, nur Tag 1 | Pflicht |
| 5 | Diskussion & Abstimmung | immer | Pflicht |
| 6 | Jäger schießt | Rolle aktiv & lebt | optional |
| 7 | Sündenbock (Stimmengleichstand) | Neumond, Rolle aktiv & lebt | optional |
| 8 | Dorfdepp aufgedeckt | Neumond, Rolle aktiv & lebt | optional |
| 9 | Alter überlebt / stirbt | Neumond, Rolle aktiv & lebt | optional |

Nach dem letzten Tag-Schritt beginnt die nächste Nacht, der Rundenzähler steigt.

**Optionale Schritte** zeigen zwei Buttons: *Sound abspielen* und *Überspringen*. Bei Pflicht-Schritten
startet der Sound automatisch, sobald der Schritt erreicht wird.

**Spielende:** jederzeit über das Menü. Auswahl *Dorf gewinnt*, *Werwölfe gewinnen*, *Verliebte gewinnen*,
*Flötenspieler gewinnt* (nur Neumond). Die Atmo stoppt und die passende Fanfare spielt.

## Bildschirme

### Start
- Umschalter **Standard / Neumond**
- Rollenliste mit Häkchen
- Lautstärkeregler
- Button **Spiel starten**. Er entsperrt außerdem die Audio-Wiedergabe, die Browser erst nach einem Tippen erlauben

### Spiel
- Oben: *Nacht 2* bzw. *Tag 2*
- Mitte, groß: Icon und Name des aktuellen Schritts
- Darunter, klein: *Als Nächstes: …*
- Unten: **▶️ Weiter** (groß), ↩️ Zurück, 🔁 Sound wiederholen, ⏭️ Überspringen
- Menü (☰): Rollen als tot markieren, Spiel beenden (Sieger wählen), Neues Spiel
- Dunkles Design mit großen Touch-Flächen, damit man es im abgedunkelten Raum gut ablesen kann.
  Der Bildschirm bleibt an (Wake Lock, falls der Browser es unterstützt)

## Sounds

- MP3-Dateien unter `werwolf/sounds/`, Lizenz **CC0**
- Herkunft und Lizenz jeder Datei stehen in `werwolf/sounds/LICENSES.md`
- Quelle: zuerst CC0-Sounds auf GitHub. Reicht das nicht, gibt der Nutzer pixabay.com oder freesound.org
  frei oder lädt die Dateien selbst hoch
- Zwei **Atmo-Schleifen** (Nacht, Tag) mit 2 s Überblendung, Pegel 50 % der Hauptlautstärke
- **Effekt-Sounds**, einer pro Schritt (Zuordnung in einer Tabelle im Code, mehrfach verwendbar):
  Nacht beginnt, Dieb, Amor, Liebende, Heiler, Seherin, Werwölfe, Hexe, Flötenspieler, Verzauberte,
  Morgen, Opfer, Ereignis, Bürgermeister, Abstimmung, Jäger, Sündenbock, Dorfdepp, Alter, Sieg Dorf,
  Sieg Werwölfe
- **Fehlt eine Datei** oder lässt sie sich nicht laden, läuft der Ablauf ohne Ton weiter und der Schritt
  zeigt ein kleines 🔇

## Aufbau des Codes

| Datei | Aufgabe |
|---|---|
| `werwolf/index.html`, `styles.css` | Oberfläche |
| `werwolf/js/roles.js` | Rollendaten: Name, Icon, Modus, Sound |
| `werwolf/js/flow.js` | **Reine Logik:** erzeugt die Schrittliste aus Modus, Rollen, Runde und Toten. Ohne DOM |
| `werwolf/js/game.js` | Spielzustand: aktueller Schritt, Weiter/Zurück, Runde |
| `werwolf/js/audio.js` | Laden, Abspielen, Atmo-Schleifen mit Überblendung (Web Audio) |
| `werwolf/js/app.js` | Verbindet die Oberfläche mit Zustand und Audio |
| `werwolf/sw.js`, `manifest.webmanifest`, `icons/` | PWA |

Der Spielzustand wird in `localStorage` gespeichert, damit ein Neuladen das Spiel nicht beendet.

## Tests

- **Unit-Tests** (`node --test`) für `flow.js` und `game.js`: Reihenfolge in beiden Modi, Schritte nur in
  Runde 1, tote Rollen werden übersprungen, Ereignis erst ab Tag 2, Zurück über die Nacht/Tag-Grenze
- **Smoke-Test** mit Playwright: Start → Neumond → Spiel starten → mehrmals *Weiter* → Phasenanzeige stimmt,
  keine Fehler in der Konsole
