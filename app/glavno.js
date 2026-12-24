// Mapa plana: teren, slojevi, filteri, pretraga, razvlacenje guzve, panel sa izvorima.
// Rezimi (tura, sunce, gas, postavi tacku) su zasebni moduli koji se ucitavaju tek kad se otvore.
import * as maplibregl from '../vendor/maplibre-gl/maplibre-gl.mjs';

const KOREN = new URL('../', import.meta.url).href;
const OKVIR = [20.15, 42.90, 20.80, 43.38];
const UVELICANJE = 1.4;
const STATUS = { postojece: ['Postojeće', '#2f6690'], planirano: ['Planirano', '#c2590c'], problem: ['Problem', '#b0124a'] };
const STANJE = { 'završeno': '#15803d', 'u toku': '#1d4ed8', 'tender/projektovanje': '#7c3aed', 'najavljeno': '#0e7490', 'nejasno': '#a16207', 'nije nađen javni trag': '#8b949e' };
const TEMA = { saobracaj: 'Saobraćaj', energetika: 'Energetika', kultura: 'Kultura', obrazovanje: 'Obrazovanje', zivotna_sredina: 'Životna sredina', urbanizam: 'Urbanizam',
  turizam: 'Turizam', sport: 'Sport', zdravstvo: 'Zdravstvo', voda: 'Voda', socijala: 'Socijalna zaštita', privreda: 'Privreda', poljoprivreda: 'Poljoprivreda',
  uprava: 'Uprava', otpad: 'Otpad', komunalno_ostalo: 'Komunalno', kanalizacija: 'Kanalizacija', bezbednost: 'Bezbednost' };
const PREC = { objekat: 'tačan položaj objekta', naselje: 'naselje', ulica: 'ulica', toponim: 'toponim (kraj, brdo, potes)', 'zaselak/kraj': 'zaselak ili kraj', 'sire podrucje': 'šire područje', vodotok: 'vodotok',
  'rucno': 'ručno postavljena tačka', 'rucno-priblizno': 'ručno postavljena tačka, približno' };
const RAZVUCI_OD = 13.6;      // zum od kog se prsten sa vise stavki razvlaci u pojedinacne kruzice
const $ = id => document.getElementById(id);
const el = (t, klasa, tekst) => { const e = document.createElement(t); if (klasa) e.className = klasa; if (tekst != null) e.textContent = tekst; return e; };
const broj = (n, dec = 0) => Number(n).toLocaleString('sr-Latn-RS', { minimumFractionDigits: dec, maximumFractionDigits: dec });
const greska = t => { $('greska').textContent = t; $('greska').style.display = 'block'; };
let porukaT = 0;
const poruka = (t, ms = 2600) => { const p = $('poruka'); p.textContent = t; p.style.display = 'block'; p.style.top = uzak() ? Math.round($('glava').getBoundingClientRect().bottom + 8) + 'px' : ''; clearTimeout(porukaT); porukaT = setTimeout(() => p.style.display = 'none', ms); };
const uzak = () => matchMedia('(max-width:720px)').matches;
const GRUBO = matchMedia('(pointer:coarse)').matches;                        // ekran na dodir
const SLAB = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
const GUSTINA = Math.min(window.devicePixelRatio || 1, GRUBO && SLAB ? 1.5 : 2);   // telefon sa 3x ekranom crta 2x (slabiji 1,5x): manje piksela, isti izgled
const CIR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ђ: 'dj', е: 'e', ж: 'z', з: 'z', и: 'i', ј: 'j', к: 'k', л: 'l', љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't', ћ: 'c', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'c', џ: 'dz', ш: 's' };
const norm = t => String(t || '').toLowerCase().replace(/[а-яђјљњћџ]/g, c => CIR[c] || c).replace(/đ/g, 'dj').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

let PODACI = null, STANJA = [], META = null, NASELJA = null, BEZ = null, INDEKS = null;
const filter = { status: new Set(Object.keys(STATUS)), tema: '', poStanju: false };
const ucitaj = async ime => { const r = await fetch(KOREN + 'data/' + ime); if (!r.ok) throw new Error(ime + ': HTTP ' + r.status); return r.json(); };
const bezMesta = async () => BEZ || (BEZ = await ucitaj('bez_mesta.json'));
// podaci krecu odmah, uporedo sa bibliotekom i terenom, a ne tek kad se mapa ucita
const PRVI = Promise.all(['zapisi.geojson', 'naselja.geojson', 'linije.geojson', 'granica.geojson', 'stanje_2026.json', 'META.json', 'tacke_rucne.geojson'].map(ucitaj)); PRVI.catch(() => {});

