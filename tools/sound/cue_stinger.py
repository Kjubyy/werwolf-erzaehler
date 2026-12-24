"""Überarbeitung der vorhandenen Stinger (FOLEY-02, -05, -06, -16): Erkennungsmerkmal nach vorn, Hit auf 0,25 s
(Knopf-Stinger: Einsatz sofort), Stille weg, Länge meist 5–6,5 s mit weichem Ausklang, mono-tauglich, Obertöne für Handy-Lautsprecher.
Material: die heutigen Dateien (tools/raw/alt/, über fetch.py --alt)."""
import numpy as np

from dsp import SR, ausklang, fade, load, loudness, narrow, presence, ring, trim_lead, trim_tail

PRE = 0.25  # s vor dem Hit (Kartendrehung: TIMING.reveal)

# name: (Modus, Länge in s, Optionen)
#   'onset': ab dem ersten Einsatz (Stille vorn weg), Hit ≈ 0
#   'loud':  Hit = stärkster Anstieg vor der lautesten Stelle; die 0,25 s davor bleiben als Vorlauf
#   'rise':  Hit = stärkster Anstieg der ganzen Datei, 0,25 s Vorlauf
#   'at':    wie 'rise', aber Hit von Hand (Option hit, s in der alten Datei): Einsatz des Rufs, wo die
#            Automatik ihn verfehlt (mitten im Ruf oder auf einem Nebengeräusch)
#   Optionen: knopf (Einsatz ≤ 20 ms), presence (True oder Werte für dsp.presence), lufs (Ziel), br (Bitrate),
#             fin/fout (Ein-/Ausblenden in s; sonst 3 ms und höchstens 0,6 s), weich (dsp.ausklang in s statt fout)
LANG = {'weich': 3.4}  # Ausklang über gut die Hälfte der Länge: nicht bis zum Schluss volle Lautstärke (Wunsch nach dem Spieltest)
WOLF = {'fin': 0.06, **LANG}  # weicher Einsatz: das Heulen läuft weiter
CUTS = {
    'nacht': ('rise', 6.5, LANG), 'nacht-2': ('at', 5.0, {'hit': 4.22, **LANG}), 'nacht-3': ('at', 5.4, {'hit': 3.7, **LANG}),
    'werwolf': ('at', 6.5, {'hit': 2.9, **WOLF}), 'werwolf-2': ('at', 6.5, {'hit': 1.9, **WOLF}),
    'werwolf-3': ('at', 6.5, {'hit': 2.45, **WOLF}),
    'heiler': ('onset', 5.5, {'weich': 3.2}), 'heiler-2': ('onset', 5.5, {'weich': 3.2}),
    'seherin': ('onset', 5.5, {'lufs': -19.5, **LANG}), 'seherin-2': ('onset', 5.5, {'lufs': -19.5, **LANG}),
    'floetenspieler': ('onset', 6.2, LANG), 'floetenspieler-2': ('onset', 6.2, LANG),
    'verzauberte': ('at', 3.0, {'hit': 1.45}), 'verzauberte-2': ('loud', 3.0, {}),  # gefällt so, nicht ändern
    'hauptmann': ('at', 4.9, {'hit': 2.35, 'weich': 2.4}),
    'suendenbock': ('onset', 2.5, {'knopf': True}), 'dorfdepp': ('onset', 4.2, {'knopf': True}),
    'sieg-dorf': ('onset', 10.0, {'br': '112k'}), 'sieg-werwoelfe': ('onset', 10.0, {'br': '112k'}),
    'sieg-verliebte': ('onset', 10.0, {'br': '112k'}), 'sieg-floete': ('onset', 10.0, {'br': '112k'}),
}


def envelope(a, win=0.01):
    m = np.abs(a).max(axis=1)
    w = int(win * SR)
    n = len(m) // w
    return 20 * np.log10(m[: n * w].reshape(n, w).max(axis=1) + 1e-9), win


