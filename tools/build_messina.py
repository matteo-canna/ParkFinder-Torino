"""Parcheggi ATM di Messina, scritti a mano dalla pagina ufficiale dell'azienda.

Uso: python3 tools/build_messina.py   (NON lo esegue la GitHub Action: ATM non pubblica un file da scaricare)
Fonte: https://www.atmmessinaspa.it/parcheggi.php?pag=6, letta il 9/12/2026. Se cambiano tariffe o posti, si corregge qui e si rilancia.
Il Comune non ha dati aperti sui parcheggi (catalogo dati.gov.it, 114 dataset del Comune di Messina, nessuno sulla sosta).
I posti liberi dello "smart parking" ATM si vedono solo sui tabelloni e nell'app ATM MovUp: nessun flusso pubblico.

Posizioni:
- Cavallotti, La Farina, Villa Dante: OpenStreetMap (Villa Dante è mappato come "Parcheggio Zaera Sud", 216 posti come per ATM);
- Mercato Zaera, Palacultura, Torri Morandi, Campo delle Vettovaglie: Nominatim (OpenStreetMap) sul luogo indicato da ATM;
- Cavalcavia San Raineri: fermata "Cavalcavia" del GTFS ATM, vicino alla stazione come dice ATM (posizione indicativa).
Esclusi i parcheggi di interscambio Annunziata ovest, Annunziata est e Gazzi sud: ATM non dà indirizzo né posti
e non sono mappati, quindi non si possono mettere in un punto sicuro.
"""
import json

URL = 'https://www.atmmessinaspa.it/parcheggi.php?pag=6'
STANDARD = ('€ 1,00 l\'ora dalle 7 alle 21; notte (21–7) € 2,00; mezza giornata (7–15 o 13–21) € 5,00; '
            'giornata € 9,00; 3 giorni € 25,00; 7 giorni € 55,00')
H24 = 'Aperto 24 ore su 24'

PARCHEGGI = [
    # id, nome, posti, lat, lng, tariffa, orario, note
    ('me-cavallotti', 'Cavallotti', 400, 38.18698, 15.55960, STANDARD, H24,
     'Multipiano coperto in via Magazzini Generali, accanto al capolinea ATM, vicino a porto e stazione. Non custodito.'),
    ('me-villadante', 'Villa Dante', 216, 38.17560, 15.54623, STANDARD, H24,
     'Interrato sotto la villa comunale, viale San Martino. Ingresso e uscita con sbarra automatica. Non custodito.'),
    ('me-lafarina', 'La Farina ("Fosso")', 180, 38.18345, 15.55728, STANDARD, H24,
     'Via La Farina 56, angolo via Maddalena, vicino al viale San Martino e alla stazione. Non custodito.'),
    ('me-sanraineri', 'Cavalcavia San Raineri ("Piastra")', 173, 38.18352, 15.56121,
     '€ 1,00 l\'ora dal lunedì al sabato dalle 8:30 alle 13:30 e dalle 15:00 alle 20:30; gratis negli altri orari, la domenica e nei festivi',
     H24, 'Via G. Sciva 33, vicino alla stazione centrale e ai bus per l\'aeroporto di Catania. Posizione sulla mappa indicativa.'),
    ('me-torrimorandi', 'Torri Morandi', 300, 38.26969, 15.64505,
     '€ 1,00 l\'ora dalle 8 alle 24; mezza giornata (8–16 o 16–24) € 3,00; giornata € 5,00', H24,
     'Via Pozzo Giudeo, a Torre Faro.'),
    ('me-zaera', 'Mercato Zaera', 47, 38.18118, 15.54772,
     'Dalle 7 alle 13:30 disco orario; dalle 15:30 alle 20:30 € 1,00 l\'ora; gratis dalle 13:30 alle 15:30 e dalle 20:30 alle 7', H24,
     'Coperto, dentro il mercato, via Cesare Battisti 374.'),
    ('me-palacultura', 'Palacultura', 40, 38.19750, 15.55376, STANDARD, None,
     'Sotto il Palacultura, via XXIV Maggio 110 angolo viale Boccetta. 40 posti su due piani: il piano -1 è solo per gli abbonati, il -2 è aperto a tutti.'),
    ('me-vettovaglie', 'Campo delle Vettovaglie (interscambio)', 0, 38.18748, 15.56171,
     '€ 0,50 la mattina (8–14) o il pomeriggio (14–20), dal lunedì al sabato, insieme a un biglietto del bus da 2 corse o giornaliero', None,
     'Parcheggio di interscambio vicino alla stazione. ATM non indica quanti posti ha.'),
]

pay = json.load(open('data/pagamenti.json'))
pay['gestori']['ATM Messina'] = {'fonte': 'Pagina "Parcheggi" del sito ATM Messina', 'url': URL, 'verificato': '9/12/2026'}
P = pay['parcheggi']
for k in [k for k in P if k.startswith('me-')]:
    del P[k]
parks = []
for pid, nome, posti, lat, lng, tariffa, orario, note in PARCHEGGI:
    parks.append({'id': pid, 'nome': nome, 'posti': posti, 'lat': lat, 'lng': lng})
    x = {'gestore': 'ATM Messina', 'metodi': [], 'tariffa': tariffa,
         'note': note + ' Si paga anche con l\'app ATM MovUp.', 'url': URL}
    if orario:
        x['orario'] = orario
    P[pid] = x
parks.sort(key=lambda p: p['nome'].lower())
import os
os.makedirs('data/messina', exist_ok=True)
json.dump(parks, open('data/messina/parcheggi.json', 'w'), ensure_ascii=False, indent=0)
json.dump(pay, open('data/pagamenti.json', 'w'), ensure_ascii=False, indent=2)
print(len(parks), 'parcheggi,', sum(p['posti'] for p in parks), 'posti')