const mapa = new maplibregl.Map({
  container: 'mapa', center: [20.5119, 43.138], zoom: uzak() ? 10.9 : 11.3, pitch: 58, bearing: -18, maxPitch: 78, minZoom: 8.5, maxZoom: 17, pixelRatio: GUSTINA,
  maxBounds: [[OKVIR[0] - 0.35, OKVIR[1] - 0.25], [OKVIR[2] + 0.35, OKVIR[3] + 0.25]], attributionControl: false,
  style: { version: 8, glyphs: KOREN + 'vendor/font/{fontstack}/{range}.pbf',
    sources: {
      reljef: { type: 'raster', tiles: [KOREN + 'reljef/{z}/{x}/{y}.jpg'], tileSize: 256, minzoom: 8, maxzoom: 12, bounds: OKVIR },
      teren: { type: 'raster-dem', tiles: [KOREN + 'teren/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, minzoom: 8, maxzoom: 12, bounds: OKVIR },
      teren2: { type: 'raster-dem', tiles: [KOREN + 'teren/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, minzoom: 8, maxzoom: 12, bounds: OKVIR }
    },
    layers: [ { id: 'pozadina', type: 'background', paint: { 'background-color': '#dfe6dc' } }, { id: 'reljef', type: 'raster', source: 'reljef', paint: { 'raster-fade-duration': 150 } },
      { id: 'sencenje', type: 'hillshade', source: 'teren2', paint: { 'hillshade-method': 'basic', 'hillshade-illumination-direction': 315, 'hillshade-illumination-altitude': 40, 'hillshade-illumination-anchor': 'map',
        'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 12, 0.4, 15, 0.18], 'hillshade-shadow-color': '#3b3f52', 'hillshade-highlight-color': '#fffdf5', 'hillshade-accent-color': '#5b5648' } } ],
    terrain: { source: 'teren', exaggeration: UVELICANJE },
    sky: { 'sky-color': '#a9c9e6', 'horizon-color': '#eef2f3', 'fog-color': '#eef2f3', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.8 }
  }
});
window.mapa = mapa;
mapa.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
// polozaj uredjaja: trazi dozvolu tek na dodir dugmeta, prikazuje se samo na ekranu
if ('geolocation' in navigator && window.isSecureContext && maplibregl.GeolocateControl) mapa.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }), 'bottom-right');
mapa.addControl(new maplibregl.ScaleControl({ maxWidth: 110 }), uzak() ? 'bottom-left' : 'bottom-right');

// ---------- donji listovi na telefonu: nizak (samo naslov) / srednji / visok ----------
const NIVO = ['nizak', '', 'visok'];
const nivoLista = e => e.classList.contains('nizak') ? 0 : e.classList.contains('visok') ? 2 : 1;
const otvoreniListovi = () => ['mod', 'panel'].map($).filter(e => e.classList.contains('otvoren'));
function raspored() {
  const otv = otvoreniListovi(), sviNiski = otv.length > 0 && otv.every(e => nivoLista(e) === 0);
  document.body.classList.toggle('ctrl-skriven', uzak() && otv.length > 0 && !sviNiski);
  document.body.style.setProperty('--dno', uzak() && sviNiski ? Math.max(...otv.map(e => e.querySelector('header').offsetHeight)) + 'px' : '0px');
}
function list(id, nivo) {
  const e = $(id); e.classList.remove('nizak', 'visok'); if (nivo && uzak()) e.classList.add(nivo);
  e.style.setProperty('--glava', e.querySelector('header').offsetHeight + 'px'); raspored();
}
for (const id of ['mod', 'panel']) { const e = $(id), h = e.querySelector('header'); let y0 = null;
  h.addEventListener('pointerdown', ev => { if (!uzak() || ev.target.closest('.x')) return; y0 = ev.clientY; try { h.setPointerCapture(ev.pointerId); } catch (g) {} });
  h.addEventListener('pointerup', ev => { if (y0 == null) return; const dy = ev.clientY - y0, i = nivoLista(e); y0 = null;
    list(id, NIVO[Math.abs(dy) < 10 ? (i === 1 ? 2 : 1) : Math.max(0, Math.min(2, i + (dy < 0 ? 1 : -1)))]); });
  h.addEventListener('pointercancel', () => { y0 = null; });
}
addEventListener('resize', raspored);
mapa.on('error', e => { const p = String(e && e.error && e.error.message || e && e.error || ''); console.warn('mapa:', p); if (!mapa.isStyleLoaded() && !window.__spremno) greska('Mapa nije učitana: ' + p); });

const prolazi = p => filter.status.has(p.status) && (!filter.tema || p.tema === filter.tema);
const stanjeStavke = p => p.stanje != null && STANJA[p.stanje] ? STANJA[p.stanje] : null;
const bojaStavke = p => (filter.poStanju && p.status === 'planirano') ? STANJE[(stanjeStavke(p) || { status: 'nije nađen javni trag' }).status] || '#8b949e' : STATUS[p.status][1];
const kljuc = f => f.geometry.coordinates.join(',');

let razvuceno = false;
function osvezi() {
  if (!PODACI) return;
  const zum = mapa.getZoom(); razvuceno = zum >= RAZVUCI_OD;
  const vidljive = PODACI.features.filter(f => prolazi(f.properties));
  const tacne = [], grupe = new Map();
  for (const f of vidljive) {
    const p = f.properties;
    if (p.tacno) { tacne.push({ type: 'Feature', geometry: f.geometry, properties: { id: p.id, tacka: p.tacka, boja: bojaStavke(p), rucno: p.rucno ? 1 : 0 } }); continue; }
    const k = kljuc(f);
    if (!grupe.has(k)) grupe.set(k, { geometry: f.geometry, n: 0, mesto: p.mesto, st: {}, clanovi: [] });
    const g = grupe.get(k); g.n++; const b = bojaStavke(p); g.st[b] = (g.st[b] || 0) + 1; g.clanovi.push({ id: p.id, tacka: p.tacka, boja: b });
  }
  const priblizne = [], razvucene = [];
  for (const [k, g] of grupe) {
    const siri = razvuceno && g.n > 1;
    // razvlacenje: suncokretov raspored u pikselima ekrana, preracunat u stepene za trenutni zum
    const [x0, y0] = g.geometry.coordinates; const mpp = 40075016.686 * Math.cos(y0 * Math.PI / 180) / (512 * 2 ** zum);
    if (siri) g.clanovi.forEach((c, i) => { const r = 11 * Math.sqrt(i + 0.7) * mpp, t = i * 2.399963;
      razvucene.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [x0 + r * Math.cos(t) / (111320 * Math.cos(y0 * Math.PI / 180)), y0 + r * Math.sin(t) / 110950] }, properties: { id: c.id, tacka: c.tacka, boja: c.boja, k } }); });
    priblizne.push({ type: 'Feature', geometry: g.geometry, properties: { k, n: g.n, mesto: g.mesto, siri: siri ? 1 : 0, r: siri ? 11 * Math.sqrt(g.n + 0.7) + 9 : Math.min(19, 7 + 3.2 * Math.log2(g.n)),
      boja: Object.entries(g.st).sort((a, b) => b[1] - a[1])[0][0] } });
  }
  mapa.getSource('tacne').setData({ type: 'FeatureCollection', features: tacne });
  mapa.getSource('priblizne').setData({ type: 'FeatureCollection', features: priblizne });
  mapa.getSource('razvucene').setData({ type: 'FeatureCollection', features: razvucene });
  const stavki = new Set(vidljive.map(f => f.properties.id)).size;
  $('broj').textContent = `${broj(stavki)} stavki na mapi · ${broj(tacne.length)} tačaka na položaju objekta · ${broj(priblizne.length)} mesta sa približnim položajem`;
  for (const d of $('statusi').children) d.setAttribute('aria-pressed', String(filter.status.has(d.dataset.s)));
  $('stanjeLegenda').style.display = filter.poStanju ? 'grid' : 'none';
}

function stavkaDom(p) {
  const s = el('article', 'stavka'); s.dataset.id = p.id;
  s.append(el('h3', null, p.naziv));
  const oz = el('div', 'oznake');
  const st = el('span', 'oz st', STATUS[p.status][0]); st.style.setProperty('--b', STATUS[p.status][1]); oz.append(st);
  oz.append(el('span', 'oz', TEMA[p.tema] || p.tema));
  if (p.rok) oz.append(el('span', 'oz', 'rok: ' + p.rok));
  if (p.razlog) oz.append(el('span', 'oz', 'bez tačke na mapi'));
  s.append(oz);
  if (p.opis) s.append(el('p', null, p.opis));
  if (p.brojke) s.append(el('p', 'mali', p.brojke));
  if (p.citat) s.append(el('blockquote', null, '„' + p.citat + '“'));
  const mesto = Array.isArray(p.mesto) ? p.mesto.join(', ') : p.mesto;
  const izv = el('p', 'mali', `Plan, linija ${p.linija} izvučenog teksta${p.citat != null && p.citat_proveren === false ? ' (citat se razlikuje u slovu ili liniji)' : ''}. ` +
    (p.razlog ? `Mesto u planu: ${mesto || 'nije navedeno'}. Nema tačku jer: ${p.razlog}. ` : `Mesto: ${mesto}, ${PREC[p.preciznost] || p.preciznost}. `));
  const m = /^OSM (node|way|relation)\/(\d+)/.exec(p.izvor_tacke || '');
  if (m) { const a = el('a', null, p.izvor_tacke); a.href = `https://www.openstreetmap.org/${m[1]}/${m[2]}`; a.target = '_blank'; a.rel = 'noopener'; izv.append('Koordinata: ', a, '. '); }
  else if (p.izvor_tacke) izv.append('Koordinata: ' + p.izvor_tacke + '. ');
  const deli = GRUBO && typeof navigator.share === 'function';           // na telefonu: sistemski list za deljenje (Viber, WhatsApp, poruke)
  const v = el('button', 'veza', deli ? 'podeli stavku' : 'kopiraj vezu'); v.onclick = async () => { const u = location.href.split('#')[0] + '#s=' + encodeURIComponent(p.id);
    if (deli) { try { await navigator.share({ title: p.naziv, text: p.naziv + ' · Novi Pazar 2021–2030', url: u }); } catch (e) {} return; }
    try { await navigator.clipboard.writeText(u); poruka('Veza ka stavci je kopirana'); } catch (e) { prompt('Veza ka stavci:', u); } };
  izv.append(v); s.append(izv);
  if (p.status === 'planirano') {
    const k = el('div', 'stanje'); const pr = stanjeStavke(p);
    if (!pr) k.append(el('span', 'mali', 'Stanje 2026 nije proveravano za ovu stavku.'));
    else {
      const jak = el('strong'); const t = el('i'); t.style.setProperty('--b', STANJE[pr.status] || '#8b949e'); jak.append(t, `Stanje 2026: ${pr.status}${pr.godina ? ' (' + pr.godina + ')' : ''}`); k.append(jak);
      if (pr.stanje) k.append(el('p', null, pr.stanje));
      k.append(el('p', 'mali', `Projekat u proveri: ${pr.projekat}. Pouzdanost nalaza: ${pr.pouzdanost || 'nije ocenjena'}.`));
      if (pr.izvori.length) { const ul = el('ul'); for (const i of pr.izvori) { const li = el('li'); let host = i.url; try { host = new URL(i.url).host.replace(/^www\./, ''); } catch (e) {}
        if (/^https?:\/\//.test(i.url)) { const a = el('a', null, host); a.href = i.url; a.target = '_blank'; a.rel = 'noopener nofollow'; li.append(a); } else li.append(host);
        li.append(`${i.datum ? ', ' + i.datum : ''} · ${i.otvoren ? 'stranica otvorena' : 'po sažetku pretrage'}`); ul.append(li); } k.append(ul); }
    }
    s.append(k);
  }
  return s;
}

function otvoriPanel(naslov, pod, stavke, dodatak) {
  $('panelNaslov').textContent = naslov; $('panelPod').textContent = pod;
  const l = $('lista'); l.replaceChildren(...stavke.map(s => s instanceof Node ? s : stavkaDom(s))); if (dodatak) l.append(dodatak); l.scrollTop = 0;
  $('panel').classList.add('otvoren'); document.body.classList.add('panel-otvoren'); list('panel', '');
  if (uzak()) { $('glava').classList.add('skupljen'); $('skupi').setAttribute('aria-expanded', 'false'); }
}
function zatvoriPanel() { $('panel').classList.remove('otvoren'); document.body.classList.remove('panel-otvoren'); raspored(); }

const stavkeNaMestu = k => PODACI.features.filter(f => !f.properties.tacno && prolazi(f.properties) && kljuc(f) === k).map(f => f.properties);
function otvoriMesto(k) { const st = stavkeNaMestu(k); if (!st.length) return;
  otvoriPanel(st[0].mesto, `${st.length} ${st.length === 1 ? 'stavka' : 'stavki'} · približan položaj (vezano za mesto, ne za objekat)`, st); }

// Vodi pravo na stavku: prelet, panel i adresa koja se moze poslati dalje.
async function idiNa(id, { prelet = true } = {}) {
  const fs = PODACI.features.filter(f => f.properties.id === id);
  if (fs.length) {
    const f = fs[0], p = f.properties; let dodatak = null;
    if (!p.tacno) { const ost = stavkeNaMestu(kljuc(f)).length - 1; if (ost > 0) { dodatak = el('p', 'mali'); const b = el('button', 'veza', `Još ${ost} ${ost === 1 ? 'stavka' : 'stavki'} na mestu „${p.mesto}“`); b.onclick = () => otvoriMesto(kljuc(f)); dodatak.append(b); } }
    otvoriPanel(p.mesto, p.tacno ? 'tačan položaj objekta' + (fs.length > 1 ? ` · stavka ima ${fs.length} tačke na mapi` : '') : 'približan položaj (vezano za mesto, ne za objekat)', [p], dodatak);
    if (prelet) mapa.flyTo({ center: f.geometry.coordinates, zoom: Math.max(mapa.getZoom(), p.tacno ? 15.2 : 14.2), pitch: 55, duration: 1800, essential: true, padding: odmak() });
  } else {
    const z = (await bezMesta()).find(q => q.id === id); if (!z) { poruka('Stavka ' + id + ' ne postoji u popisu'); return false; }
    otvoriPanel(z.naziv, 'zapis iz plana bez tačke na mapi', [z]);
  }
  history.replaceState(null, '', '#s=' + encodeURIComponent(id)); return true;
}
// Slobodan deo mape: na telefonu izmedju zaglavlja i donjeg lista, onoliko koliko list stvarno zauzima.
const odmak = () => { if (!uzak()) return { left: 380, right: $('panel').classList.contains('otvoren') ? 410 : 0, top: 0, bottom: 0 };
  // visina lista se racuna iz stanja, ne meri: list se jos pomera kad kamera krene
  const vis = e => nivoLista(e) === 0 ? e.querySelector('header').offsetHeight : Math.min(e.querySelector('header').offsetHeight + e.lastElementChild.scrollHeight, innerHeight * (nivoLista(e) === 2 ? 1 : e.id === 'mod' ? 0.46 : 0.56));
  const otv = otvoreniListovi(), dole = otv.length ? Math.max(...otv.map(vis)) : 0;
  return { top: Math.round(Math.min($('glava').getBoundingClientRect().bottom, innerHeight * 0.3)), bottom: Math.round(Math.min(dole, innerHeight * 0.55)), left: 0, right: 0 }; };

// ---------- pretraga ----------
async function indeks() {
  if (INDEKS) return INDEKS;
  const vid = new Set(), I = [];
  for (const f of PODACI.features) { const p = f.properties; if (vid.has(p.id)) continue; vid.add(p.id);
    I.push({ t: norm(p.naziv + ' ' + p.mesto), naziv: p.naziv, pod: `${STATUS[p.status][0]} · ${TEMA[p.tema] || p.tema} · ${p.mesto}`, id: p.id }); }
  for (const f of NASELJA.features) I.push({ t: norm(f.properties.naziv), naziv: f.properties.naziv, pod: 'naselje' + (f.properties.st2011 != null ? ` · ${broj(f.properties.st2011)} stanovnika (2011)` : ''), tacka: f.geometry.coordinates, naselje: 1 });
  for (const q of await bezMesta()) { if (vid.has(q.id)) continue; I.push({ t: norm(q.naziv + ' ' + (q.mesto || []).join(' ')), naziv: q.naziv, pod: `${STATUS[q.status][0]} · ${TEMA[q.tema] || q.tema} · bez tačke na mapi`, id: q.id }); }
  return INDEKS = I;
}
async function trazi(upit) {
  const reci = norm(upit).split(' ').filter(Boolean); const kutija = $('nadjeno');
  if (!reci.length || reci.join('').length < 2) { kutija.classList.remove('ima'); kutija.replaceChildren(); return; }
  const I = await indeks();
  const pog = I.filter(x => reci.every(r => x.t.includes(r))).sort((a, b) => (b.naselje || 0) - (a.naselje || 0) || (a.t.startsWith(reci[0]) ? 0 : 1) - (b.t.startsWith(reci[0]) ? 0 : 1) || a.t.length - b.t.length);
  kutija.replaceChildren(...pog.slice(0, 14).map(x => { const b = el('button'); b.setAttribute('role', 'option'); b.append(x.naziv, el('small', null, x.pod));
    b.onclick = () => { kutija.classList.remove('ima'); $('trazi').blur(); if (x.naselje) { zatvoriPanel(); mapa.flyTo({ center: x.tacka, zoom: 13.6, pitch: 55, duration: 1600, essential: true, padding: odmak() }); } else idiNa(x.id); }; return b; }));
  if (!pog.length) kutija.append(el('button', null, 'Nema pogodaka u popisu plana'));
  else if (pog.length > 14) { const b = el('button'); b.disabled = true; b.append(el('small', null, `još ${pog.length - 14} pogodaka; dopiši reč da suziš`)); kutija.append(b); }
  kutija.classList.add('ima');
}

// ---------- zgrade i ulice (ucitavaju se tek izbliza) ----------
const raspakuj = (a, zatvori) => { const o = []; let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x = i ? x + a[i] : a[0]; y = i ? y + a[i + 1] : a[1]; o.push([x / 1e6, y / 1e6]); } if (zatvori) o.push(o[0]); return o; };
let detaljiTraze = false;
async function detalji() {
  if (detaljiTraze) return; detaljiTraze = true;
  try {
    const [z, u] = await Promise.all([ucitaj('zgrade.json'), ucitaj('ulice.json')]);
    mapa.addSource('zgrade', { type: 'geojson', data: { type: 'FeatureCollection', features: z.g.map((a, i) => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [raspakuj(a, true)] }, properties: { h: z.h[i], s: z.s[i] } })) } });
    mapa.addSource('ulice', { type: 'geojson', data: { type: 'FeatureCollection', features: u.g.map((a, i) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: raspakuj(a) }, properties: { k: u.k[i], ime: u.i[i] >= 0 ? u.imena[u.i[i]] : '' } })) } });
    mapa.addLayer({ id: 'ulice-rub', type: 'line', source: 'ulice', minzoom: 12.5, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#8d8473', 'line-opacity': .55, 'line-width': ['interpolate', ['linear'], ['zoom'], 12.5, .6, 16, 5] } }, 'putevi-rub');
    mapa.addLayer({ id: 'ulice', type: 'line', source: 'ulice', minzoom: 13.2, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 13.2, .5, 16, 3.4] } }, 'putevi-rub');
    mapa.addLayer({ id: 'zgrade', type: 'fill-extrusion', source: 'zgrade', minzoom: 13, paint: { 'fill-extrusion-color': ['case', ['==', ['get', 's'], 1], '#cdbda6', '#d9d3c7'],
      'fill-extrusion-height': ['*', ['get', 'h'], UVELICANJE], 'fill-extrusion-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 13.6, .88] } }, 'naselja-tacka');
    mapa.addLayer({ id: 'ulice-ime', type: 'symbol', source: 'ulice', minzoom: 14.6, filter: ['!=', ['get', 'ime'], ''], layout: { 'symbol-placement': 'line', 'text-field': ['get', 'ime'], 'text-font': ['NotoSans-Regular'], 'text-size': 11, 'symbol-spacing': 320 },
      paint: { 'text-color': '#4a4438', 'text-halo-color': 'rgba(251,250,246,.9)', 'text-halo-width': 1.2 } }, 'naselja-tacka');
    window.__detalji = { zgrada: z.n, ulica: u.n };
  } catch (e) { detaljiTraze = false; console.warn('detalji:', e.message); }
}

// ---------- rezimi ----------
const MODOVI = { tura: ['Tura kroz plan', './tura.js'], sunce: ['Sunce i senka reljefa', './sunce.js'], gas: ['Šta menja gas', './gas.js'], postavi: ['Postavi tačku', './postavi.js'] };
const ucitaniModovi = {}; let aktivan = null;
async function mod(ime, arg) {
  if (aktivan && ucitaniModovi[aktivan]) { try { ucitaniModovi[aktivan].zatvori(); } catch (e) { console.warn(e); } }
  for (const d of $('modovi').children) d.setAttribute('aria-pressed', String(d.dataset.mod === ime));
  aktivan = ime || null; $('mod').classList.toggle('otvoren', !!ime); document.body.classList.toggle('mod-otvoren', !!ime); list('mod', '');
  if (!ime) { $('modTelo').replaceChildren(); if (/^#(tura|sunce|gas|postavi)/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); return; }
  $('modNaslov').textContent = MODOVI[ime][0]; $('modTelo').replaceChildren(el('p', 'mali', 'Učitavam…'));
  if (!uzak()) { $('glava').classList.add('skupljen'); $('skupi').setAttribute('aria-expanded', 'false'); }
  if (uzak()) zatvoriPanel();
  try { if (!ucitaniModovi[ime]) ucitaniModovi[ime] = await import(MODOVI[ime][1]); if (aktivan !== ime) return; await ucitaniModovi[ime].otvori(ctx, arg); history.replaceState(null, '', '#' + ime + (arg ? '=' + arg : '')); }
  catch (e) { console.warn(e); $('modTelo').replaceChildren(el('p', null, 'Ovaj režim nije učitan: ' + e.message)); }
}
const ctx = { mapa, maplibregl, $, el, broj, poruka, ucitaj, bezMesta, idiNa, otvoriPanel, zatvoriPanel, stavkaDom, odmak, uzak, list, detalji, norm, mod, OKVIR, UVELICANJE, STATUS, STANJE, TEMA, KOREN,
  get podaci() { return PODACI; }, get stanja() { return STANJA; }, get naselja() { return NASELJA; }, get meta() { return META; }, klikModa: null };
window.__ctx = ctx;

mapa.on('load', async () => {
  try {
    const [zapisi, naselja, linije, granica, stanje, meta, rucne] = await PRVI;
    PODACI = zapisi; STANJA = stanje; META = meta; NASELJA = naselja;
    if (rucne.features.length) { const bez = await bezMesta(); let dodato = 0;         // rucno postavljene tacke vracaju zapise bez mesta na mapu
      for (const f of rucne.features) for (const id of f.properties.zapisi || []) { const z = bez.find(q => q.id === id); if (!z) continue; const pribl = f.properties.preciznost !== 'objekat';
        PODACI.features.push({ type: 'Feature', geometry: f.geometry, properties: { ...z, mesto: (z.mesto || []).join(', '), razlog: undefined, tacka: 0, tacaka: 1, tacno: !pribl, rucno: true, preciznost: pribl ? 'rucno-priblizno' : 'rucno',
          izvor_tacke: `ručno postavio: ${f.properties.postavio || 'nepoznato'}, ${String(f.properties.vreme || '').slice(0, 10)}` } }); dodato++; }
      BEZ = bez.filter(q => !rucne.features.some(f => (f.properties.zapisi || []).includes(q.id))); window.__rucnih = dodato; }
    const prazno = { type: 'FeatureCollection', features: [] };
    mapa.addSource('linije', { type: 'geojson', data: linije }); mapa.addSource('granica', { type: 'geojson', data: granica });
    mapa.addSource('naselja', { type: 'geojson', data: naselja });
    for (const s of ['tacne', 'priblizne', 'razvucene']) mapa.addSource(s, { type: 'geojson', data: prazno });
    const kraj = { 'line-cap': 'round', 'line-join': 'round' };
    mapa.addLayer({ id: 'granica', type: 'line', source: 'granica', layout: kraj, paint: { 'line-color': '#4b5563', 'line-width': 1.6, 'line-dasharray': [3, 2], 'line-opacity': .8 } });
    mapa.addLayer({ id: 'reke', type: 'line', source: 'linije', filter: ['==', ['get', 'vrsta'], 'reka'], layout: kraj, paint: { 'line-color': '#3a7ab5', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.2, 14, 3] } });
    mapa.addLayer({ id: 'pruga', type: 'line', source: 'linije', filter: ['==', ['get', 'vrsta'], 'pruga'], paint: { 'line-color': '#3f3f46', 'line-width': 1.4, 'line-dasharray': [4, 3] } });
    mapa.addLayer({ id: 'putevi-rub', type: 'line', source: 'linije', filter: ['==', ['get', 'vrsta'], 'put'], layout: kraj, paint: { 'line-color': '#7a6a4f', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.6, 14, 5.5, 16, 9], 'line-opacity': .75 } });
    mapa.addLayer({ id: 'putevi', type: 'line', source: 'linije', filter: ['==', ['get', 'vrsta'], 'put'], layout: kraj, paint: { 'line-color': ['match', ['get', 'klasa'], 'primary', '#fff3c4', '#ffffff'], 'line-width': ['interpolate', ['linear'], ['zoom'], 9, .8, 14, 3.6, 16, 6.5] } });
    mapa.addLayer({ id: 'dalekovodi', type: 'line', source: 'linije', filter: ['==', ['get', 'vrsta'], 'dalekovod'], paint: { 'line-color': '#6d28d9', 'line-width': 1.1, 'line-dasharray': [1, 2.5], 'line-opacity': .8 } });
    mapa.addLayer({ id: 'naselja-tacka', type: 'circle', source: 'naselja', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 1.2, 13, 2.6], 'circle-color': '#1f2933', 'circle-opacity': .55 } });
    mapa.addLayer({ id: 'naselja-ime', type: 'symbol', source: 'naselja', minzoom: 10.2,
      layout: { 'text-field': ['get', 'naziv'], 'text-font': ['NotoSans-Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 10, 10.5, 14, 13], 'text-offset': [0, .75], 'text-anchor': 'top',
        'symbol-sort-key': ['-', 0, ['coalesce', ['get', 'st2011'], 0]], 'text-max-width': 8 },
      paint: { 'text-color': '#1f2933', 'text-halo-color': 'rgba(251,250,246,.92)', 'text-halo-width': 1.4 } });
    mapa.addLayer({ id: 'priblizne', type: 'circle', source: 'priblizne', paint: { 'circle-radius': ['get', 'r'], 'circle-color': ['get', 'boja'], 'circle-opacity': ['case', ['==', ['get', 'siri'], 1], .07, .14],
      'circle-stroke-color': ['get', 'boja'], 'circle-stroke-width': ['case', ['==', ['get', 'siri'], 1], 1, 2.4], 'circle-stroke-opacity': ['case', ['==', ['get', 'siri'], 1], .55, 1], 'circle-pitch-alignment': 'viewport' } });
    mapa.addLayer({ id: 'priblizne-broj', type: 'symbol', source: 'priblizne', filter: ['all', ['>', ['get', 'n'], 1], ['==', ['get', 'siri'], 0]],
      layout: { 'text-field': ['to-string', ['get', 'n']], 'text-font': ['NotoSans-Regular'], 'text-size': 11, 'text-allow-overlap': true, 'text-ignore-placement': true },
      paint: { 'text-color': '#1f2933', 'text-halo-color': '#ffffff', 'text-halo-width': 1.3 } });
    mapa.addLayer({ id: 'razvucene', type: 'circle', source: 'razvucene', paint: { 'circle-radius': 5.2, 'circle-color': '#fbfaf6', 'circle-opacity': .92, 'circle-stroke-color': ['get', 'boja'], 'circle-stroke-width': 2.6, 'circle-pitch-alignment': 'viewport' } });
    mapa.addLayer({ id: 'tacne', type: 'circle', source: 'tacne', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 4, 14, 7], 'circle-color': ['get', 'boja'],
      'circle-stroke-color': ['case', ['==', ['get', 'rucno'], 1], '#111827', '#ffffff'], 'circle-stroke-width': 1.8 } });

    for (const [s, [ime, boja]] of Object.entries(STATUS)) {
      const d = el('button', 'cip'); d.dataset.s = s; d.style.setProperty('--b', boja); d.append(el('i'), ime + ' ', el('b', null, broj(meta.mapa.po_statusu[s] || 0)));
      d.onclick = () => { filter.status.has(s) ? filter.status.delete(s) : filter.status.add(s); osvezi(); }; $('statusi').append(d);
    }
    const teme = {}; for (const f of zapisi.features) if (f.properties.tacka === 0) teme[f.properties.tema] = (teme[f.properties.tema] || 0) + 1;
    for (const [t, n] of Object.entries(teme).sort((a, b) => b[1] - a[1])) { const o = el('option', null, `${TEMA[t] || t} (${n})`); o.value = t; $('tema').append(o); }
    for (const [s, b] of Object.entries(STANJE)) { const r = el('div', 's'); const i = el('i'); i.style.setProperty('--b', b); r.append(i, `${s} (${meta.stanje_2026.po_statusu[s] || 0})`); $('stanjeLegenda').append(r); }
    const redovi = [['Zapisa u popisu plana', meta.popis.zapisa], ['Stavki sa tačkom na mapi', meta.mapa.stavki], ['od toga na tačnom položaju objekta', meta.mapa.tacna_lokacija_objekta],
      ['Naselja', meta.mapa.naselja], ['Zapisa bez tačke', meta.bez_tacke.zapisa], ['od toga objekti kojih nema u OpenStreetMap-u', meta.bez_tacke.po_razlogu['mesto nije nadjeno u OSM ni u GeoNames']],
      ['Planiranih stavki u popisu', meta.popis.po_statusu.planirano], ['od toga sa ikakvim rokom', meta.popis.planirano_sa_rokom],
      ['Projekata proverenih za stanje 2026', meta.stanje_2026.projekata], ['od toga bez javnog traga', meta.stanje_2026.po_statusu['nije nađen javni trag']], ['Izvora uz stanje (otvorenih stranica)', `${meta.stanje_2026.izvora} (${meta.stanje_2026.otvorenih})`]];
    for (const [a, b] of redovi) { const tr = el('tr'); tr.append(el('td', null, a), el('td', null, typeof b === 'number' ? broj(b) : b)); $('brojevi').append(tr); }
    osvezi();
    if (mapa.getZoom() >= 12.4) detalji();
    window.__spremno = true; $('ucitava').hidden = true;
    poHesu();
  } catch (e) { $('ucitava').hidden = true; greska('Podaci mape nisu učitani: ' + e.message); window.__spremno = 'greska'; console.warn(e); }
});

