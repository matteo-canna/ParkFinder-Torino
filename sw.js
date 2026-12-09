// Service worker: rende l'app installabile e usabile anche con rete scarsa.
// - File dell'app e dati fissi: prima la rete (aggiornamenti subito), la cache solo senza rete.
// - Posti liberi in diretta e ricerca: sempre dalla rete (mai dati vecchi spacciati per freschi).
// - Servizi OpenStreetMap (data/*/osm.json): non precaricati (sono pesanti), salvati in cache al primo uso.
// - Mappa (OpenFreeMap): le zone già viste restano sul telefono, così la mappa si vede anche senza rete.
//   Le tessere hanno la data della versione nell'indirizzo e non cambiano mai: prima la cache.
//   Stile e indice della versione possono cambiare: prima la rete. Al massimo TILE_MAX tessere (circa 40 MB).
const CACHE = 'parkfinder-v30';
const TILES = 'parkfinder-mappa-v1';
const TILE_MAX = 1500;
const SHELL = [
  './', 'index.html', 'assets/app.css', 'assets/app.js', 'assets/logic.js', 'assets/icon.svg', 'manifest.json',
  'data/zone_blu.geojson', 'data/ztl.geojson', 'data/parcheggi_strutture.json', 'data/pagamenti.json',
  'data/milano/zone_sosta.geojson', 'data/milano/ztl.geojson', 'data/milano/parcheggi.json', 'data/bologna/ztl.geojson', 'data/varchi.geojson',
  ...['firenze', 'bologna', 'bolzano', 'merano', 'bressanone', 'brunico', 'valgardena', 'trento', 'napoli', 'messina',
      'roma', 'genova', 'venezia', 'verona', 'padova', 'bergamo', 'brescia', 'bari', 'palermo', 'catania', 'cagliari'].map(c => 'data/' + c + '/parcheggi.json'),
  'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js',
  'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== TILES).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.hostname === 'tiles.openfreemap.org') { e.respondWith(mapRequest(e.request, url)); return; }
  const mine = url.origin === self.location.origin || url.hostname === 'unpkg.com';
  if (!mine) return; // dati in diretta e ricerca: rete
  e.respondWith(caches.open(CACHE).then(cache =>
    fetch(e.request)
      .then(res => { if (res.ok) cache.put(e.request, res.clone()); return res; })
      .catch(() => cache.match(e.request, { ignoreSearch: true }))
  ));
});

// Tessere, caratteri e simboli: non cambiano (cache, poi rete). Stile e TileJSON: rete, poi cache.
let puts = 0;
async function mapRequest(req, url) {
  const cache = await caches.open(TILES);
  const fisso = /\/planet\/\d{8}_|\/fonts\/|\/sprites\//.test(url.pathname);
  if (fisso) {
    const hit = await cache.match(req);
    if (hit) return hit;
  }
  try {
    const res = await fetch(req);
    if (res.ok) { await cache.put(req, res.clone()); if (++puts % 50 === 0) trim(cache); }
    return res;
  } catch (err) {
    const hit = await cache.match(req);
    if (hit) return hit;
    throw err;
  }
}
// Toglie le tessere più vecchie (le chiavi sono in ordine di inserimento) oltre TILE_MAX.
async function trim(cache) {
  const keys = (await cache.keys()).filter(r => /\/planet\/\d{8}_/.test(r.url));
  await Promise.all(keys.slice(0, Math.max(0, keys.length - TILE_MAX)).map(k => cache.delete(k)));
}
