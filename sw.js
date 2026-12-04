// Service worker: rende l'app installabile e usabile anche con rete scarsa.
// - File dell'app e dati fissi: prima la rete (aggiornamenti subito), la cache solo senza rete.
// - Posti liberi in diretta e mappe: sempre dalla rete (mai dati vecchi spacciati per freschi).
// - Servizi OpenStreetMap (data/*/osm.json): non precaricati (sono pesanti), salvati in cache al primo uso.
const CACHE = 'parkfinder-v21';
const SHELL = [
  './', 'index.html', 'assets/app.css', 'assets/app.js', 'assets/logic.js', 'assets/icon.svg', 'manifest.json',
  'data/zone_blu.geojson', 'data/ztl.geojson', 'data/parcheggi_strutture.json', 'data/pagamenti.json',
  'data/milano/zone_sosta.geojson', 'data/milano/ztl.geojson', 'data/milano/parcheggi.json', 'data/bologna/ztl.geojson', 'data/varchi.geojson',
  ...['firenze', 'bologna', 'bolzano', 'merano', 'bressanone', 'brunico', 'trento', 'napoli'].map(c => 'data/' + c + '/parcheggi.json'),
  'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js',
  'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const mine = url.origin === self.location.origin || url.hostname === 'unpkg.com';
  if (!mine) return; // dati in diretta, mappe e ricerca: rete
  e.respondWith(caches.open(CACHE).then(cache =>
    fetch(e.request)
      .then(res => { if (res.ok) cache.put(e.request, res.clone()); return res; })
      .catch(() => cache.match(e.request, { ignoreSearch: true }))
  ));
});
