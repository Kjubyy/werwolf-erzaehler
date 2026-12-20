// Verbindet Oberfläche, Spielzustand und Audio.
import { rolesForMode } from './roles.js';
import { winnersFor, soundFor, AMBIENT_EVENTS } from './flow.js';
import {
  createGame, currentStep, peekNext, next, prev, setDead, endGame,
  resumeGame, canPrev, progress, isLastOfRound, skipOptional, roundSteps,
} from './game.js';
import { SoundBoard } from './audio.js';

const KEY = 'werwolf-game';
const SETUP_KEY = 'werwolf-setup';
const HINT_KEY = 'werwolf-hint-seen';
const $ = (id) => document.getElementById(id);
const audio = new SoundBoard('sounds/');

let mode = 'standard';
let chosenByMode = {}; // gemerkte Rollenwahl je Spielart
let game = null;

// --- Speichern ---------------------------------------------------------
function loadGame() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY));
    if (!parsed) return null;
    // Unbrauchbaren Spielstand (z. B. beschädigt) verwerfen
    if (!Number.isInteger(parsed.index) || parsed.index < 0 || !Number.isInteger(parsed.round) || parsed.round < 1) return null;
    if (!Array.isArray(parsed.roles) || !Array.isArray(parsed.dead)) return null;
    if (parsed.mode !== 'standard' && parsed.mode !== 'neumond') return null;
    if (parsed.ended !== null && !winnersFor(parsed.mode).some((w) => w.id === parsed.ended)) return null;
    if (!currentStep(parsed)) return null;
    return parsed;
  } catch { return null; }
}
function saveGame() {
  if (game) localStorage.setItem(KEY, JSON.stringify(game));
  else localStorage.removeItem(KEY);
}

function loadSetup() {
  try {
    const s = JSON.parse(localStorage.getItem(SETUP_KEY)) || {};
    const valid = (m) => new Set(rolesForMode(m).map((r) => r.id));
    for (const m of ['standard', 'neumond']) {
      if (Array.isArray(s.chosen?.[m])) chosenByMode[m] = new Set(s.chosen[m].filter((id) => valid(m).has(id)));
    }
    return {
      mode: s.mode === 'neumond' ? 'neumond' : 'standard',
      volume: typeof s.volume === 'number' && s.volume >= 0 && s.volume <= 1 ? s.volume : 0.8,
      atmo: typeof s.atmo === 'number' && s.atmo >= 0 && s.atmo <= 1 ? s.atmo : 0.7,
    };
  } catch { return { mode: 'standard', volume: 0.8, atmo: 0.7 }; }
}
function saveSetup() {
  const chosen = Object.fromEntries(Object.entries(chosenByMode).map(([m, set]) => [m, [...set]]));
  try { localStorage.setItem(SETUP_KEY, JSON.stringify({ mode, volume: audio.volume, atmo: audio.atmoVolume, chosen })); } catch { /* voll/gesperrt */ }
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
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  audio.resume();
  if (game) keepAwake();
});

// --- Hilfen ------------------------------------------------------------
function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
}

// Emoji für Screenreader ausblenden, Text vorlesen lassen.
function iconText(icon, text) {
  const frag = document.createDocumentFragment();
  const emo = document.createElement('span');
  emo.className = 'emo';
  emo.setAttribute('aria-hidden', 'true');
  emo.textContent = icon;
  frag.append(emo, ' ', text);
  return frag;
}

function button(icon, text, onClick) {
  const b = document.createElement('button');
  b.append(iconText(icon, text));
  b.addEventListener('click', onClick);
  return b;
}

// Bestätigungs-Dialog. Liefert true, wenn der Nutzer bestätigt.
function ask(text, yesLabel) {
  const dlg = $('confirm');
  $('confirm-text').textContent = text;
  $('confirm-yes').textContent = yesLabel;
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
const modeName = (m) => (m === 'neumond' ? 'Neumond' : 'Basisspiel');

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
  const emo = document.createElement('span');
  emo.className = 'emo';
  emo.setAttribute('aria-hidden', 'true');
  emo.textContent = icon;
  const name = document.createElement('span');
  name.className = 'name';
  name.textContent = text;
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
        icon: r.icon,
        text: r.name,
        sub: r.fixed ? 'immer dabei' : '',
        checked: r.fixed || chosen.has(r.id),
        disabled: r.fixed,
        onChange: (on) => { on ? chosen.add(r.id) : chosen.delete(r.id); saveSetup(); },
      }),
    ));
    nodes.push(ul);
  }
  $('roles').replaceChildren(...nodes);
}

