# -*- coding: utf-8 -*-
"""Scenario: emisije kotlarnica javnih ustanova pre i posle prelaska na prirodni gas.

Ulaz:  tabela utrosenih energenata korisnika budzetskih sredstava 2015-2017 iz plana
       (izvucena parserom u JSON; svaka vrednost nosi broj linije izvucenog teksta).
Izlaz: data/gas.json  (ulazni brojevi, pretpostavke, faktori sa izvorom, rezultat po ustanovi i zbirovi)

Ovo je racun emisija na dimnjaku (masa godisnje), ne model sirenja zagadjenja i ne prognoza kvaliteta vazduha.
Raspon je najniza i najvisa kombinacija pretpostavki, ne statisticki interval.

Upotreba: python tools/gradi_gas.py <kotlarnice_plan.json> <koren_repozitorijuma>
"""
import sys, os, json, re, unicodedata

ULAZ, KOREN = sys.argv[1], sys.argv[2]
GOD = '2017'                                   # polazna godina: poslednja u planu

EMEP = 'EMEP/EEA air pollutant emission inventory guidebook 2023, poglavlje 1.A.4 Small combustion'
IPCC = '2006 IPCC Guidelines, Vol. 2 Energy, Table 1.2 (toplotna moc) i Table 2.4 (CO2)'
# (vrednost, donja, gornja)
# Energija po jedinici goriva, GJ
ENERGIJA = {
    'ugalj': dict(jed='t', gj=(15.4, 11.9, 18.9), izvor=IPCC + ': lignit 11,9 i mrki ugalj (sub-bituminous) 18,9 MJ/kg; sredina 15,4. Plan ne navodi vrstu uglja.', potvrdjeno=True),
    'drva': dict(jed='m3 (plan: „m2 ili m3“)', gj=(7.0, 5.5, 10.0), izvor='Pretpostavka: prostorni metar bukve oko 7 GJ; 5,5 za vlaznije drvo, 10 ako je jedinica puni kubik. Nije potvrdjeno izvorom.', potvrdjeno=False),
    'loz_ulje': dict(jed='l', gj=(0.03698, 0.03478, 0.03962), izvor=IPCC + ': gas/dizel ulje 43,0 (41,4-43,3) MJ/kg; gustina 0,86 (0,84-0,915) kg/l je pretpostavka, izvori se ne slazu.', potvrdjeno=False),
    'mazut_t': dict(jed='t', gj=(40.4, 39.8, 41.7), izvor=IPCC + ': mazut (residual fuel oil) 40,4 (39,8-41,7) MJ/kg. Jedinica u planu nije navedena; tona je procena po ceni.', potvrdjeno=False),
    'pelet': dict(jed='t', gj=(17.0, 16.5, 18.0), izvor='Pretpostavka: drveni pelet 16,5-18 MJ/kg. Nije potvrdjeno izvorom.', potvrdjeno=False),
}
# Faktori emisije, g/GJ ulazne energije
FAKTOR = {
    'ugalj': dict(pm25=(170, 72, 220), pm10=(190, 76, 240), so2=(900, 450, 1000), nox=(160, 150, 200), izvor=EMEP + ', Table 3-20 (ugalj, kotlovi 50 kW-1 MW)'),
    'drva': dict(pm25=(98.5, 38.5, 154), pm10=(100.5, 39.5, 158), so2=(11, 8, 40), nox=(91, 20, 120), izvor=EMEP + ', Table 3-46 (drvo, kotlovi 50 kW-1 MW)'),
    'pelet': dict(pm25=(37, 18, 74), pm10=(38, 19, 76), so2=(11, 8, 40), nox=(91, 20, 120), izvor=EMEP + ', Table 3-48 (drvo, automatski kotao ispod 1 MW)'),
    'loz_ulje': dict(pm25=(3, 0.75, 6), pm10=(3, 0.75, 6), so2=(140, 46, 140), nox=(100, 50, 150), izvor=EMEP + ', Table 3-24 (gasno ulje, kotlovi 50 kW-1 MW); donja granica SO2 za 0,1 % sumpora iz Table 4-1'),
    'mazut_t': dict(pm25=(30, 7.5, 60), pm10=(40, 10, 80), so2=(485, 140, 485), nox=(100, 50, 150), izvor=EMEP + ', Table 3-25 (mazut, kotlovi 1-50 MW); SO2 za 1 % sumpora iz Table 4-1. Stvarni sadrzaj sumpora nije poznat.'),
    'gas': dict(pm25=(0.45, 0.27, 0.63), pm10=(0.45, 0.27, 0.63), so2=(1.4, 0.83, 1.95), nox=(73, 44, 103), izvor=EMEP + ', Table 3-26 (prirodni gas, kotlovi 50 kW-1 MW)'),
}
# Fosilni CO2, kg/GJ. Drvo i pelet: biogeni CO2 se vodi odvojeno i ovde ne ulazi u zbir.
CO2 = {'ugalj': (101.0, 90.9, 115.0), 'loz_ulje': (74.1, 72.6, 74.8), 'mazut_t': (77.4, 75.5, 78.8), 'gas': (56.1, 54.3, 58.3), 'drva': (0, 0, 0), 'pelet': (0, 0, 0)}
# Stepen korisnosti kotla (udeo energije goriva koji postane toplota u zgradi). Pretpostavke, bez izvora.
ETA = {'ugalj': (0.65, 0.55, 0.75), 'drva': (0.60, 0.50, 0.70), 'pelet': (0.85, 0.80, 0.90), 'loz_ulje': (0.85, 0.80, 0.90), 'mazut_t': (0.85, 0.80, 0.90), 'gas': (0.92, 0.88, 0.98)}
ZAG = ('pm25', 'pm10', 'so2', 'nox')

