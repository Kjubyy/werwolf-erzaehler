"""Sampler für das VSCO-2-CE-Paket (agentsynth core): liest die SFZ-Dateien und spielt Noten als numpy-Arrays.
Instrumente: string-section, double-bass-plucked, french-horn, trumpet, flute, clarinet, upright-piano, acoustic-kit.
(Keine Harfe, Celli, Pauke oder Gran Cassa im Paket: Harfe → upright-piano leise und hell, Pauke/Gran Cassa → acoustic-kit
kick/lowtom tiefer gestimmt mit Hall.)"""
import functools
import os
import re
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # auch mit python3 -I
from dsp import RAW, SR, load  # noqa: E402

ROOT = os.path.join(RAW, 'vsco', 'core')
NOTES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11, 'H': 11}
USED = set()  # 'instrument/datei' jeder gespielten Note, für den Lizenz-Nachweis (build.py leert je Rezept)


def midi(name):
    """'D2' → 38, 'F#3' → 54, 'Bb2' → 46 (C4 = 60)."""
    m = re.fullmatch(r'([A-H])([#b]?)(-?\d)', name)
    if not m:
        raise ValueError(name)
    return 12 * (int(m.group(3)) + 1) + NOTES[m.group(1)] + {'#': 1, 'b': -1, '': 0}[m.group(2)]


@functools.lru_cache(maxsize=None)
def regions(inst):
    text = open(os.path.join(ROOT, inst, inst + '.sfz'), encoding='utf-8').read()
    out = []
    for block in text.split('<region>')[1:]:
        kv = dict(re.findall(r'(\w+)=(\S+)', block))
        key = kv.get('key')
        out.append({'sample': kv['sample'], 'lo': int(kv.get('lokey', key or 0)), 'hi': int(kv.get('hikey', key or 127)),
                    'center': int(kv.get('pitch_keycenter', key or 60)), 'lovel': int(kv.get('lovel', 1)),
                    'hivel': int(kv.get('hivel', 127)), 'loop': (int(kv['loop_start']), int(kv['loop_end']))
                    if 'loop_start' in kv else None})
    return out


@functools.lru_cache(maxsize=None)
def sample(inst, name):
    a = load(os.path.join(ROOT, inst, 'samples', name), norm=False)
    a.flags.writeable = False  # liegt im Cache: In-place-Änderungen verfälschten alle späteren Noten
    return a


def region(inst, note, vel):
    v = max(1, min(127, int(vel * 127)))
    hits = [r for r in regions(inst) if r['lo'] <= note <= r['hi'] and r['lovel'] <= v <= r['hivel']]
    if not hits:  # außerhalb des Umfangs: nächstliegende Taste, darunter die zu vel passende Schicht
        hits = sorted(regions(inst), key=lambda r: (abs(r['center'] - note), max(r['lovel'] - v, v - r['hivel'], 0)))
    return hits[0]


def repitch(a, ratio):
    if ratio == 1:
        return a.copy()
    n = int(len(a) / ratio)
    x = np.arange(n) * ratio
    return np.stack([np.interp(x, np.arange(len(a)), a[:, c]) for c in range(2)], axis=1).astype(np.float32)


def note(inst, pitch, dur, vel=0.6, release=0.6, attack=0.0):
    """Eine Note: pitch als Name ('D3') oder MIDI-Zahl; dur in s (gehalten), danach release in s.
    Gehaltene Instrumente schleifen über die SFZ-Loop-Punkte; vel 0…1 wählt leise/laute Aufnahme und Pegel."""
    m = midi(pitch) if isinstance(pitch, str) else pitch
    r = region(inst, m, vel)
    USED.add(f"{inst}/{r['sample'].split('/')[-1]}")
    a = sample(inst, r['sample'])
    ratio = 2 ** ((m - r['center']) / 12)
    need = int((dur + release) * SR * ratio) + 1
    if r['loop'] and need > r['loop'][1]:
        s, e = r['loop']
        body = a[s:e + 1]  # loop_end ist in SFZ inklusiv
        reps = int(np.ceil((need - s) / max(1, len(body))))
        a = np.concatenate([a[:s]] + [body] * reps)
    y = repitch(a, ratio)
    n = min(len(y), int((dur + release) * SR))
    y = y[:n].copy()
    env = np.ones(n, np.float32)
    k = int(dur * SR)
    if k < n:
        env[k:] = np.linspace(1, 0, n - k, dtype=np.float32)
    if attack:
        a_n = min(n, int(attack * SR))
        env[:a_n] *= np.linspace(0, 1, a_n, dtype=np.float32)
    return (y * env[:, None] * (0.35 + 0.65 * vel)).astype(np.float32)


def drum(piece, layer=2, rr=1, rate=1.0):
    """Schlagzeug-Sample direkt nach Name, z. B. drum('kick', 3) oder drum('lowtom', 2, rate=0.7) (tiefer = Pauken-Ersatz).
    Fehlt die Schicht, gilt die nächstliegende; rr läuft innerhalb der Schicht im Kreis."""
    layers = {}
    for f in os.listdir(os.path.join(ROOT, 'acoustic-kit', 'samples')):
        m = re.fullmatch(fr'{piece}_L(\d+)_rr(\d+)\.flac', f)
        if m:
            layers.setdefault(int(m.group(1)), {})[int(m.group(2))] = f
    if not layers:
        raise FileNotFoundError(piece)
    hits = layers[min(layers, key=lambda n: (abs(n - layer), n))]
    name = hits[sorted(hits)[(rr - 1) % len(hits)]]
    USED.add(f'acoustic-kit/{name}')
    return repitch(sample('acoustic-kit', name), rate)


def chord(inst, pitches, dur, vel=0.6, release=0.8, attack=0.0, spread=0.0):
    """Mehrere Noten gleichzeitig (spread: Versatz in s je Note, z. B. für ein Arpeggio)."""
    parts = [note(inst, p, dur, vel, release, attack) for p in pitches]
    n = max(len(p) for p in parts) + int(spread * SR * len(parts))
    out = np.zeros((n, 2), np.float32)
    for i, p in enumerate(parts):
        j = int(i * spread * SR)
        out[j:j + len(p)] += p
    return out / np.sqrt(len(parts))


def check():
    """Druckt Umfang und Sample-Anzahl je Instrument (Schritt „Instrumente prüfen“)."""
    for inst in sorted(os.listdir(ROOT)):
        if os.path.exists(os.path.join(ROOT, inst, inst + '.sfz')):
            rs = regions(inst)
            print(f"{inst:22s} {len(rs):3d} Regionen, Tasten {min(r['lo'] for r in rs)}–{max(r['hi'] for r in rs)}")


if __name__ == '__main__':
    check()
