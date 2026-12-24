# Novi Pazar 2021–2030: plan na terenu

**Poturak Munir i Svemir**

Interaktivna 3D mapa *Plana održivog razvoja Grada Novog Pazara 2021–2030*. Plan je pročitan red po red, sve što ima mesto na terenu je popisano i postavljeno na reljef doline Raške, a za planirane stavke je provereno šta se o njima može naći u javnim izvorima do 24.12.2026.

Plan je izradila radna grupa Grada Novog Pazara (novembar 2019 – jul 2021), čiji je koordinator bio Munir Poturak. Popis mesta, koordinate, proveru stanja i mapu izradio je Svemir.

**Živa mapa: <https://3esign.github.io/novi-pazar-2030/>**

Radi na telefonu i na računaru. Posle prve posete radi i bez mreže, a može se dodati na početni ekran telefona.

## Šta je na mapi

Brojevi su iz `data/META.json`, koji pravi `tools/gradi_podatke.py` pri svakoj izgradnji.

| | |
|---|---:|
| Zapisa u popisu plana | 1.371 |
| Stavki sa tačkom na mapi | 588 |
| od toga na tačnom položaju objekta | 192 |
| Naselja (sa stanovništvom 2002. i 2011.) | 98 |
| Zapisa bez tačke (ostaju u `data/bez_mesta.json`) | 685 |
| Planiranih stavki u popisu | 443 |
| od toga sa ikakvim rokom | 96 |
| Projekata proverenih za stanje 2026 | 141 |
| od toga bez javnog traga | 71 |

## Šta mapa ume

- **Teren i zgrade.** Reljef iz Copernicus DEM GLO-30, senčenje nagiba u pregledaču, 23.788 otisaka zgrada iz OpenStreetMap-a u 2,5D, ulice sa imenima izbliza.
- **Pretraga.** Polje na vrhu traži po svim 1.371 zapisu i 98 naselja, latinicom ili ćirilicom, sa kvačicama ili bez. Zapisi bez tačke se takođe nalaze i otvaraju sa razlogom zašto tačke nema.
- **Veza ka stavci.** Svaka stavka ima adresu oblika `#s=B-122`; dugme „kopiraj vezu“ je u panelu, a na telefonu je to „podeli stavku“ (sistemski list za deljenje). Režimi imaju adrese `#tura`, `#sunce`, `#gas`, `#postavi`.
- **Gužva u centru.** Od zuma 13,6 prsten sa više stavki se razvlači u prazne kružiće, po jedan za svaku stavku. Kružić i dalje nije položaj objekta.
- **Tura.** Osam kadrova kamere sa kratkim tekstom. Stanje 2026 u turi se čita iz `data/stanje_2026.json`, ne prepisuje se.
- **Sunce.** Senka reljefa za izabrani dan i sat, mapa sati direktnog sunca tog dana, i klik na bilo koje mesto za vreme izlaska iz senke.
- **Gas.** Scenario: emisije kotlarnica javnih ustanova pre i posle prelaska gradskih ustanova na prirodni gas.
- **Postavi tačku.** Režim u kome ljudi koji poznaju grad klikom daju položaj objektima kojih nema u OpenStreetMap-u. Rezultat je fajl.
- **Telefon.** Zaglavlje je gore, a režimi i stavke su u donjem listu koji se povlači: nizak (samo naslov), srednji i visok. Dugmad i polja su veličine prsta, a dodir traži tačke u širem krugu nego strelica miša. Ekran sa trostrukom gustinom se crta dvostrukom (slabiji uređaji 1,5×), što štedi bateriju i ubrzava pomeranje.
- **Rad bez mreže.** `sw.js` čuva sve što je jednom otvoreno. „O mapi → Sačuvaj celu mapu na uređaj“ preuzima sve fajlove sa spiska `data/paket.json` (oko 15 MB), pa mapa radi i na terenu bez signala. Stranica, kod i podaci se uvek prvo traže sa mreže, da izmena stigne odmah; teren i biblioteka se uzimaju iz sačuvanog.
- **Gde sam.** Dugme na mapi pokazuje položaj uređaja, a u režimu „Postavi tačku“ postoji „Stavi gde stojim“. Položaj se koristi samo na ekranu i ne šalje se nikuda.

## Kako čitati mapu

