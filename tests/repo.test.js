// tests/repo.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative, sep } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
const tracked = git('ls-files').split('\n').filter(Boolean);
const textFiles = tracked.filter((f) => /\.(md|js|cjs|mjs|html|css|json|webmanifest|py|sh|txt|yml)$/.test(f) && !f.startsWith('.claude/skills/'));

test('Keine internen Container-Pfade in getrackten Textdateien', () => {
  const pattern = new RegExp(['/tmp/claude', '-\\d'].join('') + '|' + ['/root/', '\\.claude'].join(''));
  for (const f of textFiles) {
    const s = readFileSync(join(root, f), 'utf8');
    assert.ok(!pattern.test(s), `interner Pfad in ${f}`);
  }
});

test('.gitignore deckt Arbeits- und Ausgabeordner ab', () => {
  const samples = ['tools/raw/x.wav', 'tools/out/x.mp3', 'package/x.js', 'paket.tgz', '__pycache__/x.pyc',
    'test-results/x.png', '.impeccable/live/x.json', '.claude/skills/impeccable/scripts/bin/x'];
  for (const p of samples) {
    assert.doesNotThrow(() => git('check-ignore', '-q', '--no-index', p), `nicht ignoriert: ${p}`);
  }
});

const walk = (dir) => readdirSync(dir).flatMap((n) => {
  if (n.startsWith('.')) return []; // z. B. .DS_Store
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

test('docs/README.md verlinkt jede Datei in docs/', () => {
  const docs = join(root, 'docs');
  const index = readFileSync(join(docs, 'README.md'), 'utf8');
  for (const f of walk(docs)) {
    const rel = relative(docs, f).split(sep).join('/');
    if (rel === 'README.md') continue;
    assert.ok(index.includes(`](${rel})`), `docs/${rel} fehlt im Index`);
  }
});

test('npm run e2e startet jedes E2E-Skript', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  for (const f of readdirSync(join(root, 'tests/e2e')).filter((n) => n.endsWith('.cjs') && n !== 'lib.cjs')) { // lib.cjs: nur Helfer
    assert.ok(pkg.scripts.e2e.includes(`tests/e2e/${f}`), `${f} fehlt in npm run e2e`);
  }
  assert.ok(pkg.engines?.node, 'engines.node fehlt');
});

test('Lizenzdateien vorhanden', () => {
  for (const f of ['vendor/LICENSE-three.txt', '.claude/skills/impeccable/LICENSE', '.claude/skills/impeccable/NOTICE.md', 'fonts/OFL.txt', 'sounds/LICENSES.md', 'icons/LICENSES.md']) {
    assert.ok(tracked.includes(f), `${f} fehlt`);
  }
});

// npm test lädt js/app.js und sw.js nicht: Syntaxfehler fielen sonst erst im Browser auf.
test('Alle Skripte in js/ und sw.js sind syntaktisch gültig', () => {
  const files = [...walk(join(root, 'js')).filter((f) => f.endsWith('.js')), join(root, 'sw.js')];
  for (const f of files) {
    assert.doesNotThrow(() => execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }), relative(root, f));
  }
});

test('Hinweise zur Probe sind Statusmeldungen (Bildschirmleser)', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const id of ['mix-note', 'test-tone-note']) assert.match(html, new RegExp(`id="${id}" role="status"`));
});
