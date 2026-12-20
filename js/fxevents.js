// Leitet aus zwei Spielzuständen die Effekt-Ereignisse ab. Rein und ohne DOM, damit testbar.
// Die Effekte lesen nur diese Ereignisse; sie verändern nie den Spielzustand.
import { currentStep } from './game.js';

// Schnappschuss des sichtbaren Zustands; null vor dem ersten Schritt.
export function snapshot(game) {
  if (!game) return null;
  if (game.ended) return { key: `end:${game.ended}`, ended: game.ended, phase: 'night', round: game.round };
  const s = currentStep(game);
  return { key: `${game.round}:${s.id}`, ended: null, phase: s.phase, round: game.round, step: s.id, gate: !!s.gate, optional: !!s.optional };
}

// Ereignisse zwischen prev und next. Jedes trägt die stabile Schlüssel-ID des Zielzustands:
// Zurück, Neuladen und erneutes Rendern desselben Schritts erzeugen nichts Doppeltes.
export function fxEvents(prev, next) {
  if (!next || (prev && prev.key === next.key)) return [];
  const id = next.key;
  if (next.ended) return [{ type: 'victory', id, winner: next.ended }];
  const out = [];
  // Phase: beim ersten Bild, nach dem Spielende und bei jedem Wechsel Nacht ↔ Tag
  if (!prev || prev.ended || prev.phase !== next.phase) out.push({ type: next.phase, id, instant: !prev });
  if (next.gate) out.push({ type: 'event-card', id });
  else if (!next.optional) out.push({ type: 'reveal', id, step: next.step });
  return out;
}
