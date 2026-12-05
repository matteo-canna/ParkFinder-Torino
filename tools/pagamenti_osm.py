"""Gestore e pagamenti da OpenStreetMap per i parcheggi di cui i dati ufficiali non dicono niente.

Uso: python3 tools/pagamenti_osm.py   (lo esegue la GitHub Action "Aggiorna dati", dopo build_citta.py)
Per ogni parcheggio senza gestore e senza metodi in data/pagamenti.json cerca un parcheggio OpenStreetMap
(amenity=parking) vicino: entro 40 m, o entro 120 m se il nome ha una parola in comune.
Scrive il risultato nel campo "osm" (l'app lo mostra come "secondo OpenStreetMap", mai come dato del gestore).
I risultati restano in data/pagamenti-osm.json: se Overpass non risponde si riusano quelli della volta prima.
Dati OpenStreetMap © contributori OSM, licenza ODbL.
"""
import glob, json, math, re, time, urllib.parse, urllib.request

UA = {'User-Agent': 'ParkFinder-personal-app/1.0 (uso personale)'}
SERVERS = ('https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter')
CACHE = 'data/pagamenti-osm.json'
PAGA = {'cash': 'contanti', 'coins': 'monete', 'notes': 'banconote', 'debit_cards': 'bancomat', 'credit_cards': 'carte di credito',
        'contactless': 'contactless', 'telepass': 'Telepass', 'unipolmove': 'UnipolMove', 'app': 'app'}
VUOTE = {'parcheggio', 'parking', 'park', 'piazza', 'piazzale', 'via', 'viale', 'interrato', 'multipiano', 'nord', 'sud'}

pay = json.load(open('data/pagamenti.json'))
P = pay['parcheggi']
parks = [p for f in sorted(glob.glob('data/*/parcheggi.json')) for p in json.load(open(f))
         if p['id'] in P and not p['id'].startswith('osm-') and not P[p['id']].get('gestore') and not P[p['id']].get('metodi') and not P[p['id']].get('strada')]


def parole(s):
    return {w for w in re.findall(r'[a-zà-ù]{4,}', (s or '').lower()) if w not in VUOTE}


def overpass(ps):
    q = '[out:json][timeout:90];(' + ''.join('nwr(around:120,%s,%s)[amenity=parking];' % (p['lat'], p['lng']) for p in ps) + ');out center tags;'
    for tentativo in range(6):
        url = SERVERS[tentativo % 2]
        try:
            req = urllib.request.Request(url, data=urllib.parse.urlencode({'data': q}).encode(), headers=UA)
            j = json.load(urllib.request.urlopen(req, timeout=120))
            if 'error' in (j.get('remark') or '').lower():
                raise ValueError(j['remark'][:120])  # risposta a metà (server carico): meglio riprovare che perdere abbinamenti
            return j['elements']
        except Exception as e:
            print('Overpass non risponde (%s): %s' % (url, e))
            time.sleep(15)
    return None


cache = json.load(open(CACHE)) if glob.glob(CACHE) else {}
els = overpass(parks) if parks else []
if els is None:
    print('Overpass irraggiungibile: riuso i risultati salvati (%d).' % len(cache))
else:
    cache = {}
    for p in parks:
        cand = []
        for e in els:
            t = e.get('tags', {})
            if t.get('access') not in (None, 'yes', 'public') or t.get('fee') == 'no':
                continue  # parcheggi di clienti/privati o gratuiti: non sono "lui"
            pag = [PAGA[k[8:]] for k, v in t.items() if k.startswith('payment:') and k[8:] in PAGA and v == 'yes']
            if not t.get('operator') and not pag:
                continue
            c = e.get('center') or {'lat': e['lat'], 'lon': e['lon']}
            d = math.hypot((p['lat'] - c['lat']) * 111320, (p['lng'] - c['lon']) * 111320 * math.cos(math.radians(p['lat'])))
            if d <= 40 or (d <= 120 and parole(p['nome']) & parole(t.get('name'))):
                cand.append((d, {'nome': t.get('name'), 'gestore': t.get('operator'), 'metodi': pag,
                                 'url': 'https://www.openstreetmap.org/%s/%d' % (e['type'], e['id'])}))
        if cand:
            cache[p['id']] = min(cand, key=lambda x: x[0])[1]
    json.dump(cache, open(CACHE, 'w'), ensure_ascii=False, indent=1, sort_keys=True)

for pid, x in P.items():
    if not pid.startswith('osm-'):  # i parcheggi presi da OSM (build_osm_citta.py) hanno già il loro campo "osm"
        x.pop('osm', None)
for pid, o in cache.items():
    if pid in P and not P[pid].get('gestore') and not P[pid].get('metodi'):
        P[pid]['osm'] = {k: v for k, v in o.items() if v}
json.dump(pay, open('data/pagamenti.json', 'w'), ensure_ascii=False, indent=2)
print('pagamenti da OpenStreetMap:', sum('osm' in x for x in P.values()), 'parcheggi su', len(parks), 'senza dati ufficiali')
