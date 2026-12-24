"""Musik-Stems je Zustand und Stufe (FOLEY-01, FOLEY-18): eigene Renderings aus VSCO-2-CE-Samples, Noten als Daten.
Nacht und Spannung d-Moll, heller Tag D-Dur, unruhiger Tag d-dorisch. Taktgebundene Stems eines Sets haben dieselbe
Länge und starten in der Engine phasengleich; freie Stems (56 s, 40 s) sind absichtlich anders lang (gegen Monotonie).

Die Samples sind sehr ungleich gepegelt (Streicher leise gegen laut 28 dB, Klavier 25 dB unter Flöte) und die leise
Streicher-Schicht braucht über 1 s zum Einschwingen. Deshalb wird jeder Baustein erst auf denselben Pegel gebracht
(lvl), die gain-Werte sind dann echte Verhältnisse; gehaltene Töne beginnen hinter dem Einschwingen (held)."""
import numpy as np

from dsp import SR, Mix, db, finish, hp, load, loop_wrap, lp, pad_loop, peq, presence, reverb_ms, trim_lead
from vsco import drum, midi, note

NIGHT_BAR = 4.0      # 60 BPM, 4/4
DAY_BAR = 8 / 3      # 90 BPM
TENSION_BAR = 2.5    # 96 BPM
REF = -20.0          # dBFS: lautestes 200-ms-Fenster jedes Bausteins vor seinem gain
BELL_D6 = 0.4396     # robj:bell-02 hat bei Tempo 1 den Hauptton auf 2672 Hz; so liegt der Hauptton auf D6 (1175 Hz)


