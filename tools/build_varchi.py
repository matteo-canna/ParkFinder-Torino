"""Varchi elettronici (telecamere) delle ZTL: Torino (ZTL Centrale, da 5T) e Milano (Area C e Area B, dal Comune).

Uso: python3 tools/build_varchi.py   (lo esegue anche la GitHub Action "Aggiorna dati")
Scrive data/varchi.geojson. L'app colora ogni varco "attivo ora" o "spento" con le regole di logic.js.
Fonti: 5T get_access_control (IODL 2.0, documentato su muoversiatorino.it/it/open-data);
Comune di Milano ds82 "Varchi Area C" e ds959 "Varchi AreaB" (CC BY 4.0).
"""
import json, re, urllib.request

UA = {'User-Agent': 'ParkFinder-personal-app/1.0 (uso personale)'}
AREA_C = 'https://dati.comune.milano.it/dataset/4cad1605-8225-4ecd-9b82-868b3af453e5/resource/fa8fcc31-1722-4a50-a0ae-ce7b9c0d0361/download/ingressi_areac_varchi.geojson'
AREA_B = 'https://dati.comune.milano.it/dataset/cebfe28e-a50e-4b81-9d14-7b0d37170f0d/resource/c3439df3-673d-45e7-b151-c6d8d70ba0e4/download/areab_varchi.geojson'


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
        return r.read()


def pt(lng, lat, props):
    return {'type': 'Feature', 'properties': props, 'geometry': {'type': 'Point', 'coordinates': [round(float(lng), 6), round(float(lat), 6)]}}


feats = []
# Torino: varchi della ZTL Centrale (le altre ZTL non hanno varchi nel flusso 5T).
xml = get('https://opendata.5t.torino.it/get_access_control').decode('utf-8')
for zid, zname, body in re.findall(r'<ztl id="(\d+)" name="([^"]+)">(.*?)</ztl>', xml, re.S):
    for gid, name, lat, lng in re.findall(r'<gate id="(\d+)" name="([^"]*)"[^>]*lat="([\d.]+)" lng="([\d.]+)"', body):
        feats.append(pt(lng, lat, {'z': 'TO', 'n': name, 'id': 'to-' + gid}))
# Milano: Area C (tutti attivi) e Area B (solo quelli che multano: "ATTIVI E SANZIONANTI").
for f in json.loads(get(AREA_C))['features']:
    lng, lat = f['geometry']['coordinates'][:2]
    feats.append(pt(lng, lat, {'z': 'C', 'n': f['properties']['label'].title(), 'id': 'c-%s' % f['properties']['id_amat']}))
for f in json.loads(get(AREA_B))['features']:
    p = f['properties']
    if p.get('stato') != 'ATTIVI E SANZIONANTI':
        continue
    lng, lat = f['geometry']['coordinates'][:2]
    feats.append(pt(lng, lat, {'z': 'B', 'n': re.sub(r'^\d+\s*-\s*', '', p['nome']).title(), 'id': 'b-%s' % p['id_amat']}))

if len(feats) < 100:
    raise SystemExit('Troppi pochi varchi (%d): fonte cambiata? Lascio il file precedente.' % len(feats))
feats.sort(key=lambda f: f['properties']['id'])
json.dump({'type': 'FeatureCollection', 'features': feats}, open('data/varchi.geojson', 'w'), ensure_ascii=False, separators=(',', ':'))
print('varchi', len(feats), {z: sum(f['properties']['z'] == z for f in feats) for z in ('TO', 'C', 'B')})
