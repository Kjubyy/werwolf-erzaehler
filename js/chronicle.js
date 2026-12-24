// Chronik: läuft unsichtbar mit und hält fest, wann welcher Schritt begann und endete, wer starb und welche
// Ereigniskarten gezogen wurden. Rein, ohne DOM und ohne eigene Uhr: die Zeit kommt immer als `now` (ms) herein.
// Alle Funktionen liefern ein neues Objekt (wie game.js) und verändern ihre Eingaben nicht.

export const PAUSE_LIMIT = 10 * 60 * 1000; // länger im Hintergrund gilt als Pause und zählt nicht zur Spielzeit
export const MAX_ENTRIES = 2000;
export const MAX_PAUSES = 500;
const PHASES = ['night', 'day'];

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const isTime = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0;
const isRound = (x) => Number.isInteger(x) && x >= 1;
const str = (x, max) => (typeof x === 'string' ? x.slice(0, max) : '');
const span = (start, end) => Math.max(0, end - start); // Uhr zurückgestellt → 0

// Neue, leere Chronik
export function createChronicle() {
  return { v: 1, entries: [], pauses: [], deaths: [], events: [], hidden: null };
}

const open = (chron) => {
  const last = chron.entries[chron.entries.length - 1];
  return last && last.end === null ? last : null;
};

// Offenen Eintrag schließen (end = now)
function closeOpen(entries, now) {
  const last = entries[entries.length - 1];
  if (!last || last.end !== null) return entries;
  return [...entries.slice(0, -1), { ...last, end: Math.max(last.start, now) }];
}

// Neuer Schritt: schließt den laufenden Eintrag und öffnet einen neuen. Derselbe Schritt erneut
// (Neuzeichnen, „Nochmal“) ändert nichts. „Zurück“ ist einfach ein neuer Eintrag mit früherem Schritt.
export function enterStep(chron, { round, phase, stepId, label }, now) {
  const cur = open(chron);
  if (cur && cur.round === round && cur.phase === phase && cur.stepId === stepId) return chron;
  const entry = { round, phase, stepId: String(stepId), label: str(label, 60), start: now, end: null };
  return { ...chron, entries: [...closeOpen(chron.entries, now), entry].slice(-MAX_ENTRIES) };
}

// App in den Hintergrund (visibilitychange → hidden): Zeitpunkt merken, der erste zählt
export function leaveApp(chron, now) {
  if (chron.hidden !== null && chron.hidden !== undefined) return chron;
  return { ...chron, hidden: now };
}

// App wieder sichtbar: war sie länger als PAUSE_LIMIT weg, wird die Lücke als Pause herausgerechnet
export function returnApp(chron, now) {
  if (chron.hidden === null || chron.hidden === undefined) return chron;
  const gap = now - chron.hidden;
  const pauses = gap > PAUSE_LIMIT ? [...chron.pauses, { start: chron.hidden, end: now }].slice(-MAX_PAUSES) : chron.pauses;
  return { ...chron, pauses, hidden: null };
}

// Tod festhalten, je Rolle (oder Spieler-ID) nur einmal
export function noteDeath(chron, { round, phase, roleId }, now) {
  if (chron.deaths.some((d) => d.roleId === roleId)) return chron;
  return { ...chron, deaths: [...chron.deaths, { round, phase, roleId, at: now }] };
}

// Tod zurücknehmen (Haken wieder entfernt)
export function unnoteDeath(chron, roleId) {
  if (!chron.deaths.some((d) => d.roleId === roleId)) return chron;
  return { ...chron, deaths: chron.deaths.filter((d) => d.roleId !== roleId) };
}

// Ereigniskarte festhalten: eine je Runde, die letzte gilt
export function noteEvent(chron, { round, kind, title }, now) {
  const events = chron.events.filter((e) => e.round !== round);
  events.push({ round, kind: kind ?? null, title: str(title, 40), at: now });
  events.sort((a, b) => a.round - b.round);
  return { ...chron, events };
}

