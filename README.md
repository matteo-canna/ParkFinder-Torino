# ParkFinder Torino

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

## Fonti
- Mappa © OpenStreetMap contributors
- Open data Città di Torino: https://aperto.comune.torino.it
- 5T parcheggi: https://opendata.5t.torino.it/get_pk
