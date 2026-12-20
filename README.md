# 🐺 Werwolf-Erzähler

Web-App (PWA) für den **Erzähler** bei *Die Werwölfe von Düsterwald*: Sie führt Schritt für Schritt durch
Nacht und Tag und spielt zu jedem Schritt einen stimmungsvollen Sound. Der Erzähler spricht selbst,
die App liefert Ablauf und Atmosphäre.

**Öffnen:** https://kjubyy.github.io/werwolf-erzaehler/

## Funktionen
- **Modi:** *Standard* (Basisspiel) und *Neumond* (Erweiterung mit Heiler, Flötenspieler, Altem, Sündenbock,
  Dorfdepp und Ereignis-Phase ab Tag 2)
- **Geführter Ablauf** in der offiziellen Reihenfolge: ▶️ Weiter · ↩️ Zurück · 🔁 Wiederholen · ⏭️ ohne Sound weiter
- **Menü ☰:** Rollen als tot markieren · Sound-Buttons *Jäger schießt* / *Der Alte* · Spiel beenden · Neues Spiel
- **Atmosphäre** mit Nacht- und Tag-Schleife, weich überblendet
- **Offline** nach dem ersten Öffnen, auch als App auf dem Home-Bildschirm. Der Spielstand bleibt beim Neuladen erhalten

## Auf dem Handy nutzen
1. Link oben in **Safari** (iPhone) bzw. Chrome (Android) öffnen
2. *Teilen → Zum Home-Bildschirm*
3. Rollen anhaken → **Spiel starten** → **▶️ Weiter**

Tipp: Für mehr Lautstärke das Handy mit einer **Bluetooth-Box** koppeln.

## Sounds
Alle Sounds stehen unter **CC0** (gemeinfrei). Quelle und Nachweis je Datei: [`sounds/LICENSES.md`](sounds/LICENSES.md)

## Entwicklung
- Kein Build-Schritt: reines HTML/CSS/JavaScript (ES-Module)
- Lokal starten: `npm run serve` → http://localhost:8080/
- Tests: `npm test` · Browser-Smoke-Test (Playwright): `node tests/e2e/smoke.cjs http://localhost:8080/`
- Design und Umsetzungsplan: [`docs/`](docs/)

## Hosting
GitHub Pages: *Settings → Pages → Deploy from a branch → `main` / `(root)`*
