#!/usr/bin/env python3
"""Holt die Rohquellen aus sources.json nach tools/raw/<quelle>/ und hält sie in sources.lock.json fest
(Commit-SHA, Pfad und SHA-256 je Datei). Prüft je Quelle die Lizenzzeile.
Aufruf: python3 tools/sound/fetch.py [quelle ...] [--alt]
  --alt: holt zusätzlich sounds/*.mp3 des Basis-Commits alt_commit (sources.json) nach tools/raw/alt/
         (Material für Überarbeitungen; so verarbeitet ein Rezept nie sein eigenes Ergebnis erneut).
Downloads sind fremde Daten: dieses Skript liest sie nur als Dateien, es führt nichts daraus aus."""
import fnmatch
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.request
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
RAW = os.environ.get('RAW') or os.path.join(ROOT, 'tools', 'raw')
LOCK = os.path.join(HERE, 'sources.lock.json')


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def git(*args, cwd=None):
    return subprocess.run(['git', *args], cwd=cwd, capture_output=True, text=True, check=True).stdout


def resolve(repo, ref):
    """Branch/Tag → Commit-SHA (ein voller SHA bleibt, wie er ist)."""
    if re.fullmatch(r'[0-9a-f]{40}', ref):
        return ref
    out = git('ls-remote', repo, ref)
    if not out.strip():
        raise SystemExit(f'{repo}: Ref {ref} nicht gefunden')
    return out.split()[0]


def stendhal_ok(text, name):
    """Lizenz einer Stendhal-Datei aus doc/sources/audio-sfx.txt: Zeile 'muster  urheber; lizenz; quelle'.
    Muster wie 'laugh-evil-[01-02].ogg' oder 'bat-1.*'."""
    for line in text.splitlines():
        parts = line.split(None, 1)
        if len(parts) < 2 or ';' not in parts[1]:
            continue
        pat = re.sub(r'\[(\d+)-(\d+)\]', lambda m: '(' + '|'.join(str(i).zfill(len(m.group(1)))
                                                                   for i in range(int(m.group(1)), int(m.group(2)) + 1)) + ')',
                     re.escape(parts[0]).replace(r'\[', '[').replace(r'\]', ']').replace(r'\-', '-'))
        pat = pat.replace(r'\.\*', r'\..*').replace(r'\*', '.*')
        if re.fullmatch(pat, name + '.ogg') or re.fullmatch(pat, name + '.flac'):
            lic = parts[1].split(';')[1].strip()
            return lic == 'CC0', lic
    return False, 'keine Zeile'


def check_license(src, cfg, lic_text, key, path):
    rule = cfg['license_check']
    if rule == 'stendhal':
        ok, lic = stendhal_ok(lic_text, os.path.splitext(os.path.basename(path))[0])
        if not ok:
            raise SystemExit(f'{src}:{key}: Lizenz {lic} (nur CC0 erlaubt)')
        return 'CC0'
    needle = rule.split(':', 1)[1]
    if needle not in lic_text:
        raise SystemExit(f'{src}: Lizenzdatei enthält „{needle}“ nicht')
    return 'CC0'


def fetch_git(src, cfg, lock):
    sha = lock.get(src, {}).get('commit') or resolve(cfg['repo'], cfg['ref'])
    repo = os.path.join(RAW, src, '.repo')
    if not os.path.isdir(os.path.join(repo, '.git')):
        os.makedirs(repo, exist_ok=True)
        git('init', '-q', repo)
        git('remote', 'add', 'origin', cfg['repo'], cwd=repo)
    git('fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', sha, cwd=repo)
    tree = git('ls-tree', '-r', '--name-only', sha, cwd=repo).splitlines()

    def find(spec):
        if not spec.startswith('glob:'):
            return spec
        hits = [p for p in tree if fnmatch.fnmatch(p, spec[5:])]
        if len(hits) != 1:
            raise SystemExit(f'{src}: Muster {spec} trifft {len(hits)} Dateien: {hits[:5]}')
        return hits[0]

    def blob(path):
        out = os.path.join(RAW, src, path)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        data = subprocess.run(['git', 'show', f'{sha}:{path}'], cwd=repo, capture_output=True, check=True).stdout
        with open(out, 'wb') as f:
            f.write(data)
        return out

    lic_path = find(cfg['license_file'])
    lic_text = open(blob(lic_path), encoding='utf-8', errors='replace').read()
    files = {}
    for key, spec in cfg['files'].items():
        own = None  # eigene Lizenzdatei dieser Datei: { "path": …, "license_file": … }
        if isinstance(spec, dict):
            spec, own = spec['path'], spec['license_file']
        path = find(spec)
        text = open(blob(own), encoding='utf-8', errors='replace').read() if own else lic_text
        lic = check_license(src, cfg, text, key, path)
        files[key] = {'path': path, 'sha256': sha256(blob(path)), 'license': lic,
                      'url': f"{cfg['repo']}/blob/{sha}/{path}"}
        if own:
            files[key]['license_file'] = f"{cfg['repo']}/blob/{sha}/{own}"
    return {'commit': sha, 'license_file': f"{cfg['repo']}/blob/{sha}/{lic_path}", 'credit': cfg['credit'], 'files': files}


