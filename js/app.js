// Verbindet Oberfläche, Spielzustand und Audio.
import { rolesForMode } from './roles.js';
import { winnersFor, soundFor, AMBIENT_EVENTS, AMBIENT_LAYERS } from './flow.js';
import { soundscape, soundsOf, upcomingSounds } from './soundscape.js';
import {
  createGame, currentStep, next, prev, setDead, endGame,
  resumeGame, canPrev, progress, roundSteps,
  canNext, confirmEvent, endEvent, eventList, setCallDead, roleSealed,
} from './game.js';
import { SoundBoard, LEVELS, DEFAULT_LEVELS, TEST_TONE, DEFAULT_VOLUME, VOLUME_CURVE, storedVolume } from './audio.js';
import { FxLayer, QUALITIES } from './fx.js';
import { snapshot, fxEvents } from './fxevents.js';
import { livingState, applyLiving } from './living.js';
import { setPlayers, withPlayerFields } from './players.js';
import { initDashboard, sealChip } from './dashboard.js';
import { parseGame, serializeGame, isNewerGame, writeStored } from './storage.js';
import { TitleScene } from './title-scene.js';
import { initControls } from './controls.js';
import { VERSION, renderChangelog } from './version.js';
import { guardSlider } from './slider-guard.js';
import { createChronicle, enterStep, leaveApp, returnApp, recordChanges, deathPhase, deathText, finish, summarize, formatDuration } from './chronicle.js';

const KEY = 'werwolf-game';
const SETUP_KEY = 'werwolf-setup';
const $ = (id) => document.getElementById(id);
const audio = new SoundBoard('sounds/');
if (new URLSearchParams(location.search).has('audiolog')) window.__audio = audio; // Messung im Browser (tests/e2e/audio.cjs)
// Effekte: lesen nur abgeleitete Ereignisse, entscheiden nie über den Spielverlauf
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
// Ohne gespeicherte Wahl: bei „Bewegung reduzieren“ sparsam starten, sonst voll
function defaultFx() { return reducedMotion.matches ? 'sparsam' : 'voll'; }
// ?fxspeed=0.25 zeigt die Effekte zur Prüfung in Zeitlupe
const fxSpeed = Number(new URLSearchParams(location.search).get('fxspeed')) || 1;
const fx = new FxLayer({ reduced: reducedMotion.matches, speed: Math.min(1, Math.max(0.05, fxSpeed)) });
if (fxSpeed !== 1) window.fxDebug = fx; // nur in der Zeitlupe-Prüfung
let fxPrev = null; // zuletzt an die Effekte gemeldeter Zustand

let mode = 'standard';
let chosenByMode = {}; // gemerkte Rollenwahl je Spielart
let showCues = true; // Erzähler-Tipps unter jedem Schritt
let started = false; // schon einmal ein Spiel gestartet: Schnellstart anbieten
let callDead = false; // Hausregel für neue Spiele: tote Rollen trotzdem aufrufen
let eventEvery = 1; // Ereigniskarte jeden (1), jeden 2. oder 3. Morgen
let game = null;

// feste Rollen (Werwölfe) gehören zu jeder Wahl, auch wenn ein alter oder leerer Stand sie nicht enthält
const withFixed = (m, ids) => new Set([...rolesForMode(m).filter((r) => r.fixed).map((r) => r.id), ...ids]);

// --- Speichern ---------------------------------------------------------
// savedText: der Spielstand, den dieser Tab zuletzt gelesen oder geschrieben hat. Steht etwas anderes im Speicher,
// hat ein anderer Tab weitergespielt: dann nichts zurückschreiben (siehe visibilitychange und storage).
let savedText = null;
let discarded = false; // der gespeicherte Spielstand ist beschädigt
let newer = false; // der gespeicherte Spielstand stammt aus einer neueren App-Version: nicht anfassen
let discardedNote = false; // beim Laden verworfen: einmal sagen
function loadGame() {
  try {
    const text = localStorage.getItem(KEY);
    const g = parseGame(text);
    savedText = text;
    newer = isNewerGame(text);
    discarded = !newer && text !== null && g === null;
    return g;
  } catch { return null; }
}
// Speichern darf das Spiel nie blockieren (privater Modus, voller Speicher): Fehler nur merken
function saveGame() {
  try {
    const text = game ? serializeGame(game) : null;
    // savedText erst nach dem Schreiben: bei vollem Speicher liegt dort noch der alte eigene Stand
    if (writeStored(localStorage, KEY, text)) savedText = text;
  } catch { /* Spiel läuft ohne Speichern weiter */ }
}
// Die App ist (wieder) im Vordergrund: eine offene Hintergrund-Lücke schließen
function returnToApp() {
  if (!game || game.ended || game.chronicle?.hidden == null) return;
  game = { ...game, chronicle: returnApp(game.chronicle, Date.now()) };
  saveGame();
}

function loadSetup() {
  try {
    const s = JSON.parse(localStorage.getItem(SETUP_KEY)) || {};
    const valid = (m) => new Set(rolesForMode(m).map((r) => r.id));
    for (const m of ['standard', 'neumond']) {
      if (Array.isArray(s.chosen?.[m])) chosenByMode[m] = withFixed(m, s.chosen[m].filter((id) => valid(m).has(id)));
    }
    showCues = s.cues !== false;
    eventEvery = [1, 2, 3].includes(s.eventEvery) ? s.eventEvery : 1;
    callDead = s.callDead === true;
    started = s.started === true;
    return {
      mode: s.mode === 'neumond' ? 'neumond' : 'standard',
      volume: storedVolume(s),
      atmo: typeof s.atmo === 'number' && s.atmo >= 0 && s.atmo <= 1 ? s.atmo : 0.7,
      fx: QUALITIES.includes(s.fx) ? s.fx : defaultFx(),
      dashboard: typeof s.dashboard === 'boolean' ? s.dashboard : Array.isArray(s.names) && s.names.length > 0,
      names: Array.isArray(s.names) ? s.names.filter((n) => typeof n === 'string').slice(0, 40) : [],
      silent: s.silent === true,
      ownMusic: s.ownMusic === true,
      levels: Object.fromEntries(LEVELS.map((k) => {
        const v = s.levels?.[k] ?? (k === 'atmo' ? s.atmo : undefined);
        return [k, typeof v === 'number' && v >= 0 && v <= 1 ? v : DEFAULT_LEVELS[k]];
      })),
    };
  } catch { return { mode: 'standard', volume: DEFAULT_VOLUME, atmo: 0.7, fx: defaultFx(), dashboard: false, names: [], levels: { ...DEFAULT_LEVELS }, silent: false, ownMusic: false }; }
}
function saveSetup() {
  const chosen = Object.fromEntries(Object.entries(chosenByMode).map(([m, set]) => [m, [...set]]));
  try {
    localStorage.setItem(SETUP_KEY, JSON.stringify({ mode, volume: audio.volume, curve: VOLUME_CURVE, atmo: audio.atmoVolume, levels: audio.levels, silent: audio.silent, ownMusic: audio.ownMusic, fx: fx.quality, names: dash.namesForNewGame(), dashboard: dash.enabled, cues: showCues, eventEvery, callDead, started, chosen }));
  } catch { /* voll/gesperrt */ }
}

// --- Bildschirm an lassen ----------------------------------------------
let wakeLock = null;
const playActive = () => $('play').classList.contains('active');
async function keepAwake() {
  if (!playActive()) return;
  try {
    try { wakeLock?.release?.().catch?.(() => {}); } catch { /* bereits freigegeben */ }
    wakeLock = null;
    const sentinel = (await navigator.wakeLock?.request('screen')) ?? null;
    if (sentinel && !playActive()) {
      try { sentinel.release?.().catch?.(() => {}); } catch { /* bereits freigegeben */ }
      return;
    }
    try { wakeLock?.release?.().catch?.(() => {}); } catch { /* bereits freigegeben */ }
    wakeLock = sentinel;
  } catch { /* nicht unterstützt oder abgelehnt */ }
}
function releaseAwake() {
  try { wakeLock?.release?.().catch?.(() => {}); } catch { /* bereits freigegeben */ }
  wakeLock = null;
}
// Mobile Browser setzen den Ton nach Unterbrechungen aus; jede Berührung stößt ihn wieder an.
document.addEventListener('pointerdown', () => audio.resume(), { passive: true });
let resumeCheck = null; // prüft kurz nach der Rückkehr, ob der Ton wirklich wieder läuft
document.addEventListener('visibilitychange', () => {
  clearTimeout(resumeCheck);
  audio.background(document.hidden); // im Hintergrund: keine Ereignisse, nach 30 s Ton pausieren
  if (!document.hidden) syncIfChanged();
  // Pausen (App im Hintergrund) zählen nicht zur Spielzeit
  // (nur, solange im Speicher noch genau unser Stand liegt: ein woanders verworfenes oder weitergespieltes Spiel
  // nicht mit einem veralteten Stand überschreiben)
  let stored = null;
  try { stored = localStorage.getItem(KEY); } catch { /* gesperrt */ }
  if (game && !game.ended && game.chronicle && stored !== null && stored === savedText) {
    game = { ...game, chronicle: (document.hidden ? leaveApp : returnApp)(game.chronicle, Date.now()) };
    saveGame();
  }
  if (document.visibilityState !== 'visible') return;
  audio.resume();
  if (game && playActive()) keepAwake();
  // iOS setzt den Ton oft erst bei einer Berührung fort. Eine Unterbrechung aus dem Hintergrund meldet kein neues
  // statechange: nach kurzer Zeit für das Fortsetzen nachsehen und dann den Hinweis zeigen.
  resumeCheck = setTimeout(() => {
    if (!document.hidden && audio.ctx && audio.ctx.state !== 'running') audio.onState(audio.ctx.state);
  }, 500);
});

