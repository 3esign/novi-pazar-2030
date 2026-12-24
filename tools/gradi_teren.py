# -*- coding: utf-8 -*-
"""Teren mape iz Copernicus DEM GLO-30.

Iz izvornih ploca (COG GeoTIFF, 1 lucna sekunda) pravi tri stvari:
  teren/{z}/{x}/{y}.png        visine u terrarium kodiranju (za 3D teren i sencenje u pregledacu)
  reljef/{z}/{x}/{y}.jpg       podloga: visinske boje + blago sencenje nagiba, bez pravca svetla
  data/horizont/h{n}.png + horizont.json   ugao horizonta po azimutu (za senke po satu)

Izvor (javni skup, bez kljuca): https://copernicus-dem-30m.s3.amazonaws.com/
  Copernicus_DSM_COG_10_N{42,43}_00_E0{19,20,21}_00_DEM/<isto>.tif

Upotreba:  python tools/gradi_teren.py <folder_sa_tif> <koren_repozitorijuma> [--kvant 1.0] [--samo-horizont] [--nw 420] [--skala 0.5] [--az-korak 10]
Zavisnosti: numpy, Pillow, rasterio.
"""
import sys, os, json, math, glob, re, shutil
import numpy as np
from PIL import Image
import rasterio
from rasterio.windows import Window

IZVOR, KOREN = sys.argv[1], sys.argv[2]
def arg(ime, pod): return type(pod)(sys.argv[sys.argv.index(ime) + 1]) if ime in sys.argv else pod
KVANT = arg('--kvant', 1.0)                # korak visine u metrima u plocicama terena
SAMO_HORIZONT = '--samo-horizont' in sys.argv
OKVIR = (20.15, 42.90, 20.80, 43.38)            # zapad, jug, istok, sever
ZMIN, ZMAX = 8, 12                              # z12 = 28 m po pikselu, sto je rezolucija izvora
LON0, LON1, LAT_TOP, LAT_BOT = 19.65, 21.15, 44.0, 42.0   # isecak mozaika (stepeni, centri piksela)

def lon2x(lon, z): return (lon + 180.0) / 360.0 * 2 ** z
def lat2y(lat, z):
    r = math.radians(lat); return (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * 2 ** z
def y2lat(y, z): return np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * np.asarray(y, dtype=np.float64) / 2 ** z))))

# ---------- 1. mozaik izvora ----------
ncol = int(round((LON1 - LON0) * 3600)); nrow = int(round((LAT_TOP - LAT_BOT) * 3600))
M = np.full((nrow, ncol), np.nan, dtype=np.float32)
ploce = []
for f in sorted(glob.glob(os.path.join(IZVOR, 'Copernicus_DSM_COG_10_*_DEM.tif'))):
    m = re.search(r'_N(\d\d)_00_E(\d\d\d)_00_', f); la, lo = int(m.group(1)), int(m.group(2))
    with rasterio.open(f) as d:
        assert d.width == 3600 and d.height == 3600 and str(d.crs) == 'EPSG:4326', f
        # centar kolone c je lo + c/3600; centar reda r je (la+1) - r/3600
        c0 = int(round((lo - LON0) * 3600)); r0 = int(round((LAT_TOP - (la + 1)) * 3600))
        a0, a1 = max(0, -c0), min(3600, ncol - c0); b0, b1 = max(0, -r0), min(3600, nrow - r0)
        if a1 <= a0 or b1 <= b0: continue
        M[r0 + b0:r0 + b1, c0 + a0:c0 + a1] = d.read(1, window=Window(a0, b0, a1 - a0, b1 - b0))
        ploce.append(os.path.basename(f))
assert not np.isnan(M).any(), 'mozaik ima rupe: nedostaje neka ploca'
print('mozaik', M.shape, 'ploca', len(ploce), 'visine', float(M.min()), float(M.max()))

def uzmi(lon, lat):
    """Bilinearno citanje mozaika na razdvojivoj mrezi (lon po kolonama, lat po redovima)."""
    c = np.clip((np.asarray(lon) - LON0) * 3600, 0, ncol - 1.001); r = np.clip((LAT_TOP - np.asarray(lat)) * 3600, 0, nrow - 1.001)
    c0 = np.floor(c).astype(np.int64); r0 = np.floor(r).astype(np.int64); fc = (c - c0).astype(np.float32)[None, :]; fr = (r - r0).astype(np.float32)[:, None]
    A = M[np.ix_(r0, c0)]; B = M[np.ix_(r0, c0 + 1)]; C = M[np.ix_(r0 + 1, c0)]; D = M[np.ix_(r0 + 1, c0 + 1)]
    return (A * (1 - fc) + B * fc) * (1 - fr) + (C * (1 - fc) + D * fc) * fr

