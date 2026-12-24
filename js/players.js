// Optionale Spielerverwaltung: Namen, Rollen, lebendig/tot, Sonderaktionen und ein automatischer Verlauf.
// Rein und unveränderlich wie game.js. Der Erzähler entscheidet; die App schlägt Folgen nur vor.
//
// game.players: [{ id, name, role, dead }]          role: Rollen-ID, 'dorf' (Dorfbewohner) oder null
// game.track:   { heal, poison, healTarget, poisonTarget, protect, spared, mayor, lovers, charmed, charmedAt, shot }
//               heal/poison: Runde des Einsatzes oder null; healTarget/poisonTarget: wen der Trank traf (oder null);
//               protect: { [runde]: spielerId }; spared: { [runde]: spielerId } beim Opfer angetippt, aber geschützt oder geheilt;
//               charmedAt: { [spielerId]: runde } (fehlt in älteren Spielständen: gilt als früher verzaubert);
//               shot: { id, round } wen der Jäger bei seinem Tod mitnahm, oder null
// game.log:     [{ n, round, phase, step, text, before }] – before erlaubt das Rückgängigmachen;
//               step: Schritt-ID beim Eintrag; roleOf: Spieler, dessen Rolle gesetzt wurde; card: über die
//               Kartenfrage (alle drei fehlen in älteren Spielständen)
import { currentStep, setDead } from './game.js';
import { rolesForMode } from './roles.js';

export const VILLAGER = 'dorf';
const TITLE_ROLES = new Set(['hauptmann']); // Bürgermeister ist ein Titel, keine Rollenkarte
const MAX_NAME = 24;
const MAX_PLAYERS = 40;

export const emptyTrack = () => ({ heal: null, poison: null, healTarget: null, poisonTarget: null, protect: {}, spared: {}, mayor: null, lovers: [], charmed: [], charmedAt: {}, shot: null });

export function withPlayerFields(g) {
  return {
    ...g,
    players: Array.isArray(g.players) ? g.players : [],
    track: { ...emptyTrack(), ...(g.track && typeof g.track === 'object' ? g.track : {}) },
    log: Array.isArray(g.log) ? g.log : [],
  };
}

const squash = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
// nach Zeichen kürzen (nicht nach UTF-16-Einheiten, sonst zerfallen Emoji), danach erneut trimmen
const cut = (s, n) => [...s].slice(0, n).join('').trim();
export const cleanName = (s) => cut(squash(s), MAX_NAME);

// Namensliste bereinigen: leere und doppelte Eingaben (ohne Rücksicht auf Groß- und Kleinschreibung) fallen weg.
// Werden zwei verschiedene lange Namen durch das Kürzen gleich, bekommt der zweite eine Nummer („… 2“).
export function uniqueNames(names) {
  const typed = new Set();
  const taken = new Set();
  const out = [];
  for (const raw of names) {
    const full = squash(raw);
    if (!full || typed.has(full.toLowerCase())) continue;
    typed.add(full.toLowerCase());
    let name = cut(full, MAX_NAME);
    for (let k = 2; taken.has(name.toLowerCase()); k++) name = `${cut(full, MAX_NAME - String(k).length - 1)} ${k}`;
    taken.add(name.toLowerCase());
    out.push(name);
    if (out.length === MAX_PLAYERS) break;
  }
  return out;
}

// Rollen, die man einem Spieler zuordnen kann: gewählte Rollenkarten plus Dorfbewohner.
export function assignableRoles(g) {
  const names = new Map(rolesForMode(g.mode).map((r) => [r.id, r.name]));
  return [
    { id: VILLAGER, name: 'Dorfbewohner' },
    ...g.roles.filter((id) => !TITLE_ROLES.has(id) && names.has(id)).map((id) => ({ id, name: names.get(id) })),
  ];
}

export const player = (g, id) => g.players?.find((p) => p.id === id) ?? null;
export const alivePlayers = (g) => (g.players ?? []).filter((p) => !p.dead);

function label(g) {
  const s = g.ended ? null : currentStep(g);
  return `${s?.phase === 'day' ? 'Tag' : 'Nacht'} ${g.round}`;
}

