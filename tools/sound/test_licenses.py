#!/usr/bin/env python3
"""Tests der Lizenzpflege und der Quellen-Pins. Aufruf: python3 tools/sound/test_licenses.py"""
import json
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import fetch  # noqa: E402
import licenses  # noqa: E402

BASE = '662e57d'


def test_eigener_cue_hat_quell_link():
    line = licenses.line_for('x', {'note': 'n', 'refs': ['eigen']}, {}, {})
    assert 'https://github.com/kjubyy/werwolf-erzaehler/tree/main/tools/sound' in line, line
    assert 'CC0' in line


def test_alt_kommt_aus_dem_basis_commit():
    with tempfile.TemporaryDirectory() as tmp:
        old, fetch.RAW = fetch.RAW, tmp
        try:
            os.makedirs(os.path.join(tmp, 'alt'))
            path = os.path.join(tmp, 'alt', 'ereignis.mp3')
            with open(path, 'wb') as f:
                f.write(b'eigenes Ergebnis')
            fetch.copy_alt()
            want = subprocess.run(['git', 'show', f'{BASE}:sounds/ereignis.mp3'], cwd=fetch.ROOT,
                                  capture_output=True, check=True).stdout
            with open(path, 'rb') as f:
                assert f.read() == want, 'alt/ereignis.mp3 stammt nicht aus dem Basis-Commit'
            assert len(os.listdir(os.path.join(tmp, 'alt'))) == 75
        finally:
            fetch.RAW = old


def test_snapshot_ueberschreibt_nur_mit_force():
    with tempfile.TemporaryDirectory() as tmp:
        old, licenses.ALT = licenses.ALT, os.path.join(tmp, 'alt-licenses.json')
        try:
            with open(licenses.ALT, 'w') as f:
                f.write('{}')
            try:
                licenses.main(['--snapshot'])
                raise AssertionError('kein Abbruch')
            except SystemExit:
                pass
            with open(licenses.ALT) as f:
                assert f.read() == '{}'
            licenses.main(['--snapshot', '--force'])
            with open(licenses.ALT) as f:
                assert json.load(f)
        finally:
            licenses.ALT = old


def test_henne_nennt_ihre_lizenzdatei():
    with open(os.path.join(HERE, 'sources.lock.json'), encoding='utf-8') as f:
        hen = json.load(f)['animater']['files']['hen-233097-0']
    assert hen.get('license_file', '').endswith('/assets/sounds/wildlife/town/License.txt'), hen


if __name__ == '__main__':
    failed = 0
    for name, fn in sorted(globals().items()):
        if name.startswith('test_') and callable(fn):
            try:
                fn()
                print(f'ok   {name}')
            except AssertionError as e:
                failed += 1
                print(f'FEHL {name}: {e}')
    sys.exit(1 if failed else 0)
