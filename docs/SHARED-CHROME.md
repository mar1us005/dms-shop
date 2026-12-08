# Header și footer comune

Actualizat: 3 noiembrie 2026.

Meniul Catalog păstrează prezentarea desktop. Pe telefon, grupele și subcategoriile se afișează în două vederi, cu „Înapoi la grupe”; subcategoriile sunt pe două coloane. Meniul se deschide deasupra headerului, păstrează tranzițiile și nu necesită scroll interior pentru nomenclatorul curent, verificat la 320×740 și 390×844. Grupele/subcategoriile continuă să vină din admin; o extindere majoră a nomenclatorului trebuie verificată din nou pe ecrane mici.

Sursele unice editabile sunt `public/shared-header.js` (șablonul `markup`) și
`public/site-footer.js` (funcția `markup`, folosită și pentru datele actualizate
din admin). Nu modifica manual headerul sau footerul din paginile HTML.

`npm run build:chrome` generează aceleași fragmente în toate cele 22 de pagini
publice. HTML-ul rezultat este generat, nu o colecție de șabloane independente.
Astfel headerul și footerul sunt prezente din primul cadru, inclusiv fără JS.
Pe rutele RO/RU, `i18n-render.cjs` traduce fragmentele pe server; selectorul de limbă este ultimul control după Cont și nu este inserat târziu de JavaScript. Fără JavaScript, linkurile RO/RU rămân disponibile, dar funcțiile interactive/drafturile necesită JavaScript.
Adminul și autentificarea de administrare rămân separate.

Sincronizarea rulează și la pornirea serverului local și la pregătirea asseturilor
de producție Cloudflare. Nu modifică baza de date și nu publică automat site-ul.
`npm test` verifică sincronizarea, unicitatea componentelor și ordinea acțiunilor.

Stilurile comune finale și interacțiunile headerului sunt în
`public/shared-chrome-final.css`; stilurile footerului în `public/site-footer.css`.

## Componentele magazinului

`public/storefront-components.js` este sursa comună pentru cardurile de produse:
grila veche, caruselul homepage (inclusiv PC-uri asamblate) și catalogul.
Favoritele și recomandările produsului refolosesc de asemenea cardul comun; comparația și formularele păstrează structuri proprii.
`app.js` și `shop.js` transmit datele și funcțiile existente, nu copiază șabloanele. Rezumatele tehnice comune folosesc maximum trei caracteristici din catalog; nomenclatorul este transmis și catalogului.
Variantele de aranjare rămân intenționate; contractele pentru coș, comparație,
favorite, previzualizare și prețuri rămân neschimbate.

`public/storefront-components.css` definește baza comună pentru carduri, imagini,
prețuri, reduceri, etichete și butoane. Bannerele păstrează geometria și conținutul
configurate în admin, folosind baza comună fără să devină toate identice.
Generatorul include cele două fișiere în toate paginile publice; allowlist-ul
serverului le include și în pregătirea pentru Cloudflare.

`tests/storefront-components-test.cjs` verifică escaparea textului, reducerile,
stocul zero și acțiunile cardurilor. Formularele specifice contului, configuratorului
și checkout-ului nu sunt comasate: au comportamente și contracte diferite.
## Reguli actuale

Focus vizibil, ținte importante minimum 44 px, preferința reduced-motion și acțiuni etichetate sunt păstrate. Footerul nu trebuie să prezinte telefon/email/firmă demonstrative ca date comerciale confirmate. Ascunderea unor câmpuri în footer nu validează toate paginile juridice; acestea trebuie confirmate separat.
Nu șterge stylesheet-uri istorice încă încărcate fără o migrare separată cu verificare vizuală.

Pentru localizarea textelor dinamice din header/footer și popupuri vezi [RO-RU-SI-CIORNE.md](RO-RU-SI-CIORNE.md). Pentru streaming/recompresia fără pierderi și limitele actualizării locale vezi [INTRETINERE.md](INTRETINERE.md).


## Antetul pe două rânduri

De la 1024 px, sub rândul principal (logo, Catalog, căutare, acțiuni) stă bara închisă `.dms-subnav` din `public/shared-header.js`: Reduceri (etichetă roșie plină), Produse noi, PC-uri asamblate, Pachete și cadouri și Configurator PC (etichete conturate în roșu), apoi ridicarea din showroom, programul și comutatorul de limbă. Sub 1360 px programul se ascunde, iar sub 1200 px și ridicarea, ca bara să rămână pe un rând în română și rusă. Sub 1024 px bara e ascunsă; linkurile rămân în meniul Catalog și în pagini. Fereastra Catalog se deschide sub bară (`place` din `public/catalog-menu.js`). Stilurile sunt în blocul `ANTET-BARA` din `public/dms-final.css`.

Meniul Catalog și panoul de căutare (de la 801 px) folosesc același limbaj: coloana din stânga (grupele, respectiv filtrele) e închisă, elementul activ e roșu, iar conținutul stă pe fond deschis. Stilurile sunt în blocul `MENIU` din `public/dms-final.css`; la mișcare redusă tranzițiile sunt oprite.

## Navigația pe telefon

Până la 800 px, headerul păstrează logo, căutare, cont și limbă; limba e un singur buton de 44 px care arată limba în care treci (RU pe paginile românești, RO pe cele rusești). Catalogul, compararea, favoritele, coșul și chatul stau în bara de jos, creată de `mountMobileDock` din `public/shared-header.js`. Pagina de plată rămâne fără bară.
