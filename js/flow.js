// Erzeugt die Schrittliste einer Runde (Nacht + Tag) aus Modus, gewählten Rollen, Runde und toten Rollen.
// Reihenfolge der Nacht laut Neumond-Anleitung S. 30.
import { rolesForMode } from './roles.js';

const NIGHT = [
  { id: 'nacht', label: 'Nacht beginnt', icon: '🌙', when: () => true },
  { id: 'dieb', label: 'Dieb', icon: '🃏', when: (c) => c.round === 1 && c.has('dieb') },
  { id: 'amor', label: 'Amor', icon: '💘', when: (c) => c.round === 1 && c.has('amor') },
  { id: 'liebende', label: 'Liebende', icon: '💑', when: (c) => c.round === 1 && c.has('amor') },
  { id: 'heiler', label: 'Heiler', icon: '🩺', when: (c) => c.alive('heiler') },
  { id: 'seherin', label: 'Seherin', icon: '🔮', when: (c) => c.alive('seherin') },
  { id: 'werwolf', label: 'Werwölfe', icon: '🐺', when: () => true },
  { id: 'hexe', label: 'Hexe', icon: '🧪', when: (c) => c.alive('hexe') },
  { id: 'floetenspieler', label: 'Flötenspieler', icon: '🎶', when: (c) => c.alive('floetenspieler') },
  { id: 'verzauberte', label: 'Verzauberte', icon: '✨', when: (c) => c.alive('floetenspieler') },
];

const DAY = [
  { id: 'morgen', label: 'Morgen', icon: '🌅', when: () => true },
  { id: 'opfer', label: 'Opfer verkünden', icon: '💀', when: () => true },
  { id: 'ereignis', label: 'Ereignis ziehen', icon: '🌑', when: (c) => c.neumond && c.round >= 2 },
  { id: 'hauptmann', label: 'Bürgermeister-Wahl', icon: '🎩', when: (c) => c.round === 1 && c.has('hauptmann') },
  { id: 'abstimmung', label: 'Diskussion & Abstimmung', icon: '⚖️', when: () => true },
  { id: 'jaeger', label: 'Jäger schießt', icon: '🏹', optional: true, hint: 'Nur falls der Jäger gestorben ist', when: (c) => c.alive('jaeger') },
  { id: 'suendenbock', label: 'Sündenbock', icon: '🐐', optional: true, hint: 'Nur bei Stimmengleichstand', when: (c) => c.alive('suendenbock') },
  { id: 'dorfdepp', label: 'Dorfdepp aufgedeckt', icon: '🤪', optional: true, hint: 'Nur falls der Dorfdepp verurteilt wurde', when: (c) => c.alive('dorfdepp') },
  { id: 'alter', label: 'Der Alte', icon: '👴', optional: true, hint: 'Nur falls der Alte angegriffen wurde', when: (c) => c.alive('alter') },
];

const WINNERS = [
  { id: 'dorf', label: 'Dorf gewinnt', icon: '🏠', sound: 'sieg-dorf' },
  { id: 'werwoelfe', label: 'Werwölfe gewinnen', icon: '🐺', sound: 'sieg-werwoelfe' },
  { id: 'verliebte', label: 'Verliebte gewinnen', icon: '💑', sound: 'sieg-dorf' },
  { id: 'floete', label: 'Flötenspieler gewinnt', icon: '🎶', sound: 'floetenspieler', neumond: true },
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
  ...DAY.map((d) => d.id),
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
    .map(({ id, label, icon, optional, hint }) => ({ id, label, icon, phase, optional: !!optional, hint: hint ?? '', sound: soundFor(id), bed: BEDS[id] ?? null }));
}

export function buildRound(cfg) {
  const c = context(cfg);
  return [...pick(NIGHT, 'night', c), ...pick(DAY, 'day', c)];
}

export function winnersFor(mode) {
  return WINNERS.filter((w) => !w.neumond || mode === 'neumond').map(({ neumond, ...w }) => w);
}
