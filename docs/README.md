# Dokumentation

Design-System: [`../DESIGN.md`](../DESIGN.md) · Produkt: [`../PRODUCT.md`](../PRODUCT.md)

## Aktuell

| Datei | Inhalt |
|---|---|
| [audio.md](audio.md) | Audio-Engine: Ebenen, Mischung, Ducking, Varianten |
| [dashboard.md](dashboard.md) | Erzähler-Dashboard: Spieler, Verlauf, Chronik |
| [regeln.md](regeln.md) | Abgleich des Ablaufs mit den Spielregeln |
| [tests.md](tests.md) | Teststrategie: Unit-Tests und Playwright-Durchläufe |
| [vfx.md](vfx.md) | Effekte mit three.js: Aufbau und Zeiten |
| [notes/nach-paket-d.md](notes/nach-paket-d.md) | Offene Notizen nach Paket D |

## Pläne und Spezifikationen

| Datei | Stand |
|---|---|
| [superpowers/plans/2026-12-21-umsetzungsplan-nach-audit.md](superpowers/plans/2026-12-21-umsetzungsplan-nach-audit.md) | aktiv |
| [superpowers/specs/2026-12-20-sound-design-design.md](superpowers/specs/2026-12-20-sound-design-design.md) | teilweise überholt, Änderungen im Delta vom 22.12. |
| [superpowers/specs/2026-12-22-sound-design-delta.md](superpowers/specs/2026-12-22-sound-design-delta.md) | Delta zum Sound-Design, aktiv |

## Archiv (abgeschlossen)

| Datei | Inhalt |
|---|---|
| [archiv/2026-12-audit-phase-0.md](archiv/2026-12-audit-phase-0.md) | Erstes Repo-Audit (Phase 0) |
| [archiv/2026-12-21-paket-a-spielsteuerung.md](archiv/2026-12-21-paket-a-spielsteuerung.md) | Plan Paket A: Spielsteuerung |
| [archiv/2026-12-20-maerchenbuch-redesign-design.md](archiv/2026-12-20-maerchenbuch-redesign-design.md) | Spec Märchenbuch-Redesign |
| [archiv/2026-12-21-produkt-look-design.md](archiv/2026-12-21-produkt-look-design.md) | Spec Produkt-Look |

## Entwicklungs-Hooks

`.claude/settings.json` startet bei Claude-Code-Sitzungen den Impeccable-Design-Detektor
(`.claude/skills/impeccable/scripts/impeccable hook`) beim Start, nach Datei-Änderungen und am Ende.
Er lädt beim ersten Lauf ein Hilfsprogramm nach `.claude/skills/impeccable/scripts/bin/` (nicht im Repo).
