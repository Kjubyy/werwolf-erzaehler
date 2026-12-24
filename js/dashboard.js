// Oberfläche der optionalen Spielerverwaltung: Spieler-Dialog, Sonderaktionen im Schritt, Verlauf im Menü.
// Alle Änderungen laufen über players.js; die App übergibt nur Zugriff auf den Spielstand.
import {
  assignableRoles, alivePlayers, player, setRole, setPlayerDead, addPlayer, usePotion, potionLocked, protect, lastProtected,
  setCard, revive, setMayor, toggleLover, toggleCharmed, charmedTonight, CHARMS_PER_NIGHT,
  shoot, setPotionTarget, savedBy, toggleSpared, killSpared, winnerNow, grievingLover, mayorDead, undo, history, withPlayerFields, uniqueNames, VILLAGER, publicLogText,
} from './players.js';
import { NIGHT, winnersFor } from './flow.js';

const $ = (id) => document.getElementById(id);

function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...kids.filter((x) => x != null));
  return e;
}

// Auswahl-Chips für Spieler (aria-pressed zeigt die Auswahl)
function chips(list, { pressed = () => false, disabled = () => false, note = () => null, seal = () => null, onPick, cls = '' }) {
  return el('div', { class: 'chips' }, ...list.map((p) => {
    const n = note(p);
    const skull = seal(p); // Totenkopf eines gesperrten Toten oder null
    const chip = el('button', {
      class: `chip ${cls}`.trim(), 'aria-pressed': String(pressed(p)), disabled: disabled(p), 'data-id': p.id,
      onclick: () => onPick(p),
    }, el('span', {}, p.name), n ? el('small', {}, n) : null);
    return skull ? sealChip(chip, skull) : chip;
  }));
}

// Unterzeile eines Spieler-Chips auf der Bühne: Die Bühne sehen alle mit offenen Augen,
// deshalb steht die Rolle nur bei Toten (deren Karte ist aufgedeckt). Mit der Hausregel bleiben die Karten verdeckt.
// Auch „Dorfbewohner“: So sieht der Erzähler, dass seine Antwort auf die Kartenfrage angekommen ist.
// Ein Spieler hatte eine Karte: „Werwolf“ wie in der Kartenfrage, nicht die Gruppe.
export function stageNote(g, p) {
  if (g.callDead || !p.dead || !p.role) return null;
  return cardChoices(g, true).find((r) => r.id === p.role)?.name ?? null;
}

// Wer steht unter „Wer ist heute Nacht gestorben?“ bzw. „Wer wurde verurteilt?“:
// bei der Abstimmung alle (früher Gestorbene gesperrt, siehe isSealed), beim Opfer die Lebenden und wer in dieser Runde starb.
export function victimChoices(g, stepId) {
  const w = withPlayerFields(g);
  if (stepId === 'abstimmung') return w.players;
  const last = lastDeaths(w);
  return w.players.filter((p) => !p.dead || last.get(p.id)?.round >= g.round);
}

// Tote sind auf der Bühne nur in derselben Runde und Hälfte (Nacht oder Tag) änderbar, in der sie starben.
// Korrekturen danach gehen über das Menü. Ohne Verlaufs-Eintrag (gekürzt) gilt der Tod als alt;
// Einträge ohne Schritt (ältere Spielstände) kennen die Hälfte nicht, dort zählt nur die Runde.
export function isSealed(g, id, stepId) {
  const w = withPlayerFields(g);
  if (!player(w, id)?.dead) return false;
  const death = lastDeaths(w).get(id);
  if (!death || death.round !== g.round) return true;
  return !!death.step && half(death.step) !== half(stepId);
}

// Bei der Abstimmung stirbt nur eine Person: Wer im Schritt dieser Runde schon als tot markiert ist, sperrt die anderen,
// bis die Wahl zurückgenommen ist. Folgetode (Verliebte, Schuss des Jägers) markieren die Fragen darunter, weitere das Menü.
export function condemned(g) {
  const w = withPlayerFields(g);
  const last = lastDeaths(w);
  return w.players.filter((p) => p.dead && p.id !== w.track.shot?.id && last.get(p.id)?.round === g.round && last.get(p.id).step === 'abstimmung');
}

