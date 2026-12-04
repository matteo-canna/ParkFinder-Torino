# Posti liberi in diretta (facoltativo, gratuito)

5T pubblica ogni 5 minuti i posti liberi dei parcheggi in struttura di Torino,
ma il browser non può leggerli direttamente. Questo piccolo "ponte" su Cloudflare li rende leggibili.

1. Crea un account gratuito su https://dash.cloudflare.com
2. Vai su **Workers & Pages → Create → Create Worker**, dagli un nome (es. `parkfinder-5t`) e premi **Deploy**.
3. Premi **Edit code**, sostituisci tutto con il contenuto di `proxy.js` e premi **Deploy**.
4. Copia l'indirizzo del worker (es. `https://parkfinder-5t.tuonome.workers.dev`).
5. In `index.html` incollalo in `const LIVE_URL = '...';`

Il piano gratuito di Cloudflare Workers basta ampiamente per un uso personale.
