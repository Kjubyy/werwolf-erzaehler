// Erzeugt die Schrittliste einer Runde (Nacht + Tag) aus Modus, gewählten Rollen, Runde und toten Rollen.
// Reihenfolge der Nacht laut Neumond-Anleitung S. 30. Regeln und Quellen: docs/regeln.md
import { rolesForMode } from './roles.js';

// cue: kurzer Hinweis für den Erzähler (eigene Worte, abschaltbar im Menü).
export const NIGHT = [
  { id: 'nacht', label: 'Nacht beginnt', art: 'nacht', cue: 'Alle schließen die Augen.', when: () => true },
  { id: 'dieb', label: 'Dieb', art: 'dieb', cue: 'Der Dieb darf seine Karte gegen eine der zwei übrigen tauschen. Sind beide Werwölfe, muss er tauschen.', when: (c) => c.round === 1 && c.has('dieb') },
  { id: 'amor', label: 'Amor', art: 'amor', cue: 'Amor zeigt auf zwei Spieler, die sich verlieben. Er darf sich selbst wählen.', when: (c) => c.round === 1 && c.has('amor') },
  { id: 'liebende', label: 'Liebende', art: 'liebende', cue: 'Die Verliebten erkennen sich und schließen die Augen wieder.', when: (c) => c.round === 1 && c.has('amor') },
  { id: 'heiler', label: 'Heiler', art: 'heiler', cue: (c) => `Der Heiler zeigt, wen er heute Nacht schützt. Sich selbst ist erlaubt, nicht zweimal hintereinander dieselbe Person.${c.has('maedchen') ? ' Das Mädchen schützt er nicht.' : ''}`, when: (c) => c.alive('heiler') },
  { id: 'seherin', label: 'Seherin', art: 'seherin', cue: 'Die Seherin zeigt auf einen Spieler und sieht seine Karte.', when: (c) => c.alive('seherin') },
  { id: 'werwolf', label: 'Werwölfe', art: 'werwolf', cue: (c) => `Die Werwölfe einigen sich leise auf ein Opfer.${c.has('maedchen') ? ' Das Mädchen darf blinzeln.' : ''}`, when: () => true },
  { id: 'hexe', label: 'Hexe', art: 'hexe', cue: 'Zeig der Hexe das Opfer. Sie darf heilen und/oder vergiften: je ein Trank pro Spiel, beide auch in derselben Nacht.', when: (c) => c.alive('hexe') },
  { id: 'floetenspieler', label: 'Flötenspieler', art: 'floete', cue: 'Der Flötenspieler verzaubert zwei Spieler.', when: (c) => c.alive('floetenspieler') },
  { id: 'verzauberte', label: 'Verzauberte', art: 'verzauberte', cue: 'Alle Verzauberten öffnen kurz die Augen und erkennen sich.', when: (c) => c.alive('floetenspieler') },
];

// Sonderfälle am Ende des Tages: ein gemeinsamer Schritt, Sound nur bei Bedarf.
export const CASES = [
  { id: 'jaeger', label: 'Jäger schießt', art: 'jaeger', hint: 'falls das Dorf den Jäger verurteilt hat. Er schießt sofort' },
  { id: 'suendenbock', label: 'Sündenbock', art: 'suendenbock', hint: 'bei Stimmengleichstand. Er bestimmt, wer morgen abstimmen darf' },
  { id: 'dorfdepp', label: 'Dorfdepp aufgedeckt', art: 'dorfdepp', hint: 'falls das Dorf ihn verurteilt hat. Begnadigt, ohne Stimme, keine neue Abstimmung. War er Bürgermeister, ist er es nicht mehr' },
  { id: 'alter', label: 'Der Alte stirbt', art: 'alter', hint: 'falls Dorf, Hexe oder Jäger ihn getötet haben. Alle verlieren ihre Fähigkeiten' },
];

