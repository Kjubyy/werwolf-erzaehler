# Tests (Phase 7)

| Befehl | Was |
|---|---|
| `npm test` | Unit-Tests (`tests/*.test.js`): Regeln, Ablauf, Spieler, Spielstand, Chronik, Audio, Sounds, Effekte, PWA und Service Worker, Deploy, Repo-Ordnung |
| `npm run e2e` | Browser: Smoke-Test, Spielverläufe und alle Prüfungen unten (Server auf :8080 nötig, `npm run serve`) |

## Spielverläufe (`tests/e2e/journeys.cjs`)

| Test | Prüft |
|---|---|
| A Standard | Alle Basisrollen, 4 Runden, Dieb/Amor nur Nacht 1, tote Seherin wird übersprungen, Sieg, *Zurück ins Spiel*, zweiter Sieg |
| B Neumond | Alle 13 Rollen, 3 Runden, **nach jedem Schritt neu geladen**: Spielstand und Schritt unverändert; Ereignis ab Tag 2, genau 2 Ereignisse; Sieg Flötenspieler |
| B2 Ereignis jeden 2. | Ereignis nur an Tag 2 und 4 |
| C Zurück/Nochmal | 5× zurück, 5× Nochmal + Weiter: Spielstand identisch, kein doppeltes Ereignis |
| D Fehlende Sounds | Alle Sound-Dateien blockiert: Spiel und Probehören laufen ohne Fehler |
| E Bewegung reduzieren | Effekte „voll“ + System-Einstellung: ganzes Spiel ohne Fehler |
| F Effekte ≠ Logik | Gleiche Eingaben mit Effekten aus und voll → identischer Spielstand |
| G Schnelles Tippen | 15 Tipps ohne Pause während Übergängen → gleiche Position wie langsam |
| H Offline | Service Worker aktiv, offline neu laden, weiterspielen, Effekte laden aus dem Cache |
| I Leistung | CPU ÷4 mit Software-Grafik: Bildrate je Stufe, Zeit von Tipp bis neuem Schritt |
| J Tote Rollen | Chip beim Opfer abhaken: tote Seherin wird nicht mehr aufgerufen; Hausregel im Menü an wird gespeichert |
| K Titelbild | WebGL-Szene, Kamerafahrt, Rückfall ohne Effekte; Bewegung reduzieren überspringt die Fahrt (ohne Zeitmessung) |
| L Chronik | Schritte, Tod und Ereignis erfasst, Anzeige im Menü und am Ende, übersteht Neuladen |

## Weitere Browser-Prüfungen (`tests/e2e/*.cjs`)

`smoke.cjs` läuft zuerst: Einrichtung, erste Nacht, Menü und Klang-Mischung, Spielende, Sonderfälle, Ereigniskarte, beschädigter Spielstand, Layouts von hochkant bis 1920 px. `controls.cjs` prüft die Tippflächen (mindestens 44 px) auf Titelbild, Einrichtung, Spiel und Menü, Schalter und Regler, dass der Mond in 4 Bildschirmgrößen nichts verdeckt, und die Version im Menü mit „Was ist neu“ (Version wie in `js/version.js`, Escape, X und Knopf schließen).

`journeys.cjs`, `rewind.cjs`, `storage-matrix.cjs`, `second-game.cjs`, `dead-cases.cjs`, `quickstart.cjs`, `endings.cjs`, `keys.cjs`, `audio-pause.cjs` und `audio-mode.cjs` nutzen `tests/e2e/lib.cjs`: leerer Speicher je Test, alle Browser-Kontexte werden nach jedem Test geschlossen. Einzeln: `node tests/e2e/<datei>.cjs http://localhost:8080/ [Namensanfang]`. `smoke.cjs`, `controls.cjs`, `design.cjs` und `audio.cjs` bringen eigene Helfer mit.

