"""Parcheggi da OpenStreetMap per le città principali senza dati aperti ufficiali.

Uso: python3 tools/build_osm_citta.py [città ...]   (senza argomenti: tutte)
Lo esegue ogni lunedì la GitHub Action "Aggiorna dati", dopo build_citta.py e prima di pagamenti_osm.py.

Per Roma, Genova, Venezia, Verona, Padova, Bergamo, Brescia, Bari, Palermo, Catania e Cagliari i Comuni
non pubblicano la posizione dei parcheggi (ricerca del 4/12/2026). Qui prendo da OpenStreetMap:
- garage e parcheggi multipiano o interrati aperti al pubblico;
- parcheggi a raso grandi (almeno 100 posti) e con un nome, oppure di interscambio (park and ride).
Niente posti liberi in diretta: l'app li mostra come "Informativo · capienza".
Capienza 0 = OSM non la indica. Gestore e pagamenti, se ci sono, vanno nel campo "osm" (mai come dato del gestore).
Se Overpass non risponde per una città, tiene il file della settimana prima.
Dati © contributori OpenStreetMap, licenza ODbL.
"""
import json, os, sys, time, urllib.parse, urllib.request

UA = {'User-Agent': 'ParkFinder-personal-app/1.0 (uso personale)'}
MIRRORS = ('https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter')
# sud, ovest, nord, est (come vuole Overpass). Stessi riquadri in assets/app.js (viewbox) e tools/build_osm.py.
CITTA = {
    'roma': (41.79, 12.38, 41.99, 12.62), 'genova': (44.38, 8.82, 44.45, 9.03), 'venezia': (45.42, 12.20, 45.51, 12.38),
    'verona': (45.40, 10.93, 45.47, 11.05), 'padova': (45.37, 11.83, 45.44, 11.93), 'bergamo': (45.67, 9.62, 45.73, 9.72),
    'brescia': (45.50, 10.17, 45.58, 10.28), 'bari': (41.08, 16.80, 41.14, 16.92), 'palermo': (38.08, 13.29, 38.16, 13.40),
    'catania': (37.48, 15.04, 37.54, 15.12), 'cagliari': (39.19, 9.07, 39.25, 9.16),
}
PUBBLICO = (None, 'yes', 'public', 'permissive')
STRUTTURA = {'multi-storey', 'underground', 'rooftop'}
PAGA = {'cash': 'contanti', 'coins': 'monete', 'notes': 'banconote', 'debit_cards': 'bancomat', 'credit_cards': 'carte di credito',
        'contactless': 'contactless', 'telepass': 'Telepass', 'unipolmove': 'UnipolMove', 'app': 'app'}


def overpass(b):
    bb = '(%s,%s,%s,%s)' % b
    q = '[out:json][timeout:120];nwr["amenity"="parking"]%s;out center tags qt;' % bb
    data = urllib.parse.urlencode({'data': q}).encode()
    for tentativo in range(4):
        for url in MIRRORS:
            try:
                with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=UA), timeout=180) as r:
                    j = json.load(r)
                if 'error' in (j.get('remark') or '').lower():
                    raise ValueError(j['remark'][:120])  # risposta a metà: riprovo
                return j['elements']
            except Exception as e:
                print('  ', url, e)
                time.sleep(10 * (tentativo + 1))
    return None


def posti(t):
    try:
        return max(0, int(str(t.get('capacity', '0')).split(';')[0].strip()))
    except ValueError:
        return 0


def scelto(t):
    if t.get('access') not in PUBBLICO or t.get('fee') == 'no':
        return False  # privati, per clienti o gratuiti (questi ultimi sono già nel livello Servizi)
    if t.get('parking') in STRUTTURA or t.get('building') == 'parking':
        # Senza nome serve un segno che sia aperto a tutti: molti garage condominiali in OSM non hanno il tag access.
        return bool(t.get('name') or t.get('operator')) or t.get('fee') == 'yes' or t.get('access') in ('yes', 'public') or posti(t) >= 50
    if t.get('park_ride') not in (None, 'no'):
        return True
    return posti(t) >= 100 and bool(t.get('name'))


