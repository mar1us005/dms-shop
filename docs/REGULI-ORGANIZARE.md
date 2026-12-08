# Reguli de organizare DMS / DemoTrade

Actualizat: 3 noiembrie 2026. Reguli pentru oricine lucrează în proiect (oameni și Claude). Harta fișierelor este în [HARTA-PROIECT.md](HARTA-PROIECT.md).

## 1. Principiul de bază: căile publice nu se mută
Tot ce e în `public/` are o adresă HTTP (`/shop.js`, `/assets/...`). Adresele sunt folosite de pagini, CMS, comenzi istorice, Cloudflare și teste. **Organizarea se face prin hartă, convenții de nume și documentație, nu prin mutarea fișierelor existente în alte foldere.** O mutare se face doar ca proiect separat, cu redirecționări, actualizarea allowlist-ului și a testelor.

## 2. Unde pun un fișier nou

| Ce adaug | Unde | Nume | Pași obligatorii |
|---|---|---|---|
| Modul backend | `src/` | `kebab-case.cjs`, numit după domeniu (`returns.cjs`) | montat în `src/server.cjs`; test `tests/<modul>-test.cjs`; trecut în hartă |
| Pagină magazin | `public/` | `nume.html` | `dms-final.css` primul, setul comun CSS/JS, `npm run build:chrome`, allowlist |
| JS/CSS al unei pagini | `public/` | același nume ca pagina (`returns.js`, `returns.css`) | allowlist, încărcat în pagină |
| Componentă comună | `public/` | `storefront-*.js` / `.css` | allowlist, folosită din setul comun |
| Modul admin | `public/` | `admin-<sectiune>.js` | allowlist, încărcat în `admin.html`, intrare în meniul admin |
| Imagine | `public/assets/<categorie>/` | `dms-<subiect>-<varianta>-v<N>.webp` | allowlist; versiune nouă în loc de suprascriere |
| Test | `tests/` | `<modul>-test.cjs`; date: `<nume>-fixture.cjs` | adăugat în lista din `scripts/test.cjs` |
| Script de întreținere | `scripts/` | verb la început: `import-`, `migrate-`, `check-`, `export-` | dry-run implicit dacă scrie date; descris în hartă |
| Documentație | `docs/` | `MAJUSCULE-CU-CRATIMA.md` (curentă), `kebab-case.md` (specificații) | dată „Actualizat” sus; link din README dacă e importantă |
| Rezultat generat, log, captură | `output/` sau `tmp/` | liber | niciodată în rădăcină sau în `public/` |

## 3. Reguli de cod
- Potrivește stilul fișierului în care lucrezi; nu reformata cod nemodificat.
- Backend, două forme existente: modul cu rute = fabrică `module.exports=(db,json,read,...)=>{...}` montată în `src/server.cjs`; modul de logică pură = `module.exports={functie1,functie2}` fără acces la HTTP (ex. `assembled-pcs.cjs`). Rutele de administrare au prefixul `/api/admin/`, cele publice nu.
- Validarea finală (preț, stoc, drepturi, totaluri) se face pe server. Browserul doar afișează.
- Scrierile concurente: revizia expirată primește 409, nu se suprascrie.
- Mesajele către utilizator și documentația sunt în română; textele vizibile pe site trec prin i18n (RO/RU).
- Fără dependențe npm noi fără motiv clar și acord; proiectul are intenționat una singură (PDFKit).
- Fără secrete în cod: configurațiile private se încarcă prin `src/*-local-config.cjs`.

## 4. CSS
- `dms-final.css` deține paleta, geometria și mișcarea; se modifică acolo, nu prin suprascrieri noi în altă parte.
- Ordinea stylesheet-urilor e semnificativă. Nu reordona fără verificare vizuală.
- O pagină nouă nu primește CSS copiat dintr-o altă pagină; folosește clasele din `storefront-design.css` / `storefront-components.css`.

## 5. Fluxul unei modificări
1. Găsește locul în [hartă](HARTA-PROIECT.md).
2. Pentru o schimbare mai mare de câteva fișiere: plan scurt înainte de cod.
3. Modifică; adaugă sau actualizează testul.
4. `/dms-verify` (build:chrome → check → test). Pentru UI: verificare în browser, desktop și 375px.
5. Actualizează harta și documentul de domeniu dacă s-au schimbat fișiere, rute sau reguli.
6. Backend: repornește serverul local ca să intre în vigoare.

## 6. Ce nu se face
- Nu se șterge „cod mort” doar pentru că nu apare în homepage: poate fi folosit de CMS, admin, Cloudflare sau comenzi vechi. Se întreabă întâi.
- Nu se lasă fișiere temporare, loguri sau capturi în rădăcină.
- Nu se editează copiile generate de header/footer.
- Nu se rulează scripturi de date pe baza activă fără backup și acord (`/dms-data-safety`).
- Nu se publică online fără acord explicit (`/dms-cloudflare`).
