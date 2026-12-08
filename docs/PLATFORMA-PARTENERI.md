# Platformă și parteneri

Actualizat: 3 noiembrie 2026; contractele sunt cele din `business.cjs`, `partners.cjs` și `cart-quote.cjs`.

## Unde se administrează

- Setări → Datele firmei: date juridice, contacte, regim TVA, mod demonstrativ/live.
- Setări → Platformă: identitate, font, module, plată, predare, pagini informative și ordinea celor trei grupuri centrale ale homepage-ului.
- Setări → Parteneri și promocoduri: parteneri, coduri, costuri confirmate, vânzări atribuite și evenimente financiare.

Setările existente de design și conținut rămân disponibile. Pagini și linkuri suplimentare sunt momentan editate ca JSON validat; nu este un constructor vizual de pagini. Antetul principal, bannerul, showroom-ul și footer-ul își păstrează amplasarea.

## Pornirea programului de parteneri

1. Completează datele reale ale firmei și confirmă regimul TVA. Nu activa modul live cu date demonstrative.
2. Confirmă costul net real al fiecărui produs eligibil și sursa acestuia. Importul care schimbă costul invalidează confirmarea anterioară.
3. Creează partenerul și codul. Valorile inițiale sunt reducere 3%, marjă minimă rămasă 5%, recompensă dezactivată.
4. Clientul aplică codul la finalizarea comenzii. Produsele neeligibile sunt păstrate la prețul normal. Codul atribuie vânzarea inclusiv când nu există reducere eligibilă.
5. Opțional, generează un link privat de raportare pentru partener. Expiră în 30 zile; regenerarea îl invalidează pe cel precedent. Nu include datele personale ale cumpărătorilor sau costurile de achiziție.

## Regula de marjă

Marja este raportată la venitul net din vânzare, nu la costul de achiziție. Din venitul după reducere se scad costul net confirmat, costurile directe configurate și comisionul propus. Rezultatul trebuie să reprezinte cel puțin pragul configurat din venitul net. TVA se calculează după regimul firmei și rata standard configurată; nu există încă rate TVA diferite pe produs.

Costurile estimate automat nu sunt acceptate drept costuri confirmate. Regimul TVA neconfirmat blochează reducerea. Pentru pachete, eligibilitatea se verifică pe întreg pachetul și include costurile cadourilor. Cumulul cu alte promoții și eligibilitatea pachetelor sunt dezactivate implicit.

La confirmarea comenzii, serverul recalculează prețurile și eligibilitatea. Oferta expirată sau modificată trebuie reaplicată. Regula, costurile și datele vânzătorului se păstrează ca instantaneu; schimbările viitoare nu rescriu comenzile vechi. Produsele comenzilor atribuite nu se repricesc și nu se unesc cu alte comenzi.

## Recompense, retururi și plăți

Recompensele pot fi activate per cod: procent din marja eligibilă sau din venitul net eligibil. Recomandarea inițială rămâne evidența vânzărilor fără comision până la stabilirea condițiilor comerciale.

Aprobarea necesită comandă finalizată, încasare integrală înregistrată, predare confirmată și expirarea perioadei configurate. Alegerea metodei de plată nu reprezintă încasare. Evenimentele financiare sunt evidență internă, nu execută transferuri bancare. Retururile reduc recompensa; dacă aceasta a fost deja plătită, raportul arată soldul negativ de recuperat. Returul fizic în stoc se gestionează separat, după inspecție. Corecțiile unor evenimente financiare introduse greșit necesită încă intervenție asistată, nu ștergerea istoricului.

## Limite și lucruri de stabilit înainte de lansare

- Tranzacțiile rămân în MDL. Adaptarea este pentru alte magazine de produse; servicii cu programări, abonamente sau mai multe monede necesită dezvoltare separată.
- Promocodul se introduce în checkout-ul public; formularele de creare manuală din admin/chat nu au încă un câmp dedicat.
- Coșul și cotația comună acceptă SKU-uri, variante PC și pachete; pagina individuală de pachet rămâne distinctă.
- Logo-ul se selectează printr-o cale locală deja servită; nu există un nou uploader de logo.
- Generarea locală XLS rămâne dependentă de Excel și necesită adaptarea identității separat; runtime-ul Cloudflare folosește un adaptor fără Excel desktop. Documentele HTML/PDF ale comenzilor folosesc datele firmei salvate cu comanda.
- Sunt necesare datele reale ale firmei, costurile reale, condițiile de livrare și regula de recompensare. Nu au fost create parteneri sau coduri demonstrative în baza magazinului.

## Verificări

Magazinul și interfețele client sunt RO/RU; traducerile nu schimbă prețurile, costurile, identificatorii sau înregistrările financiare. O ciornă locală sau alegerea unei metode de plată nu este o comandă/salvare/încasare. Vezi [RO/RU și ciorne](RO-RU-SI-CIORNE.md).

`scripts/test.cjs` este lista curentă; `partners-platform-test.cjs` și `mixed-cart-test.cjs` includ teste pentru cost necunoscut, marjă după reducere, atribuirea atomică, retrimitere fără dublare, limite per client, retur/comision, accesul privat și invalidarea ofertelor. Testele folosesc baze SQLite temporare. Verificarea în browser a acoperit salvarea setărilor și o comandă demonstrativă cu cod și livrare.