def nome(t):
    if t.get('name'):
        return t['name']
    tipo = {'underground': 'Parcheggio interrato', 'multi-storey': 'Parcheggio multipiano', 'rooftop': 'Parcheggio sul tetto'}.get(t.get('parking'), 'Parcheggio')
    via = t.get('addr:street')
    if via:
        return tipo + ' ' + via
    return tipo + (' · ' + t['operator'] if t.get('operator') else '')


GENERICI = ('Parcheggio', 'Parcheggio interrato', 'Parcheggio multipiano', 'Parcheggio sul tetto')


pay = json.load(open('data/pagamenti.json'))
P = pay['parcheggi']
for citta in (sys.argv[1:] or CITTA):
    els = overpass(CITTA[citta])
    if els is None:
        print(citta, 'Overpass non risponde: lascio il file della settimana prima')
        continue
    # Tolgo dai pagamenti i parcheggi della settimana prima di questa città: chi non c'è più non deve restare.
    vecchio = 'data/' + citta + '/parcheggi.json'
    if os.path.exists(vecchio):
        for p in json.load(open(vecchio)):
            P.pop(p['id'], None)
    parks = []
    for e in els:
        t = e.get('tags', {})
        if not scelto(t):
            continue
        c = e.get('center') or {'lat': e.get('lat'), 'lon': e.get('lon')}
        if c.get('lat') is None:
            continue
        pid = 'osm-%s%d' % (e['type'][0], e['id'])
        url = 'https://www.openstreetmap.org/%s/%d' % (e['type'], e['id'])
        parks.append({'id': pid, 'nome': nome(t), 'posti': posti(t), 'lat': round(c['lat'], 6), 'lng': round(c['lon'], 6)})
        metodi = [PAGA[k[8:]] for k, v in t.items() if k.startswith('payment:') and k[8:] in PAGA and v == 'yes']
        osm = {k: v for k, v in {'nome': t.get('name'), 'gestore': t.get('operator'), 'metodi': metodi, 'url': url}.items() if v}
        x = {'gestore': None, 'metodi': [], 'url': url,
             'note': 'Parcheggio preso da OpenStreetMap, la mappa fatta dagli utenti: il Comune non pubblica questi dati. '
                     'Posizione, capienza, orari e tariffe da verificare sul posto.'}
        if osm.get('gestore') or osm.get('metodi'):  # solo se OSM aggiunge qualcosa oltre al nome
            x['osm'] = osm
        if t.get('opening_hours') == '24/7':
            x['orario'] = 'Aperto 24 ore su 24'
        P[pid] = x
    # Doppioni con lo stesso nome (più ingressi o settori): li distinguo con la capienza o un numero.
    visti = {}
    for p in sorted(parks, key=lambda p: (p['nome'].lower(), p['id'])):
        visti.setdefault(p['nome'], []).append(p)
    # Ai nomi generici ("Parcheggio interrato") non aggiungo numeri: non dicono niente, li distingue la distanza nella lista.
    for n, gruppo in visti.items():
        if len(gruppo) > 1 and n not in GENERICI:
            for i, p in enumerate(gruppo):
                p['nome'] += ' · %d posti' % p['posti'] if p['posti'] else ' · %d' % (i + 1)
    os.makedirs('data/' + citta, exist_ok=True)
    parks.sort(key=lambda p: (p['nome'].lower(), p['id']))
    json.dump(parks, open('data/' + citta + '/parcheggi.json', 'w'), ensure_ascii=False, indent=0)
    print(citta, len(parks), 'parcheggi,', sum(1 for p in parks if p['posti']), 'con capienza')
    time.sleep(5)  # gentile con i server pubblici

json.dump(pay, open('data/pagamenti.json', 'w'), ensure_ascii=False, indent=2)
