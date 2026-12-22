// Klangbild je Spielschritt: Szene, Steigerungsstufe 0–3, Atmo-Schichten, Ereignisse, Musik-Stems.
// Rein (ohne DOM, ohne Audio): app.js reicht das Ergebnis an audio.scene() weiter.
// Geheimhaltung: Die Stufe hängt nur an der Runde und an den öffentlich bekannten Toten, nie an verdecktem Wissen.
import { soundFor, bedFor, MUSIC, AMBIENT_EVENTS, AMBIENT_LAYERS, NIGHT_EXTRA, RAIN } from './flow.js';
import { gloomFor, livingState } from './living.js';
import { peekNext, roundSteps } from './game.js';
import { PHASE_FADE } from './audio.js';

const dB = (x) => 10 ** (x / 20);
export const NIGHT_GAP = [[6, 18], [5, 15], [5, 14], [4, 12]]; // Abstand der Nacht-Ereignisse je Stufe (s)
const DAY_GAP = [9, 26];
const RARE_GAP = [20, 50];
const PREDATOR = ['ev-wolf-fern', 'ev-rudel-fern', 'ev-unterholz-1', 'ev-unterholz-2', 'ev-unterholz-3'];

// Stems je Stufe (Faktor; die Dateien haben alle −24 LUFS, den Gesamtpegel setzt MUSIC_LEVEL in audio.js).
// Nacht: Bordun, + Puls −6 dB, + Dissonanz −6 dB, + Trommel −6 dB. Der Grund-Stem steht vorn (siehe MusicPlayer.play).
const NIGHT_STEMS = [
  { 'mus-nacht-0': 1 },
  { 'mus-nacht-0': 1, 'mus-nacht-1': dB(-6) },
  { 'mus-nacht-0': 1, 'mus-nacht-1': dB(-6), 'mus-nacht-2': dB(-6) },
  { 'mus-nacht-0': 1, 'mus-nacht-1': dB(-6), 'mus-nacht-2': dB(-6), 'mus-nacht-3': dB(-6) },
];
// Spannung: Ostinato, + Trommel −8 dB, Trommel −4 / Hoch −10 dB, alles.
const TENSION_STEMS = [
  { 'mus-spannung-0': 1 },
  { 'mus-spannung-0': 1, 'mus-spannung-1': dB(-8) },
  { 'mus-spannung-0': 1, 'mus-spannung-1': dB(-4), 'mus-spannung-2': dB(-10) },
  { 'mus-spannung-0': 1, 'mus-spannung-1': dB(-2), 'mus-spannung-2': dB(-4) },
];

// Ohne Spielerliste zählt game.dead nur Rollenarten: Bei verdeckten Karten (callDead) verriete die Stufe sonst, dass eine
// Sonderrolle gestorben ist. „Nur noch drei leben“ gibt es deshalb nur mit Spielerliste.
export function tierFor(game) {
  if (!game) return 0;
  const round = Math.max(1, game.round | 0);
  let tier = Math.min(3, round - 1);
  const players = game.players ?? [];
  const dead = players.filter((p) => p.dead).length;
  const gloom = players.length ? dead / players.length : game.callDead ? 0 : gloomFor(game);
  if (gloom >= 0.5) tier = Math.max(tier, 2);
  if (gloom >= 0.75 || (dead > 0 && players.length - dead <= 3)) tier = 3;
  return tier;
}

export function sceneFor(step, ended = false) {
  if (ended || !step) return 'end';
  if (step.phase === 'night') return step.id === 'werwolf' ? 'night.predator' : 'night';
  if (step.id === 'morgen') return 'dawn';
  if (step.id === 'opfer') return 'day.grave';
  if (step.id === 'abstimmung') return 'tension';
  if (step.optional) return 'tension.after';
  return 'day.uneasy';
}