mapa.on('zoomend', () => { if (!PODACI) return; const z = mapa.getZoom(); if (z >= 12.4) detalji(); if (razvuceno || z >= RAZVUCI_OD) osvezi(); });

mapa.on('click', e => {
  if (!PODACI) return;
  if (ctx.klikModa && ctx.klikModa(e) === true) return;
  const r = GRUBO ? 14 : 7, okolo = [[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]];   // prst je siri od strelice
  const pog = mapa.queryRenderedFeatures(okolo, { layers: ['tacne', 'priblizne', 'razvucene'] });
  if (!pog.length) { const n = mapa.queryRenderedFeatures(okolo, { layers: ['naselja-tacka', 'naselja-ime'] })[0];
    if (n) { const p = n.properties; new maplibregl.Popup({ closeButton: false, maxWidth: '260px' }).setLngLat(n.geometry.coordinates)
      .setText(`${p.naziv}: ${p.st2011 != null ? broj(Number(p.st2011)) + ' stanovnika (popis 2011)' : 'bez podatka o stanovništvu'}${p.st2002 != null ? ', ' + broj(Number(p.st2002)) + ' (2002)' : ''}`).addTo(mapa); }
    return; }
  const jedna = pog.find(f => f.layer.id === 'razvucene');
  if (jedna && !pog.some(f => f.layer.id === 'tacne')) { idiNa(jedna.properties.id, { prelet: false }); return; }
  const tacni = new Set(pog.filter(f => f.layer.id === 'tacne').map(f => f.properties.id + '/' + f.properties.tacka));
  // puna tacka pod prstom ima prednost: prsten ispod nje je samo priblizno mesto i otvara se dodirom pored tacke
  const kljucevi = new Set(tacni.size ? [] : pog.filter(f => f.layer.id === 'priblizne').map(f => f.properties.k));
  const stavke = PODACI.features.filter(f => prolazi(f.properties) && (f.properties.tacno ? tacni.has(f.properties.id + '/' + f.properties.tacka) : kljucevi.has(kljuc(f)))).map(f => f.properties);
  if (!stavke.length) return;
  const priblizno = stavke.filter(s => !s.tacno).length;
  const mesta = [...new Set(stavke.map(s => s.mesto))];
  otvoriPanel(mesta.length === 1 ? mesta[0] : `${mesta.length} mesta`, `${stavke.length} ${stavke.length === 1 ? 'stavka' : 'stavki'}${priblizno ? ` · ${priblizno} sa približnim položajem (vezano za mesto, ne za objekat)` : ' · tačan položaj objekta'}`, stavke);
  if (stavke.length === 1) history.replaceState(null, '', '#s=' + encodeURIComponent(stavke[0].id));
});
for (const s of ['tacne', 'priblizne', 'razvucene', 'naselja-tacka']) { mapa.on('mouseenter', s, () => mapa.getCanvas().style.cursor = 'pointer'); mapa.on('mouseleave', s, () => mapa.getCanvas().style.cursor = ''); }