def lvl(a):
    """Baustein auf den Bezugspegel bringen (lautestes 200-ms-Fenster = REF)."""
    p = (a.astype(np.float64) ** 2).mean(axis=1)
    w = min(SR // 5, len(p))
    c = np.concatenate([[0.0], np.cumsum(p)])
    top = np.sqrt((c[w:] - c[:-w]).max() / w)
    return (a * (db(REF) / max(top, 1e-9))).astype(np.float32)


def held(inst, pitch, dur, vel, release, attack, skip=1.2):
    """Gehaltener Ton ohne das träge Einschwingen der Aufnahme: erste skip s weg, eigene Hüllkurve mit gleicher
    Leistung (sin über attack, cos über release nach dur) – aufeinanderfolgende Töne blenden ohne Pegelloch über."""
    a = note(inst, pitch, skip + dur + release, vel=vel, release=0.0)[int(skip * SR):]
    a = a[: int((dur + release) * SR)].copy()
    env = np.ones(len(a), np.float32)
    i, k = int(attack * SR), int(dur * SR)
    env[:i] = np.sin(np.linspace(0, np.pi / 2, i, dtype=np.float32))
    env[k:] *= np.cos(np.linspace(0, np.pi / 2, len(a) - k, dtype=np.float32))
    return lvl(a * env[:, None])


def pad(pitches, dur, vel, release, attack, inst='string-section'):
    """Akkord aus gehaltenen, gleich gepegelten Tönen."""
    return lvl(sum(held(inst, p, dur, vel, release, attack) for p in pitches))


def stac(pitch, vel=0.6, tau=0.09, length=0.28):
    """Kurzer, federnder Streicherton (Spiccato-Ersatz): aus dem eingeschwungenen Ton geschnitten, 8 ms Ansatz,
    exponentielles Ausklingen."""
    a = note('string-section', pitch, 1.2 + length, vel=vel, release=0.0)
    if pitch[0] == 'D':  # im lauten D ist der 5. Teilton (Fis) stärker als der Grundton: klänge nach Dur
        a = peq(a, 5 * 440 * 2 ** ((midi(pitch) - 69) / 12), -10.0, 0.08)
    a = a[int(1.2 * SR):][: int(length * SR)]
    t = np.arange(len(a)) / SR
    env = np.minimum(1, t / 0.008) * np.exp(-t / tau) * np.minimum(1, (length - t) / 0.03).clip(0)
    return lvl(a * env[:, None].astype(np.float32))


def hit(piece, layer, rr=1, rate=1.0):
    return lvl(trim_lead(drum(piece, layer, rr=rr, rate=rate), -40.0))


def circle(m, length, hz):
    """Teilmix zur Schleife falten und dann erst filtern: der FFT-Filter ist kreisförmig, so bleibt die Naht glatt."""
    return lp(loop_wrap(m.buf, length), hz)


def stem(m, length, wet=0.35, t60=3.0, phone=None):
    """Hall, dann Ausklang auf den Anfang falten: nahtlose Schleife der exakten Länge, mit Polster (pad_loop).
    Alle Stems eines Sets beginnen auf Takt 1 und tragen dasselbe Polster, bleiben also phasengleich.
    phone: (Grenzfrequenz, gain) – Obertöne für Handy-Lautsprecher (FOLEY-06), Subbass unter 30 Hz weg."""
    a = loop_wrap(reverb_ms(m.buf, t60, wet), length)
    if phone:
        a = hp(presence(a, phone[0], phone[1]), 30)
    return pad_loop(a)


def out(a, mono=True, br='64k'):
    return {'a': a, 'lufs': -24.0, 'tp': -3.0, 'mono': mono, 'br': br}


def tremolo(a, hz=7.0, depth=0.5):
    t = np.arange(len(a)) / SR
    return (a * (1 - depth / 2 + depth / 2 * np.sin(2 * np.pi * hz * t))[:, None]).astype(np.float32)


# --- Nacht -------------------------------------------------------------------------------------------------------
NIGHT_PAD = [(['D2', 'A2', 'D3'], 8), (['D2', 'A2', 'F3'], 8), (['D2', 'Bb2', 'D3'], 8), (['D2', 'A2', 'E3'], 8),
             (['D2', 'A2', 'D3'], 8), (['D2', 'G2', 'Bb2'], 8), (['D2', 'A2', 'C#3'], 8)]  # 56 s


def mus_nacht_0():
    """Bordun: tiefe Streicher auf D, langsam wechselnde Fläche, ferne Hörner."""
    m = Mix(64)
    t = 0.0
    for pitches, dur in NIGHT_PAD:
        m.add(pad(pitches, dur, 0.35, 3.0, 3.0), t, 0)
        t += dur
    for t, p in ((10, 'A3'), (34, 'F3'), (50, 'D3')):
        m.add(lvl(lp(note('french-horn', p, 3.0, vel=0.25, release=2.0, attack=1.0), 1500)), t, -10)
    return out(stem(m, 56.0, 0.4, 4.0, phone=(250, -12.0)))


NIGHT_BASS_END = [('D1', (3, 'F1')), ('D1', (2, 'Bb1')), ('G1', (3, 'A1')), ('A1', (3.5, 'C#2'))]  # Takte 9–12


def mus_nacht_1():
    """Puls: weiche, tiefe Trommel auf 1 wie ein Herzschlag + Kontrabass-Pizzicato (12 Takte)."""
    length = 12 * NIGHT_BAR
    kick, m = Mix(length + 4), Mix(length + 4)
    for bar in range(12):
        t = bar * NIGHT_BAR
        kick.add(hit('kick', 1, rate=0.55), t, 0)
        kick.add(hit('kick', 1, rr=2, rate=0.55), t + 0.32, -8)
        low, extra = NIGHT_BASS_END[bar - 8] if bar >= 8 else ('D1' if bar % 4 != 3 else 'A1', (2, 'A1') if bar % 2 else None)
        m.add(lvl(note('double-bass-plucked', low, 1.5, vel=0.5, release=0.8)), t, -6)
        if extra:
            beat, p = extra
            m.add(lvl(note('double-bass-plucked', p, 1.0, vel=0.4, release=0.6)), t + beat * NIGHT_BAR / 4, -10)
    kick.add(hit('kick', 1, rate=0.55), 11 * NIGHT_BAR + 3, -10)  # Auftakt zurück zum Anfang
    m.add(circle(kick, length, 300), 0.0)
    return out(stem(m, length, 0.3, 2.5, phone=(180, 0.0)))


def mus_nacht_2():
    """Dissonanz: hohe Streicher als Tremolo-Cluster d–es–a, langsam an- und abschwellend (frei, 40 s)."""
    m = Mix(48)
    for t, pitches in ((0, ['D5', 'Eb5', 'A5']), (14, ['C#5', 'D5', 'G#5']), (27, ['D5', 'Eb5', 'Bb5'])):
        m.add(tremolo(pad(pitches, 11.0, 0.25, 4.5, 4.0), 7.5, 0.6), t, 0)
    return out(stem(m, 40.0, 0.5, 4.0))


# Zusatzschläge (Schlag, Schicht, gain) je Takt, damit sich das Ostinato nicht wörtlich wiederholt
TOM_EXTRA = {1: [(2.75, 1, -12)], 5: [(1.0, 1, -12)], 8: [(3.75, 1, -10)], 9: [(1.0, 1, -9), (2.75, 1, -12)],
             10: [(2.75, 1, -10)], 11: [(2.5, 1, -10), (3.0, 2, -8), (3.25, 2, -6), (3.75, 2, -3)]}


def mus_nacht_3():
    """Trommel: tiefes Tom-Ostinato + Blech-Swells alle 4 Takte (12 Takte)."""
    length = 12 * NIGHT_BAR
    m = Mix(length + 4)
    for bar in range(12):
        t = bar * NIGHT_BAR
        for beat, layer, gain in ((0, 3, 0), (1.5, 1, -8), (2, 2, -4), (3.5, 1, -10)):
            m.add(hit('lowtom', layer, rr=1 + bar % 2, rate=0.7), t + beat, gain)
        for beat, layer, gain in TOM_EXTRA.get(bar, ()):
            m.add(hit('lowtom', layer, rate=0.7), t + beat, gain)
        if bar % 4 == 2:
            swell = ['F3', 'A3'] if bar == 10 else ['D3', 'A3']
            m.add(pad(swell, 4.0, 0.55, 2.0, 3.0, inst='french-horn'), t, -6)
    return out(stem(m, length, 0.35, 2.5, phone=(200, -6.0)))


# --- Tag ---------------------------------------------------------------------------------------------------------
DAY_MELODY = [(0, 'A5', 1), (1.5, 'F#5', 0.5), (2, 'E5', 1), (6, 'D5', 1), (7, 'E5', 0.5), (7.5, 'F#5', 1.5),
              (16, 'A5', 1), (17, 'B5', 0.5), (17.5, 'A5', 1), (24, 'F#5', 1), (25, 'E5', 1), (26, 'D5', 2)]  # Schläge
DAY_CHORDS = [['D', 'F#', 'A'], ['G', 'B', 'D'], ['A', 'C#', 'E'], ['D', 'F#', 'A']]


def mus_tag_hell():
    """Heller Tag: Kontrabass-Pizzicato, Harfen-Ersatz (Klavier leise, hell), sparsame Flöte, mit Pausen; Stereo."""
    length = 12 * DAY_BAR
    m = Mix(length + 4)
    beat = DAY_BAR / 4
    for bar in range(12):
        t = bar * DAY_BAR
        root = DAY_CHORDS[bar % 4]
        m.add(lvl(note('double-bass-plucked', root[0] + '2', 1.4, vel=0.5, release=1.2)), t, -4, p=0.0)
        if bar % 3 != 2:  # jede dritte Takt-Pause: Luft
            for i, n in enumerate([root[0] + '4', root[1] + '4', root[2] + '4', root[1] + '5']):
                m.add(lvl(note('upright-piano', n, 0.4, vel=0.25, release=1.2)), t + beat * (1 + i * 0.5), -10, p=-0.3)
    for b, p, d in DAY_MELODY:
        m.add(lvl(note('flute', p, d * beat, vel=0.3, release=0.5, attack=0.05)), b * beat, -8, p=0.3)
    return out(stem(m, length, 0.35, 3.2), mono=False, br='80k')  # Pausen klingen aus, statt abzureißen


def mus_tag_unruhig():
    """Unruhiger Tag (d-dorisch): tiefes Pizzicato, lange tiefe Klarinette, leise Trommel."""
    length = 12 * DAY_BAR
    kick, m = Mix(length + 4), Mix(length + 4)
    beat = DAY_BAR / 4
    for bar in range(12):
        t = bar * DAY_BAR
        m.add(lvl(note('double-bass-plucked', 'D2', 0.5, vel=0.5, release=0.3)), t, -4)
        m.add(lvl(note('double-bass-plucked', 'A1' if bar % 2 else 'C2', 0.5, vel=0.4, release=0.3)), t + 2 * beat, -6)
        kick.add(hit('kick', 1, rate=0.7), t, -12)
    m.add(circle(kick, length, 500), 0.0)
    for t, p, d in ((0, 'D4', 6), (8, 'C4', 5), (16, 'B3', 6), (24, 'A3', 7)):  # H statt B: dorisch
        m.add(lvl(note('clarinet', p, d, vel=0.3, release=1.5, attack=0.6)), t, -6)
        high = p[0] + str(int(p[1]) + 1)  # leise Oktave darüber: auf dem Handy bleibt die Linie hörbar
        m.add(lvl(note('clarinet', high, d, vel=0.3, release=1.5, attack=0.6)), t, -15)
    return out(stem(m, length, 0.3, 2.0, phone=(200, -9.0)))


# --- Spannung (Abstimmung) ---------------------------------------------------------------------------------------
# Ostinato je Takt: acht Achtel und die betonten Achtel. Kein Takt gleicht seinem Vortakt; Takt 4, 8, 12 führen weg,
# Takt 12 endet auf dem Leitton Cis vor dem Schleifenanfang.
OSTINATO = [
    ('D2 D3 D2 A2 D2 D3 D2 F2', (0, 4)),
    ('D2 D3 D2 A2 D2 D3 E2 F2', (0, 3, 6)),
    ('D2 D3 D2 A2 D2 F3 D2 E3', (0, 4)),
    ('D2 A2 Bb2 A2 G2 F2 E2 A2', (0, 2, 4, 6)),
    ('D2 D3 D2 A2 D2 D3 D2 A2', (0, 3, 6)),
    ('D2 D3 F2 D3 D2 D3 G2 F2', (2, 6)),
    ('D2 D3 D2 A2 D2 D3 D2 E2', (0, 3, 6)),
    ('G2 D3 G2 Bb2 A2 E3 A2 C3', (0, 4, 6)),
    ('D2 D3 D2 F2 D2 D3 D2 A2', (0, 4)),
    ('D2 D3 D2 Bb2 D2 D3 D2 A2', (0, 3, 6)),
    ('D2 F2 A2 D3 D2 F2 A2 E3', (0, 4)),
    ('D2 E2 F2 G2 A2 Bb2 A2 C#3', (0, 2, 4, 6, 7)),
]


def mus_spannung_0():
    """Ostinato: Streicher-Achtel kurz (spiccato) auf D, Quinte und Oktave, mit Wendungen alle 4 Takte."""
    length = 12 * TENSION_BAR
    m = Mix(length + 3)
    eighth = TENSION_BAR / 8
    for bar, (pattern, accents) in enumerate(OSTINATO):
        for i, p in enumerate(pattern.split()):
            m.add(stac(p), bar * TENSION_BAR + i * eighth, 0 if i in accents else -5)
    return out(stem(m, length, 0.25, 1.5, phone=(200, -9.0)))


# Auftakte am Ende jedes 4. Takts: (Schlag, gain), tiefes Tom
PICKUPS = {3: [(3.5, -12), (3.75, -9)], 7: [(2.5, -13), (3.0, -11), (3.5, -9)],
           11: [(3.0, -14), (3.25, -12), (3.5, -9), (3.75, -6)]}


def mus_spannung_1():
    """Trommel: Bassdrum auf 1 und 3, Rand-Schlag auf 4; jeder zweite Takt mit Vorschlag, alle 4 Takte ein Auftakt."""
    length = 12 * TENSION_BAR
    kick, m = Mix(length + 3), Mix(length + 3)
    q = TENSION_BAR / 4
    for bar in range(12):
        t = bar * TENSION_BAR
        kick.add(hit('kick', 2, rate=0.65), t, 0)
        kick.add(hit('kick', 1, rate=0.65), t + 2 * q, -4)
        m.add(hit('sidestick', 1), t + 3 * q, -14)
        if bar in PICKUPS:
            for beat, gain in PICKUPS[bar]:
                kick.add(hit('lowtom', 2, rate=0.8), t + beat * q, gain)
        elif bar % 2:
            kick.add(hit('kick', 1, rate=0.65), t + 1.5 * q, -11)
            m.add(hit('sidestick', 1), t + 3.5 * q, -19)
    m.add(circle(kick, length, 600), 0.0)
    return out(stem(m, length, 0.25, 1.5, phone=(180, 0.0)))


def mus_spannung_2():
    """Hoch: Violinen-Tremolo, die Linie steigt alle 4 Takte um einen Halbton (D → Es → E)."""
    length = 12 * TENSION_BAR
    m = Mix(length + 4)
    for k, p in enumerate(['D5', 'Eb5', 'E5']):
        m.add(tremolo(held('string-section', p, 4 * TENSION_BAR, 0.3, 1.5, 1.5), 9.0, 0.5), k * 4 * TENSION_BAR, 0)
    return out(stem(m, length, 0.35, 2.0))


# --- Akzente -----------------------------------------------------------------------------------------------------
def akzent(build):
    def fn():
        return {'a': finish(build(), 1.0, -23.0), 'lufs': -23.0, 'tp': -3.0, 'mono': True, 'br': '64k'}
    return fn


def horn():
    m = Mix(6)
    for t, p, d in ((0, 'A3', 0.8), (0.9, 'D4', 0.6), (1.6, 'F4', 2.0)):
        m.add(lvl(note('french-horn', p, d, vel=0.4, release=1.2, attack=0.15)), t, 0)
    return reverb_ms(m.buf, 3.0, 0.45)


def harfe():
    m = Mix(4)
    for i, p in enumerate(['D4', 'F#4', 'A4', 'D5', 'F#5']):
        m.add(lvl(note('upright-piano', p, 0.4, vel=0.3, release=2.5)), i * 0.18, -6)
    return reverb_ms(m.buf, 2.5, 0.4)


def glocke():
    a = reverb_ms(lvl(trim_lead(load('robj:bell-02', rate=BELL_D6))), 3.5, 0.5)
    return peq(a, 2948, -15.0, 0.5)  # der Hall hebt den 2. Teilton (Fis) über das D: zurücknehmen


def celli():
    return reverb_ms(pad(['D2', 'A2'], 3.0, 0.45, 2.0, 1.5), 3.0, 0.4)


VSCO = ['vsco:pack', 'eigen']
RECIPES = {
    'mus-nacht-0': {'fn': mus_nacht_0, 'note': 'Musik Nacht, Stufe 0: Bordun (56 s)', 'refs': VSCO},
    'mus-nacht-1': {'fn': mus_nacht_1, 'note': 'Musik Nacht, ab Stufe 1: Puls (12 Takte)', 'refs': VSCO},
    'mus-nacht-2': {'fn': mus_nacht_2, 'note': 'Musik Nacht, ab Stufe 2: Dissonanz (40 s)', 'refs': VSCO},
    'mus-nacht-3': {'fn': mus_nacht_3, 'note': 'Musik Nacht, Stufe 3: Trommel und Blech (12 Takte)', 'refs': VSCO},
    'mus-tag-hell': {'fn': mus_tag_hell, 'note': 'Musik heller Tag, D-Dur (12 Takte)', 'refs': VSCO},
    'mus-tag-unruhig': {'fn': mus_tag_unruhig, 'note': 'Musik unruhiger Tag, d-dorisch (12 Takte)', 'refs': VSCO},
    'mus-spannung-0': {'fn': mus_spannung_0, 'note': 'Musik Spannung: Ostinato (12 Takte)', 'refs': VSCO},
    'mus-spannung-1': {'fn': mus_spannung_1, 'note': 'Musik Spannung, ab Stufe 1: Trommel', 'refs': VSCO},
    'mus-spannung-2': {'fn': mus_spannung_2, 'note': 'Musik Spannung, ab Stufe 2: hohes Tremolo', 'refs': VSCO},
    'mus-akzent-horn': {'fn': akzent(horn), 'note': 'Musik-Akzent Horn', 'refs': VSCO},
    'mus-akzent-harfe': {'fn': akzent(harfe), 'note': 'Musik-Akzent Harfe (Klavier)', 'refs': VSCO},
    'mus-akzent-glocke': {'fn': akzent(glocke), 'note': 'Musik-Akzent Glocke auf D', 'refs': ['robj:bell-02', 'eigen']},
    'mus-akzent-celli': {'fn': akzent(celli), 'note': 'Musik-Akzent tiefe Streicher', 'refs': VSCO},
}
