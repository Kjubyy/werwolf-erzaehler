"""Schleifen reparieren (FOLEY-04, AUDIO-FB-05, AUDIO-FB-13, FOLEY-14, FOLEY-20).
Material: die heutigen Dateien (tools/raw/alt/). Alle Pegel linear (kein dynamisches loudnorm an Nähten)."""
import numpy as np

from dsp import SR, db, load, loopify, loudness, narrow, peq, quiet_seam

SPEECH = (2500, -4.0)  # Sprachlücke: −4 dB bei 2,5 kHz, eine Oktave breit


def level(name):
    lufs, _ = loudness(load('alt:' + name, norm=False))
    return round(lufs, 1)


def atmo_nacht():
    """60-s-Datei blendet an beiden Enden aus und ein (19-dB-Loch): Ränder weg, Ende in den Anfang überblenden."""
    a = load('alt:atmo-nacht', norm=False)  # 48 kHz → 44,1 kHz beim Laden
    a = a[2 * SR: -2 * SR]
    a = quiet_seam(loopify(a, 3.0))
    return {'a': narrow(a, 0.6), 'lufs': -27.0, 'tp': -6.0, 'br': '96k'}


def bett_wolf():
    """Klick an der Naht: Schleife neu überblenden, linear pegeln. Überblendung mit gleicher Leistung über 2 s:
    linear über 1,5 s riss mitten in der Schleife ein Pegelloch (leisestes 0,5-s-Fenster 6,4 dB unter dem Median)."""
    a = load('alt:bett-wolf', norm=False)
    return {'a': quiet_seam(loopify(a, 2.0, power=True)), 'lufs': -25.0, 'tp': -6.5, 'mono': True, 'br': '64k'}


def mono_loop(name):
    """Dual-Mono (Korrelation 1,0) als Mono 64 kbps: halbe Datei, halber dekodierter Speicher."""
    def fn():
        a = load('alt:' + name, norm=False)
        return {'a': quiet_seam(a), 'lufs': level(name), 'tp': -6.0, 'mono': True, 'br': '64k'}
    return fn


def compress(a, win=2.0, ratio=2.0):
    """Langsamer Kompressor über 2-s-RMS: Pegelspitzen über dem Median im Verhältnis ratio absenken (kreisförmig für Schleifen)."""
    m = (a ** 2).mean(axis=1)
    w = int(win * SR)
    k = np.ones(w) / w
    rms = np.sqrt(np.convolve(np.concatenate([m[-w:], m, m[:w]]), k, 'same')[w:-w]) + 1e-9
    lvl = 20 * np.log10(rms)
    over = np.maximum(0, lvl - np.median(lvl))
    return (a * db(-over * (1 - 1 / ratio))[:, None]).astype(np.float32)


def atmo_tag():
    """Pegelspanne 21 dB und Schwerpunkt im Sprachband: komprimieren, −4 dB bei 2,5 kHz."""
    a = load('alt:atmo-tag', norm=False)
    return {'a': quiet_seam(peq(compress(a), *SPEECH)), 'lufs': -27.0, 'tp': -6.0, 'br': '96k'}


RECIPES = {
    'atmo-nacht': {'fn': atmo_nacht, 'note': 'Schleife neu überblendet (3 s), 44,1 kHz, schmaler', 'refs': ['alt:atmo-nacht']},
    'bett-wolf': {'fn': bett_wolf, 'note': 'Schleife mit gleicher Leistung neu überblendet, linear gepegelt', 'refs': ['alt:bett-wolf']},
    'atmo-tag': {'fn': atmo_tag, 'note': 'Komprimiert, Sprachband −4 dB', 'refs': ['alt:atmo-tag']},
}
for n in ('atmo-baeume', 'atmo-grillen', 'atmo-bach'):
    RECIPES[n] = {'fn': mono_loop(n), 'note': 'Als Mono gespeichert (war Dual-Mono)', 'refs': ['alt:' + n]}