// Fragt dieser Schritt, wen der Jäger mitnimmt? Sobald sein Tod aus dieser Runde und Hälfte bekannt ist oder sein Schuss
// angetippt wurde (fired); nach der Wahl, solange sie noch änderbar ist. Er schießt nur einmal im Spiel.
export function asksShot(g, stepId, fired = false) {
  const w = withPlayerFields(g);
  if (!w.players.length || !g.roles.includes('jaeger') || !['opfer', 'abstimmung', 'sonderfaelle'].includes(stepId)) return false;
  if (w.track.shot) return !isSealed(g, w.track.shot.id, stepId);
  const hunter = w.players.find((p) => p.role === 'jaeger');
  return fired || (!!hunter?.dead && !isSealed(g, hunter.id, stepId));
}

// Morgen und Opfer zählen zur Nacht davor (wie in der Chronik)
const NIGHT_STEPS = new Set([...NIGHT.map((s) => s.id), 'morgen', 'opfer']);
const half = (stepId) => (NIGHT_STEPS.has(stepId) ? 'night' : 'day');

// Für jeden Spieler zählt sein letzter Tod (nach einer Wiederbelebung der neue).
function lastDeaths(w) {
  const last = new Map();
  eachDeath(w, (id, e) => last.set(id, e));
  return last;
}

// Gesperrter Chip eines Toten: Totenkopf statt Auswahl, nicht antippbar; für Screenreader „bereits tot“.
export function sealChip(button, skull) {
  button.classList.add('sealed');
  button.disabled = true;
  button.removeAttribute('aria-pressed'); // keine Auswahl mehr
  button.prepend(skull);
  button.append(el('span', { class: 'sr-only' }, ', bereits tot'));
  return button;
}

// Jeder Tod laut Verlauf in zeitlicher Folge: Vorher lebend, danach (nächster Eintrag bzw. jetzt) tot.
function eachDeath(w, visit) {
  w.log.forEach((e, i) => {
    const after = w.log[i + 1]?.before.players ?? w.players;
    for (const p of e.before?.players ?? []) {
      if (!p.dead && after.find((q) => q.id === p.id)?.dead) visit(p.id, e, i);
    }
  });
}

// Tote ohne bekannte Karte, der zuletzt Gestorbene zuerst (ohne Verlaufs-Eintrag hinten, in Spielerreihenfolge).
export function openCards(g) {
  const w = withPlayerFields(g);
  const at = new Map();
  eachDeath(w, (id, e, i) => at.set(id, i));
  return w.players.filter((p) => p.dead && !p.role).sort((a, b) => (at.get(b.id) ?? -1) - (at.get(a.id) ?? -1));
}

// Karten, die ein eben Gestorbener gehabt haben kann: noch nicht vergebene Rollen, dazu Dorfbewohner
// und Werwölfe (davon gibt es mehrere).
export function cardChoices(g, all = false) {
  const taken = new Set(withPlayerFields(g).players.map((p) => p.role));
  return assignableRoles(g)
    .filter((r) => all || r.id === VILLAGER || r.id === 'werwolf' || !taken.has(r.id))
    .map((r) => (r.id === 'werwolf' ? { ...r, name: 'Werwolf' } : r)); // eine Karte, nicht die Gruppe
}

// Entfernt el und lässt die Nachbarn auf der Bühne aus ihrer alten Lage nachrücken (FLIP, nur transform, 0,16 s).
// Karte und Bühnentexte bewegen sich nur, wenn sie nicht schon gleiten (die laufende Bewegung behält ihre Bahn).
function closeGap(gone) {
  const stage = gone.closest('.stage');
  if (!stage) { gone.remove(); return; }
  const text = stage.querySelector('.stage-text');
  const panel = gone.parentElement;
  const movers = [stage.querySelector('#step-card'), ...[...text.children].filter((e) => e !== panel), ...[...panel.children].filter((e) => e !== gone)]
    .filter((e) => e && !e.hidden && !e.getAnimations().some((a) => a.playState === 'running'));
  const before = movers.map((e) => e.getBoundingClientRect().top);
  gone.remove();
  const moves = movers.map((e, i) => {
    const dy = before[i] - e.getBoundingClientRect().top;
    return Math.abs(dy) >= 1 ? e.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 160, easing: 'cubic-bezier(0.33, 1, 0.68, 1)' }).finished : null;
  });
  // Die Verschiebung zählt zum Scroll-Bereich: Nach dem Nachrücken misst app.js die Maske (.more-below) neu
  Promise.allSettled(moves).then(() => stage.dispatchEvent(new Event('settled')));
}

