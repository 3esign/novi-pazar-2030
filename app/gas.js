// Scenario „sta menja gas“: emisije kotlarnica javnih ustanova pre (potrosnja 2017 iz plana) i posle prelaska gradskih ustanova na gas.
// Sav racun je uradjen unapred (tools/gradi_gas.py -> data/gas.json); ovde se samo prikazuje.
const ZAG = [['pm25', 'PM2,5', 'kg'], ['pm10', 'PM10', 'kg'], ['so2', 'SO₂', 'kg'], ['nox', 'NOₓ', 'kg'], ['co2', 'CO₂ (fosilni)', 't']];
const BOJA_PRE = '#7c2d12', BOJA_POSLE = '#0f766e';
const SKRIVA = ['tacne', 'priblizne', 'priblizne-broj', 'razvucene'];
const GORIVO = { ugalj: ['ugalj', 't'], drva: ['drva', 'm³'], loz_ulje: ['lož ulje', 'l'], mazut_t: ['mazut', 't'], pelet: ['pelet', 't'] };
let G = null, ctxRef = null, posle = false;

const kol = (v, jed, ctx) => jed === 't' ? ctx.broj(v, v < 100 ? 1 : 0) + ' t' : v >= 1000 ? ctx.broj(v / 1000, 1) + ' t' : ctx.broj(v, v < 10 ? 1 : 0) + ' kg';
const ras = (a, jed, ctx) => `${kol(a[1], jed, ctx)} – ${kol(a[2], jed, ctx)}`;
const menja = u => u.vrsta === 'grad';             // u scenariju na gas prelaze gradske ustanove
const vrednost = (u, z) => (posle && menja(u) ? u.posle : u.pre)[z];
const precnik = kg => 3.5 + 0.95 * Math.sqrt(Math.max(0, kg));

function sloj() {
  const { mapa } = ctxRef; const fs = G.ustanove.map((u, i) => ({ u, i })).filter(x => x.u.tacka && Object.keys(x.u.kolicina).length && x.u.vrsta !== 'toplana')
    .map(({ u, i }) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: u.tacka }, properties: { i, r: precnik(vrednost(u, 'pm25')[0]), boja: posle && menja(u) ? BOJA_POSLE : BOJA_PRE, tacno: u.preciznost === 'objekat' ? 1 : 0 } }));
  const d = { type: 'FeatureCollection', features: fs };
  if (mapa.getSource('gas')) mapa.getSource('gas').setData(d);
  else { mapa.addSource('gas', { type: 'geojson', data: d });
    mapa.addLayer({ id: 'gas-priblizno', type: 'circle', source: 'gas', filter: ['==', ['get', 'tacno'], 0], paint: { 'circle-radius': ['get', 'r'], 'circle-color': ['get', 'boja'], 'circle-opacity': .12, 'circle-stroke-color': ['get', 'boja'], 'circle-stroke-width': 2.4, 'circle-pitch-alignment': 'viewport' } });
    mapa.addLayer({ id: 'gas-tacno', type: 'circle', source: 'gas', filter: ['==', ['get', 'tacno'], 1], paint: { 'circle-radius': ['get', 'r'], 'circle-color': ['get', 'boja'], 'circle-opacity': .78, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 1.6, 'circle-pitch-alignment': 'viewport' } }); }
  for (const s of ['gas-priblizno', 'gas-tacno']) mapa.setLayoutProperty(s, 'visibility', 'visible');
  window.__gas = { posle, tacaka: fs.length, najveci: Math.max(...fs.map(f => f.properties.r)) };
}

