#!/usr/bin/env python3
"""Tests des VSCO-Samplers (braucht tools/raw/vsco/ aus fetch.py vsco). Aufruf: python3 tools/sound/test_vsco.py"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402

from dsp import SR  # noqa: E402
from vsco import chord, drum, midi, note, region, regions, sample  # noqa: E402


def pitch(a):
    """Grundfrequenz per YIN (Differenzfunktion): der stärkste Teilton taugt nicht, er verdeckt Oktavfehler."""
    m = a.mean(axis=1)[int(0.2 * SR): int(1.0 * SR)].astype(np.float64)
    lags, w = int(SR / 40), len(m) - int(SR / 40)
    d = np.array([np.sum((m[:w] - m[k:k + w]) ** 2) for k in range(1, lags)])
    d = d * np.arange(1, lags) / np.maximum(np.cumsum(d), 1e-12)
    k = int(SR / 2000)
    low = np.flatnonzero(d[k:] < 0.15)
    k = k + int(low[0]) if len(low) else k + int(np.argmin(d[k:]))
    while k + 1 < len(d) and d[k + 1] < d[k]:
        k += 1
    return SR / (k + 1)


TOENE = (('string-section', 'A3', 220.0), ('french-horn', 'D3', 146.8), ('double-bass-plucked', 'A2', 110.0))


def cents(got, hz):
    return abs(1200 * np.log2(got / hz))


def schleifen():
    """(Instrument, Region, Sample, Pegel, vel) je geschleifter Region; bei pitch_keycenter ohne Umstimmung."""
    for inst in ('string-section', 'french-horn', 'trumpet', 'flute', 'clarinet'):
        for r in regions(inst):
            vel = (r['lovel'] + 1.5) / 127
            yield inst, r, sample(inst, r['sample']), 0.35 + 0.65 * vel, vel


def test_notennamen():
    assert midi('C4') == 60 and midi('D2') == 38 and midi('F#3') == 54 and midi('Bb2') == 46 and midi('H3') == 59


def test_regionen_gelesen():
    for inst in ('string-section', 'double-bass-plucked', 'french-horn', 'flute', 'clarinet', 'upright-piano', 'acoustic-kit'):
        assert len(regions(inst)) >= 10, inst


def test_tonhoehe_stimmt():
    for inst, name, hz in TOENE:
        got = pitch(note(inst, name, 1.2, vel=0.7))
        assert cents(got, hz) < 60, f'{inst} {name}: {got:.1f} Hz'


def test_oktavfehler_faellt_auf():
    for inst, name, hz in TOENE:
        for off in (-12, 12):
            got = pitch(note(inst, midi(name) + off, 1.2, vel=0.7))
            assert cents(got, hz) > 600, f'{inst} {name}{off:+d}: {got:.1f} Hz'


def test_gehaltene_note_ist_lang_genug():
    a = note('string-section', 'D3', 8.0, vel=0.5, release=1.0)
    assert len(a) == 9 * SR
    assert np.abs(a[7 * SR: 8 * SR]).max() > 0.01


def test_akkord_und_trommel():
    assert chord('string-section', ['D3', 'F3', 'A3'], 1.0).shape[1] == 2
    assert len(drum('kick', 2, rate=0.6)) > len(drum('kick', 2))


def test_drum_rr_bleibt_in_der_schicht():
    soll, got = (20 * np.log10(np.abs(drum('lowtom', 1, rr=rr)).max()) for rr in (1, 2))
    assert got <= soll + 1, f'rr=2 {got:.1f} dB, rr=1 {soll:.1f} dB'


def test_schleifennaht_ohne_sprung():
    for inst, r, a, g, vel in schleifen():
        s, e = r['loop']
        y = note(inst, r['center'], (len(a) + 5000) / SR, vel=vel, release=0)[:, 0] / g
        typ = np.percentile(np.abs(np.diff(a[s:e + 1, 0])), 99.9)
        jump = np.abs(np.diff(y[e - 2: e + 4])).max()
        assert jump <= 1.1 * typ, f"{inst} {r['sample']}: {jump / typ:.2f}x"


def test_schleife_greift_nach_loop_end():
    for inst, r, a, g, vel in schleifen():
        s, e = r['loop']
        y = note(inst, r['center'], (e + 5000) / SR, vel=vel, release=0)
        assert np.allclose(y[e + 1: e + 1001], a[s: s + 1000] * g, atol=1e-6), f"{inst} {r['sample']}"


def test_cache_bleibt_unveraendert():
    a = drum('kick', 2)
    a *= 0
    assert np.abs(drum('kick', 2)).max() > 0


def test_rueckfall_beachtet_vel():
    for key in (20, 100):
        assert region('string-section', key, 0.2)['hivel'] <= 64, key
        assert region('string-section', key, 0.9)['lovel'] >= 65, key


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