export const DAY = [
  { id: 'morgen', label: 'Morgen', art: 'morgen', cue: 'Alle öffnen die Augen.', when: () => true },
  {
    id: 'opfer', label: 'Opfer verkünden', art: 'opfer', when: () => true,
    cue: (c) => [
      'Nenne die Opfer von Werwölfen und Hexe, ihre Karten werden aufgedeckt.',
      c.has('amor') ? 'Ein Verliebter stirbt: Der andere stirbt mit.' : '',
      c.has('hauptmann') ? 'Der Bürgermeister stirbt: Er ernennt einen Nachfolger.' : '',
    ].filter(Boolean).join(' '),
    // Basisspiel S. 15: Ist der Jäger ein Opfer, schießt er sofort.
    // Neumond S. 25: Tötet der Gifttrank oder der Jäger-Schuss den Alten, verlieren alle ihre Fähigkeiten.
    cases: [
      { id: 'jaeger', hint: 'falls der Jäger ein Opfer ist. Er schießt sofort' },
      { id: 'alter', hint: 'falls Hexe oder Jäger ihn getötet haben. Alle verlieren ihre Fähigkeiten' },
    ],
  },
  {
    // Neumond S. 21: an jedem Morgen außer dem ersten (für Einsteiger jeden 2. oder 3.). gate: Weiter erst nach Bestätigung.
    id: 'ereignis', label: 'Ereignis ziehen', art: 'ereignis', gate: true,
    cue: 'Der zuletzt ausgeschiedene Spieler zieht die oberste Ereigniskarte und liest sie laut vor.',
    when: (c) => c.neumond && c.round >= 2 && (c.round - 2) % c.eventEvery === 0,
  },
  { id: 'hauptmann', label: 'Bürgermeister-Wahl', art: 'buergermeister', cue: 'Das Dorf wählt einen Bürgermeister. Seine Stimme zählt doppelt.', when: (c) => c.round === 1 && c.has('hauptmann') },
  {
    id: 'abstimmung', label: 'Diskussion & Abstimmung', art: 'abstimmung', when: () => true,
    // Basisspiel S. 17, Neumond S. 26: Gleichstand
    cue: (c) => [
      `Das Dorf diskutiert und stimmt ab, wer stirbt. Gleichstand: ${
        c.living('suendenbock') ? 'Der Sündenbock stirbt.'
          : c.has('hauptmann') ? 'Die Stimme des Bürgermeisters entscheidet, sonst neu abstimmen. Wieder Gleichstand: Niemand stirbt.'
            : 'Neu abstimmen. Wieder Gleichstand: Niemand stirbt.'}`,
      // Neumond S. 26: Vorrecht des Sündenbocks am Tag nach seinem Tod
      c.round >= 2 && c.diedIn('suendenbock') === c.round - 1
        ? 'Starb der Sündenbock gestern bei Gleichstand, stimmen heute nur die von ihm Bestimmten ab. Wurde der einzige Bestimmte gefressen, entfällt die Abstimmung.' : '',
      // Basisspiel S. 6, 8: auch bei der Abstimmung
      c.has('amor') ? 'Stirbt ein Verliebter, stirbt der andere mit.' : '',
      c.has('hauptmann') ? 'Stirbt der Bürgermeister, ernennt er einen Nachfolger.' : '',
    ].filter(Boolean).join(' '),
  },
  {
    id: 'sonderfaelle', label: 'Was ist heute passiert?', art: 'glocke', optional: true,
    cue: 'Spiel nur die Sounds der Fälle, die wirklich passiert sind.',
    when: (c) => CASES.some((x) => c.needsCase(x.id)),
  },
];

const WINNERS = [
  { id: 'dorf', label: 'Dorf gewinnt', art: 'dorf', sound: 'sieg-dorf' },
  { id: 'werwoelfe', label: 'Werwölfe gewinnen', art: 'werwolf-sieg', sound: 'sieg-werwoelfe' },
  { id: 'verliebte', label: 'Verliebte gewinnen', art: 'liebende', sound: 'sieg-verliebte', needs: 'amor' },
  { id: 'floete', label: 'Flötenspieler gewinnt', art: 'floete', sound: 'sieg-floete', neumond: true, needs: 'floetenspieler' },
];

// Schritte mit mehreren Sound-Varianten (eine wird zufällig gewählt).
// Wiederkehrende Schritte haben 2–3 Fassungen, damit Runde 4 nicht klingt wie Runde 1 (nie zweimal dieselbe hintereinander).
export const VARIANTS = {
  jaeger: ['jaeger', 'jaeger-2'], // Gewehrschuss oder Bogen
  nacht: ['nacht', 'nacht-2', 'nacht-3'], // Wind und Wolf · Gewitter und Fledermäuse · Grillen und Rudel
  morgen: ['morgen', 'morgen-2', 'morgen-3'], // Hahn · Rotkehlchen und Dorfglocken · Hühnerhof
  werwolf: ['werwolf', 'werwolf-2', 'werwolf-3'], // Heulen · Herzschlag und Rudel · Knurren im Kreis
  seherin: ['seherin', 'seherin-2'],
  hexe: ['hexe', 'hexe-2'],
  heiler: ['heiler', 'heiler-2'],
  opfer: ['opfer', 'opfer-2'],
  abstimmung: ['abstimmung', 'abstimmung-2'],
  floetenspieler: ['floetenspieler', 'floetenspieler-2'],
  verzauberte: ['verzauberte', 'verzauberte-2'],
};

// Spannungs-Betten: leise Schleifen, die während eines Schritts über der Atmo liegen.
export const BEDS = {
  werwolf: 'bett-wolf',
  abstimmung: 'bett-dorf',
};

// Zufällige Einzel-Ereignisse je Phase, damit die Atmo nicht nach Schleife klingt.
// Doppelte Einträge wiegen schwerer: Eulen bleiben das häufigste Nacht-Geräusch.
export const AMBIENT_EVENTS = {
  night: ['ev-eule-1', 'ev-eule-2', 'ev-eule-nah-1', 'ev-eule-nah-2', 'ev-eule-fern-1', 'ev-eule-fern-2',
    'ev-eule-nah-1', 'ev-eule-nah-2', 'ev-eule-fern-1',
    'ev-unterholz-1', 'ev-unterholz-2', 'ev-unterholz-3', 'ev-fuchs', 'ev-wolf-fern', 'ev-rudel-fern', 'ev-hund-fern',
    'ev-wind', 'ev-donner', 'ev-donner-2', 'ev-fledermaus', 'ev-reh', 'ev-frosch'],
  day: ['ev-kraehe', 'ev-huhn', 'ev-kuh', 'ev-pferd', 'ev-hahn-fern', 'ev-hund-fern',
    'ev-rotkehlchen', 'ev-amsel-warn', 'ev-taube', 'ev-ziege', 'ev-schaf', 'ev-katze', 'ev-bussard'],
};

