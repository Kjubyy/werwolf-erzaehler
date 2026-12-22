import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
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

const tools = new URL('../tools/sound/', import.meta.url);
const readJson = (name) => JSON.parse(readFileSync(new URL(name, tools), 'utf8'));
const metrics = readJson('metrics.json');
const limits = readJson('limits.json');
const sources = readJson('sources.json');
const files = readdirSync(dir).filter((f) => f.endsWith('.mp3'));

// Noch nicht überarbeitete Dateien (verletzen die Grenzwerte). Jeder Werkstatt-Task streicht seine Namen; am Ende leer.
const PENDING = new Set([
  'abstimmung', 'abstimmung-2', 'alter', 'amor', 'bett-dorf', 'dieb', 'dorfdepp', 'ereignis',
  'ev-fledermaus', 'floetenspieler', 'floetenspieler-2', 'hauptmann', 'heiler', 'heiler-2', 'hexe', 'hexe-2',
  'jaeger-2', 'liebende', 'nacht', 'nacht-2', 'nacht-3', 'opfer', 'opfer-2', 'seherin',
  'seherin-2', 'sieg-dorf', 'sieg-floete', 'sieg-verliebte', 'sieg-werwoelfe', 'suendenbock', 'verzauberte',
  'verzauberte-2', 'werwolf-2', 'werwolf-3',
]);

test('Alle Sounds zusammen höchstens 20 MB, jede Datei höchstens 1 MiB', () => {
  let total = 0;
  for (const f of files) {
    const size = statSync(new URL(f, dir)).size;
    assert.ok(size <= limits.file_max_bytes, `${f}: ${size} Bytes`);
    total += size;
  }
  assert.ok(total <= limits.total_max_bytes, `zusammen ${total} Bytes`);
});

test('metrics.json ist aktuell (SHA-256 je Datei)', () => {
  for (const f of files) {
    const name = f.slice(0, -4);
    const sha = createHash('sha256').update(readFileSync(new URL(f, dir))).digest('hex');
    assert.equal(metrics[name]?.sha256, sha, `${name}: python3 tools/sound/check.py ${name}`);
  }
});

test('Grenzwerte je Klasse: Lautheit, True Peak, Stille, Mono, Naht, 44,1 kHz', () => {
  const bad = [];
  for (const [name, m] of Object.entries(metrics)) {
    if (PENDING.has(name)) continue;
    const c = limits.classes[m.class];
    const v = [];
    if (m.lufs < c.lufs[0] || m.lufs > c.lufs[1]) v.push(`LUFS ${m.lufs}`);
    if (m.tp > c.tp_max) v.push(`True Peak ${m.tp}`);
    for (const k of ['lead_ms', 'tail_ms', 'mono_malus', 'seam_db', 'seam_click', 'dip_db', 'onset_ms']) {
      if (c[`${k}_max`] !== undefined && m[k] !== undefined && m[k] > c[`${k}_max`]) v.push(`${k} ${m[k]}`);
    }
    if (m.sample_rate !== 44100) v.push(`${m.sample_rate} Hz`);
    if (v.length) bad.push(`${name}: ${v.join(', ')}`);
  }
  assert.deepEqual(bad, []);
});

test('Schleifen: Pegelloch dip_db gemessen, beim Bett höchstens 3 dB', () => {
  assert.equal(limits.classes.bett.dip_db_max, 3);
  for (const [name, m] of Object.entries(metrics)) {
    if (limits.loops.some((p) => name.startsWith(p))) assert.equal(typeof m.dip_db, 'number', name);
  }
});

test('Morgen: Hahn am Hit (Einsatz höchstens 300 ms)', () => {
  assert.equal(limits.classes.morgen.onset_ms_max, 300);
  for (const n of ['morgen', 'morgen-2', 'morgen-3']) assert.equal(metrics[n].class, 'morgen', n);
});

test('PENDING nennt nur vorhandene Dateien', () => {
  for (const n of PENDING) assert.ok(metrics[n], n);
});

test('LICENSES.md: keine CC-BY- oder GPL-Dateien aus Stendhal, keine verwaisten Zeilen', () => {
  for (const n of sources.stendhal.forbidden) assert.ok(!licenses.includes(`${n}.`), n);
  for (const m of licenses.matchAll(/^\| `([^`]+)\.mp3` \|/gm)) assert.ok(files.includes(`${m[1]}.mp3`), `Zeile ohne Datei: ${m[1]}`);
});
