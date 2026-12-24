# -*- coding: utf-8 -*-
"""Gradi javni izvod podataka za mapu (folder data/) iz radnog popisa.

Upotreba:
    python tools/gradi_podatke.py <folder_sa_radnim_popisom> [--bez-citata]

Radni popis (MAPA_ZAPISI_GEO.jsonl, stanje_delovi/, geo/) nije deo repozitorijuma: u njemu su i izvorni
dokument plana i ceo izvuceni tekst. Ovde ulazi samo izvod: naziv, opis, brojke, rok, kratak citat sa
brojem linije, mesto, preciznost i izvor koordinate, i stanje 2026 sa izvorima.
"""
import sys, os, json, glob, re, math, collections, datetime

ULAZ = sys.argv[1]
BEZ_CITATA = '--bez-citata' in sys.argv
IZLAZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
os.makedirs(IZLAZ, exist_ok=True)
DANAS = datetime.date.today().isoformat()
OKVIR = (20.15, 42.90, 20.80, 43.38)  # zapad, jug, istok, sever: okvir terena

TELEFON = re.compile(r'(?<!\d)(?:\+381|0)[1-9]\d[\s/-]?\d{3}[\s-]?\d{3,4}(?!\d)')
EMAIL = re.compile(r'[\w.+-]+@[\w-]+\.[\w.]+')
uklonjeno = collections.Counter()
def cisti(s):
    """Uklanja kontakt podatke (telefon, e-posta) iz teksta koji ide u javnost."""
    s = s or ''
    for ime, rx in (('telefon', TELEFON), ('eposta', EMAIL)):
        s, n = rx.subn('[uklonjeno]', s); uklonjeno[ime] += n
    return s.strip()

def pisi(ime, obj):
    p = os.path.join(IZLAZ, ime)
    with open(p, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    return os.path.getsize(p)

Z = [json.loads(l) for l in open(os.path.join(ULAZ, 'MAPA_ZAPISI_GEO.jsonl'), encoding='utf-8')]

# ---------- stanje 2026 ----------
PROJ = []; ID2P = {}
for f in sorted(glob.glob(os.path.join(ULAZ, 'stanje_delovi', 'IZLAZ_*.json'))):
    grupa = os.path.basename(f)[6:-5]
    for p in json.load(open(f, encoding='utf-8')):
        i = len(PROJ)
        PROJ.append(dict(i=i, projekat=cisti(p['projekat']), grupa=grupa, status=p['status'], godina=str(p.get('godina') or ''),
                         stanje=cisti(p.get('stanje')), pouzdanost=p.get('pouzdanost') or '', zapisi=p['ids'],
                         izvori=[dict(url=s['url'], datum=str(s.get('datum') or ''), otvoren=bool(s.get('otvoren'))) for s in p.get('izvori', []) if s.get('url')]))
        for x in p['ids']: ID2P[x] = i

# ---------- zapisi ----------
def u_okviru(lon, lat): return OKVIR[0] <= lon <= OKVIR[2] and OKVIR[1] <= lat <= OKVIR[3]
def tacna(prec): return prec == 'objekat'

zapisi, naselja, bez_mesta = [], [], []
van_okvira = 0
for z in Z:
    osnov = dict(id=z['id'], naziv=cisti(z['naziv']), opis=cisti(z['opis']), status=z['status'], tema=z['tema'], modul=str(z['modul']),
                 oblik=z['geometrija'], brojke=cisti(z['brojke']), rok=z['rok'] or '', linija=z['linija'])
    if not BEZ_CITATA:
        osnov['citat'] = cisti(z.get('citat')); osnov['citat_proveren'] = z.get('citat_ok') == 'da'
    if z['id'] in ID2P: osnov['stanje'] = ID2P[z['id']]
    tacke = [t for t in z.get('tacke', []) if t['preciznost'] != 'ceo grad']
    je_naselje = z['id'].startswith('A-') and z['naziv'].startswith('Naselje ') and z['preciznost'] == 'naselje_selo' and str(z['modul']) == '0'
    if je_naselje and tacke:
        t = tacke[0]; m = re.search(r'2002:\s*([\d.]+);\s*2011:\s*([\d.]+)', z['brojke'] or ''); pov = re.search(r'površina\s*([\d,]+)', z['brojke'] or '')
        naselja.append(dict(type='Feature', geometry=dict(type='Point', coordinates=[t['lon'], t['lat']]),
                            properties=dict(id=z['id'], naziv=z['naziv'][8:], st2002=int(m.group(1).replace('.', '')) if m else None,
                                            st2011=int(m.group(2).replace('.', '')) if m else None,
                                            km2=float(pov.group(1).replace(',', '.')) if pov else None, izvor_tacke=t['izvor'], linija=z['linija'])))
        continue
    if not tacke:
        razlog = 'mesto je ceo grad' if z.get('lat') is not None else (z.get('geo_napomena') or 'bez tačke')
        bez_mesta.append(dict(osnov, mesto=z.get('mesto_kanon') or z.get('mesto') or [], razlog=razlog)); continue
    for k, t in enumerate(tacke):
        if not u_okviru(t['lon'], t['lat']): van_okvira += 1
        zapisi.append(dict(type='Feature', geometry=dict(type='Point', coordinates=[round(t['lon'], 6), round(t['lat'], 6)]),
                           properties=dict(osnov, tacka=k, tacaka=len(tacke), mesto=t['mesto'], preciznost=t['preciznost'], tacno=tacna(t['preciznost']),
                                           izvor_tacke=t['izvor'], napomena=z.get('geo_napomena') or '')))

# ---------- linije i granica iz OpenStreetMap-a ----------
def dp(pts, tol):
    if len(pts) < 3: return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]; dmax, idx = 0, 0; den = math.hypot(x2 - x1, y2 - y1)
    for i in range(1, len(pts) - 1):
        x0, y0 = pts[i]
        d = abs((y2 - y1) * x0 - (x2 - x1) * y0 + x2 * y1 - y2 * x1) / den if den else math.hypot(x0 - x1, y0 - y1)
        if d > dmax: dmax, idx = d, i
    if dmax > tol: return dp(pts[:idx + 1], tol)[:-1] + dp(pts[idx:], tol)
    return [pts[0], pts[-1]]
