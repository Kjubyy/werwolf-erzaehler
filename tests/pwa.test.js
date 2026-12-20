import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { SOUND_NAMES } from '../js/flow.js';

const root = new URL('../', import.meta.url);
const sw = readFileSync(new URL('sw.js', root), 'utf8');
const listed = (name) => [...sw.matchAll(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`, 'g'))]
  .flatMap((m) => [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]));

test('Service Worker cacht jede JS-Datei und die Shell', () => {
  const shell = listed('SHELL');
  for (const f of ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'icons/icon.svg']) assert.ok(shell.includes(f), f);
  for (const f of readdirSync(new URL('js/', root))) assert.ok(shell.includes(`js/${f}`), `js/${f}`);
  for (const f of shell) if (f !== './') assert.ok(existsSync(new URL(f, root)), `Datei fehlt: ${f}`);
});

test('Service Worker cacht jeden Sound aus SOUND_NAMES', () => {
  const sounds = listed('SOUNDS');
  assert.deepEqual([...sounds].sort(), SOUND_NAMES.map((n) => `sounds/${n}.mp3`).sort());
});

test('Manifest: Scope und Start relativ, Icons vorhanden', () => {
  const m = JSON.parse(readFileSync(new URL('manifest.webmanifest', root), 'utf8'));
  assert.equal(m.start_url, './');
  assert.equal(m.scope, './');
  for (const i of m.icons) assert.ok(existsSync(new URL(i.src, root)), i.src);
});
