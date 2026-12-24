# Werwolf-Erzähler

Web-App (PWA) für den **Erzähler** bei *Die Werwölfe von Düsterwald*: Sie führt Schritt für Schritt durch
Nacht und Tag und spielt zu jedem Schritt einen stimmungsvollen Ton. Der Erzähler spricht selbst,
die App liefert Ablauf und Atmosphäre.

**Öffnen:** https://kjubyy.github.io/werwolf-erzaehler/

## Funktionen
- **Spielarten:** *Basisspiel* und *Mit Neumond* (Heiler, Flötenspieler, Alter, Sündenbock, Dorfdepp,
  Ereignis-Phase ab Tag 2). Spielart, Rollenwahl und Lautstärke werden gemerkt
- **Einrichtung in 4 Schritten:** Spielart → Rollen → Spieler (optional) → Klang & Los. *Wie letztes Mal starten* übernimmt die letzte Runde
- **Geführter Ablauf** in der offiziellen Reihenfolge: **Weiter**, **Zurück** und *Nochmal* unten, *Ohne Ton weiter*
  im Menü, mit Fortschrittsbalken je Nacht/Tag und Anzeige, ob gerade ein Ton läuft
- **Spieler-Dashboard und Chronik:** Namen und Rollen der Spieler, Frage nach der aufgedeckten Karte, Verlauf (ohne Geheimnisse
  Lebender) mit *Letzten Eintrag rückgängig*, Chronik der Runde
- **Erzähler-Tipps** unter jedem Schritt (im Menü unter *Darstellung* abschaltbar)
- **„Was ist heute passiert?“** am Ende des Tages: ein Knopf je Sonderfall (Jäger, Sündenbock, Dorfdepp, Alter),
  nur antippen, was passiert ist
- **Menü:** Schnellaktionen (*Ohne Ton weiter*, *Ton aus/an*) · Spieler · Verlauf · tote Rollen markieren (ohne Dashboard auch
  direkt beim Opfer-Schritt antippbar) · Sonder-Klänge · Klang-Mischung (Lautstärke, dann je Ebene: Rollen, Atmosphäre, Musik,
  Umgebung) · Darstellung (Spieler-Dashboard, Erzähler-Tipps, Effekte) · Hilfe · Spiel beenden
- **Ton aus** (Schalter in der Einrichtung, Menü oder Taste T) und **Eigene Musik weiterlaufen lassen** (wenn das Gerät es anbietet)
- **Hausregel „Tote Rollen trotzdem aufrufen“:** Karten bleiben verdeckt; Opfer-Schritt und Verlauf nennen keine Rollen
- **Sicher gegen Fehltipps:** Abbrechen ohne Sieger mit Rückfrage, Spielende mit *Zurück ins Spiel* umkehrbar,
  auch nach dem Neuladen (*Letztes Spiel ansehen*)
- **Märchenbuch bei Nacht:** Scherenschnitt-Figuren in Kerzengold, Kapitel wie „Die erste Nacht“, Dorf-Horizont
  mit Mond und Sonne, feines Papierkorn, Umblättern beim Schrittwechsel
- **Für das Halbdunkel:** nachts gedimmte Farben und dunkler Hauptknopf, tagsüber warmer Dämmerungston mit
  Sonnenaufgangs-Schein, Spielende in der Farbe des Siegers
- **Jede Bildschirmgröße:** Handy hochkant, Handy quer (Steuerung rechts), Tablet, Laptop und TV
  (mit Ablauf-Übersicht der Runde als Seitenleiste)
- **Tastatur & Klicker:** Leertaste/→/Bild↓ weiter, ←/Bild↑ zurück, R nochmal, T Ton aus/an, M Menü
- **TV-Fernbedienung:** → oder OK weiter, ← zurück, M Menü
- **Offline** nach dem ersten Öffnen, auch als App auf dem Home-Bildschirm. Der Spielstand bleibt beim Neuladen erhalten

## Auf dem Handy nutzen
1. Link oben in **Safari** (iPhone) bzw. Chrome (Android) öffnen
2. *Teilen → Zum Home-Bildschirm*
3. Spielart wählen → Rollen anhaken → Spieler eintragen (optional) → **Spiel starten** → **Weiter**

Tipp: Für mehr Lautstärke das Handy mit einer **Bluetooth-Box** koppeln.

