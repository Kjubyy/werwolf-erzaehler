// Spielstand lesen und schreiben (rein, ohne DOM und localStorage): prüft jedes Feld und verwirft,
// was nicht passt. Ein beschädigter Spielstand wird so verworfen oder repariert statt die App abstürzen zu lassen.
import { currentStep, roundSteps, EVENT_KINDS } from './game.js';
import { winnersFor } from './flow.js';
import { emptyTrack, assignableRoles } from './players.js';
import { parseChronicle } from './chronicle.js';

export const SCHEMA = 1; // Version des gespeicherten Spielstands
export const MAX_LOG = 200; // so viele Verlaufs-Einträge bleiben zum Rückgängigmachen erhalten
export const BACKUP_KEY = 'werwolf-game-verworfen'; // Rohtext des zuletzt verworfenen Spielstands

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const round = (x) => (Number.isInteger(x) && x >= 1 ? x : null);
const strings = (x) => (Array.isArray(x) ? x.filter((s) => typeof s === 'string') : []);

function cleanPlayers(list, roleIds) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const p of list) {
    if (!isObj(p) || typeof p.id !== 'string' || typeof p.name !== 'string' || typeof p.dead !== 'boolean' || seen.has(p.id)) continue;
    seen.add(p.id);
    out.push({ id: p.id, name: p.name.slice(0, 24), role: roleIds.has(p.role) ? p.role : null, dead: p.dead });
  }
  return out.slice(0, 40);
}

function cleanTrack(t, ids) {
  const base = emptyTrack();
  if (!isObj(t)) return base;
  const known = (id) => typeof id === 'string' && ids.has(id);
  const perRound = (m) => Object.fromEntries(Object.entries(isObj(m) ? m : {}).filter(([r, id]) => round(Number(r)) && known(id)));
  const charmed = [...new Set(strings(t.charmed).filter(known))];
  return {
    heal: round(t.heal),
    poison: round(t.poison),
    healTarget: known(t.healTarget) ? t.healTarget : null,
    poisonTarget: known(t.poisonTarget) ? t.poisonTarget : null,
    protect: perRound(t.protect),
    spared: perRound(t.spared),
    mayor: known(t.mayor) ? t.mayor : null,
    lovers: strings(t.lovers).filter(known).slice(0, 2),
    charmed,
    charmedAt: Object.fromEntries(Object.entries(isObj(t.charmedAt) ? t.charmedAt : {}).filter(([id, r]) => charmed.includes(id) && round(r))),
    shot: isObj(t.shot) && known(t.shot.id) && round(t.shot.round) ? { id: t.shot.id, round: t.shot.round } : null,
  };
}

// Todesrunde je toter Rolle; fehlt sie (ältere Spielstände), gilt der Tod als früher (0)
function cleanDeadAt(deadAt, dead) {
  const out = {};
  for (const id of dead) {
    const r = isObj(deadAt) ? deadAt[id] : undefined;
    out[id] = Number.isInteger(r) && r >= 0 ? r : 0;
  }
  return out;
}

function cleanEvents(ev) {
  const out = {};
  if (!isObj(ev)) return out;
  for (const [r, e] of Object.entries(ev)) {
    if (!round(Number(r)) || !isObj(e)) continue;
    out[r] = {
      kind: EVENT_KINDS.includes(e.kind) ? e.kind : null,
      title: typeof e.title === 'string' ? e.title.slice(0, 40) : '',
      active: e.active === true,
    };
  }
  return out;
}

