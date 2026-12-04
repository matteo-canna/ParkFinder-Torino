# ParkFinder Torino

App: https://matteo-canna.github.io/ParkFinder-Torino/ (installabile su iPhone e Android dalla schermata Home)

App web personale (non commerciale) per trovare parcheggio a Torino.

## Cosa mostra
- **Zone blu** (sosta a pagamento) – Città di Torino, CC BY, dato del 2019
- **ZTL** con orari e giorni di sospensione – Città di Torino, CC BY, dato del 2019
- **Parcheggi in struttura** con capienza e, **posti liberi in diretta** tramite il ponte Cloudflare in `worker-5t/` – 5T Torino, CC BY
- Segnaposto con il numero di posti liberi; grigio con 🕒 se il dato è vecchio
- Ricerca indirizzo, "Vicino a me", navigazione con Waze o Google Maps

## Regola dei dati
Ogni dato è **Verificato** (misurato, con orario: i posti liberi 5T) oppure **Informativo** (regole e mappe).
L'app non mostra mai stime come se fossero posti liberi.

## Interfaccia
- Mobile: mappa a tutto schermo, ricerca in alto, livelli attivabili, pannello trascinabile dal basso
- PC: pannello laterale a sinistra
- Tema chiaro e scuro automatici; funziona anche con rete scarsa (service worker)
- Codice: `index.html`, `assets/app.css`, `assets/app.js`

## Fonti
- Mappa: OpenFreeMap, © OpenMapTiles, dati © OpenStreetMap contributors
- Open data Città di Torino: https://aperto.comune.torino.it
- 5T parcheggi: https://opendata.5t.torino.it/get_pk