function ustanovaDom(u) {
  const { el, broj } = ctxRef; const s = el('article', 'stavka'); s.append(el('h3', null, u.naziv));
  const oz = el('div', 'oznake'); oz.append(el('span', 'oz', u.vrsta === 'grad' ? 'gradska ustanova: u scenariju prelazi na gas' : u.vrsta === 'selo' ? 'seoska škola: ostaje na sadašnjem gorivu' : 'gradska toplana')); s.append(oz);
  const t = el('table'); t.style.cssText = 'border-collapse:collapse;width:100%;font-size:12.5px'; const zag = el('tr'); for (const x of ['Gorivo iz plana', '2015', '2016', '2017']) { const th = el('th', null, x); th.style.cssText = 'text-align:right;padding:2px 4px;color:#5b6672;font-weight:600'; zag.append(th); } zag.firstChild.style.textAlign = 'left'; t.append(zag);
  for (const [k, ime, jed] of [['ugalj_t', 'ugalj', 't'], ['drva_m3', 'drva', 'm³'], ['loz_ulje_l', 'lož ulje', 'l'], ['mazut', 'mazut', ''], ['pelet_t', 'pelet', 't']]) {
    if (!['2015', '2016', '2017'].some(y => u.gorivo[y] && u.gorivo[y][k] != null)) continue; const tr = el('tr'); tr.append(el('td', null, ime + (jed ? ' (' + jed + ')' : '')));
    for (const y of ['2015', '2016', '2017']) { const td = el('td', null, u.gorivo[y] && u.gorivo[y][k] != null ? broj(u.gorivo[y][k], u.gorivo[y][k] % 1 ? 2 : 0) : '–'); td.style.cssText = 'text-align:right;padding:2px 4px'; tr.append(td); } t.append(tr); }
  s.append(t);
  const lin = u.gorivo['2017'] && u.gorivo['2017'].linija; s.append(el('p', 'mali', `Plan, linija ${u.linija} izvučenog teksta (naziv)${lin ? ', red za 2017. na liniji ' + lin : ''}.`));
  if (Object.keys(u.kolicina).length) { const k = el('div', 'stanje'); k.append(el('strong', null, 'Godišnje na dimnjaku (račun, ne merenje)'));
    const ul = el('ul'); for (const [z, ime, jed] of ZAG) { const li = el('li'); li.append(`${ime}: ${kol(u.pre[z][0], jed, ctxRef)} (${ras(u.pre[z], jed, ctxRef)})` + (menja(u) || u.vrsta === 'toplana' ? ` → sa gasom ${kol(u.posle[z][0], jed, ctxRef)}` : '')); ul.append(li); } k.append(ul);
    if (u.biogeni_co2_t) k.append(el('p', 'mali', `Biogeni CO₂ iz drveta i peleta, vođen odvojeno: oko ${broj(u.biogeni_co2_t)} t.`)); s.append(k); }
  for (const n of u.napomene) s.append(el('p', 'mali', n));
  s.append(el('p', 'mali', u.tacka ? `Tačka: ${u.preciznost === 'objekat' ? 'položaj objekta' : 'približno (' + u.preciznost + ')'}; ${u.izvor_tacke}.` : 'Ustanova nema tačku na mapi. Može se postaviti u režimu „Postavi tačku“.'));
  return s;
}
function otvoriUstanovu(i) { const u = G.ustanove[i]; ctxRef.otvoriPanel(u.naziv, 'potrošnja energenata iz plana i račun emisija', [ustanovaDom(u)]);
  if (u.tacka) ctxRef.mapa.flyTo({ center: u.tacka, zoom: Math.max(ctxRef.mapa.getZoom(), 14.2), duration: 1400, essential: true, padding: ctxRef.odmak() }); }

