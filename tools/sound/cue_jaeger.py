"""Jäger (FOLEY-07): Knopf-Stinger, Gewehrschuss sofort (Einsatz ≤ 20 ms) + Echo über den Wald + Vögel flattern auf."""
from dsp import Mix, distant, fade, finish, load, trim_lead

LEN = 3.0


def stinger(shot, wings, birds):
    s = trim_lead(load(shot))
    m = Mix(LEN)
    m.add(s, 0.0, 0)
    m.add(distant(s, 1800, 0.7), 0.32, -11)
    m.add(distant(s, 1200, 0.8), 0.85, -17)
    m.add(trim_lead(load(wings)), 0.22, -8, p=-0.4)
    m.add(trim_lead(load(birds)), 0.55, -10, p=0.45)
    return finish(m.buf, 0.5)


def v(shot, wings, birds):
    return lambda: {'a': stinger(shot, wings, birds), 'lufs': -16.0, 'tp': -1.5}


RECIPES = {
    'jaeger': {'fn': v('sidekick:rifle-mid-1', 'animater:wing-362405-0', 'stendhal:bird-crow-02'),
               'note': 'Gewehr 1 + Flügel + Krähe', 'refs': ['sidekick:rifle-mid-1', 'animater:wing-362405-0', 'stendhal:bird-crow-02']},
    'jaeger-3': {'fn': v('sidekick:rifle-mid-2', 'stendhal:wings-flap-large-1', 'stendhal:bird-raven-01'),
                 'note': 'Gewehr 2 + großer Flügelschlag + Rabe',
                 'refs': ['sidekick:rifle-mid-2', 'stendhal:wings-flap-large-1', 'stendhal:bird-raven-01']},
    'jaeger-4': {'fn': v('sidekick:rifle-near-1', 'animater:wing-561364-0', 'stendhal:bat-1'),
                 'note': 'Gewehr 3 (nah) + Flügel + Fledermäuse', 'refs': ['sidekick:rifle-near-1', 'animater:wing-561364-0', 'stendhal:bat-1']},
}
