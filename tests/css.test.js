import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const block = (from, to) => css.slice(css.indexOf(from), css.indexOf(to));

test('Titel und Einrichtung nutzen nur Schrift- und Abstandsstufen', () => {
  const b = block('/* --- Start: Buchdeckel', '/* ===== Bedienelemente');
  assert.ok(b.length > 1000, 'Block nicht gefunden');
  const sizes = b.match(/font-size:\s*[\d.]+rem/g) ?? [];
  assert.deepEqual(sizes, [], `Schriftgrößen außerhalb der Stufen: ${sizes.join(', ')}`);
  const spaces = b.match(/(?:^|[;{\s])(?:gap|padding[\w-]*|margin[\w-]*)\s*:[^;]*\d+px/gm) ?? [];
  assert.deepEqual(spaces, [], `px-Abstände: ${spaces.join(' | ')}`);
});

test('Primärfarben folgen Tag und Nacht, keine Sonderfarbe für Weiter', () => {
  assert.match(block('body.day {', '/* Nachts gedimmt'), /--primary-bg:/);
  assert.match(block('body.night {', '/* Spielende'), /--primary-line: #b8913f/);
  assert.ok(!/#btn-next[^{]*\{[^}]*#b8913f/.test(css), 'Sonderregel für den Weiter-Rand');
  assert.ok(!/#3c4a86|#d9935a/.test(css), 'Chronik-Farben außerhalb der Tokens');
});

test('Karten: jede Höhe trägt den gemeinsamen Faktor 0,8', () => {
  assert.match(css, /--card-scale: 0\.8;/);
  const heights = css.match(/--card-h:[^;]*;/g) ?? [];
  assert.ok(heights.length >= 8, `nur ${heights.length} Kartenhöhen gefunden`);
  assert.deepEqual(heights.filter((h) => !h.includes('var(--card-scale)')), []);
});
