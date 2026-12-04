# Ponte 5T (Cloudflare Worker)

5T pubblica ogni 5 minuti i posti liberi dei parcheggi in struttura di Torino
(https://opendata.5t.torino.it/get_pk), ma il browser non può leggerli direttamente
perché manca l'intestazione CORS. Questo Worker li legge e li restituisce con quell'intestazione.

- Indirizzo: https://parkfinder-5t.matteo-parkfinder.workers.dev
- Conserva la risposta per 60 secondi, quindi a 5T arriva al massimo una richiesta al minuto.
- Accetta solo richieste GET.

## Comandi (dalla cartella worker-5t)

    npm install
    npm test       # prova il Worker in locale
    cf deploy      # pubblica su Cloudflare (serve `cf auth login`)
