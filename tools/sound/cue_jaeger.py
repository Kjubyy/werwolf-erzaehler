"""Jäger (FOLEY-07): Knopf-Stinger, Gewehrschuss sofort (Einsatz ≤ 20 ms) + Echo über den Wald + Vögel flattern auf."""
import numpy as np

from dsp import SR, Mix, distant, finish, load, trim_lead

LEN = 3.0


def blast(s, drive, hold, rel=0.08):
    """Schuss verdichten: nur die ersten hold s (dann rel s zurück auf unverändert) sättigen. So trägt der Knall
    selbst die Lautheit und der Schluss-Limiter hebt Flügel und Vögel nicht bis an die Schussspitze."""
    t = np.arange(len(s)) / SR
    w = np.clip((hold + rel - t) / rel, 0, 1).astype(np.float32)[:, None]
    g = 1 + (drive - 1) * w
    return (w * np.tanh(g * s) / np.tanh(drive) + (1 - w) * s).astype(np.float32)


def stinger(shot, wings, birds, drive, hold, duck):
    """duck: Flügel und Vögel um so viele dB leiser."""
    s = trim_lead(load(shot))
    m = Mix(LEN)
    m.add(blast(s, drive, hold), 0.0, 0)
    m.add(distant(s, 1800, 0.7), 0.32, -11)
    m.add(distant(s, 1200, 0.8), 0.85, -17)
    m.add(trim_lead(load(wings)), 0.22, -8 - duck, p=-0.4)
    m.add(trim_lead(load(birds)), 0.55, -10 - duck, p=0.45)
    return finish(m.buf, 0.5)


def v(shot, wings, birds, drive, hold, duck, lufs=-16.0):
    return lambda: {'a': stinger(shot, wings, birds, drive, hold, duck), 'lufs': lufs, 'tp': -1.5}


RECIPES = {
    'jaeger': {'fn': v('sidekick:rifle-mid-1', 'animater:wing-362405-0', 'stendhal:bird-crow-02', 14, 0.05, 4),
               'note': 'Gewehr 1 + Flügel + Krähe', 'refs': ['sidekick:rifle-mid-1', 'animater:wing-362405-0', 'stendhal:bird-crow-02']},
    'jaeger-3': {'fn': v('sidekick:rifle-mid-2', 'stendhal:wings-flap-large-1', 'stendhal:bird-raven-01', 12, 0.05, 4),
                 'note': 'Gewehr 2 + großer Flügelschlag + Rabe',
                 'refs': ['sidekick:rifle-mid-2', 'stendhal:wings-flap-large-1', 'stendhal:bird-raven-01']},
    'jaeger-4': {'fn': v('sidekick:rifle-near-1', 'animater:wing-561364-0', 'stendhal:bat-1', 12, 0.08, 5, lufs=-15.5),
                 'note': 'Gewehr 3 (nah) + Flügel + Fledermäuse', 'refs': ['sidekick:rifle-near-1', 'animater:wing-561364-0', 'stendhal:bat-1']},
}
