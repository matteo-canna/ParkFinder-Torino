# Richieste di dati e dominio

Bozze pronte da inviare **tu**: io non ho mandato niente. Al posto di `[Nome e cognome]` metti la tua firma.
Contatti verificati sui siti ufficiali il 4/12/2026; per Brescia il sito non si lascia leggere dai programmi, quindi l'indirizzo va preso a mano.

Regole comuni a tutte le richieste:
- uso **personale e non commerciale**, senza pubblicità e senza raccolta di dati degli utenti;
- la fonte viene sempre citata nell'app, con la licenza;
- l'app legge i dati al massimo ogni 5 minuti attraverso un unico ponte, quindi non pesa sui loro server.

---

## 1. ATM (Milano): posti liberi dei parcheggi di corrispondenza

**A:** parcheggi@atm.it
**Alternativa:** l'API "Stato parcheggi" su E015, riservata ai soggetti accreditati (vedi [milano-ricerca.md](milano-ricerca.md)).

**Oggetto:** Richiesta di accesso ai dati sui posti liberi nei parcheggi ATM, per un'app personale non commerciale

> Buongiorno,
>
> ho realizzato per uso personale una piccola app web gratuita e senza pubblicità che mostra su una mappa i parcheggi in struttura di alcune città italiane: https://matteo-canna.github.io/ParkFinder-Torino/
>
> Per Milano oggi l'app mostra solo la capienza dei parcheggi di corrispondenza ATM, presa dagli open data del Comune, e rimanda alla vostra app per la disponibilità. Vorrei chiedervi se è possibile ricevere l'accesso ai dati sui posti liberi in tempo reale (per esempio l'API "Stato parcheggi" pubblicata su E015), oppure sapere a quali condizioni potrei usarli.
>
> Mi impegno a:
> - citare ATM come fonte in ogni schermata che mostra i dati;
> - leggerli al massimo una volta ogni 5 minuti;
> - non usarli per scopi commerciali.
>
> Vi ringrazio per l'attenzione.
>
> [Nome e cognome]

---

## 2. GTT (Torino): pagamento nei parcheggi e zone blu aggiornate

**A:** il modulo "Reclami, segnalazioni e proposte", https://www.gtt.to.it/crm, che GTT indica per le richieste generali. In alternativa gtt@gtt.to.it.

**Oggetto:** Informazioni su metodi di pagamento nei parcheggi e dati delle zone di sosta a pagamento

> Buongiorno,
>
> uso per me un'app web gratuita che mostra i parcheggi di Torino con i posti liberi pubblicati da 5T: https://matteo-canna.github.io/ParkFinder-Torino/
>
> Ho tre domande, per dare informazioni corrette nell'app:
>
> 1. **Casse automatiche dei parcheggi in struttura:** quali monete, banconote e carte accettano? Le carte contactless e Bancomat sono accettate in tutti i parcheggi?
> 2. **Zone blu:** esiste un elenco aggiornato delle vie a pagamento, possibilmente come dati aperti? Il file pubblicato dal Comune risale al 2019. Non comprende le vie aggiunte a nord di corso Regina Margherita, verso Aurora, e ha ancora la sottozona Lingotto, che nella vostra mappa di marzo 2026 non compare più. La sottozona Lingotto esiste ancora?
> 3. **Tariffe e orari dei parcheggi:** esistono come dati aperti, oppure le schede sul vostro sito sono la fonte da citare?
>
> Vi ringrazio.
>
> [Nome e cognome]

---

## 3. Brescia Mobilità: posti liberi nei parcheggi

**A:** l'indirizzo o il modulo della pagina "Contatti" di https://www.bresciamobilita.it/, da aprire nel browser. Il sito blocca le letture automatiche, quindi non l'ho potuto verificare.

**Oggetto:** Richiesta di riuso dei dati sui posti liberi nei parcheggi

> Buongiorno,
>
> sul vostro sito si vedono i posti liberi nei parcheggi di Brescia. Ho realizzato per uso personale un'app web gratuita e senza pubblicità che mostra questi dati su una mappa per altre città, dove sono pubblicati come dati aperti (per esempio Torino con 5T e Firenze): https://matteo-canna.github.io/ParkFinder-Torino/
>
> Vorrei chiedervi se i dati sulla disponibilità sono, o possono diventare, riutilizzabili:
> - con quale licenza (per esempio CC BY 4.0);
> - in quale formato (un indirizzo JSON o CSV aggiornato ogni pochi minuti sarebbe ideale).
>
> In cambio citerei Brescia Mobilità come fonte e li leggerei al massimo ogni 5 minuti.
>
> Vi ringrazio.
>
> [Nome e cognome]

---

## 4. Roma Servizi per la Mobilità: parcheggi di scambio

**A:** il modulo "Roma Mobilità Risponde", https://romamobilita.it/contatti/roma-mobilita-risponde/

Oggi la loro pagina open data (https://romamobilita.it/sistemi-e-tecnologie/open-data/) offre orari dei mezzi, ZTL e semafori, ma niente sui parcheggi.

**Oggetto:** Dati aperti sui parcheggi di scambio (posizione, capienza, disponibilità)

> Buongiorno,
>
> nella vostra pagina open data ho trovato orari, ZTL e semafori, ma nessun dato sui parcheggi di scambio. Ho realizzato per uso personale un'app web gratuita che mostra i parcheggi di diverse città italiane: https://matteo-canna.github.io/ParkFinder-Torino/
>
> Vorrei chiedervi se potete pubblicare, o fornirmi con una licenza di riuso:
> - posizione e capienza dei parcheggi di scambio;
> - se disponibile, l'occupazione in tempo reale.
>
> Citerei Roma Servizi per la Mobilità come fonte.
>
> Grazie per l'attenzione.
>
> [Nome e cognome]

---

## 5. Facoltativa: Comune di Bassano del Grappa

Il dataset regionale "Posti liberi nei parcheggi nel comune di Bassano del Grappa in tempo reale" (https://dati.veneto.it/node/8297) è fermo al 2022. Contiene 10 parcheggi con la capienza, ma la colonna dei posti liberi è vuota. Per questo Bassano non è nell'app.

**A:** l'URP del Comune, dal sito https://www.comune.bassano.vi.it/

**Oggetto:** Dataset "Posti liberi nei parcheggi in tempo reale" su dati.veneto.it

> Buongiorno,
>
> il dataset "Posti liberi nei parcheggi nel comune di Bassano del Grappa in tempo reale", pubblicato su dati.veneto.it, risulta aggiornato al marzo 2022 e senza il numero dei posti liberi. È previsto un aggiornamento, oppure esiste un indirizzo da cui leggere i dati in tempo reale?
>
> Lo chiedo per un'app personale e gratuita che mostra i parcheggi con i posti liberi: https://matteo-canna.github.io/ParkFinder-Torino/
>
> Grazie.
>
> [Nome e cognome]

---

## Dominio: cosa fare tu e cosa faccio io

### Disponibilità al 4/12/2026

| Dominio | Stato |
|---|---|
| parkfinder.it | **occupato** |
| parkfinder.app | **occupato** |
| parkfinderitalia.it | libero |
| parkfinder-italia.it | libero |
| parkfinderitalia.app | libero |

La disponibilità può cambiare da un giorno all'altro. Il nome "ParkFinder" è già usato da altre app, quindi prima di comprare conviene controllare i marchi su https://euipo.europa.eu/eSearch/. Il `.app` funziona solo in HTTPS, ma GitHub Pages lo supporta.

### 1. L'acquisto (tu)
Compra il dominio da un registrar e confronta i prezzi del primo anno e del rinnovo, che spesso è più caro. Non serve l'hosting: l'app resta gratis su GitHub Pages.

### 2. I DNS (tu, nel pannello del registrar)
- **Dominio senza www** (es. `parkfinderitalia.it`), quattro record `A`:
  `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
- **Facoltativo, IPv6**, quattro record `AAAA`:
  `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`
- **www:** un record `CNAME` da `www` a `matteo-canna.github.io`

### 3. GitHub (io, quando mi dici il nome)
- Aggiungo al repository il file `CNAME` con il dominio.
- In **Settings → Pages → Custom domain** compare il dominio. Quando il controllo DNS è verde, va attivato **Enforce HTTPS**.
- Consigliato: verificare il dominio nelle impostazioni del tuo account GitHub (**Settings → Pages → Add a domain**). Così nessun altro può usarlo su GitHub.

### Cosa cambia per chi usa l'app
- Il vecchio indirizzo `matteo-canna.github.io/ParkFinder-Torino/` porterà da solo al nuovo dominio.
- **Preferiti, avvisi e impostazioni non passano al nuovo indirizzo**, perché il telefono li salva per indirizzo. Dopo il cambio bisogna rimettere l'app nella schermata Home e risegnare i preferiti.
- Il ponte Cloudflare accetta richieste da qualsiasi indirizzo, quindi non va toccato.