SELA = ['Deževa', 'Mur', 'Lukare', 'Trnava', 'Brđani', 'Rajetiće', 'Leča', 'Odojeviće', 'Dojeviće', 'Požega', 'Sebečevo', 'Sopoćani', 'Baletiće', 'Osaonica',
        'Bele Vode', 'Muhovo', 'Krće', 'Buče', 'Svilanovo', 'Vučiniće']
# Ustanova iz tabele -> naziv mesta u popisu mape (tacan polozaj objekta iz OpenStreetMap-a)
MESTO = {'OŠ "Stefan Nemanja"': 'OŠ Stefan Nemanja', 'OŠ "Bratstvo"': 'OŠ Bratstvo', 'OŠ "Rifat Burdžović Tršo"': 'OŠ „Rifat Burdžović Tršo“', 'OŠ "Desanka Maksimović"': 'OŠ „Desanka Maksimović“',
         'OŠ "Vuk Karadžić"': 'OŠ „Vuk Karadžić“', 'Gimnazija': 'Gimnazija', 'Medicinska škola': 'Medicinska škola', 'Sportsko sajamska ustanova "Pendik"': 'Sportska hala Pendik',
         'Narodna biblioteka "Dosiitej Obradović "': 'Narodna biblioteka Dositej Obradović', 'Predškolska ustanova "Mladost"': 'PU „Mladost“', 'OŠ "Jovan Jovanović Zmaj "': 'OŠ „Jovan Jovanović Zmaj“',
         'Tehnička škola': 'Tehnička škola'}

def sv(t): return re.sub(r'\s+', ' ', unicodedata.normalize('NFC', t)).strip()

zap = json.load(open(os.path.join(KOREN, 'data', 'zapisi.geojson'), encoding='utf-8'))['features']
po_mestu = {}
for f in zap:
    p = f['properties']; po_mestu.setdefault(p['mesto'], (f['geometry']['coordinates'], p['preciznost'], p['izvor_tacke']))
nas = {f['properties']['naziv']: f['geometry']['coordinates'] for f in json.load(open(os.path.join(KOREN, 'data', 'naselja.geojson'), encoding='utf-8'))['features']}
DODATNO = {'Dojeviće': 'Dojeviće'}                         # toponim iz popisa, nije u spisku naselja

d = json.load(open(ULAZ, encoding='utf-8'))
kanon = [u for u in d['korisnici'] if 'Osnovne škole' not in u['grupa'] and 'Javne ustanove' not in u['grupa']]
assert len(kanon) == 71, len(kanon)

def raspon3(a, b):  # proizvod dve trojke (vrednost, donja, gornja)
    return (a[0] * b[0], a[1] * b[1], a[2] * b[2])

