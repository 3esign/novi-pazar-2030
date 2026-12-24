# Plan mape po fazama

Napisano 24.12.2026. Cilj je najbolja interaktivna 3D mapa jednog gradskog plana: da se na reljefu vidi šta je plan rekao, gde, šta se od toga desilo, i šta sledi ako se ništa ne promeni.

Tri pravila važe u svakoj fazi:

1. **Svaki znak na mapi ima izvor, datum i oznaku preciznosti.** Prsten na naselju nikad ne izgleda kao položaj objekta.
2. **Stranica ostaje statična i samostalna.** Bez ključeva, bez spoljnih servisa pri otvaranju, bez praćenja posetilaca. Teški račun se radi unapred i u repozitorijum ide gotov rezultat.
3. **Predikcija ide samo uz istorijski niz i prikazan raspon nesigurnosti.** Gde niza nema, radi se scenario („šta ako“) i tako se i zove.

## Faza 0: kostur (urađeno)

3D teren doline Raške, 588 stavki plana i 98 naselja, filteri po statusu i temi, boja po stanju 2026, panel sa citatom iz plana i izvorima. Radi na širini računara i telefona, provereno snimcima. Tehnologija je izabrana merenjem (`IZBOR_TEHNOLOGIJE.md`).

## Faza 1: mapa koja se čita (urađeno 24.12.2026)

- **Teren iz Copernicus DEM GLO-30**, sopstvenom obradom (`tools/gradi_teren.py`), zum 8–12. Zum 13 nije pravljen: pločica zuma 12 ima 28 m po pikselu, koliko i izvor, pa bi zum 13 bio samo razvučena ista slika. Teren je sa 14 MB pao na 5,5 MB.
- **Zgrade grada u 2,5D** iz OpenStreetMap-a: 23.788 otisaka. Izmereno: visinu ili spratnost ima 19 zgrada, pa je visina svuda pretpostavka; u 59 od 98 naselja nema ucrtanih zgrada. Dopuna iz Overture Maps nije urađena, jer čitanje njihovog formata traži novu zavisnost.
- **Gužva u centru:** razvlačenje prstena u kružiće od zuma 13,6, pretraga po svih 1.371 zapisu, adresa `#s=<oznaka>` koja vodi pravo na stavku.
- **Postavi tačku:** režim za 241 mesto (332 zapisa) kojih nema u OpenStreetMap-u; rezultat je fajl, a `tools/primeni_tacke.py` ga prima uz proveru slaganja.
- **Vođena tura:** osam kadrova.
- **Sunce po satu:** senka reljefa iz unapred izračunatog horizonta, mapa sati sunca, klik na mesto.

Šta je sunce pokazalo: pretpostavka iz prvog plana, da reljef zimi dugo drži kotlinu u senci, **nije se potvrdila**. Gradski trg 21. decembra po računu ima direktno sunce osam sati od mogućih 8 h 50 min. Duge senke imaju severne padine i uske doline, ne dno kotline.

## Objava i telefon (urađeno 24.12.2026)

Mapa je na adresi <https://3esign.github.io/novi-pazar-2030/>. Na telefonu su režimi i stavke u donjem listu koji se povlači, dodir ima širi krug pogotka, a gustina crtanja je ograničena. Servisni radnik čuva mapu za rad bez mreže; cela mapa (oko 15 MB) može da se sačuva jednim dugmetom. Dodati su položaj uređaja, deljenje stavke i slika uz vezu. Provereno u emulaciji telefona; brzina na pravom telefonu nije merena.

## Faza 2: trase i površine

Plan ima 70 stavki koje su linija ili površina: tri obilaznice, državni putevi, dalekovodi, gasovod, zone, 26 parkirališta sa katastarskim parcelama.

- Gde trasa postoji u OpenStreetMap-u, uzima se odatle.
- Gde ne postoji, crta se prema planskim kartama i opisu u planu, sa oznakom **„skica trase, nije projekat“** i izvorom skice.
- Linije se polažu po terenu; merenje je pokazalo da MapLibre to radi bez dodatnog koda.

## Faza 3: vreme

Klizač 2021–2030 sa dve trake: **šta je plan rekao** i **šta se desilo**.