function setMode(m) {
  mode = m;
  chosenByMode[m] ??= defaultChoice(m);
  document.querySelectorAll('#modes button').forEach((b) => {
    b.classList.toggle('on', b.dataset.mode === m);
    b.setAttribute('aria-pressed', String(b.dataset.mode === m));
  });
  renderRoles();
  saveSetup();
}

function renderStart() {
  const resumable = !!game && !game.ended;
  $('resume-box').hidden = !resumable;
  if (resumable) {
    const step = currentStep(game);
    $('resume-info').textContent = `${modeName(game.mode)} · ${phaseName(step)} ${game.round} · ${step.label}`;
  }
  $('btn-start').classList.toggle('demoted', resumable);
  $('btn-start').textContent = resumable ? 'Neues Spiel starten' : 'Spiel starten';
}

function goStart() {
  for (const d of ['menu', 'confirm', 'help']) if ($(d).open) $(d).close();
  audio.stopFx();
  audio.stopAtmo();
  releaseAwake();
  lastKey = null;
  game = null;
  saveGame();
  document.body.className = '';
  renderStart();
  show('start');
}

// --- Spiel-Bildschirm ----------------------------------------------------
audio.onPlaying = (on) => document.body.classList.toggle('playing', on);

function mutedText() {
  if (audio.volume === 0) return '🔇 Lautstärke steht auf 0, im Menü lauter stellen';
  if (audio.lastFail === 'blocked') return '🔇 Ton blockiert, tippe auf „Nochmal“';
  return '🔇 Für diesen Schritt fehlt der Sound';
}

let soundGen = 0;
async function playSound(name) {
  const my = ++soundGen;
  const ok = await audio.play(name);
  if (my !== soundGen) return; // überholt
  const silent = !ok || audio.volume === 0;
  $('step-muted').hidden = !silent;
  if (silent) $('step-muted').textContent = mutedText();
}

function renderDots() {
  if (game.ended) return $('dots').replaceChildren();
  const { pos, total } = progress(game);
  $('dots').replaceChildren(...Array.from({ length: total }, (_, i) => {
    const li = document.createElement('li');
    if (i + 1 < pos) li.className = 'done';
    if (i + 1 === pos) li.className = 'now';
    return li;
  }));
}

function roleState() {
  return rolesForMode(game.mode).filter((r) => r.canDie && game.roles.includes(r.id));
}

function renderDeadStrip() {
  const roles = roleState();
  $('dead-strip').replaceChildren(...roles.map((r) => {
    const s = document.createElement('span');
    s.textContent = r.icon;
    s.title = r.name;
    if (game.dead.includes(r.id)) s.className = 'dead';
    return s;
  }));
  const dead = roles.filter((r) => game.dead.includes(r.id)).map((r) => r.name);
  $('dead-strip').setAttribute('aria-label', `Rollen im Spiel${dead.length ? `, tot: ${dead.join(', ')}` : ''}. Tippen zum Markieren.`);
}

// Ablauf der Runde als Liste (nur auf breiten Bildschirmen sichtbar)
function renderRoundList() {
  const box = $('round-list');
  if (game.ended) return box.replaceChildren();
  const list = roundSteps(game);
  const nodes = [];
  for (const phase of ['night', 'day']) {
    const h = document.createElement('h3');
    h.textContent = `${phase === 'night' ? 'Nacht' : 'Tag'} ${game.round}`;
    const ol = document.createElement('ol');
    for (const [i, st] of list.entries()) {
      if (st.phase !== phase) continue;
      const li = document.createElement('li');
      li.append(iconText(st.icon, st.label));
      if (i < game.index) li.className = 'past';
      if (i === game.index) { li.className = 'now'; li.setAttribute('aria-current', 'step'); }
      if (st.optional) li.classList.add('opt');
      ol.append(li);
    }
    nodes.push(h, ol);
  }
  box.replaceChildren(...nodes);
}

