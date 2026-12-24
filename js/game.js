// Spielzustand als unveränderliches Objekt. Die Schrittliste wird bei Bedarf aus dem Zustand erzeugt.
import { buildRound } from './flow.js';
import { ROLES } from './roles.js';

// Feste Rollen (Werwölfe) sind immer dabei, auch wenn eine alte oder leere Rollenwahl sie nicht enthält.
const FIXED = ROLES.filter((r) => r.fixed).map((r) => r.id);

// eventEvery: Ereigniskarte an jedem (1), jedem 2. oder 3. Morgen (Neumond S. 21).
// events: je Runde die Bestätigung der Ereigniskarte { kind, title, active }.
// callDead: Hausregel „Tote Rollen trotzdem aufrufen“ (Karten bleiben verdeckt).
export function createGame(mode, roles, { eventEvery = 1, callDead = false } = {}) {
  return { mode, roles: [...new Set([...FIXED, ...roles])], dead: [], deadAt: {}, round: 1, index: 0, ended: null, eventEvery, callDead, events: {} };
}

export const EVENT_KINDS = ['sofort', 'begrenzt', 'dauerhaft'];

const steps = (g) => buildRound(g);

export function currentStep(g) {
  return steps(g)[g.index];
}

export function peekNext(g) {
  const list = steps(g);
  return g.index + 1 < list.length ? list[g.index + 1] : buildRound({ ...g, round: g.round + 1 })[0];
}

// Weiter ist gesperrt, solange ein Pflicht-Schritt (Ereigniskarte) nicht bestätigt ist.
export function canNext(g) {
  if (g.ended) return false;
  const step = currentStep(g);
  return !step.gate || !!g.events?.[g.round];
}

export function next(g) {
  if (!canNext(g)) return g;
  return g.index + 1 < steps(g).length ? { ...g, index: g.index + 1 } : { ...g, round: g.round + 1, index: 0 };
}

export function prev(g) {
  if (g.ended) return g;
  if (g.index > 0) return { ...g, index: g.index - 1 };
  if (g.round === 1) return g;
  const round = g.round - 1;
  return { ...g, round, index: buildRound({ ...g, round }).length - 1 };
}

// Nach einer Änderung der Schrittliste: ab dem aktuellen Schritt den ersten noch vorhandenen suchen
// (der aktuelle bleibt, falls er existiert).
function keepStep(g, updated) {
  const oldList = steps(g);
  const list = steps(updated);
  for (let i = g.index; i < oldList.length; i++) {
    const found = list.findIndex((s) => s.id === oldList[i].id);
    if (found >= 0) return { ...updated, index: found };
  }
  return { ...updated, round: g.round + 1, index: 0 };
}

// deadAt: in welcher Runde eine Rolle starb. Fall-Knöpfe (Jäger, Alter, Sündenbock, Dorfdepp) bleiben
// bis zum Ende dieser Runde, auch wenn der Tod schon markiert ist.
export function setDead(g, roleId, isDead) {
  const dead = isDead ? [...new Set([...g.dead, roleId])] : g.dead.filter((id) => id !== roleId);
  const deadAt = { ...(g.deadAt ?? {}) };
  if (isDead) deadAt[roleId] ??= g.round;
  else delete deadAt[roleId];
  return keepStep(g, { ...g, dead, deadAt });
}

// Ein Rollen-Tod ist auf der Bühne (Opfer-Schritt, zählt zur Nacht) nur in derselben Runde und Hälfte änderbar.
// Die Hälfte steht in der Chronik; fehlt sie dort, zählt nur die Runde. Korrekturen gehen immer über das Menü.
export function roleSealed(g, roleId) {
  if (!g.dead.includes(roleId)) return false;
  return g.deadAt?.[roleId] !== g.round || g.chronicle?.deaths?.find((d) => d.roleId === roleId)?.phase === 'day';
}

export function setCallDead(g, on) {
  return keepStep(g, { ...g, callDead: !!on });
}

export function endGame(g, winnerId) {
  return { ...g, ended: winnerId };
}

// Spielende zurücknehmen (z. B. nach einem Fehltipp).
export function resumeGame(g) {
  return { ...g, ended: null };
}

// Zurück ist nur möglich, wenn es einen vorherigen Schritt gibt.
export function canPrev(g) {
  return !g.ended && !(g.round === 1 && g.index === 0);
}

// Position innerhalb der aktuellen Phase (Nacht oder Tag), z. B. 3 von 7.
export function progress(g) {
  const list = steps(g);
  const phase = list[g.index].phase;
  const inPhase = list.filter((s) => s.phase === phase);
  return { pos: inPhase.indexOf(list[g.index]) + 1, total: inPhase.length };
}

// true, wenn der nächste Schritt schon zur nächsten Runde gehört.
export function isLastOfRound(g) {
  return g.index === steps(g).length - 1;
}

// Alle Schritte der aktuellen Runde (für die Ablauf-Übersicht auf großen Bildschirmen).
export function roundSteps(g) {
  return steps(g);
}

// Ereigniskarte dieser Runde als gelesen und erledigt bestätigen (wiederholbar, ohne Doppel-Einträge).
export function confirmEvent(g, { kind = null, title = '' } = {}) {
  if (g.ended || !currentStep(g).gate) return g;
  const k = EVENT_KINDS.includes(kind) ? kind : null;
  const entry = { kind: k, title: String(title).trim().slice(0, 40), active: k === 'begrenzt' || k === 'dauerhaft' };
  return { ...g, events: { ...g.events, [g.round]: entry } };
}

// Zeitlich begrenztes oder dauerhaftes Ereignis als beendet markieren.
export function endEvent(g, round) {
  const e = g.events?.[round];
  if (!e || !e.active) return g;
  return { ...g, events: { ...g.events, [round]: { ...e, active: false } } };
}

// Alle bestätigten Ereignisse, neueste zuerst.
export function eventList(g) {
  return Object.entries(g.events ?? {}).map(([round, e]) => ({ round: Number(round), ...e })).sort((a, b) => b.round - a.round);
}
