// tests/deploy.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const workflow = readFileSync(new URL('.github/workflows/pages.yml', root), 'utf8');
const copied = workflow.match(/cp -r (.+) _site\//)[1].trim().split(/\s+/);
const sw = readFileSync(new URL('sw.js', root), 'utf8');
const listed = (source, name) => [...source.matchAll(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`, 'g'))]
  .flatMap((m) => [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]));

// Leere Liste = sw.js nicht mehr lesbar (umbenannt, anders geschrieben): dann prüfte der Test nichts
function assertCovered(source) {
  for (const name of ['SHELL', 'ASSETS', 'SOUNDS']) {
    const files = listed(source, name);
    assert.ok(files.length > 0, `Liste ${name} aus sw.js ist leer`);
    for (const f of files) {
      if (f === './') continue;
      assert.ok(copied.includes(f.split('/')[0]), `${f} fehlt im Artefakt`);
    }
  }
}

test('Deploy-Artefakt enthält jede Datei, die der Service Worker cacht', () => {
  assertCovered(sw);
});

test('Deploy-Prüfung schlägt fehl, wenn eine Dateiliste leer gelesen wird', () => {
  for (const name of ['SHELL', 'ASSETS', 'SOUNDS']) {
    const broken = sw.replace(`const ${name} = [`, `const ${name}_NEU = [`);
    assert.throws(() => assertCovered(broken), new RegExp(`Liste ${name} aus sw\\.js ist leer`));
  }
});

test('Deploy-Artefakt veröffentlicht keine Entwickler-Dateien', () => {
  for (const p of ['docs', 'tests', 'tools', '.claude', '.impeccable', '.github', 'package.json', 'README.md', 'PRODUCT.md', 'DESIGN.md']) {
    assert.ok(!copied.includes(p), `${p} darf nicht veröffentlicht werden`);
  }
});

test('Deploy läuft erst nach grünen Tests', () => {
  assert.match(workflow, /needs:\s*test/);
  assert.match(workflow, /npm test/);
});

// TEMPORÄR bis zur Hörprobe-Abnahme: danach diesen Test durch „nichts aus tools/“ ersetzen
test('Aus tools/ wird nur die Hörprobe veröffentlicht (bis zur Abnahme)', () => {
  const commands = workflow.split('\n').filter((l) => !l.trim().startsWith('#') && /\btools\b/.test(l)).map((l) => l.trim());
  assert.deepEqual(commands, ['mkdir _site/tools', 'cp tools/hoerprobe.html _site/tools/']);
  assert.match(workflow, /TEMPORÄR bis Hörprobe-Abnahme/);
});
