# Phase 5: Effekte (Three.js)

Grundlage: MengTo-Skill *game-vfx* (SKILL.md, `references/render.md`, `video.md`), als Referenz gelesen. Daraus übernommen: Effekte lesen ein aufgelöstes Ereignis und entscheiden nichts selbst, erst eine klare Silhouette und dann Licht, feste Partikel-Pools, Aufräumen, Qualitätsstufen, reduzierte Bewegung, Prüfung bei normaler Geschwindigkeit und in Zeitlupe.

## Aufbau

| Teil | Datei | Aufgabe |
|---|---|---|
| Ereignisse | `js/fxevents.js` | rein, ohne DOM: `snapshot(game)` und `fxEvents(prev, next)` → `night`, `day`, `reveal`, `event-card`, `victory`. Jedes Ereignis trägt die Schritt-ID; gleicher Zustand ergibt nichts, deshalb doppelt sich nichts bei Zurück, Neuladen oder erneutem Rendern |
| Darstellung | `js/fx.js` | `FxLayer`: ein Vollbild-Shader für den Himmel (Mond, Halo, Mondlicht-Strahlen, Wolken, Bodennebel, Morgenrot, Sonnenstrahlen, Siegesfarbe) und ein Partikel-Pool (`Points`, Bewegung im Shader) |
| Bibliothek | `vendor/three-fx.min.js` | Ausschnitt aus three.js r187 (MIT), 522 KB, gzip 133 KB; wird erst beim Spielstart geladen und offline aus dem Cache bedient (`tools/build-three.sh`) |

Die App ruft nur `fx.handle(fxEvents(vorher, jetzt), Kartenrechteck)` auf. Die Effekt-Ebene schreibt nie in den Spielzustand.

## Zeiten

| Effekt | Dauer | Inhalt |
|---|---|---|
| Nacht | 2,6 s | Schleier dunkelt ab, Mond geht an einer **freien Stelle** auf (per `elementFromPoint` gesucht, nie hinter Karte oder Ablauf), Halo, langsam drehende Strahlen, Nebel zieht auf |
| Tag | 4,4 s | Mond verblasst (40 %), Nacht weicht, Morgenrot schwillt an und klingt auf einen Rest ab, Sonne an freier Stelle (sonst nur Morgenrot), Nebel löst sich |
| Aufdecken | ab 0,25 s, 1,2–2,4 s | 26 Funken vom Kartenrand (Gold nachts, Bernstein am Tag) |
| Ereigniskarte | 2,2–3,2 s | Ring aus 40 violetten Funken um die Karte, violetter Schleier |
| Sieg | 2,4 s | Dorf: Morgenrot in Gold · Werwölfe: Blutmond · Verliebte: Rosa · Flötenspieler: Blau; zwei Funkenwellen |

Ton und Bild starten im selben Moment: Der Schrittwechsel löst den Rollen-Sound (z. B. Nacht, Morgen, Sieg) und das Effekt-Ereignis gemeinsam aus.

## Qualität und Akku

| Stufe | Partikel | Auflösung | Ruhezustand |
|---|---|---|---|
| Aus | – | – | three.js wird nicht geladen, Canvas entfernt, WebGL freigegeben |
| Sparsam | 90, 40 % der Funken | DPR 1 | keine Bilder, solange nichts passiert; Übergänge mit 20 Bildern/s; Regen ohne Fäden, nur abgedunkelt |
| Voll (Standard) | 260 | DPR ≤ 1,5 (Titel ≤ 1,25) | Wolken, Nebel, Glühwürmchen und Sternschnuppen ziehen mit 30 Bildern/s, nach 15 s Ruhe mit 12 |
| Bewegung reduzieren (System), nicht bei gewähltem „Voll“ | halb so großer Partikelvorrat (große Effekte fallen kleiner aus) | wie Stufe | Standbild ohne Drift; Übergänge laufen in voller Länge zu Ende und bleiben dann stehen; Regen ohne Fäden, nur abgedunkelt |

Weitere Punkte: Die Schleife wacht per Zeitgeber zum nächsten Bild auf, ruht bei „sparsam“, offenem Dialog und „Bewegung reduzieren“ ganz und pausiert im Hintergrund-Tab. Nach dem Spiel (Abbrechen, Neu einrichten) wird die Ebene samt WebGL-Kontext freigegeben; außerhalb des Spiels zeichnet und prüft sie nichts, das nächste Spiel baut sie neu auf. Auf dem Titel lebt so nur der Kontext der Titelszene. Unterbrochene Übergänge laufen vom aktuellen Wert weiter. Ohne WebGL läuft das Spiel still ohne Effekte weiter. Der Partikel-Pool ist ein fester Ringpuffer ohne Speicherzuwachs. Gezeichnet wird nur, was sichtbar ist: Partikel nur, solange Funken leben, Glühwürmchen nur in trockenen Nächten (am Tag ohne Funken 1 Draw je Bild).

## Prüfung

| Prüfung | Ergebnis |
|---|---|
| Unit-Tests `tests/fxevents.test.js` | Ereignisse je Wechsel, nichts doppelt, Ereigniskarte, Sieg, Zustand unverändert |
| Ablauf mit Voll / Sparsam / Aus / reduziert | 18 Schritte identisch |
| Umschalten mitten im Nacht-Übergang (5×) | keine Fehler, genau ein Canvas |
| Zeitlupe `?fxspeed=0.25` vs. normal | Filmstreifen Nacht und Tag, gleicher Verlauf |
| Größen 390×844, 844×390, 1366×768, 1920×1080 | Mond sichtbar an freier Stelle, Steuerung unverdeckt |

## Offen

- **Muse Video 2** ist hier nicht verfügbar. Die Effekte sind direkt prozedural gebaut, ohne Video-Bewegungsstudie.
- **Echte Handys:** Leistung und Akku sind nur im Software-Renderer (SwiftShader) geprüft, nicht auf einem Gerät.
