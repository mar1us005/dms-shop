# QA: teste automate pentru magazin

Trei niveluri de testare pentru magazinul demonstrativ, rulate automat în GitHub Actions la fiecare schimbare
(`.github/workflows/qa.yml`), pe un server pornit din cod, cu catalogul demonstrativ.

| nivel | unealtă | ce verifică |
|---|---|---|
| interfață | Selenium + unittest, Page Objects | căutare, filtrare pe subgrupe, pagina produsului, coș (adăugare, cantitate, limita de stoc, ștergere), versiunea în rusă, autentificare greșită |
| API | colecție Postman rulată cu Newman | catalog, calculul coșului (preț schimbat, stoc insuficient, coș gol, produs inexistent), conturi (înregistrare, sesiune, parolă greșită), securitate (Origin/CSRF, cookie HttpOnly, antete CSP și nosniff, timp de răspuns) |
| încărcare | JMeter | 20 de clienți simultani, 60 de secunde, pe pagina principală, API, căutare, produs și coș; țintă: 0 erori și p95 ≤ 500 ms |

## Rulare locală

```bash
npm ci && npm start                                   # magazinul pe http://127.0.0.1:3000

# interfață (Chrome instalat)
pip install -r qa/requirements.txt
python -m unittest discover -s qa/ui -v

# API
npx newman run qa/api/dms-shop.postman_collection.json

# încărcare (JMeter 5.6)
jmeter -n -t qa/load/shop-load.jmx -Jusers=20 -Jduration=60 -l qa/artifacts/load.jtl -e -o qa/artifacts/load-report
python qa/load/check_results.py qa/artifacts/load.jtl --p95 500
```

Colecția Postman se poate importa și în aplicația Postman; adresa serverului e variabila `baseUrl`.

## Cum sunt construite

- **Page Objects** (`ui/pages.py`): selectorii stau într-un singur loc, testele descriu doar comportamentul.
- **Browser nou pentru fiecare test**, ca un coș rămas de la alt test să nu influențeze rezultatul; la un test picat
  se salvează o captură de ecran în `qa/artifacts/`.
- **Așteptări explicite** (`WebDriverWait`) în loc de pauze fixe, ca testele să nu fie instabile.
- **API**: variabilele (prețul curent, emailul de test) se iau din răspunsuri, nu sunt scrise de mână, iar fiecare
  rulare folosește un cont nou.
- **Încărcare**: `check_results.py` citește rezultatele JMeter și oprește pipeline-ul dacă apar erori sau dacă 95%
  din răspunsuri depășesc pragul; tabelul apare în sumarul job-ului, iar raportul HTML JMeter e salvat ca artefact.
