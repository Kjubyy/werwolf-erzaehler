#!/usr/bin/env python3
"""Mischt die Werwolf-Sounds aus CC0-Rohmaterial und eigener Synthese (numpy).

Aufruf: python3 tools/mix-sounds.py <ausgabeordner> [funktion ...]
Die Rohdateien (Quellen siehe sounds/LICENSES.md) liegen in einem Ordner raw/ neben dem Skript.
"""
import subprocess, sys, os
import numpy as np

SR = 44100
RAW = os.environ.get('RAW') or os.path.join(os.path.dirname(__file__), 'raw')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), 'out')
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)


def load(name, start=0.0, end=None, gain=0.0, rate=1.0):
    """Datei als Stereo-float32 laden; rate != 1 verschiebt die Tonhöhe (Bandgeschwindigkeit)."""
    af = f'asetrate={int(SR*rate)},aresample={SR}' if rate != 1 else 'anull'
    cmd = ['ffmpeg', '-v', 'error', '-ss', str(start)]
    if end is not None:
        cmd += ['-t', str(end - start)]
    cmd += ['-i', os.path.join(RAW, name), '-af', af, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    a = np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).copy()
    a /= max(np.abs(a).max(), 1e-6)  # Spitze auf 0 dBFS, dann Gain
    return a * db(gain)


def db(x):
    return 10 ** (x / 20)


def fade(a, fin=0.01, fout=0.05):
    n = len(a)
    i, o = min(int(fin * SR), n), min(int(fout * SR), n)
    if i: a[:i] *= np.linspace(0, 1, i)[:, None]
    if o: a[-o:] *= np.linspace(1, 0, o)[:, None]
    return a


def pan(a, p):
    """p: -1 links … +1 rechts (gleiche Leistung)."""
    l, r = np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)
    m = a.mean(axis=1)
    return np.stack([m * l, m * r], axis=1) * np.sqrt(2)


def lowpass(a, hz):
    k = np.exp(-2 * np.pi * hz / SR)
    out = np.empty_like(a)
    y = np.zeros(2)
    # einpoliger Tiefpass, zweimal angewendet
    for _ in range(2):
        for i in range(len(a)):
            y = (1 - k) * a[i] + k * y
            out[i] = y
        a = out.copy()
    return out


def lp(a, hz):
    """Schneller Tiefpass per FFT (weiche Flanke)."""
    n = len(a)
    f = np.fft.rfftfreq(n, 1 / SR)
    h = 1 / np.sqrt(1 + (f / hz) ** 4)
    return np.fft.irfft(np.fft.rfft(a, axis=0) * h[:, None], n, axis=0).astype(np.float32)


def hp(a, hz):
    n = len(a)
    f = np.fft.rfftfreq(n, 1 / SR)
    h = 1 / np.sqrt(1 + (hz / np.maximum(f, 1e-3)) ** 4)
    return np.fft.irfft(np.fft.rfft(a, axis=0) * h[:, None], n, axis=0).astype(np.float32)


def reverb(a, t60=2.0, wet=0.3, pre=0.02):
    """Faltungshall mit synthetischer Impulsantwort (abklingendes, dekorreliertes Rauschen)."""
    n = int(t60 * SR)
    t = np.arange(n) / SR
    env = np.exp(-6.9 * t / t60)
    ir = rng.standard_normal((n, 2)) * env[:, None]
    ir = lp(ir.astype(np.float32), 5000)
    ir[: int(pre * SR)] = 0
    ir /= np.sqrt((ir ** 2).sum(axis=0))
    m = len(a) + n
    N = 1 << (m - 1).bit_length()
    wetsig = np.fft.irfft(np.fft.rfft(a, N, axis=0) * np.fft.rfft(ir, N, axis=0), N, axis=0)[:m]
    dry = np.zeros((m, 2), np.float32)
    dry[: len(a)] = a
    return (dry * (1 - wet) + wetsig * wet * 3).astype(np.float32)


def distant(a, hz=2500, wet=0.5):
    return reverb(lp(a, hz), 2.5, wet)


class Mix:
    def __init__(self, length):
        self.buf = np.zeros((int(length * SR), 2), np.float32)

    def add(self, a, at, gain=0.0, p=None):
        if p is not None:
            a = pan(a, p)
        i = int(at * SR)
        j = min(len(self.buf), i + len(a))
        self.buf[i:j] += a[: j - i] * db(gain)
        return self

    def render(self, name, fout=0.3, lufs=-16, mono=False, br='112k', tp=-1.5):
        a = fade(self.buf.copy(), 0.005, fout)
        write(name, a, lufs, mono, br, tp)


def write(name, a, lufs=-16, mono=False, br='112k', tp=-1.5):
    path = os.path.join(OUT, name + '.mp3')
    raw = a.astype(np.float32).tobytes()
    ac = '1' if mono else '2'
    af = f'loudnorm=I={lufs}:TP={tp}:LRA=11'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-',
                    '-af', af, '-ar', '44100', '-ac', ac, '-b:a', br, path], input=raw, check=True)
    print(f'{name:22s} {len(a)/SR:5.1f}s {os.path.getsize(path)//1024:4d} KB')


# ---------- Synthese ----------

def note(n):
    """MIDI-Note -> Hz."""
    return 440 * 2 ** ((n - 69) / 12)


def pluck(freq, dur=2.5, bright=0.5, decay=0.996, body=True):
    """Karplus-Strong-Saite (Laute/Harfe/Pizzicato)."""
    n = int(dur * SR)
    p = int(SR / freq)
    buf = rng.uniform(-1, 1, p)
    # Anzupfposition: Kammfilter macht den Ton weicher
    buf = lp(np.stack([buf, buf], 1).astype(np.float32), 800 + 6000 * bright)[:, 0]
    out = np.zeros(n)
    idx = 0
    for i in range(n):
        v = buf[idx]
        nxt = buf[(idx + 1) % p]
        buf[idx] = decay * 0.5 * (v + nxt)
        out[i] = v
        idx = (idx + 1) % p
    if body:  # Resonanzkörper: leichte Formanten
        out = out + 0.3 * np.convolve(out, np.exp(-np.arange(200) / 40) * np.sin(np.arange(200) * 2 * np.pi * 220 / SR), 'same')
    out /= np.abs(out).max() + 1e-9
    s = np.stack([out, out], 1).astype(np.float32)
    return fade(s, 0.001, 0.3)