// Ein anderer Tab hat gespeichert: dessen Stand übernehmen statt ihn später zu überschreiben
function syncFromStorage() {
  game = loadGame();
  // hat ein verborgener Tab „im Hintergrund“ gemeldet, während dieser sichtbar ist: die Spielzeit läuft weiter
  if (!document.hidden) returnToApp();
  if (!playActive()) { renderStart(); return; }
  if (!game) { goStart(); return; }
  if (game.ended) { $('end-dialog').close(); audio.stopAtmo(); }
  lastDead = null; // Tode aus dem anderen Tab nicht ausglühen lassen: die Glut gehört zum Antippen hier
  render(false);
  if ($('menu').open) renderMenu();
  dash.refresh();
}
// Ohne storage-Ereignis (eingefrorener Tab, Zurück-Cache): nachsehen, ob noch unser Stand im Speicher liegt
function syncIfChanged() {
  let stored;
  try { stored = localStorage.getItem(KEY); } catch { return; }
  if (stored !== savedText) syncFromStorage();
}
window.addEventListener('storage', (e) => {
  if (e.storageArea === localStorage && (e.key === KEY || e.key === null)) syncFromStorage();
});
window.addEventListener('pageshow', (e) => { if (e.persisted) syncIfChanged(); });

// --- Hilfen ------------------------------------------------------------
function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
}

// Scherenschnitt-Figuren und Bedien-Icons aus dem Sprite (für Screenreader ausgeblendet).
const SVG_NS = 'http://www.w3.org/2000/svg';
function art(id, cls = 'art') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', cls);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#${id}`); // Inline-Sprite in index.html: keine externen Dokument-Kopien
  svg.append(use);
  return svg;
}

// Weiche Trennstellen in langen Rollen-Namen: umbrechen nur an der Wortfuge, nie „Sün-den-bock“
const JOINTS = { Flötenspieler: 'Flöten\u00ADspieler', Sündenbock: 'Sünden\u00ADbock', Bürgermeister: 'Bürger\u00ADmeister', Dorfdepp: 'Dorf\u00ADdepp', Verzauberte: 'Ver\u00ADzauberte', Dorfbewohner: 'Dorf\u00ADbewohner' };
const breakable = (s) => String(s).replace(/[A-Za-zÄÖÜäöüß]+/g, (w) => JOINTS[w] ?? w);

function artText(id, text) {
  const frag = document.createDocumentFragment();
  const t = document.createElement('span');
  t.className = 'txt';
  t.textContent = breakable(text);
  frag.append(art(id), t);
  return frag;
}

function button(icon, text, onClick, sub) {
  const b = document.createElement('button');
  b.append(artText(icon, text));
  if (sub) {
    const small = document.createElement('small');
    small.textContent = sub;
    b.append(small);
  }
  b.addEventListener('click', onClick);
  return b;
}

// Bestätigungs-Dialog. Liefert true, wenn der Nutzer bestätigt.
function ask(text, yesLabel, noLabel = 'Weiterspielen') {
  const dlg = $('confirm');
  $('confirm-text').textContent = text;
  $('confirm-yes').textContent = yesLabel;
  $('confirm-no').textContent = noLabel;
  dlg.returnValue = '';
  dlg.showModal();
  $('confirm-no').focus();
  return new Promise((resolve) => {
    dlg.addEventListener('close', () => resolve(dlg.returnValue === 'yes'), { once: true });
  });
}
$('confirm-yes').addEventListener('click', () => $('confirm').close('yes'));
$('confirm-no').addEventListener('click', () => $('confirm').close(''));

const phaseName = (step) => (step.phase === 'night' ? 'Nacht' : 'Tag');
// Kapitel-Überschrift wie im Märchenbuch: „Die erste Nacht“, „Der zweite Tag“
const ORD = ['erste', 'zweite', 'dritte', 'vierte', 'fünfte', 'sechste', 'siebte', 'achte', 'neunte', 'zehnte', 'elfte', 'zwölfte'];
const chapter = (phase, n) => {
  const night = phase === 'night';
  return n <= ORD.length ? `${night ? 'Die' : 'Der'} ${ORD[n - 1]} ${night ? 'Nacht' : 'Tag'}` : `${night ? 'Nacht' : 'Tag'} ${n}`;
};
const modeName = (m) => (m === 'neumond' ? 'Neumond' : 'Basisspiel');
const winnerOf = (g) => winnersFor(g.mode).find((w) => w.id === g.ended);
const nights = (n) => `${n} ${n === 1 ? 'Nacht' : 'Nächten'}`;

// --- Start-Bildschirm ----------------------------------------------------
function checkItem({ value, icon, text, sub, checked, disabled, onChange }) {
  const li = document.createElement('li');
  const label = document.createElement('label');
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.value = value;
  cb.checked = checked;
  cb.disabled = !!disabled;
  cb.addEventListener('change', () => onChange(cb.checked));
  const emo = art(icon);
  const name = document.createElement('span');
  name.className = 'name';
  name.textContent = breakable(text);
  if (sub) {
    const small = document.createElement('small');
    small.textContent = sub;
    name.append(small);
  }
  label.append(cb, emo, name);
  li.append(label);
  return li;
}

function defaultChoice(m) {
  if (m === 'neumond' && chosenByMode.standard) {
    // Wahl aus dem Basisspiel übernehmen, Neumond-Rollen dazu
    return new Set([...chosenByMode.standard, ...rolesForMode('neumond').filter((r) => r.mode === 'neumond').map((r) => r.id)]);
  }
  return new Set(rolesForMode(m).map((r) => r.id));
}

function renderRoles() {
  const chosen = chosenByMode[mode];
  const groups = [{ key: 'standard', title: 'Basisspiel' }];
  if (mode === 'neumond') groups.push({ key: 'neumond', title: 'Neumond' });
  const nodes = [];
  for (const g of groups) {
    const roles = rolesForMode(mode).filter((r) => r.mode === g.key);
    if (groups.length > 1) {
      const t = document.createElement('p');
      t.className = 'group-title';
      t.textContent = g.title;
      nodes.push(t);
    }
    const ul = document.createElement('ul');
    ul.className = 'checklist';
    ul.append(...roles.map((r) =>
      checkItem({
        value: r.id,
        icon: r.art,
        text: r.name,
        sub: r.fixed ? 'immer dabei' : r.note ?? '',
        checked: r.fixed || chosen.has(r.id),
        disabled: r.fixed,
        onChange: (on) => { on ? chosen.add(r.id) : chosen.delete(r.id); saveSetup(); renderRoleCount(); },
      }),
    ));
    nodes.push(ul);
  }
  $('roles').replaceChildren(...nodes);
  renderRoleCount();
}
function renderRoleCount() {
  const n = chosenByMode[mode].size;
  $('role-count').textContent = `${n} ${n === 1 ? 'Rolle' : 'Rollen'} gewählt`;
}

function setMode(m) {
  mode = m;
  chosenByMode[m] ??= defaultChoice(m);
  document.querySelectorAll('#modes button').forEach((b) => {
    b.classList.toggle('on', b.dataset.mode === m);
    b.setAttribute('aria-pressed', String(b.dataset.mode === m));
  });
  $('event-every-box').hidden = m !== 'neumond';
  renderRoles();
  saveSetup();
}