function crtaj() {
  const { el, $, broj } = ctxRef; const telo = $('modTelo'); const g = G.grupe.grad, sel = G.grupe.selo, top = G.grupe.toplana; telo.replaceChildren();
  telo.append(el('p', null, G.pitanje));
  const red = el('div', 'red'); red.style.marginTop = '4px'; const b1 = el('button', 'dugme', `Pre: potrošnja ${G.polazna_godina}`), b2 = el('button', 'dugme', 'Posle: gas u gradu'); b2.id = 'gasPosle';
  b1.setAttribute('aria-pressed', String(!posle)); b2.setAttribute('aria-pressed', String(posle)); b1.onclick = () => { posle = false; crtaj(); sloj(); }; b2.onclick = () => { posle = true; crtaj(); sloj(); }; red.append(b1, b2); telo.append(red);
  telo.append(el('p', 'mali', `${g.ustanova} gradskih ustanova sa sopstvenim gorivom: ${broj(g.kolicina.ugalj)} t uglja, ${broj(g.kolicina.drva)} m³ drva, ${broj(g.kolicina.loz_ulje)} l lož ulja i ${broj(g.kolicina.pelet)} t peleta godišnje.`));
  const t = el('table'); const zag = el('tr'); for (const x of ['Godišnje', 'pre', 'sa gasom', 'manje za']) zag.append(el('th', null, x)); t.append(zag);
  for (const [z, ime, jed] of ZAG) { const tr = el('tr'); const sm = g.smanjenje_pct[z];
    const td1 = el('td', null, kol(g.pre[z][0], jed, ctxRef)); td1.append(el('small', null, ras(g.pre[z], jed, ctxRef)));
    const td2 = el('td', null, kol(g.posle_gas[z][0], jed, ctxRef)); td2.append(el('small', null, ras(g.posle_gas[z], jed, ctxRef)));
    const td3 = el('td', null, broj(sm[0], sm[0] > 99 ? 1 : 0) + ' %'); td3.append(el('small', null, `${broj(sm[1], sm[1] > 98 ? 1 : 0)} – ${broj(sm[2], sm[2] > 98 ? 1 : 0)} %`));
    if (posle) td2.style.fontWeight = '600'; else td1.style.fontWeight = '600'; tr.append(el('td', null, ime), td1, td2, td3); t.append(tr); }
  telo.append(t);
  telo.append(el('p', 'mali', `Sitan broj je raspon: najniža i najviša kombinacija pretpostavki. Za isti posao treba oko ${broj(g.gas_mwh[0] / 1000, 1)} GWh gasa godišnje (${broj(g.gas_mwh[1] / 1000, 1)} – ${broj(g.gas_mwh[2] / 1000, 1)}).`));
  telo.append(el('p', 'mali', `Van scenarija: ${sel.ustanova} seoskih škola ostaje na uglju i drvima (PM2,5 oko ${kol(sel.pre.pm25[0], 'kg', ctxRef)} godišnje). Gradska toplana je 2017. sama ispuštala oko ${kol(top.pre.pm25[0], 'kg', ctxRef)} PM2,5; od 2022. radi na biomasu, pa se vodi odvojeno.`));
  const sp = el('div', 'spisak'); const max = Math.max(...G.ustanove.filter(u => u.vrsta !== 'toplana').map(u => u.pre.pm25[0]));
  G.ustanove.map((u, i) => ({ u, i })).filter(x => Object.keys(x.u.kolicina).length).sort((a, b) => b.u.pre.pm25[0] - a.u.pre.pm25[0]).forEach(({ u, i }) => {
    const b = el('button'); const sred = el('span'); sred.append(u.naziv.replace(/"/g, '').replace(/\s+/g, ' '));
    const tr = el('div', 'traka'); const ti = el('i'); const v = vrednost(u, 'pm25')[0]; ti.style.width = Math.max(1, Math.min(100, v / max * 100)) + '%'; ti.style.setProperty('--b', posle && menja(u) ? BOJA_POSLE : BOJA_PRE); tr.append(ti); sred.append(tr);
    b.append(sred, el('small', null, kol(v, 'kg', ctxRef) + (u.tacka ? '' : ' · bez tačke'))); b.onclick = () => otvoriUstanovu(i); sp.append(b); });
  telo.append(el('p', 'mali', 'PM2,5 po ustanovi (klik otvara brojeve iz plana):'), sp);
  const det = el('details'); det.append(el('summary', null, 'Podaci, metod, raspon i šta ovo nije')); const ul = el('ul');
  const stavka = (a, b) => { const li = el('li'); li.append(el('strong', null, a + ': '), b); ul.append(li); };
  stavka('Podaci', G.podaci + ' ' + G.zbirna_tabela_napomena); stavka('Metod', G.metod + ' ' + G.pravilo_grad); stavka('Raspon', G.raspon);
  for (const x of G.sta_nije) stavka('Šta ovo nije', x);
  det.append(ul);
  const pt = el('table'); const pz = el('tr'); for (const x of ['Pretpostavka', 'vrednost', 'raspon']) pz.append(el('th', null, x)); pt.append(pz);
  for (const [k, [ime, jed]] of Object.entries(GORIVO)) { const e = G.energija[k].gj, mn = k === 'loz_ulje' ? 1000 : 1; const tr = el('tr');
    tr.append(el('td', null, `${ime}, ${k === 'loz_ulje' ? 'MJ/l' : 'GJ/' + jed}${G.energija[k].potvrdjeno ? '' : ' *'}`), el('td', null, broj(e[0] * mn, 1)), el('td', null, `${broj(e[1] * mn, 1)} – ${broj(e[2] * mn, 1)}`)); pt.append(tr); }
  for (const [k, e] of Object.entries(G.stepen_korisnosti)) { const tr = el('tr'); tr.append(el('td', null, `stepen korisnosti, ${(GORIVO[k] || ['gas'])[0]} *`), el('td', null, broj(e[0], 2)), el('td', null, `${broj(e[1], 2)} – ${broj(e[2], 2)}`)); pt.append(tr); }
  det.append(pt, el('p', 'mali', '* nije potvrđeno izvorom; pretpostavka autora računa. Faktori emisije su iz priručnika EMEP/EEA 2023 (tabele 3-20, 3-24, 3-25, 3-26, 3-46, 3-48 i 4-1), a toplotne moći i CO₂ iz IPCC 2006.'));
  const izv = el('p', 'mali', 'Izvori: '); G.izvori.forEach((x, j) => { const a = el('a', null, x.naziv); a.href = x.url; a.target = '_blank'; a.rel = 'noopener'; izv.append(j ? '; ' : '', a); }); det.append(izv);
  const pk = el('p', 'mali', 'Plan kaže: '); pk.append(G.plan_kaze.map(c => `„${c.citat}“ (linija ${c.linija})`).join(' · ')); det.append(pk);
  telo.append(det);
}

export async function otvori(ctx) {
  ctxRef = ctx; if (!G) G = await ctx.ucitaj('gas.json'); const { mapa } = ctx;
  for (const s of SKRIVA) if (mapa.getLayer(s)) mapa.setLayoutProperty(s, 'visibility', 'none');
  crtaj(); sloj();
  ctx.klikModa = e => { const r = 8, pog = mapa.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: ['gas-tacno', 'gas-priblizno'] }); if (pog.length) otvoriUstanovu(pog[0].properties.i); return true; };
  ctx.zatvoriPanel(); mapa.flyTo({ center: [20.5135, 43.1375], zoom: 13.6, pitch: 50, bearing: -12, duration: 1800, essential: true, padding: ctx.odmak() });
}
export function zatvori() {
  const { mapa } = ctxRef; for (const s of ['gas-priblizno', 'gas-tacno']) if (mapa.getLayer(s)) mapa.setLayoutProperty(s, 'visibility', 'none');
  for (const s of SKRIVA) if (mapa.getLayer(s)) mapa.setLayoutProperty(s, 'visibility', 'visible');
  ctxRef.klikModa = null; window.__gas = null;
}
