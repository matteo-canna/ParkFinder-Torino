"""Genera i dati delle città aggiunte il 4/12/2026 (Firenze, Bologna, Alto Adige, Napoli, Trento).

Uso: python3 tools/build_citta.py
Scarica tutto dalle fonti ufficiali. Richiede pyproj per Trento (coordinate UTM 32N).
Lo esegue ogni lunedì la GitHub Action "Aggiorna dati" (.github/workflows/aggiorna-dati.yml).
"""
import collections, csv, io, json, math, re, sys, urllib.request, datetime, zipfile

OUT = 'data/'
NAPOLI_CSV = 'https://dati.comune.napoli.it/dataset/b9b21365-c509-4f4d-92a5-981091447ae8/resource/2e1586f6-5cb8-40ac-9047-2e1ff56d8ee8/download/parcheggi_anm_2025.csv'
TRENTO_ZIP = 'https://gis.comune.trento.it/dbexport?db=base&sc=mobilita&ly=parcheggi_attestamento&fr=geojson'


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'ParkFinder-personal-app/1.0'}), timeout=40) as r:
        return r.read()


def dist(a, b):
    r = math.pi / 180
    x = (b[0] - a[0]) * r * math.cos((a[1] + b[1]) / 2 * r)
    return 6371 * math.hypot(x, (b[1] - a[1]) * r)


def save(city, parks):
    import os
    os.makedirs(OUT + city, exist_ok=True)
    parks = sorted(parks, key=lambda p: (p['nome'].lower(), p['id']))  # ordine stabile: niente modifiche inutili ogni settimana
    json.dump(parks, open(OUT + city + '/parcheggi.json', 'w'), ensure_ascii=False, indent=0)
    print(city, len(parks))


pay = json.load(open(OUT + 'pagamenti.json'))
P = pay['parcheggi']
pay['gestori'].update({
    'Firenze Parcheggi': {'fonte': 'Domande frequenti di Firenze Parcheggi', 'url': 'https://www.fipark.com/f-a-q-domande-frequenti/'},
    'ANM': {'fonte': 'Open data Comune di Napoli (ANM)', 'url': 'https://dati.comune.napoli.it/dataset/parcheggi-azienda-napoletana-di-mobilita'},
    'Comune di Trento': {'fonte': 'Open data Comune di Trento', 'url': 'https://dati.trentino.it/dataset/parcheggi-di-attestamento-e-di-scambio-open-data'},
})
pay['metodi'].setdefault('parcometro', 'Parcometro')

# --- Firenze: 13 parcheggi Firenze Parcheggi, posti liberi in diretta (GeoJSON, CORS aperto) ---
fi = json.loads(get('https://datigis.comune.fi.it/resources/open-data/dati-in-tempo-reale-sui-posti-liberi-nei-parcheggi-di-firenze-posti-liberi/fipark_posti_liberi.geojson'))
parks = []
for f in fi['features']:
    p = f['properties']; lng, lat = f['geometry']['coordinates'][:2]
    pid = 'fi-%s' % p['id']
    parks.append({'id': pid, 'nome': p['nome'], 'posti': int(p.get('posti_disponibili') or 0), 'lat': round(lat, 6), 'lng': round(lng, 6)})
    lines = [l.strip(' -') for l in (p.get('tariffe') or '').split('\n') if l.strip().startswith('-')]
    # Pagamenti: FAQ di Firenze Parcheggi (fipark.com, "Metodi di pagamento e accesso"), uguali in tutte le strutture;
    # ogni scheda del sito ha la colonna della tariffa Bmove.
    P[pid] = {'gestore': 'Firenze Parcheggi', 'metodi': ['cassa', 'contanti', 'carta', 'bmove'], 'tariffa': lines[0] if lines else None,
              'note': 'Aperto ' + (p.get('orario_apertura') or '?') + '. ' + (p.get('indirizzo') or '') + '. '
                      'Alla cassa automatica contanti o carte; all\'uscita anche carta direttamente alla colonnina. '
                      'Telepass, UnipolMove e Bmove funzionano dove l\'ingresso legge la targa; con Bmove la tariffa è un po\' più bassa.',
              'url': pay['gestori']['Firenze Parcheggi']['url'], 'orario': p.get('orario_apertura')}
save('firenze', parks)

