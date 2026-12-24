# Produkt-Look: Spiel-Steuerung, Startseite, Feinschliff

Stand: 2026-12-21 · gemeinsam erarbeitet im Brainstorming

**Ziel:** Die App soll wie ein fertiges, sorgfältig gebautes Produkt wirken, das man anderen anbieten kann: weniger Bedienelemente im Spiel, ein geführter Start mit stimmungsvollem Titelbild, durchgehend einheitliche Gestaltung.

**Unverändert:** Spielablauf, Regeln, Spielstand und Speicherformat, Sounds, Effekte im Spiel, Offline-Betrieb, Barrierefreiheit (Tastatur, Screenreader, „Bewegung reduzieren“).

Umsetzung in vier Paketen, in dieser Reihenfolge. Jedes Paket ist für sich lauffähig und wird einzeln getestet und veröffentlicht.

---

## Paket A · Spiel-Steuerung

| Element | Neu |
|---|---|
| Kopfzeile | Links Phase und Fortschritt („Die erste Nacht · 3/7“ und Striche). Rechts ein ☰-Symbol (Menü), daneben das Ereignis-Abzeichen, wenn Ereignisse aktiv sind. Die Rollen-Leiste mit Stift (`#dead-strip`) entfällt. |
| Unten | Kleiner runder Zurück-Knopf nur mit Symbol (`aria-label="Zurück"`, beim ersten Schritt deaktiviert), daneben der große Weiter-Knopf über die restliche Breite. Sonst nichts. |
| Mitte | Karte, Erzähler-Tipp, „Als Nächstes“ wie bisher. |
| Opfer verkünden | Unter dem Tipp „Wer ist gestorben?“ mit den noch lebenden Rollen als kleine Knöpfe zum Abhaken (gleicher Zustand wie im Menü). |
| Menü | Am Handy als Blatt von unten, ab 900 px Breite als Seitenleiste rechts. Oben Schnellaktionen **Nochmal** und **Ohne Ton weiter**, darunter wie bisher: Tote Rollen, Sonder-Sounds, Ereignisse, Spieler und Verlauf, Lautstärke, Effekte, Hilfe, Spiel beenden. |
| Hausregel | Schalter „Tote Rollen trotzdem aufrufen (Karten bleiben verdeckt)“, Standard aus. An: abgehakte Rollen bleiben in der Nacht, werden aber im Ablauf als „tot“ markiert. Im Menü und in Schritt 4 des Starts. |
| Info-Kasten | `#first-hint` entfällt. Die Erklärung gibt es nur noch über „Hilfe“ im Menü. |
| Tastatur/TV | → Weiter, ← Zurück, `M` Menü, `R` Nochmal. „Ohne Ton“ bleibt bei Ereignis-Schritten gesperrt wie heute. |

**Regelgrundlage:** Die Neumond-Anleitung setzt voraus, dass Tote ihre Karte aufdecken (Ausnahmen: Der Alte beim ersten Angriff, Dorfdepp dreht um). Daher werden tote Rollen standardmäßig nicht mehr aufgerufen; die Hausregel deckt Runden ab, die Karten verdeckt lassen. Das Regelheft des Basisspiels liegt nur als Scan vor und ist für diese Frage nicht ausgewertet.

**Daten:** Die Hausregel wird in den Einstellungen gespeichert (`setup.callDead`, Standard `false`). `flow.js` bekommt die Option und lässt tote Rollen nur dann in der Nacht, wenn sie gesetzt ist; der Schritt trägt dann `dead: true` für die Anzeige.

## Paket B · Startseite

| Bildschirm | Inhalt |
|---|---|
| Titelbild | Vollbild-Szene „Düsterwald bei Nacht“ (Three.js): Scherenschnitt-Dorf in 3–4 Ebenen mit leichter Parallaxe bei Maus oder Handy-Neigung, ziehender Nebel, Mond mit Wolken, Glühwürmchen. Darüber Titel, Untertitel, Hauptknopf „Neues Spiel“; liegt ein Spielstand vor, ist „Fortsetzen“ der Hauptknopf und „Neues Spiel“ der zweite. Bei „Neues Spiel“ fährt die Kamera in etwa 1,2 s ins Dorf, dann erscheint Schritt 1. |
| Schnellstart | Liegt eine gespeicherte Auswahl vor, steht auf dem Titelbild zusätzlich „Wie letztes Mal starten“ mit kurzer Zusammenfassung (z. B. „Neumond · 9 Rollen · 7 Spieler“). Startet sofort mit den gespeicherten Einstellungen, ohne die 4 Schritte. |
| Schritt 1 · Spielart | Zwei große Karten „Basisspiel“ / „Mit Neumond“. Bei Neumond darunter „Ereigniskarte ziehen: jeden / jeden 2. / jeden 3. Morgen“. |
| Schritt 2 · Rollen | Rollenkarten-Raster wie bisher, auf PC/TV ohne Scrollen; Zähler „8 Rollen gewählt“. |
| Schritt 3 · Spieler (optional) | Namen eintragen schaltet das Dashboard ein; „Überspringen“ lässt es aus. |
| Schritt 4 · Klang & Los | Lautstärke und Atmosphäre mit Testton, Effekte (Aus/Sparsam/Voll), Hausregel „Tote Rollen trotzdem aufrufen“, großer Knopf „Spiel starten“. |
| Navigation | Oben vier antippbare Punkte als Fortschritt, unten Zurück / Weiter. Alle Wahlen werden wie heute gespeichert und vorbelegt. |
| Lesbarkeit | Hinter Titel und Knöpfen liegt ein dunkler, weicher Verlauf, damit der Text auf der bewegten Szene immer lesbar bleibt (Kontrast mindestens 4,5:1). |
| Rückfall | Ohne WebGL oder mit Effekten „Aus“ zeigt das Titelbild das bisherige SVG-Dorf mit CSS-Nebel; alles bleibt bedienbar. „Bewegung reduzieren“: keine Kamerafahrt und keine Parallaxe, Szene ruhig. |

