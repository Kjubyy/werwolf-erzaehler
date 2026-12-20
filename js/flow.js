// Erzeugt die Schrittliste einer Runde (Nacht + Tag) aus Modus, gewählten Rollen, Runde und toten Rollen.
// Reihenfolge der Nacht laut Neumond-Anleitung S. 30. Regeln und Quellen: docs/regeln.md
import { rolesForMode } from './roles.js';

// cue: kurzer Hinweis für den Erzähler (eigene Worte, abschaltbar im Menü).
export const NIGHT = [
  { id: 'nacht', label: 'Nacht beginnt', art: 'nacht', cue: 'Alle schließen die Augen.', when: () => true },
  { id: 'dieb', label: 'Dieb', art: 'dieb', cue: 'Der Dieb darf seine Karte gegen eine übrige tauschen.', when: (c) => c.round === 1 && c.has('dieb') },
  { id: 'amor', label: 'Amor', art: 'amor', cue: 'Amor zeigt auf zwei Spieler, die sich verlieben.', when: (c) => c.round === 1 && c.has('amor') },
  { id: 'liebende', label: 'Liebende', art: 'liebende', cue: 'Die Verliebten erkennen sich und schließen die Augen wieder.', when: (c) => c.round === 1 && c.has('amor') },
  { id: 'heiler', label: 'Heiler', art: 'heiler', cue: 'Der Heiler zeigt, wen er heute Nacht schützt. Sich selbst ist erlaubt, nicht zweimal hintereinander dieselbe Person.', when: (c) => c.alive('heiler') },
  { id: 'seherin', label: 'Seherin', art: 'seherin', cue: 'Die Seherin zeigt auf einen Spieler und sieht seine Karte.', when: (c) => c.alive('seherin') },
  { id: 'werwolf', label: 'Werwölfe', art: 'werwolf', cue: 'Die Werwölfe einigen sich leise auf ein Opfer.', when: () => true },
  { id: 'hexe', label: 'Hexe', art: 'hexe', cue: 'Zeig der Hexe das Opfer. Sie darf heilen oder vergiften.', when: (c) => c.alive('hexe') },
  { id: 'floetenspieler', label: 'Flötenspieler', art: 'floete', cue: 'Der Flötenspieler verzaubert zwei Spieler.', when: (c) => c.alive('floetenspieler') },
  { id: 'verzauberte', label: 'Verzauberte', art: 'verzauberte', cue: 'Alle Verzauberten öffnen kurz die Augen und erkennen sich.', when: (c) => c.alive('floetenspieler') },
];

// Sonderfälle am Ende des Tages: ein gemeinsamer Schritt, Sound nur bei Bedarf.
export const CASES = [
  { id: 'jaeger', label: 'Jäger schießt', art: 'jaeger', hint: 'falls der Jäger gestorben ist' },
  { id: 'suendenbock', label: 'Sündenbock', art: 'suendenbock', hint: 'bei Stimmengleichstand. Er bestimmt, wer morgen abstimmen darf' },
  { id: 'dorfdepp', label: 'Dorfdepp aufgedeckt', art: 'dorfdepp', hint: 'falls das Dorf ihn verurteilt hat. Begnadigt, ohne Stimme, keine neue Abstimmung' },
  { id: 'alter', label: 'Der Alte stirbt', art: 'alter', hint: 'falls Dorf, Hexe oder Jäger ihn getötet haben. Alle verlieren ihre Fähigkeiten' },
];