let lastKey = null;
function render(autoplay) {
  const locked = !!game.ended;
  // Laufenden Effekt nur abbrechen, wenn sich der Schritt wirklich geändert hat (nicht z. B. beim Markieren im Menü).
  const key = locked ? `end:${game.ended}` : `${game.round}:${currentStep(game).id}`;
  if (key !== lastKey) {
    soundGen++;
    audio.stopFx();
    $('step-muted').hidden = true;
    lastKey = key;
  }
  const step = locked ? null : currentStep(game);
  document.body.classList.toggle('day', !locked && step.phase === 'day');
  document.body.classList.toggle('night', !locked && step.phase === 'night');
  document.body.classList.toggle('optional', !locked && step.optional);
  $('controls').hidden = locked;
  $('end-controls').hidden = !locked;
  $('mode-badge').hidden = game.mode !== 'neumond';
  renderDots();
  renderDeadStrip();
  renderRoundList();

  if (locked) {
    const w = winnersFor(game.mode).find((x) => x.id === game.ended);
    const dead = roleState().filter((r) => game.dead.includes(r.id));
    $('phase').textContent = 'Spielende';
    $('step-icon').textContent = w.icon;
    $('step-label').textContent = w.label;
    $('step-hint').hidden = true;
    $('opt-actions').hidden = true;
    $('up-next').textContent = '';
    $('end-recap').hidden = false;
    $('end-recap').replaceChildren(
      `${game.round} ${game.round === 1 ? 'Runde' : 'Runden'} gespielt`,
      document.createElement('br'),
      dead.length ? `Gestorben: ${dead.map((r) => r.name).join(', ')}` : 'Keine Sonderrolle als tot markiert',
    );
    return;
  }

  $('end-recap').hidden = true;
  $('phase').textContent = `${phaseName(step)} ${game.round}`;
  $('step-icon').textContent = step.icon;
  $('step-label').textContent = step.label;
  $('step-hint').hidden = !step.hint;
  $('step-hint').textContent = step.hint;
  $('opt-actions').hidden = !step.optional;

  const n = peekNext(game);
  const nextLabel = isLastOfRound(game) ? `Nacht ${game.round + 1}` : n.label;
  $('up-next').replaceChildren('Als Nächstes: ', iconText(n.icon, nextLabel));

  $('btn-prev').disabled = !canPrev(game);
  // Auf Sonderfall-Schritten gibt es den großen Sound-Knopf; „Nochmal“ und „Ohne Ton“ wären doppelt.
  $('btn-repeat').disabled = step.optional;
  $('btn-skip').disabled = step.optional;

  audio.atmo(step.phase === 'night' ? 'atmo-nacht' : 'atmo-tag');
  audio.bed(step.bed);
  audio.ambience(AMBIENT_EVENTS[step.phase]);
  if (autoplay && !step.optional) playSound(step.sound);
}

function go(state, autoplay) {
  game = state;
  saveGame();
  render(autoplay);
}

async function enterPlay() {
  try { await audio.unlock(); } catch { /* ohne Ton weiterspielen */ }
  show('play');
  keepAwake();
  $('first-hint').hidden = !!localStorage.getItem(HINT_KEY);
}

// --- Menü ------------------------------------------------------------------
function renderMenu() {
  const roles = roleState();
  $('dead-list').replaceChildren(...roles.map((r) =>
    checkItem({
      value: r.id,
      icon: r.icon,
      text: r.name,
      checked: game.dead.includes(r.id),
      onChange: (on) => go(setDead(game, r.id, on), false),
    }),
  ));
  $('dead-list').previousElementSibling.hidden = roles.length === 0;
  $('dead-list').previousElementSibling.previousElementSibling.hidden = roles.length === 0;

  const menuSounds = [
    { role: 'jaeger', sound: soundFor('jaeger'), icon: '🏹', text: 'Jäger schießt' },
    { role: 'alter', sound: 'alter', icon: '👴', text: 'Der Alte' },
  ].filter((s) => game.roles.includes(s.role));
  $('menu-sounds').replaceChildren(...menuSounds.map((s) =>
    button(s.icon, s.text, () => {
      audio.resume();
      audio.play(s.sound); // Menü-Klicks lassen die 🔇-Anzeige des Schritts unberührt
    }),
  ));
  $('menu-sounds-title').hidden = menuSounds.length === 0;

  $('winners').replaceChildren(...winnersFor(game.mode).map((w) =>
    button(w.icon, w.label, async () => {
      if (!(await ask(`${w.label}? Das Spiel wird beendet. Du kannst es danach mit „Zurück ins Spiel“ zurücknehmen.`, 'Spiel beenden'))) return;
      audio.resume();
      $('menu').close();
      audio.stopAtmo();
      go(endGame(game, w.id), false);
      playSound(w.sound);
    }),
  ));
  document.querySelector('.danger-zone').hidden = !!game.ended;
}

function openMenu() {
  if (!game || $('menu').open) return;
  renderMenu();
  $('menu').showModal();
}