def brass(freq, dur, vib=5.0):
    """Einfaches Horn: Sägezahn mit Filterhüllkurve und leichtem Vibrato."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = freq * (1 + 0.004 * np.sin(2 * np.pi * vib * t) * np.clip(t / 0.4, 0, 1))
    ph = np.cumsum(f) / SR
    saw = 2 * (ph % 1) - 1
    saw += 0.5 * (2 * ((ph * 1.002) % 1) - 1)  # leichter Chorus
    att = np.clip(t / 0.06, 0, 1)
    rel = np.clip((dur - t) / 0.15, 0, 1)
    env = att * rel * (0.85 + 0.15 * np.exp(-t * 6))
    sig = saw * env
    # Filter öffnet beim Anblasen (Blechbläser-Charakter): grob über Mischung zweier Tiefpässe
    s = np.stack([sig, sig], 1).astype(np.float32)
    dark = lp(s, 900)
    bright = lp(s, 3200)
    bl = (np.exp(-t * 4) * 0.6 + 0.4)[:, None]
    return (dark * (1 - bl) + bright * bl).astype(np.float32)


def pad(freqs, dur, bright=1200, trem=0.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    sig = np.zeros(n)
    for f in freqs:
        for det in (-0.003, 0, 0.003):
            sig += np.sin(2 * np.pi * f * (1 + det) * t + rng.uniform(0, 6.28))
            sig += 0.3 * np.sin(2 * np.pi * 2 * f * (1 + det) * t)
    env = np.clip(t / (dur * 0.35), 0, 1) * np.clip((dur - t) / (dur * 0.4), 0, 1)
    if trem:
        env = env * (1 - 0.25 * (1 + np.sin(2 * np.pi * trem * t)) / 2)
    s = np.stack([sig, sig], 1) * env[:, None]
    s = lp(s.astype(np.float32), bright)
    return (s / (np.abs(s).max() + 1e-9)).astype(np.float32)


def glass(freq, dur=3.0):
    """Klangschale/Glasharfe: wenige unharmonische Teiltöne, weich angeschlagen."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    sig = np.zeros(n)
    for k, (m, a, d) in enumerate([(1, 1, 1.2), (2.76, 0.35, 0.8), (5.4, 0.12, 0.5)]):
        sig += a * np.sin(2 * np.pi * freq * m * t) * np.exp(-t / (d * dur / 2))
    env = np.clip(t / 0.08, 0, 1)
    s = np.stack([sig, sig], 1) * env[:, None]
    return (s / np.abs(s).max()).astype(np.float32)


def noise_swell(dur, hz=600, peak=0.6):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = rng.standard_normal((n, 2)).astype(np.float32)
    s = lp(s, hz)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2
    return (s / np.abs(s).max() * env[:, None]).astype(np.float32)


# ---------- Sounds ----------

def nacht():
    """Nacht beginnt: Wind schwillt an, Eule, fernes Wolfsheulen, tiefes Pad - kein Gong."""
    m = Mix(9)
    m.add(load('eerie_wind.ogg', 10, 19, -6), 0)
    m.add(pad([note(38), note(45), note(50)], 8.5, 700), 0.2, -12)
    m.add(distant(load('howl-500646-1.ogg', 0.2, 6.0), 1800, 0.55), 1.6, -7, -0.5)
    m.add(reverb(load('owl-450214-0.ogg'), 1.8, 0.35), 5.4, -6, 0.6)
    m.add(reverb(load('owl-450214-1.ogg'), 1.8, 0.35), 6.6, -8, 0.6)
    m.render('nacht', fout=1.8)


def dieb():
    """Dieb: Schleich-Pizzicato, knarrende Dielen, Karten werden getauscht, Münzen."""
    m = Mix(6.5)
    # schleichende Moll-Pizzicato-Linie (E-Moll, staccato)
    seq = [(40, 0.0), (43, 0.45), (44, 0.9), (45, 1.35), (46, 2.25), (47, 2.7), (52, 3.6), (40, 4.3)]
    for n, t in seq:
        s = pluck(note(n + 12), 0.9, 0.3, 0.985)
        m.add(reverb(s, 1.2, 0.2), t, -9, rng.uniform(-0.3, 0.3))
    for t, f in [(0.2, 'wood-step-485421-0.ogg'), (0.9, 'wood-step-485421-1.ogg'), (1.6, 'wood-step-405115-0.ogg'), (2.3, 'wood-step-485421-2.ogg')]:
        m.add(load(f), t, -10, -0.4 + t * 0.2)
    m.add(load('creak1.ogg', rate=0.85), 1.2, -12, 0.3)
    m.add(load('cardSlide3.ogg'), 3.0, -9, 0.1)
    m.add(load('cardShuffle.ogg', 0, 1.3), 3.4, -12, 0.0)
    m.add(load('handleCoins.ogg'), 4.9, -12, 0.4)
    m.render('dieb', fout=0.8)


def amor():
    """Amor: warme Lauten-Harfen-Arpeggien (F-Dur -> d-Moll -> B -> C), Pfeil fliegt."""
    m = Mix(7)
    prog = [[53, 57, 60, 65, 69], [50, 57, 62, 65, 69], [46, 53, 58, 62, 65], [48, 55, 60, 64, 67, 72]]
    t = 0.0
    for chord in prog:
        for i, n in enumerate(chord):
            m.add(pluck(note(n), 3.0, 0.45, 0.998), t + i * 0.11, -6 - i * 0.5, -0.5 + i * 0.25)
        t += 1.2
    m.add(pad([note(53), note(60), note(65)], 6, 1500), 0.3, -16)
    m.add(load('scythian-recurve-arrow-passby-1.flac'), 4.9, -11, -0.6)
    m.buf = reverb(m.buf, 2.2, 0.3)[: len(m.buf)]
    m.render('amor', fout=1.5)


def seherin():
    """Seherin: leise, mystisch - Klangschalen, Hauchstimmen, tiefer Bordun."""
    m = Mix(6.5)
    m.add(pad([note(45), note(52), note(57)], 6.3, 900, trem=0.3), 0, -10)
    m.add(load('2022-10-26 Fire in the Mist - Vocal Mist.wav'), 0.5, -12)
    for t, n, p in [(0.6, 76, -0.4), (1.9, 81, 0.4), (3.2, 79, -0.2), (4.3, 88, 0.3)]:
        m.add(glass(note(n), 2.6), t, -16, p)
    m.buf = reverb(m.buf, 3.0, 0.4)[: len(m.buf)]
    m.render('seherin', fout=1.5, lufs=-20)


def werwolf():
    """Werwölfe: dunkles Dröhnen, Knurren, einzelnes Heulen, dann das Rudel antwortet."""
    m = Mix(10)
    m.add(load('2023-05-10 Depleted - Spooky Pad.wav', gain=-4), 0)
    m.add(pad([note(31), note(38)], 9.5, 300), 0, -6)
    m.add(load('Growl.wav', rate=0.82), 0.4, -5, -0.3)
    m.add(load('Growl 2.wav', rate=0.78), 1.4, -8, 0.4)
    m.add(reverb(load('howl-500646-0.ogg', 0.1, 6.5), 2.5, 0.3), 2.4, -3, -0.1)
    m.add(distant(load('pack-158780-0.ogg'), 3500, 0.4), 5.6, -6, 0.5)
    m.add(distant(load('pack-158780-2.ogg'), 2500, 0.5), 6.4, -9, -0.6)
    m.render('werwolf', fout=2.0, lufs=-15)


