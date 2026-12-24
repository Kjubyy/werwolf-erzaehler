"""Abstimmung (FOLEY-03, Pflicht des Nutzers): tiefe Trommel + Spannungsakkord, Gemurmel reißt am Hit ab.
Hit auf 0,25 s. V1 ein Schlag · V2 zwei Schläge (Herzschlag) + Cluster · V3 kurzer Wirbel + Schlag, Akkord höher ·
V4 (Stufe ≥ 2) drei Schläge + Blech."""
import numpy as np

from dsp import Mix, SR, fade, finish, load, lp, presence, reverb_ms
from vsco import chord, drum

HIT = 0.25
LEN = 5.0


def gran_cassa(layer=3):
    """Gran-Cassa-Ersatz: Bassdrum tiefer gestimmt, mit Raum; Obertöne, damit der Schlag auch am Handy trägt."""
    k = drum('kick', layer, rate=0.6)
    t = drum('lowtom', 2, rate=0.55)
    n = max(len(k), len(t))
    a = np.zeros((n, 2), np.float32)
    a[: len(k)] += k
    a[: len(t)] += t * 0.5
    return presence(reverb_ms(lp(a, 900), 1.6, 0.3), gain=1.0)


def swell(a, dip=0.45, t_dip=0.35, t_up=2.0):
    """sfz → piano → crescendo: Akkord sticht, fällt zurück und wächst wieder bis zum offenen Ende."""
    n = len(a)
    t = np.arange(n) / SR
    env = np.interp(t, [0, 0.05, t_dip, t_dip + t_up, n / SR], [1, 1, dip, 0.9, 0.9]).astype(np.float32)
    return a * env[:, None]


def murmur():
    """0,25 s Gemurmel aus der alten Abstimmung, das am Hit abrupt endet (10 ms)."""
    a = load('alt:abstimmung', start=3.9, dur=HIT)
    return fade(a, 0.02, 0.01)


def stinger(hits, pitches, inst='string-section', roll=False):
    m = Mix(LEN)
    m.add(murmur(), 0, -18)
    if roll:
        for i in range(6):
            m.add(drum('lowtom', 1, rr=1 + i % 2, rate=0.8), HIT - 0.24 + i * 0.04, -3 + i)
    for i, t in enumerate(hits):
        m.add(gran_cassa(3 if i == len(hits) - 1 else 2), HIT + t, 0)
    m.add(swell(chord(inst, pitches, LEN - HIT - 0.4, vel=0.85, release=0.4)), HIT, -4)
    return finish(m.buf, 2.8, weich=True)


def v(hits, pitches, inst='string-section', roll=False):
    return lambda: {'a': stinger(hits, pitches, inst, roll), 'lufs': -16.0, 'tp': -1.5}


SRC = ['alt:abstimmung#gemurmel', 'vsco:pack', 'eigen']
RECIPES = {
    'abstimmung': {'fn': v([0], ['D3', 'A3', 'F4', 'Eb5']), 'note': 'Trommel + d-Moll mit kleiner None', 'refs': SRC},
    'abstimmung-2': {'fn': v([0, 0.42], ['D3', 'Eb3', 'A3', 'D4']), 'note': 'Zwei Schläge + Cluster', 'refs': SRC},
    'abstimmung-3': {'fn': v([0], ['A3', 'D4', 'F4', 'Bb4'], roll=True), 'note': 'Wirbel + Schlag, Akkord höher', 'refs': SRC},
    'abstimmung-4': {'fn': v([0, 0.4, 0.8], ['D3', 'F3', 'A3', 'Eb4'], inst='french-horn'),
                     'note': 'Stufe ≥ 2: drei Schläge + Blech', 'refs': SRC},
}
