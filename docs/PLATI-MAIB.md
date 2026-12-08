> Revizie locală: 3 noiembrie 2026. Integrarea bancară nu este activată. Specificațiile furnizorului citate mai jos sunt referințe istorice; nu au fost reverificate online în această întreținere. Nu configura o integrare reală după acest document fără documentația actuală a băncii și autorizarea proprietarului.

# Plăți DemoTrade prin maib

Furnizor ales de utilizator: maib. La cererea utilizatorului, plățile sunt amânate pentru ultima etapă, după celelalte module și integrarea furnizorului. Integrarea nu este activă; contractul e-commerce și accesul de test nu sunt încă confirmate. Aceste informații vor fi solicitate când reluăm etapa plăților.

## Domeniu

- Plăți cu cardul Visa/Mastercard prin serviciul e-commerce.
- MIA pentru magazinul online, cu activarea și documentația aferentă confirmate de bancă.
- Monedă: MDL; total calculat pe server din comanda salvată.
- Starea plății se păstrează separat de starea comenzii. Plata nu trece automat comanda în pregătire.
- Regula actuală de stoc: procesarea nu scade stocul; finalizarea îl scade atomic o singură dată, iar ieșirea din finalizat îl restituie conform contractului de inventar. Alegerea plății nu schimbă această regulă.

## Decizie de flux înainte de implementare

Propunere neaprobată, de discutat în ultima etapă: permiteți plata după verificarea disponibilității și trecerea comenzii în pregătire. Plata imediată la plasare necesită o decizie suplimentară privind rezervarea stocului, deoarece comenzile noi nu reduc disponibilul și mai mulți clienți pot solicita ultimele bucăți.

## Implementare planificată

1. Adaptor de plată cu configurare separată pentru test și producție; secrete doar pe server.
2. Inițiere asociată comenzii și tentative persistente, fără dublarea încasării la reîncercare.
3. Confirmarea rezultatului prin mecanismele autentificate documentate de maib, cu verificarea comenzii, sumei și monedei. Revenirea browserului nu este dovadă de plată.
4. Statut de plată și referință tranzacție în administrare; istoric al evenimentelor.
5. Teste pentru succes, refuz, expirare, notificări repetate și rezultat întârziat. Activare reală după testarea integrării și configurarea serviciului la bancă.

Nu se presupune că datele de acces pentru carduri sunt valabile și pentru MIA. Rambursările și momentul încasării trebuie stabilite înainte de lansarea plăților reale.

## Informații necesare

- Confirmarea contractului pentru acceptarea plăților online și a metodelor activate.
- Acces de test: documentația e-commerce indică Project ID, Project Secret și Signature Key; acestea se configurează local pe server, nu în documentele proiectului.
- Domeniul public și configurația de găzduire pentru integrarea cu banca.

## Surse oficiale consultate la 7 septembrie 2026

- [maib e-commerce](https://www.maib.md/ro/persoane-juridice/e-commerce/e-commerce)
- [Etapele integrării e-commerce](https://docs.maibmerchants.md/e-commerce/ro/etape-si-cerinte-pentru-integrare/etapele-integrarii)
- [maib QR MIA](https://www.maib.md/ro/plati-prin-qr-mia)
