// Sunce po satu: polozaj sunca za dan i sat, sencenje reljefa po tom pravcu i senka koju baca reljef.
// Senka se racuna iz rastera horizonta (data/horizont), izracunatog unapred iz Copernicus DEM GLO-30.
const RAD = Math.PI / 180;
const TRG = [20.5122, 43.1367];                 // gradski trg, tacka za koju se ispisuje trajanje sunca

// Polozaj sunca: pojednostavljene astronomske formule (srednja anomalija, eklipticka duzina, zvezdano vreme).
export function polozaj(ms, lat, lon) {
  const d = ms / 86400000 + 2440587.5 - 2451545.0;
  const g = (357.529 + 0.98560028 * d) * RAD, q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * RAD, e = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = 18.697374558 + 24.06570982441908 * d, H = (gmst * 15 + lon) * RAD - ra, f = lat * RAD;
  const alt = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(f) - Math.sin(f) * Math.cos(H));
  return { alt: alt / RAD, az: ((az / RAD) % 360 + 360) % 360 };
}
// Srednjoevropsko vreme: letnje racunanje od poslednje nedelje marta do poslednje nedelje oktobra (01:00 UTC).
export function pomakSati(g, m, dan) {
  const posl = mes => { const d = new Date(Date.UTC(g, mes + 1, 0)); return d.getUTCDate() - d.getUTCDay(); };
  const t = Date.UTC(g, m - 1, dan, 12); return t >= Date.UTC(g, 2, posl(2), 1) && t < Date.UTC(g, 9, posl(9), 1) ? 2 : 1;
}
const msZa = (datum, minuta) => { const [g, m, d] = datum.split('-').map(Number); return Date.UTC(g, m - 1, d, 0, minuta) - pomakSati(g, m, d) * 3600000; };
const hm = min => { min = Math.round(min); return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0'); };
const trajanje = min => `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')} min`;
const STRANA = ['sever', 'severoistok', 'istok', 'jugoistok', 'jug', 'jugozapad', 'zapad', 'severozapad'];
const SKALA_SATI = [[0, [49, 46, 129]], [2, [124, 58, 237]], [4, [219, 39, 119]], [6, [249, 115, 22]], [8, [250, 204, 21]], [11, [254, 249, 195]]];

let H = null, stanje = null, ctxRef = null, platno = null, g2 = null, slika = null, igra = 0;

async function ucitajHorizont(ctx) {
  if (H) return H;
  const m = await ctx.ucitaj('horizont/horizont.json'); const W = m.sirina, V = m.visina, sl = [];
  for (const ime of m.slika) {
    const img = new Image(); img.src = ctx.KOREN + 'data/horizont/' + ime; await img.decode();
    const c = document.createElement('canvas'); c.width = W; c.height = V; const k = c.getContext('2d', { willReadFrequently: true }); k.drawImage(img, 0, 0);
    const d = k.getImageData(0, 0, W, V).data;
    for (let kan = 0; kan < 3; kan++) { const a = new Uint8Array(W * V); for (let i = 0; i < W * V; i++) a[i] = d[i * 4 + kan]; sl.push(a); }
  }
  const my = la => Math.log(Math.tan(Math.PI / 4 + la * RAD / 2));
  return H = { m, W, V, sl, az0: m.azimuti[0], korak: m.azimuti[1] - m.azimuti[0], n: m.azimuti.length,
    indeks: (lon, lat) => { const [w, s, e, n] = m.okvir; if (lon < w || lon > e || lat < s || lat > n) return -1;
      const x = Math.min(W - 1, Math.floor((lon - w) / (e - w) * W)), y = Math.min(V - 1, Math.floor((my(n) - my(lat)) / (my(n) - my(s)) * V)); return y * W + x; } };
}
// ugao horizonta (u jedinicama bajta) za azimut: linearno izmedju dva susedna pravca
function slojevi(az) { const f = Math.max(0, Math.min(H.n - 1.0001, (az - H.az0) / H.korak)); const i = Math.floor(f); return [H.sl[i], H.sl[i + 1], f - i]; }

function danPregled(datum) {
  // sunce po minutima dana (korak 10 min) + broj koraka direktnog sunca po pikselu
  const koraci = []; for (let t = 0; t < 1440; t += 10) { const p = polozaj(msZa(datum, t), TRG[1], TRG[0]); if (p.alt > 0) koraci.push({ t, ...p }); }
  const N = H.W * H.V, br = new Uint8Array(N);
  for (const k of koraci) { const [A, B, u] = slojevi(k.az); const prag = k.alt / H.m.skala_step; for (let i = 0; i < N; i++) if (A[i] + (B[i] - A[i]) * u < prag) br[i]++; }
  return { koraci, br, izlazak: koraci.length ? koraci[0].t : null, zalazak: koraci.length ? koraci[koraci.length - 1].t + 10 : null };
}
// za jednu tacku: prvi i poslednji minut direktnog sunca i ukupno trajanje (korak 2 min)
function tackaDan(datum, lon, lat) {
  const i = H.indeks(lon, lat); if (i < 0) return null; let prvi = null, posl = null, uk = 0, dan = 0;
  for (let t = 0; t < 1440; t += 2) { const p = polozaj(msZa(datum, t), lat, lon); if (p.alt <= 0) continue; dan += 2;
    const [A, B, u] = slojevi(p.az); if ((A[i] + (B[i] - A[i]) * u) * H.m.skala_step < p.alt) { if (prvi == null) prvi = t; posl = t + 2; uk += 2; } }
  return { prvi, posl, uk, dan };
}

function crtaj() {
  const { datum, minuta, prikaz } = stanje; const N = H.W * H.V, px = slika.data; let uSenci = 0; const p = polozaj(msZa(datum, minuta), TRG[1], TRG[0]);
  if (prikaz === 'sati') {
    const br = stanje.dan.br;
    for (let i = 0; i < N; i++) { const sati = br[i] / 6; let a = SKALA_SATI[0], b = SKALA_SATI[SKALA_SATI.length - 1];
      for (let k = 0; k < SKALA_SATI.length - 1; k++) if (sati >= SKALA_SATI[k][0] && sati <= SKALA_SATI[k + 1][0]) { a = SKALA_SATI[k]; b = SKALA_SATI[k + 1]; break; }
      const u = Math.max(0, Math.min(1, (sati - a[0]) / Math.max(1e-6, b[0] - a[0]))), j = i * 4;
      px[j] = a[1][0] + (b[1][0] - a[1][0]) * u; px[j + 1] = a[1][1] + (b[1][1] - a[1][1]) * u; px[j + 2] = a[1][2] + (b[1][2] - a[1][2]) * u; px[j + 3] = 175; }
  } else if (p.alt <= 0) { for (let i = 0; i < N; i++) { const j = i * 4; px[j] = 14; px[j + 1] = 18; px[j + 2] = 44; px[j + 3] = 150; } uSenci = N; }
  else { const [A, B, u] = slojevi(p.az), prag = p.alt / H.m.skala_step;
    for (let i = 0; i < N; i++) { const j = i * 4, s = A[i] + (B[i] - A[i]) * u >= prag; px[j] = 22; px[j + 1] = 26; px[j + 2] = 60; px[j + 3] = s ? 128 : 0; if (s) uSenci++; } }
  g2.putImageData(slika, 0, 0);
  const mapa = ctxRef.mapa, izv = mapa.getSource('senka'); if (izv) { izv.play(); mapa.once('render', () => izv.pause()); mapa.triggerRepaint(); }
  // sencenje nagiba prati sunce
  const nocu = p.alt <= 0;
  mapa.setPaintProperty('sencenje', 'hillshade-illumination-direction', nocu ? 315 : p.az);
  mapa.setPaintProperty('sencenje', 'hillshade-illumination-altitude', nocu ? 40 : Math.max(4, Math.min(80, p.alt)));
  mapa.setPaintProperty('sencenje', 'hillshade-exaggeration', prikaz === 'sati' ? 0.3 : 0.55);
  ispis(p, uSenci / N);
  window.__sunce = { datum, minuta, alt: +p.alt.toFixed(2), az: +p.az.toFixed(1), uSenci: +(uSenci / N).toFixed(3), prikaz };
}

function ispis(p, udeo) {
  const { $ } = ctxRef; $('sunSat').textContent = hm(stanje.minuta);
  $('sunPolozaj').textContent = p.alt <= 0 ? 'Sunce je ispod horizonta.' : `Sunce je ${p.alt.toFixed(1).replace('.', ',')}° iznad horizonta, na ${STRANA[Math.round(p.az / 45) % 8]}u (${Math.round(p.az)}°).`;
  $('sunSenka').textContent = stanje.prikaz === 'sati' ? 'Boja pokazuje koliko sati direktnog sunca svako mesto dobija tog dana.' : p.alt <= 0 ? '' : `U senci reljefa je ${Math.round(udeo * 100)} % prikazanog područja.`;
}
function ispisDana() {
  const { $ } = ctxRef; const t = tackaDan(stanje.datum, TRG[0], TRG[1]); const [g, m, d] = stanje.datum.split('-').map(Number);
  $('sunDan').textContent = !t || t.prvi == null ? 'Gradski trg tog dana nema direktnog sunca.' :
    `Gradski trg: direktno sunce od ${hm(t.prvi)} do ${hm(t.posl)}, ukupno ${trajanje(t.uk)}. Bez reljefa bi ga bilo ${trajanje(t.dan)}. Vreme je srednjoevropsko (UTC+${pomakSati(g, m, d)}).`;
  window.__sunceDan = t;
}

function postaviDatum(datum) {
  stanje.datum = datum; stanje.dan = danPregled(datum); const { $ } = ctxRef; const kl = $('sunKlizac');
  kl.min = Math.max(0, (stanje.dan.izlazak ?? 360) - 40); kl.max = Math.min(1430, (stanje.dan.zalazak ?? 1080) + 40);
  stanje.minuta = Math.max(+kl.min, Math.min(+kl.max, stanje.minuta)); kl.value = stanje.minuta; $('sunDatum').value = datum; ispisDana(); crtaj();
}

export async function otvori(ctx) {
  ctxRef = ctx; const { mapa, el, $ } = ctx; await ucitajHorizont(ctx);
  const telo = $('modTelo'); const dan = new Date(); const danas = `${dan.getFullYear()}-${String(dan.getMonth() + 1).padStart(2, '0')}-${String(dan.getDate()).padStart(2, '0')}`;
  stanje = stanje || { datum: danas, minuta: 10 * 60, prikaz: 'senka', dan: null };
  telo.replaceChildren();
  const r1 = el('div', 'red'); r1.style.marginTop = '0'; const dat = el('input'); dat.type = 'date'; dat.id = 'sunDatum'; dat.setAttribute('aria-label', 'Dan'); r1.append(dat);
  const god = stanje.datum.slice(0, 4);
  for (const [ime, md] of [['21. dec', '12-21'], ['21. mar', '03-21'], ['21. jun', '06-21']]) { const b = el('button', 'cip', ime); b.onclick = () => postaviDatum(`${god}-${md}`); r1.append(b); }
  const r2 = el('div'); r2.style.cssText = 'display:flex;align-items:center;gap:10px;margin-top:8px';
  const sat = el('span', 'sat'); sat.id = 'sunSat'; const pusti = el('button', 'dugme', '▶ Pusti dan'); pusti.id = 'sunPusti';
  r2.append(sat, pusti);
  const kl = el('input'); kl.type = 'range'; kl.id = 'sunKlizac'; kl.step = 10; kl.setAttribute('aria-label', 'Sat');
  const pol = el('p'); pol.id = 'sunPolozaj'; const sen = el('p'); sen.id = 'sunSenka'; const dn = el('p', 'mali'); dn.id = 'sunDan';
  const r3 = el('div', 'red');
  const b1 = el('button', 'dugme', 'Senka u ovom satu'), b2 = el('button', 'dugme', 'Sati sunca tog dana');
  const prik = v => { stanje.prikaz = v; b1.setAttribute('aria-pressed', String(v === 'senka')); b2.setAttribute('aria-pressed', String(v === 'sati')); leg.style.display = v === 'sati' ? 'block' : 'none'; crtaj(); };
  b1.onclick = () => prik('senka'); b2.onclick = () => prik('sati'); r3.append(b1, b2);
  const leg = el('div'); leg.id = 'sunLegenda'; const sk = el('div', 'skala'); sk.style.background = `linear-gradient(90deg,${SKALA_SATI.map(([h, c]) => `rgb(${c.join(',')}) ${h / 11 * 100}%`).join(',')})`;
  const sl = el('div', 'mali'); sl.style.cssText = 'display:flex;justify-content:space-between'; sl.append(el('span', null, '0 h'), el('span', null, '5,5 h'), el('span', null, '11 h i više')); leg.append(sk, sl);
  const sav = el('p', 'mali', 'Klikni bilo gde na mapu da vidiš kada to mesto izlazi iz senke i koliko sunca dobija tog dana.');
  const det = el('details'); det.append(el('summary', null, 'Podaci, metod i granice'));
  const ul = el('ul');
  for (const [a, b] of [['Pitanje', 'Kada reljef zaklanja sunce i koliko direktnog sunca koji kraj dobija u izabranom danu?'],
    ['Podaci', `Copernicus DEM GLO-30. Ugao horizonta je izračunat unapred na mreži od ${Math.round(H.m.korak_m)} m, u ${H.n} pravaca na svakih ${H.korak}°, do ${H.m.domet_km} km daljine, na stvarnim visinama (bez uveličanja reljefa na mapi).`],
    ['Metod', 'Položaj sunca po pojednostavljenim astronomskim formulama. Mesto je u senci kad je sunce niže od horizonta u tom pravcu.'],
    ['Nesigurnost', 'Mreža od 126 m i korak pravca od 10° pomeraju ivicu senke za desetak minuta (procena, nije mereno na terenu). Uske doline i kratke padine se ne vide.'],
    ['Šta ovo nije', 'Ne računa zgrade, drveće, maglu, oblake ni zagađenje. Ne govori o temperaturi ni o tome koliko se dugo hladan vazduh zadržava u kotlini.']]) { const li = el('li'); li.append(el('strong', null, a + ': '), b); ul.append(li); }
  det.append(ul);
  telo.append(r1, r2, kl, pol, sen, r3, leg, dn, sav, det);

  if (!platno) { platno = document.createElement('canvas'); platno.width = H.W; platno.height = H.V; g2 = platno.getContext('2d'); slika = g2.createImageData(H.W, H.V); }
  const [w, s, e, n] = H.m.okvir;
  if (!mapa.getSource('senka')) mapa.addSource('senka', { type: 'canvas', canvas: platno, coordinates: [[w, n], [e, n], [e, s], [w, s]], animate: false });
  if (!mapa.getLayer('senka')) mapa.addLayer({ id: 'senka', type: 'raster', source: 'senka', paint: { 'raster-opacity': 1, 'raster-fade-duration': 0, 'raster-resampling': 'linear' } }, mapa.getLayer('granica') ? 'granica' : undefined);
  mapa.setLayoutProperty('senka', 'visibility', 'visible');

  dat.onchange = () => { if (dat.value) postaviDatum(dat.value); };
  kl.oninput = () => { stanje.minuta = +kl.value; crtaj(); };
  pusti.onclick = () => { if (igra) { clearInterval(igra); igra = 0; pusti.textContent = '▶ Pusti dan'; return; }
    pusti.textContent = '❚❚ Stani'; if (stanje.minuta >= +kl.max - 10) stanje.minuta = +kl.min;
    igra = setInterval(() => { stanje.minuta += 10; if (stanje.minuta > +kl.max) { stanje.minuta = +kl.max; clearInterval(igra); igra = 0; pusti.textContent = '▶ Pusti dan'; } kl.value = stanje.minuta; crtaj(); }, 140); };
  ctx.klikModa = ev => { const { lng, lat } = ev.lngLat; const t = tackaDan(stanje.datum, lng, lat); if (!t) return false;
    new ctx.maplibregl.Popup({ maxWidth: '250px' }).setLngLat(ev.lngLat).setText(t.prvi == null ? `Ovde ${stanje.datum.split('-').reverse().join('.')} nema direktnog sunca.` :
      `Ovde ${stanje.datum.split('-').reverse().join('.')}: sunce od ${hm(t.prvi)} do ${hm(t.posl)}, ukupno ${trajanje(t.uk)} (bez reljefa ${trajanje(t.dan)}).`).addTo(mapa); return true; };
  b1.setAttribute('aria-pressed', String(stanje.prikaz === 'senka')); b2.setAttribute('aria-pressed', String(stanje.prikaz === 'sati')); leg.style.display = stanje.prikaz === 'sati' ? 'block' : 'none';
  postaviDatum(stanje.datum);
  if (mapa.getZoom() > 12.2) mapa.easeTo({ center: [20.5119, 43.138], zoom: 11.2, pitch: 58, duration: 1200, padding: ctx.odmak() });
}

export function zatvori() {
  const mapa = ctxRef.mapa; if (igra) { clearInterval(igra); igra = 0; }
  if (mapa.getLayer('senka')) mapa.setLayoutProperty('senka', 'visibility', 'none');
  mapa.setPaintProperty('sencenje', 'hillshade-illumination-direction', 315); mapa.setPaintProperty('sencenje', 'hillshade-illumination-altitude', 40); mapa.setPaintProperty('sencenje', 'hillshade-exaggeration', ['interpolate', ['linear'], ['zoom'], 12, 0.4, 15, 0.18]);
  ctxRef.klikModa = null; window.__sunce = null;
}
