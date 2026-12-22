# Sound-Design: Delta zur Spec vom 2026-12-20

Stand 2026-12-22, nach dem FOLEY-Audit. Ersetzt die genannten Teile der alten Spec; alles andere gilt weiter.

E4 und E8 sind Entscheidungen aus `docs/superpowers/plans/2026-12-21-umsetzungsplan-nach-audit.md`:
E4 = Sound-Budget ≤ 20 MB, E8 = Barrierefreiheit und Offline/Ladezeit ausgeklammert.

## Geändert
- **Budget:** alle Sounds zusammen ≤ 20 MB (Entscheidung E4), je Datei ≤ 1 MiB. Geprüft in `tests/sounds.test.js`.
- **Lautheit:** Stinger −16 LUFS (Seherin −19,5), Finale −16 LUFS (Stereo 112 kbps), True Peak Ziel −1,5 dBTP,
  Grenzwert gemessen ≤ −1,0 dBTP (`tools/sound/limits.json`), Stereo 96 kbps, Mono-Malus ≤ 1,5 dB;
  Musik-Stems −24 LUFS Mono 64 kbps (Tag hell Stereo 80 kbps), Musik-Akzente −23 LUFS; Bett −25 LUFS;
  Richtwert Atmo −27, Umgebung −24 LUFS. Linear gepegelt, kein dynamisches `loudnorm` mehr (Pegelsprünge an
  Schleifen-Nähten). Grenzwerte je Klasse: `tools/sound/limits.json`.
- **Stinger:** statt 6–10 s: Schritt- und Knopf-Stinger ca. 2,2–4,5 s; Morgen bis 5,5 s; Finale 10 s.
  Erkennungsmerkmal vorn, Hit auf 0,25 s (Knopf-Stinger sofort), Stille vorn ≤ 10 ms, hinten ≤ 150 ms.
  2–3 Fassungen je wiederkehrendem Schritt, harte Fassungen ab Stufe 2.
- **Pflicht-Cues des Nutzers:** Abstimmung = Trommel + Spannungsakkord (4 Fassungen), Hexe = drei verschiedene Lacher,
  Jäger = drei Gewehrschüsse + Vögel (Bogen `jaeger-2` entfällt), Morgen = drei verschiedene Hahnenschreie mit zweitem
  Akzent bei 3,3 s.
- **Musik:** eigene Stems aus VSCO 2 CE (agentsynth core-1.0.0), Noten als Daten in `tools/sound/cue_music.py`.
  Sets: Nacht (d-Moll, 4 Stems), Tag hell (D-Dur), Tag unruhig (d-dorisch), Spannung (d-Moll, 3 Stems), 4 Akzente.
  Musik-Dateien tragen 0,1 s Polster an beiden Enden (`loopStart`/`loopEnd`), damit MP3-Ränder nicht knacken.
  Das Paket hat keine Harfe, Celli, Pauke und Gran Cassa: Ersatz Klavier leise und hell, Streicher tief, Bassdrum/Tom tiefer.
- **Szenen** (`js/soundscape.js`): night, night.predator (Grillen 25 %, Musik −4 dB, Wolfsbett), dawn (Musik ab 5 s),
  day.grave (Musik aus, Atmo −3 dB), day.uneasy, tension (Abstimmung, kein Gemurmel-Bett mehr), tension.after, end.
- **Steigerung:** Stufe = Runde − 1 (max. 3), mindestens 2 bei halbem Dorf tot, 3 im Endspiel; nur öffentliche Zahlen.
  Mehr Stems, dichtere Ereignisse, harte Stinger, `bett-wolf-2`.
- **Mischung:** Ducking je Ebene (Musik −8, Atmo −5, Umgebung −10 dB), Rückkehr ab dem Ausklang; Hintergrund-EQ
  (Hochpass 60 Hz, −4 dB bei 2,5 kHz), Nebel-Tiefpass 1,8 kHz. Regler-Label „Spannung“ heißt „Musik“.
- **Quellen:** auf Commits gepinnt (`tools/sound/sources.json`, `sources.lock.json` mit SHA-256), Stendhal nur CC0-Dateien
  laut `doc/sources/audio-sfx.txt`; `LICENSES.md` wird für Werkstatt-Dateien generiert.

## Gestrichen
- `off-grid-ai/game-of-crowns` (nicht freigegeben), eigener Sound-Cache im Service Worker und Ladezeit-Optimierung (E8).
- Hit-Sync mit `hitAt`/`sound-meta.js`, Atempausen der Musik, Neumond-Bordun eine Oktave tiefer, UI-Foley,
  Ereigniskarten-Art-Stinger: nicht nötig für die Wünsche des Nutzers (Vorladen und gekürzte Stinger treffen das Bild).
- Zweiter Hahn eines anderen Tiers: in den freigegebenen CC0-Quellen gibt es nur Aufnahmen desselben Urhebers (jsbarrett);
  die drei Fassungen nutzen verschiedene Rufe und eine tiefer gestimmte Fassung.
- Überholte Punkte der alten Spec gelten nicht mehr: „keine getrennten Regler“ (main hat Ebenen-Regler),
  Sündenbock mit Schafsblöken (bleibt Ziege), `sound-manifest.js`, Zustand `dusk`, Dateinamen `name-1.mp3`,
  Budget 6 MB / 1,5 MB je Datei und die Lautheitsprüfung „> 1 LU“.

## Offen (Hörprobe mit dem Nutzer)
- Ob Stufe 3 zu dicht wird; Safari-Schleifen (Encoder-Verzögerung); Handy-Lautsprecher und Bluetooth-Latenz.
