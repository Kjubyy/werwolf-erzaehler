"""Hexe: dreimal dieselbe alte Frau (das Lachen der ersten Hexen-Fassung, „Evil Cackle Laugh 1“, CC0) über dem Kessel.
Nach dem Spieltest 1.1.0 ersetzt sie die drei Stendhal-Lacher (übertrieben, zu männlich). Erster Lachstoß auf 0,25 s.
Die Fassungen unterscheiden sich in Einstieg, Tonhöhe (nie tiefer als das Original) und Begleitung."""
import numpy as np

from dsp import Mix, fade, finish, load, pan, reverb_ms
from vsco import chord

HIT = 0.25
ALT = 'raisedead:alte-hexe'


def norm(a):
    return a / max(float(np.abs(a).max()), 1e-9)


def lachen(start, rate=1.0, dur=None):
    """start: erster Lachstoß in der Quelle (s). Hall wie in der ersten Fassung, aber mono-tauglich."""
    return norm(reverb_ms(fade(load(ALT, start=start, dur=dur, rate=rate), 0.005, 0.15), 1.6, 0.25))


def stinger(laugh, length, bubbles, pad, fire=False):
    m = Mix(length)
    m.add(load('robj:kessel', start=bubbles, dur=length), 0, -9)
    if fire:
        m.add(load('animater:feuer', start=3.0, dur=length), 0, -20)
    m.add(norm(chord('string-section', pad, length - 1.0, vel=0.3, release=1.0, attack=0.5)), 0, -20)
    m.add(pan(laugh, -0.1), HIT, 0)
    return finish(m.buf, 1.5, weich=True)


RECIPES = {
    'hexe': {'fn': lambda: {'a': stinger(lachen(0.2), 5.5, 0.0, ['F3', 'C4']), 'lufs': -16.5},
             'note': 'Alte Hexe: ganzes Lachen + Kessel', 'refs': [ALT, 'robj:kessel', 'vsco:pack']},
    'hexe-2': {'fn': lambda: {'a': stinger(lachen(0.8, 1.05), 5.0, 1.2, ['E3', 'Bb3'], fire=True), 'lufs': -16.5},
               'note': 'Alte Hexe: Kichern ohne Aufschrei, etwas höher + Kessel über Feuer',
               'refs': [ALT, 'robj:kessel', 'animater:feuer', 'vsco:pack']},
    'hexe-3': {'fn': lambda: {'a': stinger(lachen(1.27, 1.1), 4.8, 2.0, ['G3', 'Db4']), 'lufs': -16.5},
               'note': 'Alte Hexe: kurzes, helleres Kichern + Kessel', 'refs': [ALT, 'robj:kessel', 'vsco:pack']},
}
