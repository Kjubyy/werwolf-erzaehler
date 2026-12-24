"""Material für die Steigerung (FOLEY-01): harte Fassungen (Stufe ≥ 2), dringlicheres Bett, neue Umgebungs-Ereignisse, Regen.
Stems werden vor dem Mischen auf Spitze 0 dBFS normalisiert (Schlagzeug-/Bass-Samples sind sehr leise, Hall hebt den Pegel)."""
import numpy as np

from dsp import (SR, Mix, distant, fade, finish, load, loop_wrap, loopify, loudness, lp, pan, peq, presence, quiet_seam, reverb_ms,
                 trim_lead)
from vsco import chord, drum

HIT = 0.25
BEAT = 60 / 72  # s, Herzschlag des dringlichen Betts


def norm(a, gain=0.0):
    return (a / max(float(np.abs(a).max()), 1e-9) * 10 ** (gain / 20)).astype(np.float32)


def heart(layer, rate):
    """Herzschlag-Trommel mit Obertönen: die Kick allein liegt fast ganz unter 200 Hz (Handy-Lautsprecher stumm)."""
    a = fade(trim_lead(drum('kick', layer, rate=rate), -40)[: int(0.5 * SR)], 0.002, 0.25)
    return norm(presence(norm(a), hz=220, gain=5.0, drive=8.0))


def level(a, lufs):
    """Stem nach Lautheit statt nach Spitze pegeln."""
    return (a * 10 ** ((lufs - loudness(a)[0]) / 20)).astype(np.float32)


def pre(ref, start, gain):
    """Anlauf vor dem Hit: eingeschwellt statt hart an- und abgeschnitten."""
    return fade(load(ref, start=start, dur=HIT), 0.2, 0.03) * 10 ** (gain / 20)


def nacht_4():
    """Sturm: Donner als Hit + Kirchturmglocke + nahes Werwolf-Heulen."""
    m = Mix(6.0)
    m.add(pre('alt:nacht', 3.0, -14), 0)
    # Donnerspitze liegt bei 0,99 s der Aufnahme: ab 0,74 s ab Sekunde 0 gemischt, trifft sie den Hit bei 0,25 s
    m.add(fade(load('robj:thunder-01', start=0.74), 0.008, 0.3), 0, 0)
    # bell-01 ist ein Glöckchen (≈ 1,3/3,2 kHz); erst bei rate 0,3 klingt sie wie eine Turmglocke
    m.add(norm(reverb_ms(trim_lead(load('robj:bell-01', rate=0.3)), 2.5, 0.4)), HIT + 0.1, -2)
    m.add(trim_lead(load('stendhal:werewolf_howl-01')), 1.3, -9, p=0.3)
    return {'a': finish(m.buf, 3.2, weich=True), 'lufs': -16.0}


def werwolf_4():
    """Heulen ganz nah, das Rudel antwortet nah, darunter Knurren und Herzschlag."""
    m = Mix(5.5)
    main = trim_lead(load('stendhal:werewolf_howl-01'))
    ref = loudness(main)[0]
    m.add(pre('alt:werwolf', 4.6, -12), 0)
    m.add(main, HIT, 0)
    for at, rate, below, p in ((1.4, 1.0, 3.0, -0.6), (1.9, 0.9, 4.0, 0.6)):
        a = reverb_ms(trim_lead(load('stendhal:wolf-howl-02', rate=rate)), 1.5, 0.3)
        m.add(level(pan(a, p), ref - below), at)  # nah: nur 3 bzw. 4 LU unter dem Hauptheulen
    # tiefes Knurren ab 1,3 s der Aufnahme: es droht schon früh unter dem Rudel
    growl = lp(load('stendhal:werewolf_growl-02', rate=0.75, start=1.3), 900)
    m.add(level(fade(presence(growl, hz=250, gain=-6.0), 0.05, 0.4), ref - 3), HIT)
    kick = norm(fade(trim_lead(drum('kick', 3, rate=0.6), -40)[: int(0.5 * SR)], 0.002, 0.25))
    for i in range(6):  # Herzschlag: tiefer Schlag plus Obertöne fürs Handy
        for off, gain in ((0.0, -2), (0.3, -7)):
            m.add(kick, HIT + i * BEAT + off, gain)
            m.add(heart(3, 0.6), HIT + i * BEAT + off, gain - 4)
    return {'a': finish(m.buf, 2.8, -15.3, weich=True), 'lufs': -15.3}  # obere Hälfte der Klasse: lauter als die normalen Fassungen


def werwolf_5():
    """Knurren direkt hinter dem Hörer, trocken, mit Herzschlag-Trommel."""
    m = Mix(3.5)
    m.add(heart(2, 0.6), 0, -10)
    # Knurren und Fauchen beginnen in der Aufnahme erst nach 1,9 bzw. 1,7 s: dort einsteigen
    m.add(fade(load('stendhal:werewolf_growl-02', start=1.92), 0.015, 0.1), HIT, 0)
    m.add(fade(load('stendhal:werewolf_snarl-01', start=1.68), 0.015, 0.2), 1.15, -2)
    m.add(heart(3, 0.6), 1.0, -8)
    m.add(heart(2, 0.6), 1.35, -11)
    m.add(heart(3, 0.6), 1.83, -8)  # füllt die Atempause im Fauchen: der Puls läuft weiter
    m.add(heart(2, 0.6), 2.18, -11)
    return {'a': finish(m.buf, 0.5), 'lufs': -16.0}


