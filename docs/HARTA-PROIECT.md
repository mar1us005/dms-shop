# Harta proiectului DMS / DemoTrade

Actualizat: 4 decembrie 2026. Locul în care afli **unde e fiecare lucru**. Când adaugi, muți sau ștergi un fișier, actualizează harta în aceeași modificare (vezi [reguli](REGULI-ORGANIZARE.md)).

## 1. Rădăcina

```text
Site web/
├── server.cjs            Lansator: sincronizează header/footer, pornește src/server.cjs
├── package.json          Scripturi npm: start, check, test, build:chrome, inventory
├── start.ps1             Pornește magazinul (runtime .runtime/node.exe)
├── start-admin.ps1       Pornește și deschide administrarea
├── configure-lan.ps1     Configurare acces din rețeaua locală
├── setup-claude.ps1      Creează .claude/settings.json (permisiuni Claude Code)
├── CLAUDE.md             Reguli pentru Claude Code
├── README.md             Prezentare și pornire
├── design-qa.md          Raport QA de design istoric, citat din docs/ (nu e documentație curentă)
├── lan-setup-result.txt  Rezultatul ultimei rulări configure-lan.ps1 (generat)
├── .claude/skills/       Skill-uri Claude ale proiectului (/dms-*)
│
├── src/                  BACKEND Node.js (CommonJS, fără Express)
├── public/               FRONTEND servit prin HTTP (pagini, JS, CSS, imagini)
├── tests/                Teste automate (*-test.cjs) și scenarii browser
├── qa/                   Teste QA: Selenium (interfață), Postman/Newman (API), JMeter (încărcare)
├── scripts/              Verificări, întreținere, importuri, exporturi de design
├── docs/                 Documentație curentă
├── cloudflare/           Versiunea online separată (Worker + Durable Object)
│
├── data/                 PRIVAT: baza SQLite activă și backupuri — nu se atinge
├── output/, outputs/     Rezultate generate și loguri vechi (ignorate de Git; conținutul vechi mutat în Desktop/old file la 4 dec 2026)
├── tmp/                  Fișiere temporare
├── node_modules/         Dependențe npm (PDFKit)
└── .runtime/             Node.js local pentru Windows
```

## 2. Unde caut când…

| Vreau să… | Mă uit în |
|---|---|
| schimb o rută API sau logica unei comenzi | `src/orders.cjs`, `src/order-status.cjs`, `src/inventory.cjs`, `src/cart-quote.cjs` |
| schimb produse, categorii, specificații, filtre | `src/nomenclator.cjs`, `src/technical.cjs`; admin: `public/admin-nomenclator.js`, `public/admin-catalog-template.js` |
| schimb compatibilitatea / configuratorul PC | `src/compatibility.cjs`, `src/assembled-pcs.cjs`, `src/pc-management.cjs`; UI: `public/configurator.js`, `public/config-extras.js` |
| schimb prețuri, promoții, pachete | `src/promotions.cjs`, `src/bundles.cjs`, `src/direct-price-engine.cjs` |
| schimb conturi client / B2B / Google | `src/customers.cjs`, `src/customer-google.cjs`, `src/business.cjs`; UI: `public/account.js` |
| schimb partenerii și codurile promo | `src/partners.cjs`; UI: `public/partner.js`, `public/admin-platform.js` |
| schimb login-ul administratorilor / drepturi | `src/auth.cjs`, `src/admin-operations.cjs`; UI: `public/login.js`, `public/admin-users.js` |
| schimb chatul / apelurile | `src/contact.cjs`; UI: `public/contact-widget.js`, `public/admin-chat.js` |
| schimb „Cumpără într-un clic” | UI: `public/one-click.js` (încărcat de `shared-header.js`), buton în `railCard` din `public/storefront-components.js`, stiluri în blocul `CARD-START/END` din `dms-final.css`; server: `productId` sau `bundleId` în `/api/contact/call` (`src/contact.cjs`); carduri de pachet: `bundleCard` în `public/app.js` și `public/bundles.js` (același bloc CSS); test: `tests/one-click-test.cjs` |
| schimb PDF-uri, talon de garanție, emailuri | `src/order-docs.cjs`, `src/document-pdf.cjs`, `src/talon.cjs`, `src/mail.cjs` |
| schimb traducerile RO/RU | `src/i18n.cjs`, `src/i18n-render.cjs`; browser: `public/i18n-*.js`; admin: `public/admin-i18n.js` |
| schimb textele/tema site-ului din admin | `src/site-content.cjs`, `src/storefront-theme.cjs`; admin: `public/admin-design.js` |
| schimb header-ul sau footer-ul | **doar** `public/shared-header.js`, `public/site-footer.js`, apoi `npm run build:chrome` |
| schimb culorile/geometria globală | `public/dms-final.css` (stratul final), apoi stilurile paginii |
| schimb homepage-ul | `public/index.html`, `app.js`, `home-interactions.js`, `home-design.css`, `home-warm.css`, `home-ux.css` |
| schimb cardurile de produs | `public/storefront-components.js` / `.css` |
| schimb sau adaug o iconiță | `window.DMSIcons` din `public/storefront-components.js` (headerul și footerul static folosesc aceleași desene; `tests/icons-test.cjs` verifică) |
| adaug o imagine / un fișier public | `public/assets/…` + setul `allowed` din `src/server.cjs` (skill `/dms-public-asset`) |
| schimb cache-ul HTTP / livrarea fișierelor | `src/http-cache.cjs` (br/gzip, JSON comprimat), `src/asset-version.cjs` (`?v=<hash>` în HTML/CSS; `immutable` doar la hash-ul curent), `src/server.cjs` |
| schimb monitorizarea concurenței | `src/competitor-*.cjs`, `src/catcosta*.cjs`, `src/product-match.cjs`; admin: `public/admin-competitors.js` |
| schimb integrarea furnizorului Accent | `src/accent-*.cjs`; admin: `public/admin-accent.js` |
| schimb versiunea online | `cloudflare/src/` (skill `/dms-cloudflare`) |