function poHesu() {
  const h = decodeURIComponent(location.hash.slice(1)); if (!h) return;
  const m = /^(s|tura|sunce|gas|postavi)(?:=(.*))?$/.exec(h); if (!m) return;
  if (m[1] === 's') { if (m[2]) idiNa(m[2]); } else mod(m[1], m[2] || '');
}
addEventListener('hashchange', poHesu);

$('tema').onchange = e => { filter.tema = e.target.value; osvezi(); };
$('poStanju').onclick = e => { filter.poStanju = !filter.poStanju; e.currentTarget.setAttribute('aria-pressed', String(filter.poStanju)); osvezi(); };
$('pogled').onclick = e => { const tri = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(tri)); mapa.easeTo(tri ? { pitch: 58, bearing: -18, duration: 900 } : { pitch: 0, bearing: 0, duration: 900 }); };
$('zatvori').onclick = zatvoriPanel;
$('skupi').onclick = e => { const s = $('glava').classList.toggle('skupljen'); e.currentTarget.setAttribute('aria-expanded', String(!s)); };
$('oMapi').onclick = () => $('oDijalog').showModal();
$('oZatvori').onclick = () => $('oDijalog').close();
$('modZatvori').onclick = () => mod(null);
for (const d of $('modovi').children) d.onclick = () => mod(aktivan === d.dataset.mod ? null : d.dataset.mod);
let traziT = 0;
$('trazi').oninput = e => { clearTimeout(traziT); const v = e.target.value; traziT = setTimeout(() => trazi(v), 120); };
$('trazi').onfocus = e => { if (PODACI) indeks(); if (e.target.value) trazi(e.target.value); };
$('trazi').onkeydown = e => { if (e.key === 'Enter') { const b = $('nadjeno').querySelector('button:not(:disabled)'); if (b) b.click(); } if (e.key === 'Escape') $('nadjeno').classList.remove('ima'); };
document.addEventListener('click', e => { if (!$('trazenje').contains(e.target)) $('nadjeno').classList.remove('ima'); });
if (uzak() || innerHeight < 520) { $('glava').classList.add('skupljen'); $('skupi').setAttribute('aria-expanded', 'false'); }
if (!mapa.painter && !document.querySelector('canvas')) { $('ucitava').hidden = true; greska('Ovaj pregledač ne podržava WebGL2, pa 3D mapa ne može da se prikaže.'); }