function nameOf(g, id) {
  const p = player(g, id);
  if (!p) return '?';
  const role = p.role && p.role !== VILLAGER ? assignableRoles(g).find((r) => r.id === p.role)?.name : null;
  return role ? `${p.name} (${role})` : p.name;
}

// Jede Änderung über act(): schreibt einen Verlaufs-Eintrag mit dem Zustand davor.
function act(g, text, change, extra = {}) {
  const base = withPlayerFields(g);
  const before = { players: base.players, track: base.track, dead: base.dead, deadAt: base.deadAt };
  const changed = change(base);
  if (changed === base) return g;
  const n = (base.log.at(-1)?.n ?? 0) + 1;
  // after.dead: damit „Rückgängig“ nur die Rollen zurücksetzt, die DIESER Eintrag geändert hat
  const entry = { n, round: g.round, phase: label(g), step: currentStep(g)?.id, ...extra, text, before, after: { dead: changed.dead } };
  return { ...changed, log: [...base.log, entry] };
}

// Rollen-Tod aus den Spielern ableiten: Eine Rolle ist tot, wenn alle Spieler mit ihr tot sind.
// Nur Rollen, deren Spieler sich gerade geändert haben (alte und neue Rolle des Spielers): von Hand im Menü
// gesetzte Tode anderer Rollen bleiben unangetastet (z. B. alle Fähigkeiten weg, weil der Alte starb).
// Werwölfe sind eine Gruppe unbekannter Größe: Tot sind sie erst, wenn auch kein lebender Spieler ohne Karte
// mehr einer sein kann. Jede Zuordnung kann das entscheiden, deshalb werden sie immer mitgeprüft.
function syncRoles(g, changedId, oldRole) {
  let out = g;
  const changed = g.players.find((p) => p.id === changedId);
  const affected = new Set([oldRole, changed?.role, 'werwolf']);
  for (const id of g.roles) {
    if (!affected.has(id)) continue;
    const holders = g.players.filter((p) => p.role === id);
    if (!holders.length) {
      // Rolle eines toten Spielers korrigiert: Der Tod der alten Rolle kam nur von ihm, also zurücknehmen
      if (id === oldRole && changed?.dead && out.dead.includes(id)) out = setDead(out, id, false);
      continue;
    }
    const unknown = id === 'werwolf' && g.players.some((p) => !p.dead && !p.role);
    const allDead = !unknown && holders.every((p) => p.dead);
    if (allDead !== out.dead.includes(id)) out = setDead(out, id, allDead);
  }
  return out;
}

// --- Spielerliste -------------------------------------------------------
export function setPlayers(g, names) {
  const list = uniqueNames(names);
  return { ...withPlayerFields(g), players: list.map((name, i) => ({ id: `p${i + 1}`, name, role: null, dead: false })) };
}

export function addPlayer(g, name) {
  const base = withPlayerFields(g);
  const n = cleanName(name);
  if (!n || base.players.length >= MAX_PLAYERS || base.players.some((p) => p.name.toLowerCase() === n.toLowerCase())) return g;
  const id = `p${Math.max(0, ...base.players.map((p) => Number(p.id.slice(1)) || 0)) + 1}`;
  return act(base, `${n} kommt dazu`, (x) => ({ ...x, players: [...x.players, { id, name: n, role: null, dead: false }] }));
}

export function setRole(g, id, role, extra = {}) {
  const p = player(g, id);
  const ok = role === null || assignableRoles(g).some((r) => r.id === role);
  if (!p || !ok || p.role === role) return g;
  const text = role ? `${p.name} ist ${assignableRoles(g).find((r) => r.id === role).name}` : `${p.name} hat keine Rolle`;
  return act(g, text, (x) => syncRoles({ ...x, players: x.players.map((q) => (q.id === id ? { ...q, role } : q)) }, id, p.role),
  { roleOf: id, ...extra });
}

// Antwort auf „Welche Karte hatte …?“ (beim Tod aufgedeckt)
export const setCard = (g, id, role) => setRole(g, id, role, { card: true });