const scale = (stems, f) => Object.fromEntries(Object.entries(stems).map(([k, v]) => [k, v * f]));
const music = (set, stems, delay = 0) => ({ set, bar: MUSIC[set].bar, stems, delay });

export const END = {
  scene: 'end', tier: 0, fade: 4, atmo: null, atmoLevel: 1, layers: [], bed: null,
  events: { list: [], gap: DAY_GAP }, music: null, accents: [], lowpass: null, stinger: null,
};

export function soundscape({ game, step, living = {} }) {
  const scene = sceneFor(step, !!game?.ended);
  if (scene === 'end') return { ...END };
  const tier = tierFor(game);
  const phase = step.phase;
  const amb = AMBIENT_LAYERS[phase];
  const rain = living.weather === 'regen';
  let layers = amb.layers.map((l) => ({ ...l }));
  let events = { list: AMBIENT_EVENTS[phase], gap: DAY_GAP };
  let m = null;
  let atmoLevel = 1;
  if (phase === 'night') {
    events = { list: [...AMBIENT_EVENTS.night, ...NIGHT_EXTRA.slice(0, tier + 1).flat()], gap: NIGHT_GAP[tier] };
    m = music('nacht', NIGHT_STEMS[tier]);
    if (scene === 'night.predator') {
      layers = layers.map((l) => (l.name === 'atmo-grillen' ? { ...l, level: l.level * 0.25 } : l)); // Grillen verstummen
      events = { list: PREDATOR, gap: NIGHT_GAP[tier] };
      m = music('nacht', scale(NIGHT_STEMS[tier], dB(-4)));
    }
  } else if (scene === 'dawn') {
    m = music('tag-hell', { 'mus-tag-hell': dB(1.5) }, 5); // Stem mit Pausen: etwas anheben
  } else if (scene === 'day.grave') {
    atmoLevel = dB(-3);
    events = { list: [], gap: DAY_GAP };
  } else if (scene === 'day.uneasy') {
    m = music('tag-unruhig', { 'mus-tag-unruhig': 1 });
  } else {
    // Abstimmung: Abend kommt, Vögel leiser, erste Grillen
    const after = scene === 'tension.after' ? dB(-3) : 1;
    layers = [...layers.map((l) => ({ ...l, level: l.level * dB(-4) })), { name: 'atmo-grillen', level: dB(-12) }];
    events = { list: AMBIENT_EVENTS.day, gap: RARE_GAP };
    m = music('spannung', scale(TENSION_STEMS[tier], after));
  }
  if (rain) {
    layers = [...layers, { name: RAIN, level: 0.71 }]; // mono wie die anderen Schichten: × 0,707
    if (phase === 'night') events = { ...events, list: [...events.list, 'ev-donner', 'ev-donner-2'] };
  }
  return {
    scene,
    tier,
    fade: PHASE_FADE[phase],
    atmo: amb.atmo,
    atmoLevel,
    layers,
    bed: bedFor(step.id, tier),
    events,
    music: m,
    accents: m ? MUSIC[m.set].accents : [],
    lowpass: living.weather === 'nebel' ? 1800 : null,
    stinger: step.optional || !step.sound ? null : soundFor(step.id, tier),
  };
}

// Alle Dateien eines Klangbilds, die vorab geladen werden sollen (Stinger kann eine Liste von Fassungen sein).
export const soundsOf = (s) => [s.stinger, s.bed, s.atmo, ...s.layers.map((l) => l.name), ...Object.keys(s.music?.stems ?? {})];

// Sounds des nächsten Schritts. Am Rundenwechsel gelten Stufe und Wetter der nächsten Runde,
// sonst würde eine andere Fassungs-Liste vorgeladen als gespielt.
export function upcomingSounds(game) {
  const step = peekNext(game);
  const ahead = game.index + 1 < roundSteps(game).length ? { ...game, index: game.index + 1 } : { ...game, round: game.round + 1, index: 0 };
  return soundsOf(soundscape({ game: ahead, step, living: livingState(ahead) }));
}