function setEventEvery(n) {
  eventEvery = n;
  document.querySelectorAll('#event-every button').forEach((b) => {
    const on = Number(b.dataset.every) === n;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });
  saveSetup();
}
document.querySelectorAll('#event-every button').forEach((b) => b.addEventListener('click', () => setEventEvery(Number(b.dataset.every))));

// Hinweis auf dem Titelbild, wenn der gespeicherte Spielstand nicht gelesen werden konnte
function renderStorageNote() {
  const text = newer ? 'Das gespeicherte Spiel stammt aus einer neueren Version. Bitte App neu laden.'
    : discardedNote ? 'Das gespeicherte Spiel war beschädigt und wurde verworfen.' : '';
  let note = $('storage-note');
  if (!text) { note?.remove(); return; }
  if (!note) {
    note = document.createElement('p');
    note.id = 'storage-note';
    note.className = 'note';
    note.setAttribute('role', 'status');
    document.querySelector('#title .title-actions').prepend(note);
  }
  note.textContent = text;
}

function renderStart() {
  renderStorageNote();
  const has = !!game;
  $('resume-box').hidden = !has;
  if (has && game.ended) {
    $('resume-title').textContent = 'Letztes Spiel ansehen';
    $('resume-info').textContent = `${winnerOf(game).label} · ${modeName(game.mode)} · nach ${nights(game.round)}`;
  } else if (has) {
    const step = currentStep(game);
    $('resume-title').textContent = 'Spiel fortsetzen';
    $('resume-info').textContent = `${modeName(game.mode)} · ${phaseName(step)} ${game.round} · ${step.label}`;
  }
  // Schnellstart mit der zuletzt benutzten Einrichtung
  $('btn-quick').hidden = !started;
  if (started) {
    const n = chosenByMode[mode].size;
    const players = dash.enabled ? dash.namesForNewGame().length : 0;
    $('quick-info').textContent = [modeName(mode), `${n} Rollen`, players ? `${players} Spieler` : ''].filter(Boolean).join(' · ');
  }
  // Ein Hauptknopf: laufendes Spiel fortsetzen, sonst Schnellstart, sonst Neues Spiel (ein beendetes Spiel ist nur Rückblick)
  const live = has && !game.ended;
  $('btn-resume').classList.toggle('primary', live);
  $('btn-resume').classList.toggle('secondary', !live);
  $('btn-quick').classList.toggle('primary', !live && started);
  $('btn-setup').classList.toggle('primary', !live && !started);
  $('btn-setup').classList.toggle('secondary', live || started);
  setThemeColor();
}

// --- Titelbild und Einrichtungs-Schritte --------------------------------
const WIZ_KEY = 'werwolf-wizard';
let wizStep = 0; // 0 = Titelbild, 1–4 = Schritte
let titleScene = null;

async function startTitleScene() {
  if (titleScene || !$('start').classList.contains('active')) return;
  const scene = new TitleScene({ quality: fx.quality, reduced: reducedMotion.matches });
  titleScene = scene;
  scene.setBackdrop(wizStep !== 0);
  // frische Zeichenfläche: dispose() gibt den WebGL-Kontext der alten endgültig frei
  const old = $('title-canvas');
  const canvas = old.cloneNode(false);
  old.replaceWith(canvas);
  const ok = await scene.start(canvas);
  if (titleScene !== scene) { scene.dispose(); return; }
  document.body.classList.toggle('scene', ok);
  if (!ok) { titleScene = null; scene.dispose(); return; }
  scene.pause(!!document.querySelector('dialog[open]')); // schon offener Dialog (z. B. Hilfe während des Ladens)
}
function stopTitleScene() {
  titleScene?.dispose();
  titleScene = null;
  document.body.classList.remove('scene');
}
// Offener Dialog über dem Titelbild (Hilfe, Rückfrage): Szene hält an
new MutationObserver(() => titleScene?.pause(!!document.querySelector('dialog[open]')))
  .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
$('title').addEventListener('pointermove', (e) => titleScene?.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1));