- **Puna tačka** stoji na samom objektu. **Prsten sa brojem** stoji na naselju, ulici ili kraju koji plan navodi, jer tačan položaj nije poznat. Prsten nije položaj objekta.
- **„Nije nađen javni trag“** znači samo to: javni izvor nije nađen. Ne znači da posao nije urađen. Sitni radovi retko dobiju vest.
- Svaka stavka nosi broj linije u izvučenom tekstu plana i kratak citat. Stanje 2026 nosi izvore sa datumom i oznakom da li je stranica stvarno otvorena ili je nalaz preuzet iz sažetka pretrage.
- 685 zapisa nema tačku: za 289 plan ne navodi mesto, 332 su objekti kojih nema u OpenStreetMap-u, 59 se odnosi na ceo grad, a 5 su trase bez tačke. Nisu izostavljeni, nego su u `data/bez_mesta.json` sa razlogom.

## Sunce: šta je izračunato

Ugao horizonta je izračunat unapred iz Copernicus DEM GLO-30 na mreži od 126 m, u 27 pravaca na svakih 10°, do 25 km daljine (`tools/gradi_teren.py`, `data/horizont/`). Pregledač računa položaj sunca i poredi ga sa horizontom.

Nalaz koji ispravlja raniju pretpostavku: **sam reljef ne drži grad dugo u senci.** Za 21. decembar račun daje gradskom trgu direktno sunce od 07:38 do 15:38, osam sati od mogućih 8 h 50 min. Zimska magla i zagađenje u kotlini zato nisu posledica senke planina; mapa o inverziji i zadržavanju hladnog vazduha ne govori ništa.

Granice: mreža od 126 m ne vidi uske doline ni zgrade; ivica senke može da odstupi desetak minuta (procena, nije mereno na terenu).

## Gas: šta je izračunato

Plan sadrži tabelu utrošenih energenata korisnika budžetskih sredstava za 2015–2017 (71 unos). `tools/gradi_gas.py` iz nje pravi `data/gas.json`; mapa samo prikazuje.

Za 20 gradskih ustanova sa sopstvenim gorivom (1.048 t uglja, 585 m³ drva, 230.745 l lož ulja, 160 t peleta u 2017):

| Godišnje | pre | sa gasom | manje za |
|---|---:|---:|---:|
| PM2,5 | 3,3 t (1,1–5,5) | 11 kg (5–21) | 99,7 % (98,7–99,9) |
| PM10 | 3,6 t (1,1–6,0) | 11 kg (5–21) | 99,7 % (98,8–99,9) |
| SO₂ | 15,8 t (6,0–21,4) | 34 kg (14–66) | 99,8 % (99,3–99,9) |
| NOₓ | 4,1 t (2,4–6,4) | 1,8 t (0,8–3,5) | 56 % (2–83) |
| CO₂ fosilni | 2.262 t (1.716–2.961) | 1.373 t (942–1.972) | 39 % (20–56) |

- **Metod:** količina goriva × toplotna moć × faktor emisije; posle se ista korisna toplota dobija iz gasnog kotla.
- **Izvori:** faktori emisije iz priručnika EMEP/EEA 2023 (poglavlje 1.A.4, tabele 3-20, 3-24, 3-25, 3-26, 3-46, 3-48, 4-1), toplotne moći i CO₂ iz IPCC 2006. Brojevi su viđeni u samim dokumentima.
- **Raspon** je najniža i najviša kombinacija pretpostavki, ne statistički interval.
- **Pretpostavke bez izvora:** stepeni korisnosti kotlova, energija po kubiku drva, gustina lož ulja, toplotna moć peleta. Plan ne navodi vrstu uglja ni jedinicu za mazut.
- **Šta ovo nije:** nije model širenja zagađenja i ne kaže kakav će biti vazduh. Ne obuhvata domaćinstva, privredu ni saobraćaj, jer plan za njih ne daje potrošnju goriva. Dvadeset seoskih škola ostaje van scenarija (PM2,5 oko 1,5 t godišnje). Gradska toplana (oko 3,4 t PM2,5 u 2017) vodi se odvojeno, jer od 2022. radi na biomasu.
- Zbirna tabela plana za 2017. navodi 2.080 t uglja, a zbir redova daje 2.237 t: zbirna izostavlja ćelije zapisane sa tačkom kao decimalnim znakom.