# ---------- 2. piramida plocica ----------
def piramida():
  global stat
  def plocice(z):
      x0, x1 = int(lon2x(OKVIR[0], z)), int(lon2x(OKVIR[2], z)); y0, y1 = int(lat2y(OKVIR[3], z)), int(lat2y(OKVIR[1], z))
      return x0, x1, y0, y1
  x0, x1, y0, y1 = plocice(ZMIN); k = 2 ** (ZMAX - ZMIN)
  X0, Y0 = x0 * k, y0 * k; NX, NY = (x1 - x0 + 1) * k, (y1 - y0 + 1) * k       # obuhvat najnizeg zuma u plocicama najviseg
  lon = (X0 + (np.arange(NX * 256) + 0.5) / 256) / 2 ** ZMAX * 360 - 180
  lat = y2lat(Y0 + (np.arange(NY * 256) + 0.5) / 256, ZMAX)
  H = np.empty((NY * 256, NX * 256), dtype=np.float32)
  for a in range(0, NY * 256, 1024): H[a:a + 1024] = uzmi(lon, lat[a:a + 1024])
  nivoi = {ZMAX: (H, X0, Y0)}
  for z in range(ZMAX - 1, ZMIN - 1, -1):
      P, px, py = nivoi[z + 1]; nivoi[z] = (P.reshape(P.shape[0] // 2, 2, P.shape[1] // 2, 2).mean(axis=(1, 3)), px // 2, py // 2)

  RAMPA = [(350, (205, 221, 196)), (500, (222, 229, 201)), (700, (236, 233, 204)), (900, (233, 220, 186)),
           (1150, (222, 203, 170)), (1400, (208, 187, 160)), (1650, (214, 203, 190)), (1900, (236, 233, 228))]
  def podloga(h, px_m):
      xs = [r[0] for r in RAMPA]; rgb = np.stack([np.interp(h, xs, [r[1][i] for r in RAMPA]) for i in range(3)], axis=-1)
      gy, gx = np.gradient(h.astype(np.float64), px_m); nag = np.arctan(np.hypot(gx, gy))
      return np.clip(rgb * (0.86 + 0.14 * np.cos(np.minimum(nag * 1.5, math.pi / 2)))[..., None], 0, 255).astype(np.uint8)

  for d in ('teren', 'reljef'):
      p = os.path.join(KOREN, d)
      if os.path.isdir(p): shutil.rmtree(p)
  for z in range(ZMIN, ZMAX + 1):
      P, px, py = nivoi[z]; x0, x1, y0, y1 = plocice(z)
      lat_s = float(y2lat((y0 + y1 + 1) / 2, z)); px_m = 156543.03392 * math.cos(math.radians(lat_s)) / 2 ** z
      v = np.round(P.astype(np.float64) / KVANT) * KVANT + 32768.0
      T = np.stack([np.floor(v / 256), np.floor(v) % 256, np.floor((v - np.floor(v)) * 256)], axis=-1).astype(np.uint8)
      B = podloga(P, px_m); n = bt = bj = 0
      for x in range(x0, x1 + 1):
          for y in range(y0, y1 + 1):
              i, j = (x - px) * 256, (y - py) * 256
              for dd, arr, ext, kw in (('teren', T, 'png', dict(optimize=True)), ('reljef', B, 'jpg', dict(quality=84, optimize=True))):
                  f = os.path.join(KOREN, dd, str(z), str(x)); os.makedirs(f, exist_ok=True); f = os.path.join(f, f'{y}.{ext}')
                  Image.fromarray(arr[j:j + 256, i:i + 256]).save(f, **kw)
                  if ext == 'png': bt += os.path.getsize(f)
                  else: bj += os.path.getsize(f)
              n += 1
      sub = P[(y0 - py) * 256:(y1 + 1 - py) * 256, (x0 - px) * 256:(x1 + 1 - px) * 256]
      stat[z] = dict(plocica=n, teren_bajtova=bt, reljef_bajtova=bj, px_m=round(px_m, 1), h_min=round(float(sub.min()), 1), h_max=round(float(sub.max()), 1))
      print(z, stat[z])

stat = {}
if not SAMO_HORIZONT: piramida()

# ---------- 3. horizont po azimutu ----------
# Mreza: kolone linearne po duzini, redovi linearni po Merkatoru (da slika legne na mapu bez krivljenja).
NW, RUB_KM = arg('--nw', 420), 25.0
lat_c = (OKVIR[1] + OKVIR[3]) / 2; korak_m = (OKVIR[2] - OKVIR[0]) / NW * math.cos(math.radians(lat_c)) * 111320.0
my = lambda la: math.log(math.tan(math.pi / 4 + math.radians(la) / 2))
NH = int(round((my(OKVIR[3]) - my(OKVIR[1])) / (math.radians(OKVIR[2] - OKVIR[0]) / NW)))
rub = int(math.ceil(RUB_KM * 1000 / korak_m))
dlon = (OKVIR[2] - OKVIR[0]) / NW; dmy = (my(OKVIR[3]) - my(OKVIR[1])) / NH
lon_h = OKVIR[0] + (np.arange(-rub, NW + rub) + 0.5) * dlon
lat_h = np.degrees(2 * np.arctan(np.exp(my(OKVIR[3]) - (np.arange(-rub, NH + rub) + 0.5) * dmy)) - math.pi / 2)
# izvor za horizont: mozaik ublazen na ~90 m (prosek 3x3 pre citanja), da se ne hvata sum pojedinacnog piksela
K = np.pad(M, 1, mode='edge'); Mg = sum(K[i:i + nrow, j:j + ncol] for i in range(3) for j in range(3)) / 9.0
M_orig, M = M, Mg.astype(np.float32); E = uzmi(lon_h, lat_h).astype(np.float32); M = M_orig
h0 = E[rub:rub + NH, rub:rub + NW] + 2.0                     # posmatrac 2 m iznad tla
AZK = arg('--az-korak', 10.0); AZ = [52.5 + AZK * i for i in range(3 * int(math.ceil((307.5 - 52.5) / AZK / 3 + 1e-9)) )]
while AZ[-1] < 307.5: AZ += [AZ[-1] + AZK * (i + 1) for i in range(3)]
koraci = list(range(1, 31)); s = 30.0
while s * 1.06 < rub: s *= 1.06; koraci.append(int(round(s)))
koraci = sorted(set(koraci)); R_Z = 6371000.0 / (1 - 0.13)     # zakrivljenost Zemlje uz standardnu refrakciju
slojevi = []
for az in AZ:
    sa, ca = math.sin(math.radians(az)), math.cos(math.radians(az)); tg = np.full((NH, NW), -1.0, dtype=np.float32)
    for st in koraci:
        ox, oy = int(round(st * sa)), int(round(-st * ca)); d = math.hypot(ox, oy) * korak_m
        if d == 0: continue
        uz = E[rub + oy:rub + oy + NH, rub + ox:rub + ox + NW]
        np.maximum(tg, (uz - d * d / (2 * R_Z) - h0) / d, out=tg)
    slojevi.append(np.degrees(np.arctan(tg)))
SKALA = arg('--skala', 0.5)                                  # stepeni po jedinici bajta
hd = os.path.join(KOREN, 'data', 'horizont'); shutil.rmtree(hd, ignore_errors=True); os.makedirs(hd)
bh = 0
for n in range(0, len(AZ), 3):
    rgb = np.stack([np.clip(np.round(slojevi[n + i] / SKALA), 0, 255).astype(np.uint8) for i in range(3)], axis=-1)
    f = os.path.join(hd, f'h{n // 3:02d}.png'); Image.fromarray(rgb).save(f, optimize=True); bh += os.path.getsize(f)
jug = slojevi[min(range(len(AZ)), key=lambda i: abs(AZ[i] - 180.0))]
meta = dict(izvor='Copernicus DEM GLO-30', okvir=list(OKVIR), sirina=NW, visina=NH, korak_m=round(korak_m, 1), azimuti=AZ, po_slici=3, skala_step=SKALA,
            redovi='linearni po Merkatoru', domet_km=RUB_KM, posmatrac_m=2.0, slika=[f'h{i:02d}.png' for i in range(len(AZ) // 3)],
            napomena='Ugao horizonta u stepenima = bajt * skala_step. Kanali R,G,B su tri uzastopna azimuta. Racunato na stvarnim visinama, bez uvelicanja.')
json.dump(meta, open(os.path.join(hd, 'horizont.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('horizont', NW, NH, 'korak_m', round(korak_m, 1), 'rub_px', rub, 'koraka', len(koraci), 'bajtova', bh,
      'prosek ka jugu', round(float(jug.mean()), 2), 'max', round(float(max(s.max() for s in slojevi)), 1))
tj = os.path.join(KOREN, 'data', 'teren.json')
if SAMO_HORIZONT and os.path.exists(tj): stat = json.load(open(tj, encoding='utf-8'))['po_zumu']
json.dump(dict(izvor='Copernicus DEM GLO-30 (COG, 1 lucna sekunda)', ploce=ploce, kvant_m=KVANT, zum=[ZMIN, ZMAX], po_zumu=stat,
               horizont=dict(sirina=NW, visina=NH, korak_m=round(korak_m, 1), azimuta=len(AZ), skala_step=SKALA, bajtova=bh)),
          open(tj, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
