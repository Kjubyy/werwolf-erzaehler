# Phase 3: Audio

## 1. Prüfung der Sounds (vorher)

Gemessen mit `ffmpeg ebur128` (integrierte Lautheit, True Peak) und Länge.

| Befund | Sounds | Maßnahme |
|---|---|---|
| **Zu kurz / keine eigene Identität** | `alter` (0,7 s, nur Knarren), `heiler` (1,3 s Glockenspiel) | neu gemischt, 6–6,5 s |
| **Geteilter Klang** | `ereignis` = derselbe Wind wie `nacht`; `verzauberte` = dasselbe Funkeln wie `hexe` | neu, eigener Klang |
| **Passt nicht zur Stimmung** | `floetenspieler` (elektronische Flöte), `dorfdepp` (Partytröte) | Holzflöte, Narrenschellen + Horn |
| **Hart abgeschnitten** | `floetenspieler` (Ende bei −44 dB) | neu mit Ausklang |
| **Zu laut** | `werwolf` −14,2, `suendenbock` −14,7, `abstimmung` −15,1 LUFS | auf ca. −16,5 LUFS |
| **Zu leise** | `morgen` −17,6, `opfer` −17,7 LUFS | auf ca. −16,5 LUFS |
| **Spitzen fast an 0 dB** | `ev-wind` −0,3, `ev-donner` −1,3 dBTP | auf ≤ −3 dBTP |

Nachher liegen alle Rollen-Sounds bei −16,2 bis −17,0 LUFS. Die Seherin ist bewusst leiser (−20 LUFS, frühere Entscheidung). Alle neuen Sounds stammen aus eigener Synthese (`tools/mix-sounds.py`, CC0), Nachweise stehen in `sounds/LICENSES.md`.

## 2. Audio-Engine (`js/audio.js`)

| Ebene (Regler) | Inhalt | Pegel der Datei | Überblendung |
|---|---|---|---|
| Rollen (`fx`) | Stinger meist 4,5–6,5 s, Knopf-Stinger, Finale 10 s | −16 LUFS (Seherin und Dieb −19,5) | 0,6 s aus |
| Atmosphäre (`atmo`) | `atmo-*` Schleifen, Regen bei Wetter „regen“ | −27 … −31 LUFS | Nacht 3,5 s, Tag 5 s |
| Musik (`bed`) | Stems je Szene und Stufe (`mus-*`), `bett-wolf`/`-2`, Akzente | −24 / −25 / −23 LUFS | 4 s, Set-Wechsel auf den Takt |
| Umgebung (`ev`) | Einzel-Ereignisse, Pool je Phase und Stufe | −29 … −19,5 LUFS | – |

