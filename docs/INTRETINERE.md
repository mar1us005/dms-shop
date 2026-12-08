# Întreținere și optimizare locală

Revizie document: 2026-11-03. Nu reprezintă un deploy sau un audit vizual nou pe toate dispozitivele.

## Reguli de siguranță

Nu șterge baza activă, WAL/SHM, backupurile administrate sau exporturile Cloudflare pentru a micșora proiectul. Nu rula VACUUM, importuri, seed-uri sau restaurări pe magazinul activ ca pas de optimizare. `node_modules` și `.runtime` sunt instalări funcționale, nu surse duplicate de eliminat arbitrar. Cloudflare este o aplicație de găzduire separată, cu propriile dependențe și date private.

Materialele istorice pot fi arhivate separat numai cu domeniul și destinația confirmate. Păstrează un manifest cu hash-uri și verifică recuperarea. O referință textuală absentă din inventar nu dovedește că un asset nu este folosit de CMS sau de o comandă istorică.

## Optimizările din 3 noiembrie

- Fișierele binare statice locale sunt transmise prin `sendFile()` cu backpressure. HEAD/304 nu deschid corpul fișierului; textul rămâne pe traseul gzip. Tipurile JPEG `.jpg`/`.jpeg` sunt explicite. Nu se modifică URL-uri, prețuri, stocuri sau reguli comerciale.
- Cache-ul gzip rămâne limitat la 8 MiB/200 intrări; cache-ul HTML localizat are limite proprii. Nu sunt introduse cache-uri nelimitate pentru întreg catalogul sau pentru toate imaginile.
- Recompresie PNG strict fără pierderi: se schimbă numai DEFLATE/IDAT; pixelii decodați, transparența, dimensiunile și celelalte chunk-uri/metadate rămân identice. APNG și fișierele cu extensie PNG dar conținut diferit sunt lăsate neschimbate.
- Documentele active sunt actualizate, iar rapoartele istorice sunt marcate ca atare. Inventarul este regenerabil și nu citește conținutul bazelor/configurațiilor private pentru referințe sau hash-uri.

Prima recomprimare a redus 28 de fișiere cu 1.312.659 bytes, fără eliminarea imaginilor. Originalele și manifestul SHA-256 sunt în `<arhiva-locala>/old project/maintenance-2026-11-03/assets-originals`. Cele șapte nume PNG istorice cu date JPEG au fost păstrate; nu le redenumi fără actualizarea contractelor și a referințelor CMS.

Majoritatea spațiului proiectului rămâne în baze, backupuri, exporturi/cache-uri private și runtime/dependențe. Economia PNG nu este prezentată drept o reducere de sute de MB și nu implică arhivarea lor.

## Comenzi repetabile

Cu Node 24, din rădăcina proiectului:

```powershell
npm run check
npm test
npm run inventory
npm run optimize:png
```

Ultima comandă este dry-run. Aplicarea necesită o destinație externă, nouă, pentru originale:

```powershell
node scripts/optimize-png.cjs --apply --backup-root '<arhiva-locala>/old project/o-revizie-noua/assets-originals'
```

Scriptul nu reciclează și nu suprascrie backupuri existente. Verifică CRC, identitatea fluxului decodat și hash-urile înainte/după. Dacă se întrerupe, manifestul și originalele se păstrează. Pentru revenire verifică hash-ul `afterSha256` al fișierului curent, apoi restaurează selectiv originalul cu `beforeSha256`; nu suprascrie modificări ulterioare fără confirmare.

`scripts/check-docs.cjs` verifică documentele Markdown și legăturile locale. Linkurile externe și capturile istorice private nu sunt certificate prin acest control. Rapoartele de test din `output/` sunt generate și nu se publică.

## Validare și limite

Rulare locală din 3 noiembrie 2026: 69 suite/scenarii trecute, 1 omis din lipsa fixture-ului istoric de stoc, 0 eșecuri; 28 teste Cloudflare trecute. Controlul Markdown acoperă 22 documente. Testul HTTP a comparat 295 de răspunsuri statice byte-identic și a verificat separat redirecționările catalogului/adminului. `PRAGMA quick_check` pe baza activă, deschisă read-only: `ok`. Nu s-au trimis comenzi, apeluri, mesaje sau plăți reale; nu s-a făcut deploy. Rularea aceasta nu este o nouă inspecție vizuală integrală desktop/telefon.

Jurnale generate: `output/maintenance-tests-20261103.log`, `output/cloud-tests-20261103.log`, `output/png-optimization-20261103.json` și `output/png-verify-20261103.json`. Verificarea de după optimizare nu mai propune alte modificări PNG în același algoritm. Aceste rezultate sunt datate; o modificare ulterioară necesită o rulare nouă.

Teste dedicate: `static-stream-test.cjs`, `public-assets-test.cjs`, `http-cache-test.cjs`, `png-optimize-test.cjs`, `docs-test.cjs`. Verificarea HTTP compară fiecare resursă permisă cu fișierul local pe o aplicație SQLite în memorie, nu pe baza magazinului. Rulează și suita locală, verificarea surselor/header-footer și testele Cloudflare. Un skip pentru fixture-ul istoric de stoc nu înseamnă test de import trecut.

Schimbările backend necesită repornirea controlată a serverului local, după identificarea procesului. Nu opri toate procesele Node. Fișierele de găzduire generate nu se publică și datele online nu se înlocuiesc în această operație. Pentru Cloudflare urmează [DEPLOYMENT.md](../cloudflare/DEPLOYMENT.md), numai după autorizarea publicării.
