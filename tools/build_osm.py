"""Scarica da OpenStreetMap (Overpass) i servizi utili alla sosta per ogni città dell'app.

Tipi: gratuito (parcheggi pubblici senza pagamento), disabili, ricarica, moto, camper.
Esclusi i parcheggi privati o riservati ai clienti. Dati © OpenStreetMap, licenza ODbL.
Uso: python3 tools/build_osm.py [città ...]   (senza argomenti: tutte; lo esegue anche la GitHub Action "Aggiorna dati")
Se Overpass non risponde per una città, tiene il file della settimana prima e passa alla successiva.
"""
import json, sys, time, urllib.request, urllib.parse

UA = {'User-Agent': 'ParkFinder-personal-app/1.0 (uso personale)'}
# sud, ovest, nord, est (come vuole Overpass)
CITTA = {
    'torino': (45.00, 7.57, 45.14, 7.78), 'milano': (45.38, 9.04, 45.54, 9.30), 'firenze': (43.72, 11.15, 43.84, 11.36),
    'bologna': (44.42, 11.22, 44.56, 11.46), 'bolzano': (46.45, 11.28, 46.53, 11.42), 'merano': (46.64, 11.10, 46.70, 11.22),
    'bressanone': (46.68, 11.60, 46.75, 11.71), 'brunico': (46.76, 11.88, 46.83, 11.99), 'trento': (46.00, 11.05, 46.13, 11.20),
    'napoli': (40.79, 14.13, 40.92, 14.36), 'valgardena': (46.50, 11.64, 46.59, 11.82),
    'roma': (41.79, 12.38, 41.99, 12.62), 'genova': (44.38, 8.82, 44.45, 9.03), 'venezia': (45.42, 12.20, 45.51, 12.38),
    'verona': (45.40, 10.93, 45.47, 11.05), 'padova': (45.37, 11.83, 45.44, 11.93), 'bergamo': (45.67, 9.62, 45.73, 9.72),
    'brescia': (45.50, 10.17, 45.58, 10.28), 'bari': (41.08, 16.80, 41.14, 16.92), 'palermo': (38.08, 13.29, 38.16, 13.40),
    'catania': (37.48, 15.04, 37.54, 15.12), 'cagliari': (39.19, 9.07, 39.25, 9.16),
    'messina': (38.13, 15.48, 38.28, 15.66),
}
NON_PUBBLICO = {'private', 'customers', 'no', 'permit', 'residents', 'delivery', 'employees'}


def query(b):
    bb = '(%s,%s,%s,%s)' % b
    q = '[out:json][timeout:180];(' + ''.join([
        'nwr["amenity"="parking"]["fee"="no"]%s;' % bb,
        'nwr["amenity"="parking_space"]["parking_space"="disabled"]%s;' % bb,
        'nwr["amenity"="parking"]["capacity:disabled"]%s;' % bb,
        'nwr["amenity"="charging_station"]%s;' % bb,
        'nwr["amenity"="motorcycle_parking"]%s;' % bb,
        'nwr["tourism"="caravan_site"]%s;' % bb,
        'nwr["amenity"="parking"]["motorhome"~"^(yes|designated)$"]%s;' % bb,
    ]) + ');out center tags qt;'
    data = urllib.parse.urlencode({'data': q}).encode()
    mirrors = ('https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter')
    for tentativo in range(4):  # server pubblici spesso carichi: riprovo con attese crescenti
        for url in mirrors:
            try:
                with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=UA), timeout=200) as r:
                    j = json.load(r)
                if 'error' in (j.get('remark') or '').lower():
                    raise ValueError(j['remark'][:120])  # risposta a metà (server carico): riprovo invece di salvare dati mancanti
                return j['elements']
            except Exception as e:
                print('  ', url, e)
                time.sleep(15 * (tentativo + 1))
    raise RuntimeError('Overpass non risponde')


def tipi(t):
    """Un elemento può valere per più livelli (es. parcheggio gratuito con posti per disabili)."""
    out = []
    if t.get('amenity') == 'charging_station':
        return ['ricarica']
    if t.get('amenity') == 'motorcycle_parking':
        return ['moto']
    if t.get('tourism') == 'caravan_site' or t.get('motorhome') in ('yes', 'designated'):
        out.append('camper')
    if t.get('parking_space') == 'disabled' or (t.get('capacity:disabled') not in (None, '', 'no', '0')):
        out.append('disabili')
    if t.get('amenity') == 'parking' and t.get('fee') == 'no' and t.get('access') not in NON_PUBBLICO:
        out.append('gratuito')
    return out


TAGS = ['name', 'operator', 'capacity', 'capacity:disabled', 'access', 'fee', 'parking', 'socket:type2', 'socket:type2_combo', 'socket:chademo',
        'socket:schuko', 'maxstay', 'opening_hours', 'network', 'charge', 'surface', 'covered']

falliti = []
for city, b in CITTA.items():
    if sys.argv[1:] and city not in sys.argv[1:]:
        continue
    try:
        els = query(b)
    except RuntimeError:
        print(city, 'Overpass non risponde: lascio il file precedente')
        falliti.append(city)
        continue
    feats = []
    for e in els:
        t = e.get('tags', {})
        k = tipi(t)
        if not k:
            continue
        c = e.get('center') or {'lat': e.get('lat'), 'lon': e.get('lon')}
        if c.get('lat') is None:
            continue
        props = {'k': ','.join(k), 'osm': e['type'][0] + str(e['id'])}
        props.update({x: t[x] for x in TAGS if x in t})
        feats.append({'type': 'Feature', 'properties': props, 'geometry': {'type': 'Point', 'coordinates': [round(c['lon'], 6), round(c['lat'], 6)]}})
    feats.sort(key=lambda f: f['properties']['osm'])
    json.dump({'type': 'FeatureCollection', 'features': feats}, open('data/%s/osm.json' % city, 'w'), ensure_ascii=False, separators=(',', ':'))
    cnt = {}
    for f in feats:
        for x in f['properties']['k'].split(','):
            cnt[x] = cnt.get(x, 0) + 1
    print(city, len(feats), cnt)
    time.sleep(8)  # rispetto per il server pubblico di Overpass

if falliti:
    print('Da riprovare:', ' '.join(falliti))