// Haken eines eben Gestorbenen zurücknehmen (Fehltipp): Eine in dieser Runde über die Kartenfrage gesetzte
// Rolle geht mit, sonst bliebe die Karte beim Falschen. Vorab oder im Dialog vergebene Rollen bleiben.
export function revive(g, id) {
  const p = player(g, id);
  if (!p?.dead) return g;
  const last = withPlayerFields(g).log.findLast((e) => e.roleOf === id);
  const drop = !!p.role && last?.card === true && last.round === g.round;
  const patch = (x, fields) => ({ ...x, players: x.players.map((q) => (q.id === id ? { ...q, ...fields } : q)) });
  const g0 = withoutShot(id); // ein zurückgenommener Schuss ist wieder frei
  return act(g, `${nameOf(g, id)} lebt wieder`, (x) => {
    const alive = syncRoles(patch(g0(x), { dead: false }), id, p.role); // erst lebt die Rolle wieder
    return drop ? syncRoles(patch(alive, { role: null }), id, p.role) : alive;
  });
}

export function setPlayerDead(g, id, dead) {
  const p = player(g, id);
  if (!p || p.dead === dead) return g;
  const text = dead ? `${nameOf(g, id)} ist tot` : `${nameOf(g, id)} lebt wieder`;
  return act(g, text, (x) => syncRoles({ ...withoutShot(id)(x), players: x.players.map((q) => (q.id === id ? { ...q, dead } : q)) }, id, p.role));
}

const withoutShot = (id) => (x) => (x.track.shot?.id === id ? { ...x, track: { ...x.track, shot: null } } : x);

// Der Jäger schießt bei seinem Tod sofort und nimmt genau eine Person mit (Basisspiel S. 5); erneutes Antippen nimmt es zurück.
// Weder Heiler noch Hexe retten vor dem Schuss.
export function shoot(g, id) {
  const p = player(g, id);
  const { shot } = withPlayerFields(g).track;
  if (shot) return shot.id === id && shot.round === g.round ? revive(g, id) : g;
  if (!p || p.dead || p.role === 'jaeger') return g;
  return act(g, `Jäger nimmt ${p.name} mit`, (x) => syncRoles({
    ...x, track: { ...x.track, shot: { id, round: g.round } }, players: x.players.map((q) => (q.id === id ? { ...q, dead: true } : q)),
  }, id, p.role));
}

// --- Sonderaktionen -----------------------------------------------------
// Verbrauchter Trank: nur in der Nacht des Einsatzes zurücknehmbar (Fehltipp), in jeder anderen gesperrt.
// Zurückgeblättert gilt dasselbe; „Rückgängig“ im Menü geht immer.
export function potionLocked(g, kind) {
  const used = withPlayerFields(g).track[kind];
  return !!used && used !== g.round;
}

export function usePotion(g, kind, used) {
  if (kind !== 'heal' && kind !== 'poison') return g;
  const t = withPlayerFields(g).track;
  if (!!t[kind] === used || potionLocked(g, kind)) return g;
  const name = kind === 'heal' ? 'Heiltrank' : 'Gifttrank';
  return act(g, used ? `Hexe: ${name} benutzt` : `Hexe: ${name} wieder verfügbar`, (x) => ({ ...x, track: { ...x.track, [kind]: used ? g.round : null, [`${kind}Target`]: null } }));
}

// Wen der Trank dieser Nacht trifft; erneutes Antippen nimmt die Wahl zurück. Wer heute Nacht schon als tot
// markiert war und geheilt wird, lebt sofort wieder.
export function setPotionTarget(g, kind, id) {
  const t = withPlayerFields(g).track;
  const p = player(g, id);
  if (!p || (kind !== 'heal' && kind !== 'poison') || t[kind] !== g.round) return g;
  const key = `${kind}Target`;
  if (t[key] === id) return act(g, `Hexe: Wahl für ${kind === 'heal' ? 'Heiltrank' : 'Gifttrank'} zurückgenommen`, (x) => ({ ...x, track: { ...x.track, [key]: null } }));
  if (kind === 'poison' && p.dead) return g;
  return act(g, kind === 'heal' ? `Hexe heilt ${p.name}` : `Hexe vergiftet ${p.name}`, (x) => {
    const next = { ...x, track: { ...x.track, [key]: id } };
    if (kind !== 'heal' || !p.dead) return next;
    return syncRoles({ ...next, players: next.players.map((q) => (q.id === id ? { ...q, dead: false } : q)) }, id, p.role);
  });
}