## 3. Backend — `src/`

Punct de intrare: `src/server.cjs` (inițializare DB, CSP, allowlist, montarea modulelor). Fiecare modul este o fabrică `require('./x.cjs')(db, json, read, …)` care își tratează propriile rute.

| Prefix API | Modul |
|---|---|
| `/api/auth/*`, utilizatori admin | `auth.cjs` |
| `/api/customer/*` | `customers.cjs`, `customer-google.cjs` |
| `/api/orders`, `/api/admin/orders*` | `orders.cjs` |
| `/api/admin/inventory*`, `/api/admin/stock-import*` | `inventory.cjs` |
| `/api/bundles`, `/api/admin/bundles*` | `bundles.cjs` |
| `/api/pc`, `/api/cart`, `/api/admin/pcs*`, `/api/admin/pc-profiles*` | `pc-management.cjs` |
| `/api/configuration` | `technical.cjs` |
| `/api/promo`, `/api/partner-portal`, `/api/admin/partners*` | `partners.cjs` |
| `/api/business`, `/api/admin/business*` | `business.cjs` |
| `/api/contact`, `/api/admin/contact*` | `contact.cjs` |
| `/api/site-content` | `site-content.cjs` |
| `/api/i18n` | `i18n.cjs` |
| `/api/products`, `/api/nomenclator`, `/api/homepage` | `server.cjs` (+ `nomenclator.cjs`) |
| `/api/admin/*` operații, audit, backup | `admin-operations.cjs`, `audit-history.cjs` |
| `/api/admin/*` achiziții, promoții, imagini, prețuri concurență | `purchases.cjs`, `promotions.cjs`, `images.cjs` / `campaign-images.cjs`, `competitor-*.cjs` |

Grupuri de module:
- **Comenzi și stoc:** `orders`, `order-status`, `inventory`, `cart-quote`, `purchases`
- **Catalog:** `nomenclator`, `technical`, `compatibility`, `images`, `product-mpn`
- **PC-uri și pachete:** `assembled-pcs`, `pc-management`, `bundles`, `promotions`
- **Clienți și parteneri:** `customers`, `customer-google`, `company-customer`, `business`, `partners`
- **Documente și mail:** `order-docs`, `document-pdf`, `talon`, `mail`
- **Conținut și limbă:** `site-content`, `storefront-theme`, `campaign-images`, `i18n`, `i18n-render`
- **Furnizor și concurență:** `accent-*`, `competitor-*`, `catcosta*`, `direct-price-engine`, `product-match`
- **Infrastructură:** `server`, `http-cache`, `asset-version`, `request-origin`, `rate-limit`, `auth`, `admin-operations`, `audit-history`, `*-local-config`

