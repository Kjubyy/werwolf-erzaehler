#!/usr/bin/env python3
"""Misst sounds/*.mp3 und schreibt tools/sound/metrics.json (für tests/sounds.test.js, ohne ffmpeg in CI).
Aufruf: python3 tools/sound/check.py [--strict] [name ...]
  ohne Namen: alle Dateien messen; --strict: Exit 1, wenn eine der gemessenen Dateien die Grenzwerte ihrer Klasse verletzt."""
import hashlib
import json
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402

from dsp import HERE, LOOP_PAD, SOUNDS, SR, db, lead_silence, loudness, tail_silence  # noqa: E402

with open(os.path.join(HERE, 'limits.json'), encoding='utf-8') as f:
    LIMITS = json.load(f)
METRICS = os.environ.get('METRICS') or os.path.join(HERE, 'metrics.json')


def class_of(name):
    for prefix, cls in LIMITS['rules']:
        if name.startswith(prefix):
            return cls
    return 'stinger'


def probe(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=channels,sample_rate,bit_rate',
                          '-of', 'json', path], capture_output=True, check=True).stdout
    s = json.loads(out)['streams'][0]
    return int(s['channels']), int(s['sample_rate']), int(s.get('bit_rate', 0)) // 1000


def decode_native(path, ch):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, ch)


def seam_db(a):
    """Wie weit die Naht (je 0,5 s vor und nach dem Umlauf) unter das 5-%-Perzentil der 100-ms-Pegel fällt."""
    m = a.mean(axis=1)
    w = SR // 10
    n = len(m) // w
    rms = 20 * np.log10(np.sqrt((m[: n * w].reshape(n, w) ** 2).mean(axis=1)) + 1e-9)
    seam = np.concatenate([rms[-5:], rms[:5]])
    return round(float(np.percentile(rms, 5) - seam.min()), 1)


def dip_db(a):
    """Pegelloch in einer Schleife: wie weit das leiseste 0,5-s-Fenster (alle 50 ms, auch über die Naht) unter dem
    Median liegt. Findet auch Löcher mitten in der Datei (Überblendung), die seam_db nicht sieht."""
    w, hop = SR // 2, SR // 20
    m = a.mean(axis=1).astype(np.float64)
    c = np.concatenate([[0.0], np.cumsum(np.concatenate([m, m[:w]]) ** 2)])
    i = np.arange(0, len(m), hop)
    rms = 10 * np.log10(np.maximum(c[i + w] - c[i], 0) / w + 1e-18)
    return round(float(np.median(rms) - rms.min()), 1)


def hit_db(a):
    """Hit-Lage eines Stingers: wie weit das lauteste 0,5-s-Fenster zwischen 0,2 und 1,25 s unter dem lautesten
    der ganzen Datei liegt. Groß heißt: der Hauptschlag kommt erst später (Kartendrehung verpasst)."""
    w = SR // 2
    m = (a ** 2).mean(axis=1).astype(np.float64)

    def top(x):
        x = np.pad(x, (0, max(0, w - len(x))))
        c = np.concatenate([[0.0], np.cumsum(x)])
        return (c[w:] - c[:-w]).max() / w

    return round(float(10 * np.log10((top(m) + 1e-18) / (top(m[SR // 5: SR * 5 // 4]) + 1e-18))), 1)


def seam_click(a):
    """Knacken an der Naht: größte 2. Differenz über den Umlauf, geteilt durch den Median der 1024er-Fenster-Maxima."""
    m = a.mean(axis=1)
    seam = np.abs(np.diff(np.concatenate([m[-64:], m[:64]]), 2)).max()
    w = np.abs(np.diff(m, 2))
    n = len(w) // 1024
    med = np.median(w[: n * 1024].reshape(n, 1024).max(axis=1))
    return round(float(seam / (med + 1e-9)), 1)


def measure(name):
    path = os.path.join(SOUNDS, name + '.mp3')
    ch, sr, kbps = probe(path)
    a = decode_native(path, ch)
    lufs, tp = loudness(a)
    with open(path, 'rb') as f:
        sha = hashlib.sha256(f.read()).hexdigest()
    peak = np.abs(a).max(axis=1)
    m = {'class': class_of(name), 'sha256': sha, 'bytes': os.path.getsize(path), 'channels': ch, 'sample_rate': sr,
         'kbps': kbps, 'duration': round(len(a) / SR, 3), 'lufs': round(lufs, 1), 'tp': round(tp, 1),
         'lead_ms': round(lead_silence(a) / SR * 1000), 'tail_ms': round(tail_silence(a) / SR * 1000),
         'onset_ms': round(int(np.argmax(peak > peak.max() * db(-20))) / SR * 1000)}
    if ch == 2:
        mono, _ = loudness(a.mean(axis=1, keepdims=True))
        m['mono_malus'] = round(lufs - mono - 3.0, 1)
    if 'hit_db_max' in LIMITS['classes'][m['class']]:
        m['hit_db'] = hit_db(a)
    if name.startswith(tuple(LIMITS['loops'])):
        if m['class'] == 'musik':  # Musik spielt nur zwischen den Polstern (pad_loop)
            n = int(round(LOOP_PAD * SR))
            a = a[n:-n]
        m['seam_db'] = seam_db(a)
        m['seam_click'] = seam_click(a)
        m['dip_db'] = dip_db(a)
    return m


def violations(m):
    c = LIMITS['classes'][m['class']]
    v = []
    lo, hi = c['lufs']
    if not lo <= m['lufs'] <= hi:
        v.append(f"LUFS {m['lufs']} nicht in {lo} … {hi}")
    if m['tp'] > c['tp_max']:
        v.append(f"True Peak {m['tp']} > {c['tp_max']}")
    for key in ('lead_ms', 'tail_ms', 'mono_malus', 'seam_db', 'seam_click', 'dip_db', 'onset_ms', 'hit_db'):
        lim = c.get(key + '_max')
        if lim is not None and key in m and m[key] > lim:
            v.append(f'{key} {m[key]} > {lim}')
    if m['sample_rate'] != 44100:
        v.append(f"Abtastrate {m['sample_rate']}")
    if m['bytes'] > LIMITS['file_max_bytes']:
        v.append(f"{m['bytes']} Bytes > {LIMITS['file_max_bytes']}")
    return v


def main(argv):
    strict = '--strict' in argv
    names = [a for a in argv if not a.startswith('--')]
    existing = sorted(f[:-4] for f in os.listdir(SOUNDS) if f.endswith('.mp3'))
    metrics = {}
    if os.path.exists(METRICS):
        with open(METRICS, encoding='utf-8') as f:
            metrics = json.load(f)
    todo = names or existing
    bad = 0
    for n in todo:
        metrics[n] = measure(n)
        v = violations(metrics[n])
        if v:
            bad += 1
            print(f'FEHL {n}: ' + '; '.join(v))
    metrics = {n: metrics[n] for n in existing if n in metrics}
    with open(METRICS, 'w', encoding='utf-8') as f:
        json.dump(metrics, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write('\n')
    total = sum(os.path.getsize(os.path.join(SOUNDS, n + '.mp3')) for n in existing)
    print(f'{len(todo)} gemessen, {bad} mit Verstößen; alle Sounds zusammen {total / 1e6:.2f} MB')
    if total > LIMITS['total_max_bytes']:
        print(f"FEHL Größenbudget: {total} > {LIMITS['total_max_bytes']} Bytes")
        bad += 1
    return 1 if strict and bad else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