red = []
for u in kanon:
    naziv = sv(u['naziv']); g = u.get('godine') or {}
    gorivo = {}; nap = []
    for y in ('2015', '2016', '2017'):
        r = g.get(y) or {}
        gorivo[y] = {k: r.get(k) for k in ('ugalj_t', 'drva_m3', 'loz_ulje_l', 'mazut', 'pelet_t', 'centralno_grejanje_rsd') if r.get(k) not in (None, '')}
        if r.get('linija_godine'): gorivo[y]['linija'] = r['linija_godine']
    b = gorivo.get(GOD, {})
    kol = {}
    if b.get('ugalj_t'): kol['ugalj'] = b['ugalj_t']
    if b.get('drva_m3'): kol['drva'] = b['drva_m3']
    if b.get('loz_ulje_l'): kol['loz_ulje'] = b['loz_ulje_l']
    if b.get('pelet_t'): kol['pelet'] = b['pelet_t']
    if b.get('mazut'):
        if 'toplana' in naziv.lower(): kol['mazut_t'] = b['mazut']; nap.append('Mazut je uzet u tonama: plan ne navodi jedinicu, a cena od 19.000-44.000 RSD po jedinici odgovara toni.')
        else: kol['loz_ulje'] = kol.get('loz_ulje', 0) + b['mazut']; nap.append('Kolona „Mazut“ je uzeta kao lož ulje u litrima: cena od 133-148 RSD po jedinici odgovara litru, ne toni mazuta.')
    nadjena = [(m.start(), s) for s in SELA for m in [re.search(r'(^|[\s"„“-])' + re.escape(s) + r'($|[\s"„“-])', naziv)] if m]
    selo = min(nadjena)[1] if nadjena else None                # isturena odeljenja: selo je prvo ime u nazivu, ne sediste maticne skole
    vrsta = 'toplana' if 'toplana' in naziv.lower() else ('selo' if selo else 'grad')
    tacka = prec = izv = mesto = None
    if naziv in MESTO or sv(u['naziv']) in MESTO:
        mesto = MESTO.get(naziv) or MESTO[sv(u['naziv'])]; tacka, prec, izv = po_mestu[mesto]
    elif selo:
        mesto = selo
        if selo in nas: tacka, prec, izv = nas[selo], 'naselje', 'centar naselja iz OpenStreetMap-a; skola nije locirana'
        elif selo in DODATNO and selo in po_mestu: tacka, prec, izv = po_mestu[selo][0], 'toponim', po_mestu[selo][2] + '; skola nije locirana'
    E = {k: raspon3((v, v, v), ENERGIJA[k]['gj']) for k, v in kol.items()}                 # GJ goriva
    pre = {z: [0.0, 0.0, 0.0] for z in ZAG + ('co2',)}; posle = {z: [0.0, 0.0, 0.0] for z in ZAG + ('co2',)}
    korisna = [0.0, 0.0, 0.0]; egas = [0.0, 0.0, 0.0]; biogeni = 0.0
    pre_f = {z: [0.0, 0.0] for z in ZAG + ('co2',)}; egas_f = [0.0, 0.0]   # ista kolicina i toplotna moc, menjaju se samo faktori i stepen korisnosti
    for k, e in E.items():
        for z in ZAG:
            for i in range(3): pre[z][i] += e[i] * FAKTOR[k][z][i] / 1000.0          # kg
        for i in range(3): pre['co2'][i] += e[i] * CO2[k][i] / 1000.0                 # t
        for j in (0, 1):
            for z in ZAG: pre_f[z][j] += e[0] * FAKTOR[k][z][j + 1] / 1000.0
            pre_f['co2'][j] += e[0] * CO2[k][j + 1] / 1000.0
        egas_f[0] += e[0] * ETA[k][1] / ETA['gas'][2]; egas_f[1] += e[0] * ETA[k][2] / ETA['gas'][1]
        if k in ('drva', 'pelet'): biogeni += e[0] * 112.0 / 1000.0
        ko = (e[0] * ETA[k][0], e[1] * ETA[k][1], e[2] * ETA[k][2])
        eg = (ko[0] / ETA['gas'][0], ko[1] / ETA['gas'][2], ko[2] / ETA['gas'][1])
        for i in range(3): korisna[i] += ko[i]; egas[i] += eg[i]
    for z in ZAG:
        for i in range(3): posle[z][i] = egas[i] * FAKTOR['gas'][z][i] / 1000.0
    for i in range(3): posle['co2'][i] = egas[i] * CO2['gas'][i] / 1000.0
    if u.get('problem'): nap.append('U tabeli plana nema redova po godinama za ovog korisnika.')
    if gorivo.get(GOD, {}).get('centralno_grejanje_rsd') and not kol: nap.append('Greje se daljinski (plaća centralno grejanje); nema sopstvenog goriva u tabeli.')
    if vrsta == 'toplana': nap.append('Gradska toplana je od oktobra 2022. na biomasi sa gasnim kotlovima u rezervi (vidi stanje 2026), pa brojevi iz 2017. vise ne opisuju njen rad. Kotlovi su verovatno veci od 1 MW; za ugalj je ipak uzet faktor za 50 kW-1 MW.')
    red.append(dict(naziv=naziv, rb=u.get('rb'), linija=u['linija'], vrsta=vrsta, mesto=mesto, tacka=tacka, preciznost=prec, izvor_tacke=izv, gorivo=gorivo,
                    kolicina={k: v for k, v in kol.items()}, energija_gj=[round(sum(e[i] for e in E.values()), 1) for i in range(3)], korisna_gj=[round(x, 1) for x in korisna],
                    gas_gj=[round(x, 1) for x in egas], pre={z: [round(x, 2) for x in v] for z, v in pre.items()}, posle={z: [round(x, 2) for x in v] for z, v in posle.items()},
                    biogeni_co2_t=round(biogeni, 1), napomene=nap, _pre_f=pre_f, _egas_f=egas_f))

