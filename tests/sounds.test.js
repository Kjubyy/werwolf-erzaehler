import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { SOUND_NAMES } from '../js/flow.js';

const dir = new URL('../sounds/', import.meta.url);
const licenses = existsSync(new URL('LICENSES.md', dir)) ? readFileSync(new URL('LICENSES.md', dir), 'utf8') : '';

for (const name of SOUND_NAMES) {
  test(`Sound ${name}.mp3 vorhanden, CC0 belegt`, () => {
    const file = new URL(`${name}.mp3`, dir);
    assert.ok(existsSync(file), 'Datei fehlt');
    assert.ok(statSync(file).size < 1_500_000, 'größer als 1,5 MB');
    const line = licenses.split('\n').find((l) => l.includes(`\`${name}.mp3\``));
    assert.ok(line, 'Eintrag in LICENSES.md fehlt');
    assert.match(line, /CC0/, 'Lizenz ist nicht CC0');
    assert.match(line, /https?:\/\//, 'Quell-Link fehlt');
  });
}
