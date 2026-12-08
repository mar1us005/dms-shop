# Documentație tehnică DMS / DemoTrade
Actualizat: 3 noiembrie 2026. Descrie sursele locale actuale; nu certifică versiunea publicată.

## Arhitectură
Browserul folosește pagini HTML/CSS/JS în `public/`, cereri JSON `/api/*` și imagini din resurse statice sau SQLite. `server.cjs` sincronizează șabloanele comune și pornește serverul din `src/server.cjs`.
Backendul este CommonJS, fără Express. Persistența locală este `node:sqlite` cu WAL. Documentele PDF folosesc PDFKit; actele XLS locale folosesc Excel/PowerShell. Găzduirea Cloudflare are adaptări proprii pentru aceste dependențe.
Nu muta resursele publice fără actualizarea tuturor URL-urilor, allowlist-ului, importurilor și testelor.

## Pornire și configurare
Node 24; `npm ci`, `npm start` sau lansatoarele PowerShell. `PORT` implicit 3000.
`DEMOTRADE_HOST` controlează interfața; implicit LAN, iar folosirea unei baze alternative fără host forțează loopback. `DEMOTRADE_DB` selectează baza; implicit `data/demotrade.sqlite`.
`src/google-local-config.cjs` și `src/accent-local-config.cjs` încarcă opțional configurații locale, în afara surselor. Nu copia secrete în repo, rapoarte, fixtures sau arhive publice.
`.env.google.example` descrie variabilele OAuth, dar nu este încărcat automat ca dotenv.
Serverul Node local nu configurează singur HTTPS. Cloudflare este un runtime separat, nu un proxy către calculator.

## Harta modulelor backend
- `server.cjs`: inițializare, routing, allowlist, politici HTTP și conectarea modulelor.
- `auth.cjs`, `request-origin.cjs`: operatori, sesiuni și verificarea originii.
- `customers.cjs`, `customer-google.cjs`: conturi client, B2B, resetare și Google OAuth.
- `nomenclator.cjs`, `technical.cjs`, `compatibility.cjs`: schema catalogului și reguli tehnice.
- `assembled-pcs.cjs`, `pc-management.cjs`: PC-uri asamblate, variante și administrarea lor.
- `orders.cjs`, `order-status.cjs`, `inventory.cjs`, `cart-quote.cjs`: comandă, cote, tranziții și stoc.
- `bundles.cjs`, `promotions.cjs`, `purchases.cjs`: pachete/cadouri, promoții și costuri.
- `business.cjs`, `partners.cjs`: firmă/platformă, coduri și recompense.
- `images.cjs`, `campaign-images.cjs`: galerii produse și imagini de campanie.
- `site-content.cjs`, `storefront-theme.cjs`: conținut și temă publică din setări.
- `contact.cjs`: mesagerie și apeluri.
- `order-docs.cjs`, `document-pdf.cjs`, `talon.cjs`, `mail.cjs`: acte PDF/XLS și SMTP.
- `admin-operations.cjs`, `audit-history.cjs`: audit, versiuni, drepturi și backup.
- `accent-*.cjs`: integrarea furnizorului, nomenclator, previzualizare și conținut.
- `competitor-*.cjs`, `catcosta*.cjs`, `direct-price-engine.cjs`, `product-match.cjs`, `product-mpn.cjs`: identitate, asociere, monitorizare și prețuri.
- `http-cache.cjs`: cache gzip limitat, validatori HTTP și streaming pentru fișiere binare. HEAD/304 nu deschid corpul binar; pentru text rămâne compresia gzip.
- `i18n.cjs`, `i18n-render.cjs`: traduceri administrabile și HTML RO/RU înaintea afișării. Vezi [RO/RU și ciorne](RO-RU-SI-CIORNE.md).

Inventarul fișier cu fișier se generează cu `scripts/project-inventory.cjs`; raportul explică limitele referințelor textuale.

