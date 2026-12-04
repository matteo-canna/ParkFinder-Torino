"""Controlla che le fonti dei posti liberi in diretta rispondano e siano aggiornate.

Esce con errore (e la GitHub Action manda una mail) se una fonte è ferma da più di 2 ore o non risponde.
Uso: python3 tools/check_fonti.py
"""
import json, re, sys, datetime, urllib.request

UA = {'User-Agent': 'ParkFinder-personal-app/1.0'}
NOW = datetime.datetime.now(datetime.timezone.utc)
MAX = datetime.timedelta(hours=2)


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
        return r.read().decode('utf-8', 'replace')


def rome(y, mo, d, h, mi):
    # ora italiana → UTC (approssimazione sufficiente per il controllo: +1 d'inverno, +2 d'estate)
    t = datetime.datetime(y, mo, d, h, mi, tzinfo=datetime.timezone.utc)
    return t - datetime.timedelta(hours=2 if 4 <= mo <= 10 else 1)


def torino():
    x = get('https://parkfinder-5t.matteo-parkfinder.workers.dev/')
    t = re.search(r'end_time="([^"]+)"', x).group(1)
    return datetime.datetime.fromisoformat(t.replace('Z', '+00:00')), len(re.findall(r'<PK_data', x))


def firenze():
    j = json.loads(get('https://datigis.comune.fi.it/resources/open-data/dati-in-tempo-reale-sui-posti-liberi-nei-parcheggi-di-firenze-posti-liberi/fipark_posti_liberi.geojson'))
    ts = [rome(int(m[3]), int(m[2]), int(m[1]), int(m[4]), int(m[5])) for f in j['features']
          for m in [re.match(r'(\d+)-(\d+)-(\d+) (\d+):(\d+)', f['properties'].get('aggiornamento') or '')] if m]
    return max(ts), len(j['features'])


def bologna():
    j = json.loads(get('https://opendata.comune.bologna.it/api/explore/v2.1/catalog/datasets/disponibilita-parcheggi-vigente/records?limit=20'))
    ts = [rome(*map(int, re.match(r'(\d+)-(\d+)-(\d+)T(\d+):(\d+)', x['data']).groups())) for x in j['results']]
    return max(ts), len(j['results'])


def odh():
    j = json.loads(get('https://mobility.api.opendatahub.com/v2/flat/ParkingStation/free/latest?limit=-1&select=mvalidtime&where=sactive.eq.true'))
    ts = [datetime.datetime.strptime(x['mvalidtime'][:19], '%Y-%m-%d %H:%M:%S').replace(tzinfo=datetime.timezone.utc) for x in j['data']]
    return max(ts), sum(1 for t in ts if NOW - t < MAX)


def stime():
    j = json.loads(get('https://parkfinder-5t.matteo-parkfinder.workers.dev/stime'))
    return NOW, len(j.get('parks', {}))


errori = []
for nome, fn in [('Torino (5T)', torino), ('Firenze', firenze), ('Bologna', bologna), ('Alto Adige (Open Data Hub)', odh), ('Storico /stime', stime)]:
    try:
        t, n = fn()
        stato = 'OK' if NOW - t < MAX and n else 'FERMA'
        print(f'{stato:5} {nome}: ultimo dato {t:%d/%m %H:%M} UTC, {n} parcheggi')
        if stato != 'OK':
            errori.append(nome)
    except Exception as e:
        print(f'ERRORE {nome}: {e}')
        errori.append(nome)

if errori:
    print('Fonti con problemi: ' + ', '.join(errori))
    sys.exit(1)