# --- Bologna: parcheggi pubblici del Comune; 3 con posti liberi in diretta ---
bo = json.loads(get('https://opendata.comune.bologna.it/api/explore/v2.1/catalog/datasets/parcheggi/records?limit=100'))['results']
live = json.loads(get('https://opendata.comune.bologna.it/api/explore/v2.1/catalog/datasets/disponibilita-parcheggi-vigente/records?limit=20'))['results']
alias = {'Piazza otto agosto': 'VIII Agosto'}  # nome nel dataset dei parcheggi → nome nel dataset in diretta
livebyname = {x['parcheggio']: x for x in live}
parks = []
for x in bo:
    if x['tariffa'] not in ('pagamento', 'gratuito', 'righe blu'):
        continue  # esclusi i parcheggi per residenti (pertinenziali) e solo in abbonamento
    name = x['name']; lv = livebyname.get(alias.get(name, name))
    pid = 'bo-' + (lv['guid'] if lv else name.lower().replace(' ', '-').replace("'", ''))
    c = lv['coordinate'] if lv else x['geo_point_2d']
    parks.append({'id': pid, 'nome': name, 'posti': int(lv['posti_totali'] if lv else x['posti']), 'lat': round(c['lat'], 6), 'lng': round(c['lon'], 6),
                  **({'live': lv['parcheggio']} if lv else {})})
    tipo = {'pagamento': 'a pagamento', 'gratuito': 'gratuito', 'righe blu': 'sosta su righe blu'}[x['tariffa']]
    P[pid] = {'gestore': None, 'metodi': [], 'note': 'Parcheggio ' + ('in struttura' if x['tipologia'] == 'struttura' else 'a raso') + ', ' + tipo +
              ' (zona ' + x['nomezona'].title() + '). Gestore e modalità di pagamento non indicati nei dati aperti: da verificare.',
              'url': 'https://opendata.comune.bologna.it/explore/dataset/parcheggi/'}
save('bologna', parks)

# Bologna: ZTL del centro storico, area T e zone pedonali (perimetri del Comune).
# Regole dal sito del Comune: ZTL tutti i giorni 7-20; area T e zone pedonali 24 ore su 24.
def bo_geo(ds):
    return json.loads(get('https://opendata.comune.bologna.it/api/explore/v2.1/catalog/datasets/%s/exports/geojson' % ds))['features']

def r5(c):  # 5 decimali (circa 1 m): file più leggero
    return [r5(x) for x in c] if isinstance(c[0], list) else [round(c[0], 5), round(c[1], 5)]

def via(p):
    v = sorted({p.get('nomevia%d' % i) for i in range(1, 8)} - {None, ''})
    return ', '.join(x.title() for x in v[:3]) or None

ztl = []
for tipo, ds in (('ZTL', 'zona-a-traffico-limitato'), ('T', 'zona-t-centro-storico'), ('AP', 'zona-pedonale-centro-storico')):
    for f in bo_geo(ds):
        p = f['properties']
        if p.get('stato') not in (None, 'A'):
            continue  # solo perimetri attivi
        ztl.append({'type': 'Feature', 'properties': {'tipo': tipo, 'nome': via(p), 'codice': p.get('codice')},
                    'geometry': {'type': f['geometry']['type'], 'coordinates': r5(f['geometry']['coordinates'])}})
ztl.sort(key=lambda f: (f['properties']['tipo'], str(f['properties']['codice']), json.dumps(f['geometry']['coordinates'][:1])[:40]))
# Bordo tratteggiato solo sul contorno esterno dei pezzi grandi: i "buchi" (zone pedonali) e i pezzetti
# interni renderebbero il centro illeggibile.
def area_m2(r):
    k = 111320 * math.cos(math.radians(r[0][1]))
    return abs(sum(r[i][0] * k * r[i + 1][1] * 110540 - r[i + 1][0] * k * r[i][1] * 110540 for i in range(len(r) - 1))) / 2
bordi = [poly[0] for f in ztl if f['properties']['tipo'] == 'ZTL'
         for poly in (f['geometry']['coordinates'] if f['geometry']['type'] == 'MultiPolygon' else [f['geometry']['coordinates']])
         if area_m2(poly[0]) > 20000]
ztl.append({'type': 'Feature', 'properties': {'tipo': 'BORDO'}, 'geometry': {'type': 'MultiLineString', 'coordinates': bordi}})
json.dump({'type': 'FeatureCollection', 'features': ztl}, open(OUT + 'bologna/ztl.geojson', 'w'), ensure_ascii=False, separators=(',', ':'))
print('bologna ztl', len(ztl))

# --- Alto Adige (Open Data Hub): parcheggi con dato fresco vicino a Bolzano, Merano, Bressanone, Brunico e in Val Gardena ---
# (lng, lat, raggio in km): la Val Gardena è una valle lunga, da Ortisei ai passi Sella e Gardena, quindi raggio più ampio.
# Stesso elenco nel Worker (worker-5t/src/index.ts, ODH_CENTRI): se cambi qui, cambia anche lì.
CENTRI = {'bolzano': (11.3548, 46.4983, 4), 'merano': (11.1594, 46.6713, 4), 'bressanone': (11.6566, 46.7155, 4), 'brunico': (11.9362, 46.7963, 4),
          'valgardena': (11.7225, 46.5596, 7.5)}
ORIGINE = {'GARDENA': 'Val Gardena', 'skidata': 'Skidata', 'skidata_dynamicdata': 'Skidata', 'Municipality Merano': 'Comune di Merano',
           'Municipality Bolzano': 'Comune di Bolzano'}