def hexe():
    """Hexe: blubbernder Kessel, Zauberglitzern, Hexenlachen."""
    m = Mix(7)
    m.add(load('loop_bubbles_02.ogg', 0, 6.8, -6), 0)
    m.add(pad([note(41), note(48), note(53)], 6.5, 600), 0, -14)
    m.add(load('fairy-dust-shimmer.wav', 0, 3.0, -14), 0.8, 0, 0.3)
    m.add(reverb(load('witch_cackle_2.ogg'), 1.6, 0.25), 2.6, -1, -0.2)
    m.render('hexe', fout=1.2)


def morgen():
    """Morgen: Hahn weckt das Dorf, Vögel, warmer Dur-Akkord."""
    m = Mix(8)
    birds = load('atmo-tag.mp3', 5, 13, -8) if os.path.exists(os.path.join(RAW, 'atmo-tag.mp3')) else None
    if birds is not None:
        m.add(fade(birds, 1.5, 1.5), 0)
    m.add(load('2023-04-28 Learning As I Go - The Elusive Major Chord.wav', gain=-12), 1.0)
    m.add(reverb(load('onion-rooster0.wav'), 1.5, 0.25), 0.3, -2, 0.3)
    m.add(distant(load('onion-rooster1.wav'), 3000, 0.5), 3.4, -10, -0.6)
    m.render('morgen', fout=1.8)


def opfer():
    """Opfer verkünden: Krähe, Totenglocke, gedämpfter Moll-Akkord."""
    m = Mix(10)
    m.add(pad([note(38), note(45), note(53)], 9.5, 600), 0, -10)
    m.add(distant(load('crow-536732-0.ogg'), 4000, 0.3), 0.1, -8, -0.6)
    toll = load('rip_bell_toll.ogg', 0, 7.0)
    m.add(toll, 0.9, -3)
    m.add(toll, 4.4, -6)
    m.add(distant(load('crow-536732-1.ogg'), 3000, 0.5), 7.2, -14, 0.6)
    m.render('opfer', fout=2.5)


def hauptmann():
    """Hauptmann-Wahl: Trommelwirbel, dann Hornfanfare."""
    m = Mix(7)
    m.add(load('snare.mp3', 0, 2.6, -1) if os.path.exists(os.path.join(RAW, 'snare.mp3')) else np.zeros((1, 2), np.float32), 0)
    fan = [(55, 0.0, 0.35), (60, 0.38, 0.35), (64, 0.76, 0.35), (67, 1.14, 0.9), (64, 2.1, 0.25), (67, 2.38, 1.5)]
    h = Mix(4.5)
    for n, t, d in fan:
        h.add(brass(note(n), d), t, -6)
        h.add(brass(note(n - 12), d), t, -14)
    m.add(reverb(h.buf, 2.0, 0.3), 2.3, 0)
    m.add(load('impactWood_heavy_000.ogg'), 2.3, -8)
    m.render('hauptmann', fout=1.5)


def abstimmung():
    """Diskussion & Abstimmung: Dorfgemurmel schwillt an, drei Richterhammer-Schläge."""
    m = Mix(7)
    crowd = load('tavern-394290-0.ogg', 2, 8.5, -6)
    n = len(crowd)
    env = np.clip(np.arange(n) / (SR * 2.5), 0, 1)
    m.add(crowd * env[:, None], 0)
    m.add(load('tavern-455732-0.ogg', 5, 11.5, -10), 0)
    for i, t in enumerate([4.7, 5.25, 5.8]):
        m.add(reverb(load(f'impactWood_heavy_00{i}.ogg'), 1.0, 0.2), t, -2 if i < 2 else 0)
    m.render('abstimmung', fout=0.8)


def jaeger():
    """Jäger, Variante 1: Gewehrschuss mit Echo, Krähen fliegen auf."""
    m = Mix(6)
    m.add(load('model-1894-mid-shot1.flac'), 0.15, -1)
    m.add(distant(load('model-1894-mid-shot1.flac', 0, 1.5), 1200, 0.7), 0.55, -14, 0.5)
    m.add(load('wings-19295-0.ogg'), 0.8, -10, 0.4)
    m.add(load('wings-701283-0.ogg'), 1.1, -12, -0.3)
    m.add(distant(load('crow-536732-0.ogg'), 5000, 0.3), 1.3, -10, 0.6)
    m.add(distant(load('crow-741366-0.ogg'), 4000, 0.4), 2.0, -12, -0.5)
    m.render('jaeger', fout=1.0, tp=-1.0)


def jaeger2():
    """Jäger, Variante 2: Bogen wird gespannt, Pfeil fliegt und schlägt ein."""
    m = Mix(4)
    # Spannen: knarrendes Holz + Lederknarzen gedehnt
    m.add(load('creak1.ogg', rate=0.6), 0.1, -6, -0.2)
    m.add(load('creak3.ogg', rate=0.5), 0.6, -8, -0.2)
    m.add(load('scythian-recurve-heavy-arrow-pass-1.flac'), 1.35, -3, -0.4)
    m.add(load('scythian-recurve-arrow-passby-1.flac'), 1.4, -4, 0.2)
    m.add(reverb(load('arrow-wood-521242-0.ogg'), 1.2, 0.25), 2.05, -2, 0.5)
    m.render('jaeger-2', fout=0.8)


def suendenbock():
    m = Mix(3.2)
    m.add(reverb(load('goat-581240-0.ogg'), 1.2, 0.2), 0.1, 0)
    m.add(reverb(load('goat-581240-1.ogg'), 1.2, 0.2), 1.3, -3, 0.2)
    m.render('suendenbock', fout=0.6)


# ---------- Atmo-Betten (Schleifen) und Einzel-Ereignisse ----------

def loopify(a, xf=2.0):
    """Ende in den Anfang überblenden -> nahtlose Schleife."""
    x = int(xf * SR)
    head, body, tail = a[:x], a[x:-x], a[-x:]
    w = np.linspace(0, 1, x)[:, None]
    return np.concatenate([body, tail * (1 - w) + head * w]).astype(np.float32)


def bett_wolf():
    """Spannungs-Bett während der Werwolf-Phase: tiefer, pulsierender Bordun mit Herzschlag."""
    dur = 26
    n = int(dur * SR)
    t = np.arange(n) / SR
    drone = np.sin(2 * np.pi * note(31) * t) + 0.5 * np.sin(2 * np.pi * note(38) * t + 1)
    drone *= 1 - 0.35 * (1 + np.sin(2 * np.pi * 0.2 * t)) / 2
    out = np.stack([drone, drone], 1).astype(np.float32) * 0.25
    sp = load('2022-04-23 Occult Blood - Spooky Times.wav', 0, 17.5, -6)
    out[: len(sp)] += sp
    k = int(9 * SR)
    out[k:k + len(sp)] += sp[: n - k] * 0.8
    hb = lp(load('liebende.mp3', 0, 1.1, -8), 180)
    for s0 in np.arange(0.4, dur, 1.5):
        i = int(s0 * SR); j = min(n, i + len(hb))
        out[i:j] += hb[: j - i]
    write('bett-wolf', loopify(out), lufs=-24, mono=True, br='64k')


