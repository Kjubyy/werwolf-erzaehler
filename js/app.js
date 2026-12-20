// Verbindet Oberfläche, Spielzustand und Audio.
import { rolesForMode } from './roles.js';
import { winnersFor } from './flow.js';
import { createGame, currentStep, peekNext, next, prev, setDead, endGame } from './game.js';
import { SoundBoard } from './audio.js';

const KEY = 'werwolf-game';
const $ = (id) => document.getElementById(id);
const audio = new SoundBoard('sounds/');

let mode = 'standard';
let chosen = new Set();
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

// --- Start-Bildschirm ----------------------------------------------------
function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
}

function checkItem({ value, text, checked, disabled, onChange }) {
  const li = document.createElement('li');
  const label = document.createElement('label');
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.value = value;
  cb.checked = checked;
  cb.disabled = !!disabled;
  cb.addEventListener('change', () => onChange(cb.checked));
  label.append(cb, text);
  li.append(label);
  return li;
}

function renderRoles() {
  $('roles').replaceChildren(
    ...rolesForMode(mode).map((r) =>
      checkItem({
        value: r.id,
        text: `${r.icon} ${r.name}`,
        checked: r.fixed || chosen.has(r.id),
        disabled: r.fixed,
        onChange: (on) => (on ? chosen.add(r.id) : chosen.delete(r.id)),
      }),
    ),
  );
}

function setMode(m) {
  mode = m;
  chosen = new Set(rolesForMode(m).map((r) => r.id));
  document.querySelectorAll('#modes button').forEach((b) => {
    b.classList.toggle('on', b.dataset.mode === m);
    b.setAttribute('aria-pressed', String(b.dataset.mode === m));
  });
  renderRoles();
}

// --- Spiel-Bildschirm ----------------------------------------------------
let soundGen = 0;
async function playSound(name) {
  const my = ++soundGen;
  const ok = await audio.play(name);
  if (my === soundGen) $('step-muted').hidden = ok; // nur wenn nicht überholt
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
  document.body.classList.toggle('day', !locked && currentStep(game).phase === 'day');
  for (const id of ['btn-next', 'btn-skip', 'btn-prev']) $(id).disabled = locked;

  if (locked) {
    const w = winnersFor(game.mode).find((x) => x.id === game.ended);
    $('phase').textContent = 'Spielende';
    $('step-icon').textContent = w.icon;
    $('step-label').textContent = w.label;
    $('up-next').textContent = '';
    $('btn-opt-play').hidden = true;
    return;
  }

  const step = currentStep(game);
  const n = peekNext(game);
  $('phase').textContent = `${step.phase === 'night' ? 'Nacht' : 'Tag'} ${game.round}`;
  $('step-icon').textContent = step.icon;
  $('step-label').textContent = step.label;
  $('up-next').textContent = `Als Nächstes: ${n.icon} ${n.label}`;
  $('btn-opt-play').hidden = !step.optional;
  audio.atmo(step.phase === 'night' ? 'atmo-nacht' : 'atmo-tag');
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
}

// --- Menü ------------------------------------------------------------------
function renderMenu() {
  $('dead-list').replaceChildren(
    ...rolesForMode(game.mode)
      .filter((r) => r.canDie && game.roles.includes(r.id))
      .map((r) =>
        checkItem({
          value: r.id,
          text: `${r.icon} ${r.name}`,
          checked: game.dead.includes(r.id),
          onChange: (on) => go(setDead(game, r.id, on), false),
        }),
      ),
  );
  const menuSounds = [
    { role: 'jaeger', sound: 'jaeger', text: '🏹 Jäger schießt' },
    { role: 'alter', sound: 'alter', text: '👴 Der Alte' },
  ].filter((s) => game.roles.includes(s.role));
  $('menu-sounds').replaceChildren(
    ...menuSounds.map((s) => {
      const b = document.createElement('button');
      b.textContent = s.text;
      b.addEventListener('click', () => {
        audio.resume();
        audio.play(s.sound); // Menü-Klicks lassen die 🔇-Anzeige des Schritts unberührt
      });
      return b;
    }),
  );
  $('menu-sounds').previousElementSibling.hidden = menuSounds.length === 0;
  $('winners').replaceChildren(
    ...winnersFor(game.mode).map((w) => {
      const b = document.createElement('button');
      b.textContent = `${w.icon} ${w.label}`;
      b.addEventListener('click', () => {
        audio.resume();
        $('menu').close();
        audio.stopAtmo();
        go(endGame(game, w.id), false);
        playSound(w.sound);
      });
      return b;
    }),
  );
}

// --- Ereignisse ----------------------------------------------------------
document.querySelectorAll('#modes button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
$('volume').addEventListener('input', (e) => audio.setVolume(Number(e.target.value)));

$('btn-start').addEventListener('click', async () => {
  await enterPlay();
  go(createGame(mode, [...chosen]), true);
});
$('btn-resume').addEventListener('click', async () => {
  await enterPlay();
  go(game, false);
});

$('btn-next').addEventListener('click', () => { audio.resume(); go(next(game), true); });
$('btn-skip').addEventListener('click', () => { audio.resume(); go(next(game), false); });
$('btn-prev').addEventListener('click', () => { audio.resume(); go(prev(game), false); });
$('btn-repeat').addEventListener('click', () => {
  audio.resume();
  const sound = game.ended ? winnersFor(game.mode).find((w) => w.id === game.ended).sound : currentStep(game).sound;
  playSound(sound);
});
$('btn-opt-play').addEventListener('click', () => {
  audio.resume();
  playSound(currentStep(game).sound);
});

$('btn-menu').addEventListener('click', () => {
  renderMenu();
  $('menu').showModal();
});
$('btn-close').addEventListener('click', () => $('menu').close());
$('btn-new').addEventListener('click', () => {
  $('menu').close();
  audio.stopAtmo();
  releaseAwake();
  lastKey = null;
  game = null;
  saveGame();
  document.body.classList.remove('day');
  $('btn-resume').hidden = true;
  show('start');
});

// --- Init --------------------------------------------------------------------
setMode('standard');
audio.setVolume(Number($('volume').value));
game = loadGame();
$('btn-resume').hidden = !game;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
