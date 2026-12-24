"""Bausteine der Sound-Werkstatt: Laden, Schneiden, Hall, Lautheit, Kodieren (numpy + ffmpeg).

Alle Signale sind float32-Arrays der Form (Samples, 2) bei 44,1 kHz.
"""
import json
import os
import re
import subprocess

import numpy as np

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
RAW = os.environ.get('RAW') or os.path.join(ROOT, 'tools', 'raw')
SOUNDS = os.environ.get('SOUNDS_OUT') or os.path.join(ROOT, 'sounds')
LOCK = os.path.join(HERE, 'sources.lock.json')


def db(x):
    return 10 ** (x / 20)


def rawpath(ref):
    """'quelle:schlüssel' → Pfad der Rohdatei laut sources.lock.json; 'alt:name' → tools/raw/alt/name.mp3."""
    src, key = ref.split(':', 1)
    if src == 'alt':
        return os.path.join(RAW, 'alt', key + '.mp3')
    with open(LOCK, encoding='utf-8') as f:
        lock = json.load(f)
    return os.path.join(RAW, src, lock[src]['files'][key]['path'])


def has(ref):
    try:
        return os.path.exists(rawpath(ref))
    except (KeyError, FileNotFoundError):
        return False


def load(ref, start=0.0, dur=None, gain=0.0, rate=1.0, norm=True):
    """Datei als Stereo-float32 laden. ref: 'quelle:schlüssel' oder absoluter Pfad.
    rate != 1 verschiebt die Tonhöhe (Bandgeschwindigkeit). norm: Spitze auf 0 dBFS, dann gain."""
    path = ref if os.path.isabs(ref) else rawpath(ref)
    af = f'asetrate={int(SR * rate)},aresample={SR}' if rate != 1 else 'anull'
    cmd = ['ffmpeg', '-v', 'error', '-ss', str(start)]
    if dur is not None:
        cmd += ['-t', str(dur)]
    cmd += ['-i', path, '-af', af, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    out = subprocess.run(cmd, capture_output=True, check=True).stdout
    a = np.frombuffer(out, np.float32).reshape(-1, 2).copy()
    if norm:
        a /= max(float(np.abs(a).max()), 1e-9)
    return (a * db(gain)).astype(np.float32)


def lead_silence(a, thr_db=-50.0):
    """Samples vor dem ersten Sample über thr_db (dBFS)."""
    idx = np.flatnonzero(np.abs(a).max(axis=1) > db(thr_db))
    return int(idx[0]) if len(idx) else len(a)


def tail_silence(a, thr_db=-50.0):
    """Samples nach dem letzten Sample über thr_db (dBFS)."""
    idx = np.flatnonzero(np.abs(a).max(axis=1) > db(thr_db))
    return int(len(a) - 1 - idx[-1]) if len(idx) else len(a)


def trim_lead(a, thr_db=-50.0):
    return a[lead_silence(a, thr_db):]


def trim_tail(a, keep=0.1, thr_db=-50.0):
    """Stille am Ende bis auf keep Sekunden kürzen."""
    end = len(a) - tail_silence(a, thr_db)
    return a[: min(len(a), end + int(keep * SR))]


def fade(a, fin=0.005, fout=0.05):
    a = a.copy()
    n = len(a)
    i, o = min(int(fin * SR), n), min(int(fout * SR), n)
    if i:
        a[:i] *= np.linspace(0, 1, i, dtype=np.float32)[:, None]
    if o:
        a[-o:] *= np.linspace(1, 0, o, dtype=np.float32)[:, None]
    return a


def ausklang(a, secs):
    """Weiches Ausblenden über secs Sekunden (cos²): setzt unhörbar ein und läuft ohne Knick auf null."""
    a = a.copy()
    n = min(int(secs * SR), len(a))
    if n:
        a[-n:] *= (np.cos(np.linspace(0, np.pi / 2, n)) ** 2).astype(np.float32)[:, None]
    return a


def finish(a, fout=0.5, lufs=-16.0, weich=False):
    """Schluss jedes Stingers: ausblenden, Stille hinten bis auf 30 ms (MP3 hängt ≈ 50 ms an) und vorn ganz weg.
    weich: ausklang() statt linear. Die −50-dBFS-Schwelle gilt für die fertige Datei, also nach der Pegelung auf lufs."""
    a = ausklang(a, fout) if weich else fade(a, 0.0, fout)
    i, _ = loudness(a)
    thr = -50.0 - (lufs - i)
    return trim_lead(trim_tail(a, keep=0.03, thr_db=thr), thr_db=thr)


def pan(a, p):
    """p: −1 links … +1 rechts (gleiche Leistung), aus der Mitte des Signals."""
    l, r = np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)
    m = a.mean(axis=1)
    return (np.stack([m * l, m * r], axis=1) * np.sqrt(2)).astype(np.float32)


def narrow(a, side=0.5):
    """Stereobild schmaler: Seitenanteil × side (mono-tauglich, FOLEY-05)."""
    m = (a[:, 0] + a[:, 1]) / 2
    s = (a[:, 0] - a[:, 1]) / 2 * side
    return np.stack([m + s, m - s], axis=1).astype(np.float32)


