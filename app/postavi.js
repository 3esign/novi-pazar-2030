// Rezim „Postavi tacku“: ljudi koji poznaju grad klikom daju polozaj objektima iz plana kojih nema u OpenStreetMap-u.
// Nista se ne salje nigde: tacke ostaju u ovom pregledacu (localStorage), a rezultat je fajl koji se preuzme i posalje autorima mape.
const KLJUC = 'np2030.tacke.v1';
const RAZLOG = 'mesto nije nadjeno u OSM ni u GeoNames';
let ctxRef = null, MESTA = null, izabrano = null, marker = null, nacrt = null, upit = '';
let S = { ime: '', tacke: {} };

const citaj = () => { try { const d = JSON.parse(localStorage.getItem(KLJUC) || 'null'); if (d && d.tacke) S = d; } catch (e) {} };
const pisi = () => { try { localStorage.setItem(KLJUC, JSON.stringify(S)); } catch (e) { ctxRef.poruka('Pregledač ne dozvoljava čuvanje; preuzmi fajl pre zatvaranja stranice', 5000); } };
const danas = () => new Date().toISOString().slice(0, 10);
const slug = t => ctxRef.norm(t).replace(/ /g, '-').slice(0, 40) || 'bez-imena';

async function mesta() {
  if (MESTA) return MESTA; const m = new Map();
  for (const q of await ctxRef.bezMesta()) { if (q.razlog !== RAZLOG) continue; const k = (q.mesto || []).join(' / ');
    if (!m.has(k)) m.set(k, { kljuc: k, mesto: q.mesto || [], zapisi: [], teme: new Set(), t: ctxRef.norm(k) }); const g = m.get(k); g.zapisi.push(q); g.teme.add(ctxRef.TEMA[q.tema] || q.tema); }
  return MESTA = [...m.values()].sort((a, b) => b.zapisi.length - a.zapisi.length || a.kljuc.localeCompare(b.kljuc, 'sr'));
}

