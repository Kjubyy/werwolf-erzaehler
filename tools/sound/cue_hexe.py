"""Hexe (FOLEY-08): drei verschiedene Lacher (Stendhal, alle CC0) über Kesselblubbern, Hit auf 0,25 s."""
import numpy as np

from dsp import Mix, fade, finish, load, reverb_ms, trim_lead
from vsco import chord

HIT = 0.25
LEN = 3.5


def kessel():
    """Blubbern und Feuer aus der alten Hexe (die ersten 2,4 s)."""
    return fade(load('alt:hexe', start=0.0, dur=2.4), 0.01, 0.8)


def stinger(laugh, accent):
    m = Mix(LEN)
    m.add(kessel(), 0, -12)
    m.add(reverb_ms(trim_lead(load(laugh)), 1.2, 0.2), HIT, 0)
    m.add(chord('double-bass-plucked', accent, 0.6, vel=0.7, release=0.3), HIT, -12)
    return finish(m.buf, 0.5)


def v(laugh, accent):
    return lambda: {'a': stinger(laugh, accent), 'lufs': -16.0, 'tp': -1.5}


RECIPES = {
    'hexe': {'fn': v('stendhal:witch-cackle-1', ['D2', 'Ab2']), 'note': 'Hexenlachen 1 + Kessel',
             'refs': ['stendhal:witch-cackle-1', 'alt:hexe', 'vsco:pack']},
    'hexe-2': {'fn': v('stendhal:laugh-evil-01', ['F2', 'B2']), 'note': 'Hexenlachen 2 + Kessel',
               'refs': ['stendhal:laugh-evil-01', 'alt:hexe', 'vsco:pack']},
    'hexe-3': {'fn': v('stendhal:laugh-evil-02', ['A1', 'Eb2']), 'note': 'Hexenlachen 3 + Kessel',
               'refs': ['stendhal:laugh-evil-02', 'alt:hexe', 'vsco:pack']},
}