function setWizStep(n, { focus = true } = {}) {
  wizStep = n;
  try { sessionStorage.setItem(WIZ_KEY, String(n)); } catch { /* gesperrt */ }
  $('title').hidden = n !== 0;
  $('wizard').hidden = n === 0;
  document.body.classList.toggle('wiz', n !== 0);
  startTitleScene(); // dieselbe Szene hinter Titelbild und Einrichtung
  titleScene?.setBackdrop(n !== 0);
  if (n === 0) { renderStart(); return; } // Schnellstart-Info nach einem Wechsel der Spielart neu
  document.querySelectorAll('.wiz-step').forEach((el) => { el.hidden = Number(el.dataset.step) !== n; });
  document.querySelectorAll('.wiz-dots button').forEach((b) => {
    const k = Number(b.dataset.goto);
    b.classList.toggle('done', k < n);
    if (k === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
  });
  $('btn-wiz-next').hidden = n === 4;
  $('btn-start').hidden = n !== 4;
  if (n === 4) { $('calldead-setup').checked = callDead; syncFxButtons(); }
  window.scrollTo({ top: 0 });
  if (focus) $('wizard').querySelector(`.wiz-step[data-step="${n}"] .wiz-title`)?.focus({ preventScroll: true });
}
document.querySelectorAll('.wiz-title').forEach((h) => h.setAttribute('tabindex', '-1'));
document.querySelectorAll('.wiz-dots button').forEach((b) => b.addEventListener('click', () => setWizStep(Number(b.dataset.goto))));
$('btn-wiz-next').addEventListener('click', () => setWizStep(Math.min(4, wizStep + 1)));
$('btn-wiz-back').addEventListener('click', () => setWizStep(wizStep - 1));
$('btn-setup').addEventListener('click', async () => {
  audio.unlock().catch(() => {});
  if (titleScene) { $('btn-setup').disabled = true; await titleScene.enterVillage(); $('btn-setup').disabled = false; }
  setWizStep(1);
});
$('calldead-setup').addEventListener('change', (e) => { callDead = e.target.checked; saveSetup(); });

function goStart(openSetup = false) {
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  audio.stopFx();
  audio.stopAtmo();
  audio.stopPreview(); // eine noch ladende Probe darf auf dem Startbildschirm nicht mehr starten
  releaseAwake();
  lastKey = null;
  lastChapter = null;
  // Spielklassen löschen; „fx“ nimmt fx.dispose() weg, der Neuaufbau im nächsten Spiel setzt es wieder
  document.body.className = document.body.classList.contains('fx') ? 'fx' : '';
  applyLiving(livingState(null), fx); // Dorf nach dem Spiel wieder ruhig (wirkt auch auf den SVG-Horizont)
  fx.dispose(); // Effekt-Ebene samt WebGL-Kontext freigeben; das nächste Spiel baut sie neu auf
  fxPrev = null; // kein alter Schnappschuss über das Spielende hinaus
  renderStart();
  show('start');
  setWizStep(openSetup ? 1 : 0, { focus: false });
}

// --- Spiel-Bildschirm ----------------------------------------------------
audio.onPlaying = (on) => document.body.classList.toggle('playing', on);
// Anruf oder Unterbrechung: sichtbar machen, dass der Ton pausiert. Jede Berührung setzt ihn fort (pointerdown → resume).
let pausedHint = false;
audio.onState = (state) => {
  if (!game || !playActive() || audio.hidden || audio.silent) return; // ohne Ton ist die Pause gewollt
  const paused = state !== 'running';
  if (paused) {
    $('step-muted').hidden = false;
    $('step-muted').replaceChildren(artText('i-muted', 'Ton pausiert, tippe irgendwo zum Fortsetzen'));
  } else if (pausedHint) $('step-muted').hidden = true;
  pausedHint = paused;
};

function setThemeColor() {
  const bg = getComputedStyle(document.body).getPropertyValue('--bg').trim() || '#090b12';
  document.querySelector('meta[name="theme-color"]').setAttribute('content', bg);
}

function mutedText() {
  if (audio.volume === 0) return 'Lautstärke steht auf 0, im Menü lauter stellen';
  if (audio.levels.fx === 0) return 'Ebene „Rollen“ steht auf 0, im Menü lauter stellen';
  if (audio.lastFail === 'blocked') return 'Ton blockiert, tippe auf „Nochmal“';
  return 'Für diesen Schritt fehlt der Ton';
}

let soundGen = 0;
async function playSound(name, opts = {}) {
  const my = ++soundGen;
  const ok = await audio.play(name, opts);
  if (my !== soundGen) return false; // überholt
  const silent = !audio.silent && (!ok || audio.volume === 0 || audio.levels.fx === 0); // Ohne-Ton-Modus ist gewollt: kein Hinweis
  $('step-muted').hidden = !silent;
  if (silent) $('step-muted').replaceChildren(artText('i-muted', mutedText()));
  return ok;
}

function renderDots() {
  if (game.ended) {
    $('dots').replaceChildren();
    $('count').textContent = '';
    return;
  }
  const { pos, total } = progress(game);
  $('dots').replaceChildren(...Array.from({ length: total }, (_, i) => {
    const li = document.createElement('li');
    if (i + 1 < pos) li.className = 'done';
    if (i + 1 === pos) li.className = 'now';
    return li;
  }));
  $('count').textContent = `${pos}/${total}`;
}

function roleState() {
  return rolesForMode(game.mode).filter((r) => r.canDie && game.roles.includes(r.id));
}

// Ablauf der Runde als Liste (nur auf breiten Bildschirmen sichtbar)
function renderRoundList() {
  const box = $('round-list');
  if (game.ended) return box.replaceChildren();
  const list = roundSteps(game);
  const nodes = [];
  for (const phase of ['night', 'day']) {
    const h = document.createElement('h3');
    h.textContent = chapter(phase, game.round);
    const ol = document.createElement('ol');
    for (const [i, st] of list.entries()) {
      if (st.phase !== phase) continue;
      const li = document.createElement('li');
      li.append(artText(st.art, st.label));
      if (i < game.index) li.className = 'past';
      if (i === game.index) { li.className = 'now'; li.setAttribute('aria-current', 'step'); }
      if (st.optional) li.classList.add('opt');
      ol.append(li);
    }
    nodes.push(h, ol);
  }
  box.replaceChildren(...nodes);
}

// Sonderfälle als eigene Knöpfe: nur antippen, was passiert ist.
// Neu gebaut, sobald sich die Fall-Liste ändert (auch ohne Schrittwechsel, z. B. Tod markiert oder zurückgenommen);
// „gespielt“ bleibt je Fall erhalten, bis der Schritt wechselt.
let lastCasesKey = null;
let playedCases = new Set();
let shotRole = null; // ohne Dashboard: Rolle, die der Jäger in diesem Schritt mitnahm
function renderCases(step) {
  $('cases').replaceChildren(...step.cases.map((c) => {
    const b = button(c.art, c.label, async () => {
      audio.resume();
      playedCases.add(c.id);
      b.classList.add('played');
      b.setAttribute('aria-pressed', 'true');
      if (c.id === 'jaeger') { dash.renderTrack(step); renderDeadChips(step); } // jetzt fragen, wen er mitnimmt
      await playSound(c.sound, { profile: 'button' });
    }, `nur ${c.hint}`);
    const played = playedCases.has(c.id);
    b.classList.toggle('played', played);
    b.setAttribute('aria-pressed', String(played));
    return b;
  }));
}

// --- Ereigniskarte ------------------------------------------------------------
const KIND_LABEL = { sofort: 'Sofort', begrenzt: 'Zeitlich begrenzt', dauerhaft: 'Dauerhaft' };
let eventKind = null; // Auswahl im Formular, bis bestätigt
let eventEditing = false;

function setEventKind(k) {
  eventKind = eventKind === k ? null : k; // erneutes Antippen hebt die Auswahl auf
  document.querySelectorAll('#event-kind button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kind === eventKind)));
}
document.querySelectorAll('#event-kind button').forEach((b) => b.addEventListener('click', () => setEventKind(b.dataset.kind)));

const eventText = (e) => [e.title || 'Ereigniskarte', e.kind ? KIND_LABEL[e.kind] : null].filter(Boolean).join(' · ');

function renderEventPanel(step, changed) {
  const panel = $('event-panel');
  panel.hidden = !step.gate;
  if (!step.gate) return;
  const saved = game.events[game.round];
  if (changed) {
    eventEditing = false;
    eventKind = saved?.kind ?? null;
    document.querySelectorAll('#event-kind button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kind === eventKind)));
    $('event-title').value = saved?.title ?? '';
  }
  const done = !!saved && !eventEditing;
  $('event-form').hidden = done;
  $('event-done').hidden = !done;
  if (saved) $('event-summary').textContent = `Erledigt: ${eventText(saved)}`;
}

$('btn-event-done').addEventListener('click', () => {
  eventEditing = false;
  go(confirmEvent(game, { kind: eventKind, title: $('event-title').value }), false);
  $('announce').textContent = 'Ereigniskarte erledigt. Weiter ist frei.';
  $('btn-next').focus();
});
$('btn-event-edit').addEventListener('click', () => {
  eventEditing = true;
  renderEventPanel(currentStep(game), false);
  $('event-title').focus();
});

function renderEventsBadge() {
  const active = eventList(game).filter((e) => e.active);
  const badge = $('events-badge');
  badge.hidden = game.mode !== 'neumond' || active.length === 0 || !!game.ended;
  // Schmale Handys zeigen nur Symbol und Zahl (styles.css), der Name bleibt als aria-label
  const word = active.length === 1 ? 'Ereignis' : 'Ereignisse';
  const long = document.createElement('span');
  long.className = 'long';
  long.textContent = ` ${word}`;
  badge.replaceChildren(art('ereignis'), String(active.length), long);
  badge.setAttribute('aria-label', `${active.length} ${word}`);
}

function renderEventsMenu() {
  const list = eventList(game);
  $('events-title').hidden = list.length === 0;
  $('events-list').hidden = list.length === 0;
  $('events-list').replaceChildren(...list.map((e) => {
    const li = document.createElement('li');
    const t = document.createElement('span');
    t.textContent = `Tag ${e.round}: ${eventText(e)}`;
    li.append(t);
    if (e.active) {
      const b = document.createElement('button');
      b.className = 'quiet';
      b.textContent = 'Ist vorbei';
      b.setAttribute('aria-label', `Ist vorbei: Ereignis von Tag ${e.round}`);
      b.addEventListener('click', () => { go(endEvent(game, e.round), false); renderEventsMenu(); });
      li.append(b);
    } else if (e.kind && e.kind !== 'sofort') {
      li.classList.add('over');
    }
    return li;
  }));
}

// Kapitel-Banner bei jedem Wechsel zwischen Nacht und Tag (wie ein Ereignis-Banner im Spiel)
let lastChapter = null;
function showPhaseBanner(step) {
  const key = step ? `${step.phase}:${game.round}` : null;
  if (key === lastChapter) return;
  lastChapter = key;
  if (!key) return;
  const banner = $('phase-banner');
  banner.querySelector('.banner-text').textContent = chapter(step.phase, game.round);
  banner.classList.toggle('day', step.phase === 'day');
  banner.classList.remove('show');
  void banner.offsetWidth;
  banner.classList.add('show');
}

// Stehende ↔ liegende Karte: statt zu springen gleitet sie von der alten Oberkante (und Mitte) an ihren Platz.
// Nur transform, damit nichts neu umbricht; bei reduzierter Bewegung steht sie sofort am Ziel.
// from ist die sichtbare Lage samt einer noch laufenden Gleitbewegung (schnelles Weiter/Zurück): Von dort geht es weiter.
// Das Ziel wird erst gemessen, wenn die alte Bewegung beendet ist, sonst stimmt die Strecke nicht und die Karte springt.
// Sanftes ease-out (kubisch): höchstens etwa 30 px je Bild, auch bei 190 px Weg am Tablet.
let slideAnim = null;
function slideCard(from) {
  const card = $('step-card');
  const moving = slideAnim?.playState === 'running';
  slideAnim?.cancel();
  slideAnim = null;
  const to = card.getBoundingClientRect();
  if (!moving && (from.height > from.width) === (to.height > to.width)) return; // gleiche Lage: das Umblättern genügt
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top - to.top;
  if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
  slideAnim = card.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 350, easing: 'cubic-bezier(0.33, 1, 0.68, 1)' });
}

// Tod auf der Bühne: Ein eben tot markierter Chip glüht einmal aus (Glutrot füllt ihn und verlischt, 0,55 s, nur opacity;
// innerhalb des Chips, damit der Rand der Bühne nichts abschneidet). Gleich für jede Rolle und jeden Spieler; nur auf
// Antippen im selben Schritt, nicht beim Blättern, nicht hinter einem offenen Dialog; bei reduzierter Bewegung gar nicht.
let lastDead = null; // Schlüssel der Toten beim letzten Rendern (r:Rolle, p:Spieler)
function deadKeys() {
  const keys = game.dead.map((id) => `r:${id}`);
  for (const p of withPlayerFields(game).players) if (p.dead) keys.push(`p:${p.id}`);
  return new Set(keys);
}
function emberDeaths(changed) {
  const now = deadKeys();
  const was = lastDead;
  lastDead = now;
  if (changed || !was || reducedMotion.matches || document.querySelector('dialog[open]')) return;
  for (const k of now) {
    if (was.has(k)) continue;
    const id = CSS.escape(k.slice(2));
    const chip = document.querySelector(k[0] === 'r' ? `#dead-chips:not([hidden]) button[data-role="${id}"]` : `#track-panel .chip.death[data-id="${id}"]`);
    if (!chip) continue;
    const glow = document.createElement('span');
    glow.className = 'ember';
    glow.setAttribute('aria-hidden', 'true');
    chip.append(glow);
    glow.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 550, easing: 'cubic-bezier(0.33, 0, 0.2, 1)' }).finished.then(() => glow.remove(), () => glow.remove());
  }
}

