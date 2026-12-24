#!/usr/bin/env python3
"""Spisak svih fajlova koje mapa koristi, za dugme „Sačuvaj celu mapu na uređaj“, i ikone za početni ekran.

  python tools/gradi_paket.py            # pise data/paket.json
  python tools/gradi_paket.py --ikone    # uz to iscrta ikone/ (trazi Pillow)

Pokrenuti posle svake izmene fajlova u app/, data/, teren/, reljef/ ili vendor/.
Spisak ne sadrzi sw.js, alate, dokumentaciju ni sliku za deljenje veze: oni mapi ne trebaju bez mreze.
"""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

KOREN = Path(__file__).resolve().parent.parent
FOLDERI = ['app', 'data', 'vendor', 'ikone', 'reljef', 'teren']
POJEDINACNO = ['index.html', 'manifest.webmanifest']
PRESKOCI = {'paket.json', 'LICENSE.txt'}


def ikone():
    from PIL import Image, ImageDraw
    cilj = KOREN / 'ikone'
    cilj.mkdir(exist_ok=True)
    papir, plan = (251, 250, 246), (194, 89, 12)

    def crtaj(n, ime, ivica):
        # prsten iz znaka mape; „maska“ ostavlja siru ivicu jer telefon sece uglove ikone
        v = n * 4
        s = Image.new('RGB', (v, v), papir)
        c = ImageDraw.Draw(s)
        r, d = v * (0.5 - ivica), v * 0.105
        c.ellipse([v / 2 - r, v / 2 - r, v / 2 + r, v / 2 + r], outline=plan, width=round(d))
        s.resize((n, n), Image.LANCZOS).save(cilj / ime, optimize=True)

    crtaj(180, 'ikona-180.png', 0.20)
    crtaj(192, 'ikona-192.png', 0.16)
    crtaj(512, 'ikona-512.png', 0.16)
    crtaj(512, 'ikona-maska-512.png', 0.26)
    print('ikone: 4 fajla u ikone/')


def main():
    if '--ikone' in sys.argv:
        ikone()
    fajlovi = []
    for ime in POJEDINACNO:
        fajlovi.append([ime, (KOREN / ime).stat().st_size])
    for f in FOLDERI:
        for p in sorted((KOREN / f).rglob('*')):
            if p.is_file() and p.name not in PRESKOCI and not p.name.startswith('.'):
                fajlovi.append([p.relative_to(KOREN).as_posix(), p.stat().st_size])
    ukupno = sum(n for _, n in fajlovi)
    paket = {'izgradjeno': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'fajlova': len(fajlovi), 'bajtova': ukupno, 'fajlovi': fajlovi}
    (KOREN / 'data' / 'paket.json').write_text(json.dumps(paket, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8', newline='\n')
    print(f'paket: {len(fajlovi)} fajlova, {ukupno / 1048576:.1f} MB')


if __name__ == '__main__':
    main()
