// Spielzustand als unveränderliches Objekt. Die Schrittliste wird bei Bedarf aus dem Zustand erzeugt.
import { buildRound } from './flow.js';

export function createGame(mode, roles) {
  return { mode, roles: [...roles], dead: [], round: 1, index: 0, ended: null };
}

const steps = (g) => buildRound(g);

export function currentStep(g) {
  return steps(g)[g.index];
}

export function peekNext(g) {
  const list = steps(g);
  return g.index + 1 < list.length ? list[g.index + 1] : buildRound({ ...g, round: g.round + 1 })[0];
}

export function next(g) {
  if (g.ended) return g;
  return g.index + 1 < steps(g).length ? { ...g, index: g.index + 1 } : { ...g, round: g.round + 1, index: 0 };
}

export function prev(g) {
  if (g.ended) return g;
  if (g.index > 0) return { ...g, index: g.index - 1 };
  if (g.round === 1) return g;
  const round = g.round - 1;
  return { ...g, round, index: buildRound({ ...g, round }).length - 1 };
}

export function setDead(g, roleId, isDead) {
  const oldList = steps(g);
  const dead = isDead ? [...new Set([...g.dead, roleId])] : g.dead.filter((id) => id !== roleId);
  const updated = { ...g, dead };
  const list = steps(updated);
  // Ab dem aktuellen Schritt den ersten noch vorhandenen suchen (der aktuelle bleibt, falls er existiert).
  for (let i = g.index; i < oldList.length; i++) {
    const found = list.findIndex((s) => s.id === oldList[i].id);
    if (found >= 0) return { ...updated, index: found };
  }
  return { ...updated, round: g.round + 1, index: 0 };
}

export function endGame(g, winnerId) {
  return { ...g, ended: winnerId };
}
