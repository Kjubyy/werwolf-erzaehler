#!/usr/bin/env python3
"""Tests der Werkstatt-Bausteine. Aufruf: python3 tools/sound/test_dsp.py"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402

import cue_stinger  # noqa: E402
from check import dip_db  # noqa: E402
from dsp import (SR, Mix, corr, decode_file, encode, fade, loop_wrap, loopify, loudness, narrow, parse_ebur,  # noqa: E402
                 presence, reverb_ms, tail_silence, lead_silence, trim_lead, trim_tail)


def tone(f, secs, amp=0.5):
    t = np.arange(int(secs * SR)) / SR
    s = (amp * np.sin(2 * np.pi * f * t)).astype(np.float32)
    return np.stack([s, s], axis=1)


def high_share(a, hz=300):
    spec = np.abs(np.fft.rfft(a.mean(axis=1))) ** 2
    f = np.fft.rfftfreq(len(a), 1 / SR)
    return spec[f > hz].sum() / spec.sum()


def test_narrow_hebt_korrelation():
    a = np.random.default_rng(1).standard_normal((SR, 2)).astype(np.float32)
    assert corr(a) < 0.1
    assert corr(narrow(a, 0.5)) > 0.55


def test_hall_ist_mono_tauglich():
    a = tone(440, 0.5)
    a[int(0.1 * SR):] = 0
    assert corr(reverb_ms(a, 2.0, 0.6)) > 0.3


def test_loopify_ist_nahtlos():
    out = loopify(tone(220, 4.0), 1.0)
    assert len(out) == 3 * SR
    assert abs(float(out[-1, 0] - out[0, 0])) < 0.02


def test_loopify_gleiche_leistung_haelt_den_pegel():
    a = np.random.default_rng(2).standard_normal((4 * SR, 2)).astype(np.float32)  # unkorreliert wie zwei Pad-Ausschnitte
    mid = lambda out: 10 * np.log10(np.mean(out[int(2.4 * SR):int(2.6 * SR)] ** 2))  # Mitte der Überblendung
    assert len(loopify(a, 1.0, power=True)) == 3 * SR
    assert mid(loopify(a, 1.0)) < -2.5  # Standard bleibt linear
    assert abs(mid(loopify(a, 1.0, power=True))) < 0.5, mid(loopify(a, 1.0, power=True))


def test_dip_db_findet_das_loch_auch_ueber_die_naht():
    a = tone(220, 4.0)
    assert dip_db(a) < 0.1
    a[: SR // 4] = 0
    a[-SR // 4:] = 0  # 0,5 s Loch, halb am Ende und halb am Anfang
    assert dip_db(a) > 20, dip_db(a)


def test_loop_wrap_faltet_den_ausklang():
    a = np.ones((int(1.5 * SR), 2), np.float32)
    out = loop_wrap(a, 1.0)
    assert len(out) == SR
    assert out[0, 0] == 2.0 and out[-1, 0] == 1.0


def test_trim_lead_und_tail():
    a = np.concatenate([np.zeros((int(0.3 * SR), 2), np.float32), tone(440, 1.0), np.zeros((SR, 2), np.float32)])
    t = trim_tail(trim_lead(a), keep=0.1)
    assert lead_silence(t) <= 1
    assert tail_silence(t) <= int(0.1 * SR) + 1


def test_presence_bringt_hoehen():
    a = tone(60, 1.0)
    assert high_share(a) < 0.001
    assert high_share(presence(a)) > 0.004


def test_mix_mit_negativem_start():
    m = Mix(1.0).add(tone(440, 1.0), -0.5)
    assert np.abs(m.buf[: int(0.4 * SR)]).max() > 0.4
    assert np.abs(m.buf[int(0.6 * SR):]).max() == 0


def test_parse_ebur():
    text = '[Parsed_ebur128_0] t: 0.4 I: -70.0 LUFS\nSummary:\n  Integrated loudness:\n    I:         -16.3 LUFS\n  True peak:\n    Peak:       -1.4 dBFS\n'
    assert parse_ebur(text) == (-16.3, -1.4)


def test_encode_trifft_die_lautheit(tmp='/tmp'):
    out = os.environ.get('TMPDIR', tmp)
    path = encode(fade(tone(440, 2.0, 0.1), 0.01, 0.1), 'test-ton', -16.0, out=out)
    lufs, tp = loudness(decode_file(path))
    assert abs(lufs + 16.0) < 0.5, lufs
    assert tp <= -1.0, tp
    os.remove(path)


def test_loudest_gleich_der_faltung():
    a = (np.random.default_rng(3).standard_normal((SR, 2)) * 0.05).astype(np.float32)
    a[30000:36000] *= 6
    w = int(0.4 * SR)
    c = np.convolve((a ** 2).mean(axis=1), np.ones(w) / w, 'valid')
    assert abs(cue_stinger.loudest(a) - np.argmax(c) / SR) < 0.001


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
