# Izvori, licence i obavezna navođenja

Pristup svim izvorima: 24.12.2026. Gde nešto nije potvrđeno, tako i piše.

## Plan

*Plan održivog razvoja Grada Novog Pazara 2021–2030.* Popis je rađen iz nacrta sa oznakom „NACRT-001“ (jul 2021).

- Dokument na sajtu Grada: <https://www.novipazar.rs/images/dokumenti/strategije/Plan_odrzivog_razvoja_Novog_Pazara-2021-2030.pdf>. Nije provereno da li je taj PDF isti tekst kao nacrt iz kog je rađen popis.
- Na spisku akata Skupštine Grada za 2021. stoji „Odluka o usvajanju plana održivog razvoja grada Novog Pazara 2021-2030“ (<https://www.eskupstina.novipazar.rs/akti-skupstine>). Datum sednice i broj Službenog lista nisu potvrđeni.
- Zakon o autorskom i srodnim pravima, član 6: „Ne smatraju se autorskim delom: … službeni materijali državnih organa i organa koji obavljaju javnu funkciju“. Da li to pokriva nacrt plana lokalne samouprave je pravna ocena, ne činjenica; ovde se zato prenose samo kratki citati sa brojem linije.

Brojevi linija odnose se na tekst izvučen iz nacrta, ne na stranice PDF-a.

## OpenStreetMap

Koordinate tačaka, putevi, reke, pruga, dalekovodi i granica Grada preuzeti su iz OpenStreetMap-a.

**© OpenStreetMap contributors.** Podaci su dostupni pod licencom Open Database License (ODbL) 1.0: <https://www.openstreetmap.org/copyright>.

Svaka tačka u `data/zapisi.geojson` nosi oznaku OSM objekta iz kog je koordinata uzeta (`izvor_tacke`). Slojevi `linije.geojson` i `granica.geojson` su izvod iz OSM baze i dele se pod ODbL.

## Teren

Visinske pločice u `teren/`, podloga u `reljef/` i ugao horizonta u `data/horizont/` izvedeni su iz **Copernicus DEM GLO-30** (digitalni model površine, 1 lučna sekunda). Šest ploča (N42 i N43, E019–E021) preuzeto je 24.12.2026. iz javnog skupa <https://copernicus-dem-30m.s3.amazonaws.com/> i obrađeno skriptom `tools/gradi_teren.py`. Visine u pločicama su zaokružene na 1 m.

Obavezno navođenje:

> produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved

i rečenica: „The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.“

Tekst navođenja je 24.12.2026. upoređen sa odeljkom „User Obligations“ na stranici Copernicus Data Space Ecosystem (<https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM>): slovo u slovo odgovara obaveštenju propisanom za prilagođene ili izmenjene podatke. Rečenica o odgovornosti nije nađena na toj stranici; zadržana je iz ranijeg pregleda licence, a dokument licence u PDF-u nije mogao da se pročita. Javna istorija repozitorijuma počinje od stanja sa ovim terenom.

## Zgrade i ulice

`data/zgrade.json` i `data/ulice.json` su izvod iz OpenStreetMap-a (ODbL), preuzet 24.12.2026. preko Overpass API-ja. Zgrade su stigle sa preslikanog servera čija je baza stanja 1.6.2026; ulice su stanja 24.12.2026. Visine zgrada su pretpostavka svuda gde OpenStreetMap ne navodi spratnost ili visinu (23.769 od 23.788).

## Scenario gasifikacije

- **EMEP/EEA air pollutant emission inventory guidebook 2023**, poglavlje 1.A.4 Small combustion: faktori emisije (tabele 3-20, 3-24, 3-25, 3-26, 3-46, 3-48) i SO₂ iz sadržaja sumpora (tabela 4-1). <https://www.eea.europa.eu/en/analysis/publications/emep-eea-guidebook-2023/part-b-sectoral-guidance-chapters/1-energy/1-a-combustion/1-a-4-small-combustion-2023>. Brojevi su pročitani iz PDF-a 24.12.2026.
- **2006 IPCC Guidelines for National Greenhouse Gas Inventories**, Vol. 2, tabele 1.2 i 2.4: toplotne moći i CO₂. <https://www.ipcc-nggip.iges.or.jp/public/2006gl/vol2.html>. Zvanični sajt je odbijao zahteve, pa su tabele pročitane iz arhivske kopije (web.archive.org).
- Potrošnja goriva po ustanovi je iz samog plana (linije 35500–39200 izvučenog teksta).
- Bez izvora, kao pretpostavka: stepeni korisnosti kotlova, energija po kubiku drva, gustina lož ulja, toplotna moć peleta. U `data/gas.json` su tako i označeni.

## Stanje 2026

`data/stanje_2026.json` nosi 193 navoda izvora za 141 projekat. Uz svaki stoji adresa, datum i oznaka `otvoren`: da li je stranica stvarno otvorena (148 navoda) ili je nalaz preuzet iz sažetka pretrage (45). Izvori su portali Grada, ministarstava i javnih preduzeća i lokalni i nacionalni mediji. Prenose se samo adrese, ne tekstovi.

## Softver i fontovi

- **MapLibre GL JS 6.23.1**, BSD-3-Clause, `vendor/maplibre-gl/LICENSE.txt`. <https://maplibre.org/>
- **Noto Sans** (glifovi u `vendor/font/`), SIL Open Font License 1.1, „Copyright 2022 The Noto Project Authors“. Glifovi su preuzeti sa demotiles.maplibre.org. Licenca je potvrđena 24.12.2026. u izvornom repozitorijumu fonta (<https://github.com/notofonts/latin-greek-cyrillic>), a njen tekst je u `vendor/font/OFL.txt`.

## Šta nije u repozitorijumu

Izvorni dokument plana, ceo izvučeni tekst i radni fajlovi. Iz teksta koji ide u javnost uklonjeni su kontakt podaci (jedan broj telefona).
