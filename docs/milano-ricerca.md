# Milano – ricerca per l'integrazione (4/12/2026)

Decisioni: Milano nella **stessa app**; per ora **solo capienza** (nessun dato aperto sui posti liberi; l'API ATM "Stato parcheggi" su E015 è riservata ad accreditati).

## Dati aperti (dati.comune.milano.it, CC BY, coordinate già in gradi WGS84)
- Ambiti della sosta (36 aree, campo `ambito` = prime 2 cifre del codice ATM): https://dati.comune.milano.it/dataset/85ed8636-fbd0-4bf6-aaf7-7f3f2f610d48/resource/c871e6f8-954a-4fde-8210-071860eb0dea/download/sosta_ambiti.geojson
- Aree pedonali e ZTL, con Area C e Area B (campo `tipo`: AP, ZTL, AREA_C, AREA_B, DT, DA; orari nel campo `note`): https://dati.comune.milano.it/dataset/d7d9179a-8228-427f-9c86-1e30154be4fe/resource/d788b26b-31b4-4e57-992d-276a1280c8c2/download/disciplina_aree.geojson
- Parcheggi pubblici (53: id, nome, n_posti, indirizzo, tipo): https://dati.comune.milano.it/dataset/2f4246df-2949-4530-909a-9016652cc8f9/resource/5d418fa5-a0a0-4fd8-92f2-006f1fa6e0df/download/park_pub.geojson
- Parcheggi di interscambio (21, elenco vecchio: diverso da quello attuale ATM): https://dati.comune.milano.it/dataset/411cdd38-56f9-4ff1-b369-a2ed04778d84/resource/63c3e729-55e4-4134-a890-6fb900d7920a/download/park_interscambio.geojson

## Sosta su strada (tabella ATM "dal 1/11/2023", linkata da ATM il 4/12/2026)
Fonte: https://www.atm.it/it/AltriServizi/Auto/Documents/tariffe%20e%20aree%20sosta.pdf
Codice = ambito (2 cifre) + classe (2 cifre). "Feriali" = lunedì–sabato.
- **23** (ambiti 1,3,4,5,6,7 – Area C): tutti i giorni 8–19 €3/h, max 2 ore al giorno per codice; 19–24 €3/h le prime 2 ore, poi gratis.
- **11**: feriali 8–19 €2/h. **15**: tutti i giorni 8–24 €2/h. **27**: feriali + festivi di dicembre 8–19 €2/h. **12** (0212): feriali + festivi di dicembre 10:30–19 €2, max 1 h. **13** (2313): feriali 8–24 €2/h.
- **19**: feriali 8–19 €1,20/h. **18**: tutti i giorni 8–19 €1,20/h.
- **31** (0831, 3431): feriali 8–19 €1,20/h; eventi Stadio/Ippodromo feriali 8–24 e festivi 12–24 €1,20/h o €10 al giorno. **17** (0817): tutti i giorni 8–19 €1,20/h; eventi 8–24 €1,20/h o €10.
- **07** (3807, San Donato interscambio): tutti i giorni 6–1: €1,50 fino a 5 h, €2 fino a 10, €2,50 fino a 15, €4 fino a 19.
- Sottoambito 1A (901): nessun codice → "da verificare".
Abbinamento ambito→codici già verificato: tutti i 35 ambiti numerati hanno codici.

Come pagare (ATM, https://www.atm.it/it/AltriServizi/Auto/Pagine/SostaStrada.aspx): parcometri con contanti, bancomat, Mastercard, Visa (serve la targa, ricevuta da non esporre); app DropTicket, EasyPark, Telepass, MooneyGo, Unipol Move, Kinto Go, Wetaxi, Movesion, Eni Live, Bloomfleet, ACI Sara Go, D-Service ComerSud, Parclick, DKV Mobility (codice zona sul cartello). Abbonamenti fuori cerchia filoviaria: €50/mese, €500/anno (EasyPark, MooneyGo).

## Area C e Area B (ATM, https://www.atm.it/it/AltriServizi/Auto/Pagine/AreaC.aspx)
- Area C: lunedì–venerdì 7:30–19:30, non sabato e festivi; ticket €7,50 (FAQ Comune aggiornata 28/08/2025), da attivare su MyAreaC.
- Area B: lunedì–venerdì 7:30–19:30, esclusi festivi; vieta i veicoli più inquinanti, non si paga.

## Parcheggi ATM di corrispondenza (21, https://www.atm.it/it/AltriServizi/Auto/Pagine/ParcheggiStruttura.aspx)
Bisceglie, Caterina da Forlì, Lampugnano, Molino Dorino, San Leonardo, Abbiategrasso, Cascina Gobba, Cologno Nord, Famagosta, Gessate, Romolo, Vittor Pisani, Bovio, Lodi, Maciachini, Rogoredo, San Donato, Cassiodoro, Quarto Oggiaro, Forlanini, Molinetto di Lorenteggio.
Esempio Lampugnano: pagamento alle casse automatiche con la tessera ritirata all'ingresso; 1830 posti; fino a 5 h €1,50, 5–10 h €2, 10–15 h €2,50, 15–19 h €4, 19–24 h €7,50. Da leggere le altre 20 pagine (testo dopo "Regolamenti\n" in document.body.innerText).

## Da fare
1. Leggere le 20 pagine ATM rimaste (indirizzo, posti, tariffe, pagamento) e geolocalizzarle.
2. Gestori e pagamenti dei 53 parcheggi pubblici ("da verificare" dove non pubblicati).
3. App multi-città: dati per città, cambio città automatico in base alla mappa, regole "ora" per codice ambito, Area C/B e ZTL di Milano.
4. Provare, pubblicare, aggiornare resoconto e Notion.

## Posti liberi in diretta: verifica del 4/12/2026
- Nessuna fonte pubblica e riutilizzabile trovata. GiroMilano (mappa web ATM) usa un'interfaccia interna non documentata e senza licenza di riuso: non usata.
- Restano: API "Stato parcheggi" su E015 (solo accreditati) o una richiesta diretta ad ATM (parcheggi@atm.it).
- Nell'app: pulsante "Controlla nell'app ATM" nelle schede dei parcheggi ATM (App Store id415637297, Google Play it.atm.appmobile; su PC la pagina ATM del parcheggio).