def zbir(filt, polje):
    o = {z: [0.0, 0.0, 0.0] for z in ZAG + ('co2',)}
    for r in red:
        if filt(r):
            for z in o:
                for i in range(3): o[z][i] += r[polje][z][i]
    return {z: [round(x, 1) for x in v] for z, v in o.items()}
def kolicine(filt):
    o = {}
    for r in red:
        if filt(r):
            for k, v in r['kolicina'].items(): o[k] = round(o.get(k, 0) + v, 2)
    return o
ima = lambda r: bool(r['kolicina'])
grupe = {}
for ime, f in (('grad', lambda r: r['vrsta'] == 'grad' and ima(r)), ('selo', lambda r: r['vrsta'] == 'selo' and ima(r)), ('toplana', lambda r: r['vrsta'] == 'toplana' and ima(r))):
    grupe[ime] = dict(ustanova=sum(1 for r in red if f(r)), sa_tackom=sum(1 for r in red if f(r) and r['tacka']), kolicina=kolicine(f), pre=zbir(f, 'pre'), posle_gas=zbir(f, 'posle'),
                      gas_mwh=[round(sum(r['gas_gj'][i] for r in red if f(r)) / 3.6) for i in range(3)])
# smanjenje u gradu: sredisnja vrednost i najmanje/najvece po kombinacijama granica
def smanjenje(g, f):
    # Raspon smanjenja: kolicina goriva i toplotna moc su iste pre i posle, pa se menjaju samo faktori emisije i stepeni korisnosti.
    o = {}; rr = [r for r in red if f(r)]
    for z in ZAG + ('co2',):
        p0, q0 = g['pre'][z][0], g['posle_gas'][z][0]
        fg = FAKTOR['gas'][z] if z != 'co2' else CO2['gas']
        p_lo = sum(r['_pre_f'][z][0] for r in rr); p_hi = sum(r['_pre_f'][z][1] for r in rr)
        q_lo = sum(r['_egas_f'][0] for r in rr) * fg[1] / 1000.0; q_hi = sum(r['_egas_f'][1] for r in rr) * fg[2] / 1000.0
        o[z] = [round(100 * (1 - q0 / p0), 1) if p0 else None, round(100 * (1 - q_hi / p_lo), 1) if p_lo else None, round(100 * (1 - q_lo / p_hi), 1) if p_hi else None]
    return o