## 4. Frontend — `public/`

### Pagini și fișierele lor proprii
Toate paginile magazinului încarcă **setul comun** (mai jos) plus fișierele proprii:

| Pagină | CSS propriu | JS propriu |
|---|---|---|
| `index.html` (homepage) | `home-design.css`, `home-warm.css`, `home-ux.css`, `product-images.css` | `app.js`, `home-interactions.js`, `early-badges.js`, `contact-widget.js`, `market.js` |
| `catalog.html` | — | `catalog.js`, `config-schema.js`, `market.js` |
| `categories.html`, `category.html` | — | redirecționate 308 spre `catalog.html` (compatibilitate) |
| `product.html` | `pc-products.css` | `product.js`, `config-schema.js`, `market.js` |
| `compare.html` | — | `compare.js`, `config-schema.js` |
| `configurator.html` | `configurator.css`, `pc-products.css` | `configurator.js`, `config-extras.js` |
| `bundles.html` / `bundle.html` | `bundles.css` / `pc-products.css` | `bundles.js` / `bundle-detail.js` |
| `cart.html` | — | `cart-page.js` |
| `checkout.html` | `checkout.css` | `checkout-platform.js`, `client-id.js` |
| `pay.html` | `pay.css` | `pay.js` |
| `account.html` | — | `account.js` |
| `partner.html` | — | `partner.js` |
| `contact.html`, `favorite.html`, `404.html` | — | `interior.js` |
| `termeni`, `termeni-configurator`, `garantie`, `retur`, `confidentialitate` | `legal.css` | — |
| `page.html` (pagină CMS generică) | — | — |
| `login.html` | `login.css` | `login.js` |
| `admin.html` | `admin.css`, `admin-navigation.css` | `admin.js` + `admin-*.js` (mai jos) |

**Setul comun — CSS** (ordinea contează, `dms-final.css` primul): `dms-final`, `styles`, `shop`, `interior`, `shared-chrome`, `account`, `storefront-design`, `platform`, `shared-chrome-final`, `storefront-components`, `site-footer`, `/storefront-theme.css` (generat de server); pe majoritatea paginilor și `shop-forms` (regulile de formular/tabel din `admin.css` folosite de magazin; `admin.css` se încarcă doar în `admin.html`), `storefront`, `usability`, `market`.

**Setul comun — JS:** `i18n-data`, `i18n-core`, `i18n`, `storefront-init`, `catalog-template`, `storefront-components` (cardurile, iconițele `DMSIcons` și vizualizatorul foto `DMSPhotoViewer`), `shared-header`, `bundle-cart`, `customer-storefront`, `storefront-design`, `site-content`, `platform`, `i18n-forms`, `form-drafts`, `product-art`, `shop`, `customer-tools`, `category-icons`, `catalog-menu`, `site-footer`.

### Module admin (`public/admin-*.js`)
| Fișier | Secțiune |
|---|---|
| `admin.js` | nucleu, produse |
| `admin-navigation.js` | meniul lateral |
| `admin-orders.js` | comenzi |
| `admin-stock.js`, `excel-import.js`, `excel-worker.js` | stoc și import Excel |
| `admin-nomenclator.js`, `admin-catalog-template.js` | categorii, specificații, filtre |
| `admin-configurator.js`, `admin-pcs.js` | configurator, PC-uri asamblate |
| `admin-bundles.js` | pachete |
| `admin-customers.js`, `admin-platform.js` | clienți, B2B, firmă, parteneri |
| `admin-design.js` | homepage, temă, conținut |
| `admin-chat.js` | chat și apeluri |
| `admin-competitors.js`, `admin-accent.js` | concurență, furnizor Accent |
| `admin-users.js`, `admin-operations.js` | operatori, drepturi, audit, backup |
| `admin-i18n.js` | traduceri |

