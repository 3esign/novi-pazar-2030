# Izbor 3D tehnologije

Mereno 24.12.2026. Odluka: **MapLibre GL JS** kao osnova mape. deck.gl se dodaje tek kad neka simulacija traži sloj koji MapLibre nema. CesiumJS se ne koristi.

## Šta je mereno

Isti mali primer u sve tri biblioteke:

- teren doline Raške iz istih 104 visinske pločice (zum 8–12, uvećanje visine 1,5),
- ista podloga izvedena iz visina,
- jedna trasa položena po terenu: državni put 22 (4.386 tačaka) i reka Raška,
- jedan objekat: stub na mestu toplane kod Opšte bolnice,
- ista kamera, pa 6 sekundi kruženja uz brojanje iscrtanih sličica.

Biblioteke su učitane sa istog CDN-a, teren i podaci sa lokalnog servera. Chrome 142 bez prozora, grafička kartica AMD Radeon RX 580. „Telefon“ je prozor 390×844 sa gustinom 2 i procesorom usporenim 4 puta.

## Rezultat

| | MapLibre GL JS 6.23.1 | deck.gl 9.1.15 | deck.gl 9.4.3 | CesiumJS 1.148.1 |
|---|---:|---:|---:|---:|
| Biblioteka, prenos | 276 KB, 2 zahteva | 322 KB, 1 zahtev | 444 KB, 1 zahtev | 2.515 KB, 13 zahteva |
| Scena spremna, računar | 0,8 s | 2,8 s | teren se ne iscrta | 2,3 s |
| Scena spremna, „telefon“ | 1,1 s | 3,8 s | teren se ne iscrta | 6,0 s |
| Sličica u sekundi, računar | 59 | 56 | – | 61 |
| Sličica u sekundi, „telefon“ | 56 | 20 | – | 56 |
| Preuzeto terena i podloge, računar | 6,2 MB | 6,3 MB | – | 12,4 MB |
| Preuzeto terena i podloge, „telefon“ | 4,7 MB | 4,6 MB | – | 9,1 MB |
| JS memorija | 7–14 MB | 11 MB | – | 26–30 MB |
| Licenca | BSD-3-Clause | MIT | MIT | Apache-2.0 |
| Ključ ili nalog | ne treba | ne treba | ne treba | ne treba za sopstveni teren; Cesium ion traži nalog |

## Šta se videlo

**MapLibre GL JS.** Najlakši i najbrži. Teren, linije položene po terenu, izdignuti objekti, nebo i natpisi rade iz jednog opisa stila, bez dodatnog koda. Verzija 6 se isporučuje samo kao ES modul i traži WebGL2. Biblioteka i njen radni proces stoje u repozitoriju i učitavaju se sa iste adrese, pa stranica ne zavisi ni od jednog spoljnog servisa.

**deck.gl.** Verzija 9.4.3 u ovoj probi nije iscrtala teren: pri pravljenju mreže terena javlja grešku šejdera („Multiple supplied uniform block layouts resolve to active WebGL block "pickingUniforms"“), a greška se ne vidi dok se sloj ručno ne natera na osvežavanje. Starija grana 9.1.15 radi sa istim kodom, ali je na „telefonu“ pala na 20 sličica u sekundi. Polaganje linija po terenu (`TerrainExtension`) je u dokumentaciji označeno kao eksperimentalno. Kvar je viđen samo u Chrome 142 na ovom računaru; nije provereno da li se javlja u novijem pregledaču ili na telefonu.

**CesiumJS.** Radi bez Cesium ion naloga, ali samo uz sopstveni kod koji čita visine iz pločica (oko 30 linija). Devet puta je teži od MapLibre-a, preuzima dvostruko više pločica, a na „telefonu“ mu treba 6 sekundi. Na rubu podataka razvlači podlogu u pruge i sam ispisuje logo. Vredi ga uzeti tek ako mapa preraste u ceo globus, fotogrametrijske modele ili 3D Tiles.

## Granice merenja

- Grafika je stona kartica, ne telefonska. Brojevi za „telefon“ pokazuju odnos među bibliotekama, ne stvarnu brzinu na telefonu. Mapa nije otvorena na pravom telefonu.
- Jedan prolaz po biblioteci i pogledu, bez ponavljanja.
- Mereno je učitavanje sa CDN-a. U repozitorijumu je MapLibre lokalno, bez kompresije koju CDN daje; GitHub Pages sam kompresuje tekstualne fajlove.

## Dokaz

Tri probne stranice, merač i snimci su u radnom folderu sesije (`strategija/proba3d/`): `maplibre.html`, `deckgl.html`, `deckgl91.html`, `cesium.html`, `merenje.json`, `snimci/`.
