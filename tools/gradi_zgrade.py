# -*- coding: utf-8 -*-
"""Zgrade (2,5D) i ulice iz OpenStreetMap-a u zbijenom obliku za pregledac.

Ulaz su dva odgovora Overpass API-ja (out geom tags) za okvir mape:
  zgrade: way["building"] i relation["building"]["type"="multipolygon"]
  ulice:  way["highway"~"tertiary|unclassified|residential|living_street|pedestrian|*_link"]
Izlaz:
  data/zgrade.json  {h:[visina m], s:[1 = visina iz OSM oznake, 0 = pretpostavka], g:[[x0,y0,dx,dy,...]]}
  data/ulice.json   {k:[klasa], i:[indeks imena ili -1], imena:[...], g:[[x0,y0,dx,dy,...]]}
Koordinate su celi brojevi: stepeni * 1e6, prva tacka apsolutno, ostale kao razlika od prethodne.

Upotreba: python tools/gradi_zgrade.py <osm_zgrade.json> <osm_ulice.json> <koren_repozitorijuma>
"""
import sys, os, json, math, collections

ZG, UL, KOREN = sys.argv[1], sys.argv[2], sys.argv[3]
OKVIR = (20.15, 42.90, 20.80, 43.38)
SPRAT_M = 3.0
# Pretpostavljena visina kad OSM ne navodi spratnost ni visinu (metri). To je crtacka pretpostavka, ne podatak.
PODRAZ = {'apartments': 15, 'residential': 7, 'house': 6, 'detached': 6, 'semidetached_house': 6, 'terrace': 6, 'yes': 6,
          'mosque': 10, 'church': 10, 'cathedral': 14, 'chapel': 6, 'religious': 9, 'school': 9, 'university': 12, 'college': 10, 'kindergarten': 5,
          'hospital': 12, 'public': 9, 'civic': 9, 'government': 10, 'office': 12, 'commercial': 9, 'retail': 6, 'supermarket': 6, 'hotel': 14,
          'industrial': 8, 'warehouse': 7, 'manufacture': 8, 'garage': 3, 'garages': 3, 'shed': 3, 'hut': 3, 'roof': 4, 'barn': 5, 'farm_auxiliary': 4,
          'service': 4, 'kiosk': 3, 'ruins': 3, 'construction': 6, 'stadium': 10, 'sports_hall': 10, 'transformer_tower': 5}

CIR = dict(zip('абвгдђежзијклљмнњопрстћуфхцчџшАБВГДЂЕЖЗИЈКЛЉМНЊОПРСТЋУФХЦЧЏШ',
               ['a', 'b', 'v', 'g', 'd', 'đ', 'e', 'ž', 'z', 'i', 'j', 'k', 'l', 'lj', 'm', 'n', 'nj', 'o', 'p', 'r', 's', 't', 'ć', 'u', 'f', 'h', 'c', 'č', 'dž', 'š',
                'A', 'B', 'V', 'G', 'D', 'Đ', 'E', 'Ž', 'Z', 'I', 'J', 'K', 'L', 'Lj', 'M', 'N', 'Nj', 'O', 'P', 'R', 'S', 'T', 'Ć', 'U', 'F', 'H', 'C', 'Č', 'Dž', 'Š']))
def lat(t): return ''.join(CIR.get(c, c) for c in t)

def broj(t):
    try: return float(str(t).replace(',', '.').split()[0].rstrip('m'))
    except Exception: return None

def zbij(tacke):
    o = []; px = py = 0
    for k, (x, y) in enumerate(tacke):
        xi, yi = int(round(x * 1e6)), int(round(y * 1e6))
        if k and xi == px and yi == py: continue
        o += [xi - px, yi - py] if k else [xi, yi]; px, py = xi, yi
    return o

def unutra(tacke): return any(OKVIR[0] <= x <= OKVIR[2] and OKVIR[1] <= y <= OKVIR[3] for x, y in tacke)

