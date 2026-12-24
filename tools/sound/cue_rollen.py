"""Rollen-Stinger, nach dem Spieltest 1.1.0 neu gemischt: Dieb (schleicht, leise), Liebende und Opfer verkünden (weniger Bass).
Stems werden vor dem Mischen auf Spitze 0 dBFS gebracht (die VSCO-Samples sind sehr leise)."""
import numpy as np

from dsp import Mix, SR, distant, fade, finish, hp, load, lowshelf, reverb_ms, trim_lead
from vsco import chord, drum, midi, note

HIT = 0.25


def norm(a):
    return (a / max(float(np.abs(a).max()), 1e-9)).astype(np.float32)


def dieb():
    """Knarrende Diele, dann Schleichschritte mit gezupfter chromatischer Linie; am Ende huscht eine Karte weg."""
    m = Mix(6.0)
    m.add(reverb_ms(load('robj:knarren', rate=0.7), 1.0, 0.25), 0.05, -9, p=-0.5)
    schritte = ['wood-step-1', 'wood-step-2', 'wood-step-3']
    linie = [('E3', 0.0), ('G3', 0.45), ('G#3', 0.9), ('A3', 1.35), ('Bb3', 2.25), ('A3', 2.7), ('G#3', 3.15)]
    for i, (p, t) in enumerate(linie):
        zupf = norm(hp(note('double-bass-plucked', p, 0.18, vel=0.5, release=0.25), 130))
        hell = norm(note('double-bass-plucked', midi(p) + 12, 0.18, vel=0.5, release=0.25))  # Oktave: trägt am Handy
        m.add(reverb_ms(hell, 1.2, 0.2), HIT + t, -7, p=-0.4 + i * 0.13)
        m.add(reverb_ms(zupf, 1.2, 0.2), HIT + t, -9, p=-0.4 + i * 0.13)
        m.add(load('animater:' + schritte[i % 3]), HIT + t + 0.02, -11, p=-0.4 + i * 0.13)
    m.add(reverb_ms(load('robj:knarren-2', rate=0.75), 1.0, 0.3), 2.0, -16, p=0.3)
    m.add(hp(load('robj:stoff'), 200), 3.6, -11, p=0.3)
    m.add(hp(load('robj:karte'), 200), 3.85, -8, p=0.4)
    m.add(reverb_ms(norm(hp(note('double-bass-plucked', 'E3', 0.5, vel=0.5, release=0.8), 130)), 1.6, 0.3), 4.2, -8, p=0.4)
    return {'a': finish(m.buf, 1.2, -19.5, weich=True), 'lufs': -19.5}


def herz(layer):
    """Herzschlag ohne Wumms: nur die Mitten der Trommel, weich."""
    return norm(lowshelf(fade(trim_lead(drum('kick', layer, rate=0.8), -40)[: int(0.4 * SR)], 0.004, 0.25), 130, -14.0))


def liebende():
    """F-Dur-Perlen auf dem Klavier über warmen Streichern, der Herzschlag nur noch leise darunter."""
    m = Mix(6.0)
    for i, p in enumerate(['F4', 'A4', 'C5', 'F5', 'E5', 'C5', 'A5', 'F5']):
        m.add(norm(note('upright-piano', p, 1.6, vel=0.35, release=1.2)), i * 0.42, -7 - (i % 2), p=-0.35 + 0.1 * i)
    m.add(norm(chord('string-section', ['F3', 'C4', 'A4'], 4.2, vel=0.35, release=1.6, attack=0.7)), 0, -9)
    for t in (0.0, 1.26, 2.52, 3.78):
        m.add(herz(2), t, -17)
        m.add(herz(1), t + 0.3, -21)
    return {'a': finish(reverb_ms(m.buf, 2.0, 0.25)[: len(m.buf)], 1.8, weich=True), 'lufs': -16.0}


def glocke(rate):
    """Totenglocke, etwas höher und ohne das Dröhnen unter 210 Hz."""
    return norm(lowshelf(load('raisedead:totenglocke', dur=8.0, rate=rate), 210, -20.0))


def opfer(rate, akkord, kraehe, crow_rate=1.0):
    m = Mix(6.5)
    m.add(distant(load(kraehe, rate=crow_rate), 4000, 0.3), 0, -12, p=-0.5)
    m.add(glocke(rate), HIT, 0)
    m.add(glocke(rate), HIT + 3.0, -5)
    m.add(norm(chord('string-section', akkord, 5.0, vel=0.3, release=1.2, attack=0.8)), HIT, -11)
    return {'a': finish(m.buf, 2.0, -16.5, weich=True), 'lufs': -16.5}


VSCO = 'vsco:pack'
RECIPES = {
    'dieb': {'fn': dieb, 'note': 'Schleichschritte, knarrende Dielen, gezupfte Linie, eine Karte huscht weg (leise)',
             'refs': ['robj:knarren', 'robj:knarren-2', 'robj:stoff', 'robj:karte', 'animater:wood-step-1',
                      'animater:wood-step-2', 'animater:wood-step-3', VSCO]},
    'liebende': {'fn': liebende, 'note': 'Klavier-Perlen in F-Dur, warme Streicher, leiser Herzschlag', 'refs': [VSCO, 'eigen']},
    'opfer': {'fn': lambda: opfer(1.3, ['D4', 'F4', 'A4'], 'animater:crow-1'), 'note': 'Totenglocke ohne Dröhnen, Krähe, d-Moll',
              'refs': ['raisedead:totenglocke', 'animater:crow-1', VSCO]},
    'opfer-2': {'fn': lambda: opfer(1.2, ['C4', 'Eb4', 'G4'], 'animater:crow-2'),
                'note': 'etwas tiefere Totenglocke ohne Dröhnen, Nebelkrähe, c-Moll', 'refs': ['raisedead:totenglocke', 'animater:crow-2', VSCO]},
}
