# DMS — configuratorul compact aprobat

> Revizie document: 2026-11-03. Jurnal istoric: rezultatele, capturile, dimensiunile și mențiunile „curent” de mai jos se referă la etapele datate, nu la o nouă verificare manuală. Contractele actuale sunt în [RO/RU și ciorne](RO-RU-SI-CIORNE.md) și [întreținere](INTRETINERE.md). Recompresia PNG poate schimba dimensiunile/hash-urile fișierelor, fără schimbarea pixelilor; dovezile vechi pot fi arhivate.

Implementat la 20 octombrie 2026 pentru Office, Gaming și Custom, după macheta aprobată.

## Structură și funcții

Titlu compact și indicator de profil; alegerea componentelor în stânga, în liste cu separatoare; total, progres, componente și acțiune principală în dreapta; carcasa și consumul/performanța secundare și pliabile. Pe mobil produsele preced rezumatul, cu acces rapid din bara fixă și control de revenire.

Motorul de compatibilitate și validarea serverului nu au fost modificate. Controalele existente sunt mutate, nu clonate ca elemente decorative. Sunt păstrate selecția/înlocuirea validată, confirmările, stocul/prețurile, undo/reset, filtrele/sortarea, previzualizarea/galeria, comparația, suplimentele/cantitățile, salvarea locală/în cont, linkul partajat, importul/exportul, specificația/PDF și confirmarea pentru coș.

„Salvează” deschide panoul complet. „Verificări și opțiuni” conține avertismentele, confirmarea, anularea și resetarea. Când lipsesc componente obligatorii, acțiunea principală duce la prima categorie lipsă; după completare, confirmarea continuă să condiționeze adăugarea în coș.

FPS/3DMark este pregătit pentru conectare ulterioară, fără valori simulate. Consumul folosește numai datele disponibile și rezerva documentată; informația lipsă rămâne indisponibilă.

## Fișiere și verificare

- `public/configurator.js`: structură și navigare comună.
- `public/configurator.css`: prezentarea canonică a interiorului.
- `public/dms-final.css`: eliminarea vechiului fundal Studio și acțiunea de finalizare.
- `tests/configurator-workflow-test.cjs`: regresii suplimentare pentru structură, navigare și motion.
- `scripts/compare-configurator-atelier.py`: planșe exclusiv pentru QA, fără editarea artworkului.

Raportul și limitele verificării sunt în `design-qa.md`. Macheta este în `output/configurator-design-audit-20261020/approved-mockup.png`; capturile/comparațiile sunt în `output/configurator-atelier-20261020/`. Selecția originală de 8.295 MDL a fost restabilită după teste; nu a fost trimisă nicio comandă.