| Datei | Prüft |
|---|---|
| `playtest.cjs` | Befunde aus dem Spieltest: Dashboard-Schalter ohne Tagwechsel, eine Verurteilung, zwei Verzauberte je Nacht, Rettung ohne Namen, Mond bleibt stehen, „Voll“ trotz „Bewegung reduzieren“ |
| `path.cjs` | Glühwürmchen-Pfad (breite Bildschirme): nur aktueller und nächster Schritt voraus, Flug ohne Sprung, Sparsam/Aus, neue Nacht und Zurück, mit allen Rollen kein Überlauf und kein Name auf Karte oder Knöpfen |
| `rewind.cjs` | Von Nacht 3 bis zum ersten Schritt zurück (Klick, ←, Bild↑), exakt rückwärts; Sperre verbrauchter Hexentränke über Nächte, Zurückblättern, Neuladen und Rückgängig |
| `storage-matrix.cjs` | Speichern und Laden, Szenarien A–N (Tabelle unten) |
| `second-game.cjs` | Zweites Spiel in derselben Sitzung: Effekt-Ebene ohne SVG-Dorf darüber |
| `dead-cases.cjs` | Jäger am Opfer abhaken: „Jäger schießt“ bleibt. Haken im Menü beim Sonderfall-Schritt: kein Sprung in die Nacht. Knöpfe folgen der Fall-Liste ohne Schrittwechsel |
| `quickstart.cjs` | „Wie letztes Mal starten“: Info nach Wechsel der Spielart, doppelte Namen zählen nicht, feste Rollen zählen mit |
| `endings.cjs` | Siegerliste passend zu den Rollen; Enter nach dem Spielende nimmt es nicht zurück; Tod nach dem Ende verschiebt nichts |
| `keys.cjs` | Enter auf der Spiritismus-Hilfe öffnet sie, statt weiterzuschalten; Tipp auf das gesperrte Weiter im Querformat holt die Bestätigung |
| `audio-pause.cjs` | Bleibt der Ton nach der Rückkehr aus dem Hintergrund angehalten, erscheint der Hinweis; sonst nicht |
| `audio-mode.cjs` | Ohne-Ton-Modus und „Eigene Musik weiterlaufen lassen“ (Sitzung, Speicherung, gesperrte Knöpfe), Standardlautstärke, Hinweis bei der Probe während eines Rollen-Sounds, Taste T in der Hilfe |
| `audio.cjs` | Messung über das Klang-Protokoll (`?audiolog`): Einblenden ab 0, höchstens zwei Quellen je Schleife, „Nochmal“ spielt dieselbe Datei, Pause im Hintergrund ohne Ereignisse, Probe gibt die Ereignisse wieder frei; Szenen und Stufen im Spiel, Musik-Probe ohne zweite Kopie, Hörprobe-Seite (`tools/hoerprobe.html`) mit allen Klängen, Szenen und Übergängen |
| `design.cjs` | Darstellung der Oberfläche (Bühne, Effekte, Farben) in mehreren Bildschirmgrößen; Karten auf kleinen Bildschirmen (`W0`), Amor wie die anderen Schritte (`W1`), gesperrte Tote (`W2`) |

### Speicher-Szenarien (`storage-matrix.cjs`)

| Test | Prüft |
|---|---|
| A | Effekte-Wahl übersteht zweimal Neuladen |
| B | Ohne Wahl bei reduzierter Bewegung: Effekte „sparsam“, auch beim zweiten Besuch |
| C | Namen sind schon beim Tippen gespeichert |
| D | Leere Rollenwahl: Werwölfe trotzdem im Spiel |
| E | Kaputter Einrichtungs-Schritt („2.5“) führt zum Titelbild |
| F | Chronik zählt nach dem Neuladen weiter |
| G | Zwei Tabs: der ältere übernimmt den neueren Stand und überschreibt ihn nicht |
| H | Beschädigter Spielstand: einmaliger Hinweis, Rohtext gesichert |
| I | Solange ein Tab sichtbar ist, gilt das nicht als Pause |
| J | Beim Verbergen wird ein fremder Stand nicht überschrieben |
| K | Spielende und Abbruch kommen im anderen Tab an |
| L | Stand einer neueren Version: Hinweis, Stand unverändert, kein neues Spiel |
| M | Neuerer Stand aus einem anderen Tab bleibt stehen |
| N | Verpasste Änderung wird beim Sichtbarwerden oder aus dem Zurück-Cache übernommen |

## Unlesbarer Spielstand

Kann die App den gespeicherten Spielstand nicht lesen, sichert sie den Rohtext unter dem localStorage-Schlüssel `werwolf-game-verworfen` (`BACKUP_KEY` in `js/storage.js`), bevor sie ihn entfernt, und meldet das einmal auf dem Titelbild. Dort liegt immer nur der zuletzt verworfene Stand.

Ein Spielstand aus einer neueren App-Version gilt nicht als beschädigt: Er bleibt unangetastet, und das Titelbild zeigt „Das gespeicherte Spiel stammt aus einer neueren Version. Bitte App neu laden.“

## Bekannte Grenzen

- Leistung wird im Container mit **Software-Grafik** gemessen; die Werte schwanken stark und sind schlechter als auf echten Handys mit Grafikchip. Die Reaktion auf *Weiter* bleibt in allen Stufen unter ~60 ms.
- Effekte senken ihre Auflösung automatisch, wenn Übergänge dauerhaft unter ~25 Bildern/s laufen (nur Optik).
- Echte Lautsprecher, Bluetooth-Verzögerung und Safari auf iPhone sind hier nicht prüfbar → einmal am eigenen Gerät testen.

## Geräte-Prüfliste (iPhone)

Im Container nicht prüfbar, einmal am echten Gerät testen:

- [ ] Stummschalter an: Die App ist trotzdem hörbar.
- [ ] Musik aus einer anderen App läuft: Beim ersten Tipp pausiert sie (erwartete Nebenwirkung von `playback`).
- [ ] „Eigene Musik weiterlaufen lassen“ an: Die Musik läuft weiter; bei Stummschalter ist die App stumm.
- [ ] „Ton aus“ an (auch nach Neuladen): Die fremde Musik wird nie unterbrochen.
- [ ] „Ton aus“ / „Ton an“ im Menü mitten im Spiel wirkt ohne Neuladen; nach „Ton an“ kommt die Atmosphäre wieder.