def bett_dorf():
    """Spannungs-Bett der Diskussion: Dorfgemurmel als Schleife."""
    a = load('tavern-394290-0.ogg', 0, 22, -6) + load('tavern-455732-0.ogg', 0, 22, -12)
    write('bett-dorf', loopify(a, 3.0), lufs=-26, mono=True, br='64k')


def events():
    """Einzel-Ereignisse für lebendige Atmo (werden zufällig, leise und gestreut abgespielt)."""
    ev = {
        'ev-eule-1': distant(load('owl-450214-0.ogg'), 3500, 0.45),
        'ev-eule-2': distant(load('owl-558396-1.ogg'), 3500, 0.45),
        'ev-wolf-fern': distant(load('howl-500646-3.ogg', 0.2, 6.0), 1500, 0.6),
        'ev-hund-fern': distant(np.concatenate([load('dog-832435-1.ogg'), np.zeros((int(0.25 * SR), 2), np.float32), load('dog-832435-1.ogg')]), 2000, 0.6),
        'ev-wind': fade(load('weather-windStrong-708746-0.ogg', 3, 9), 1.5, 2.5),
        'ev-donner': fade(load('thunderFar-568969-0.ogg'), 0.05, 2.0),
        'ev-kraehe': distant(load('crow-536732-1.ogg'), 5000, 0.35),
        'ev-huhn': distant(load('hen-233097-0.ogg'), 5000, 0.3),
        'ev-kuh': distant(load('cow-59245-0.ogg'), 3000, 0.45),
        'ev-pferd': distant(load('horse-0863-0.ogg'), 4000, 0.35),
        'ev-hahn-fern': distant(load('onion-rooster1.wav'), 2500, 0.6),
    }
    for k, a in ev.items():
        write(k, fade(a, 0.01, 0.5), lufs=-22, mono=True, br='64k', tp=-3)


# ---------- Neumond (Phase 3): eigene Synthese, nur bestehende CC0-Sounds als Rohmaterial ----------

def flute(freq, dur, vib=5.2, breath=0.04):
    """Holzflöte: fast reiner Sinus mit leisen Obertönen, Anblas-Rauschen, verzögertes Vibrato."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    v = 1 + 0.006 * np.sin(2 * np.pi * vib * t) * np.clip((t - 0.25) / 0.4, 0, 1)
    ph = 2 * np.pi * np.cumsum(freq * v) / SR
    sig = np.sin(ph) + 0.18 * np.sin(2 * ph) + 0.06 * np.sin(3 * ph)
    noise = rng.standard_normal(n)
    nb = lp(lp(np.stack([noise, noise], 1).astype(np.float32), freq * 2.5), freq * 2.5)[:, 0]
    nb = hp(np.stack([nb, nb], 1).astype(np.float32), freq * 0.8)[:, 0]
    chiff = np.exp(-t / 0.04)
    sig = sig + nb / (np.abs(nb).max() + 1e-9) * (breath + 0.25 * chiff)
    env = np.clip(t / 0.07, 0, 1) * np.clip((dur - t) / 0.12, 0, 1)
    s = np.stack([sig, sig], 1) * env[:, None]
    return (s / (np.abs(s).max() + 1e-9)).astype(np.float32)


def bell(freq, dur=0.6):
    """Kleines Schellenglöckchen: hohe, unharmonische Teiltöne, kurzer Ausklang."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    sig = sum(a * np.sin(2 * np.pi * freq * m * t) * np.exp(-t / d) for m, a, d in [(1, 1, 0.18), (2.4, 0.5, 0.1), (4.1, 0.3, 0.05), (6.3, 0.15, 0.03)])
    s = np.stack([sig, sig], 1) * np.clip(t / 0.002, 0, 1)[:, None]
    return (s / np.abs(s).max()).astype(np.float32)


def glide(f0, f1, dur, vib=6.0):
    """Horn mit Tonhöhen-Rutsch (für das „Wah-wah“ des Dorfdeppen)."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = np.geomspace(f0, f1, n) * (1 + 0.012 * np.sin(2 * np.pi * vib * t))
    ph = np.cumsum(f) / SR
    saw = 2 * (ph % 1) - 1 + 0.4 * (2 * ((ph * 1.003) % 1) - 1)
    env = np.clip(t / 0.04, 0, 1) * np.clip((dur - t) / 0.12, 0, 1)
    s = np.stack([saw, saw], 1) * env[:, None]
    s = lp(s.astype(np.float32), 1400)
    return (s / (np.abs(s).max() + 1e-9)).astype(np.float32)


def tick(dur=0.09, hz=2500):
    """Uhr-Ticken: kurzes, gefiltertes Holzklicken."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = rng.standard_normal((n, 2)) * np.exp(-t / 0.008)[:, None]
    s = lp(hp(s.astype(np.float32), hz * 0.5), hz)
    return (s / np.abs(s).max()).astype(np.float32)