odh = json.loads(get('https://mobility.api.opendatahub.com/v2/flat/ParkingStation/free/latest?limit=-1&select=scode,sname,sorigin,mvalue,mvalidtime,scoordinate,smetadata&where=sactive.eq.true'))['data']
now = datetime.datetime.now(datetime.timezone.utc)
bycity = {k: [] for k in CENTRI}
for x in odh:
    t = datetime.datetime.strptime(x['mvalidtime'][:19], '%Y-%m-%d %H:%M:%S').replace(tzinfo=datetime.timezone.utc)
    if (now - t).total_seconds() > 6 * 3600:
        continue  # stazioni ferme: niente segnaposto con dati vecchi di anni
    name = x['sname']
    if any(w in name.lower() for w in ('bici', 'privato')) or re.search(r'\bbus\b', name.lower()):
        continue  # bici, privati e parcheggi per pullman
    c = x.get('scoordinate') or {}
    pt = (c.get('x'), c.get('y'))
    city, d = min(((k, dist(v[:2], pt)) for k, v in CENTRI.items()), key=lambda z: z[1])
    if d > CENTRI[city][2]:
        continue
    # Capienza 0 = la fonte non la indica: l'app scrive "capienza non indicata" invece di inventarla.
    cap = max(0, int((x.get('smetadata') or {}).get('capacity') or 0))
    pid = 'odh-' + x['scode']
    bycity[city].append({'id': pid, 'nome': name, 'posti': cap, 'lat': round(pt[1], 6), 'lng': round(pt[0], 6)})
    P[pid] = {'gestore': None, 'metodi': [], 'note': 'Dati Open Data Hub dell\'Alto Adige (fonte: ' + ORIGINE.get(x['sorigin'], x['sorigin']) + '). Gestore e modalità di pagamento non indicati: da verificare.',
              'url': 'https://opendatahub.com/'}
for k, v in bycity.items():
    # Stazioni con lo stesso nome (es. due settori dello stesso parcheggio): le distinguo con la capienza.
    doppi = collections.Counter(q['nome'] for q in v)
    for i, q in enumerate(v):
        if doppi[q['nome']] > 1:
            q['nome'] += ' · %d posti' % q['posti'] if q['posti'] else ' · %d' % (i + 1)
    # Se una città risulta vuota (fonte momentaneamente ferma) tengo la lista precedente.
    if v:
        save(k, v)
    else:
        print(k, 'nessun dato fresco: lascio la lista precedente')

# --- Napoli: parcheggi ANM (solo capienza), con orari, tariffe e pagamento ---
t = get(NAPOLI_CSV).decode('cp1252')
parks = []
for i, r in enumerate(csv.DictReader(io.StringIO(t), delimiter=';')):
    num = lambda s: float(s.replace("'", ',').replace(',', '.', 1).replace(',', ''))
    lat, lng = num(r['Coordinate google maps latitudine']), num(r['Coordinate google maps longitudine'])
    pid = 'na-%d' % (i + 1)
    parks.append({'id': pid, 'nome': r['Denominazione'].strip(), 'posti': int(r['Posti auto']), 'lat': round(lat, 6), 'lng': round(lng, 6)})
    metodo = 'parcometro' if 'parcometro' in r['Pagamento '].lower() else 'cassa'
    P[pid] = {'gestore': 'ANM', 'metodi': [metodo], 'tariffa': ' '.join(r['Tariffa'].split()),
              'note': 'Orario: ' + ' '.join(r['Orario'].split()) + '. ' + r['Tipologia'].strip().capitalize() + '.', 'url': pay['gestori']['ANM']['url'],
              'orario': ' '.join(r['Orario'].split())}  # testo libero: l'app lo legge con parseOrario (logic.js)
save('napoli', parks)

# --- Trento: parcheggi di attestamento e scambio (EPSG:25832) ---
from pyproj import Transformer
tr = Transformer.from_crs('EPSG:25832', 'EPSG:4326', always_xy=True)
zf = zipfile.ZipFile(io.BytesIO(get(TRENTO_ZIP)))
d = json.loads(zf.read([n for n in zf.namelist() if n.endswith('json')][0]))
parks = []
for f in d['features']:
    p = f['properties']; ring = f['geometry']['coordinates'][0]
    if f['geometry']['type'] == 'MultiPolygon':
        ring = ring[0]
    x = sum(c[0] for c in ring) / len(ring); y = sum(c[1] for c in ring) / len(ring)
    lng, lat = tr.transform(x, y)
    pid = 'tn-%s' % p['id']
    parks.append({'id': pid, 'nome': p['fumetto'][0].upper() + p['fumetto'][1:], 'posti': int(p['stalli auto'] or 0), 'lat': round(lat, 6), 'lng': round(lng, 6)})
    P[pid] = {'gestore': 'Comune di Trento', 'metodi': [], 'note': 'Parcheggio di attestamento e scambio, sosta ' + p['sosta'] + '.' +
              (' Modalità di pagamento non indicate: da verificare.' if p['sosta'] != 'gratuita' else ''), 'url': pay['gestori']['Comune di Trento']['url']}
save('trento', parks)

json.dump(pay, open(OUT + 'pagamenti.json', 'w'), ensure_ascii=False, indent=2)
