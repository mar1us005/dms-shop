# DMS Shop: magazin online IT cu administrare, configurator PC și platformă B2B

> **Proiect demonstrativ.** Codul provine din magazinul online construit pentru o firmă reală de distribuție IT.
> Datele firmei, baza de date, imaginile, fonturile, copiile de siguranță și configurațiile private au fost scoase
> sau înlocuite cu date de test. Numele comerciale au fost înlocuite cu „DMS” / „DemoTrade”.

Magazin online complet, scris fără framework de frontend: HTML, CSS și JavaScript în browser, server Node.js cu
SQLite și o variantă de găzduire pe Cloudflare Workers (Durable Objects + D1).

**Stack:** Node.js 24 · SQLite (`node:sqlite`) · HTML/CSS/JavaScript · PDFKit · Cloudflare Workers / D1 · PowerShell

## Ce face

**Pentru clienți**
- Catalog cu grupe și subcategorii, filtre configurabile pe specificații, căutare cu sinonime și toleranță la greșeli
- Configurator PC cu verificarea compatibilității componentelor, PC-uri asamblate și pachete de produse
- Coș, checkout, „cumpără dintr-un clic”, favorite, comparare produse
- Cont de client: profil, comenzi, configurații salvate, securitate; autentificare și cu Google (OAuth + PKCE)
- Conturi de firmă (B2B) și platformă pentru parteneri
- Site bilingv română / rusă, cu traduceri administrate separat de catalog
- Chat cu clienții și formulare cu ciorne locale care exclud datele sensibile

**Pentru administrare**
- Nomenclator de produse, stoc, comenzi cu documente PDF generate pe server
- Monitorizarea prețurilor concurenților: potrivire pe cod producător, istoric, alerte, programare automată
- Promoții, bannere și conținutul site-ului editabile din panou
- Utilizatori și roluri, jurnal de modificări, copii de siguranță ale bazei de date

**Tehnic**
- Cache HTTP cu gzip, ETag și răspunsuri 304 fără citirea fișierului; fișierele binare livrate prin streaming
- Limitare de rată și verificarea originii cererilor care modifică date
- Header și footer comune generate dintr-un singur șablon (`npm run build:chrome`)
- Variantă de publicare pe Cloudflare Workers, cu migrări D1 și teste proprii (`cloudflare/`)

## În cifre

- ~18.000 de rânduri JavaScript (server, browser, Cloudflare) și ~15.000 de rânduri CSS
- 78 de suite de teste automate, rulate pe baze temporare, nu pe baza reală

## Structura

| Dosar | Conține |
|---|---|
| `src/` | modulele serverului (comenzi, catalog, clienți, parteneri, prețuri concurenți, i18n …) |
| `public/` | paginile magazinului și ale panoului de administrare |
| `tests/` | testele automate |
| `scripts/` | verificări și unelte de întreținere |
| `cloudflare/` | varianta de găzduire pe Cloudflare Workers |
| `docs/` | documentația proiectului |

## Pornire locală

```bash
npm ci
npm start
```

- Magazin: http://127.0.0.1:3000/
- Administrare: http://127.0.0.1:3000/admin.html (la prima deschidere se creează contul de administrator)

La prima pornire serverul creează singur baza SQLite în `data/`, cu un catalog demonstrativ.

## Verificări

```bash
npm run check   # sintaxă, importuri, resurse servite, HTML/CSS, documentație
npm test        # testele automate
```

În plus, `qa/` conține teste de interfață (Selenium), de API (Postman/Newman) și de încărcare (JMeter), rulate
automat în GitHub Actions. Detalii în [qa/README.md](qa/README.md).

Testele care verifică imaginile, fonturile și bibliotecile externe sunt sărite automat, pentru că aceste fișiere nu
fac parte din copia demonstrativă.

## Cum am lucrat

Am pornit de la nevoile firmei: un magazin pentru clienți persoane fizice și firme, legat de stocul real și de
prețurile pieței. Am stabilit cerințele, structura datelor și fluxurile, am construit aplicația cu ajutorul
instrumentelor AI (Claude Code, Cursor, Codex), am verificat și corectat codul și am acoperit fiecare funcție cu teste.

---

**English summary:** DMS Shop is a framework-free IT e-commerce store with a Node.js + SQLite backend: catalog with
configurable spec filters, PC configurator with compatibility checks, B2B accounts and partner platform,
RO/RU localization, competitor price monitoring, admin panel with PDF order documents, and a Cloudflare Workers
deployment variant. QA suite: Selenium UI tests, Postman/Newman API tests and a JMeter load test, all in CI.
Sanitized showcase copy: company data, database, images and private configs were removed.

Autor: **Dicusară Marius**