def drum(freq=55, dur=1.6):
    """Tiefe Pauke: Sinus mit Tonhöhen-Abfall und Fell-Rauschen."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = freq * (1 + 0.6 * np.exp(-t / 0.05))
    sig = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.5)
    sig += 0.3 * rng.standard_normal(n) * np.exp(-t / 0.03)
    s = lp(np.stack([sig, sig], 1).astype(np.float32), 900)
    return (s / np.abs(s).max()).astype(np.float32)


def reverse(a):
    return a[::-1].copy()


def alter():
    """Der Alte: Schaukelstuhl knarrt, Standuhr tickt, tiefer, warmer Bordun (der Alte überlebt den ersten Angriff)."""
    m = Mix(6.5)
    m.add(pad([note(38), note(45), note(50)], 6.3, 500), 0, -9)
    creak = load('alter.mp3')
    m.add(creak, 0.4, -6, -0.4)
    m.add(load('alter.mp3', rate=0.9), 2.4, -8, 0.3)
    for i in range(8):
        m.add(tick(hz=2800 if i % 2 else 2100), 0.6 + i * 0.62, -14, 0.15 if i % 2 else -0.15)
    m.add(glass(note(62), 3.5), 4.2, -20, 0.2)  # Uhrschlag, sanft
    m.buf = reverb(m.buf, 1.8, 0.25)[: len(m.buf)]
    m.render('alter', fout=1.5, lufs=-16.5)


def heiler():
    """Heiler: warmes Dur-Arpeggio auf Klangschalen, weicher Akkord, das alte Glockenspiel als Funkeln."""
    m = Mix(6)
    m.add(pad([note(53), note(57), note(60), note(65)], 5.8, 1400), 0, -10)
    for i, n in enumerate([65, 69, 72, 77]):
        m.add(glass(note(n), 3.0), 0.3 + i * 0.45, -9, -0.5 + i * 0.33)
    m.add(load('heiler.mp3'), 2.6, -12, 0.2)
    m.add(noise_swell(3.0, 5000, 0.3), 1.6, -30)
    m.buf = reverb(m.buf, 2.6, 0.35)[: len(m.buf)]
    m.render('heiler', fout=1.8, lufs=-16.5)


def floetenspieler():
    """Flötenspieler: hypnotische Holzflöten-Melodie in d-phrygisch über einem leisen Bordun."""
    m = Mix(7)
    m.add(pad([note(38), note(45)], 6.8, 400, trem=0.8), 0, -12)
    mel = [(62, 0.5), (63, 0.5), (65, 0.9), (63, 0.4), (62, 0.4), (60, 0.4), (62, 1.3), (69, 0.45), (67, 0.45), (65, 0.45), (63, 0.4), (62, 1.6)]
    t = 0.3
    for n, d in mel:
        m.add(flute(note(n + 12), d * 1.05), t, -4, -0.1)
        t += d * 0.92
    m.buf = reverb(m.buf, 2.4, 0.35)[: len(m.buf)]
    m.render('floetenspieler', fout=1.6, lufs=-16.5)


def verzauberte():
    """Verzauberte: das Flötenmotiv fern als Echo, rückwärts anschwellendes Funkeln, Glas-Akkord."""
    m = Mix(6)
    m.add(reverse(fade(load('verzauberte.mp3'), 0.01, 0.4)), 0, -8)
    t = 1.0
    for n, d in [(74, 0.45), (75, 0.45), (77, 0.8), (74, 1.2)]:
        m.add(distant(flute(note(n + 12), d), 3000, 0.6), t, -10, 0.4)
        t += d * 0.9
    for i, n in enumerate([62, 65, 69]):
        m.add(glass(note(n + 12), 3.2), 2.2 + i * 0.12, -14, -0.4 + i * 0.4)
    m.add(pad([note(50), note(53), note(57)], 5.6, 900, trem=0.5), 0.2, -14)
    m.buf = reverb(m.buf, 3.0, 0.4)[: len(m.buf)]
    m.render('verzauberte', fout=1.6, lufs=-16.5)


def dorfdepp():
    """Dorfdepp: Narrenschellen und ein mittelalterliches Horn, das traurig nach unten rutscht."""
    m = Mix(4.2)
    for i in range(7):
        m.add(bell(2300 + 180 * (i % 3), 0.5), 0.05 + i * 0.09, -10, -0.5 + (i % 3) * 0.5)
    m.add(glide(note(58), note(57), 0.45), 0.9, -4)
    m.add(glide(note(57), note(56), 0.45), 1.45, -4)
    m.add(glide(note(56), note(49), 1.3), 2.0, -3)
    for i in range(3):
        m.add(bell(2100 + 200 * i, 0.4), 3.4 + i * 0.12, -16, 0.4)
    m.buf = reverb(m.buf, 1.2, 0.2)[: len(m.buf)]
    m.render('dorfdepp', fout=0.6, lufs=-16.5)


def ereignis():
    """Ereignis: Karte wird umgedreht (Rauschen), Paukenschlag, geheimnisvoller verminderter Akkord."""
    m = Mix(5.5)
    m.add(fade(hp(noise_swell(0.35, 6000), 1500), 0.01, 0.05), 0.15, -12, 0.2)
    m.add(drum(49, 2.0), 0.45, -3)
    m.add(pad([note(47), note(50), note(53), note(56)], 4.8, 1000, trem=0.4), 0.5, -9)
    for i, n in enumerate([71, 74, 77]):
        m.add(glass(note(n), 2.6), 0.9 + i * 0.35, -16, -0.4 + i * 0.4)
    m.buf = reverb(m.buf, 2.4, 0.35)[: len(m.buf)]
    m.render('ereignis', fout=1.4, lufs=-16.5)


# ---------- Natur-Schichten (Audit): Grillen, Bäume, Eulen nah/fern, Unterholz ----------

def xcat(*parts, xf=3.0):
    """Teile mit Überblendung aneinanderhängen."""
    x = int(xf * SR)
    out = parts[0]
    w = np.linspace(0, 1, x)[:, None]
    for b in parts[1:]:
        out = np.concatenate([out[:-x], out[-x:] * (1 - w) + b[:x] * w, b[x:]])
    return out.astype(np.float32)


def natur():
    """Dauer-Schichten für die Nacht und nahtlose Tag-Atmo."""
    grillen = xcat(load('night-320227-0.ogg'), load('night-320227-1.ogg'))
    write('atmo-grillen', loopify(hp(grillen, 120), 3.0), lufs=-26, br='96k')
    baeume = xcat(load('weather-windLight-181250-0.ogg'), load('weather-windLight-181254-0.ogg'), load('weather-windLight-181254-1.ogg'), xf=4.0)
    write('atmo-baeume', loopify(hp(baeume, 280), 4.0), lufs=-27, br='96k')
    write('atmo-tag', loopify(load('atmo-tag-src.mp3'), 3.0), lufs=-24.4, br='128k')


def natur_events():
    """Eulen (nah/fern), Rascheln und Knacken im Unterholz, Fuchs."""
    def mix(length, items, t60=1.2, wet=0.2, lpf=None):
        m = Mix(length)
        for name, at, gain, *rest in items:
            a = load(name)
            if rest and rest[0]:
                a = lp(a, rest[0])
            m.add(fade(a, 0.005, 0.08), at, gain)
        b = lp(m.buf, lpf) if lpf else m.buf
        return reverb(b, t60, wet)[: int((length + t60 * 0.6) * SR)]

    near = {
        'ev-eule-nah-1': mix(4.0, [('owl-450214-0.ogg', 0.1, 0), ('owl-450214-1.ogg', 1.7, -1)], 1.4, 0.22),
        'ev-eule-nah-2': mix(4.5, [('owl-558396-0.ogg', 0.1, 0), ('owl-558396-1.ogg', 1.0, 0), ('wings-651753-0.ogg', 2.7, -9)], 1.2, 0.18),
    }
    far = {
        'ev-eule-fern-1': mix(4.5, [('owl-450214-1.ogg', 0.1, 0), ('owl-450214-1.ogg', 2.4, -2)], 2.6, 0.6, 2200),
        'ev-eule-fern-2': mix(3.5, [('owl-558396-0.ogg', 0.1, 0), ('owl-558396-1.ogg', 1.1, 0)], 2.6, 0.6, 1800),
        'ev-fuchs': mix(4.0, [('fox-546948-1.ogg', 0.1, 0), ('fox-546948-0.ogg', 2.0, -3)], 2.4, 0.55, 2600),
    }
    brush = {
        'ev-unterholz-1': mix(2.6, [('foliage-any-106114-0.ogg', 0.2, -4), ('foliage-any-106114-1.ogg', 0.55, -5), ('foliage-any-106114-2.ogg', 0.85, -4), ('crunch-336633-0.ogg', 1.4, -2, 4000)], 1.5, 0.25),
        'ev-unterholz-2': mix(2.4, [('crunch-192146-0.ogg', 0.3, -2, 2500), ('foliage-any-106114-1.ogg', 0.8, -8)], 2.0, 0.4),
        'ev-unterholz-3': mix(3.2, [('foliage-any-106114-0.ogg', 0.2, -6), ('foliage-any-106114-2.ogg', 0.9, -6), ('foliage-any-106114-1.ogg', 1.5, -7), ('crunch-336633-0.ogg', 1.95, -4, 3500), ('foliage-any-106114-0.ogg', 2.4, -8)], 1.2, 0.25),
    }
    for k, a in near.items():
        write(k, fade(a, 0.01, 0.6), lufs=-19, mono=True, br='64k', tp=-3)
    for k, a in far.items():
        write(k, fade(a, 0.01, 0.8), lufs=-25, mono=True, br='64k', tp=-3)
    for k, a in brush.items():
        write(k, fade(a, 0.01, 0.6), lufs=-22, mono=True, br='64k', tp=-3)


# ---------- Sieges-Finale (Audit): je Partei ein eigener, längerer Abschluss ----------

def sieg():
    """Vier Finale à 10–13 s; bauen auf den bisherigen Siegen auf (Rohdateien *-src.mp3)."""
    # Dorf: alter Fanfaren-Stoß, dann Horn-Fanfare in D-Dur, Glocken und warmer Schlussakkord
    m = Mix(12.5)
    m.add(load('sieg-dorf-src.mp3'), 0, -2)
    h = Mix(7)
    for n, t, d in [(62, 0.0, 0.3), (66, 0.32, 0.3), (69, 0.64, 0.3), (74, 0.96, 1.0), (71, 2.0, 0.3), (74, 2.32, 2.2)]:
        h.add(brass(note(n), d), t, -6)
        h.add(brass(note(n - 12), d), t, -13)
    m.add(reverb(h.buf, 2.2, 0.3), 3.6, 0)
    m.add(pad([note(50), note(57), note(62), note(66)], 6.5, 1600), 5.6, -10)
    for i, n in enumerate([74, 78, 81, 86]):
        m.add(glass(note(n), 3.2), 6.0 + i * 0.25, -15, -0.5 + i * 0.33)
    m.buf = reverb(m.buf, 2.6, 0.25)[: len(m.buf)]
    m.render('sieg-dorf', fout=2.5, lufs=-16.5, br='112k')

    # Werwölfe: Heulen, Paukenschläge, dunkler Moll-Akkord und ein zweites, fernes Rudel
    m = Mix(13)
    m.add(load('sieg-werwoelfe-src.mp3'), 0, 0)
    for i, t in enumerate([1.2, 2.0, 2.8, 5.6]):
        m.add(drum(41 if i < 3 else 36, 2.2), t, -2 - i)
    m.add(pad([note(38), note(45), note(50), note(53)], 8.5, 700, trem=0.25), 3.2, -8)
    m.add(distant(load('sieg-werwoelfe-src.mp3'), 1500, 0.6), 6.4, -6, 0.4)
    m.buf = reverb(m.buf, 3.0, 0.3)[: len(m.buf)]
    m.render('sieg-werwoelfe', fout=3.0, lufs=-16.5, br='112k')

    # Verliebte: Herzschlag, Harfen-Arpeggien F–B–C–F, Glas-Glöckchen, warmes Pad
    m = Mix(11.5)
    hb = lp(load('liebende.mp3', 0, 1.1, -4), 200)
    for t in (0.0, 0.8):
        m.add(hb, t, -4)
    t = 1.6
    for chord in ([53, 57, 60, 65], [58, 62, 65, 70], [60, 64, 67, 72], [53, 57, 60, 65, 69, 72]):
        for k, n in enumerate(chord):
            m.add(pluck(note(n + 12), 2.6, 0.45), t + k * 0.13, -6, -0.4 + k * 0.2)
        t += 1.25
    m.add(pad([note(53), note(57), note(60), note(65)], 7.5, 1300), 2.0, -11)
    for i, n in enumerate([77, 81, 84]):
        m.add(glass(note(n), 3.0), 7.0 + i * 0.3, -14, -0.3 + i * 0.3)
    m.buf = reverb(m.buf, 2.4, 0.3)[: len(m.buf)]
    m.render('sieg-verliebte', fout=2.5, lufs=-16.5, br='112k')

    # Flötenspieler: triumphierende Flötenmelodie über Bordun, Schellen, Echo zum Schluss
    m = Mix(11.5)
    m.add(pad([note(38), note(45), note(50)], 11, 500, trem=0.6), 0, -11)
    mel = [(62, 0.35), (65, 0.35), (69, 0.7), (67, 0.35), (69, 0.35), (70, 0.7), (69, 0.35), (67, 0.35), (65, 0.35), (63, 0.35), (62, 1.4), (74, 0.5), (72, 0.5), (69, 0.5), (62, 1.8)]
    t = 0.4
    for n, d in mel:
        m.add(flute(note(n + 12), d * 1.05), t, -4, -0.1)
        t += d * 0.95
    for i in range(6):
        m.add(bell(2300 + 160 * (i % 3), 0.5), 4.2 + i * 0.18, -14, -0.5 + (i % 3) * 0.5)
    m.add(distant(flute(note(74), 1.6), 2000, 0.6), t + 0.2, -10, 0.5)
    m.buf = reverb(m.buf, 2.6, 0.35)[: len(m.buf)]
    m.render('sieg-floete', fout=2.5, lufs=-16.5, br='112k')



# ---------- Vielfalt (Sound-Audit 2): zweite und dritte Fassung der wiederkehrenden Schritte ----------
# Jede Fassung behält die Erkennungsmerkmale der Rolle, klingt aber anders (andere Aufnahme, Tonart, Abfolge).
# src-*.mp3 sind die bisherigen Fassungen aus sounds/ (CC0), als Rohmaterial wiederverwendet.

def vielfalt_nacht():
    # Nacht 2: Böe, Fledermäuse, fernes Gewitter, tiefes Pad in d-Moll
    m = Mix(9)
    m.add(load('eerie_wind.ogg', 21, 30, -6), 0)
    m.add(pad([note(38), note(41), note(45)], 8.6, 600), 0.2, -12)
    m.add(distant(load('thunderFar-568969-1.ogg', 0, 6), 1500, 0.4), 1.2, -8, 0.4)
    for t, f, p in [(4.6, 'bat-wing-546823-0.ogg', -0.5), (4.9, 'bat-chirp-455593-0.ogg', -0.3), (5.3, 'bat-wing-546823-1.ogg', 0.2), (5.5, 'bat-chirp-455593-2.ogg', 0.4)]:
        m.add(reverb(load(f), 1.2, 0.3), t, -12, p)
    m.add(distant(load('owl-558396-0.ogg'), 2400, 0.5), 6.8, -9, 0.6)
    m.render('nacht-2', fout=1.8)
    # Nacht 3: Grillen und Frösche setzen ein, Rudel fern, Eule nah
    m = Mix(9)
    m.add(fade(load('night-320227-1.ogg', 0, 9, -10), 2.5, 2.0), 0)
    m.add(pad([note(36), note(43), note(48)], 8.6, 500, trem=0.4), 0.1, -12)
    m.add(distant(load('pack-158780-2.ogg'), 1800, 0.6), 1.8, -10, -0.6)
    m.add(reverb(load('owl-450214-1.ogg'), 1.6, 0.3), 5.6, -6, 0.5)
    m.add(reverb(load('owl-450214-0.ogg'), 1.6, 0.3), 6.9, -8, 0.5)
    m.render('nacht-3', fout=1.8)


def vielfalt_morgen():
    # Morgen 2: Rotkehlchen, ferner Hahn, Dorfglocken, G-Dur-Pad
    m = Mix(8)
    for t, f, p in [(0.2, 'songbird-570198-0.ogg', -0.4), (0.9, 'songbird-570198-1.ogg', 0.5), (2.0, 'songbird-165527-0.ogg', -0.2), (3.6, 'songbird-570198-0.ogg', 0.3), (5.2, 'songbird-570198-1.ogg', -0.5)]:
        m.add(reverb(load(f), 1.0, 0.2), t, -10, p)
    m.add(pad([note(55), note(59), note(62), note(67)], 7.5, 1600), 0.4, -14)
    for i, t in enumerate([1.4, 2.6, 3.8]):
        m.add(distant(bell(note([67, 64, 60][i]), 2.4), 3000, 0.55), t, -10, 0.6)
    m.add(distant(load('src-morgen.mp3', 0.3, 2.6), 2600, 0.5), 4.6, -9, -0.6)
    m.render('morgen-2', fout=1.8)
    # Morgen 3: Hühner im Hof, Taube, Hahn nah, warmer Akkord
    m = Mix(8)
    m.add(pad([note(53), note(57), note(60), note(65)], 7.6, 1800), 0.2, -14)
    m.add(reverb(load('src-morgen.mp3', 0.2, 2.8), 1.2, 0.2), 0.6, -4, 0.2)
    for t, f, p, g in [(3.1, 'hen-233097-0.ogg', -0.5, -9), (3.6, 'hen-724216-0.ogg', 0.4, -10), (4.4, 'pigeon-517683-0.ogg', 0.6, -12), (5.0, 'songbird-165527-1.ogg', -0.3, -12), (5.7, 'hen-233097-0.ogg', 0.2, -12)]:
        m.add(reverb(load(f), 0.9, 0.18), t, g, p)
    m.render('morgen-3', fout=1.8)


def vielfalt_werwolf():
    # Werwölfe 2: Herzschlag-Pauke, Rudel antwortet zuerst, dann ein nahes Heulen
    m = Mix(10)
    m.add(load('2022-04-23 Occult Blood - Spooky Times.wav', 0, 10, -6), 0)
    for i in range(6):
        t = 0.3 + i * 0.86
        m.add(drum(48, 0.6), t, -8 - i * 0.5)
        m.add(drum(46, 0.5), t + 0.24, -12 - i * 0.5)
    m.add(distant(load('pack-158780-0.ogg'), 3000, 0.45), 1.6, -6, -0.5)
    m.add(load('Growl 2.wav', rate=0.74), 3.8, -8, 0.3)
    m.add(reverb(load('howl-500646-3.ogg', 0.1, 6.0), 2.4, 0.3), 4.4, -3, 0.1)
    m.render('werwolf-2', fout=2.0, lufs=-15)
    # Werwölfe 3: Knurren rund um den Tisch, tiefes Dröhnen, zwei Heuler im Wechsel
    m = Mix(10)
    m.add(pad([note(29), note(36), note(41)], 9.6, 260), 0, -5)
    m.add(load('2023-05-10 Depleted - Spooky Pad.wav', gain=-8, rate=0.9), 0)
    m.add(load('Growl.wav', rate=0.7), 0.3, -6, 0.6)
    m.add(load('Growl.wav', rate=0.86), 1.2, -9, -0.6)
    m.add(reverb(load('howl-500646-1.ogg', 0.2, 5.0), 2.2, 0.3), 2.3, -4, -0.4)
    m.add(distant(load('howl-500646-0.ogg', 0.5, 5.5), 2600, 0.5), 5.2, -8, 0.5)
    m.render('werwolf-3', fout=2.0, lufs=-15)


def vielfalt_seherin():
    # Seherin 2: Kristall-Arpeggio in fis-Moll, Hauchstimme rückwärts, leises Uhr-Ticken
    m = Mix(6.5)
    m.add(pad([note(42), note(49), note(54)], 6.3, 800, trem=0.5), 0, -10)
    m.add(reverse(load('2022-10-26 Fire in the Mist - Vocal Mist.wav')), 0.3, -13)
    for i, n in enumerate([78, 81, 85, 90, 85]):
        m.add(glass(note(n), 2.4), 0.8 + i * 0.55, -16, -0.6 + i * 0.3)
    for i in range(8):
        m.add(tick(0.06, 3200), 2.6 + i * 0.42, -30, 0.5)
    m.buf = reverb(m.buf, 3.2, 0.42)[: len(m.buf)]
    m.render('seherin-2', fout=1.5, lufs=-20)


def vielfalt_hexe():
    # Hexe 2: Feuer unter dem Kessel, Blubbern, Glitzern, Lachen
    m = Mix(7)
    m.add(load('fire-pot-451287-0.ogg', 3, 10, -8), 0)
    m.add(load('loop_bubbles_02.ogg', 2, 8.8, -9, rate=0.85), 0.2)
    m.add(pad([note(40), note(47), note(52)], 6.5, 500, trem=0.6), 0, -14)
    m.add(reverse(fade(load('fairy-dust-shimmer.wav', 0, 2.5, -10), 0.01, 0.5)), 1.0, 0, -0.3)
    m.add(reverb(load('src-hexe.mp3', 2.6, 5.4), 1.8, 0.3), 3.2, -2, 0.3)
    m.render('hexe-2', fout=1.2)


def vielfalt_heiler():
    # Heiler 2: Harfe in D-Dur aufwärts, Glas, weicher Akkord
    m = Mix(6)
    m.add(pad([note(50), note(54), note(57), note(62)], 5.8, 1300), 0, -11)
    for i, n in enumerate([62, 66, 69, 74, 78, 81]):
        m.add(pluck(note(n), 2.6, 0.4, 0.998), 0.3 + i * 0.22, -8 - i * 0.4, -0.6 + i * 0.24)
    for i, n in enumerate([74, 78, 81]):
        m.add(glass(note(n + 12), 2.8), 2.2 + i * 0.4, -18, 0.3 - i * 0.3)
    m.buf = reverb(m.buf, 2.8, 0.35)[: len(m.buf)]
    m.render('heiler-2', fout=1.8, lufs=-16.5)


def vielfalt_opfer():
    # Opfer 2: Wind, Nebelkrähe, eine tiefe Glocke, Moll-Akkord
    m = Mix(10)
    m.add(fade(load('eerie_wind.ogg', 2, 12, -12), 1.5, 2.5), 0)
    m.add(pad([note(36), note(43), note(51)], 9.5, 500), 0.3, -11)
    m.add(distant(load('crow-741366-0.ogg'), 3500, 0.35), 0.3, -8, 0.5)
    m.add(load('src-opfer.mp3', 0.9, 7.5, -3, rate=0.89), 1.2, -2)
    m.add(distant(load('crow-536732-0.ogg'), 3000, 0.5), 6.8, -14, -0.6)
    m.render('opfer-2', fout=2.5)


def vielfalt_abstimmung():
    # Abstimmung 2: anderes Gemurmel, zwei Hammerschläge, Glocke
    m = Mix(7)
    crowd = load('tavern-376456-0.ogg', 3, 9.5, -6)
    m.add(crowd * np.clip(np.arange(len(crowd)) / (SR * 2.0), 0, 1)[:, None], 0)
    m.add(load('tavern-267496-0.ogg', 8, 14.5, -11), 0)
    for i, t in enumerate([4.9, 5.6]):
        m.add(reverb(load(f'impactWood_heavy_00{i + 3}.ogg'), 1.0, 0.2), t, -1)
    m.add(reverb(bell(note(69), 1.6), 1.6, 0.3), 6.1, -12)
    m.render('abstimmung-2', fout=0.8)


def vielfalt_floete():
    # Flötenspieler 2: Melodie in e-dorisch, Schellen-Tamburin, Bordun
    m = Mix(7)
    m.add(pad([note(40), note(47)], 6.8, 420, trem=1.1), 0, -12)
    mel = [(64, 0.4), (66, 0.4), (67, 0.4), (69, 0.8), (67, 0.4), (66, 0.4), (64, 1.0), (71, 0.4), (69, 0.4), (67, 0.4), (66, 0.4), (64, 1.4)]
    t = 0.3
    for n, d in mel:
        m.add(flute(note(n + 12), d * 1.05), t, -4, 0.15)
        t += d * 0.9
    m.buf = reverb(m.buf, 2.2, 0.32)[: len(m.buf)]
    m.render('floetenspieler-2', fout=1.6, lufs=-16.5)
    # Verzauberte 2: Glas-Akkorde wie ein Spieluhr-Echo
    m = Mix(6)
    for i, n in enumerate([76, 79, 83, 88, 83, 79]):
        m.add(glass(note(n), 2.2), 0.4 + i * 0.35, -12, -0.5 + i * 0.2)
    m.add(distant(flute(note(76), 1.6), 2800, 0.6), 2.8, -10, 0.3)
    m.add(pad([note(52), note(55), note(59)], 5.6, 900, trem=0.6), 0.2, -14)
    m.buf = reverb(m.buf, 3.0, 0.45)[: len(m.buf)]
    m.render('verzauberte-2', fout=1.6, lufs=-16.5)


def vielfalt_events():
    """Mehr Umgebungs-Ereignisse: Tag (Vögel, Hof) und Nacht (Fledermäuse, Reh, Rudel, Gewitter, Frösche)."""
    def mix(length, items, t60=1.0, wet=0.18, lpf=None):
        m = Mix(length)
        for name, at, gain, *rest in items:
            a = load(name)
            if rest and rest[0]:
                a = lp(a, rest[0])
            m.add(fade(a, 0.005, 0.06), at, gain)
        b = lp(m.buf, lpf) if lpf else m.buf
        return reverb(b, t60, wet)[: int((length + t60 * 0.6) * SR)]

    day = {
        'ev-rotkehlchen': mix(3.2, [('songbird-570198-0.ogg', 0.1, 0), ('songbird-570198-1.ogg', 1.2, -1), ('songbird-570198-0.ogg', 2.3, -3)], 1.2, 0.25, 7000),
        'ev-amsel-warn': mix(2.4, [('songbird-165527-0.ogg', 0.1, 0), ('songbird-165527-1.ogg', 0.8, 0), ('songbird-165527-0.ogg', 1.5, -2)], 1.0, 0.25),
        'ev-taube': mix(2.0, [('pigeon-517683-0.ogg', 0.1, 0), ('pigeon-517683-0.ogg', 0.9, -2)], 1.0, 0.2),
        'ev-ziege': mix(2.6, [('goat-581240-0.ogg', 0.1, 0), ('goat-677220-0.ogg', 1.1, -3)], 2.0, 0.45, 3500),
        'ev-schaf': mix(2.4, [('sheep-710300-0.ogg', 0.1, 0)], 2.0, 0.45, 3500),
        'ev-katze': mix(1.8, [('cat-584895-0.ogg', 0.1, 0), ('cat-584895-1.ogg', 0.9, -2)], 1.2, 0.3),
        'ev-bussard': mix(2.6, [('hawk-616926-0.ogg', 0.1, 0), ('hawk-575524-0.ogg', 1.2, -3)], 2.6, 0.55, 4000),
    }
    night = {
        'ev-fledermaus': mix(2.2, [('bat-wing-546823-0.ogg', 0.1, -2), ('bat-chirp-455593-0.ogg', 0.3, -6), ('bat-chirp-455593-1.ogg', 0.6, -6), ('bat-wing-546823-1.ogg', 0.9, -3), ('bat-chirp-455593-2.ogg', 1.2, -7)], 0.8, 0.2),
        'ev-reh': mix(3.0, [('deer-351113-0.ogg', 0.1, 0), ('deer-351113-2.ogg', 1.4, -2)], 2.4, 0.55, 2800),
        'ev-rudel-fern': mix(5.0, [('pack-158780-2.ogg', 0.1, 0)], 3.0, 0.65, 1600),
        'ev-donner-2': mix(5.0, [('thunderFar-574386-0.ogg', 0.1, 0)], 2.0, 0.3, 2500),
        'ev-frosch': mix(2.6, [('frog-573584-0.ogg', 0.1, 0), ('frog-573584-1.ogg', 0.8, -1), ('frog-467958-0.ogg', 1.4, -3)], 1.2, 0.3),
    }
    for k, a in day.items():
        write(k, fade(a, 0.01, 0.5), lufs=-22, mono=True, br='64k', tp=-3)
    for k, a in night.items():
        write(k, fade(a, 0.01, 0.6), lufs=-23 if k != 'ev-donner-2' else -22, mono=True, br='64k', tp=-3)


def vielfalt_schicht():
    """Neue Tag-Schicht: Bach am Dorfrand (leise, nahtlose Schleife)."""
    bach = xcat(load('river-gentle-637831-0.ogg'), load('river-gentle-180732-0.ogg'), xf=4.0)
    write('atmo-bach', loopify(hp(lp(bach, 5000), 150), 4.0), lufs=-30, br='96k')


VIELFALT = [vielfalt_nacht, vielfalt_morgen, vielfalt_werwolf, vielfalt_seherin, vielfalt_hexe, vielfalt_heiler, vielfalt_opfer, vielfalt_abstimmung, vielfalt_floete, vielfalt_events, vielfalt_schicht]

ALL = [nacht, dieb, amor, seherin, werwolf, hexe, morgen, opfer, hauptmann, abstimmung, jaeger, jaeger2, suendenbock, bett_wolf, bett_dorf, events, alter, heiler, floetenspieler, verzauberte, dorfdepp, ereignis, natur, natur_events, sieg, *VIELFALT]

if __name__ == '__main__':
    pick = set(sys.argv[2:])
    for f in ALL:
        if not pick or f.__name__ in pick:
            f()