def corr(a):
    """L/R-Korrelation (1 = mono, 0 = unabhängig)."""
    l, r = a[:, 0] - a[:, 0].mean(), a[:, 1] - a[:, 1].mean()
    d = np.sqrt((l * l).sum() * (r * r).sum())
    return float((l * r).sum() / d) if d > 0 else 1.0


def _filter(a, h):
    n = len(a)
    return np.fft.irfft(np.fft.rfft(a, axis=0) * h[:, None], n, axis=0).astype(np.float32)


def lp(a, hz):
    """Tiefpass per FFT (weiche Flanke, kreisförmig: passt auch für Schleifen)."""
    f = np.fft.rfftfreq(len(a), 1 / SR)
    return _filter(a, 1 / np.sqrt(1 + (f / hz) ** 4))


def hp(a, hz):
    f = np.fft.rfftfreq(len(a), 1 / SR)
    return _filter(a, 1 / np.sqrt(1 + (hz / np.maximum(f, 1e-3)) ** 4))


def peq(a, hz, gain_db, octaves=1.0):
    """Glocken-Filter auf logarithmischer Frequenzachse (linear, kreisförmig)."""
    f = np.maximum(np.fft.rfftfreq(len(a), 1 / SR), 1.0)
    h = db(gain_db * np.exp(-0.5 * (np.log2(f / hz) / (octaves / 2)) ** 2))
    return _filter(a, h)


def lowshelf(a, hz, gain_db):
    """Tiefen unter hz um gain_db anheben oder absenken (weicher Übergang über etwa eine Oktave)."""
    f = np.maximum(np.fft.rfftfreq(len(a), 1 / SR), 1.0)
    return _filter(a, db(gain_db / (1 + (f / hz) ** 4)))


def _convolve(x, ir):
    m = len(x) + len(ir)
    n = 1 << (m - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, n, axis=0) * np.fft.rfft(ir, n, axis=0), n, axis=0)[:m]


def reverb_ms(a, t60=2.0, wet=0.3, pre=0.02, width=0.5, seed=7):
    """Mono-tauglicher Faltungshall: gemeinsame Mitten-Impulsantwort, Seitenanteil × width,
    Nassanteil höchstens × 1,5 (alter reverb() in mix-sounds.py: unabhängiges L/R-Rauschen × 3)."""
    rng = np.random.default_rng(seed)
    n = int(t60 * SR)
    env = np.exp(-6.9 * np.arange(n) / SR / t60)
    mid = rng.standard_normal(n) * env
    side = rng.standard_normal(n) * env * width
    ir = lp(np.stack([mid + side, mid - side], axis=1).astype(np.float32), 5000)
    ir[: int(pre * SR)] = 0
    ir /= np.sqrt((ir ** 2).sum(axis=0))
    x = a.mean(axis=1, keepdims=True)
    wetsig = _convolve(np.repeat(x, 2, axis=1), ir)
    dry = np.zeros_like(wetsig)
    dry[: len(a)] = a
    return (dry * (1 - wet) + wetsig * wet * 1.5).astype(np.float32)


def distant(a, hz=2500, wet=0.5):
    """Fern: Höhen weg, viel Raum."""
    return reverb_ms(lp(a, hz), 2.5, wet)


def presence(a, hz=300, gain=-6.0, drive=8.0):
    """Obertöne für Handy-Lautsprecher (FOLEY-06): Tiefen sättigen (2./3. Harmonische), nur den Teil über hz beimischen."""
    peak = max(float(np.abs(a).max()), 1e-9)
    low = lp(a, hz) / peak
    sat = np.tanh(drive * low) + 0.3 * low ** 2
    return (a + hp(sat.astype(np.float32), hz) * db(gain) * peak).astype(np.float32)


def loopify(a, xf=2.0, power=False):
    """Ende in den Anfang überblenden → nahtlose Schleife (Länge − xf).
    power: Überblendung mit gleicher Leistung (cos/sin) statt linear, für unkorreliertes Material ohne Pegeldelle."""
    x = int(xf * SR)
    head, body, tail = a[:x], a[x:-x], a[-x:]
    w = np.linspace(0, 1, x, dtype=np.float32)[:, None]
    down, up = (np.cos(w * np.pi / 2), np.sin(w * np.pi / 2)) if power else (1 - w, w)
    return np.concatenate([body, tail * down + head * up]).astype(np.float32)


def quiet_seam(a):
    """Schleife so drehen, dass die Naht an einer ruhigen Stelle (20-%-Perzentil des Pegels, kein Loch) auf einem
    Nulldurchgang liegt: MP3-Randartefakte am Dateianfang/-ende knacken dann nicht (AUDIO-FB-13)."""
    m = a.mean(axis=1)
    w = SR // 20
    env = np.convolve(np.abs(m), np.ones(w) / w, 'same')
    mid = env[SR:-SR]
    i = int(np.argmin(np.abs(mid - np.percentile(mid, 20)))) + SR if len(m) > 3 * SR else len(m) // 2
    zc = np.flatnonzero(np.diff(np.sign(m[i - 500:i + 500]))) + i - 500
    return np.roll(a, -int(zc[0] if len(zc) else i), axis=0)


