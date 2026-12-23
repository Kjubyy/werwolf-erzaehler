import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const ORIGIN = 'https://werwolf.test';
const later = (value, ms = 5) => new Promise((res) => setTimeout(() => res(value), ms));

// sw.js in einer Sandbox laden: Cache und Netz sind Attrappen, die Handler landen in `handlers`
function loadWorker({ cached = null } = {}) {
  const handlers = {};
  const puts = [];
  const cache = {
    match: async (req) => (cached && (typeof req === 'string' ? req : req.url) === cached.url ? cached.res : undefined),
    put: (req, res) => later(null).then(() => { puts.push(req.url); }),
    addAll: async () => {}, add: async () => {},
  };
  const net = { ok: true, status: 200, clone() { return this; } };
  vm.runInNewContext(code, {
    self: { addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting() {}, clients: { claim() {} }, registration: { scope: `${ORIGIN}/` } },
    caches: { open: async () => cache, keys: async () => [], delete: async () => true },
    fetch: () => later(net),
    location: { origin: ORIGIN },
    URL, Request: class { constructor(u) { this.url = u; } }, Response: { error: () => ({ error: true }) },
  });
  return { handlers, puts, net };
}

// Nachbau der Browser-Regel: waitUntil nach dem Handler nur, solange respondWith oder ein waitUntil offen ist
function fetchEvent(url) {
  let open = 0;
  let finished = false;
  const errors = [];
  const promises = [];
  const track = (p) => { open++; const t = Promise.resolve(p).finally(() => { open--; if (open === 0) finished = true; }); promises.push(t); return t; };
  const ev = {
    request: { url, method: 'GET', mode: 'cors' },
    respondWith(p) { ev.response = track(p); },
    waitUntil(p) {
      if (finished) { errors.push('InvalidStateError'); throw new Error('InvalidStateError'); }
      track(p);
    },
  };
  return { ev, errors, settle: async () => { for (let i = 0; i < 5; i++) await Promise.allSettled(promises); await later(null, 30); } };
}

test('Service Worker: Aktualisierung im Hintergrund ist mit waitUntil abgesichert (aus dem Cache)', async () => {
  const url = `${ORIGIN}/js/app.js`;
  const old = { tag: 'alt' };
  const { handlers, puts } = loadWorker({ cached: { url, res: old } });
  const { ev, errors, settle } = fetchEvent(url);
  handlers.fetch(ev);
  assert.ok(ev.response, 'respondWith muss sofort im Handler laufen');
  assert.equal(await ev.response, old, 'Antwort kommt aus dem Cache');
  await settle();
  assert.deepEqual(errors, [], 'waitUntil nach dem Ende des Handlers');
  assert.deepEqual(puts, [url], 'Cache wurde nicht aktualisiert');
});

test('Service Worker: ohne Cache kommt die Antwort aus dem Netz und wird gespeichert', async () => {
  const url = `${ORIGIN}/styles.css`;
  const { handlers, puts, net } = loadWorker();
  const { ev, errors, settle } = fetchEvent(url);
  handlers.fetch(ev);
  assert.equal(await ev.response, net);
  await settle();
  assert.deepEqual(errors, []);
  assert.deepEqual(puts, [url]);
});