// Tode bei „Morgen“ und „Opfer verkünden“ geschahen in der Nacht davor
export function deathPhase(step) {
  return step.id === 'morgen' || step.id === 'opfer' ? 'night' : step.phase;
}

// Zeile der Chronik zu einem Tod: id ist eine Rolle oder „p:<Spieler-ID>“
// verdeckt (Hausregel im laufenden Spiel): keine Rolle nennen
export function deathText(id, players, roles, verdeckt = false) {
  if (verdeckt && !id.startsWith('p:')) return 'Jemand stirbt';
  // „Werwölfe stirbt“ wäre falsch: die Gruppe bekommt einen eigenen Satz
  if (id === 'werwolf') return 'Die Werwölfe sind alle tot';
  const roleName = (r) => roles.find((x) => x.id === r)?.name;
  if (!id.startsWith('p:')) return `${roleName(id) ?? id} stirbt`;
  const p = (players ?? []).find((q) => `p:${q.id}` === id);
  if (!p) return 'Spieler stirbt';
  const role = !verdeckt && p.role && p.role !== 'dorf' ? roleName(p.role) : null;
  return `${p.name}${role ? ` (${role})` : ''} stirbt`;
}

// Tode und Ereigniskarten aus einem Zustandswechsel prev → next festhalten (prev darf null sein).
// Stirbt ein Spieler und dadurch seine Rolle, gibt es nur den Eintrag des Spielers („Cem (Seherin) stirbt“),
// auch wenn die Rolle erst später zugewiesen wird oder vorher schon von Hand als tot markiert war.
// Eine Ereigniskarte zählt ab der ersten Bestätigung, auch ohne Art und Titel.
export function recordChanges(chron, prev, next, { round, phase }, now) {
  let c = chron;
  const before = new Map((prev?.players ?? []).map((p) => [p.id, p]));
  const viaPlayer = new Set();
  for (const p of next.players ?? []) {
    const old = before.get(p.id);
    if (p.dead) {
      if (!old?.dead) c = noteDeath(c, { round, phase, roleId: `p:${p.id}` }, now);
      if (p.role && (!old?.dead || old.role !== p.role)) {
        viaPlayer.add(p.role);
        // die Werwölfe sind eine Gruppe: ihr Eintrag gehört keinem einzelnen Spieler
        if (p.role !== 'werwolf') c = unnoteDeath(c, p.role);
      }
    } else if (old?.dead) {
      const gone = c.deaths.find((d) => d.roleId === `p:${p.id}`);
      c = unnoteDeath(c, `p:${p.id}`);
      // wiederbelebt, die Rolle bleibt aber tot (von Hand abgehakt) und kein anderer Toter trägt sie: ihr Eintrag kommt zurück
      if (gone && next.dead?.includes(p.role) && !next.players.some((q) => q.dead && q.role === p.role)) {
        c = noteDeath(c, { round: gone.round, phase: gone.phase, roleId: p.role }, gone.at);
      }
    }
  }
  const was = new Set(prev?.dead ?? []);
  const is = new Set(next.dead ?? []);
  for (const id of is) if (!was.has(id) && !viaPlayer.has(id)) c = noteDeath(c, { round, phase, roleId: id }, now);
  for (const id of was) if (!is.has(id)) c = unnoteDeath(c, id);
  for (const [r, e] of Object.entries(next.events ?? {})) {
    const old = prev?.events?.[r];
    if (!old || old.kind !== e.kind || old.title !== e.title) c = noteEvent(c, { round: Number(r), kind: e.kind, title: e.title }, now);
  }
  return c;
}

// Spielende: laufenden Eintrag schließen (eine offene Hintergrund-Lücke wird vorher abgeschlossen)
export function finish(chron, now) {
  const c = returnApp(chron, now);
  const entries = closeOpen(c.entries, now);
  return entries === c.entries ? c : { ...c, entries };
}