// Überlebt dieser Spieler den Angriff der Nacht? 'heal' (Hexe), 'protect' (Heiler) oder null.
// Der Gifttrank tötet trotzdem; der Heiler schützt das Kleine Mädchen nicht (docs/regeln.md).
export function savedBy(g, id) {
  const t = withPlayerFields(g).track;
  if (t.poison === g.round && t.poisonTarget === id) return null;
  if (t.heal === g.round && t.healTarget === id) return 'heal';
  return t.protect[g.round] === id && player(g, id)?.role !== 'maedchen' ? 'protect' : null;
}

// Beim Opfer angetippt, aber gerettet: Die Person bleibt am Leben, gemerkt wird nur, dass es sie gab.
export function toggleSpared(g, id) {
  const p = player(g, id);
  const t = withPlayerFields(g).track;
  if (!p || p.dead) return g;
  const on = t.spared[g.round] === id;
  if (!on && !savedBy(g, id)) return g;
  const { [g.round]: _, ...rest } = t.spared;
  return act(g, on ? 'Rettung zurückgenommen' : 'Jemand hat die Nacht überlebt', (x) => ({ ...x, track: { ...x.track, spared: on ? rest : { ...rest, [g.round]: id } } }));
}

// Doch gestorben (z. B. Gifttrank ohne eingetragenes Ziel): Rettung aufheben und als tot markieren, ein Eintrag im Verlauf
export function killSpared(g) {
  const { [g.round]: id, ...rest } = withPlayerFields(g).track.spared;
  const p = player(g, id);
  if (!p || p.dead) return g;
  return act(g, `${nameOf(g, id)} ist tot`, (x) => syncRoles({
    ...x, track: { ...x.track, spared: rest }, players: x.players.map((q) => (q.id === id ? { ...q, dead: true } : q)),
  }, id, p.role));
}

// Heiler: nicht zweimal hintereinander dieselbe Person (Neumond S. 27)
export const lastProtected = (g) => withPlayerFields(g).track.protect[g.round - 1] ?? null;
export function protect(g, id) {
  const t = withPlayerFields(g).track;
  const p = player(g, id);
  if (!p || p.dead || lastProtected(g) === id || t.protect[g.round] === id) return g;
  return act(g, `Heiler schützt ${p.name}`, (x) => ({ ...x, track: { ...x.track, protect: { ...x.track.protect, [g.round]: id } } }));
}

export function setMayor(g, id) {
  const p = id ? player(g, id) : null;
  const t = withPlayerFields(g).track;
  if ((id && (!p || p.dead)) || t.mayor === id) return g;
  return act(g, p ? `Bürgermeister: ${p.name}` : 'Kein Bürgermeister', (x) => ({ ...x, track: { ...x.track, mayor: id } }));
}

export function toggleLover(g, id) {
  const p = player(g, id);
  const lovers = withPlayerFields(g).track.lovers;
  if (!p) return g;
  const on = lovers.includes(id);
  if (!on && lovers.length >= 2) return g;
  const next = on ? lovers.filter((x) => x !== id) : [...lovers, id];
  return act(g, on ? `${p.name} nicht mehr verliebt` : `${p.name} ist verliebt`, (x) => ({ ...x, track: { ...x.track, lovers: next } }));
}