# ---------- zgrade ----------
d = json.load(open(ZG, encoding='utf-8'))
h, s, g, sred = [], [], [], []
vrste = collections.Counter(); izvor_vis = collections.Counter()
for e in d['elements']:
    t = e.get('tags', {})
    if e['type'] == 'way': prstenovi = [[(p['lon'], p['lat']) for p in e.get('geometry', [])]]
    else: prstenovi = [[(p['lon'], p['lat']) for p in m.get('geometry', [])] for m in e.get('members', []) if m.get('role') == 'outer' and m.get('type') == 'way']
    for pr in prstenovi:
        if len(pr) < 4 or pr[0] != pr[-1] or not unutra(pr): continue
        vis = broj(t.get('height')); nivoa = broj(t.get('building:levels'))
        if vis and 2 <= vis <= 120: v, zn = vis, 1; izvor_vis['height'] += 1
        elif nivoa and 1 <= nivoa <= 30: v, zn = nivoa * SPRAT_M + 1.0, 1; izvor_vis['building:levels'] += 1
        else: v, zn = PODRAZ.get(t.get('building', 'yes'), 6), 0; izvor_vis['pretpostavka'] += 1
        vrste[t.get('building', 'yes')] += 1
        h.append(int(round(v))); s.append(zn); g.append(zbij(pr[:-1]))
        sred.append((sum(p[0] for p in pr[:-1]) / (len(pr) - 1), sum(p[1] for p in pr[:-1]) / (len(pr) - 1)))
osm_baza = d.get('osm3s', {}).get('timestamp_osm_base', '')
json.dump(dict(izvor='OpenStreetMap, building=*', osm_baza=osm_baza, mnozilac=1e6, sprat_m=SPRAT_M, n=len(g), h=h, s=s, g=g),
          open(os.path.join(KOREN, 'data', 'zgrade.json'), 'w', encoding='utf-8'), separators=(',', ':'))

# ---------- pokrivenost po naseljima ----------
nas = json.load(open(os.path.join(KOREN, 'data', 'naselja.geojson'), encoding='utf-8'))['features']
R = 700.0; red = []
for f in nas:
    x0, y0 = f['geometry']['coordinates']; kx = math.cos(math.radians(y0)) * 111320.0
    n = sum(1 for (x, y) in sred if abs(y - y0) * 110950.0 < R and abs(x - x0) * kx < R and math.hypot((x - x0) * kx, (y - y0) * 110950.0) < R)
    red.append(dict(naziv=f['properties']['naziv'], st2011=f['properties'].get('st2011'), zgrada_u_700m=n))
bez = [r for r in red if r['zgrada_u_700m'] == 0]; malo = [r for r in red if 0 < r['zgrada_u_700m'] < 10]

# ---------- ulice ----------
u = json.load(open(UL, encoding='utf-8'))
KL = {'tertiary': 't', 'tertiary_link': 't', 'primary_link': 't', 'secondary_link': 't', 'trunk_link': 't', 'unclassified': 'u', 'residential': 'r', 'living_street': 'r', 'pedestrian': 'p'}
imena, idx, k, i, gu = [], {}, [], [], []
for e in u['elements']:
    t = e.get('tags', {}); pr = [(p['lon'], p['lat']) for p in e.get('geometry', [])]
    if len(pr) < 2 or not unutra(pr): continue
    ime = t.get('name:sr-Latn') or lat(t.get('name', '')) or ''
    if ime and ime not in idx: idx[ime] = len(imena); imena.append(ime)
    k.append(KL.get(t.get('highway'), 'u')); i.append(idx[ime] if ime else -1); gu.append(zbij(pr))
json.dump(dict(izvor='OpenStreetMap, highway=*', osm_baza=u.get('osm3s', {}).get('timestamp_osm_base', ''), mnozilac=1e6, n=len(gu), k=k, i=i, imena=imena, g=gu),
          open(os.path.join(KOREN, 'data', 'ulice.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

izv = dict(zgrada=len(g), osm_baza_zgrade=osm_baza, visina_iz=dict(izvor_vis), najcesce_vrste=dict(vrste.most_common(8)),
           naselja=len(red), naselja_bez_zgrade_u_700m=len(bez), naselja_sa_manje_od_10=len(malo),
           stanovnika_2011_u_naseljima_bez_zgrade=sum((r['st2011'] or 0) for r in bez),
           najveca_naselja_bez_zgrade=[(r['naziv'], r['st2011']) for r in sorted(bez, key=lambda r: -(r['st2011'] or 0))[:8]],
           ulica=len(gu), ulica_sa_imenom=sum(1 for x in i if x >= 0), razlicitih_imena=len(imena),
           bajtova=dict(zgrade=os.path.getsize(os.path.join(KOREN, 'data', 'zgrade.json')), ulice=os.path.getsize(os.path.join(KOREN, 'data', 'ulice.json'))))
json.dump(dict(izv, po_naselju=red), open(os.path.join(KOREN, 'data', 'zgrade_pokrivenost.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(json.dumps(izv, ensure_ascii=False, indent=1))