## Persistență și contracte
Catalogul și o parte a configurației sunt documente JSON cu revizii. Comenzile, clienții, imaginile și istoricul au tabele dedicate. Pentru schema exactă vezi CREATE TABLE/migrările din module, nu o listă statică în documentație.
Fișierele SQLite, WAL/SHM și backupurile sunt private. Nu se servesc ca fișiere HTTP. Nu copia brut baza activă și nu o înlocui în timpul rulării.
Actualizările cu revizie expirată trebuie respinse, nu forțate. Prețurile, stocul, drepturile și totalurile sunt validate pe server; browserul nu este sursa autoritară.
Revizia catalogului crește numai când se schimbă catalogul sau stocul. Jurnalul operațional se scrie fără revizie, ca mesajele și comenzile clienților să nu respingă salvările din admin. Contactul public și promocodurile au limite pe client (`src/rate-limit.cjs`), iar login-ul admin are limite pe IP, pe IP + cont și un prag mare pe cont. Migrările aditive noi se trec în `MIGRATED` din `src/admin-operations.cjs`, ca backupurile mai vechi să rămână restaurabile.
Browserul nu primește stocul exact: `/api/products`, `/api/products/:id` și `/api/pc/quote` trimit doar pragul de jos al nivelului (0 epuizat, 1 stoc limitat pentru 1–2 buc., 3 în stoc pentru 3–9, 10 stoc mare pentru 10+). Clientul vede nivelul cu bare (`DMSStock` din `storefront-components.js`), iar cantitatea dintr-o comandă nu poate depăși pragul. Comenzile, pachetele și cotele interne folosesc stocul real.
Mailul local trimite datele către PowerShell numai printr-un fișier JSON temporar; nu le introduce în textul scriptului.

## Flux comercial actual
1. Catalogul public expune numai produsele eligibile, imaginile și specificațiile configurate.
2. Coșul poate conține SKU-uri, PC-uri configurate și pachete; cotația comună verifică disponibilitatea și prețul.
3. Comanda este idempotentă. Alegerea unei metode de plată nu este încasare bancară.
4. Procesarea nu scade stocul; finalizarea îl scade o singură dată. Ieșirea din finalizat restituie conform regulilor și istoricului.
5. Cadourile consumă stoc, chiar dacă au preț zero. Lipsa stocului trebuie să anuleze atomic finalizarea, nu doar o parte.
6. Partenerii/B2B necesită drepturi și costuri/cursuri confirmate. Nu deriva costuri reale din estimări de design.
7. Comenzile, retururile, plățile înregistrate și recompensele sunt registre distincte. Nu șterge istoricul pentru a corecta afișarea.
8. Configuratorul acceptă „Încă un rând” la orice pas (`rows`, maximum 3 pe pas; la piesele care nu se montează de două ori apare avertismentul că se livrează separat), validat în `public/config-extras.js` (`evaluateRows`): categoria pasului, prețul, stocul cu tot cu coșul și sloturile RAM ale plăcii de bază.
9. Serviciul „Asamblare și testare PC” (`service: 'assembly'` în comandă) costă `assemblyFeeBani` din setările firmei (implicit 800 MDL, editabil în admin la Platformă). Serverul adaugă taxa la total, o salvează în documentul comenzii și o notează în istoric; browserul doar o afișează.
10. „Cumpără într-un clic” acceptă și o configurație (`configuration` în `/api/contact/call`): serverul o validează cu aceeași funcție ca adăugarea în coș (`technical.quote`) și trece piesele, prețurile și asamblarea în istoricul solicitării.
11. În configurator nicio etapă nu este obligatorie (`technical.quote` le tratează pe toate ca opționale; o configurație goală nu se poate adăuga în coș). Fiecare piesă principală are o cantitate editabilă (`quantities`, 1–10 pe etapă), validată pe server în preț și stoc și salvată în cont. Bifa de cumpărare trimite la `termeni-configurator.html`.

Vezi [parteneri](PLATFORMA-PARTENERI.md) și [conturi](CONTURI-CLIENTI-B2B.md).