## Klänge
Alle Klänge stehen unter **CC0** (gemeinfrei). Quelle und Nachweis je Datei: [`sounds/LICENSES.md`](sounds/LICENSES.md)

Klang-Ebenen:
- **Rollen-Klänge** je Schritt, viele mit Varianten (`-2`, `-3`), zufällig gewählt
- **Atmo-Schichten** je Phase (Nacht: Grillen, Bäume, Wind · Tag: Vögel, Bäume, Bach)
- **Atmo-Ereignisse:** zufällig verstreute, leise Einzelklänge (Eule, ferner Wolf, Hund, Donner · Hahn, Kuh, Pferd, Krähe)
- **Spannungs-Bett** unter dem Werwolf-Schritt (Bordun mit Herzschlag)
- **Musik** je Szene (Nacht, Morgen, Tag, Abstimmung), steigert sich von Runde zu Runde; eigener Regler „Musik“
- **Ducking:** Atmo wird leiser, solange ein Rollen-Ton läuft; eigener Regler „Atmosphäre“
- Gemischt mit [`tools/mix-sounds.py`](tools/mix-sounds.py) (ffmpeg + numpy, teils eigene Synthese)
- Zum Abhören aller Klänge, Szenen und Übergänge: lokal [`tools/hoerprobe.html`](tools/hoerprobe.html) öffnen (`python3 -m http.server 8080`, dann `http://localhost:8080/tools/hoerprobe.html`). Bis zur Abnahme auch online: https://kjubyy.github.io/werwolf-erzaehler/tools/hoerprobe.html (bei schon genutzter App ein privates Fenster nehmen)

## Bilder
Die Figuren stammen von [game-icons.net](https://game-icons.net) (Lorc, Delapouite, DarkZaitzev, Skoll), Lizenz [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Liste pro Figur: [`icons/LICENSES.md`](icons/LICENSES.md). Bedien-Icons, Dorf-Horizont und Ornamente sind eigene Zeichnungen. Neu bauen: `tools/build-sprite.py` (Anleitung im Kopf der Datei).

## Schrift
*Grenze Gotisch* (Omnibus-Type), lokal eingebunden, Lizenz: SIL Open Font License 1.1 ([`fonts/OFL.txt`](fonts/OFL.txt))

Effekte: Ausschnitt aus [three.js](https://github.com/mrdoob/three.js) r187, Lizenz MIT, in [`vendor/`](vendor/README.md). Aufbau und Zeiten: [`docs/vfx.md`](docs/vfx.md).

## Entwicklung
- Kein Build-Schritt: reines HTML/CSS/JavaScript (ES-Module)
- Lokal starten: `npm run serve` → http://localhost:8080/
- Tests: `npm test` (Unit-Tests) · `npm run e2e` (Playwright-Durchläufe; vorher `npm run serve` in einem zweiten Terminal)
- Dokumentation: [`docs/README.md`](docs/README.md)

## Hosting
GitHub Pages über GitHub Actions (`.github/workflows/pages.yml`): Bei jedem Push auf `main` laufen die Tests,
danach wird nur die App veröffentlicht (`index.html`, `styles.css`, `sw.js`, `manifest.webmanifest`, `js/`, `icons/`,
`fonts/`, `sounds/`, `vendor/`; bis zur Hörprobe-Abnahme zusätzlich `tools/hoerprobe.html`). Einmalig einstellen: *Settings → Pages → Source → GitHub Actions*.

## Lizenz
Code: alle Rechte vorbehalten (keine offene Lizenz, Entscheidung E1). Fremdmaterial mit eigenen Lizenzen:
- Klänge: CC0, Nachweis je Datei in [`sounds/LICENSES.md`](sounds/LICENSES.md)
- Figuren von game-icons.net: CC BY 3.0, [`icons/LICENSES.md`](icons/LICENSES.md)
- Schrift Grenze Gotisch: SIL OFL 1.1, [`fonts/OFL.txt`](fonts/OFL.txt)
- three.js (Ausschnitt): MIT, [`vendor/LICENSE-three.txt`](vendor/LICENSE-three.txt)
- Impeccable-Skill: Apache 2.0, [`.claude/skills/impeccable/LICENSE`](.claude/skills/impeccable/LICENSE), Hinweise zu Fremdanteilen in [`NOTICE.md`](.claude/skills/impeccable/NOTICE.md)