| Anforderung | Umsetzung |
|---|---|
| 4 getrennte Regler | Ebenen **Rollen** (`fx`), **Atmosphäre** (`atmo`), **Musik** (`bed`), **Umgebung** (`ev`), jeweils mit eigenem Gain; dazu Gesamt-Lautstärke (Standard 0,9; ein früher gespeicherter Standard 0,8 wird einmalig angehoben). Alle Regler wirken quadratisch: Verstärkung = v² |
| Ducking | Je Ebene, solange ein Rollen-Sound läuft: Schritt-Stinger Musik −8 dB, Atmosphäre −5 dB, Umgebung −10 dB; Knopf-Stinger −6 / −4 / −10 dB. Kein Ducking bei Rollen-Regler 0 |
| Überblendungen | Zeiten je Ebene oben; ein Rollen-Sound wird bei Weiter/Zurück ausgeblendet statt abgeschnitten; Regler mit kurzer Rampe (kein Knacken) |
| Zufällige Ereignisse mit Abklingzeit | `pickEvent`: dasselbe Ereignis frühestens nach 60 s; keins in den ersten 4 s nach einem Rollen-Sound; nie über einem Rollen-Sound oder einer Probe |
| Musik-Stems (`MusicPlayer`) | Alle Stems eines Sets laufen phasengleich; höhere Stufen steigen an derselben Taktstelle ein, ein Set-Wechsel beginnt auf der nächsten Taktgrenze, das alte Set blendet bis dorthin aus. Fehlt der Grund-Stem, bleiben die Aufbau-Stems weg. Pegel `MUSIC_LEVEL` 0,63, Stereo-Stems zusätzlich × √2. Gerechnet liegen Musik + Atmo damit in den Szenen mit Musik meist 12–15 LU unter den Stingern, nach der Abstimmung (Sonderfälle) 15–17,6 LU; „Opfer verkünden“ ohne Musik 22–25 LU |
| Hintergrund-EQ und Nebel | Musik, Atmo und Umgebung: Hochpass 60 Hz, −4 dB bei 2,5 kHz (Sprache), bei Nebel Tiefpass in 6 s |
| `scene()` | Ein Aufruf je Schritt setzt Atmo, Schichten, Bett, Ereignisse, Musik, Akzente (alle 25–60 s) und Nebel; die App ruft es bei jedem Neuzeichnen auf, das Klangbild kommt aus `js/soundscape.js` (Szene und Stufe 0–3 je Schritt) |
| Puffer-Cache | 96 MiB dekodiertes PCM; Laufendes und Vorgemerktes wird nie verworfen und darf das Budget mit Musik-Stems kurz überschreiten. Von gestuften Fassungen wird nur die vorab gewählte geladen |
| Phasen-Atmosphäre | Nacht: Grillen/Wind + Eule, Wolf, Donner …; Tag: Vögel + Hahn, Kuh, Pferd … |
| Keine konkurrierenden Sounds | immer nur ein Rollen-Sound; eine Probe stoppt beim nächsten Rollen-Sound |
| Mobil entsperren | stiller Puffer in der ersten Geste (iOS), `resume()` bei jeder Berührung und beim Zurückkehren in die App |
| iOS-Audio-Sitzung (Safari 16.4+) | Standard `playback`: die App klingt auch bei Stummschalter, dafür pausiert Musik anderer Apps (z. B. Spotify) |
| Eigene Musik weiterlaufen lassen | Schalter in der Einrichtung: Sitzung `ambient`, fremde Musik läuft weiter, dafür ist die App bei Stummschalter stumm |
| Ton aus | Schalter, Menü-Knopf oder Taste T: nichts laden, Sitzung `auto`, Audio-Kontext angehalten; fremde Musik wird nicht gestört |
| App im Hintergrund | sofort keine neuen Ereignisse; nach 30 s (`BACKGROUND_GRACE`) blendet der Ton in 1 s aus und pausiert. Zurück: fortsetzen und in 1 s einblenden, nichts wird nachgeholt |
| Unterbrechung (Anruf, Sperre) | Hinweis „Ton pausiert, tippe irgendwo zum Fortsetzen“, auch wenn der Ton 0,5 s nach der Rückkehr noch angehalten ist |
| Probehören | Menü → *Klang-Mischung*: je Ebene ein Abspiel-Knopf, passend zur aktuellen Phase. Musik: der Grund-Stem des Schritts; läuft er schon, nur ein Hinweis |
| Gespeichert | Pegel aller Ebenen in `werwolf-setup.levels`; ältere Spielstände übernehmen den alten Atmosphäre-Wert |

## 3. Offen

- Die neuen Sounds sind **nicht auf echten Lautsprechern gegengehört**, sondern nur gemessen (Lautheit, Spitzen, Spektrum).

## Natur-Schichten und weiche Übergänge (nach dem Audit)

| Was | Wie |
|---|---|
| **Nacht-Schichten** | `atmo-nacht` + `atmo-grillen` (Grillen, Frösche) + `atmo-baeume` (Wind in den Bäumen) laufen gleichzeitig |
| **Träge Wind-Wellen** | `atmo-baeume` schwillt in zufälligen Wellen von 6–14 s zwischen 30 und 100 % an und ab |
| **Tag** | `atmo-tag` (jetzt nahtlose Schleife) + leiser Wind in den Bäumen |
| **Übergang Nacht ↔ Tag** | Überblendung mit gleicher Leistung (kein Loch in der Mitte), passend zum Bild: 3,5 s in die Nacht, 5 s in den Tag; Spannungs-Bett 4 s |
| **Ducking** | Fertig abgesenkt zum Hit (0,2 s, Knöpfe 0,05 s), zurück ab dem Ausklang unter −50 dBFS (2,5 s, Knöpfe 2 s) |
| **Nacht-Ereignisse** | 14 Stück, davon 6 Eulen (nah, fern, mit Flügelschlag), 3× Unterholz (Rascheln, Knacken), Fuchs; alle 6–18 s eins |
| **Tag-Ereignisse** | wie bisher, alle 9–26 s |

Festgelegt in `js/flow.js` (`AMBIENT_LAYERS`, `AMBIENT_EVENTS`), Klang-Steuerung in `js/audio.js`, Mischung in `tools/mix-sounds.py` (`natur`, `natur_events`).