def fetch_zip(src, cfg, lock):
    out = os.path.join(RAW, src)
    os.makedirs(out, exist_ok=True)
    zpath = os.path.join(out, os.path.basename(cfg['url']))
    if not os.path.exists(zpath) or sha256(zpath) != cfg['sha256']:
        with urllib.request.urlopen(cfg['url']) as r, open(zpath, 'wb') as f:
            shutil.copyfileobj(r, f)
    if sha256(zpath) != cfg['sha256']:
        raise SystemExit(f'{src}: SHA-256 des Archivs passt nicht')
    with zipfile.ZipFile(zpath) as z:
        for m in z.namelist():
            if m.startswith('/') or '..' in m.split('/'):
                raise SystemExit(f'{src}: unsicherer Pfad im Archiv: {m}')
        z.extractall(out)
    lic_text = open(os.path.join(out, cfg['license_file']), encoding='utf-8', errors='replace').read()
    files = {}
    for key, path in cfg['files'].items():
        check_license(src, cfg, lic_text, key, path)
        files[key] = {'path': path, 'sha256': sha256(os.path.join(out, path)), 'license': 'CC0', 'url': cfg['url']}
    return {'release': cfg['url'], 'sha256': cfg['sha256'], 'license_file': cfg['license_file'],
            'credit': cfg['credit'], 'files': files}


def load_sources():
    with open(os.path.join(HERE, 'sources.json'), encoding='utf-8') as f:
        return json.load(f)


def copy_alt():
    commit = load_sources()['alt_commit']
    out = os.path.join(RAW, 'alt')
    os.makedirs(out, exist_ok=True)
    for path in git('ls-tree', '--name-only', commit, 'sounds/', cwd=ROOT).splitlines():
        if path.endswith('.mp3'):
            data = subprocess.run(['git', 'show', f'{commit}:{path}'], cwd=ROOT, capture_output=True, check=True).stdout
            with open(os.path.join(out, os.path.basename(path)), 'wb') as f:
                f.write(data)
    print(f'alt: Sounds aus {commit[:7]} nach tools/raw/alt/ geschrieben')


def main(argv):
    sources = load_sources()
    del sources['alt_commit']
    lock = json.load(open(LOCK, encoding='utf-8')) if os.path.exists(LOCK) else {}
    if '--alt' in argv:
        copy_alt()
    names = [a for a in argv if not a.startswith('--')] or (list(sources) if '--alt' not in argv else [])
    for src in names:
        cfg = sources[src]
        entry = (fetch_git if cfg['kind'] == 'git' else fetch_zip)(src, cfg, lock)
        old = lock.get(src, {}).get('files', {})
        for key, f in entry['files'].items():
            if key in old and old[key]['sha256'] != f['sha256']:
                raise SystemExit(f'{src}:{key}: Datei hat sich gegenüber sources.lock.json geändert')
        lock[src] = entry
        with open(LOCK, 'w', encoding='utf-8') as f:  # nach jeder Quelle schreiben: ein späterer Fehler verliert nichts
            json.dump(lock, f, ensure_ascii=False, indent=1, sort_keys=True)
            f.write('\n')
        print(f"{src}: {len(entry['files'])} Dateien, {entry.get('commit', entry.get('sha256'))[:12]}")


if __name__ == '__main__':
    main(sys.argv[1:])
