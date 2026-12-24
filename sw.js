// Servisni radnik: mapa radi i bez mreze.
// - teren, podloga i biblioteka (teren/, reljef/, vendor/, ikone/) se ne menjaju: prvo kes, mreza samo prvi put.
//   Ako se ti fajlovi ikad zamene, promeni VERZIJA; stari kes se tada brise.
// - sve ostalo (stranica, kod, podaci): prvo mreza, da izmena stigne odmah; kes samo kad mreze nema ili kasni.
// Nista se ne salje nikuda; radnik odgovara samo na zahteve ka ovoj adresi.
const VERZIJA = 'np2030-v1';
const TRAJNO = /\/(teren|reljef|vendor|ikone)\//;
const KASNI_MS = 3500;
const JEZGRO = ['./', 'index.html', 'manifest.webmanifest',
  'app/glavno.js', 'app/tura.js', 'app/sunce.js', 'app/gas.js', 'app/postavi.js',
  'vendor/maplibre-gl/maplibre-gl.mjs', 'vendor/maplibre-gl/maplibre-gl-worker.mjs', 'vendor/maplibre-gl/maplibre-gl.css',
  'data/zapisi.geojson', 'data/naselja.geojson', 'data/linije.geojson', 'data/granica.geojson', 'data/stanje_2026.json', 'data/META.json', 'data/tacke_rucne.geojson', 'data/bez_mesta.json'];

self.addEventListener('install', e => e.waitUntil(caches.open(VERZIJA).then(c => c.addAll(JEZGRO)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(x => x.startsWith('np2030-') && x !== VERZIJA).map(x => caches.delete(x))))
  .then(() => self.clients.claim())));

const sacuvaj = (c, r, o) => { if (o && o.ok && o.status === 200) c.put(r, o.clone()).catch(() => {}); return o; };

async function kesPrvo(r) {
  const c = await caches.open(VERZIJA); const k = await c.match(r, { ignoreSearch: true });
  return k || sacuvaj(c, r, await fetch(r));
}
async function mrezaPrvo(r) {
  const c = await caches.open(VERZIJA); const k = await c.match(r, { ignoreSearch: true });
  const m = fetch(r).then(o => sacuvaj(c, r, o));
  if (!k) return m;
  m.catch(() => {});
  const istek = new Promise(res => setTimeout(() => res(null), KASNI_MS));
  try { const o = await Promise.race([m, istek]); return o && o.ok ? o : k; } catch (e) { return k; }
}

self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url); if (u.origin !== self.location.origin || r.headers.has('range')) return;
  e.respondWith(TRAJNO.test(u.pathname) ? kesPrvo(r) : mrezaPrvo(r));
});