// Dauer-Schichten je Phase: Haupt-Atmo plus Natur-Schichten (level relativ, swell = träge Wind-Wellen).
// Die Schicht-Dateien sind mono und werden auf beide Kanäle kopiert (+3 dB): Pegel deshalb × 0,707.
export const AMBIENT_LAYERS = {
  night: { atmo: 'atmo-nacht', layers: [{ name: 'atmo-grillen', level: 0.99 }, { name: 'atmo-baeume', level: 0.71, swell: true }] },
  day: { atmo: 'atmo-tag', layers: [{ name: 'atmo-baeume', level: 0.32, swell: true }, { name: 'atmo-bach', level: 0.64 }] },
};

export const soundFor = (id) => VARIANTS[id] ?? id;

export const SOUND_NAMES = [...new Set([
  ...NIGHT.map((d) => d.id),
  ...DAY.filter((d) => !d.optional).map((d) => d.id),
  ...CASES.map((d) => d.id),
  ...Object.values(VARIANTS).flat(),
  ...Object.values(BEDS),
  ...Object.values(AMBIENT_EVENTS).flat(),
  ...WINNERS.map((w) => w.sound),
  ...Object.values(AMBIENT_LAYERS).flatMap((p) => [p.atmo, ...p.layers.map((l) => l.name)]),
])];

// callDead (Hausregel): Karten bleiben verdeckt, tote Rollen werden zum Schein weiter aufgerufen.
// alive = wird aufgerufen; living = lebt wirklich (für Sonderfälle wie den Jäger-Schuss).
// diedIn: Runde des Todes (0 = früher, unbekannt); needsCase: Fall-Knopf zeigen, solange die Rolle lebt
// oder in dieser Runde gestorben ist (beim Zurückblättern auch, wenn sie erst später starb).
function context({ mode, roles = [], round = 1, dead = [], deadAt = {}, eventEvery = 1, callDead = false }) {
  const allowed = new Set(rolesForMode(mode).map((r) => r.id));
  const has = (id) => allowed.has(id) && roles.includes(id);
  const isDead = (id) => dead.includes(id);
  const diedIn = (id) => (isDead(id) ? (Number.isInteger(deadAt?.[id]) ? deadAt[id] : 0) : null);
  const living = (id) => has(id) && !isDead(id);
  return { neumond: mode === 'neumond', round, eventEvery, has, isDead, diedIn, living,
    alive: (id) => has(id) && (callDead || !isDead(id)),
    needsCase: (id) => living(id) || (has(id) && isDead(id) && diedIn(id) >= round) };
}

const caseItem = (c, hint) => ({ id: c.id, label: c.label, art: c.art, hint: hint ?? c.hint, sound: soundFor(c.id) });

function pick(defs, phase, c) {
  return defs
    .filter((d) => d.when(c))
    .map(({ id, label, art, optional, cue, gate, cases }) => ({
      id, label, art, phase, optional: !!optional, gate: !!gate,
      cue: (typeof cue === 'function' ? cue(c) : cue) ?? '',
      sound: optional ? null : soundFor(id),
      bed: BEDS[id] ?? null,
      // nur mit Hausregel sichtbar: Rolle wird zum Schein aufgerufen. Werwölfe nie (die Gruppe wacht immer auf),
      // Verzauberte, sobald der Flötenspieler tot ist.
      dead: phase === 'night' && id !== 'werwolf' && (c.isDead(id) || (id === 'verzauberte' && c.isDead('floetenspieler'))),
      // Fall-Knöpfe: im Sonderfall-Schritt alle lebenden Fälle, sonst die am Schritt genannten
      cases: optional
        ? CASES.filter((x) => c.needsCase(x.id)).map((x) => caseItem(x))
        : (cases ?? []).filter((x) => c.needsCase(x.id)).map((x) => caseItem(CASES.find((k) => k.id === x.id), x.hint)),
    }));
}

export function buildRound(cfg) {
  const c = context(cfg);
  return [...pick(NIGHT, 'night', c), ...pick(DAY, 'day', c)];
}

// roles: nur Sieger anbieten, die mit diesen Rollen möglich sind (ohne Amor keine Verliebten).
// Ohne roles alle der Spielart, damit gespeicherte Spiele mit jedem Sieger gültig bleiben (storage.js).
export function winnersFor(mode, roles = null) {
  return WINNERS
    .filter((w) => (!w.neumond || mode === 'neumond') && (!roles || !w.needs || roles.includes(w.needs)))
    .map(({ neumond, needs, ...w }) => w);
}