**Technik:** Die Titelszene ist ein eigenes Modul `js/title-scene.js` mit `start(canvas)`, `enterVillage()` (liefert ein Promise) und `dispose()`. Es nutzt dasselbe `vendor/three-fx.min.js` wie `fx.js`, läuft nur auf dem Titelbild und wird beim Spielstart freigegeben. Die Silhouetten kommen aus den vorhandenen Horizont-Formen (SVG-Pfade als `ShapeGeometry`), es werden keine neuen Grafiken geladen. Höchstens 60 Glühwürmchen, adaptive Auflösung wie in `fx.js`.

## Paket C · Feinschliff

| Punkt | Inhalt |
|---|---|
| Design-System | 8er-Abstandsraster als CSS-Variablen (`--space-1` … `--space-6`), feste Schriftgrößen-Stufen, einheitliche Ecken und Rahmen; doppelte und überschriebene Regeln in `styles.css` zusammenführen. DESIGN.md wird mitgezogen. |
| Mikro-Animationen | Knöpfe geben beim Drücken nach, Menü gleitet weich ein, Rollenkarten heben sich beim Auswählen, Rollen-Zähler zählt hoch; alles aus bei „Bewegung reduzieren“. |
| Eigene Bedienelemente | Schalter statt Checkboxen (ganze Zeile antippbar, mindestens 44 px hoch), Regler mit goldener Spur und großem Griff, Menü in Gruppen mit einer einheitlichen Überschrift-Art und kleinem Symbol; „Spiel beenden“ als ruhiger Textknopf mit Rückfrage statt rotem Rahmen. Gilt für Menü, Startschritte und Dashboard. |
| Mond-Platzierung | Der Mond der Effekt-Ebene sitzt nur in Bereichen ohne Text, Knöpfe oder offenen Dialog; ist ein Dialog offen, wird er ausgeblendet. Findet sich kein freier Platz, bleibt nur der Schein am oberen Rand. |
| App-Icon + Ladebild | Neues Icon „Wolf vor Mond“ im Scherenschnitt-Stil (SVG, 180 px, 512 px, maskierbar) und ein Ladebild (`background_color`, `theme_color` im Manifest, iOS-Startbild). |

Eine eigene Über-Seite ist nicht vorgesehen; die bestehenden Lizenzhinweise (game-icons.net CC BY 3.0, Schrift OFL, Sounds) bleiben in der Hilfe.

## Paket D · Chronik und lebendiger Hintergrund

| Punkt | Inhalt |
|---|---|
| Zeit-Tracking | Läuft unsichtbar mit: Start und Ende jedes Schritts (Uhrzeit), Pausen über 10 Minuten (App im Hintergrund) werden herausgerechnet. Gespeichert im Spielstand, übersteht Neuladen. Keine Anzeige während des Spiels. |
| Chronik am Spielende | Gesamtdauer, je Runde ein Balken mit Nacht- und Tag-Anteil, längste Diskussion, wer in welcher Runde starb (aus Abhaken und Dashboard), gezogene Ereigniskarten. Im Ende-Bildschirm unter dem Sieger, auch über „Menü“ einsehbar. |
| Mondlauf | Der Mond steht in Runde 1 als Vollmond tief und wandert mit jeder Nacht ein Stück, seine Phase nimmt ab (Vollmond → Halbmond → Sichel). Im Neumond-Modus ab Runde 3 nur noch eine schmale Sichel, der Himmel dunkler. |
| Wetter | Gelegentlich ziehen dichter Nebel oder leichter Regen auf (höchstens eine Wetterlage je Runde, sanft ein- und ausgeblendet), passend zu Donner und Wind aus den Umgebungs-Sounds. |
| Dorf wird düsterer | Die erleuchteten Fenster im Horizont erlöschen mit jeder toten Rolle bzw. jedem toten Spieler; Nebel wird dichter, Farben eine Spur kälter. |
| Himmel innerhalb der Phase | Leichte Verschiebung je Schritt: am Anfang der Nacht noch etwas Abendrot, in der Mitte am dunkelsten, vor dem Morgen erste Dämmerung. Sehr dezent, nie zu Lasten der Lesbarkeit. |
| Grenzen | Alles nur Darstellung, liest den Spielstand, schreibt nichts. „Aus“ und „Bewegung reduzieren“ wie bei den übrigen Effekten; ohne WebGL nur Fenster und CSS-Farben. |

---

## Tests

- Bestehende Unit-Tests, Smoke-Test und alle Spielabläufe (`tests/e2e/journeys.cjs`) laufen weiter; Selektoren für entfernte Knöpfe werden auf das Menü umgestellt.
- Neu: Hausregel an/aus (Ablauf mit toten Rollen), Abhaken beim Schritt „Opfer verkünden“, Tastaturkürzel, Startablauf vier Schritte vor und zurück inklusive Neuladen, Titelbild mit und ohne WebGL, „Bewegung reduzieren“.
- Neu für C: Tippflächen aller Bedienelemente mindestens 44 px, Mond nie unter Text oder Dialog (Prüfskript über `elementFromPoint`).
- Sichtprüfung je Paket auf 390×844, 844×390, 1366×768 und 1920×1080.