### Resurse
```text
public/assets/
├── brand/           logo, favicon; dms-logo-black-v1.svg în antet, dms-logo-white-v1.svg în subsol
├── campaigns/       bannere (versiuni -v1…-v7; vechile versiuni pot fi folosite de CMS)
├── mascot/          mascota DMS (pe site: variantele .webp; PNG-urile -v2 rămân doar ca sursă)
├── market/          imagini de categorie
├── real-products/   imagini de produs implicite
├── icons/           iconițe Tabler (SVG)
└── fonts/           Inter (inter-variable.woff2 = subset latin, latin-ext, chirilic, greacă și simboluri)
public/vendor/       biblioteci externe (xlsx)
public/examples/     șabloane descărcabile (CSV stoc, XLS talon)
```

## 5. Teste — `tests/`

Convenție: `tests/<modul>-test.cjs` testează `src/<modul>.cjs` (ex. `orders-test.cjs` → `orders.cjs`). Testele de pagină/design au numele zonei (`homepage-*`, `catalog-menu-*`, `interior-design-*`). Fișierele `*-fixture.cjs` sunt date de test, nu teste. `cleanup-regression-test.cjs` păstrează regresiile comune găsite la auditul de curățare.
Lista rulată de `npm test` este explicită în `scripts/test.cjs`; un test nou trebuie adăugat acolo.
Teste structurale importante: `structure-test.cjs`, `public-assets-test.cjs`, `shared-chrome-template-test.cjs`, `docs-test.cjs`, `project-map-test.cjs` (pică dacă un modul din `src/`, o pagină sau un folder de prim nivel lipsește din această hartă).

Atenție: lista de fișiere publice permise (`const allowed=new Set([...])` din `src/server.cjs`) este citită ca text, pe o singură linie, de `scripts/check.cjs`, `scripts/project-inventory.cjs`, `tests/structure-test.cjs`, `tests/account-dashboard-fixture.cjs` și scripturile `cloudflare/prepare-*.cjs`, `build-preview.cjs`, `verify-published.cjs`. Nu o reformata pe mai multe linii și nu o muta fără să actualizezi toți acești cititori.

## 6. Scripturi — `scripts/`

| Tip | Fișiere |
|---|---|
| Verificări (sigure) | `check.cjs`, `check-docs.cjs`, `test.cjs`, `source-quality.cjs`, `project-inventory.cjs`, `sync-storefront-chrome.cjs` |
| Backup | `database-snapshot.cjs` |
| Operații pe date (scriu în bază — `/dms-data-safety`) | `import-*.cjs`, `apply-real-stock.cjs`, `backfill-*.cjs`, `migrate-*.cjs`, `fill-*.cjs`, `update-*.cjs`, `create-demo-pcs.cjs`, `remove-pre-accent-photos.cjs` |
| Întreținere fișiere | `optimize-png.cjs` (dry-run implicit), `css-cleanup.cjs`, `cleanup-project-*.ps1`, `archive-cleanup.ps1` |
| Design (Python, exporturi/comparații de imagini) | `export-*.py`, `compare-*.py` |
| Design (Node + Chrome) | `export-real-banners.cjs`: bannerele homepage din fotografii reale de produs → `public/assets/campaigns/dms-editorial-*-v5.webp` cu `--style fan` (implicit pe site), `-v4` cu `--style dark` sau `-v3` cu `--style studio`; `podium`/`neon`/`geo` doar cu `--preview`; `--preview <dir>` nu atinge proiectul |

## 7. Cloudflare — `cloudflare/`

```text
cloudflare/
├── src/production-worker.mjs   intrarea publică
├── src/full-worker.mjs         aplicația completă în Worker
├── src/store-object.mjs        Durable Object DMSStore (SQLite)
├── src/*.mjs                   adaptări: auth, mail, talon, backup, http-bridge
├── admin/                      admin dedicat cloud
├── migrations/                 SQL D1 (istoric preview)
├── test/                       teste cloud (npm test)
├── prepare-*.cjs               pregătire resurse/publicare
├── generated/, .wrangler/      PRIVAT, generat
└── wrangler.jsonc              configurația deploy-ului
```

## 8. Date — `data/` (privat)
`demotrade.sqlite` (+ `-wal`, `-shm`) este baza activă. `backups/` și `managed-backups/` sunt backupuri administrate; fișierele `before-*.sqlite` sunt copii dinaintea unor operații istorice. Nimic din `data/` nu se servește prin HTTP și nimic nu se șterge sau mută fără cererea explicită a proprietarului.