// Zwei neue Spieler je Nacht (Neumond S. 28); wer in einer anderen Nacht verzaubert wurde, bleibt es bis zum Spielende.
export const CHARMS_PER_NIGHT = 2;
export function charmedTonight(g) {
  const t = withPlayerFields(g).track;
  return t.charmed.filter((id) => t.charmedAt[id] === g.round);
}
export function toggleCharmed(g, id) {
  const p = player(g, id);
  const { charmed, charmedAt } = withPlayerFields(g).track;
  if (!p) return g;
  const on = charmed.includes(id);
  // Neumond S. 28: Der Flötenspieler verzaubert sich nicht selbst; Tote werden nicht mehr verzaubert
  if (!on && (p.dead || p.role === 'floetenspieler' || charmedTonight(g).length >= CHARMS_PER_NIGHT)) return g;
  if (on && charmedAt[id] !== g.round) return g; // aus einer früheren Nacht: gesperrt, Korrektur nur über „Rückgängig“
  const { [id]: _, ...rest } = charmedAt;
  const next = on ? charmed.filter((x) => x !== id) : [...charmed, id];
  return act(g, on ? `${p.name} nicht mehr verzaubert` : `${p.name} ist verzaubert`, (x) => ({ ...x, track: { ...x.track, charmed: next, charmedAt: on ? rest : { ...rest, [id]: g.round } } }));
}

// --- Folgen als Vorschlag (die App markiert nichts von selbst) ----------
// Verliebte: Stirbt einer, stirbt der andere mit (Basisspiel S. 6).
export function grievingLover(g) {
  const [a, b] = withPlayerFields(g).track.lovers;
  if (!a || !b) return null;
  const pa = player(g, a), pb = player(g, b);
  if (pa?.dead && pb && !pb.dead) return pb;
  if (pb?.dead && pa && !pa.dead) return pa;
  return null;
}

// Hat der Flötenspieler gewonnen? Er lebt, und alle anderen Lebenden sind verzaubert, auch wenn erst ein Tod das bewirkt
// (Neumond S. 28). 'sure', 'maybe' (seine Karte ist keinem Namen zugeordnet und könnte bei einem Toten liegen) oder null.
export function fluteWins(g) {
  const { players, track } = withPlayerFields(g);
  if (g.mode !== 'neumond' || !g.roles.includes('floetenspieler') || g.dead.includes('floetenspieler')) return null;
  if (grievingLover(g)) return null; // erst klären: Er könnte selbst aus Kummer mitsterben
  const flute = players.find((p) => p.role === 'floetenspieler');
  const alive = players.filter((p) => !p.dead);
  const open = alive.filter((p) => p !== flute && !track.charmed.includes(p.id));
  if (flute?.dead || !alive.some((p) => track.charmed.includes(p.id))) return null;
  if (flute) return open.length ? null : 'sure';
  // Ohne Zuordnung muss der letzte Unverzauberte der Flötenspieler sein: Sich selbst verzaubert er nicht
  if (open.length !== 1 || open[0].role) return null;
  return players.some((p) => p.dead && !p.role) ? 'maybe' : 'sure';
}

// Wer hat laut Dashboard gewonnen? { id: Sieger-ID, sure } oder null. Regeln: Dorf, wenn alle Werwölfe tot sind;
// Werwölfe, wenn sonst niemand mehr lebt (Gleichstand genügt nicht); ein gemischtes Liebespaar, wenn nur es übrig ist.
// Fehlt bei einem Lebenden die Rolle, gibt es höchstens den Sieg des Flötenspielers: lieber keiner als ein falscher.
export function winnerNow(g) {
  const flute = fluteWins(g);
  if (flute) return { id: 'floete', sure: flute === 'sure' && !unsettled(g) };
  const { players, track } = withPlayerFields(g);
  const alive = players.filter((p) => !p.dead);
  if (!alive.length || alive.some((p) => !p.role) || grievingLover(g)) return null;
  const wolves = alive.filter((p) => p.role === 'werwolf').length;
  const pair = alive.length === 2 && alive.every((p) => track.lovers.includes(p.id));
  const id = pair && wolves === 1 ? 'verliebte'
    : wolves === alive.length ? 'werwoelfe'
      // Ohne je zugeordneten Werwolf fehlt noch eine Karte, dann ist nichts entschieden
      : wolves === 0 && players.some((p) => p.role === 'werwolf') ? 'dorf' : null;
  return id && { id, sure: !unsettled(g) };
}