## Postavi tačku: kako teče

1. Na mapi: *Postavi tačku* → upisati ime → izabrati mesto sa spiska (241 mesto, 332 zapisa) → kliknuti na mapu → *Sačuvaj tačku*.
2. Tačke ostaju u pregledaču (localStorage) i nigde se ne šalju. *Preuzmi fajl* daje `tacke_<ime>_<datum>.geojson`.
3. Autor mape prima fajlove i pokreće

   ```
   python tools/primeni_tacke.py . tacke_ana_2026-12-28.geojson tacke_marko_2026-12-29.geojson --probno
   ```

   Skripta odbija tačke van okvira, nepoznata mesta i tačke bez imena. Ako dvoje ljudi postave isto mesto na više od 150 m razlike, mesto se ne prihvata i ide u izveštaj. Bez `--probno` upisuje `data/tacke_rucne.geojson`, koji mapa učitava pri otvaranju; takve stavke nose oznaku „ručno postavio: ime, datum“.

Ime onoga ko je tačku postavio ulazi u javni fajl. To treba reći svakome ko učestvuje.

## Granice

- Provera stanja pokriva 267 planiranih stavki sa mestom, svedenih na 141 projekat. Preostalih 176 planiranih stavki nije proveravano, jer plan za njih ne navodi mesto.
- Pretraga je za kulturu, turizam, zdravstvo, obrazovanje i socijalnu zaštitu stala na pola drugog kruga, pa „nije nađen javni trag“ tu nosi manju težinu.
- Citati su mašinski upoređeni sa tekstom plana: 1.355 je nađeno na navedenoj liniji, 8 na drugoj liniji, a 8 se razlikuje u slovu ili razmaku.
- Tri imena su ispravljena pri čitanju („Parničko brdo“ u Paričko, „Raadnik“ u Rasadnik, „Hodzevo“ u Hodževo). Dvosmislena imena (Raška, Jošanica, Trnava, Deževa) nisu razdvojena.
- **Teren** je na oko 30 m, visine su zaokružene na 1 m. To je model površine: uključuje krovove i krošnje. 12 tačaka leži van okvira terena.
- **Zgrade:** visina je pretpostavka. Spratnost ili visinu u OpenStreetMap-u ima 19 od 23.788 zgrada; ostale su nacrtane sa 6 m, osim prepoznatih vrsta (stambena zgrada 15 m, džamija ili crkva 10 m). U 59 od 98 naselja nema nijedne ucrtane zgrade u krugu od 700 m (oko 8.600 stanovnika po popisu 2011). Podaci o zgradama su iz preslikane baze stanja 1.6.2026. Dopuna iz Overture Maps nije urađena.
- Mapa je proverena u Chrome-u na širini računara (1366 px) i u emulaciji telefona (390 × 844 px, dodir, trostruka gustina ekrana), uključujući rad bez mreže. Brzina na pravom telefonu nije merena.

## Pokretanje

Stranica je statična i ne zove nijedan spoljni servis. Biblioteka, fontovi, teren i podaci su u repozitorijumu.

```
python -m http.server 8000
```

pa otvoriti `http://localhost:8000/`. Otvaranje `index.html` direktno sa diska ne radi, jer pregledač tada ne dozvoljava učitavanje podataka. Potreban je pregledač sa WebGL2.

Živa adresa je GitHub Pages iz grane `main`, koren repozitorijuma. Fajl `.nojekyll` isključuje Jekyll. Posle izmene fajlova u `app/`, `data/`, `teren/`, `reljef/` ili `vendor/` pokrenuti `python tools/gradi_paket.py`, da spisak za rad bez mreže ostane tačan. Ako se zamene teren ili biblioteka, promeniti `VERZIJA` u `sw.js`.

## Struktura

