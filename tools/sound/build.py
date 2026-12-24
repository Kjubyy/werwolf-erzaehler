#!/usr/bin/env python3
"""Baut Werkstatt-Sounds nach sounds/, prüft sie (check.py --strict) und schreibt ihre LICENSES-Zeilen.
Aufruf: python3 tools/sound/build.py [name ...]   ohne Namen: alle Rezepte
Rezepte liegen in tools/sound/cue_*.py als RECIPES = { name: { 'fn': () -> dict, 'note': str, 'refs': [...] } };
fn liefert { 'a': Array, 'lufs': float, 'tp': float, 'mono': bool, 'br': str }."""
import importlib
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check  # noqa: E402
import licenses  # noqa: E402
from dsp import HERE, encode  # noqa: E402
import vsco  # noqa: E402

MODULES = ['cue_loops', 'cue_stinger', 'cue_rollen', 'cue_abstimmung', 'cue_hexe', 'cue_jaeger', 'cue_morgen', 'cue_extra', 'cue_music']
CREDITS = os.path.join(HERE, 'credits.json')


def recipes():
    out = {}
    for m in MODULES:
        if os.path.exists(os.path.join(HERE, m + '.py')):
            out.update(importlib.import_module(m).RECIPES)
    return out


def main(argv):
    all_recipes = recipes()
    names = argv or sorted(all_recipes)
    unknown = [n for n in names if n not in all_recipes]
    if unknown:
        raise SystemExit(f'Unbekannte Rezepte: {unknown}')
    credits = json.load(open(CREDITS, encoding='utf-8')) if os.path.exists(CREDITS) else {}
    for n in names:
        r = all_recipes[n]
        vsco.USED.clear()
        out = r['fn']()
        encode(out['a'], n, out['lufs'], tp=out.get('tp', -1.5), mono=out.get('mono', False), br=out.get('br', '96k'))
        credits[n] = {'note': r['note'], 'refs': r['refs']}
        if vsco.USED:
            credits[n]['samples'] = sorted(vsco.USED)
    with open(CREDITS, 'w', encoding='utf-8') as f:
        json.dump(credits, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write('\n')
    licenses.main([])
    return check.main(['--strict', *names])


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