let turnBack = false; // Zurück geblättert: Die Karte dreht sich andersherum auf (wie eine Seite, die man zurückschlägt)
let lastKey = null;
let stepStinger = null; // Stinger-Liste des gezeigten Schritts: „Nochmal“ bleibt dabei, auch wenn die Stufe inzwischen steigt
// Hier fällt die Entscheidung: Der Weg zum Sieger steht direkt im Schritt, nicht nur im Menü
const END_STEPS = new Set(['opfer', 'abstimmung', 'sonderfaelle']);
// Handy quer: Die Bühne ist dort zu niedrig für den Knopf, unter der Steuerung ist Platz (gleiche Bedingung wie styles.css)
const lowLandscape = matchMedia('(orientation: landscape) and (max-height: 540px)');
const placeFinish = () => (lowLandscape.matches ? $('end-controls').after($('btn-finish')) : $('cases').after($('btn-finish')));
lowLandscape.addEventListener('change', placeFinish);
placeFinish();
function render(autoplay) {
  const locked = !!game.ended;
  // Laufenden Effekt nur abbrechen, wenn sich der Schritt wirklich geändert hat (nicht z. B. beim Markieren im Menü).
  const key = locked ? `end:${game.ended}` : `${game.round}:${currentStep(game).id}`;
  const changed = key !== lastKey;
  const back = turnBack;
  turnBack = false;
  // Lage der Karte vor dem Wechsel: Legt sie sich hin oder stellt sie sich auf, gleitet sie von hier an ihren Platz
  const cardFrom = changed && lastKey !== null && playActive() && !reducedMotion.matches ? $('step-card').getBoundingClientRect() : null;
  if (changed) {
    soundGen++;
    audio.stopFx();
    $('step-muted').hidden = true;
    lastKey = key;
  }
  const step = locked ? null : currentStep(game);
  const b = document.body.classList;
  b.toggle('day', !locked && step.phase === 'day');
  b.toggle('night', locked || step.phase === 'night'); // Ende bleibt gedimmt
  b.toggle('optional', !locked && step.optional);
  b.toggle('gate', !locked && step.gate);
  b.toggle('ended', locked);
  for (const w of winnersFor('neumond')) b.toggle(`win-${w.id}`, locked && game.ended === w.id);
  if (changed) {
    // Kurzer Übergang beim Schrittwechsel (bei reduzierter Bewegung abgeschaltet)
    // Neue Karte wird aufgedeckt (bei reduzierter Bewegung nur eingeblendet)
    const stage = document.querySelector('#play .stage');
    stage.scrollTop = 0;
    stage.classList.remove('enter');
    stage.classList.toggle('back', back);
    void stage.offsetWidth;
    stage.classList.add('enter');
    showPhaseBanner(locked ? null : step);
    const snap = snapshot(game);
    const ev = fxEvents(fxPrev, snap);
    fxPrev = snap;
    // erst nach dem vollständigen Aufbau messen (Fall-Knöpfe, Ereignis-Formular, Abfrage verschieben die Karte);
    // wer bis dahin das Spiel verlassen hat, baut die Effekt-Ebene nicht wieder auf
    requestAnimationFrame(() => { if (playActive()) fx.handle(ev, $('step-card').getBoundingClientRect()); });
    if (cardFrom) requestAnimationFrame(() => slideCard(cardFrom)); // nach der Effekt-Messung: Funken zielen auf den Endplatz
  }
  const living = livingState(game);
  applyLiving(living, fx); // lebendiger Hintergrund: bei jedem Rendern, kostet nichts ohne Änderung
  $('controls').hidden = locked;
  $('end-controls').hidden = !locked;
  if (locked) { syncRepeat(); $('btn-skip').disabled = true; $('dead-chips').hidden = true; }
  $('mode-badge').hidden = game.mode !== 'neumond';
  renderDots();
  renderEventsBadge();
  renderRoundList();
  setThemeColor();

  if (locked) {
    dash.renderTrack(null);
    const w = winnerOf(game);
    const dead = roleState().filter((r) => game.dead.includes(r.id));
    $('phase').textContent = 'Spielende';
    $('step-icon').replaceChildren(art(w.art, 'figure'));
    $('step-label').textContent = w.label;
    $('step-cue').hidden = true;
    $('step-sham').hidden = true;
    $('cases').hidden = true;
    $('btn-finish').hidden = true;
    $('event-panel').hidden = true;
    const recap = [`${w.label}. Nach ${nights(game.round)}.`]; // Sieger auch hier: die Karte ist auf kleinen Handys angeschnitten
    if (dead.length) recap.push(` Gefallen: ${dead.map((r) => r.name).join(', ')}.`);
    $('end-recap').hidden = false;
    $('end-recap').replaceChildren(recap.join('')); // „Zurück ins Spiel“ steht als Knopf direkt darunter
    $('end-chronicle').hidden = !renderChronicle($('end-chronicle'));
    if (changed) $('announce').textContent = `Spielende: ${w.label}`;
    return;
  }

  $('end-recap').hidden = true;
  $('end-chronicle').hidden = true;
  $('phase').textContent = chapter(step.phase, game.round);
  $('step-icon').replaceChildren(art(step.art, 'figure'));
  $('step-label').textContent = step.label;
  $('step-cue').hidden = !(showCues && step.cue);
  $('step-cue').textContent = step.cue;
  $('step-cue').classList.toggle('long', (step.cue?.length ?? 0) > 220); // nach Länge, nie nach Spielstand
  $('step-sham').hidden = !step.dead; // nur mit Hausregel: der Erzähler ruft eine tote Rolle zum Schein auf
  const casesKey = step.cases.map((c) => `${c.id}:${c.hint}`).join('|');
  if (changed) { playedCases = new Set(); shotRole = null; }
  if (changed || casesKey !== lastCasesKey) { renderCases(step); lastCasesKey = casesKey; }
  $('cases').hidden = step.cases.length === 0;
  $('btn-finish').hidden = !END_STEPS.has(step.id);
  renderEventPanel(step, changed);
  dash.renderTrack(step);
  renderDeadChips(step); // nach dem Dashboard: setzt bei sichtbarer Abfrage ebenfalls die liegende Karte
  emberDeaths(changed);
  if (changed) $('announce').textContent = `${phaseName(step)} ${game.round}: ${step.label}`;

  $('btn-prev').disabled = !canPrev(game);
  // Auf dem Sonderfall-Schritt spielen die Fall-Knöpfe den Ton; „Nochmal“ und „Ohne Ton“ entfallen.
  syncRepeat();
  // Pflicht-Schritt (Ereigniskarte): Weiter erst nach der Bestätigung
  const blocked = !canNext(game);
  $('btn-skip').disabled = step.optional || blocked;
  // gesperrt nur optisch (aria-disabled): ein Tipp muss ankommen, damit doNext die Bestätigung ins Bild holt
  $('btn-next').setAttribute('aria-disabled', String(blocked));
  $('btn-next').classList.toggle('locked', blocked);
  $('btn-next').title = blocked ? 'Erst „Karte vorgelesen & erledigt“ antippen' : '';

  const scape = soundscape({ game, step, living });
  audio.scene(scape); // Atmo, Schichten, Bett, Ereignisse, Musik und Nebel in einem Aufruf
  if (changed) stepStinger = scape.stinger;
  if (autoplay && scape.stinger) playSound(scape.stinger);
  audio.preload(upcomingSounds(game)); // beim nächsten Tippen nichts mehr dekodieren (kein Ruckler im Funken-Effekt)
}

// Chronik: läuft unsichtbar mit (Schritte mit Zeit, Tode, Ereigniskarten); ein neues Spiel beginnt leer
function chronicled(prev, g) {
  if (!g) return g;
  const now = Date.now();
  let c = g.chronicle ?? createChronicle();
  c = recordChanges(c, prev, g, { round: g.round, phase: g.ended ? 'day' : deathPhase(currentStep(g)) }, now);
  if (g.ended) c = finish(c, now);
  else { const s = currentStep(g); c = enterStep(c, { round: g.round, phase: s.phase, stepId: s.id, label: s.label }, now); }
  return c === g.chronicle ? g : { ...g, chronicle: c };
}