CIR = {'Рашка': 'Raška', 'Јошаница': 'Jošanica', 'Ибар': 'Ibar', 'Студеница': 'Studenica', 'Самоковска река': 'Samokovska reka', 'Годуља': 'Godulja', 'Видрењак': 'Vidrenjak'}
L = json.load(open(os.path.join(ULAZ, 'geo', 'osm_linije.json'), encoding='utf-8'))
linije = []
for e in L['elements']:
    t = e.get('tags', {})
    if e['type'] != 'way' or not e.get('geometry'): continue
    g = dp([(round(p['lon'], 5), round(p['lat'], 5)) for p in e['geometry']], 0.00006)
    if t.get('highway'): vrsta, ime = 'put', (t.get('ref') or '')
    elif t.get('waterway'): vrsta, ime = 'reka', CIR.get(t.get('name', ''), t.get('name', ''))
    elif t.get('railway'): vrsta, ime = 'pruga', ''
    elif t.get('power') in ('line', 'minor_line'): vrsta, ime = 'dalekovod', (t.get('voltage') or '')
    else: continue
    linije.append(dict(type='Feature', geometry=dict(type='LineString', coordinates=[list(p) for p in g]),
                       properties=dict(vrsta=vrsta, ime=ime, klasa=t.get('highway') or t.get('waterway') or t.get('power') or 'rail', izvor='OSM way/%s' % e['id'])))

G = json.load(open(os.path.join(ULAZ, 'geo', 'osm_granice.json'), encoding='utf-8'))
granica = []
for e in G['elements']:
    if e['type'] == 'relation' and e['id'] == 2867383:
        for m in e.get('members', []):
            if m.get('type') == 'way' and m.get('geometry') and m.get('role') in ('outer', ''):
                g = dp([(round(p['lon'], 5), round(p['lat'], 5)) for p in m['geometry']], 0.00008)
                granica.append(dict(type='Feature', geometry=dict(type='LineString', coordinates=[list(p) for p in g]),
                                    properties=dict(naziv='Grad Novi Pazar', izvor='OSM relation/2867383')))

fc = lambda f: dict(type='FeatureCollection', features=f)
vel = dict(zapisi=pisi('zapisi.geojson', fc(zapisi)), naselja=pisi('naselja.geojson', fc(naselja)), linije=pisi('linije.geojson', fc(linije)),
           granica=pisi('granica.geojson', fc(granica)), stanje=pisi('stanje_2026.json', PROJ), bez_mesta=pisi('bez_mesta.json', bez_mesta))

br = collections.Counter
na_mapi = {f['properties']['id'] for f in zapisi}
meta = dict(
    izgradjeno=DANAS, okvir=list(OKVIR), sa_citatima=not BEZ_CITATA,
    popis=dict(zapisa=len(Z), po_statusu=dict(br(z['status'] for z in Z)), razlicitih_mesta=len({m for z in Z for m in (z.get('mesto_kanon') or [])}),
               planirano_sa_rokom=sum(1 for z in Z if z['status'] == 'planirano' and z['rok']),
               citati=dict(na_liniji=sum(1 for z in Z if z.get('citat_ok') == 'da'), na_drugoj_liniji=sum(1 for z in Z if str(z.get('citat_ok')).startswith('pomereno')),
                           razlika_u_slovu=sum(1 for z in Z if z.get('citat_ok') == 'ne'))),
    mapa=dict(stavki=len(na_mapi), tacaka=len(zapisi), naselja=len(naselja), po_statusu=dict(br(z['status'] for z in Z if z['id'] in na_mapi)),
              tacna_lokacija_objekta=len({f['properties']['id'] for f in zapisi if f['properties']['tacno']}),
              po_preciznosti_tacke=dict(br(f['properties']['preciznost'] for f in zapisi)), tacaka_van_okvira_terena=van_okvira,
              linija=dict(br(f['properties']['vrsta'] for f in linije)), delova_granice=len(granica)),
    bez_tacke=dict(zapisa=len(bez_mesta), po_razlogu=dict(br(b['razlog'] for b in bez_mesta)), po_statusu=dict(br(b['status'] for b in bez_mesta))),
    stanje_2026=dict(projekata=len(PROJ), zapisa=len(ID2P), po_statusu=dict(br(p['status'] for p in PROJ)), izvora=sum(len(p['izvori']) for p in PROJ),
                     otvorenih=sum(1 for p in PROJ for s in p['izvori'] if s['otvoren']), provereno='2026-12-24'),
    uklonjeno_iz_teksta=dict(uklonjeno), velicine_bajtova=vel)
pisi('META.json', meta)
assert len(na_mapi) + len(naselja) + len(bez_mesta) == len(Z), 'zbir se ne slaze sa popisom'
print(json.dumps(meta, ensure_ascii=False, indent=1))