def onset(a, rel_db=-20.0):
    """Erster Zeitpunkt (s), an dem das Signal rel_db unter seiner Spitze überschreitet."""
    env, win = envelope(a)
    return float(np.argmax(env > env.max() + rel_db) * win)


def rise(a, lo=0.0, hi=None):
    """Zeitpunkt (s) des stärksten Pegelanstiegs (über 50 ms) im Bereich lo … hi."""
    env, win = envelope(a)
    d = env[5:] - env[:-5]
    i0, i1 = int(lo / win), int((hi if hi is not None else len(env) * win) / win)
    i1 = max(i0 + 1, min(i1, len(d)))
    return float((i0 + int(np.argmax(d[i0:i1])) + 5) * win)


def loudest(a, span=0.4):
    m = (a ** 2).mean(axis=1).astype(np.float64)
    w = int(span * SR)
    c = np.concatenate([[0.0], np.cumsum(m)])  # Gleitmittel per Summenfolge: O(n), ohne BLAS
    return float(np.argmax(c[w:] - c[:-w]) / SR)


def mono_malus(a):
    st, _ = loudness(a)
    mo, _ = loudness(a.mean(axis=1, keepdims=True))
    return st - mo - 3.0


def mono_safe(a, limit=1.2):
    """Stereobild schrittweise schmaler, bis die Mono-Summe höchstens limit dB leiser ist (FOLEY-05)."""
    for side in (1.0, 0.7, 0.5, 0.35, 0.25, 0.15):
        b = narrow(a, side) if side < 1 else a
        if mono_malus(b) <= limit:
            return b
    return narrow(a, 0.1)


def cut(name):
    mode, length, opt = CUTS[name]
    a = load('alt:' + name)
    if mode == 'onset':
        start = max(0.0, onset(a) - (0.01 if opt.get('knopf') else 0.005))
    else:
        if mode == 'at':
            hit = opt['hit']
        elif mode == 'loud':
            loud = loudest(a)
            hit = rise(a, max(0.0, loud - 0.5), loud + 0.4)
        else:
            hit = rise(a)
        start = max(0.0, hit - PRE)
    out = a[int(start * SR): int((start + length) * SR)]
    if len(out) < 0.75 * length * SR:  # Höhepunkt lag am Dateiende: mit Hallfahne auf Länge bringen
        out = ring(out, 0.8 * length)
    if 'weich' in opt:
        out = ausklang(fade(out, opt.get('fin', 0.003), 0.0), opt['weich'])
    else:
        out = fade(out, opt.get('fin', 0.003), opt.get('fout', min(0.6, len(out) / SR / 4)))
    # −50 dBFS gilt für die fertige Datei; MP3 hängt selbst noch ≈ 50 ms an
    thr = min(-40.0, -50.0 - (opt.get('lufs', -16.0) - loudness(out)[0])) if 'weich' in opt else -50.0
    out = trim_tail(out, keep=0.03, thr_db=thr)
    if mode == 'onset':
        out = trim_lead(out)
    extra = opt.get('presence')
    if extra:
        out = presence(out, **(extra if isinstance(extra, dict) else {}))
    out = mono_safe(out)
    return {'a': out, 'lufs': opt.get('lufs', -16.0), 'tp': -1.5, 'br': opt.get('br', '96k')}


def fledermaus():
    """ev-fledermaus: nur True Peak unter −3 dBTP, Lautheit bleibt."""
    a = load('alt:ev-fledermaus', norm=False)
    lufs, _ = loudness(a)
    return {'a': a, 'lufs': lufs, 'tp': -3.5, 'mono': True, 'br': '64k'}


RECIPES = {n: {'fn': (lambda n=n: cut(n)), 'note': f'Überarbeitet: gekürzt ({CUTS[n][1]:g} s), Hit vorn, mono-tauglich',
               'refs': ['alt:' + n]} for n in CUTS}
RECIPES['ev-fledermaus'] = {'fn': fledermaus, 'note': 'True Peak gesenkt', 'refs': ['alt:ev-fledermaus']}
