# Audit, permisiuni și backup
Actualizat: 3 noiembrie 2026.

## Audit și control de acces
`audit-history.cjs` păstrează istoricul catalogului. `admin-operations.cjs` adaugă audit operațional, permisiuni granulare, versiuni CMS și operații de backup.
Trigger-ele refuză modificarea/ștergerea arhivelor protejate, dar nu pot proteja baza împotriva unui administrator cu acces direct la fișierul SQLite. Nu presupune că fiecare acțiune din fiecare modul este acoperită identic.
Validarea drepturilor se face server-side; ascunderea taburilor nu este suficientă. Exporturile și restaurările sunt operații privilegiate.

## Backup local
```powershell
node scripts/database-snapshot.cjs backup data/demotrade.sqlite data/backup-nou.sqlite
node scripts/database-snapshot.cjs restore data/backup-nou.sqlite data/restaurare-verificare.sqlite
```
Destinațiile trebuie să fie noi. Snapshotul SQLite include starea WAL și verifică integritatea; nu copia brut baza activă.
Există acum setări de backup programat și interfață de operații în admin. Backupurile gestionate local se află lângă baza aleasă, în `managed-backups`. Programarea este dezactivată implicit; nu o activa în timpul unei curățări.
Restaurarea pregătește o bază separată. Activarea necesită oprire controlată, păstrarea originalului și alegerea explicită a bazei restaurate. Nu elimina WAL/SHM în timpul funcționării.

## Cloudflare
Runtime-ul cloud folosește checkpointuri native și pregătirea recuperării, nu o copie locală care poate fi pusă direct peste Durable Object. Vezi [DEPLOYMENT.md](../cloudflare/DEPLOYMENT.md).
Copiile, configurațiile generate, parolele derivate, comenzile și datele clienților sunt private. Nu publica arhiva curățării sau directoarele `data` / `cloudflare/generated`.

## Verificări
`admin-operations-test.cjs`, `audit-backup-test.cjs`, `orders-test.cjs` și testele modulelor verifică contracte pe baze temporare.
Nu este un audit exhaustiv de securitate și nu afirmă acoperirea tuturor operațiunilor manuale.

Optimizarea fișierelor nu activează backupuri programate, nu compactează baza și nu șterge copii vechi. Originalele PNG și manifestul din 3 noiembrie sunt într-un director extern, separat de backupurile SQLite. Vezi [INTRETINERE.md](INTRETINERE.md). Ciornele eligibile ale formularelor sunt temporare în sessionStorage, nu backupuri; politica lor de confidențialitate este în [RO-RU-SI-CIORNE.md](RO-RU-SI-CIORNE.md).