// ---------- rad bez mreze ----------
// sw.js cuva sve sto prodje kroz njega; „Sačuvaj celu mapu“ samo zatrazi svaki fajl sa spiska data/paket.json.
const IMA_SW = 'serviceWorker' in navigator && window.isSecureContext;
if (IMA_SW) navigator.serviceWorker.register(KOREN + 'sw.js').catch(e => console.warn('sw:', e.message));
async function sacuvajSve() {
  const st = $('oflajnStanje'), d = $('oflajn');
  if (!IMA_SW) { st.textContent = 'Ovaj pregledač ne podržava čuvanje za rad bez mreže.'; return; }
  d.disabled = true;
  try {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) { st.textContent = 'Osveži stranicu jednom, pa pokušaj ponovo.'; d.disabled = false; return; }
    const p = await ucitaj('paket.json'), red = p.fajlovi.slice(); let i = 0, bajt = 0, palo = 0;
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    const radnik = async () => { while (red.length) { const [put, n] = red.shift();
      try { const r = await fetch(KOREN + put); if (!r.ok) throw new Error('HTTP ' + r.status); await r.arrayBuffer(); bajt += n; } catch (e) { palo++; }
      i++; if (i % 6 === 0 || !red.length) st.textContent = `${i} od ${p.fajlovi.length} fajlova · ${broj(bajt / 1048576, 1)} MB`; } };
    await Promise.all(Array.from({ length: 6 }, radnik));
    st.textContent = palo ? `Sačuvano ${i - palo} od ${i} fajlova; ${palo} nije preuzeto. Pokušaj ponovo kad mreža bude bolja.` : `Cela mapa je na ovom uređaju (${broj(bajt / 1048576, 1)} MB) i radi bez mreže.`;
    window.__oflajn = { fajlova: i, palo, bajt };
  } catch (e) { st.textContent = 'Nije sačuvano: ' + e.message; }
  d.disabled = false;
}
$('oflajn').onclick = sacuvajSve;