// Steht in dieser Runde noch ein Tod aus? Der Jäger schießt zuerst (Basisspiel S. 5), und das Gift der Nacht wirkt noch.
function unsettled(g) {
  const { players, track, log } = withPlayerFields(g);
  if (track.poison === g.round && player(g, track.poisonTarget)?.dead === false) return true;
  if (track.shot || !g.roles.includes('jaeger')) return false;
  // Ohne aufgedeckte Karte könnte ein Toter der Jäger sein, solange der niemandem zugeordnet ist
  const known = players.some((p) => p.role === 'jaeger');
  const today = log.filter((e) => e.round === g.round);
  return players.some((p) => p.dead && (p.role === 'jaeger' || (!known && !p.role))
    && today.some((e) => e.before.players.find((q) => q.id === p.id)?.dead === false));
}

// Bürgermeister tot: Nachfolger ernennen (Basisspiel S. 8).
export function mayorDead(g) {
  const m = withPlayerFields(g).track.mayor;
  return m && player(g, m)?.dead ? player(g, m) : null;
}

// --- Rückgängig ---------------------------------------------------------
export function undo(g) {
  const base = withPlayerFields(g);
  const last = base.log.at(-1);
  if (!last) return g;
  let out = { ...base, players: last.before.players, track: last.before.track, log: base.log.slice(0, -1) };
  // Nur Rollen zurücksetzen, die dieser Eintrag geändert hat (vorher ≠ nachher); einzeln über setDead,
  // damit der aktuelle Schritt erhalten bleibt. Spätere Häkchen im Menü bleiben stehen.
  const after = last.after?.dead ?? base.dead;
  for (const id of new Set([...after, ...last.before.dead])) {
    const was = last.before.dead.includes(id);
    if (was === after.includes(id)) continue;
    if (was === out.dead.includes(id)) continue;
    // alte Todesrunde vorab eintragen: setDead behält sie und bestimmt den aktuellen Schritt gleich richtig
    if (was) out = { ...out, deadAt: { ...out.deadAt, [id]: last.before.deadAt?.[id] } };
    out = setDead(out, id, was);
  }
  return out;
}

export const history = (g) => [...withPlayerFields(g).log].reverse();

// Verlaufs-Text fürs Menü: Rollen und Geheimnisse (verliebt, verzaubert, geschützt) stehen dort nur bei
// Spielern, die gerade tot sind. Erst beim Anzeigen, damit auch gespeicherte Einträge nichts verraten.
// Der Bürgermeister ist öffentlich gewählt und bleibt. Mit der Hausregel (Karten verdeckt) steht auch bei Toten keine Rolle da.
const SECRETS = [
  [/^(.*) ist verliebt$/, 'Amor hat jemanden verbunden'],
  [/^(.*) nicht mehr verliebt$/, 'Amor: Verbindung zurückgenommen'],
  [/^(.*) ist verzaubert$/, 'Flötenspieler hat jemanden verzaubert'],
  [/^(.*) nicht mehr verzaubert$/, 'Flötenspieler: Verzauberung zurückgenommen'],
  [/^Heiler schützt (.*)$/, 'Heiler hat jemanden geschützt'],
  [/^Hexe heilt (.*)$/, 'Hexe hat jemanden geheilt'],
  [/^Hexe vergiftet (.*)$/, 'Hexe hat jemanden vergiftet'],
];
export function publicLogText(g, text) {
  const dead = new Set(withPlayerFields(g).players.filter((p) => p.dead).map((p) => p.name));
  for (const [pattern, hidden] of SECRETS) {
    const who = pattern.exec(text)?.[1];
    if (who !== undefined) return dead.has(who) ? text : hidden;
  }
  const revealed = g.callDead ? new Set() : dead;
  for (const { name: role } of assignableRoles(g)) {
    if (text.endsWith(` ist ${role}`)) {
      const who = text.slice(0, -` ist ${role}`.length);
      return revealed.has(who) ? text : `${who}: Karte vergeben`;
    }
    const at = text.indexOf(` (${role}) `);
    if (at > 0 && !revealed.has(text.slice(0, at))) return text.slice(0, at) + text.slice(at + role.length + 3);
  }
  return text;
}