- Rok ima samo 96 od 443 planirane stavke, pa prva traka pokriva petinu plana i to mora da piše na njoj.
- Druga traka se puni iz stanja 2026: godine završetka, početka radova, tendera. Svaka sa izvorom.
- Stanje se osvežava jednom godišnje istim postupkom, pa mapa vremenom postaje hronika plana.

## Faza 4: projekcije, predikcije i simulacije

Poređano po tome koliko podaci stvarno nose. Ocena je iz pregleda otvorenih izvora od 24.12.2026.

| Pitanje | Podaci | Šta je moguće | Ocena |
|---|---|---|---|
| **Koliko je plana ostvarivo do 2030?** | Stanje 2026: 9 završenih od 141 projekta za pet godina | Ekstrapolacija tempa po temama, sa širokim rasponom | scenario „ako se tempo ne promeni“ |
| **Šta gasifikacija menja na dimnjacima?** (urađeno 24.12.2026) | Tabela plana: potrošnja goriva 2015–2017 za 71 korisnika budžeta, od toga 41 sa sopstvenim gorivom | Račun emisija pre i posle gasa po ustanovi, sa rasponom; režim „Gas“ na mapi | scenario iz brojeva plana; nije model širenja zagađenja |
| **Zašto se zagađenje zadržava u kotlini?** | Teren 30 m; ERA5-Land od 1950. na oko 11 km | Prikaz „bazena“ hladnog vazduha iz oblika terena | ilustracija; mreža od 11 km ne vidi kotlinu. Senka reljefa to ne objašnjava (vidi Fazu 1) |
| **Koliko obilaznica skraćuje put?** | Mreža puteva iz OpenStreetMap-a; brojanje saobraćaja 2021. (10.633 vozila dnevno kod Banje) | Vreme putovanja i izohrone pre i posle, izračunate unapred | realno za vreme putovanja; opterećenje se ne može predvideti iz godišnjeg proseka |
| **Kuda ide stanovništvo sela?** | Plan: 2002. i 2011. za 99 naselja; popis 2022. po naseljima treba naći u bazi RZS | Trend po naselju sa rasponom, stubovi na mapi | delimično; tri tačke u vremenu daju trend, ne prognozu |
| **Gde se sunce isplati?** | PVGIS (API bez ključa) | Godišnja proizvodnja po naselju ili krovu | realno; fizički račun, odgovori se čuvaju unapred |
| **Šta ako Raška poraste?** | Teren 30 m; JRC Global Surface Water 1984–2024 | Prikaz „voda viša za X metara“ | ilustracija; teren od 30 m je pregrub za poplavu u gradu, i bez vodostaja nema provere |
| **Potresi** | Katalozi USGS i EMSC bez ključa (793 događaja M≥3 u krugu od 1,5° od 1980) | Mapa istorijskih potresa | prikaz prošlosti; predikcije nema |
| **Klizišta** | Javni katastar nije nađen | – | ne |

Prva simulacija je urađena: **gasifikacija javnih kotlarnica**. Oslanja se na brojeve iz samog plana i tiče se najskuplje stavke plana koja ima iznos (gasovod, 40 mil. EUR). Sledeća po snazi podataka je vreme putovanja sa obilaznicom i bez nje.

Uz svaku simulaciju na ekranu stoji pet stvari: pitanje, podaci, metod, raspon nesigurnosti i jedna rečenica „šta ovo nije“.

## Tehnika

- Osnova: MapLibre GL JS, lokalno u repozitorijumu.
- deck.gl samo ako simulacija traži sloj koji MapLibre nema (čestice, gusta mreža stubova), i to u verziji koja je prošla probu. Verzija 9.4.3 nije iscrtala teren.
- Račun unapred u Pythonu; u repozitorijum ide rezultat i skripta koja ga pravi.
- Podloga većeg obima (zgrade, putna mreža) kao jedan PMTiles fajl; GitHub Pages podržava delimično čitanje fajla. Granica sajta je 1 GB.
- Živi podaci (vazduh, vreme) samo na izričit klik posetioca, jer tada njegov pregledač zove treći servis.

## Šta ostaje van mape

- Privatni izvori i senzori ne ulaze u javni repozitorijum.
- Lični podaci se ne objavljuju. Iz teksta se uklanjaju kontakti.
- Mapa ne ocenjuje ljude ni ustanove. Pokazuje šta piše u planu i šta se može naći u javnim izvorima.