LOOP_PAD = 0.1  # s: Musik-Schleifen tragen vorn das Ende und hinten den Anfang als Polster (Engine: loopStart/loopEnd)


def pad_loop(a, pad=LOOP_PAD):
    """Schleife mit Polster: MP3-Randartefakte liegen im Polster, die Engine spielt nur [pad, Länge − pad] als Schleife."""
    n = int(round(pad * SR))
    return np.concatenate([a[-n:], a, a[:n]]).astype(np.float32)


def loop_wrap(a, length):
    """Musik-Schleife: alles nach length Sekunden (Ausklang, Hall) auf den Anfang falten."""
    n = int(round(length * SR))
    out = a[:n].copy()
    rest = a[n:]
    while len(rest):
        k = min(n, len(rest))
        out[:k] += rest[:k]
        rest = rest[k:]
    return out


def xcat(*parts, xf=0.5):
    """Stücke mit Überblendung aneinanderhängen."""
    out = parts[0]
    for p in parts[1:]:
        x = min(int(xf * SR), len(out), len(p))
        w = np.linspace(0, 1, x, dtype=np.float32)[:, None]
        out = np.concatenate([out[: len(out) - x], out[len(out) - x:] * (1 - w) + p[:x] * w, p[x:]])
    return out.astype(np.float32)


def extend(a, secs, xf=0.5):
    """Auf secs Sekunden verlängern: ab einem Drittel überblendet wiederholen."""
    n = int(secs * SR)
    out = a
    body = a[len(a) // 3:]
    while len(out) < n and len(body) > int(xf * SR) * 2:
        out = xcat(out, body, xf=xf)
    return out[:n]


def ring(a, length, t60=1.8):
    """Zu kurzes Stück mit Hallfahne auf length Sekunden bringen."""
    n = int(length * SR)
    w = reverb_ms(a, t60, 0.35)
    if len(w) >= n:
        return w[:n]
    return np.concatenate([w, np.zeros((n - len(w), 2), np.float32)])


class Mix:
    def __init__(self, length):
        self.buf = np.zeros((int(round(length * SR)), 2), np.float32)

    def add(self, a, at, gain=0.0, p=None):
        """a bei at Sekunden einmischen (negativ: der Anfang wird abgeschnitten)."""
        if p is not None:
            a = pan(a, p)
        i = int(round(at * SR))
        if i < 0:
            a, i = a[-i:], 0
        j = min(len(self.buf), i + len(a))
        if j > i:
            self.buf[i:j] += a[: j - i] * db(gain)
        return self


def parse_ebur(text):
    """(LUFS-I, True Peak) aus der Zusammenfassung von ffmpeg ebur128."""
    i = re.findall(r'I:\s+(-?[\d.]+|-inf) LUFS', text)
    p = re.findall(r'Peak:\s+(-?[\d.]+|-inf) dBFS', text)
    num = lambda s: float('-inf') if s == '-inf' else float(s)
    return num(i[-1]), num(p[-1])


def loudness(a):
    """(LUFS-I, True Peak dBTP) des Arrays (1 oder 2 Kanäle) über ffmpeg ebur128."""
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', str(SR), '-ac', str(a.shape[1]),
                        '-i', '-', '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                       input=np.ascontiguousarray(a, np.float32).tobytes(), capture_output=True, check=True)
    return parse_ebur(r.stderr.decode('utf-8', 'replace'))


def decode_file(path, channels=2):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(channels), '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, channels)


def encode(a, name, lufs, tp=-1.5, mono=False, br='96k', out=None):
    """Linear auf lufs bringen, Spitzen notfalls per Limiter unter tp, dann MP3 44,1 kHz nach sounds/<name>.mp3.
    Linear statt loudnorm-dynamisch: keine Pegelsprünge an Schleifen-Nähten (AUDIO-FB-13).
    Misst die fertige MP3 nach und korrigiert einmal, falls sie mehr als 0,3 LU daneben liegt."""
    x = a.mean(axis=1, keepdims=True) if mono else a
    path = os.path.join(out or SOUNDS, name + '.mp3')
    i, _ = loudness(x)
    gain, margin = lufs - i, 0.5
    for _ in range(3):
        y = (x * db(gain)).astype(np.float32)
        _, peak = loudness(y)
        limit = peak > tp - margin + 0.5
        af = f'alimiter=limit={db(tp - margin):.4f}:attack=2:release=60:level=0' if limit else 'anull'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(y.shape[1]), '-i', '-',
                        '-af', af, '-ar', str(SR), '-b:a', br, path], input=y.tobytes(), check=True)
        got, gtp = loudness(decode_file(path, y.shape[1]))
        if abs(got - lufs) <= 0.3 and gtp <= tp:
            break
        gain += lufs - got
        if gtp > tp:
            margin += gtp - tp + 0.3  # MP3 hebt Spitzen an: Limiter tiefer ansetzen
    print(f'{name:24s} {len(a) / SR:5.1f} s {os.path.getsize(path) // 1024:5d} KB  {got:6.1f} LUFS')
    return path