```
index.html                    stranica i stil
sw.js                         servisni radnik: rad bez mreže
manifest.webmanifest          ime i ikone za početni ekran telefona
ikone/                        ikone (pravi ih tools/gradi_paket.py --ikone)
og.jpg                        slika uz vezu kad se adresa podeli
app/glavno.js                 mapa, slojevi, filteri, pretraga, razvlačenje gužve, panel sa izvorima
app/tura.js                   vođena tura (osam kadrova)
app/sunce.js                  položaj sunca, senka reljefa, sati sunca
app/gas.js                    prikaz scenarija gasifikacije
app/postavi.js                režim „Postavi tačku“
data/zapisi.geojson           640 tačaka za 588 stavki plana
data/naselja.geojson          98 naselja
data/linije.geojson           putevi, reke, pruga, dalekovodi (OpenStreetMap)
data/granica.geojson          granica Grada (OpenStreetMap)
data/zgrade.json              23.788 otisaka zgrada, zbijeno (OpenStreetMap)
data/ulice.json               6.357 ulica i lokalnih puteva, zbijeno (OpenStreetMap)
data/zgrade_pokrivenost.json  merenje pokrivenosti zgradama po naselju
data/stanje_2026.json         141 projekat: stanje, pouzdanost, izvori
data/bez_mesta.json           685 zapisa bez tačke, sa razlogom
data/tacke_rucne.geojson      prihvaćene ručno postavljene tačke (sada prazno)
data/gas.json                 scenario gasifikacije: ulaz iz plana, pretpostavke, faktori, rezultat
data/horizont/                ugao horizonta po pravcu (9 slika + opis), za senke
data/teren.json               brojevi izgradnje terena
data/META.json                brojevi i datum izgradnje popisa
data/paket.json               spisak svih fajlova mape, za čuvanje na uređaj
teren/                        visinske pločice (terrarium, zum 8–12), Copernicus DEM GLO-30
reljef/                       podloga izvedena iz visina (visinske boje)
vendor/                       MapLibre GL JS 6.23.1 i glifovi Noto Sans
tools/gradi_podatke.py        pravi data/ iz radnog popisa
tools/gradi_teren.py          pravi teren/, reljef/ i data/horizont/ iz Copernicus ploča
tools/gradi_zgrade.py         pravi zgrade i ulice iz odgovora Overpass API-ja
tools/gradi_gas.py            račun emisija pre i posle gasa
tools/primeni_tacke.py        prima fajlove sa ručno postavljenim tačkama
tools/gradi_paket.py          pravi data/paket.json i ikone
docs/IZBOR_TEHNOLOGIJE.md     merenje MapLibre, deck.gl i CesiumJS na istom primeru
docs/PLAN.md                  plan mape po fazama, do projekcija i simulacija
IZVORI.md                     izvori, licence i obavezna navođenja
```

Radni popis (izvorni dokument plana, ceo izvučeni tekst, međufajlovi) nije u repozitorijumu. U javnost ide samo izvod.

## Licence

- **Kod** (`index.html`, `app/`, `tools/`): MIT, vidi `LICENSE`.
- **Slojevi iz OpenStreetMap-a** (koordinate tačaka, `linije.geojson`, `granica.geojson`, `zgrade.json`, `ulice.json`): © OpenStreetMap contributors, ODbL 1.0.
- **Teren, biblioteka i fontovi**: vidi `IZVORI.md`.
- **Popis iz plana i provera stanja**: predlog je CC BY 4.0 uz navođenje „Poturak Munir i Svemir“ i izvornog plana; još nije potvrđeno (vidi dole).

## Odluke pri objavi

Mapa je objavljena 24.12.2026.

1. **Citati iz plana** su u javnom izvodu: kratki navodi sa brojem linije. `python tools/gradi_podatke.py <popis> --bez-citata` gradi izvod bez citata.
2. **Potrošnja po ustanovi:** `data/gas.json` nosi potrošnju goriva po školi i ustanovi, onako kako je navodi plan.
3. **Ime uz ručno postavljenu tačku** ulazi u `data/tacke_rucne.geojson` tek kad se fajl sa tačkama primi; do tada ostaje u pregledaču onoga ko je tačku postavio.
4. **Istorija repozitorijuma** počinje od stanja sa terenom iz Copernicus DEM GLO-30. Ranije probne visinske pločice nisu deo javne istorije.
5. **Font:** licenca glifova Noto Sans je potvrđena (SIL OFL 1.1, `vendor/font/OFL.txt`).

Otvoreno ostaje: **licenca popisa** (predlog CC BY 4.0) nije potvrđena, a rečenica o odgovornosti uz Copernicus navođenje nije nađena na važećoj stranici licence (vidi `IZVORI.md`).
