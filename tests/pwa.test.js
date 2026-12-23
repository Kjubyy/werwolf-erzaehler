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

test('Service Worker lässt Werkstatt-Seiten in tools/ in Ruhe (nicht im Offline-Cache, nicht durch die App ersetzt)', () => {
  const handlers = {};
  const self = { addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting() {}, clients: { claim() {} },
    registration: { scope: 'http://x/werwolf-erzaehler/' } };
  const cache = { match: async () => undefined, put: async () => {} };
  new Function('self', 'caches', 'location', 'fetch', sw)(self, { open: async () => cache }, { origin: 'http://x' },
    async () => ({ ok: true, clone: () => ({}) }));
  const handled = (url, mode) => {
    let responded = false;
    handlers.fetch({ request: { url, mode, method: 'GET' }, respondWith: () => { responded = true; }, waitUntil: () => {} });
    return responded;
  };
  assert.equal(handled('http://x/werwolf-erzaehler/tools/hoerprobe.html', 'navigate'), false);
  assert.equal(handled('http://x/werwolf-erzaehler/index.html', 'navigate'), true);
  // nur der Ordner tools/ direkt im Scope, nicht jeder Pfad, der „/tools/“ enthält
  assert.equal(handled('http://x/werwolf-erzaehler/js/tools/x.js', 'no-cors'), true);
  assert.equal(handled('http://x/tools/index.html', 'navigate'), true);
});
