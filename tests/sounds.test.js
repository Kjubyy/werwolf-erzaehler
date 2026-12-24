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
    const c = limits.classes[m.class];
    const v = [];
    if (m.lufs < c.lufs[0] || m.lufs > c.lufs[1]) v.push(`LUFS ${m.lufs}`);
    if (m.tp > c.tp_max) v.push(`True Peak ${m.tp}`);
    for (const k of ['lead_ms', 'tail_ms', 'mono_malus', 'seam_db', 'seam_click', 'dip_db', 'onset_ms', 'hit_db']) {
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

test('Stinger: Hit-Lage hit_db gemessen (Hit vorn, nicht erst nach Sekunden)', () => {
  for (const c of ['stinger', 'morgen', 'stinger_leise']) assert.equal(limits.classes[c].hit_db_max, 7);
  for (const [name, m] of Object.entries(metrics)) {
    if (limits.classes[m.class].hit_db_max !== undefined) assert.equal(typeof m.hit_db, 'number', name);
  }
});

test('Morgen: Hahn am Hit (Einsatz höchstens 300 ms)', () => {
  assert.equal(limits.classes.morgen.onset_ms_max, 300);
  for (const n of ['morgen', 'morgen-2', 'morgen-3']) assert.equal(metrics[n].class, 'morgen', n);
});

test('LICENSES.md: keine CC-BY- oder GPL-Dateien aus Stendhal, keine verwaisten Zeilen', () => {
  for (const n of sources.stendhal.forbidden) assert.ok(!licenses.includes(`${n}.`), n);
  for (const m of licenses.matchAll(/^\| `([^`]+)\.mp3` \|/gm)) assert.ok(files.includes(`${m[1]}.mp3`), `Zeile ohne Datei: ${m[1]}`);
});

const licenseText = readFileSync(new URL('LICENSES.md', dir), 'utf8');

test('LICENSES.md: Nachweis nennt jede neue Quelle, Musik-Zeilen die verwendeten Samples', () => {
  const head = licenseText.slice(licenseText.indexOf('Nachweis je Quelle'), licenseText.indexOf('| Datei |'));
  for (const q of ['arianne/stendhal', 'aniket-patra-1998/farm-game', 'Diabl0269/agentsynth-sound-packs']) assert.ok(head.includes(q), q);
  assert.match(head.split('\n').find((l) => l.includes('arianne/stendhal')), /Lizenz je Datei/);
  for (const line of licenseText.split('\n').filter((l) => l.startsWith('| `mus-') && l.includes('core.zip'))) {
    assert.match(line, /Samples: [\w-]+ \([\w, ]+\)/, line.slice(0, 40));
  }
});

test('tools/mix-sounds.py erzeugt keine entfernten Sounds mehr', () => {
  const script = readFileSync(new URL('../mix-sounds.py', tools), 'utf8');
  assert.doesNotMatch(script, /jaeger-?2|bett[-_]dorf/);
});

test('Hörprobe-Seite liegt in tools/ und steht nicht im Service Worker (veröffentlicht bis zur Abnahme)', () => {
  const page = new URL('../tools/hoerprobe.html', import.meta.url);
  assert.ok(existsSync(page), 'tools/hoerprobe.html fehlt');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(!sw.includes('hoerprobe'), 'Hörprobe steht im Service Worker');
});