// --- Ereignisse ----------------------------------------------------------
document.querySelectorAll('#modes button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

function setVolume(v) {
  audio.setVolume(v);
  $('volume').value = v;
  $('menu-volume').value = v;
  saveSetup();
}
$('volume').addEventListener('input', (e) => setVolume(Number(e.target.value)));
$('menu-volume').addEventListener('input', (e) => setVolume(Number(e.target.value)));

function setAtmoVolume(v) {
  audio.setAtmoVolume(v);
  $('atmo-volume').value = v;
  $('menu-atmo-volume').value = v;
  saveSetup();
}
$('atmo-volume').addEventListener('input', (e) => setAtmoVolume(Number(e.target.value)));
$('menu-atmo-volume').addEventListener('input', (e) => setAtmoVolume(Number(e.target.value)));

$('btn-start').addEventListener('click', async () => {
  if (game && !game.ended && !(await ask('Das gespeicherte Spiel wird verworfen. Neues Spiel starten?', 'Neu starten'))) return;
  await enterPlay();
  lastKey = null;
  go(createGame(mode, [...chosenByMode[mode]]), true);
});
$('btn-resume').addEventListener('click', async () => {
  await enterPlay();
  go(game, false);
});

const doNext = () => { audio.resume(); go(next(game), true); };
const doPrev = () => { if (!canPrev(game)) return; audio.resume(); go(prev(game), false); };
const doRepeat = () => {
  audio.resume();
  const sound = game.ended ? winnersFor(game.mode).find((w) => w.id === game.ended).sound : currentStep(game).sound;
  playSound(sound);
};
$('btn-next').addEventListener('click', doNext);
$('btn-skip').addEventListener('click', () => { audio.resume(); go(next(game), false); });
$('btn-prev').addEventListener('click', doPrev);
$('btn-repeat').addEventListener('click', doRepeat);
$('btn-opt-play').addEventListener('click', () => { audio.resume(); playSound(currentStep(game).sound); });
$('btn-opt-skip').addEventListener('click', () => { audio.resume(); go(skipOptional(game), true); });

$('btn-menu').addEventListener('click', openMenu);
$('btn-end-menu').addEventListener('click', openMenu);
$('dead-strip').addEventListener('click', openMenu);
$('btn-close').addEventListener('click', () => $('menu').close());
$('btn-close-x').addEventListener('click', () => $('menu').close());
$('btn-new').addEventListener('click', async () => {
  if (await ask('Laufendes Spiel abbrechen? Der Spielstand wird gelöscht.', 'Abbrechen und neu')) goStart();
});
$('btn-help').addEventListener('click', () => $('help').showModal());
document.querySelectorAll('#help [data-close]').forEach((b) => b.addEventListener('click', () => $('help').close()));
$('btn-hint-ok').addEventListener('click', () => {
  localStorage.setItem(HINT_KEY, '1');
  $('first-hint').hidden = true;
});

// Spielende zurücknehmen
$('btn-unend').addEventListener('click', () => { audio.resume(); go(resumeGame(game), false); });
$('btn-end-repeat').addEventListener('click', doRepeat);
$('btn-again').addEventListener('click', () => {
  // Gleiche Spielart und Rollen für die nächste Partie vorauswählen
  chosenByMode[game.mode] = new Set(game.roles);
  const m = game.mode;
  goStart();
  setMode(m);
});

// Tastatur, Bluetooth-Klicker und Präsentations-Fernbedienungen (senden meist Bild↓/Bild↑)
document.addEventListener('keydown', (e) => {
  if (!playActive() || !game || e.altKey || e.ctrlKey || e.metaKey) return;
  if (document.querySelector('dialog[open]')) return;
  if (e.target.closest?.('input')) return;
  const onButton = !!e.target.closest?.('button');
  const k = e.key;
  if ((k === ' ' || k === 'Enter') && onButton) return; // fokussierter Knopf reagiert selbst
  // TV-Fernbedienung: In der Werkzeugleiste bewegen die Pfeile den Fokus zwischen den Knöpfen
  if ((k === 'ArrowLeft' || k === 'ArrowRight') && e.target.closest?.('.tools')) return;
  if (game.ended) {
    if (k === 'm' || k === 'M') { e.preventDefault(); openMenu(); }
    return;
  }
  if (k === ' ' || k === 'ArrowRight' || k === 'PageDown' || k === 'Enter') { e.preventDefault(); doNext(); }
  else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); doPrev(); }
  else if (k === 'r' || k === 'R') { e.preventDefault(); doRepeat(); }
  else if (k === 'm' || k === 'M') { e.preventDefault(); openMenu(); }
});

// Nach einem Maus-/Touch-Klick den Fokus von Werkzeugknöpfen nehmen, damit die Pfeiltasten wieder blättern.
// Per Tastatur/Fernbedienung ausgelöste Klicks (detail = 0) behalten den Fokus.
document.querySelectorAll('.tools button').forEach((b) => b.addEventListener('click', (e) => { if (e.detail > 0) b.blur(); }));

// --- Init --------------------------------------------------------------------
const setup = loadSetup();
setMode(setup.mode);
setVolume(setup.volume);
setAtmoVolume(setup.atmo);
game = loadGame();
renderStart();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