function go(state, autoplay) {
  state = chronicled(state?.chronicle ? game : null, state);
  game = state;
  saveGame();
  render(autoplay);
  dash.refresh();
}

async function enterPlay() {
  try { await audio.unlock(); } catch { /* ohne Ton weiterspielen */ }
  show('play');
  keepAwake();
}
// Nach dem Rendern den Fokus auf den Hauptknopf setzen (Tastatur, Screenreader). Am Spielende auf die
// Sieger-Überschrift: Ein Enter oder OK auf „Zurück ins Spiel“ nähme das Ende sonst sofort zurück.
$('step-label').setAttribute('tabindex', '-1');
const focusMain = () => (game.ended ? $('step-label') : $('btn-next')).focus({ preventScroll: true });

// --- Chronik ---------------------------------------------------------------
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const when = (round, phase) => `${phase === 'day' ? 'Tag' : 'Nacht'} ${round}`;
// Zeichnet die Chronik in box; false, wenn noch nichts erfasst ist
function renderChronicle(box) {
  if (!game?.chronicle) { box.replaceChildren(); return false; }
  const s = summarize(game.chronicle, game.ended ? undefined : Date.now());
  if (!s.total) { box.replaceChildren(el('p', 'note', 'Noch keine Spielzeit erfasst.')); return false; }
  const nodes = [];
  const head = el('p', 'chron-total');
  head.append(el('b', null, formatDuration(s.total)), ` gespielt · ${s.rounds.length} ${s.rounds.length === 1 ? 'Runde' : 'Runden'}`);
  nodes.push(head);
  const max = Math.max(...s.rounds.map((r) => r.night + r.day), 1);
  const ol = el('ol', 'chron-rounds');
  ol.setAttribute('aria-label', 'Dauer je Runde, Nacht und Tag');
  for (const r of s.rounds) {
    const li = el('li');
    const bar = el('span', 'bar');
    const n = el('i', 'n'); n.style.width = `${(r.night / max) * 100}%`;
    const d = el('i', 'd'); d.style.width = `${(r.day / max) * 100}%`;
    bar.append(n, d);
    li.append(el('span', 'r', `Runde ${r.round}`), bar, el('span', 't', formatDuration(r.night + r.day)));
    li.title = `Nacht ${formatDuration(r.night)} · Tag ${formatDuration(r.day)}`;
    ol.append(li);
  }
  nodes.push(ol);
  const legend = el('p', 'chron-legend');
  legend.append(el('i', 'n'), ' Nacht ', el('i', 'd'), ' Tag');
  nodes.push(legend);
  if (s.longestDiscussion) nodes.push(el('p', 'chron-line', `Längste Diskussion: Tag ${s.longestDiscussion.round} · ${formatDuration(s.longestDiscussion.ms)}`));
  const roles = rolesForMode(game.mode);
  const items = [
    ...s.deaths.map((x) => ({ round: x.round, at: x.at, text: `${when(x.round, x.phase)}: ${deathText(x.roleId, game.players, roles, !!game.callDead && !game.ended)}` })),
    ...s.events.map((x) => ({ round: x.round, at: x.at, text: `Tag ${x.round}: Ereignis ${x.title || 'gezogen'}` })),
  ].sort((a, b) => a.at - b.at);
  if (items.length) {
    const ul = el('ul', 'chron-list');
    ul.append(...items.map((x) => el('li', null, x.text)));
    nodes.push(ul);
  }
  box.replaceChildren(...nodes);
  return true;
}

// --- Menü ------------------------------------------------------------------
// „Wer ist gestorben?“ direkt beim Opfer-Schritt
function renderDeadChips(step) {
  const box = $('dead-chips');
  const roles = roleState();
  // Sind Spieler erfasst, fragt allein die Spielerliste des Dashboards (samt Karte); Rollen-Chips wären dieselbe Frage zweimal
  const byPlayers = dash.enabled && withPlayerFields(game).players.length > 0;
  // Hausregel: Karten bleiben verdeckt, tote Rollen hakt der Erzähler nur im Menü ab
  const shot = step?.id === 'sonderfaelle' && playedCases.has('jaeger'); // beim Opfer steht die ganze Liste schon da
  box.hidden = !step || (step.id !== 'opfer' && !shot) || roles.length === 0 || byPlayers || !!game.callDead;
  if (box.hidden) return;
  document.body.classList.add('track'); // Abfrage auf der Bühne: liegende Karte, Frage über dem Falz
  $('dead-chips-q').textContent = shot ? 'Welche Rolle nimmt der Jäger mit?' : 'Wer ist heute Nacht gestorben?';
  if (shot) $('dead-chips-q').append(el('small', null, ' Bei Dorfbewohner oder Werwolf nichts antippen.'));
  box.querySelector('.chips').replaceChildren(...roles.filter((r) => !shot || r.id !== 'jaeger').map((r) => {
    const b = document.createElement('button');
    b.className = 'chip';
    b.dataset.role = r.id;
    b.setAttribute('aria-pressed', String(game.dead.includes(r.id)));
    if (shot ? r.id !== shotRole && game.dead.includes(r.id) : roleSealed(game, r.id)) {
      const name = document.createElement('span');
      name.textContent = r.name;
      b.append(name);
      return sealChip(b, art('totenkopf'));
    }
    b.append(art(r.art, 'art'), r.name);
    b.disabled = shot && !!shotRole && shotRole !== r.id; // nur eine Person, Wechsel über das Zurücknehmen
    b.addEventListener('click', () => {
      const on = !game.dead.includes(r.id);
      if (shot) shotRole = on ? r.id : null;
      go(setDead(game, r.id, on), false);
    });
    return b;
  }));
}

function renderMenu() {
  const roles = roleState();
  $('dead-list').replaceChildren(...roles.map((r) =>
    checkItem({
      value: r.id,
      icon: r.art,
      text: r.name,
      checked: game.dead.includes(r.id),
      onChange: (on) => go(setDead(game, r.id, on), false),
    }),
  ));
  for (const id of ['dead-title', 'dead-note', 'dead-list', 'calldead-row']) $(id).hidden = roles.length === 0;
  $('calldead-toggle').checked = !!game.callDead;

  const menuSounds = [
    { role: 'jaeger', sound: soundFor('jaeger'), icon: 'jaeger', text: 'Jäger schießt' },
    { role: 'alter', sound: 'alter', icon: 'alter', text: 'Der Alte' },
  ].filter((s) => game.roles.includes(s.role));
  $('menu-sounds').replaceChildren(...menuSounds.map((s) =>
    button(s.icon, s.text, () => {
      audio.resume();
      audio.play(s.sound, { profile: 'button' }); // Menü-Klicks lassen die Stumm-Anzeige des Schritts unberührt
    }),
  ));
  $('menu-sounds-title').hidden = menuSounds.length === 0;
  syncSilentControls(); // neu aufgebaute Knöpfe ebenfalls sperren
  renderEventsMenu();
  dash.renderMenu();
  $('cues-toggle').checked = showCues;
  $('btn-end-open').hidden = !!game.ended;
}

function renderEndDialog() {
  // Sieger antippen beendet sofort: ein Fehltipp lässt sich mit „Zurück ins Spiel“ zurücknehmen, eine Rückfrage wäre doppelt
  $('winners').replaceChildren(...winnersFor(game.mode, game.roles).map((w) =>
    button(w.art, w.label, () => winGame(game, w.id)),
  ));
}
// Spielende mit Siegmusik: über das Menü oder von selbst, wenn das Dashboard den Sieg erkennt
function winGame(state, winner) {
  audio.resume();
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  audio.scene(soundscape({ game: { ended: true }, step: null })); // Musik 1,5 s, Atmo 4 s aus
  go(endGame(state, winner), false);
  playSound(winnerOf(game).sound);
  focusMain();
}

function openMenu() {
  if (!game || $('menu').open) return;
  renderMenu();
  $('menu').showModal();
  updateFxStatus();
}

// Ohne Ton gibt es nichts zu hören: Testton, Proben und Einzeltöne sperren und sagen, warum.
function syncSilentControls() {
  const on = audio.silent;
  document.querySelectorAll('[data-preview], #menu-sounds button').forEach((b) => { b.disabled = on; });
  $('test-tone-note').textContent = on ? '„Ton aus“ ist eingeschaltet, deshalb kein Testton.' : 'Kein Ton? Am iPhone den Stummschalter an der Seite prüfen.';
  $('mix-note').textContent = `Jede Ebene einzeln einstellen.${on ? ' Bei „Ton aus“ ist keine Probe möglich.' : ''}`;
}

