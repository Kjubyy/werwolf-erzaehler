// Lebendiger Hintergrund: langsamer Szenenzustand aus dem Spielstand (Mondlauf, Wetter, düsteres Dorf,
// Himmel innerhalb der Phase). Rein und ohne Zufall: Neuladen zeigt dasselbe Bild.
// applyLiving() überträgt den Zustand auf die Effekt-Ebene (Düsterwald-Szene) und das SVG-Dorf.
// Liest den Spielstand, schreibt nie etwas zurück.
import { currentStep, roundSteps } from './game.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Kleiner, fester Hash (32 Bit) für Wetter je Runde
export function hash32(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return h >>> 0;
}

// Mondphase als beleuchteter Anteil (1 = Vollmond, 0,5 = Halbmond, klein = Sichel); nimmt je Nacht ab.
export function moonPhaseFor(round, neumond = false) {
  const r = Math.max(1, round | 0);
  const k = Math.max(0.16, 1 - (r - 1) * 0.15);
  return neumond && r >= 3 ? Math.min(k, 0.1) : k;
}

// Mondbahn 0..1: Runde 1 tief rechts, dann jede Nacht ein Stück weiter über den Himmel
export function moonArcFor(round) {
  return clamp((Math.max(1, round | 0) - 1) * 0.14, 0, 1);
}

// Höchstens eine Wetterlage je Runde, etwa jede dritte Runde, nie in der ersten.
export function weatherFor(round, mode = 'standard', seed = '') {
  if ((round | 0) < 2) return null;
  const h = hash32(`${mode}|${seed}|${round}`);
  if (h % 3 !== 0) return null;
  return (h >>> 8) % 2 ? 'nebel' : 'regen';
}

// Wie düster das Dorf ist. Mit Spielerliste zählt der Anteil toter Spieler, sonst der toter Rollen. Tote Rollen ohne
// toten Spieler (Dashboard mitten im Spiel ausgeschaltet) zählen mit Liste als je ein Toter. Bei verdeckten
// Karten (callDead) zählen Rollen nicht: Fenster und Nebel (auch die Tonstufe) verrieten sonst den Tod einer Sonderrolle.
export function gloomFor(game) {
  const players = game?.players ?? [];
  const roles = game?.roles?.length ?? 0;
  const deadRoles = game?.callDead ? [] : (game?.dead ?? []).filter((id) => game.roles?.includes(id));
  if (players.length) {
    const gone = players.filter((p) => p.dead);
    const unlinked = deadRoles.filter((id) => !gone.some((p) => p.role === id));
    return clamp((gone.length + unlinked.length) / players.length, 0, 1);
  }
  return roles ? clamp(deadRoles.length / roles, 0, 1) : 0;
}

// Himmel je Schritt: Nacht von −1 (Abendrot) über 0 (am dunkelsten) bis +1 (erste Dämmerung);
// am Tag langsam Richtung Abend (0 … −0,6).
export function skyShiftFor(game) {
  const list = roundSteps(game);
  const step = list[game.index];
  if (!step) return 0;
  const inPhase = list.filter((s) => s.phase === step.phase);
  const t = inPhase.length > 1 ? inPhase.indexOf(step) / (inPhase.length - 1) : 0.5;
  return step.phase === 'night' ? t * 2 - 1 : -0.6 * t;
}

const CALM = { round: 0, phase: 'night', moonPhase: 1, moonArc: 0.35, weather: null, gloom: 0, skyShift: 0, neumond: false, ended: false };

export function livingState(game) {
  if (!game || !Array.isArray(game.roles)) return { ...CALM };
  const neumond = game.mode === 'neumond';
  const round = Math.max(1, game.round | 0);
  const gloom = gloomFor(game);
  if (game.ended) {
    // Spielende: ruhig, Vollmond hoch am Himmel, kein Wetter
    return { ...CALM, round, neumond, gloom: gloom * 0.5, moonArc: 0.5, ended: true };
  }
  const step = currentStep(game);
  return {
    round,
    phase: step?.phase ?? 'night',
    moonPhase: moonPhaseFor(round, neumond),
    moonArc: moonArcFor(round),
    weather: weatherFor(round, game.mode, (game.roles ?? []).join(',')),
    gloom,
    skyShift: skyShiftFor(game),
    neumond: neumond && round >= 3, // dunklerer Himmel ab der dritten Nacht
    ended: false,
  };
}

// Wie viele der n Fenster im SVG-Dorf erloschen sind
export function windowsOff(gloom, n) {
  return clamp(Math.ceil(clamp(gloom, 0, 1) * n - 1e-6), 0, n);
}

// Reihenfolge, in der die Fenster des SVG-Dorfs erlöschen (fest, über das Dorf verteilt)
const WINDOW_ORDER = [3, 6, 0, 5, 2, 7, 1, 4];

// Mondsichel im SVG-Dorf: Verschiebung des Schattenkreises (Vollmond: ganz daneben)
export function svgMoonCut(phase) {
  const d = 8 + clamp(phase, 0, 1) * 44; // 8 = schmale Sichel, 52 = kein Schatten mehr auf der Scheibe
  const len = Math.hypot(12, 8);
  return [(12 / len) * d, (-8 / len) * d];
}

// Mond im SVG-Dorf entlang der Bahn (viewBox 1200 × 220)
export function svgMoonPos(arc) {
  const a = clamp(arc, 0, 1);
  return [900 - a * 560, 118 - Math.sin(a * Math.PI) * 14]; // flach: auf breiten Bildschirmen ist oben wenig Himmel zu sehen
}

const last = new WeakMap(); // pro Horizont-Element: zuletzt angewandter Zustand (billig bei jedem Rendern)

export function applyLiving(state, fx) {
  if (!state) return;
  fx?.setLiving?.(state);
  if (typeof document === 'undefined') return;
  const hz = document.getElementById('horizon');
  if (!hz) return;
  const key = [state.moonPhase, state.moonArc, state.weather, state.gloom.toFixed(3), state.skyShift.toFixed(3), state.neumond].join('|');
  if (last.get(hz) === key) return;
  last.set(hz, key);
  hz.style.setProperty('--gloom', state.gloom.toFixed(3));
  hz.style.setProperty('--dusk', Math.max(0, -state.skyShift).toFixed(3));
  hz.style.setProperty('--dawnish', Math.max(0, state.skyShift).toFixed(3));
  hz.classList.toggle('nebel', state.weather === 'nebel');
  hz.classList.toggle('regen', state.weather === 'regen');
  hz.classList.toggle('neumond', !!state.neumond);
  const wins = [...hz.querySelectorAll('.windows rect')];
  const off = new Set(WINDOW_ORDER.filter((i) => i < wins.length).slice(0, windowsOff(state.gloom, wins.length)));
  wins.forEach((r, i) => r.classList.toggle('out', off.has(i)));
  const cut = hz.querySelector('.moon-cut');
  if (cut) { const [dx, dy] = svgMoonCut(state.moonPhase); cut.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`; }
  const moon = hz.querySelector('.moon-path');
  if (moon) { const [x, y] = svgMoonPos(state.moonArc); moon.style.transform = `translate(${(x - 800).toFixed(1)}px, ${(y - 112).toFixed(1)}px)`; }
}
