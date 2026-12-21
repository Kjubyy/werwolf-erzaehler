# Werwolf-Erzähler

Web-App (PWA) für den **Erzähler** bei *Die Werwölfe von Düsterwald*: Sie führt Schritt für Schritt durch
Nacht und Tag und spielt zu jedem Schritt einen stimmungsvollen Sound. Der Erzähler spricht selbst,
die App liefert Ablauf und Atmosphäre.

**Öffnen:** https://kjubyy.github.io/werwolf-erzaehler/

## Funktionen
- **Spielarten:** *Basisspiel* und *Mit Neumond* (Heiler, Flötenspieler, Alter, Sündenbock, Dorfdepp,
  Ereignis-Phase ab Tag 2). Spielart, Rollenwahl und Lautstärke werden gemerkt
- **Geführter Ablauf** in der offiziellen Reihenfolge: **Weiter** · Zurück · Nochmal · Ohne Ton,
  mit Fortschrittsbalken je Nacht/Tag und Anzeige, ob ein Sound gerade läuft
- **Erzähler-Tipps** unter jedem Schritt (im Menü abschaltbar)
- **„Was ist heute passiert?“** am Ende des Tages: ein Knopf je Sonderfall (Jäger, Sündenbock, Dorfdepp, Alter),
  nur antippen, was passiert ist
- **Menü:** tote Rollen markieren (oben in der Rollenleiste durchgestrichen) · Sonder-Sounds · Lautstärke ·
  Tipps an/aus · Hilfe · Spiel beenden (eigener Dialog)
- **Sicher gegen Fehltipps:** Spielende und Abbrechen mit Rückfrage, Spielende mit *Zurück ins Spiel* umkehrbar,
  auch nach dem Neuladen (*Letztes Spiel ansehen*)
- **Märchenbuch bei Nacht:** Scherenschnitt-Figuren in Kerzengold, Kapitel wie „Die erste Nacht“, Dorf-Horizont
  mit Mond und Sonne, feines Papierkorn, Umblättern beim Schrittwechsel
- **Für das Halbdunkel:** nachts gedimmte Farben und dunkler Hauptknopf, tagsüber warmer Dämmerungston mit
  Sonnenaufgangs-Schein, Spielende in der Farbe des Siegers
- **Jede Bildschirmgröße:** Handy hochkant, Handy quer (Steuerung rechts), Tablet, Laptop und TV
  (mit Ablauf-Übersicht der Runde als Seitenleiste)
- **Tastatur & Klicker:** Leertaste/→/Bild↓ weiter, ←/Bild↑ zurück, R nochmal, M Menü
- **TV-Fernbedienung:** ↓ zu den Knöpfen, ←/→ wählen, OK drücken, ↑ zurück
- **Offline** nach dem ersten Öffnen, auch als App auf dem Home-Bildschirm. Der Spielstand bleibt beim Neuladen erhalten

## Auf dem Handy nutzen
1. Link oben in **Safari** (iPhone) bzw. Chrome (Android) öffnen
2. *Teilen → Zum Home-Bildschirm*
3. Rollen anhaken → **Spiel starten** → **Weiter**

Tipp: Für mehr Lautstärke das Handy mit einer **Bluetooth-Box** koppeln.

## Sounds
Alle Sounds stehen unter **CC0** (gemeinfrei). Quelle und Nachweis je Datei: [`sounds/LICENSES.md`](sounds/LICENSES.md)

Klang-Ebenen:
- **Rollen-Sounds** je Schritt; der Jäger hat zwei Varianten (Gewehr oder Bogen), zufällig gewählt
- **Atmo-Schleife** je Phase (Nacht: Grillen und Wind · Tag: Vögel)
- **Atmo-Ereignisse:** zufällig verstreute, leise Einzelklänge (Eule, ferner Wolf, Hund, Donner · Hahn, Kuh, Pferd, Krähe)
- **Spannungs-Betten** unter einzelnen Schritten (Werwölfe: Bordun mit Herzschlag · Diskussion: Dorfgemurmel)
- **Ducking:** Atmo wird leiser, solange ein Rollen-Sound läuft; eigener Regler „Atmosphäre“
- Gemischt mit [`tools/mix-sounds.py`](tools/mix-sounds.py) (ffmpeg + numpy, teils eigene Synthese)

## Bilder
Die Figuren stammen von [game-icons.net](https://game-icons.net) (Lorc, Delapouite, DarkZaitzev, Skoll), Lizenz [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Liste pro Figur: [`icons/LICENSES.md`](icons/LICENSES.md). Bedien-Icons, Dorf-Horizont und Ornamente sind eigene Zeichnungen. Neu bauen: `tools/build-sprite.py` (Anleitung im Kopf der Datei).

## Schrift
*Grenze Gotisch* (Omnibus-Type), lokal eingebunden, Lizenz: SIL Open Font License 1.1 ([`fonts/OFL.txt`](fonts/OFL.txt))

Effekte: Ausschnitt aus [three.js](https://github.com/mrdoob/three.js) r187, Lizenz MIT, in [`vendor/`](vendor/README.md). Aufbau und Zeiten: [`docs/vfx.md`](docs/vfx.md).

## Entwicklung
- Kein Build-Schritt: reines HTML/CSS/JavaScript (ES-Module)
- Lokal starten: `npm run serve` → http://localhost:8080/
- Tests: `npm test` · Browser-Smoke-Test (Playwright): `node tests/e2e/smoke.cjs http://localhost:8080/`
- Design und Umsetzungsplan: [`docs/`](docs/)

## Hosting
GitHub Pages: *Settings → Pages → Deploy from a branch → `main` / `(root)`*
