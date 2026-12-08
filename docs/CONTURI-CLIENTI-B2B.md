# Conturi clienți, dealeri și B2B

Actualizat la sursele locale din 3 noiembrie 2026. Testele din etapele istorice sunt dovezi ale etapelor respective, nu o certificare a mediului public actual.


## Unde se folosesc

- Magazin: `account.html`, accesibil din butonul Cont și footer.
- Administrare: **Setări → Clienți și B2B**. Nu confunda conturile magazinului cu **Utilizatori**, care gestionează accesul angajaților în admin.
- Dealerii și regulile promo-codurilor se configurează în **Setări → Parteneri și promocoduri**. În Clienți și B2B asociezi contul de email cu partenerul existent.

## Conturile

Clienții se pot înregistra cu email și parolă. În cont își pot salva numele, telefonul, o adresă de livrare și datele firmei pentru facturare. Checkout-ul le completează automat. Comenzile sunt asociate după identificatorul contului autentificat, nu după emailul tastat. Comenzile istorice de vizitator nu se transferă automat către cineva care declară aceeași adresă de email.

Favoritele contului sunt păstrate pe server. La autentificare acestea înlocuiesc lista locală; nu importăm automat favoritele unui utilizator anterior de pe același dispozitiv. Google OAuth este implementat condiționat de configurare; nu există încă un carnet cu mai multe adrese sau autentificare în doi pași.

Administratorul poate crea un cont, activa/dezactiva accesul și acorda independent B2B sau asocierea dealer. Modificarea drepturilor închide sesiunile existente ale contului. Parolele sunt derivate cu scrypt și nu sunt returnate în admin.

La creare se poate introduce o parolă temporară, cu schimbare obligatorie înainte de accesarea datelor/comenzilor/prețurilor B2B. Alternativ, se generează un link privat de stabilire a parolei, afișat o singură dată, valabil o oră. Linkurile sunt de unică folosință; resetarea parolei revocă sesiunile vechi. Nu trimitem parole permanente în clar prin email.

## Email

Trimiterea linkului la creare folosește configurația SMTP existentă a magazinului. Fără SMTP, linkul poate fi transmis manual persoanei vizate. Recuperarea parolei are un răspuns public generic, fără să confirme dacă un email există. Livrarea reală a emailurilor nu a fost testată în această etapă.

Înregistrarea nu verifică încă posesia emailului printr-un mesaj de confirmare. Verifică identitatea partenerului înainte de acordarea manuală a accesului dealer/B2B. Pentru lansare externă sunt necesare domeniul public, HTTPS, configurarea URL-urilor de activare și adaptarea validării originii la infrastructura HTTPS; serverul actual este configurat pentru mediul local HTTP. Opțiunea `DEMOTRADE_SECURE_COOKIES=1` activează atributul Secure al cookie-ului client, dar nu înlocuiește configurarea HTTPS a serverului/proxy-ului.

## Google OAuth

`src/customer-google.cjs` și `public/account.js` implementează fluxul; butonul este dezactivat când configurația nu este disponibilă. Serverul local citește variabilele GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET / GOOGLE_REDIRECT_URI sau configurația privată prin `src/google-local-config.cjs`. `.env.google.example` este numai un exemplu. Nu salva secretele în surse. Callbackul local implicit este `/api/customer/google/callback`; producția are nevoie de callback HTTPS înregistrat separat. Asocierea conturilor nu se face automat doar după email; fluxul și verificarea identității sunt protejate în testul dedicat.

## Prețurile B2B

- Introdu separat prețul fiecărui produs în USD, cu TVA inclus, în Clienți și B2B.
- Introdu cursul comercial: câți MDL reprezintă 1 USD, cu până la patru zecimale. Inițial cursul este neconfigurat; nu am inventat un curs pentru magazin.
- Câmp de preț gol înseamnă **Solicită preț**, nu zero și nici preț public convertit. Cererile se înregistrează în admin și pot fi marcate rezolvate.
- Conversia pe unitate se rotunjește la bani. Prețurile USD, cursul și revizia sunt păstrate în comandă; schimbările ulterioare nu rescriu istoricul.
- Prețurile B2B sunt furnizate doar sesiunilor autorizate. Validarea, conversia, drepturile și totalul comenzii se verifică pe server.
- Prețurile B2B nu se cumulează cu promo-codurile retail în această versiune.
- Totalurile de comandă, evidența și plata rămân în MDL. În catalog/pagina produsului sunt afișate prețurile USD ale partenerului.
- Pachetele cu cadouri necesită o ofertă B2B separată. Nu se calculează automat un pachet angro din prețurile componentelor și nu se aplică implicit cadourile retail. Pagina pachetului trimite partenerul la contact pentru ofertă; comenzile B2B de pachet sunt blocate pe server până la definirea unei reguli separate.

## Zona dealerului

Același cont poate avea acces B2B și dealer. Secțiunea dealer afișează numai codurile asociate partenerului și vânzările/recompensele sale. Nu expune datele personale ale clienților recomandați, costurile de achiziție sau tokenurile comenzilor. Datele provin din evidența existentă de parteneri, cu regulile sale de finalizare/încasare/perioadă de așteptare. Nu se efectuează transferuri financiare automate.

Portalul vechi pe link privat rămâne disponibil pentru compatibilitate. Revocarea lui se face în Parteneri și promocoduri; dezactivarea contului de email revocă sesiunile contului, nu înlocuiește revocarea acelui link separat.

## Pagini și aspect

- `catalog.html`: catalog unic, cu grupe de navigare și filtre specifice subcategoriei reale.
- `categories.html` și `category.html?category=…`: aliasuri istorice cu redirect 308 către catalog; nu dublează indexul sau lista produselor.
- `bundle.html?id=…`: pagină individuală de pachet, legată din lista pachetelor.
- `account.html`: dashboard cu profil, comenzi, favorite, configurații, securitate și zona dealer; pentru vizitatori autentificarea/înregistrarea/recuperarea sunt popupuri.
- Headerul public folosește aceeași structură și aceleași reguli comune de afișare ca homepage-ul. Footerul folosește componenta comună `site-footer.js` și stilurile comune. Login-ul administrativ rămâne separat, fără navigarea clienților.

## Verificări

Contul și checkout-ul sunt localizate RO/RU. Ciornele nesalvate ale profilului/checkout-ului sunt temporare, izolate după cont și filă; nu se trimit automat și exclud câmpurile sensibile. Pentru expirare, anulare, limite și testele de refresh/istoric vezi [RO-RU-SI-CIORNE.md](RO-RU-SI-CIORNE.md).

Suite relevante: `customers-b2b-test.cjs` și `customer-google-test.cjs`; lista completă curentă este în `scripts/test.cjs`. Acoperire nouă: înregistrare, profil, favorite, izolarea conturilor și comenzilor, drepturi admin, sesiuni revocate, prețuri private, rotunjire, curs istoric, oferte expirate, idempotentă după schimbarea cursului, produse fără preț, cereri de ofertă fără duplicate, resetare unică, parolă temporară, CSRF, asociere dealer și dezactivare cont.

Browser: autentificare client și admin pe bază separată, profil precompletat, istoric, zona dealer cu codul său, catalog USD, checkout MDL, meniul de categorii, editorul Clienți și B2B și afișare la 390 px. Nu am introdus conturi de test, prețuri B2B sau cursuri demonstrative în baza reală a magazinului; nu am expediat emailuri sau efectuat plăți reale.