// Dauer eines Zeitraums abzüglich aller Pausen, die ihn überlappen
function playTime(start, end, pauses) {
  let ms = span(start, end);
  if (ms === 0) return 0;
  for (const p of pauses) {
    const from = Math.max(start, p.start);
    const to = Math.min(end, p.end);
    if (to > from) ms -= to - from;
  }
  return Math.max(0, ms);
}

// Auswertung fürs Spielende. Ein noch offener Eintrag zählt nur, wenn `now` mitgegeben wird.
export function summarize(chron, now) {
  const pauses = chron.pauses.filter((p) => p.end > p.start);
  const byRound = new Map();
  const talk = new Map();
  let total = 0;
  for (const e of chron.entries) {
    const end = e.end ?? (isTime(now) ? now : e.start);
    const ms = playTime(e.start, end, pauses);
    const r = byRound.get(e.round) ?? { round: e.round, night: 0, day: 0 };
    r[e.phase === 'day' ? 'day' : 'night'] += ms;
    byRound.set(e.round, r);
    if (e.stepId === 'abstimmung') talk.set(e.round, (talk.get(e.round) ?? 0) + ms);
    total += ms;
  }
  let longestDiscussion = null;
  for (const [round, ms] of talk) {
    if (ms > 0 && (!longestDiscussion || ms > longestDiscussion.ms)) longestDiscussion = { round, ms };
  }
  return {
    total,
    rounds: [...byRound.values()].sort((a, b) => a.round - b.round),
    longestDiscussion,
    deaths: [...chron.deaths].sort((a, b) => a.at - b.at),
    events: [...chron.events].sort((a, b) => a.round - b.round),
  };
}

// Kurze deutsche Dauer: '42 s', '3 min', '1 h 05 min'
export function formatDuration(ms) {
  const s = Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
  if (s < 60) return `${s} s`;
  const min = Math.floor(s / 60);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}

// Gespeicherten Wert prüfen (wie storage.js): Unbrauchbares wird verworfen, Müll ergibt eine leere Chronik
export function parseChronicle(value) {
  const out = createChronicle();
  if (!isObj(value) || (value.v !== undefined && value.v !== 1)) return out;
  if (Array.isArray(value.entries)) {
    const list = value.entries.filter((e) => isObj(e) && isRound(e.round) && PHASES.includes(e.phase)
      && typeof e.stepId === 'string' && isTime(e.start) && (e.end === null || isTime(e.end)));
    out.entries = list.slice(-MAX_ENTRIES).map((e, i, all) => ({
      round: e.round, phase: e.phase, stepId: e.stepId.slice(0, 40), label: str(e.label, 60), start: e.start,
      // nur der letzte Eintrag darf offen sein
      end: e.end === null && i < all.length - 1 ? e.start : e.end,
    }));
  }
  if (Array.isArray(value.pauses)) {
    out.pauses = value.pauses.filter((p) => isObj(p) && isTime(p.start) && isTime(p.end) && p.end > p.start)
      .map((p) => ({ start: p.start, end: p.end })).slice(-MAX_PAUSES);
  }
  if (Array.isArray(value.deaths)) {
    const seen = new Set();
    for (const d of value.deaths) {
      if (!isObj(d) || typeof d.roleId !== 'string' || seen.has(d.roleId) || !isRound(d.round) || !isTime(d.at)) continue;
      seen.add(d.roleId);
      out.deaths.push({ round: d.round, phase: PHASES.includes(d.phase) ? d.phase : 'day', roleId: d.roleId.slice(0, 40), at: d.at });
    }
    out.deaths = out.deaths.slice(0, 100);
  }
  if (Array.isArray(value.events)) {
    const byRound = new Map();
    for (const e of value.events) {
      if (!isObj(e) || !isRound(e.round) || !isTime(e.at)) continue;
      byRound.set(e.round, { round: e.round, kind: typeof e.kind === 'string' ? e.kind.slice(0, 20) : null, title: str(e.title, 40), at: e.at });
    }
    out.events = [...byRound.values()].sort((a, b) => a.round - b.round).slice(0, 200);
  }
  if (isTime(value.hidden)) out.hidden = value.hidden;
  return out;
}