// JSON-Text → Spielstand oder null (fehlt, beschädigt, unbekannte Version)
export function parseGame(text) {
  let g;
  try { g = JSON.parse(text); } catch { return null; }
  if (!isObj(g)) return null;
  if (g.v !== undefined && g.v !== SCHEMA) return null;
  if (g.mode !== 'standard' && g.mode !== 'neumond') return null;
  if (!Number.isInteger(g.index) || g.index < 0 || !round(g.round)) return null;
  if (!Array.isArray(g.roles)) return null;
  // eindeutig reparierbar: fehlendes Spielende = läuft noch; kaputte Totenliste = niemand tot (strings() unten)
  const ended = g.ended === undefined ? null : g.ended;
  if (ended !== null && !winnersFor(g.mode).some((w) => w.id === ended)) return null;
  const roles = strings(g.roles);
  const out = {
    v: SCHEMA,
    mode: g.mode,
    roles,
    dead: strings(g.dead).filter((id) => roles.includes(id)),
    deadAt: {},
    round: g.round,
    index: g.index,
    ended,
    eventEvery: [1, 2, 3].includes(g.eventEvery) ? g.eventEvery : 1,
    callDead: g.callDead === true,
    events: cleanEvents(g.events),
  };
  out.deadAt = cleanDeadAt(g.deadAt, out.dead);
  const roleIds = new Set(assignableRoles(out).map((r) => r.id));
  out.players = cleanPlayers(g.players, roleIds);
  const ids = new Set(out.players.map((p) => p.id));
  out.track = cleanTrack(g.track, ids);
  out.log = (Array.isArray(g.log) ? g.log : []).filter((e) => isObj(e) && typeof e.text === 'string' && isObj(e.before) && Array.isArray(e.before.dead))
    .map((e) => {
      const players = cleanPlayers(e.before.players, roleIds);
      const pid = new Set(players.map((p) => p.id));
      const dead = strings(e.before.dead);
      return {
        n: Number.isInteger(e.n) ? e.n : 0,
        round: round(e.round) ?? 1,
        phase: typeof e.phase === 'string' ? e.phase : '',
        ...(typeof e.step === 'string' ? { step: e.step } : {}),
        ...(typeof e.roleOf === 'string' ? { roleOf: e.roleOf } : {}),
        ...(e.card === true ? { card: true } : {}),
        text: e.text,
        before: { players, track: cleanTrack(e.before.track, pid), dead, deadAt: cleanDeadAt(e.before.deadAt, dead) },
        ...(isObj(e.after) && Array.isArray(e.after.dead) ? { after: { dead: strings(e.after.dead) } } : {}),
      };
    }).slice(-MAX_LOG);
  out.chronicle = parseChronicle(g.chronicle);
  // Schritt über seine ID wiederfinden: Hat ein Update die Schrittfolge geändert, zeigt der Index sonst daneben
  if (typeof g.stepId === 'string' && currentStep(out)?.id !== g.stepId) {
    const found = roundSteps(out).findIndex((s) => s.id === g.stepId);
    if (found >= 0) out.index = found;
  }
  if (!currentStep(out)) return null;
  return out;
}

// Stammt der Text von einer neueren App-Version? Dann ist er nicht beschädigt, nur für diese App unlesbar.
export function isNewerGame(text) {
  try {
    const g = JSON.parse(text);
    return isObj(g) && typeof g.v === 'number' && g.v > SCHEMA;
  } catch { return false; }
}

// Spielstand-Text unter key schreiben (null: löschen), ohne etwas Unlesbares zu verlieren. store: wie localStorage.
// false: dort liegt ein neuerer Stand, er bleibt unangetastet. Scheitert die Sicherung, wirft es und nichts ändert sich.
export function writeStored(store, key, text) {
  const old = store.getItem(key);
  if (isNewerGame(old)) return false;
  if (old !== null && parseGame(old) === null) store.setItem(BACKUP_KEY, old);
  if (text === null) store.removeItem(key);
  else store.setItem(key, text);
  return true;
}

// Spielstand → JSON-Text (mit Version, Verlauf gekürzt)
export function serializeGame(g) {
  const log = Array.isArray(g.log) ? g.log.slice(-MAX_LOG) : [];
  return JSON.stringify({ ...g, v: SCHEMA, log, stepId: currentStep(g)?.id });
}