// „Nochmal“ (unten): bei „Ton aus“ wirkungslos, auf dem Sonderfall-Schritt spielen die Fall-Knöpfe.
// Dort ist auch „Ohne Ton weiter“ im Menü gesperrt; der Hinweis sagt, warum.
function syncRepeat() {
  if (!game) return;
  const cases = !game.ended && !!currentStep(game).optional;
  $('btn-replay').disabled = audio.silent || cases;
  $('quick-note').hidden = !cases;
}

function setSilent(on) {
  audio.setSilent(on);
  $('silent-setup').checked = on;
  $('btn-mute').setAttribute('aria-pressed', String(on));
  $('btn-mute').querySelector('span').textContent = on ? 'Ton an' : 'Ton aus';
  syncSilentControls();
  if (on) $('step-muted').hidden = true;
  syncRepeat();
  saveSetup();
}
$('silent-setup').addEventListener('change', (e) => setSilent(e.target.checked));
$('ownmusic-setup').addEventListener('change', (e) => { audio.setOwnMusic(e.target.checked); saveSetup(); });
$('btn-mute').addEventListener('click', () => { audio.resume(); setSilent(!audio.silent); });

// --- Ereignisse ----------------------------------------------------------
document.querySelectorAll('#modes button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

function setVolume(v) {
  audio.setVolume(v);
  for (const id of ['volume', 'menu-volume']) {
    $(id).value = v;
    $(id).setAttribute('aria-valuetext', `${Math.round(v * 100)} Prozent`);
  }
  $('mix-sum').textContent = `Lautstärke ${Math.round(v * 100)} %`; // auch zugeklappt zu sehen
  saveSetup();
}
// Wischen zum Scrollen darf keinen Regler verstellen. Muss vor allen input-Zuhörern der Regler stehen: Ältere Safari-Versionen
// rufen am Zielelement in Anmelde-Reihenfolge auf, auch bei capture.
document.querySelectorAll('input[type="range"]').forEach(guardSlider);
$('volume').addEventListener('input', (e) => setVolume(Number(e.target.value)));
$('menu-volume').addEventListener('input', (e) => setVolume(Number(e.target.value)));
$('cues-toggle').addEventListener('change', (e) => {
  showCues = e.target.checked;
  saveSetup();
  if (game) render(false);
});

// Klang-Mischung: vier Ebenen mit eigenem Regler; „Atmosphäre“ gibt es auch auf dem Start-Bildschirm.
function setLevel(kind, v) {
  audio.setLevel(kind, v);
  const ids = [`menu-level-${kind}`, ...(kind === 'atmo' ? ['atmo-volume'] : [])];
  for (const id of ids) {
    $(id).value = v;
    $(id).setAttribute('aria-valuetext', `${Math.round(v * 100)} Prozent`);
  }
  saveSetup();
}
$('atmo-volume').addEventListener('input', (e) => setLevel('atmo', Number(e.target.value)));
document.querySelectorAll('[data-level]').forEach((el) =>
  el.addEventListener('input', (e) => setLevel(el.dataset.level, Number(e.target.value))));

// Probe je Ebene: passend zur aktuellen Phase, sonst ein typischer Klang.
function previewSound(kind) {
  const step = game && !game.ended ? currentStep(game) : null;
  const phase = step?.phase ?? 'night';
  if (kind === 'fx') return step && !step.optional ? step.sound : TEST_TONE;
  if (kind === 'atmo') return AMBIENT_LAYERS[phase].atmo;
  if (kind === 'bed') { // der Grund-Stem der Musik dieses Schritts; ohne Musik (kein Spiel, Opfer, Ende) die Nacht
    const music = step && soundscape({ game, step, living: livingState(game) }).music;
    return music ? Object.keys(music.stems)[0] : 'mus-nacht-0';
  }
  return AMBIENT_EVENTS[phase];
}
function syncFxButtons() {
  document.querySelectorAll('button[data-fx]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fx === fx.quality)));
  document.querySelectorAll('.fx-reduced').forEach((n) => { n.hidden = !reducedMotion.matches; });
}
function setFx(q) {
  fx.setQuality(q);
  syncFxButtons();
  saveSetup();
  updateFxStatus();
  if ($('start').classList.contains('active')) { stopTitleScene(); startTitleScene(); } // Wahl in der Einrichtung sofort sehen
  if (q !== 'aus' && game && playActive()) { // sofort sichtbar, im aktuellen Zustand
    fxPrev = null;
    const snap = snapshot(game);
    fx.handle(fxEvents(null, snap), $('step-card').getBoundingClientRect());
    fxPrev = snap;
  }
}
document.querySelectorAll('button[data-fx]').forEach((b) => b.addEventListener('click', () => setFx(b.dataset.fx)));

// Reicht die Bühne unter die Steuerleiste, blendet ihr unterer Rand aus (.more-below): So sieht man, dass der
// Erzähltipp weitergeht. Ganz unten angekommen, steht der Text wieder voll da. Gemessen wird nur bei Größenänderung
// (Inhalt kommt, geht oder klappt ein), beim Scrollen, nach der Auftritts-Animation und nach dem Nachrücken, nie pro Bild.
{
  const stage = document.querySelector('#play .stage');
  const text = stage.querySelector('.stage-text');
  let queued = false;
  const mark = () => {
    queued = false;
    // nur echte Scroll-Bereiche: Ragt Inhalt sichtbar über den Rand (overflow: visible), bliebe er unter der Maske unsichtbar
    for (const el of [stage, text]) {
      const scrolls = /auto|scroll/.test(getComputedStyle(el).overflowY);
      el.classList.toggle('more-below', scrolls && el.scrollHeight - el.clientHeight - el.scrollTop >= 1); // ab 1 px: Bruchteile von scrollTop zählen nicht
    }
  };
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(mark); } };
  const ro = new ResizeObserver(later);
  for (const el of [stage, text, ...text.children]) ro.observe(el);
  for (const el of [stage, text]) el.addEventListener('scroll', later, { passive: true });
  stage.addEventListener('animationend', later);
  stage.addEventListener('settled', later); // Ende des Nachrückens nach der Kartenfrage (dashboard.js)
}
// Zeigt im Menü, warum keine Effekte zu sehen sind (z. B. Hardwarebeschleunigung im Browser aus)
async function updateFxStatus() {
  const el = $('fx-status');
  // nur im Spiel: in der Einrichtung baute ensure() sonst eine Ebene samt Kontext neben der Titelszene auf
  if (fx.quality === 'aus' || !playActive()) { el.hidden = true; return; }
  const ok = await fx.ensure();
  el.hidden = ok;
  if (!ok) el.textContent = 'Effekte sind in diesem Browser nicht verfügbar: WebGL fehlt. Meist hilft es, in den Browser-Einstellungen die Hardwarebeschleunigung einzuschalten und den Browser neu zu starten.';
}
reducedMotion.addEventListener?.('change', (e) => {
  fx.reduced = e.matches;
  syncFxButtons();
  if (fx.renderer) { const q = fx.quality; fx.dispose(); fx.quality = q; setFx(q); }
  if (titleScene) { stopTitleScene(); startTitleScene(); } // die Titelszene liest „reduziert“ nur beim Start
});

document.querySelectorAll('[data-preview]').forEach((b) =>
  b.addEventListener('click', async () => {
    try { await audio.unlock(); } catch { return; }
    const kind = b.dataset.preview;
    const sound = previewSound(kind);
    // läuft die Musik schon, keine zweite Kopie darüberlegen
    if (kind === 'bed' && audio.music.voices.has(sound)) return showPreviewNote(b, 'Musik läuft gerade – Regler wirkt direkt');
    const ok = await audio.preview(kind, sound);
    if (!ok && audio.fx) showPreviewNote(b, 'Probe geht erst, wenn der Rollen-Ton fertig ist.');
  }));
// Startet keine Probe, kurz sagen, warum (statt eines scheinbar toten Knopfs)
let previewNoteTimer = null;
function showPreviewNote(button, text) {
  $(button.closest('#menu') ? 'mix-note' : 'test-tone-note').textContent = text;
  clearTimeout(previewNoteTimer);
  previewNoteTimer = setTimeout(syncSilentControls, 3000); // setzt die ursprünglichen Texte wieder
}

