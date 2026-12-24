import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
// Aussagen über Oberfläche, die es nicht (mehr) gibt
const STALE = [
  ['index.html', /Rollenleiste/], ['index.html', /springt zu den Knöpfen/],
  ['README.md', /Rollenleiste/], ['README.md', /↓ zu den Knöpfen/],
  ['DESIGN.md', /Werkzeuge \(4 Spalten\)/], ['DESIGN.md', /button-tool/], ['DESIGN.md', /Buch-Serif kursiv/],
  ['DESIGN.md', /Umblättern\*\* beim Schrittwechsel: 0,45s/], ['DESIGN.md', /Figur wächst 0,7s/], ['DESIGN.md', /Tag 3,2s/],
  ['docs/vfx.md', /\| Tag \| 3,2 s \|/],
];

test('Hilfe und Doku beschreiben nur vorhandene Oberfläche', () => {
  for (const [f, re] of STALE) assert.ok(!re.test(read(f)), `${f}: veraltet ${re}`);
});