export function initDashboard({ getGame, go: apply, finish, art, shotFired = () => false, onToggle = () => {} }) {
  let cardLock = 0; // bis hier sind die Kartenfrage-Chips gesperrt (Doppeltipp)
  let answered = null; // eben beantwortete Kartenfrage: blendet weich aus, wenn keine weitere nachrückt
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let enabled = false; // Schalter „Spieler-Dashboard“: aus = alles ausgeblendet, Daten bleiben im Spielstand
  const has = () => (getGame()?.players?.length ?? 0) > 0;
  // Entscheidet eine neue Eingabe das Spiel, endet es sofort. Nur beim Übergang: „Zurück ins Spiel“ und „Rückgängig“
  // beenden es nicht gleich wieder, dann bleibt der Knopf im Schritt.
  const go = (next) => {
    const cur = getGame();
    const added = (next.log?.at(-1)?.n ?? 0) > (cur.log?.at(-1)?.n ?? 0);
    const won = enabled && !cur.ended && added ? winnerNow(next) : null;
    const was = won && winnerNow(cur);
    if (won?.sure && !(was?.sure && was.id === won.id)) finish(next, won.id);
    else apply(next);
  };

  // --- Start-Bildschirm: Namen eintragen ---------------------------------
  // dieselbe Regel wie setPlayers: Zähler, Schnellstart-Info und neues Spiel nennen dieselbe Zahl
  const names = () => uniqueNames($('player-names').value.split('\n'));
  const countText = () => {
    const n = names().length;
    $('player-count').textContent = n ? `${n} Spieler` : 'Leer lassen für den Schnellstart ohne Namen.';
  };
  $('player-names').addEventListener('input', countText);

  // --- Spieler-Dialog -------------------------------------------------------
  function renderPlayers() {
    const g = getGame();
    if (!g) return;
    const roles = assignableRoles(g);
    const t = withPlayerFields(g).track;
    $('players-list').replaceChildren(...withPlayerFields(g).players.map((p) => {
      const badges = [];
      if (t.mayor === p.id) badges.push(['buergermeister', 'Bürgermeister']);
      if (t.lovers.includes(p.id)) badges.push(['liebende', 'verliebt']);
      if (t.charmed.includes(p.id)) badges.push(['verzauberte', 'verzaubert']);
      const select = el('select', { 'aria-label': `Rolle von ${p.name}`, onchange: (e) => go(setRole(getGame(), p.id, e.target.value || null)) },
        el('option', { value: '' }, 'Rolle …'),
        ...roles.map((r) => el('option', { value: r.id, selected: p.role === r.id }, r.name)));
      const dead = el('input', { type: 'checkbox', checked: p.dead, onchange: (e) => go(setPlayerDead(getGame(), p.id, e.target.checked)) });
      return el('li', { class: p.dead ? 'is-dead' : '' },
        el('span', { class: 'p-name' }, p.name, ...badges.map(([icon, text]) => {
          const b = el('span', { class: 'badge', title: text }, art(icon));
          b.append(el('span', { class: 'sr-only' }, text));
          return b;
        })),
        select,
        el('label', { class: 'p-dead' }, dead, 'tot'));
    }));
  }
  $('player-add').addEventListener('submit', (e) => {
    e.preventDefault();
    const g = getGame();
    const out = addPlayer(g, $('player-add-name').value);
    if (out !== g) { $('player-add-name').value = ''; go(out); }
    $('player-add-name').focus();
  });
  function openPlayers() {
    renderPlayers();
    $('players-dialog').showModal();
  }

  // Beim Opfer schauen alle hin: nur sagen, dass jemand überlebt hat, nie wer.
  function rescueHints(g, t) {
    const spared = t.spared[g.round];
    const kind = spared && !player(g, spared)?.dead ? savedBy(g, spared) : null;
    const lines = []; // steht der Heiler-Hinweis da, ist er der erste
    if (kind === 'protect') lines.push('Heute Nacht wurde jemand geschützt und lebt weiter.');
    if (t.heal === g.round && !player(g, t.healTarget)?.dead) lines.push('Heute Nacht wurde jemand geheilt und lebt weiter.');
    return lines.map((text, i) => el('div', { class: 'track-hint rescue', role: 'status' }, text,
      kind && i === 0 ? el('button', { class: 'quiet', onclick: () => go(killSpared(getGame())) }, 'Doch gestorben (z. B. durch Gift)') : null));
  }

  // --- Sonderaktionen im aktuellen Schritt ----------------------------------
  // Hexe ohne Namen nutzbar; die übrigen Helfer brauchen eingetragene Spieler.
  function renderTrack(step) {
    const g = getGame();
    const panel = $('track-panel');
    const parts = [];
    if (enabled && step && !g.ended) {
      const t = withPlayerFields(g).track;
      const alive = alivePlayers(g);
      if (step.id === 'hexe') {
        const potion = (kind, label) => {
          const used = t[kind];
          const locked = potionLocked(g, kind);
          return el('button', { class: 'chip potion', 'aria-pressed': String(!!used), disabled: locked, onclick: () => go(usePotion(getGame(), kind, !used)) },
            el('span', {}, label), el('small', {}, locked ? art('i-lock') : null, used ? `verbraucht in Nacht ${used}` : 'noch da'));
        };
        parts.push(el('p', { class: 'track-q' }, 'Tränke'), el('div', { class: 'chips' }, potion('heal', 'Heiltrank'), potion('poison', 'Gifttrank')));
        // Heute Nacht benutzt: festhalten, wen der Trank trifft (freiwillig, ohne Angabe geht es weiter)
        const died = lastDeaths(withPlayerFields(g));
        const target = (kind, question, list) => {
          if (!has() || t[kind] !== g.round) return;
          parts.push(el('p', { class: 'track-q' }, question), chips(list, {
            pressed: (p) => t[`${kind}Target`] === p.id,
            onPick: (p) => go(setPotionTarget(getGame(), kind, p.id)),
          }));
        };
        target('heal', 'Wen heilt sie?', withPlayerFields(g).players.filter((p) => !p.dead || (died.get(p.id)?.round === g.round && !isSealed(g, p.id, step.id))));
        target('poison', 'Wen vergiftet sie?', alive);
      }
      if (has() && step.id === 'heiler') {
        const last = lastProtected(g);
        parts.push(el('p', { class: 'track-q' }, 'Geschützt heute Nacht'), chips(alive, {
          pressed: (p) => t.protect[g.round] === p.id,
          disabled: (p) => p.id === last,
          note: (p) => (p.id === last ? 'letzte Nacht' : null),
          onPick: (p) => go(protect(getGame(), p.id)),
        }));
      }
      if (has() && step.id === 'amor') {
        parts.push(el('p', { class: 'track-q' }, `Verliebte (${t.lovers.length}/2)`), chips(withPlayerFields(g).players, {
          pressed: (p) => t.lovers.includes(p.id),
          onPick: (p) => go(toggleLover(getGame(), p.id)),
        }));
      }
      if (has() && step.id === 'floetenspieler') {
        const now = charmedTonight(g);
        const before = (p) => t.charmed.includes(p.id) && !now.includes(p.id);
        const full = now.length >= CHARMS_PER_NIGHT;
        parts.push(el('p', { class: 'track-q' }, `Heute Nacht verzaubert (${now.length}/${CHARMS_PER_NIGHT})`), chips(alive, {
          cls: 'charm',
          pressed: (p) => now.includes(p.id),
          // verzaubert sich nicht selbst; frühere bleiben verzaubert; nach zweien ist Schluss, bis eine Wahl zurückgenommen ist
          disabled: (p) => !now.includes(p.id) && (p.role === 'floetenspieler' || before(p) || full),
          note: (p) => (p.role === 'floetenspieler' ? 'Flötenspieler' : before(p) ? 'schon verzaubert' : null),
          onPick: (p) => go(toggleCharmed(getGame(), p.id)),
        }));
      }
      if (has() && step.id === 'hauptmann') {
        parts.push(el('p', { class: 'track-q' }, 'Bürgermeister'), chips(alive, {
          pressed: (p) => t.mayor === p.id,
          onPick: (p) => go(setMayor(getGame(), p.id)),
        }));
      }
      if (has() && (step.id === 'opfer' || step.id === 'abstimmung')) {
        const victims = victimChoices(g, step.id);
        const night = step.id === 'opfer';
        const verdict = night ? [] : condemned(g);
        const question = el('p', { class: 'track-q' }, night ? 'Wer ist heute Nacht gestorben?' : 'Wer wurde verurteilt?',
          verdict.length ? el('small', {}, ' Zum Ändern erst die Auswahl zurücknehmen.') : null);
        parts.push(question, chips(victims, {
          cls: 'death',
          disabled: (p) => verdict.length > 0 && !p.dead,
          seal: (p) => (isSealed(g, p.id, step.id) ? art('totenkopf') : null),
          pressed: (p) => p.dead,
          note: (p) => stageNote(g, p),
          onPick: (p) => {
            const cur = getGame();
            if (p.dead) go(revive(cur, p.id));
            else if (night && savedBy(cur, p.id)) go(toggleSpared(cur, p.id));
            else go(setPlayerDead(cur, p.id, true));
          },
        }));
        if (night) parts.push(...rescueHints(g, t));
      }
      const shot = asksShot(g, step.id, shotFired());
      if (shot) {
        parts.push(el('p', { class: 'track-q' }, 'Wen nimmt der Jäger mit?',
          t.shot ? el('small', {}, ' Zum Ändern erst die Auswahl zurücknehmen.') : null), chips(withPlayerFields(g).players.filter((p) => (!p.dead && p.role !== 'jaeger') || p.id === t.shot?.id), {
          cls: 'death shot',
          disabled: (p) => !!t.shot && t.shot.id !== p.id,
          pressed: (p) => t.shot?.id === p.id,
          note: (p) => stageNote(g, p),
          onPick: (p) => go(shoot(getGame(), p.id)),
        }));
      }
      if (has() && (step.id === 'opfer' || step.id === 'abstimmung' || (shot && t.shot))) {
        // Die Karte wird beim Tod aufgedeckt: Ohne diese Angabe riefe die App die tote Rolle weiter auf.
        // Über alle Toten, nicht nur die Liste: Eine übergangene Frage kommt so wieder.
        // Immer nur eine Frage; die nächste rückt nach der Antwort nach.
        const [p, ...rest] = g.callDead ? [] : openCards(g); // Hausregel: keine Karte aufgedeckt, keine Kartenfrage
        if (p) {
          const wait = cardLock - performance.now();
          let q;
          const cards = chips(cardChoices(g), {
            disabled: () => wait > 0,
            onPick: (r) => { cardLock = performance.now() + 400; answered = q; go(setCard(getGame(), p.id, r.id)); },
          });
          // nachgerückte Frage erst nach kurzer Pause antippbar: ein Doppeltipp beantwortet nicht zwei
          if (wait > 0) setTimeout(() => cards.querySelectorAll('button').forEach((b) => { b.disabled = false; }), wait);
          q = el('div', { class: 'card-q' },
            el('p', { class: 'track-q' }, `Welche Karte hatte ${p.name}?`, rest.length ? el('small', {}, ` noch ${rest.length} offen`) : null),
            cards);
          parts.push(q);
        } else if (answered && !reduced.matches) {
          // letzte Frage beantwortet: Sie blendet aus (0,2 s) und gibt dann ihren Platz frei, statt schlagartig zu verschwinden.
          // Die Antwort steht ab sofort als Unterzeile am toten Chip. Der Platz klappt per FLIP zu (nur transform):
          // Was unter oder über der Frage steht, rückt aus seiner alten Lage nach (die Bühne zentriert neu).
          const q = answered;
          q.inert = true;
          q.classList.add('leaving');
          parts.push(q);
          q.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-out', fill: 'forwards' }).finished
            .then(() => closeGap(q), () => q.remove());
        }
      }
      // Der unsichere Sieg des Flötenspielers (Karte nicht zugeordnet, Gift oder Jäger offen) steht nur bei ihm selbst:
      // Die anderen Schritte sehen auch die Mitspieler
      const won = has() ? winnerNow(g) : null;
      if (won && (won.sure || won.id !== 'floete' || step.id === 'floetenspieler')) {
        const text = won.id === 'floete' ? `Alle anderen Lebenden sind verzaubert.${won.sure ? '' : ' Lebt der Flötenspieler noch, hat er gewonnen.'}`
          : won.sure ? 'Das Spiel ist entschieden.' : 'Das Spiel ist entschieden, falls niemand mehr stirbt (Schuss des Jägers, Gift).';
        parts.push(el('div', { class: 'track-hint', role: 'status' }, text,
          el('button', { class: 'quiet', onclick: () => finish(getGame(), won.id) }, winnersFor(g.mode).find((w) => w.id === won.id).label)));
      }
      // Folgen nur vorschlagen, nie selbst ausführen
      const lover = has() ? grievingLover(g) : null;
      if (lover) {
        parts.push(el('div', { class: 'track-hint', role: 'status' }, `Verliebt: ${lover.name} stirbt aus Kummer mit.`,
          el('button', { class: 'quiet', onclick: () => go(setPlayerDead(getGame(), lover.id, true)) }, `${lover.name} auch tot markieren`)));
      }
      const mayor = has() ? mayorDead(g) : null;
      if (mayor) {
        parts.push(el('div', { class: 'track-hint', role: 'status' }, `${mayor.name} war Bürgermeister und ernennt einen Nachfolger:`,
          chips(alive, { onPick: (p) => go(setMayor(getGame(), p.id)) })));
      }
    }
    answered = null;
    panel.hidden = parts.length === 0;
    panel.replaceChildren(...parts);
    document.body.classList.toggle('track', parts.length > 0); // Eingabe-Schritt: liegende Karte, mehr Platz
  }

  // --- Menü: Spieler-Übersicht und Verlauf ---------------------------------
  function renderMenu() {
    $('players-title').hidden = $('players-summary').hidden = !enabled;
    if (!enabled) { $('log-title').hidden = $('log-list').hidden = $('btn-undo').hidden = true; return; }
    const g = getGame();
    const w = withPlayerFields(g);
    const alive = alivePlayers(w).length;
    $('players-summary').replaceChildren(
      el('span', { class: 'note' }, w.players.length ? `${alive} von ${w.players.length} leben` : 'Optional: Namen, Rollen, Tränke, Verliebte'),
      el('button', { onclick: openPlayers }, w.players.length ? 'Spieler verwalten' : 'Spieler eintragen'),
    );
    const log = history(w);
    $('log-title').hidden = $('log-list').hidden = $('btn-undo').hidden = log.length === 0;
    $('log-list').replaceChildren(...log.slice(0, 30).map((e) => el('li', {}, el('span', { class: 'log-when' }, e.phase), ' ', publicLogText(g, e.text))));
    if (log[0]) $('btn-undo').textContent = `Rückgängig: ${publicLogText(g, log[0].text)}`;
  }
  $('btn-undo').addEventListener('click', () => go(undo(getGame())));

  function setEnabled(on) {
    enabled = !!on;
    document.querySelectorAll('.dash-toggle').forEach((c) => { c.checked = enabled; });
    $('players-setup').hidden = !enabled;
    if (!enabled && $('players-dialog').open) $('players-dialog').close();
  }
  document.querySelectorAll('.dash-toggle').forEach((c) => c.addEventListener('change', (e) => {
    setEnabled(e.target.checked);
    onToggle(enabled);
  }));

  return {
    get enabled() { return enabled; },
    setEnabled,
    namesForNewGame: names,
    setNames(list) { $('player-names').value = list.join('\n'); countText(); },
    renderTrack,
    renderMenu,
    refresh() {
      if ($('players-dialog').open) renderPlayers();
      if ($('menu').open) renderMenu();
    },
    player: (id) => player(getGame(), id),
  };
}
