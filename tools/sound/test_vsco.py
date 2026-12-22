#!/usr/bin/env python3
"""Tests des VSCO-Samplers (braucht tools/raw/vsco/ aus fetch.py vsco). Aufruf: python3 tools/sound/test_vsco.py"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402

from dsp import SR  # noqa: E402
from vsco import chord, drum, midi, note, regions  # noqa: E402


def pitch(a):
    m = a.mean(axis=1)[int(0.2 * SR): int(1.0 * SR)]
    spec = np.abs(np.fft.rfft(m * np.hanning(len(m))))
    f = np.fft.rfftfreq(len(m), 1 / SR)
    band = (f > 50) & (f < 2000)
    return float(f[band][np.argmax(spec[band])])


def test_notennamen():
    assert midi('C4') == 60 and midi('D2') == 38 and midi('F#3') == 54 and midi('Bb2') == 46 and midi('H3') == 59


def test_regionen_gelesen():
    for inst in ('string-section', 'double-bass-plucked', 'french-horn', 'flute', 'clarinet', 'upright-piano', 'acoustic-kit'):
        assert len(regions(inst)) >= 10, inst


def test_tonhoehe_stimmt():
    for inst, name, hz in (('string-section', 'A3', 220.0), ('french-horn', 'D3', 146.8), ('double-bass-plucked', 'A2', 110.0)):
        got = pitch(note(inst, name, 1.2, vel=0.7))
        k = max(1, round(got / hz))  # stärkster Teilton darf ein Oberton sein (Horn: 3. Teilton)
        assert abs(1200 * np.log2(got / (k * hz))) < 60, f'{inst} {name}: {got:.1f} Hz'


def test_gehaltene_note_ist_lang_genug():
    a = note('string-section', 'D3', 8.0, vel=0.5, release=1.0)
    assert len(a) == 9 * SR
    assert np.abs(a[7 * SR: 8 * SR]).max() > 0.01


def test_akkord_und_trommel():
    assert chord('string-section', ['D3', 'F3', 'A3'], 1.0).shape[1] == 2
    assert len(drum('kick', 2, rate=0.6)) > len(drum('kick', 2))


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