function zbirka() {
  return { type: 'FeatureCollection', np2030: { vrsta: 'rucne-tacke', verzija: 1, napravljeno: new Date().toISOString(), postavio: S.ime, mesta_za_postavljanje: MESTA.length },
    features: Object.entries(S.tacke).map(([k, t]) => { const g = MESTA.find(x => x.kljuc === k);
      return { type: 'Feature', geometry: { type: 'Point', coordinates: [+t.lon.toFixed(6), +t.lat.toFixed(6)] },
        properties: { kljuc: k, mesto: g ? g.mesto : k.split(' / '), zapisi: g ? g.zapisi.map(z => z.id) : t.zapisi || [], postavio: t.postavio || S.ime, vreme: t.vreme, preciznost: t.preciznost, napomena: t.napomena || '', zum: t.zum } }; }) };
}
function sloj() {
  const { mapa } = ctxRef; const d = { type: 'FeatureCollection', features: Object.entries(S.tacke).map(([k, t]) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [t.lon, t.lat] }, properties: { k, pribl: t.preciznost === 'objekat' ? 0 : 1 } })) };
  if (mapa.getSource('postavljene')) mapa.getSource('postavljene').setData(d);
  else { mapa.addSource('postavljene', { type: 'geojson', data: d });
    mapa.addLayer({ id: 'postavljene', type: 'circle', source: 'postavljene', paint: { 'circle-radius': 7, 'circle-color': ['case', ['==', ['get', 'pribl'], 1], '#fbfaf6', '#047857'], 'circle-stroke-color': ['case', ['==', ['get', 'pribl'], 1], '#047857', '#ffffff'], 'circle-stroke-width': 2.4, 'circle-pitch-alignment': 'viewport' } });
    mapa.addLayer({ id: 'postavljene-ime', type: 'symbol', source: 'postavljene', minzoom: 12.5, layout: { 'text-field': ['get', 'k'], 'text-font': ['NotoSans-Regular'], 'text-size': 11.5, 'text-offset': [0, 1], 'text-anchor': 'top', 'text-max-width': 9 },
      paint: { 'text-color': '#064e3b', 'text-halo-color': 'rgba(251,250,246,.95)', 'text-halo-width': 1.4 } }); }
  for (const s of ['postavljene', 'postavljene-ime']) mapa.setLayoutProperty(s, 'visibility', 'visible');
  window.__postavi = { postavljeno: Object.keys(S.tacke).length, mesta: MESTA ? MESTA.length : 0, izabrano: izabrano && izabrano.kljuc, nacrt: !!nacrt };
}
function skiniMarker() { if (marker) { marker.remove(); marker = null; } nacrt = null; }
function stavi(lng, lat) {
  const { mapa, maplibregl } = ctxRef; nacrt = { lon: lng, lat };
  if (!marker) { marker = new maplibregl.Marker({ draggable: true, color: '#047857' }).setLngLat([lng, lat]).addTo(mapa); marker.on('dragend', () => { const p = marker.getLngLat(); nacrt = { lon: p.lng, lat: p.lat }; crtaj(); }); }
  else marker.setLngLat([lng, lat]);
  crtaj();
  // telefon: list se vraca sa potvrdom na vrhu, a mapa se pomera da marker ne ostane ispod njega
  if (ctxRef.uzak()) { naslov(izabrano.kljuc); ctxRef.list('mod', ''); ctxRef.$('modTelo').scrollTop = 0; mapa.easeTo({ center: [lng, lat], padding: ctxRef.odmak(), duration: 450, essential: true }); }
}
const naslov = t => { ctxRef.$('modNaslov').textContent = t || 'Postavi tačku'; };
const zapisiMesta = g => ctxRef.otvoriPanel(g.kljuc, `${g.zapisi.length} ${g.zapisi.length === 1 ? 'zapis' : 'zapisa'} iz plana čeka ovu tačku`, g.zapisi);
function izaberi(g) {
  izabrano = g; skiniMarker(); const t = g && S.tacke[g.kljuc], tel = ctxRef.uzak();
  if (g && !tel) zapisiMesta(g);
  if (tel) ctxRef.zatvoriPanel();
  if (t) ctxRef.mapa.flyTo({ center: [t.lon, t.lat], zoom: Math.max(ctxRef.mapa.getZoom(), 15), duration: 1200, essential: true, padding: ctxRef.odmak() });
  crtaj(); sloj();
  // telefon: list se spusta na naslov da cela mapa ostane slobodna za dodir
  if (tel) { naslov(g ? 'Dodirni mapu: ' + g.kljuc : ''); ctxRef.$('modTelo').scrollTop = 0; ctxRef.list('mod', g ? 'nizak' : ''); if (g) ctxRef.poruka('Dodirni mapu tačno gde se nalazi', 3200); }
}
function gdeStojim(d) {
  d.disabled = true; d.textContent = 'Tražim položaj…'; const [w, s, e, n] = ctxRef.OKVIR;
  navigator.geolocation.getCurrentPosition(p => { const { longitude: x, latitude: y, accuracy: a } = p.coords;
    if (!izabrano) return;
    if (!(x >= w && x <= e && y >= s && y <= n)) { ctxRef.poruka('Tvoj položaj je van područja mape', 4200); crtaj(); return; }
    ctxRef.mapa.jumpTo({ center: [x, y], zoom: Math.max(ctxRef.mapa.getZoom(), 16) }); stavi(x, y);
    ctxRef.poruka(`Položaj uređaja, tačnost oko ${Math.round(a)} m. Prevuci marker ako treba.`, 5200); },
  g => { ctxRef.poruka(g.code === 1 ? 'Pregledač nije dobio dozvolu za položaj' : 'Položaj nije dobijen', 4200); crtaj(); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
}
function sacuvaj(preciznost, napomena) {
  if (!S.ime.trim()) { ctxRef.poruka('Upiši svoje ime: tačka se čuva sa imenom onoga ko ju je postavio', 4200); ctxRef.$('postIme').focus(); return; }
  S.tacke[izabrano.kljuc] = { lon: nacrt.lon, lat: nacrt.lat, preciznost, napomena: napomena.trim(), vreme: new Date().toISOString(), zum: +ctxRef.mapa.getZoom().toFixed(1), postavio: S.ime.trim() };
  pisi(); skiniMarker(); ctxRef.poruka(`Sačuvano: ${izabrano.kljuc}`);
  izabrano = null; crtaj(); sloj();                    // sledece mesto bira korisnik; spisak ostaje gde je bio
  if (ctxRef.uzak()) { naslov(''); ctxRef.list('mod', ''); }
}
function preuzmi() {
  if (!Object.keys(S.tacke).length) { ctxRef.poruka('Još nema postavljenih tačaka'); return; }
  const z = zbirka(); const b = new Blob([JSON.stringify(z, null, 1)], { type: 'application/geo+json' }); const a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = `tacke_${slug(S.ime)}_${danas()}.geojson`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  window.__poslednjiFajl = { ime: a.download, tacaka: z.features.length, bajtova: b.size }; ctxRef.poruka(`Preuzet fajl sa ${z.features.length} ${z.features.length === 1 ? 'tačkom' : 'tačaka'}`);
}
export function uvezi(tekst) {
  const d = JSON.parse(tekst); if (!d || d.type !== 'FeatureCollection' || !Array.isArray(d.features)) throw new Error('fajl nije spisak tačaka');
  let novih = 0, preskoceno = 0; const [w, s, e, n] = ctxRef.OKVIR;
  for (const f of d.features) { const p = f.properties || {}, c = f.geometry && f.geometry.coordinates; const k = p.kljuc;
    if (!k || !c || !(c[0] >= w - .4 && c[0] <= e + .4 && c[1] >= s - .3 && c[1] <= n + .3) || !MESTA.some(x => x.kljuc === k)) { preskoceno++; continue; }
    const ima = S.tacke[k]; if (ima && ima.vreme >= (p.vreme || '')) { preskoceno++; continue; }
    S.tacke[k] = { lon: c[0], lat: c[1], preciznost: p.preciznost === 'objekat' ? 'objekat' : 'priblizno', napomena: p.napomena || '', vreme: p.vreme || new Date().toISOString(), zum: p.zum || null, postavio: p.postavio || (d.np2030 && d.np2030.postavio) || '' }; novih++; }
  pisi(); crtaj(); sloj(); return { novih, preskoceno };
}

function crtaj() {
  const { el, $, broj } = ctxRef; const telo = $('modTelo'); const stari = telo.querySelector('.spisak'); const pomeraj = stari ? stari.scrollTop : 0; telo.replaceChildren();
  const tel = ctxRef.uzak(), uradjeno = Object.keys(S.tacke).filter(k => MESTA.some(x => x.kljuc === k)).length, zapisa = MESTA.reduce((a, g) => a + g.zapisi.length, 0);
  const uvod = el('p', null, `Plan pominje ${broj(MESTA.length)} mesta (${broj(zapisa)} zapisa) kojih nema u OpenStreetMap-u: škole, ambulante, trafostanice, parcele. Ako znaš gde je neko od njih, izaberi ga i ${tel ? 'dodirni mapu' : 'klikni na mapu'}.`);
  const ime = el('input'); ime.type = 'text'; ime.id = 'postIme'; ime.placeholder = 'Tvoje ime (ide uz svaku tačku)'; ime.value = S.ime; ime.style.width = '100%'; ime.autocomplete = 'name'; ime.oninput = () => { S.ime = ime.value; pisi(); };
  const nap = el('p', 'mali', `Postavljeno ${uradjeno} od ${MESTA.length} mesta. `); const tr = el('div', 'traka'); const ti = el('i'); ti.style.width = (uradjeno / MESTA.length * 100) + '%'; ti.style.setProperty('--b', '#047857'); tr.append(ti); nap.append(tr);
  // na telefonu izabrano mesto i potvrda stoje na vrhu lista, da se ne trazi po ekranu
  if (!(tel && izabrano)) telo.append(uvod, ime, nap);

  if (izabrano) {
    const k = el('div', 'stanje'); k.append(el('strong', null, izabrano.kljuc));
    k.append(el('p', 'mali', `${izabrano.zapisi.length} ${izabrano.zapisi.length === 1 ? 'zapis' : 'zapisa'}: ${izabrano.zapisi.slice(0, 3).map(z => z.naziv).join('; ')}${izabrano.zapisi.length > 3 ? '…' : ''}`));
    if (tel) { const g = izabrano, vz = el('button', 'veza', 'prikaži zapise iz plana'); vz.onclick = () => zapisiMesta(g); k.append(vz); }
    const ima = S.tacke[izabrano.kljuc];
    if (!nacrt) { k.append(el('p', null, ima ? `Ovo mesto već ima tvoju tačku. ${tel ? 'Dodirni mapu' : 'Klikni na mapu'} da je premestiš.` : `Približi mapu i ${tel ? 'dodirni' : 'klikni'} tačno gde se nalazi. Izbliza se vide zgrade i imena ulica.`));
      const r = el('div', 'red'); const od = el('button', 'dugme', 'Odustani'); od.onclick = () => izaberi(null); r.append(od);
      if (navigator.geolocation && window.isSecureContext) { const gd = el('button', 'dugme', 'Stavi gde stojim'); gd.id = 'postOvde'; gd.onclick = () => gdeStojim(gd); r.append(gd); }
      if (ima) { const br = el('button', 'dugme', 'Ukloni tačku'); br.onclick = () => { delete S.tacke[izabrano.kljuc]; pisi(); crtaj(); sloj(); }; r.append(br); } k.append(r); }
    else { k.append(el('p', 'mali', `Izabrano: ${nacrt.lat.toFixed(5)}, ${nacrt.lon.toFixed(5)}. Marker možeš da prevučeš.`));
      const f = el('div'); f.style.cssText = 'display:grid;gap:6px';
      const l1 = el('label'); const r1 = el('input'); r1.type = 'radio'; r1.name = 'prec'; r1.value = 'objekat'; r1.checked = true; l1.append(r1, ' tačno na objektu');
      const l2 = el('label'); const r2 = el('input'); r2.type = 'radio'; r2.name = 'prec'; r2.value = 'priblizno'; l2.append(r2, ' približno (do stotinak metara)');
      const nt = el('input'); nt.type = 'text'; nt.placeholder = 'Napomena (nije obavezno)'; nt.id = 'postNapomena';
      const r = el('div', 'red'); r.style.marginTop = '0'; const sa = el('button', 'dugme glavno', 'Sačuvaj tačku'); sa.id = 'postSacuvaj'; sa.onclick = () => sacuvaj(r2.checked ? 'priblizno' : 'objekat', nt.value);
      const od = el('button', 'dugme', 'Odustani'); od.onclick = () => { const g = izabrano; skiniMarker(); tel ? izaberi(g) : crtaj(); }; r.append(sa, od); f.append(l1, l2, nt, r); k.append(f); }
    telo.append(k);
    if (tel) { ime.style.marginTop = '8px'; telo.append(ime, nap); }
  }
  const tr2 = el('input'); tr2.type = 'search'; tr2.placeholder = 'Suzi spisak (npr. škola, TS, vrtić)'; tr2.value = upit; tr2.style.cssText = 'width:100%;margin-top:8px'; tr2.id = 'postFilter';
  tr2.oninput = () => { upit = tr2.value; const p = tr2.selectionStart; crtaj(); const n = ctxRef.$('postFilter'); n.focus(); n.setSelectionRange(p, p); }; telo.append(tr2);
  const u = ctxRef.norm(upit).split(' ').filter(Boolean); const sp = el('div', 'spisak');
  const vid = MESTA.filter(g => u.every(r => g.t.includes(r) || g.zapisi.some(z => ctxRef.norm(z.naziv).includes(r))));
  for (const g of vid) { const b = el('button'); b.setAttribute('aria-current', String(izabrano === g)); const gotov = !!S.tacke[g.kljuc];
    b.append(el('span', null, (gotov ? '✓ ' : '') + g.kljuc), el('small', null, `${g.zapisi.length} · ${[...g.teme].slice(0, 2).join(', ')}`)); if (gotov) b.style.color = '#047857'; b.onclick = () => izaberi(g); sp.append(b); }
  if (!vid.length) sp.append(el('button', null, 'Nema takvog mesta na spisku'));
  telo.append(sp); sp.scrollTop = pomeraj;
  const dole = el('div', 'red'); const pr = el('button', 'dugme glavno', 'Preuzmi fajl'); pr.id = 'postPreuzmi'; pr.onclick = preuzmi;
  const uc = el('button', 'dugme', 'Učitaj fajl'); const ul = el('input'); ul.type = 'file'; ul.accept = '.geojson,.json,application/geo+json,application/json'; ul.style.display = 'none';
  uc.onclick = () => ul.click(); ul.onchange = async () => { const f = ul.files[0]; if (!f) return; try { const r = uvezi(await f.text()); ctxRef.poruka(`Učitano ${r.novih}, preskočeno ${r.preskoceno}`, 4000); } catch (e) { ctxRef.poruka('Fajl nije učitan: ' + e.message, 4500); } ul.value = ''; };
  const ob = el('button', 'dugme', 'Obriši sve moje'); ob.onclick = () => { const n = Object.keys(S.tacke).length; if (n && confirm(`Obrisati ${n} postavljenih tačaka iz ovog pregledača? Preuzeti fajlovi ostaju.`)) { S.tacke = {}; pisi(); izabrano = null; skiniMarker(); crtaj(); sloj(); } };
  dole.append(pr, uc, ul, ob); telo.append(dole);
  telo.append(el('p', 'mali', 'Tačke se čuvaju samo u ovom pregledaču i nigde se ne šalju. Fajl koji preuzmeš pošalji autorima mape; ako tvoje tačke uđu u mapu, uz njih stoji ime koje si upisao.'));
}

export async function otvori(ctx) {
  ctxRef = ctx; citaj(); await mesta(); ctx.detalji(); document.body.classList.add('postavljanje'); izabrano = null; skiniMarker(); crtaj(); sloj();
  ctx.klikModa = e => { if (!izabrano) { const r = 8, pog = ctx.mapa.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: ['postavljene'] });
      if (pog.length) { izaberi(MESTA.find(x => x.kljuc === pog[0].properties.k) || null); return true; } ctx.poruka('Prvo izaberi mesto sa spiska'); return true; }
    stavi(e.lngLat.lng, e.lngLat.lat); return true; };
  if (ctx.mapa.getZoom() < 12.6) ctx.mapa.flyTo({ center: [20.5135, 43.1385], zoom: 13.4, pitch: 35, bearing: 0, duration: 1600, essential: true, padding: ctx.odmak() });
}
export function zatvori() {
  const { mapa } = ctxRef; document.body.classList.remove('postavljanje'); skiniMarker(); izabrano = null; ctxRef.klikModa = null; naslov('');
  for (const s of ['postavljene', 'postavljene-ime']) if (mapa.getLayer(s)) mapa.setLayoutProperty(s, 'visibility', 'none'); window.__postavi = null;
}
