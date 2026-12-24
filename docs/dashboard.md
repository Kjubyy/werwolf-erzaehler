# Erzähler-Dashboard (Phase 6, optional)

Alles hier ist **optional** und per Schalter *Spieler-Dashboard* (Start-Bildschirm oder Menü) ein- und ausschaltbar. Standard: **aus**. Ausschalten blendet nur aus, Spieler, Tracker und Verlauf bleiben im Spielstand.

## Datenmodell (`js/players.js`, rein, ohne DOM)

| Feld | Inhalt |
|---|---|
| `game.players` | `[{id, name, role, dead}]`, Rolle `dorf` = Dorfbewohner |
| `game.track` | `heal`, `poison` (Runde des Einsatzes), `protect {runde: id}`, `mayor`, `lovers[2]`, `charmed[]` |
| `game.log` | Verlauf, jeder Eintrag mit Zustand **davor** → `undo()` stellt ihn wieder her |

## Regeln, die die App übernimmt

- Eine Rolle gilt als tot, wenn **alle** Spieler mit dieser Rolle tot sind (Werwölfe erst, wenn alle tot sind). Rollen ohne zugeordnete Spieler bleiben manuell.
- Heiler: Die Person der letzten Nacht ist gesperrt (Regel: nicht zweimal hintereinander).
- Tote sind auf der Bühne nur in derselben Runde und Hälfte (Nacht oder Tag) änderbar. *Morgen* und *Opfer verkünden* zählen zur Nacht. Danach stehen sie bei der Abstimmung gesperrt mit Totenkopf; Korrekturen gehen über das Menü.
- Hexe: je Trank einmal pro Spiel. In der Nacht des Einsatzes lässt er sich noch zurücknehmen, in jeder anderen ist er gesperrt (grau, Schloss, „verbraucht in Nacht X“). *Rückgängig* im Menü geht weiterhin.

## Was die App **nicht** tut

Sie entscheidet nichts selbst. Folgen (Kummertod des Verliebten, Nachfolger des Bürgermeisters) erscheinen nur als **Vorschlag** mit Knopf.

## Oberfläche (`js/dashboard.js`)

- Start: Feld *Spieler (optional)*.
- Spiel: Panel unter der Schrittkarte bei Heiler, Hexe, Amor, Flötenspieler, Bürgermeister-Wahl, Opfer, Abstimmung.
- Menü: Spieler-Übersicht, Verlauf, *Rückgängig*.
