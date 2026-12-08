# Administrare DMS
Actualizat: 3 noiembrie 2026. Căile de mai jos sunt relative la `public/` sau `src/`.

## Intrare și separarea conturilor
`login.html` autentifică operatorii administrării; `admin.html` este panoul principal. `account.html` este separat, pentru clienți/dealeri/B2B. Nu confunda sesiunile și drepturile.
`admin.js` gestionează catalogul/starea comună; `admin-navigation.*` navigarea. Ordinea reală de încărcare este în `admin.html`, nu în această listă.

## Module active
- `admin-orders.js`: comenzi, filtre, stări, acte.
- `admin-stock.js`, `admin-accent.js`: stoc și integrarea furnizorului.
- `admin-nomenclator.js`, `admin-catalog-template.js`: grupe, subcategorii, specificații/subspecificații și șabloane unificate de filtre pentru subcategorii. Nu șterge o specificație doar fiindcă nu are rezultate în filtrarea curentă.
- `admin-i18n.js`: editorul RO/RU din Setări → Traduceri, protejat prin permisiunea Design și conținut; nu modifică datele comerciale originale. Vezi [contractele RO/RU](RO-RU-SI-CIORNE.md).
- `admin-configurator.js`, `admin-pcs.js`: compatibilitate, configurator și PC-uri asamblate.
- `admin-bundles.js`: pachete/cadouri.
- `admin-design.js`: homepage, imagini, culori și conținut.
- `admin-chat.js`: contact, conversații, cereri de apel.
- `admin-customers.js`: conturi, acces B2B și dealeri.
- `admin-platform.js`: platformă, firmă, parteneri/promocoduri.
- `admin-competitors.js`: concurenți și monitorizarea prețurilor.
- `admin-operations.js`: audit, versiuni, backup/restaurare pregătită și permisiuni.
- `admin-users.js`: operatori și sesiuni.

Galeria și importul folosesc `product-images.*`, `image-optimize.js`, `excel-import.js`, `excel-worker.js`, SheetJS și `config-schema.js`. Nu elimina seed-ul: este folosit pentru inițializarea unei baze noi.

## Backend
Modulele din `src/` sunt conectate prin `src/server.cjs`. Backendul de promoții/achiziții rămâne activ chiar dacă vechile panouri separate au fost scoase.
Permisiunile sunt validate pe server prin `auth.cjs` și `admin-operations.cjs`; ascunderea unui tab nu este control de acces.
Salvările cu revizii refuză modificările concurente expirate. Nu elimina verificarea 409 sau istoricul pentru a simplifica interfața.

## Operare
Verifică în baze temporare, nu crea produse/comenzi demonstrative în magazinul real. Schimbarea statusului finalizat are efecte asupra stocului; nu se folosește pentru testare vizuală.
Backupul local este SQLite; cloudul folosește mecanisme native de checkpoint. Vezi [backup și audit](admin-hardening.md).
Datele firmei, costurile confirmate, regimul TVA și setările SMTP sunt informații reale de configurat de proprietar, nu de inventat în documentație.

Documentele și instrumentele de optimizare sunt descrise în [INTRETINERE.md](INTRETINERE.md). Nu rula scripturi de import, prețuri sau stoc ca parte a unei verificări de documentație. Ciorna locală a unui formular nu dovedește că o salvare administrativă sau o comandă a fost trimisă.