def bett_wolf_2():
    """Dringlicher Puls: altes Wolfsbett + tiefer Herzschlag (72 Schläge/min) + Kontrabass auf D, als Schleife.
    Länge 24 Schläge = 6 Takte = 20 s, damit Puls und Basswechsel D/A über die Naht im Takt bleiben."""
    length = 24 * BEAT
    n = int(round(length * SR))
    base = loopify(load('alt:bett-wolf', norm=False)[: n + 2 * SR], 2.0, power=True)
    peak = 20 * np.log10(np.abs(base).max())
    m = Mix(length + 3)
    m.add(base, 0, 0)
    one, two = heart(2, 0.55), heart(1, 0.55)
    for i in range(24):
        m.add(one, i * BEAT, peak - 1)
        m.add(two, i * BEAT + 0.28, peak - 6)
    for i in range(6):
        # D1/A1 (37/55 Hz) wären auf dem Handy unhörbar: eine Oktave höher, doppelt, mit Obertönen
        notes = ['D2', 'D3'] if i % 2 == 0 else ['A1', 'A2']
        bass = chord('double-bass-plucked', notes, 1.2, vel=0.6, release=0.6)
        m.add(norm(presence(norm(bass), hz=200, gain=-4.0)), i * 4 * BEAT, peak)
    return {'a': quiet_seam(loop_wrap(m.buf, length)), 'lufs': -25.0, 'tp': -6.5, 'mono': True, 'br': '64k'}


def event(ref, far=False, rate=1.0, hz=2500, lufs=-24.0):
    def fn():
        a = trim_lead(load(ref, rate=rate))
        if far:
            a = distant(a, hz, 0.6)
        fout = min(0.4, 0.1 * len(a) / SR)  # kurze Rufe (Huhn) nicht in der Ausblendung verschlucken
        return {'a': finish(a, fout, lufs), 'lufs': lufs, 'tp': -3.5, 'mono': True, 'br': '64k'}
    return fn


def atmo_regen():
    """30-s-Regenschleife; Überblendung mit gleicher Leistung (linear gäbe bei Rauschen 3 dB Pegeldelle),
    Trommel-Tiefen unter 150 Hz etwas zurück (sie kosten nur Pegel, das Handy gibt sie nicht wieder)."""
    a = load('omarchy:rain', norm=False)[: 33 * SR]
    a = peq(loopify(a, 3.0, power=True), 70, -6.0, 2.0)
    return {'a': quiet_seam(a), 'lufs': -28.0, 'tp': -6.0, 'mono': True, 'br': '64k'}


RECIPES = {
    'nacht-4': {'fn': nacht_4, 'note': 'Stufe ≥ 2: Sturm, Glocke, nahes Heulen',
                'refs': ['robj:thunder-01', 'robj:bell-01', 'stendhal:werewolf_howl-01', 'alt:nacht']},
    'werwolf-4': {'fn': werwolf_4, 'note': 'Stufe ≥ 2: Heulen nah, Rudel antwortet',
                  'refs': ['stendhal:werewolf_howl-01', 'stendhal:wolf-howl-02', 'stendhal:werewolf_growl-02', 'vsco:pack',
                           'alt:werwolf']},
    'werwolf-5': {'fn': werwolf_5, 'note': 'Stufe ≥ 2: Knurren ganz nah, Herzschlag',
                  'refs': ['stendhal:werewolf_growl-02', 'stendhal:werewolf_snarl-01', 'vsco:pack']},
    'bett-wolf-2': {'fn': bett_wolf_2, 'note': 'Stufe ≥ 2: Wolfsbett mit Herzschlag-Puls', 'refs': ['alt:bett-wolf', 'vsco:pack']},
    'ev-rabe': {'fn': event('stendhal:bird-raven-01', far=True, hz=4000), 'note': 'Rabe', 'refs': ['stendhal:bird-raven-01']},
    'ev-fledermaus-2': {'fn': event('stendhal:bat-2'), 'note': 'Fledermäuse', 'refs': ['stendhal:bat-2']},
    'ev-fledermaus-3': {'fn': event('stendhal:bat-3', rate=0.9), 'note': 'Fledermäuse', 'refs': ['stendhal:bat-3']},
    'ev-knarren': {'fn': event('stendhal:creak-tree-2', far=True, hz=3000), 'note': 'Baum knarrt', 'refs': ['stendhal:creak-tree-2']},
    'ev-wolf-nah': {'fn': event('stendhal:wolf-howl-02'), 'note': 'Wolf nah', 'refs': ['stendhal:wolf-howl-02']},
    'ev-werwolf-fern': {'fn': event('stendhal:werewolf_howl-01', far=True, hz=1200, lufs=-28.0), 'note': 'Werwolf fern',
                        'refs': ['stendhal:werewolf_howl-01']},
    'ev-lachen-fern': {'fn': event('raisedead:alte-hexe', far=True, hz=1500, lufs=-28.0), 'note': 'Lachen der alten Hexe, sehr fern',
                       'refs': ['raisedead:alte-hexe']},
    'ev-hahn-2': {'fn': event('farm:rooster', far=True, hz=3500), 'note': 'Hahn fern', 'refs': ['farm:rooster']},
    'ev-huhn-2': {'fn': event('farm:hen-3'), 'note': 'Huhn', 'refs': ['farm:hen-3']},
    'ev-ziege-2': {'fn': event('farm:goat-2', far=True, hz=4000), 'note': 'Ziege', 'refs': ['farm:goat-2']},
    'ev-schaf-2': {'fn': event('farm:lamb-2', far=True, hz=4000), 'note': 'Schaf', 'refs': ['farm:lamb-2']},
    'atmo-regen': {'fn': atmo_regen, 'note': 'Regen-Schleife (Wetter regen)', 'refs': ['omarchy:rain']},
}
