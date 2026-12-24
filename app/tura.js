// Vodjena tura: osam kadrova kamere sa kratkim tekstom.
// Stanje 2026 se ne prepisuje ovde: cita se iz data/stanje_2026.json po rednom broju projekta, pa tura prati podatke.
const KADROVI = [
  { naslov: 'Kotlina', kamera: { center: [20.5119, 43.138], zoom: 10.6, pitch: 62, bearing: -20 },
    tekst: m => `Novi Pazar leži u kotlini između Golije, Rogozne i Pešterske visoravni. Plan održivog razvoja 2021–2030 je pročitan red po red: ${m.popis.zapisa} zapisa ima mesto na terenu, a ${m.mapa.stavki} stavki je dobilo tačku na ovoj mapi. Narandžasto je planirano, plavo postojeće, crveno problem.` },
  { naslov: 'Bolnički krug', kamera: { center: [20.5117, 43.1332], zoom: 15.4, pitch: 60, bearing: 35 }, stanje: 24,
    tekst: () => 'Na jednom mestu plan ređa bolnicu, dom zdravlja, trafostanicu, toplanu i parking garažu. Ovo je najgušće mesto plana i jedno od retkih gde su tačke na samim objektima.' },
  { naslov: 'Toplana na biomasu', kamera: { center: [20.516, 43.141], zoom: 13.7, pitch: 58, bearing: -30 }, stanje: 37,
    tekst: () => 'Plan predviđa toplanu na biomasu od 8 MW sa gasnim kotlovima u rezervi i novi toplovod. Samo postrojenje nema tačku na mapi: „Gradska toplana“ ne postoji pod tim imenom u OpenStreetMap-u.' },
  { naslov: 'Obilaznice', kamera: { center: [20.487, 43.127], zoom: 12.5, pitch: 62, bearing: 150 }, stanje: 105,
    tekst: () => 'Plan navodi tri obilaznice: severozapadnu, jugoistočnu i onu oko manastira Sopoćani. Trase još nisu ucrtane na mapi; prstenovi stoje na naseljima kroz koja prolaze.' },
  { naslov: 'Put ka Ribariću', kamera: { center: [20.468, 43.052], zoom: 11.1, pitch: 66, bearing: 195 }, stanje: 98,
    tekst: () => 'Državni put IB-22 ide od Raške preko Novog Pazara do Ribarića na jezeru Gazivode. Plan traži njegovu rehabilitaciju.' },
  { naslov: 'Gasovod', kamera: { center: [20.63, 43.175], zoom: 10.8, pitch: 68, bearing: 72 }, stanje: 32,
    tekst: () => 'Najskuplja stavka plana koja ima iznos: razvodni gasovod Aleksandrovac – Brus – Novi Pazar – Tutin, 40 miliona evra, nosilac JP Srbijagas. Dolazi sa istoka, preko Kopaonika. Šta bi gas promenio na dimnjacima javnih ustanova pokazuje režim „Gas“.' },
  { naslov: 'Deponije', kamera: { center: [20.571, 43.213], zoom: 12.7, pitch: 60, bearing: 15 }, stanje: 45,
    tekst: () => 'Plan traži sanaciju deponije Batnjik (prsten na naselju) i sanaciju ili izmeštanje deponije Golo brdo. Golo brdo nema tačku na mapi, jer ga pod tim imenom nema u OpenStreetMap-u.' },
  { naslov: 'Šta još fali', kamera: { center: [20.5119, 43.138], zoom: 12.9, pitch: 50, bearing: 0 }, postavi: true,
    tekst: m => `${m.bez_tacke.zapisa} zapisa iz plana nema tačku. Za ${m.bez_tacke.po_razlogu['plan ne navodi mesto']} plan ne kaže gde, a ${m.bez_tacke.po_razlogu['mesto nije nadjeno u OSM ni u GeoNames']} su škole, ambulante, trafostanice i parcele kojih nema u OpenStreetMap-u. Njih mogu da postave ljudi koji poznaju grad.` }
];
let ctxRef = null, i = 0;

function prikazi() {
  const { el, $, mapa, stanja, podaci, STANJE, meta } = ctxRef; const k = KADROVI[i]; const telo = $('modTelo'); telo.replaceChildren();
  telo.append(el('p', 'mali', `${i + 1} od ${KADROVI.length}`));
  const h = el('h3', null, k.naslov); h.style.cssText = 'margin:0 0 4px;font-size:16px'; telo.append(h, el('p', null, k.tekst(meta)));
  if (k.stanje != null && stanja[k.stanje]) { const s = stanja[k.stanje]; const kut = el('div', 'stanje'); const jak = el('strong'); const t = el('i'); t.style.setProperty('--b', STANJE[s.status] || '#8b949e');
    jak.append(t, `Stanje 2026: ${s.status}${s.godina ? ' (' + s.godina + ')' : ''}`); kut.append(jak);
    const rec = String(s.stanje || '').split(/(?<=[.!?])\s+/).slice(0, 2).join(' '); if (rec) kut.append(el('p', null, rec));
    const f = podaci.features.find(x => x.properties.stanje === k.stanje);
    const dole = el('p', 'mali', `${s.izvori.length} ${s.izvori.length === 1 ? 'izvor' : 'izvora'} · `);
    const id = f ? f.properties.id : (s.zapisi || [])[0];        // projekat bez tacke na mapi i dalje ima zapis u popisu
    if (id) { const b = el('button', 'veza', 'ceo nalaz i izvori'); b.onclick = () => ctxRef.idiNa(id, { prelet: false }); dole.append(b); }
    kut.append(dole); telo.append(kut); }
  if (k.postavi) { const b = el('button', 'dugme glavno', 'Otvori „Postavi tačku“'); b.style.marginTop = '6px'; b.onclick = () => ctxRef.mod('postavi'); telo.append(b); }
  const red = el('div', 'red'); const nazad = el('button', 'dugme', '‹ Prethodno'), dalje = el('button', 'dugme glavno', i === KADROVI.length - 1 ? 'Na početak' : 'Sledeće ›'); dalje.id = 'turaDalje';
  nazad.disabled = i === 0; nazad.onclick = () => idi(i - 1); dalje.onclick = () => idi((i + 1) % KADROVI.length); dalje.style.marginLeft = 'auto'; red.append(nazad, dalje); telo.append(red);
  const tk = el('div', 'tacke'); KADROVI.forEach((_, j) => tk.append(el('i', j === i ? 'sad' : ''))); telo.append(tk);
  mapa.flyTo({ ...k.kamera, duration: 3200, curve: 1.3, essential: true, padding: ctxRef.odmak() });
  history.replaceState(null, '', '#tura=' + (i + 1)); window.__tura = { i, naslov: k.naslov };
}
function idi(j) { i = Math.max(0, Math.min(KADROVI.length - 1, j)); ctxRef.zatvoriPanel(); prikazi(); }

export async function otvori(ctx, arg) { ctxRef = ctx; const n = parseInt(arg, 10); i = n >= 1 && n <= KADROVI.length ? n - 1 : 0; prikazi(); }
export function zatvori() { window.__tura = null; }