FILT = dict(grad=lambda r: r['vrsta'] == 'grad' and ima(r), selo=lambda r: r['vrsta'] == 'selo' and ima(r), toplana=lambda r: r['vrsta'] == 'toplana' and ima(r))
for ime, g in grupe.items(): g['smanjenje_pct'] = smanjenje(g, FILT[ime])
for r in red: r.pop('_pre_f'); r.pop('_egas_f')

izlaz = dict(
    pitanje='Šta se menja na dimnjacima javnih ustanova ako gradske kotlarnice pređu sa uglja, drva i lož ulja na prirodni gas?',
    polazna_godina=int(GOD), izgradjeno='2026-12-24',
    podaci='Tabela utrošenih energenata korisnika budžetskih sredstava 2015-2017 iz plana (linije 35500-39200 izvučenog teksta): 71 unos, 53 korisnika po rednom broju.',
    metod='Količina goriva × toplotna moć × faktor emisije. Posle: ista korisna toplota iz gasnog kotla (energija goriva × stepen korisnosti starog kotla / stepen korisnosti gasnog).',
    raspon='Najniža i najviša kombinacija toplotne moći, faktora emisije (granice 95 % iz priručnika) i stepena korisnosti. To je okvir, ne statistički interval.',
    sta_nije=['Nije model širenja zagađenja: ne govori koliko će mikrograma po kubnom metru biti u vazduhu.', 'Ne obuhvata domaćinstva, privredu ni saobraćaj; plan za njih ne daje potrošnju goriva.',
              'Nije prognoza: plan ne kaže koje ustanove i kada prelaze na gas. Seoske škole su ostavljene na sadašnjem gorivu jer je gasna mreža planirana za grad.',
              'Potrošnja je iz 2017; deo ustanova je u međuvremenu možda promenio gorivo.'],
    pravilo_grad='Ustanova bez imena sela u nazivu vodi se kao gradska i u scenariju prelazi na gas. Ustanove sa imenom sela ostaju na sadašnjem gorivu.',
    energija=ENERGIJA, faktori=FAKTOR, co2_kg_po_gj=CO2, stepen_korisnosti=ETA, stepen_korisnosti_napomena='Pretpostavke bez izvora; menjaju rezultat „posle“ srazmerno.',
    izvori=[dict(naziv=EMEP, url='https://www.eea.europa.eu/en/analysis/publications/emep-eea-guidebook-2023/part-b-sectoral-guidance-chapters/1-energy/1-a-combustion/1-a-4-small-combustion-2023', pristup='2026-12-24'),
            dict(naziv=IPCC + ' (čitano iz arhivske kopije; zvanični sajt je odbijao zahteve)', url='https://www.ipcc-nggip.iges.or.jp/public/2006gl/vol2.html', pristup='2026-12-24')],
    plan_kaze=[dict(linija=5885, citat='Ukupan broj kotlova na fosilna goriva u javim zgradama je 23'), dict(linija=5887, citat='Broj objekata u javnoj svojini koji koriste fosilna goriva smanjiti na 0'),
               dict(linija=6257, citat='Uvođenje gasa iz šireg okruženja kao neophodan energent za toplifikaciju naselja,'), dict(linija=15338, citat='Najčešće zagađujuće materije su ugljenmonoksid,sumpor dioksid, azotovi oksidi i čađ.')],
    zbirna_tabela_napomena='Zbirna tabela plana za 2017. navodi 2.080,05 t uglja; zbir redova daje više, jer zbirna izostavlja ćelije zapisane sa tačkom kao decimalnim znakom.',
    grupe=grupe, bez_goriva=sum(1 for r in red if not ima(r)), ustanove=red)
json.dump(izlaz, open(os.path.join(KOREN, 'data', 'gas.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
for k, v in grupe.items(): print(k, json.dumps(v, ensure_ascii=False))
print('bez goriva u tabeli:', izlaz['bez_goriva'], '| bajtova', os.path.getsize(os.path.join(KOREN, 'data', 'gas.json')))
for r in red:
    if ima(r): print(f"{r['vrsta']:8}{r['naziv'][:46]:48}{str(r['kolicina']):60} PM2.5 {r['pre']['pm25'][0]:>9} -> {r['posle']['pm25'][0]:>6}  tacka {'da' if r['tacka'] else 'NE'} {r['preciznost'] or ''}")
