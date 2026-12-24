# Erzähler-Dashboard (Phase 6, optional)

Alles hier ist **optional** und per Schalter *Spieler-Dashboard* (Start-Bildschirm oder Menü) ein- und ausschaltbar. Standard: **aus**. Ausschalten blendet nur aus, Spieler, Tracker und Verlauf bleiben im Spielstand.

## Datenmodell (`js/players.js`, rein, ohne DOM)

| Feld | Inhalt |
|---|---|
| `game.players` | `[{id, name, role, dead}]`, Rolle `dorf` = Dorfbewohner |
| `game.track` | `heal`, `poison` (Runde des Einsatzes), `healTarget`, `poisonTarget` (wen der Trank traf), `protect {runde: id}`, `spared {runde: id}` (beim Opfer angetippt, aber gerettet), `mayor`, `lovers[2]`, `charmed[]`, `charmedAt {id: runde}`, `shot {id, runde}` |
| `game.log` | Verlauf, jeder Eintrag mit Zustand **davor** → `undo()` stellt ihn wieder her |

## Regeln, die die App übernimmt

- Eine Rolle gilt als tot, wenn **alle** Spieler mit dieser Rolle tot sind (Werwölfe erst, wenn alle tot sind). Rollen ohne zugeordnete Spieler bleiben manuell.
- Heiler: Die Person der letzten Nacht ist gesperrt (Regel: nicht zweimal hintereinander).
- Tote sind auf der Bühne nur in derselben Runde und Hälfte (Nacht oder Tag) änderbar. *Morgen* und *Opfer verkünden* zählen zur Nacht. Danach stehen sie bei der Abstimmung gesperrt mit Totenkopf; Korrekturen gehen über das Menü.
- Heiler und Hexe retten: Wer in dieser Nacht geschützt oder geheilt wurde, wird beim Opfer nicht als tot markiert; ein Hinweis sagt nur, dass jemand überlebt hat, nie wer. Der Gifttrank tötet trotzdem, das Kleine Mädchen schützt der Heiler nicht. „Doch gestorben“ hebt die Rettung auf.
- Flötenspieler: zwei neue je Nacht, frühere gesperrt („schon verzaubert“). Sind alle anderen Lebenden verzaubert, endet das Spiel sofort mit seinem Sieg (`fluteWins`). Ist seine Karte keinem Namen zugeordnet, muss genau ein Lebender ohne Rolle unverzaubert sein; könnte er unter Toten ohne bekannte Karte sein, erscheint bei seinem Schritt nur ein Knopf.
- Sieg (`winnerNow`): Sobald eine Eingabe das Spiel entscheidet, kommt der Endbildschirm. Fehlt einem Lebenden die Rolle, passiert nichts. Steht noch der Schuss des Jägers oder das Gift aus, erscheint nur ein Knopf. Nach „Zurück ins Spiel“ endet das Spiel nicht erneut von selbst.
- Abstimmung: eine Person; ein Wechsel geht nur über das Zurücknehmen. Weitere Tote des Tages über das Menü.
- Jäger (`shoot`, `asksShot`): Ist sein Tod bekannt oder „Jäger schießt“ angetippt, fragt der Schritt, wen er mitnimmt (eine Person, `track.shot {id, runde}`, einmal im Spiel). Ohne Dashboard stehen dort die Rollen.
- Hexe: je Trank einmal pro Spiel. In der Nacht des Einsatzes lässt er sich noch zurücknehmen, in jeder anderen ist er gesperrt (grau, Schloss, „verbraucht in Nacht X“). *Rückgängig* im Menü geht weiterhin.

## Was die App **nicht** tut

Sie entscheidet nichts selbst. Folgen (Kummertod des Verliebten, Nachfolger des Bürgermeisters) erscheinen nur als **Vorschlag** mit Knopf.

## Oberfläche (`js/dashboard.js`)

- Start: Feld *Spieler (optional)*.
- Spiel: Panel unter der Schrittkarte bei Heiler, Hexe, Amor, Flötenspieler, Bürgermeister-Wahl, Opfer, Abstimmung.
- Menü: Spieler-Übersicht, Verlauf, *Rückgängig*.
