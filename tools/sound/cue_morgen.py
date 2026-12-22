"""Morgen (FOLEY-17, FOLEY-02): drei Fassungen mit verschiedenen Hahnenschreien, Hit auf 0,25 s,
zweiter Akzent bei 3,3 s (Morgenrot-Spitze = TIMING.day × 0,75). Bleibt immer fröhlich."""
from dsp import Mix, distant, fade, finish, load, trim_lead
from vsco import chord

HIT = 0.25
SECOND = 3.3
LEN = 5.5


def birds():
    return fade(load('farm:morning', start=5.0, dur=LEN), 0.0, 1.0)


def bluete():
    """D-Dur-Blüte, Horn piano. Spitze auf 0 dBFS wie bei load(): die VSCO-Samples sind sonst ≈ 29 dB leiser
    und die Blüte ginge unter den Vögeln unter."""
    a = chord('french-horn', ['D3', 'F#3', 'A3'], 2.5, vel=0.3, release=1.2, attack=0.4)
    return a / abs(a).max()


def fern(a):
    """Ferne Antwort: distant() hebt den Pegel durch den Hall an, daher wieder Spitze auf 0 dBFS."""
    a = distant(a, 2500, 0.6)
    return a / abs(a).max()


def stinger(rooster, second, rate=1.0, extra=None, thr=-50.0, second_gain=-3.0):
    """thr: Schwelle, ab der der Hahnenschrei beginnt (farm:rooster hat 0,15 s leisen Vorlauf)."""
    m = Mix(LEN)
    m.add(birds(), 0, -14)
    m.add(trim_lead(load(rooster, rate=rate), thr), HIT, 0)
    m.add(bluete(), HIT + 0.3, -12)
    m.add(second, SECOND, second_gain)
    if extra is not None:
        m.add(extra, 1.6, -10, p=0.5)
    return finish(m.buf, 0.8)


RECIPES = {
    'morgen': {'fn': lambda: {'a': stinger('turbofat:rooster-0', trim_lead(load('robj:bell-01'))), 'lufs': -16.0},
               'note': 'Hahn nah (Ruf 1) + Dorfglocke', 'refs': ['turbofat:rooster-0', 'robj:bell-01', 'farm:morning', 'vsco:pack']},
    'morgen-2': {'fn': lambda: {'a': stinger('turbofat:rooster-1', trim_lead(load('robj:bell-02'))), 'lufs': -16.0},
                 'note': 'Hahn (Ruf 2) + helle Glocke', 'refs': ['turbofat:rooster-1', 'robj:bell-02', 'farm:morning', 'vsco:pack']},
    'morgen-3': {'fn': lambda: {'a': stinger('farm:rooster', fern(trim_lead(load('turbofat:rooster-0', rate=1.12))),
                                             rate=0.9, extra=trim_lead(load('farm:hen-1')), thr=-35.0,
                                             second_gain=-10.0), 'lufs': -16.0},
                 'note': 'Hühnerhof: tieferer Hahn, Antwort fern, Hühner',
                 'refs': ['farm:rooster', 'turbofat:rooster-0', 'farm:hen-1', 'farm:morning', 'vsco:pack']},
}