async function startGame() {
  // sofort in der Geste entsperren (iOS), dann die erste Nacht samt Musik im Leerlauf vorladen
  // (eigener Probe-Stand: das neue Spiel entsteht erst weiter unten, womöglich erst nach einer Rückfrage)
  const first = createGame(mode, [...chosenByMode[mode]], { eventEvery, callDead });
  const firstNight = soundsOf(soundscape({ game: first, step: currentStep(first), living: livingState(first) }));
  audio.unlock().then(() => audio.preload(firstNight)).catch(() => {});
  // Über einen neueren Stand wird nicht gespeichert: statt ungesichert zu spielen, erst neu laden
  syncIfChanged();
  if (newer) { goStart(); return; }
  if (game && !game.ended && !(await ask('Das gespeicherte Spiel wird verworfen. Neues Spiel starten?', 'Neu starten', 'Spiel behalten'))) return;
  stopTitleScene();
  discardedNote = false;
  $('storage-note')?.remove();
  started = true;
  wizStep = 0;
  try { sessionStorage.setItem(WIZ_KEY, '0'); } catch { /* gesperrt */ }
  document.body.classList.remove('wiz');
  saveSetup();
  await enterPlay();
  lastKey = null;
  lastChapter = null;
  fxPrev = { key: 'start', phase: 'day', ended: null }; // neues Spiel: die Nacht bricht sichtbar herein
  const names = dash.enabled ? dash.namesForNewGame() : [];
  const fresh = createGame(mode, [...chosenByMode[mode]], { eventEvery, callDead });
  go(names.length ? setPlayers(fresh, names) : withPlayerFields(fresh), true);
  focusMain();
}
$('btn-start').addEventListener('click', startGame);
$('btn-quick').addEventListener('click', startGame);
$('btn-resume').addEventListener('click', async () => {
  stopTitleScene();
  await enterPlay();
  lastKey = null;
  lastChapter = null;
  fxPrev = null; // Fortsetzen: Himmel sofort im richtigen Zustand
  go(game, false);
  focusMain();
});

const doNext = () => {
  if (!canNext(game)) {
    // Weiter ist gesperrt: die Bestätigung der Ereigniskarte holen (im Querformat liegt sie oft außerhalb des Bildes)
    const done = $('btn-event-done');
    done.scrollIntoView({ block: 'center', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    done.focus({ preventScroll: true });
    return;
  }
  audio.resume();
  go(next(game), true);
};
const doPrev = () => { if (!canPrev(game)) return; audio.resume(); turnBack = true; go(prev(game), false); };
const doRepeat = () => {
  audio.resume();
  if (game.ended) return playSound(winnerOf(game).sound);
  if (stepStinger) playSound(stepStinger, { again: true }); // dieselbe Fassung, wie die Hilfe verspricht
};
$('btn-next').addEventListener('click', doNext);
$('btn-prev').addEventListener('click', doPrev);
$('btn-replay').addEventListener('click', doRepeat);
// Figur antippen: laufenden Ton beenden (Glimm-Ring zeigt, dass einer läuft)
$('step-icon').addEventListener('click', () => { if (document.body.classList.contains('playing')) audio.stopFx(); });
$('calldead-toggle').addEventListener('change', (e) => { callDead = e.target.checked; saveSetup(); go(setCallDead(game, callDead), false); });
// Schnellaktionen im Menü: erst schließen, dann ausführen
$('btn-skip').addEventListener('click', () => { $('menu').close(); if (game.ended || !canNext(game)) return; audio.resume(); go(next(game), false); });

$('btn-menu').addEventListener('click', openMenu);
$('events-badge').addEventListener('click', openMenu);
$('event-title').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('btn-event-done').click(); } });
$('btn-close').addEventListener('click', () => $('menu').close());
$('btn-close-x').addEventListener('click', () => $('menu').close());
$('btn-chronicle').addEventListener('click', () => { renderChronicle($('chronicle-body')); $('chronicle-dialog').showModal(); });
for (const id of ['btn-end-open', 'btn-finish']) $(id).addEventListener('click', () => { renderEndDialog(); $('end-dialog').showModal(); });
$('btn-new').addEventListener('click', async () => {
  if (!(await ask('Laufendes Spiel ohne Sieger abbrechen? Der Spielstand wird gelöscht.', 'Spiel löschen'))) return;
  game = null;
  saveGame();
  goStart(true);
});
$('app-version').textContent = VERSION;
$('btn-changelog').addEventListener('click', () => { renderChangelog($('changelog-body')); $('changelog').showModal(); $('changelog').scrollTop = 0; });
document.querySelectorAll('[data-help]').forEach((b) => b.addEventListener('click', () => $('help').showModal()));
document.querySelectorAll('dialog [data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));

// Spielende zurücknehmen; „Neu einrichten“ behält das beendete Spiel, bis wirklich neu gestartet wird
$('btn-unend').addEventListener('click', () => { audio.resume(); turnBack = true; go(resumeGame(game), false); focusMain(); });
$('btn-again').addEventListener('click', () => {
  // Gleiche Spielart und Rollen für die nächste Partie vorauswählen
  chosenByMode[game.mode] = withFixed(game.mode, game.roles);
  const m = game.mode;
  goStart(true);
  setMode(m);
});

// Tastatur, Bluetooth-Klicker (Bild↓/Bild↑) und TV-Fernbedienung (Pfeile + OK)
document.addEventListener('keydown', (e) => {
  if (!playActive() || !game || e.altKey || e.ctrlKey || e.metaKey) return;
  if (document.querySelector('dialog[open]')) return;
  const t = e.target;
  if (t.closest?.('input, textarea, select, [contenteditable]')) return;
  const k = e.key;
  // fokussierter Knopf, Link oder Aufklapper (Spiritismus-Hilfe) reagiert selbst
  if ((k === ' ' || k === 'Enter') && t.closest?.('button, summary, a[href]')) return;

  if (k === 'm' || k === 'M') { e.preventDefault(); openMenu(); return; }
  if (k === 't' || k === 'T') { e.preventDefault(); setSilent(!audio.silent); return; }
  if (game.ended) return;
  if (k === ' ' || k === 'ArrowRight' || k === 'PageDown' || k === 'Enter') { e.preventDefault(); doNext(); }
  else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); doPrev(); }
  else if (k === 'r' || k === 'R') { e.preventDefault(); doRepeat(); }
});


// --- Init --------------------------------------------------------------------
const dash = initDashboard({
  getGame: () => game, go: (g) => go(g, false), finish: winGame, art, shotFired: () => playedCases.has('jaeger'),
  // nur im Spiel zeichnen: In der Einrichtung brächte ein gespeichertes Spiel sonst Farbe und Musik seines Schritts mit
  onToggle: () => { saveSetup(); if (game && playActive()) { render(false); if ($('menu').open) dash.renderMenu(); } },
});
const setup = loadSetup();
fx.quality = setup.fx; // vor dem ersten saveSetup(), sonst wird die gespeicherte Wahl mit „voll“ überschrieben
audio.setOwnMusic(setup.ownMusic); // wie die Effekt-Wahl: vor dem ersten saveSetup()
$('ownmusic-setup').checked = setup.ownMusic;
// ohne Audio-Sitzung (alles außer Safari) bewirkt der Schalter nichts: dann nicht zeigen
$('ownmusic-setup').closest('label').hidden = !navigator.audioSession;
dash.setNames(setup.names);
dash.setEnabled(setup.dashboard);
// Namen auch beim Tippen speichern (entprellt): ein verworfener Tab verliert sie sonst
let namesTimer = 0;
$('player-names').addEventListener('input', () => { clearTimeout(namesTimer); namesTimer = setTimeout(saveSetup, 300); });
$('player-names').addEventListener('change', saveSetup);
setMode(setup.mode);
setEventEvery(eventEvery);
setVolume(setup.volume);
for (const k of LEVELS) setLevel(k, setup.levels[k]);
setSilent(setup.silent);
syncFxButtons();
game = loadGame();
// Neuladen zählt als Rückkehr in die App: Chromium meldet beim Neuladen „hidden“, sonst ginge die Spielzeit danach als Pause verloren
returnToApp();
if (discarded) {
  // einmal sagen, statt still zu verlieren; saveGame sichert den Rohtext, bevor der Stand verschwindet
  discardedNote = true;
  saveGame();
}
renderStart();
let savedStep = 0;
// Neuladen mitten in der Einrichtung bleibt im Schritt; mit gespeichertem Spiel zuerst das Titelbild (Fortsetzen)
if (!game) {
  try { const n = Number(sessionStorage.getItem(WIZ_KEY)); savedStep = Number.isInteger(n) ? n : 0; } catch { /* gesperrt */ }
}
setWizStep(Math.max(0, Math.min(4, savedStep)), { focus: false });
initControls();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