## Vielfalt (Sound-Audit 2)

**Befund vorher:** Lautstärke passte, aber jede Runde klang gleich. Nacht, Morgen, Werwölfe, Seherin, Hexe, Heiler, Opfer und Abstimmung hatten je genau einen Sound und kamen jede Runde wieder. Am Tag gab es nur 6 Umgebungs-Ereignisse und eine Vogel-Schleife.

| Bereich | Vorher | Jetzt |
|---|---|---|
| Wiederkehrende Schritte | 1 Fassung je Schritt (nur Jäger 2) | Nacht, Morgen, Werwölfe je 3 · Seherin, Hexe, Heiler, Opfer, Abstimmung, Flötenspieler, Verzauberte je 2 |
| Auswahl | – | zufällig, nie zweimal dieselbe hintereinander (`audio.pick`) |
| Ereignisse Nacht | 14 | 19 verschiedene (Fledermäuse, Reh, Rudel fern, zweites Gewitter, Frösche); Eulen durch doppelte Einträge weiter am häufigsten |
| Ereignisse Tag | 6 | 13 (Rotkehlchen, Amsel-Warnruf, Taube, Ziege, Schaf, Katze, Bussard) |
| Tag-Schichten | Vögel + Bäume | dazu ein leiser Bach am Dorfrand (`atmo-bach`) |

Jede neue Fassung behält das Erkennungsmerkmal der Rolle (Wolf heult, Hexe lacht, Seherin bleibt leise bei −20 LUFS), nutzt aber andere Aufnahmen, Tonarten und Abläufe. Alle Fassungen liegen bei −17 LUFS (±0,5) wie die bisherigen. Rezepte: `vielfalt_*` in `tools/mix-sounds.py`.

**Steigerung pro Runde – erledigt in Phase 7:** `js/soundscape.js` (Stufe 0–3 aus der Runde und den öffentlich bekannten Toten), harte Fassungen ab Stufe 2, dichtere Ereignisse, mehr Musik-Stems. Werkstatt: `tools/sound/` (`fetch.py` → `build.py` → `check.py`), Grenzwerte `tools/sound/limits.json`.

## Nach dem Spieltest 1.1.0

| Rückmeldung | Änderung |
|---|---|
| Kartenklänge zu kurz, zu früh ausgeblendet | Schritt-Stinger 4,5–6,5 s statt 2,4–4,5 s, weicher Ausklang (`dsp.ausklang`, cos², 2,4–3,5 s, etwa die halbe Länge) statt 0,5–0,6 s linear. Unverändert: Verzauberte (gefällt so), Morgen, Jäger, Sündenbock, Dorfdepp, `werwolf-5`, Siege |
| Weiterblättern schneidet Klänge ab | `FX_FADE` 0,6 s statt 0,25 s |
| Hexe übertrieben, zu männlich | Alle drei Fassungen und das ferne Lachen im Wald nutzen das Lachen der ersten Hexen-Fassung („Evil Cackle Laugh 1“) |
| Dieb passt nicht, zu laut | Neu: Schleichschritte, knarrende Dielen, gezupfte Linie; −19,5 statt −16 LUFS |
| Liebende zu bassig | Neu: Klavier und Streicher, leiser Herzschlag. Energie unter 250 Hz 6 statt 89 % |
| Opfer verkünden zu bassig | Glocke höher und ohne Dröhnen. Energie unter 250 Hz 14 statt 88 % (`opfer`), 56 statt 84 % (`opfer-2`) |
| Amor soll besser passen | Neu: Pfeilflug und Treffer, echte Harfe (VSCO 2 CE), Windspiel |
| Ereignis ziehen zu bassig | Tiefen unter 240 Hz stark abgesenkt, gezogene Karte dazu |
| Der Alte stirbt klingt nicht gut | Neu: Uhr wird langsamer und bleibt stehen, Stock fällt, Harfe in d-Moll und Glocke |

Rezepte: `tools/sound/cue_rollen.py`, `cue_hexe.py`, `cue_stinger.py`.

**Hörprobe:** `tools/hoerprobe.html` spielt jeden Klang einzeln, jede Szene je Stufe 0–3 (auch mit Regen und Nebel) und die Übergänge. Lokal mit `python3 -m http.server 8080` unter `/tools/hoerprobe.html`; nicht veröffentlicht. Sie steht nicht im Offline-Cache und ist in der App nicht verlinkt.

**Noch offen:** eigener Klang je Ereigniskarten-Art.
