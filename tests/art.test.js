import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ROLES } from '../js/roles.js';
import { NIGHT, DAY, CASES, winnersFor } from '../js/flow.js';

const root = new URL('../', import.meta.url);
const sprite = readFileSync(new URL('icons/sprite.svg', root), 'utf8');
const html = readFileSync(new URL('index.html', root), 'utf8');
const ids = (s) => [...s.matchAll(/<symbol id="([^"]+)"/g)].map((m) => m[1]);
// Die Oberfläche nutzt die Inline-Kopie in index.html; icons/sprite.svg ist die Quelle
const symbols = new Set(ids(html));
// Emoji und Bild-Symbole (Pfeile in Hilfetexten zur Tastenbeschreibung sind erlaubt)
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}☰↩↻⇥▸✕✎✓]/u;

test('Jede Rolle, jeder Schritt, jeder Fall und jeder Sieger hat eine vorhandene Figur', () => {
  const items = [...ROLES, ...NIGHT, ...DAY, ...CASES, ...winnersFor('neumond')];
  for (const it of items) {
    assert.ok(it.art, `${it.id}: art fehlt`);
    assert.ok(symbols.has(it.art), `${it.id}: Symbol „${it.art}“ fehlt im Sprite`);
    assert.equal(it.icon, undefined, `${it.id}: altes icon-Feld`);
  }
});

test('Alle im HTML und JS benutzten Sprite-Symbole existieren', () => {
  const files = ['index.html', ...readdirSync(new URL('js/', root)).map((f) => `js/${f}`)];
  for (const f of files) {
    const src = readFileSync(new URL(f, root), 'utf8');
    for (const [, id] of src.matchAll(/href="#([\w-]+)"/g)) assert.ok(symbols.has(id), `${f}: #${id}`);
    assert.ok(!/sprite\.svg#/.test(src), `${f}: externer Sprite-Verweis`);
    for (const [, id] of src.matchAll(/(?:art|artText)\('(i-[\w-]+)'/g)) assert.ok(symbols.has(id), `${f}: ${id}`);
  }
});

test('Kein Emoji in der Oberfläche', () => {
  for (const f of ['index.html', 'styles.css', ...readdirSync(new URL('js/', root)).map((x) => `js/${x}`)]) {
    const lines = readFileSync(new URL(f, root), 'utf8').split('\n');
    lines.forEach((l, i) => assert.ok(!EMOJI.test(l), `${f}:${i + 1}: ${l.trim().slice(0, 60)}`));
  }
});

test('Ein Symbol, eine Bedeutung: Wiederholen nur für Nochmal, Abspielen für Proben', () => {
  const lines = html.split('\n');
  for (const l of lines.filter((x) => x.includes('#i-repeat'))) assert.match(l, /id="btn-(repeat|replay)"/, `i-repeat zweckentfremdet: ${l.trim().slice(0, 70)}`);
  for (const l of lines.filter((x) => x.includes('data-preview'))) assert.match(l, /#i-play"/, `Probe ohne Abspiel-Symbol: ${l.trim().slice(0, 70)}`);
  assert.ok(symbols.has('i-play') && symbols.has('i-book'));
  for (const l of lines.filter((x) => x.includes('#i-volume'))) assert.doesNotMatch(l, /id="quick-title"/, 'i-volume steht für Lautstärke, nicht für Schnellaktionen');
  assert.ok(!lines.some((l) => l.includes('Der Pfeil spielt')), 'Erklärsatz als Krücke');
});

test('Inline-Sprite in index.html entspricht icons/sprite.svg', () => {
  assert.deepEqual(ids(html), ids(sprite));
  // gesamter Inhalt, nicht nur die IDs: geänderte Pfade in icons/sprite.svg müssen auch inline stehen
  const inner = sprite.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
  const block = html.match(/<svg id="sprite"[^>]*>([\s\S]*?)\n {2}<\/svg>/);
  assert.ok(block, 'index.html: <svg id="sprite"> nicht gefunden');
  assert.equal(block[1].trim(), inner, 'Inline-Sprite weicht von icons/sprite.svg ab (tools/build-sprite.py neu laufen lassen)');
  assert.match(html, /<body>\s*<svg id="sprite"/);
});

test('Totenkopf für gesperrte Tote: im Sprite und im Bildnachweis', () => {
  assert.ok(symbols.has('totenkopf'));
  assert.match(readFileSync(new URL('icons/LICENSES.md', root), 'utf8'), /\| totenkopf \| death-skull \|/);
});
