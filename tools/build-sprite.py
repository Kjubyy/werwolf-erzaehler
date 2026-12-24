#!/usr/bin/env python3
"""Baut icons/sprite.svg und die Inline-Kopie in index.html (<svg id="sprite">, tests/art.test.js prüft Gleichstand).

Figuren: game-icons.net (CC BY 3.0) aus dem npm-Paket @iconify-json/game-icons.
  npm pack @iconify-json/game-icons && tar xzf iconify-json-game-icons-*.tgz
  python3 tools/build-sprite.py package/icons.json
Bedien-Icons: selbst gezeichnet (siehe UI unten).
"""
import json, re, sys, pathlib

FIGURES = {  # Symbol-ID: (game-icons-Name, Künstler)
    'nacht': ('night-sky', 'Lorc'), 'dieb': ('hooded-figure', 'DarkZaitzev'),
    'amor': ('cupidon-arrow', 'Lorc'), 'liebende': ('lovers', 'Delapouite'),
    'heiler': ('angel-outfit', 'Lorc'), 'seherin': ('crystal-ball', 'Lorc'),
    'werwolf': ('wolf-howl', 'Lorc'), 'hexe': ('witch-flight', 'Lorc'),
    'floete': ('pan-flute', 'Delapouite'), 'verzauberte': ('fairy-wand', 'Lorc'),
    'morgen': ('rooster', 'Delapouite'), 'opfer': ('grave-flowers', 'Delapouite'),
    'ereignis': ('evil-moon', 'Lorc'), 'buergermeister': ('top-hat', 'Lorc'),
    'abstimmung': ('discussion', 'Delapouite'), 'glocke': ('ringing-bell', 'Lorc'),
    'jaeger': ('bow-arrow', 'Delapouite'), 'suendenbock': ('goat', 'Skoll'),
    'dorfdepp': ('jester-hat', 'Delapouite'), 'alter': ('beard', 'Lorc'),
    'maedchen': ('semi-closed-eye', 'Lorc'), 'dorf': ('village', 'Delapouite'),
    'werwolf-sieg': ('werewolf', 'Lorc'), 'totenkopf': ('death-skull', 'sbed'),
}

# Eigene Linien-Icons, 24x24, Strich in currentColor
L = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"'
UI = {
    'i-menu': f'<path {L} d="M4 7h16M4 12h16M4 17h10"/>',
    'i-back': f'<path {L} d="M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6"/>',
    'i-repeat': f'<path {L} d="M19 12a7 7 0 1 1-2.05-4.95M19 4v4h-4"/>',
    'i-skip': f'<path {L} d="M5 6l7 6-7 6M13 6l7 6-7 6"/>',
    'i-next': f'<path {L} d="M9 5l7 7-7 7"/>',
    'i-close': f'<path {L} d="M6 6l12 12M18 6 6 18"/>',
    'i-volume': f'<path {L} d="M4 10v4h4l5 4V6L8 10H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
    'i-muted': f'<path {L} d="M4 10v4h4l5 4V6L8 10H4zM17 10l4 4M21 10l-4 4"/>',
    'i-atmo': f'<path {L} d="M12 3l5 7h-3l4 6h-5v5h-2v-5H6l4-6H7z"/>',
    'i-edit': f'<path {L} d="M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4"/>',
    'i-help': f'<circle {L} cx="12" cy="12" r="9"/><path {L} d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17h.01"/>',
}

def sync_inline(root, sprite):
    """Ersetzt den Inhalt von <svg id="sprite"> in index.html durch den des Sprites (ohne äußeres <svg>)."""
    inner = re.sub(r'^[\s\S]*?<svg[^>]*>', '', sprite, count=1)
    inner = re.sub(r'</svg>\s*$', '', inner).strip()
    page = root / 'index.html'
    html = page.read_text()
    new, n = re.subn(r'(<svg id="sprite"[^>]*>\n)[\s\S]*?(\n  </svg>\n)', lambda m: m.group(1) + inner + m.group(2), html, count=1)
    if n != 1:
        raise SystemExit('index.html: <svg id="sprite"> nicht gefunden')
    page.write_text(new)

def main(src):
    icons = json.load(open(src))['icons']
    out = ['<svg xmlns="http://www.w3.org/2000/svg">',
           '<!-- Figuren: game-icons.net, CC BY 3.0 (siehe icons/LICENSES.md). Bedien-Icons: eigene Zeichnung. -->']
    for sid, (name, _) in FIGURES.items():
        out.append(f'<symbol id="{sid}" viewBox="0 0 512 512">{icons[name]["body"]}</symbol>')
    for sid, body in UI.items():
        out.append(f'<symbol id="{sid}" viewBox="0 0 24 24">{body}</symbol>')
    out.append('</svg>\n')
    root = pathlib.Path(__file__).resolve().parent.parent
    (root / 'icons/sprite.svg').write_text('\n'.join(out))
    sync_inline(root, '\n'.join(out))
    lic = ['# Bildnachweise', '',
           'Die Figuren stammen von [game-icons.net](https://game-icons.net) und stehen unter',
           '[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Sie wurden unverändert übernommen und per CSS eingefärbt.',
           '', '| Figur in der App | game-icons | Künstler |', '|---|---|---|']
    for sid, (name, author) in FIGURES.items():
        lic.append(f'| {sid} | {name} | {author} |')
    lic += ['', 'Die Bedien-Icons (Menü, Zurück, Nochmal …), der Dorf-Horizont und die Ornamente sind eigene Zeichnungen.', '']
    (root / 'icons/LICENSES.md').write_text('\n'.join(lic))

if __name__ == '__main__':
    main(sys.argv[1])
