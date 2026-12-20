import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { pickEvent, EVENT_COOLDOWN, EVENT_AFTER_FX, LEVELS, DEFAULT_LEVELS } from '../js/audio.js';
import { SOUND_NAMES } from '../js/flow.js';

test('Umgebungs-Ereignis: Abklingzeit je Ereignis', () => {
  const last = new Map([['eule', 100]]);
  const first = () => 0;
  assert.equal(pickEvent(['eule', 'wind'], last, 100 + EVENT_COOLDOWN - 1, { random: first }), 'wind');
  assert.equal(pickEvent(['eule'], last, 100 + EVENT_COOLDOWN - 1), null);
  assert.equal(pickEvent(['eule'], last, 100 + EVENT_COOLDOWN), 'eule');
});

test('Umgebungs-Ereignis: nicht direkt nach einem Rollen-Sound', () => {
  assert.equal(pickEvent(['eule'], new Map(), 10, { fxEnd: 10 - EVENT_AFTER_FX + 1 }), null);
  assert.equal(pickEvent(['eule'], new Map(), 10, { fxEnd: 10 - EVENT_AFTER_FX }), 'eule');
  assert.equal(pickEvent([], new Map(), 10), null);
});

test('Vier Ebenen mit Standardpegel', () => {
  assert.deepEqual(LEVELS, ['fx', 'atmo', 'bed', 'ev']);
  for (const k of LEVELS) assert.ok(DEFAULT_LEVELS[k] > 0 && DEFAULT_LEVELS[k] <= 1);
});

test('Jeder Sound liegt als Datei vor und ist nicht leer', () => {
  for (const n of SOUND_NAMES) {
    const f = new URL(`../sounds/${n}.mp3`, import.meta.url);
    assert.ok(existsSync(f), n);
    assert.ok(statSync(f).size > 5000, `${n} zu klein`);
  }
});
