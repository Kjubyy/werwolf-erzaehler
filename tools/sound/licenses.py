#!/usr/bin/env python3
"""Schreibt die Zeilen der Werkstatt-Sounds in sounds/LICENSES.md aus credits.json und sources.lock.json.
Aufruf:
  python3 tools/sound/licenses.py --snapshot   einmalig: heutige Zeilen nach tools/sound/alt-licenses.json sichern
                                               (eine vorhandene Datei bleibt, außer mit --force)
  python3 tools/sound/licenses.py              Zeilen aller Namen aus credits.json ersetzen oder anhängen;
                                               Zeilen ohne Datei in sounds/ entfernen
credits.json: { "<name>": { "note": "kurze Beschreibung", "refs": ["quelle:schlüssel", "alt:<name>", "eigen"] } }"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
SOUNDS = os.environ.get('SOUNDS_OUT') or os.path.join(ROOT, 'sounds')
LIC = os.path.join(SOUNDS, 'LICENSES.md')
ALT = os.path.join(HERE, 'alt-licenses.json')
# 'alt:<name>#<teil>': aus der alten Zeile nur das nennen, was wirklich verwendet wird (Rest wird herausgeschnitten)
PARTS = {
    'gemurmel': ('nur Gemurmel', r'^Neu, 7 s: |; drei Hammerschläge.*$'),
    'kessel': ('ohne Lacher', r'^Neu gemischt, 7 s: |Hexenlachen `witch_cackle_2.*?; (?=Pad)'),
}
ROW = re.compile(r'^\| `([^`]+)\.mp3` \|')
OWN = ('Eigene Synthese bzw. Mischung in tools/sound (numpy), CC0 1.0 durch den Projektautor; '
       'Skripte https://github.com/kjubyy/werwolf-erzaehler/tree/main/tools/sound')


# Nachweise je Quelle, die im Kopf der LICENSES.md stehen müssen (Erkennungsmerkmal → Zeile)
SOURCE_NOTES = {
    'arianne/stendhal': '- arianne/stendhal: Lizenz je Datei in `doc/sources/audio-sfx.txt`; verwendet werden nur Dateien mit '
                        'CC0-Vermerk (`fetch.py` prüft jede einzeln).',
    'aniket-patra-1998/farm-game': '- aniket-patra-1998/farm-game: `art/sound/SOURCES.md` nennt die verwendeten Tierlaute als '
                                   'CC0-Aufnahmen von Freesound.',
    'Diabl0269/agentsynth-sound-packs': '- Diabl0269/agentsynth-sound-packs (Release core-1.0.0): VSCO 2 Community Edition '
                                        '(Versilian Studios; Klavier: Simon Dalzell, Ivy Audio) und Virtuosity Drums, '
                                        'Lizenztexte in `core/LICENSES/`: CC0 1.0. Die verwendeten Samples stehen je Datei '
                                        'in der Tabelle.',
}


def with_sources(text):
    """Fehlende Nachweise ans Ende der Liste „Nachweis je Quelle“ setzen (vorhandene bleiben unberührt)."""
    lines = text.split('\n')
    start = next((i for i, l in enumerate(lines) if l.startswith('Nachweis je Quelle')), None)
    if start is None:
        return text
    end = start + 1
    while end < len(lines) and lines[end].startswith('- '):
        end += 1
    head = '\n'.join(lines[start:end])
    lines[end:end] = [note for mark, note in SOURCE_NOTES.items() if mark not in head]
    return '\n'.join(lines)


def sample_list(samples):
    """['flute/flute_081_s.flac', …] → 'flute (081_s, …)', je Instrument zusammengefasst."""
    groups = {}
    for s in sorted(samples):
        inst, name = s.split('/', 1)
        groups.setdefault(inst, []).append(name.removesuffix('.flac').removeprefix(inst + '_'))
    return '; '.join(f"{inst} ({', '.join(names)})" for inst, names in groups.items())


def rows(text):
    return {m.group(1): line for line in text.splitlines() if (m := ROW.match(line))}


def describe(ref, lock, alt):
    if ref == 'eigen':
        return OWN
    src, key = ref.split(':', 1)
    if src == 'alt':
        key, _, part = key.partition('#')
        cells = [c.strip() for c in alt[key].split('|')]
        label, cut = PARTS[part] if part else ('', '')
        text = re.sub(cut, '', cells[3]) if cut else cells[3]
        return f'aus der früheren Fassung `{key}.mp3`{", " + label if label else ""} ({text})'
    e = lock[src]
    f = e['files'][key]
    return f"`{os.path.basename(f['path'])}` ({f['url']}; {e['credit']}; {f['license']} 1.0)"


def line_for(name, c, lock, alt):
    text = '; '.join(describe(r, lock, alt) for r in c['refs'])
    if c.get('samples'):
        text += f"; Samples: {sample_list(c['samples'])}"
    return f"| `{name}.mp3` | CC0 1.0 | {text} | {c['note']} |"


def main(argv):
    with open(LIC, encoding='utf-8') as f:
        text = f.read()
    if '--snapshot' in argv:
        if os.path.exists(ALT) and '--force' not in argv:
            raise SystemExit(f'{ALT} existiert schon; überschreiben nur mit --force')
        with open(ALT, 'w', encoding='utf-8') as f:
            json.dump(rows(text), f, ensure_ascii=False, indent=1, sort_keys=True)
            f.write('\n')
        print(f'{len(rows(text))} Zeilen gesichert')
        return
    lock = json.load(open(os.path.join(HERE, 'sources.lock.json'), encoding='utf-8'))
    credits = json.load(open(os.path.join(HERE, 'credits.json'), encoding='utf-8'))
    alt = json.load(open(ALT, encoding='utf-8'))
    existing = {f[:-4] for f in os.listdir(SOUNDS) if f.endswith('.mp3')}
    out, seen = [], set()
    for line in text.splitlines():
        m = ROW.match(line)
        if not m:
            out.append(line)
            continue
        name = m.group(1)
        if name not in existing:
            continue  # Datei entfernt: Zeile fällt weg
        seen.add(name)
        out.append(line_for(name, credits[name], lock, alt) if name in credits else line)
    for name in sorted(set(credits) - seen):
        if name in existing:
            out.append(line_for(name, credits[name], lock, alt))
    with open(LIC, 'w', encoding='utf-8') as f:
        f.write(with_sources('\n'.join(out)) + '\n')
    print(f'LICENSES.md: {len(credits)} Werkstatt-Zeilen geschrieben')


if __name__ == '__main__':
    main(sys.argv[1:])
