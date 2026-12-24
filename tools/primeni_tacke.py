# -*- coding: utf-8 -*-
"""Prima fajlove iz rezima „Postavi tacku“ i pravi data/tacke_rucne.geojson, koji mapa ucitava pri otvaranju.

Svaki ulazni fajl je GeoJSON koji je neko preuzeo dugmetom „Preuzmi fajl“ (tacke_<ime>_<datum>.geojson).
Skripta nista ne prihvata naslepo:
  - tacka mora biti u okviru mape i vezana za mesto koje stvarno ceka tacku (data/bez_mesta.json);
  - ako dvoje ljudi postave isto mesto na vise od PRAG_M metara razlike, mesto se NE prihvata i ide u izvestaj;
  - ako se slazu, uzima se srednja tacka i navode se oba imena.

Upotreba: python tools/primeni_tacke.py <koren_repozitorijuma> <fajl.geojson> [<fajl2.geojson> ...] [--probno]
"""
import sys, os, json, math

PRAG_M = 150.0
OKVIR = (20.15, 42.90, 20.80, 43.38)
RAZLOG = 'mesto nije nadjeno u OSM ni u GeoNames'

argv = [a for a in sys.argv[1:] if not a.startswith('--')]; PROBNO = '--probno' in sys.argv
if len(argv) < 2: print(__doc__); sys.exit(2)
KOREN, fajlovi = argv[0], argv[1:]

bez = json.load(open(os.path.join(KOREN, 'data', 'bez_mesta.json'), encoding='utf-8'))
ceka = {}
for q in bez:
    if q.get('razlog') == RAZLOG: ceka.setdefault(' / '.join(q.get('mesto') or []), []).append(q['id'])

def razdaljina(a, b):
    kx = math.cos(math.radians((a[1] + b[1]) / 2)) * 111320.0
    return math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * 110950.0)

po_mestu, odbijeno = {}, []
for f in fajlovi:
    try: d = json.load(open(f, encoding='utf-8'))
    except Exception as e: odbijeno.append((f, '-', 'fajl se ne cita: %s' % e)); continue
    if d.get('type') != 'FeatureCollection': odbijeno.append((f, '-', 'nije FeatureCollection')); continue
    for ft in d.get('features', []):
        p = ft.get('properties') or {}; c = (ft.get('geometry') or {}).get('coordinates') or []; k = p.get('kljuc')
        if k not in ceka: odbijeno.append((f, k, 'mesto ne ceka tacku (nepoznat kljuc)')); continue
        if len(c) < 2 or not (OKVIR[0] <= c[0] <= OKVIR[2] and OKVIR[1] <= c[1] <= OKVIR[3]): odbijeno.append((f, k, 'tacka je van okvira mape')); continue
        if not (p.get('postavio') or '').strip(): odbijeno.append((f, k, 'nema imena onoga ko je postavio')); continue
        po_mestu.setdefault(k, []).append(dict(c=(float(c[0]), float(c[1])), postavio=p['postavio'].strip(), vreme=p.get('vreme') or '', preciznost='objekat' if p.get('preciznost') == 'objekat' else 'priblizno',
                                               napomena=p.get('napomena') or '', fajl=os.path.basename(f)))

prihvaceno, sukobi = [], []
for k, lista in sorted(po_mestu.items()):
    # od iste osobe vazi poslednja tacka
    posl = {}
    for t in sorted(lista, key=lambda t: t['vreme']): posl[t['postavio']] = t
    lista = list(posl.values())
    najdalje = max((razdaljina(a['c'], b['c']) for a in lista for b in lista), default=0.0)
    if najdalje > PRAG_M:
        sukobi.append((k, round(najdalje), [(t['postavio'], t['c']) for t in lista])); continue
    lon = sum(t['c'][0] for t in lista) / len(lista); lat = sum(t['c'][1] for t in lista) / len(lista)
    prihvaceno.append(dict(type='Feature', geometry=dict(type='Point', coordinates=[round(lon, 6), round(lat, 6)]),
                           properties=dict(kljuc=k, mesto=k.split(' / '), zapisi=ceka[k], postavio=', '.join(sorted(t['postavio'] for t in lista)), vreme=max(t['vreme'] for t in lista),
                                           preciznost='objekat' if all(t['preciznost'] == 'objekat' for t in lista) else 'priblizno',
                                           napomena=' | '.join(t['napomena'] for t in lista if t['napomena']), potvrda=len(lista), razmak_m=round(najdalje))))

izlaz = dict(type='FeatureCollection', np2030=dict(vrsta='rucne-tacke', verzija=1, prag_slaganja_m=PRAG_M, ulaznih_fajlova=len(fajlovi),
                                                    napomena='Prihvacene rucno postavljene tacke. Pravi ga tools/primeni_tacke.py.'), features=prihvaceno)
print('mesta koja cekaju tacku:', len(ceka), '| prihvaceno mesta:', len(prihvaceno), '| zapisa koji dobijaju tacku:', sum(len(f['properties']['zapisi']) for f in prihvaceno),
      '| sukoba:', len(sukobi), '| odbijeno:', len(odbijeno))
for k, m, ko in sukobi: print('  SUKOB', k, m, 'm', ko)
for f, k, zasto in odbijeno: print('  ODBIJENO', os.path.basename(f), k, '-', zasto)
if not PROBNO:
    with open(os.path.join(KOREN, 'data', 'tacke_rucne.geojson'), 'w', encoding='utf-8', newline='\n') as o: json.dump(izlaz, o, ensure_ascii=False, indent=1); o.write('\n')
    print('upisano: data/tacke_rucne.geojson')
else: print('probno: nista nije upisano')
