# RO/RU, navigare și ciorne

Revizie document: 2026-11-03. Contracte verificate în sursele locale; nu confirmă publicarea online.

## Limbi și surse

Corecții 2026-11-03: pachetele folosesc traducerea entității `bundles:<id>:name`, cu implicit RU pentru cele trei pachete demonstrative. Bannerul editorial este tradus înainte de inserare; etichetele pentru navigarea pachetelor și sugestiile de căutare sunt incluse în dicționarul configurabil din admin.

Magazinul folosește `/ro/` și `/ru/`; administrarea și loginul operatorilor rămân separate. Linkurile publice păstrează căutarea, filtrele, parametrii și hash-ul. Un link explicit într-o limbă o selectează; Înapoi/Înainte respectă ultima alegere memorată în `dms-language`, fără revenire la limba veche din istoric.

- `src/i18n.cjs`: dicționar cu revizii, istoric și acces controlat. GET `/api/admin/i18n` oferă editorului sursele; PUT salvează maximum 100 texte/512 KB, cu verificarea originii și reviziei.
- `public/admin-i18n.js`: Setări → Traduceri RO/RU, căutare, filtrare după secțiune, texte noi și salvare explicită. Necesită dreptul Design și conținut. Conflictele 409 nu se rezolvă prin suprascriere forțată.
- `public/i18n-data.js`: texte RU implicite; `i18n-core.js`: motor comun browser/server. Traducerea goală folosește implicitul; lipsa unei traduceri RU poate păstra sursa RO. Modelele, codurile și textele utilizatorului nu se traduc automat.
- `src/i18n-render.cjs`: HTML tradus și bootstrap înaintea afișării. `public/i18n.js` localizează conținutul dinamic și pregătește popupurile înainte de deschidere; protejează revenirea din istoricul/cache-ul browserului.

Textele sunt separate de produse, prețuri, stoc, identificatori și nomenclator. API-ul public exclude produsele nepublicate și informațiile private. Nu pune secrete, HTML executabil sau identificatori modificați în traduceri.

## Evitarea afișării în limba greșită

Paginile cu randare asincronă au `data-render-pending`, un indicator tradus și spațiu de încărcare. Rendererul apelează `DMSI18n.pageReady()` după datele inițiale; traducerea și restaurarea ciornelor se fac înaintea cadrului vizibil. Imaginile/fonturile au o așteptare limitată, nu o pagină ascunsă nelimitat. `prepareOverlay()` este folosit înainte de deschiderea dialogurilor și după actualizări dinamice.

`?rendercheck=1` activează numai diagnosticul local DOM `#dms-render-metrics`: cadre cu texte cunoscute netraduse, deplasări și deschideri de popup. Nu înregistrează valorile formularelor. Nu este dovadă că toate textele CMS au o traducere sau că toate dispozitivele fizice au fost verificate.

## Ciorne temporare, nu salvare pe server

`public/form-drafts.js` păstrează în `sessionStorage` numai câmpurile permise pentru checkout, profil, apel și chat. Separă contul autentificat de vizitator și fiecare formular de celelalte. Ciorna expiră după 30 de minute de la ultima editare; nu se trimite în backend. Nu este o sincronizare între file sau dispozitive și nu garantează recuperarea dacă browserul blochează/șterge stocarea sesiunii.

Sunt păstrate numele, telefonul, emailul, tipul clientului, compania, adresele, opțiunile permise de primire/plată, codul promoțional tastat și textul nestrimis din apel/chat. O opțiune eliminată din configurația actuală nu este forțată la restaurare. Un promocod restaurat nu este o ofertă valabilă automat: aplicarea/cotația se verifică din nou.

Parolele, tokenurile, fișierele, datele bancare, IBAN, IDNO și codurile TVA nu sunt memorate în această ciornă. Restaurarea așteaptă identitatea contului și completarea inițială a formularului, ca să nu fie suprascrisă de datele serverului. Valorile nu sunt traduse. Un câmp golit intenționat rămâne gol.

Ciorna profilului se șterge la salvare reușită sau „Renunță la modificări”; deconectarea șterge ciornele. Comanda reușită, cererea de apel reușită și mesajul trimis șterg ciorna aferentă. Restaurarea nu apasă butoane, nu creează comenzi și nu trimite cereri/mesaje.

`i18n-forms.js` păstrează separat un transfer unic, de maximum două minute, la schimbarea limbii: câmpuri eligibile și starea configuratorului. Nu înlocuiește ciornele și nu modifică selecțiile din admin.

## Verificare fără trimiteri

Rulează `tests/i18n-test.cjs`, `tests/i18n-site-test.cjs`, `tests/form-drafts-test.cjs` și suita completă. Fixture-ul `tests/i18n-browser-fixture.cjs` folosește SQLite în memorie pe portul 3139; blochează și numără trimiterile de comenzi, plăți, apeluri, mesaje și profil. Nu îl publica și nu îl monta în serverul real.

În browser verifică RO și RU, desktop și 390/320 px: completează date fictive, refresh, altă pagină, Înapoi/Înainte, redeschiderea popupului, anularea și golirea deliberată a ciornei. Verifică separat mesajele native de validare și preferința de mișcare redusă. Nu introduce parole noi și nu trimite formularele reale pentru testarea aspectului.