export const DAY = [
  { id: 'morgen', label: 'Morgen', art: 'morgen', cue: 'Alle öffnen die Augen.', when: () => true },
  { id: 'opfer', label: 'Opfer verkünden', art: 'opfer', cue: 'Sag, wer in der Nacht gestorben ist. Die Karte wird aufgedeckt.', when: () => true },
  { id: 'ereignis', label: 'Ereignis ziehen', art: 'ereignis', cue: 'Der zuletzt ausgeschiedene Spieler zieht die oberste Ereigniskarte und liest sie laut vor.', when: (c) => c.neumond && c.round >= 2 },
  { id: 'hauptmann', label: 'Bürgermeister-Wahl', art: 'buergermeister', cue: 'Das Dorf wählt einen Bürgermeister. Seine Stimme zählt doppelt.', when: (c) => c.round === 1 && c.has('hauptmann') },
  { id: 'abstimmung', label: 'Diskussion & Abstimmung', art: 'abstimmung', cue: 'Das Dorf diskutiert und stimmt ab, wer sterben soll.', when: () => true },
  {
    id: 'sonderfaelle', label: 'Was ist heute passiert?', art: 'glocke', optional: true,
    cue: 'Spiel nur die Sounds der Fälle, die wirklich passiert sind.',
    when: (c) => CASES.some((x) => c.alive(x.id)),
  },
];

const WINNERS = [
  { id: 'dorf', label: 'Dorf gewinnt', art: 'dorf', sound: 'sieg-dorf' },
  { id: 'werwoelfe', label: 'Werwölfe gewinnen', art: 'werwolf-sieg', sound: 'sieg-werwoelfe' },
  { id: 'verliebte', label: 'Verliebte gewinnen', art: 'liebende', sound: 'sieg-dorf' },
  { id: 'floete', label: 'Flötenspieler gewinnt', art: 'floete', sound: 'floetenspieler', neumond: true },
];

// Schritte mit mehreren Sound-Varianten (eine wird zufällig gewählt).
export const VARIANTS = {
  jaeger: ['jaeger', 'jaeger-2'], // Gewehrschuss oder Bogen
};

// Spannungs-Betten: leise Schleifen, die während eines Schritts über der Atmo liegen.
export const BEDS = {
  werwolf: 'bett-wolf',
  abstimmung: 'bett-dorf',
};

// Zufällige Einzel-Ereignisse je Phase, damit die Atmo nicht nach Schleife klingt.
export const AMBIENT_EVENTS = {
  night: ['ev-eule-1', 'ev-eule-2', 'ev-wolf-fern', 'ev-hund-fern', 'ev-wind', 'ev-donner'],
  day: ['ev-kraehe', 'ev-huhn', 'ev-kuh', 'ev-pferd', 'ev-hahn-fern', 'ev-hund-fern'],
};

export const soundFor = (id) => VARIANTS[id] ?? id;

export const SOUND_NAMES = [...new Set([
  ...NIGHT.map((d) => d.id),
  ...DAY.filter((d) => !d.optional).map((d) => d.id),
  ...CASES.map((d) => d.id),
  ...Object.values(VARIANTS).flat(),
  ...Object.values(BEDS),
  ...Object.values(AMBIENT_EVENTS).flat(),
  'sieg-dorf',
  'sieg-werwoelfe',
  'atmo-nacht',
  'atmo-tag',
])];

function context({ mode, roles = [], round = 1, dead = [] }) {
  const allowed = new Set(rolesForMode(mode).map((r) => r.id));
  const has = (id) => allowed.has(id) && roles.includes(id);
  return { neumond: mode === 'neumond', round, has, alive: (id) => has(id) && !dead.includes(id) };
}

function pick(defs, phase, c) {
  return defs
    .filter((d) => d.when(c))
    .map(({ id, label, art, optional, cue }) => ({
      id, label, art, phase, cue: cue ?? '', optional: !!optional,
      sound: optional ? null : soundFor(id),
      bed: BEDS[id] ?? null,
      cases: optional ? CASES.filter((x) => c.alive(x.id)).map(({ id: cid, label: l, art: a, hint }) => ({ id: cid, label: l, art: a, hint, sound: soundFor(cid) })) : [],
    }));
}

export function buildRound(cfg) {
  const c = context(cfg);
  return [...pick(NIGHT, 'night', c), ...pick(DAY, 'day', c)];
}

export function winnersFor(mode) {
  return WINNERS.filter((w) => !w.neumond || mode === 'neumond').map(({ neumond, ...w }) => w);
}