## Frontend și design
- Din 19 octombrie 2026, `dms-final.css` este primul stylesheet pe toate cele 24 de intrări HTML. Stratul `dms-final` fixează paleta alb/gri/charcoal/roșu, suprafețele comune și mișcarea 180/240/360 ms; straturile istorice de mai jos rămân baza structurală. Fotografiile, mascotele și imaginile personalizate CMS nu sunt recolorate.
- Homepage: `app.js`, `home-interactions.js`, `home-design.css`, `home-warm.css` și `home-ux.css`.
- Carduri partajate: `storefront-components.js/css`; catalogul le consumă prin `shop.js`.
- Header/footer: șabloane canonice `shared-header.js`, `site-footer.js`; 22 de copii HTML generate.
- `storefront-init.js` inițializează cererile comune; tema din `/storefront-theme.css` se livrează înainte de prima afișare.
- `catalog-menu.js`: grupe și subcategorii reale, desktop/mobil; catalogul este unic, iar rutele istorice `categories.html`/`category.html` redirecționează 308 cu păstrarea limbii și parametrilor.
- `interior-search.js`, `search-panel.js`: sugestii/căutare partajată.
- `customer-tools.js`, `bundle-cart.js`, `customer-storefront.js`: liste și coș, inclusiv conturi.
- `contact-widget.js`: chat/apel, mascote și acțiuni compacte. Telegram/WhatsApp/Viber folosesc destinații proprii, nu chatul intern; disponibilitatea depinde de configurarea canalului și a aplicației. Nu deduce activarea serviciului de asistență din simpla afișare a butonului. Mobilul nu are drag/resize, iar fereastra ține cont de visualViewport.
- `i18n-forms.js`, `form-drafts.js`: transfer RO/RU și ciorne eligibile, temporare, în sessionStorage; nu salvează automat profilul/comanda și nu expediază mesaje.
- `storefront-design.*`, `shared-chrome*.css`, stilurile fiecărei pagini: pagini interioare și geometrie comună.
- `admin.html` încarcă modulele dedicate din [ADMIN.md](ADMIN.md).

Specificațiile și șabloanele configurabile de filtre sunt în nomenclator. Subcategoria reală determină filtrarea/căutarea/compararea; Brand/Producător este normalizat. Rezumatele de card folosesc maximum trei caracteristici, nu valori inventate. Homepage, catalog, favorite și recomandări folosesc carduri comune. Previzualizarea componentelor configuratorului rămâne un flux distinct de pagina completă a produsului.
Reguli vizuale: [header/footer](SHARED-CHROME.md).

## Verificare
`npm run build:chrome` sincronizează structura; `npm run check` verifică surse și resurse; `npm test` execută lista explicită din `scripts/test.cjs`.
Testele API folosesc baze temporare. Nu înseamnă că fiecare flux a fost verificat manual în browser. Testele browser separate pot avea așteptări istorice și necesită mediul lor.
Importul stocului istoric necesită fixture-uri locale externe. Un skip nu este un test de import trecut.
Cloudflare: `cd cloudflare`, `npm ci`, `npm test`. Publicarea necesită autorizare separată; nu face parte din curățare.

Întreținere: [INTRETINERE.md](INTRETINERE.md). `npm run check:docs` controlează legăturile documentelor; `npm run inventory` regenerează inventarul, iar `npm run optimize:png` este dry-run fără modificări. Rapoartele QA datate rămân dovezi ale rulărilor lor, nu o certificare actualizată automat.

## Backup, restaurare și publicare
Vezi [admin-hardening.md](admin-hardening.md) și [cloudflare/DEPLOYMENT.md](../cloudflare/DEPLOYMENT.md).
Rularea locală nu sincronizează automat stocul, comenzile sau setările cu cloudul. Nu reimporta baza locală peste datele online. Scripturile de migrare/seed sunt operațiuni controlate, nu pași normali de deploy.
Curățarea din 16 octombrie a păstrat runtime-ul, dependențele, bazele, configurațiile și întregul cod cloud. A scos numai elemente confirmate ca materiale de lucru/variante nefolosite. Vezi manifest și limite.

## Limite înainte de lansare comercială
- Confirmarea identității firmei, contactelor, TVA și termenilor comerciali.
- Ofertele/PC-urile demonstrative trebuie confirmate, nu doar redenumite în UI.
- SMTP și integrarea bancară necesită configurare și teste reale autorizate.
- Google OAuth există în cod, dar disponibilitatea depinde de configurarea providerului.
- Auditurile vizuale nu certifică WCAG, screen reader sau toate browserele/dispozitivele.

