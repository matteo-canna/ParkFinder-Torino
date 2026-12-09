/* ParkFinder – interfaccia dell'app (uso personale, non commerciale). La logica pura è in logic.js. */
import { distance, fmtDist, posti, ago, holidayName, romeParts, fromRome, ZTL_TO as ZTL, TARIFFE_TO as TARIFFE, tariffeTo, paidNowTo as paidNow,
  TO_FESTIVI_PAGAMENTO, MI_RULES, areaActive, ZTL_BO, VARCHI_ZONA, varcoActive, STIMA_MIN, STIMA_CLASS, stimaFrom, parsePrice, bestSlot, slotLabel, parseOrario, apertoOra } from './logic.js?v=30';
(() => {
  'use strict';

  // ---------- Configurazione ----------
  // Ponte Cloudflare che legge i posti liberi da 5T (vedi worker-5t/).
  const LIVE_URL = 'https://parkfinder-5t.matteo-parkfinder.workers.dev';
  const LIVE_REFRESH_MS = 2 * 60 * 1000;
  // Storico 5T salvato dal ponte ogni 5 minuti: medie per giorno della settimana e mezz'ora.
  const EST_URL = LIVE_URL + '/stime';
  const EST_MIN_N = 12;   // almeno 12 rilevazioni (circa 2 settimane) prima di mostrare una stima
  const STALE_MS = 15 * 60 * 1000;
  const TORINO = [7.6869, 45.0703];

  // Città gestite. La città "attiva" è quella più vicina al centro della mappa: cambia da sola spostandosi.
  // live = fonte dei posti liberi in diretta (null = solo capienza); src = fonte dei parcheggi; data = file dei parcheggi.
  // Città senza dati aperti ufficiali sui parcheggi: garage e grandi parcheggi mappati in OpenStreetMap (tools/build_osm_citta.py).
  const SRC_OSM = 'OpenStreetMap (contributori OSM, ODbL) · mappa fatta dagli utenti · solo capienza, da verificare';
  const SRC_ODH = 'Open Data Hub Alto Adige · posti liberi in diretta';
  const CITIES = {
    torino: { nome: 'Torino', center: TORINO, viewbox: '7.57,45.15,7.78,44.99', live: '5t', data: 'data/parcheggi_strutture.json' },
    milano: { nome: 'Milano', center: [9.1900, 45.4642], viewbox: '9.04,45.54,9.30,45.38', live: null, data: 'data/milano/parcheggi.json' },
    firenze: { nome: 'Firenze', center: [11.2558, 43.7696], viewbox: '11.15,43.84,11.36,43.72', live: 'firenze', data: 'data/firenze/parcheggi.json',
      src: 'Comune di Firenze (Firenze Parcheggi) · posti liberi in diretta · CC BY 4.0' },
    bologna: { nome: 'Bologna', center: [11.3426, 44.4949], viewbox: '11.22,44.56,11.46,44.42', live: 'bologna', parziale: true, data: 'data/bologna/parcheggi.json',
      src: 'Comune di Bologna · parcheggi e disponibilità in diretta · CC BY' },
    bolzano: { nome: 'Bolzano', center: [11.3548, 46.4983], viewbox: '11.28,46.53,11.42,46.45', live: 'odh', data: 'data/bolzano/parcheggi.json', src: SRC_ODH },
    merano: { nome: 'Merano', center: [11.1594, 46.6713], viewbox: '11.10,46.70,11.22,46.64', live: 'odh', data: 'data/merano/parcheggi.json', src: SRC_ODH },
    bressanone: { nome: 'Bressanone', center: [11.6566, 46.7155], viewbox: '11.60,46.75,11.71,46.68', live: 'odh', data: 'data/bressanone/parcheggi.json', src: SRC_ODH },
    brunico: { nome: 'Brunico', center: [11.9362, 46.7963], viewbox: '11.88,46.83,11.99,46.76', live: 'odh', data: 'data/brunico/parcheggi.json', src: SRC_ODH },
    valgardena: { nome: 'Val Gardena', center: [11.7225, 46.5596], viewbox: '11.64,46.59,11.82,46.50', live: 'odh', data: 'data/valgardena/parcheggi.json', src: SRC_ODH },
    trento: { nome: 'Trento', center: [11.1217, 46.0679], viewbox: '11.05,46.13,11.20,46.00', live: null, data: 'data/trento/parcheggi.json',
      src: 'Comune di Trento · parcheggi di attestamento · CC0 · solo capienza' },
    napoli: { nome: 'Napoli', center: [14.2681, 40.8518], viewbox: '14.13,40.92,14.36,40.79', live: null, data: 'data/napoli/parcheggi.json',
      src: 'Comune di Napoli (ANM) · CC BY · solo capienza' },
    // Messina: nessun dato aperto; parcheggi ATM scritti a mano dalla pagina dell'azienda (tools/build_messina.py).
    messina: { nome: 'Messina', center: [15.5540, 38.1938], viewbox: '15.48,38.28,15.66,38.13', live: null, data: 'data/messina/parcheggi.json',
      src: 'Sito ATM Messina (pagina Parcheggi, 9/12/2026) · solo capienza' },
    roma: { nome: 'Roma', center: [12.4964, 41.9028], viewbox: '12.38,41.99,12.62,41.79', live: null, data: 'data/roma/parcheggi.json', src: SRC_OSM },
    genova: { nome: 'Genova', center: [8.9463, 44.4056], viewbox: '8.82,44.45,9.03,44.38', live: null, data: 'data/genova/parcheggi.json', src: SRC_OSM },
    venezia: { nome: 'Venezia', center: [12.3155, 45.4408], viewbox: '12.20,45.51,12.38,45.42', live: null, data: 'data/venezia/parcheggi.json', src: SRC_OSM },
    verona: { nome: 'Verona', center: [10.9916, 45.4384], viewbox: '10.93,45.47,11.05,45.40', live: null, data: 'data/verona/parcheggi.json', src: SRC_OSM },
    padova: { nome: 'Padova', center: [11.8768, 45.4064], viewbox: '11.83,45.44,11.93,45.37', live: null, data: 'data/padova/parcheggi.json', src: SRC_OSM },
    bergamo: { nome: 'Bergamo', center: [9.6773, 45.6983], viewbox: '9.62,45.73,9.72,45.67', live: null, data: 'data/bergamo/parcheggi.json', src: SRC_OSM },
    brescia: { nome: 'Brescia', center: [10.2118, 45.5416], viewbox: '10.17,45.58,10.28,45.50', live: null, data: 'data/brescia/parcheggi.json', src: SRC_OSM },
    bari: { nome: 'Bari', center: [16.8719, 41.1171], viewbox: '16.80,41.14,16.92,41.08', live: null, data: 'data/bari/parcheggi.json', src: SRC_OSM },
    palermo: { nome: 'Palermo', center: [13.3615, 38.1157], viewbox: '13.29,38.16,13.40,38.08', live: null, data: 'data/palermo/parcheggi.json', src: SRC_OSM },
    catania: { nome: 'Catania', center: [15.0873, 37.5079], viewbox: '15.04,37.54,15.12,37.48', live: null, data: 'data/catania/parcheggi.json', src: SRC_OSM },
    cagliari: { nome: 'Cagliari', center: [9.1217, 39.2238], viewbox: '9.07,39.25,9.16,39.19', live: null, data: 'data/cagliari/parcheggi.json', src: SRC_OSM },
  };
  // Etichetta "Verificato" per fonte.
  const LIVE_LABEL = { '5t': 'sensori 5T', firenze: 'Firenze Parcheggi', bologna: 'Comune di Bologna', odh: 'Open Data Hub' };
  const SRC_PK_MI = 'Comune di Milano (AMAT) e ATM · Parcheggi · CC BY · solo capienza';
  const SRC_SOSTA_MI = 'Comune di Milano · Ambiti della sosta · CC BY';
  const SRC_ZTL_MI = 'Comune di Milano · Aree pedonali, ZTL, Area B e Area C · CC BY';
  const SRC_ZTL_BO = 'Comune di Bologna · ZTL e area T (dato del 2021), zone pedonali · CC BY 4.0';
  const ZTL_BO_INFO = 'https://www.comune.bologna.it/informazioni/zona-traffico-limitato-ztl';
  const SRC_VARCHI = 'Varchi: 5T Torino (IODL 2.0) e Comune di Milano (CC BY 4.0)';
  const SRC_TRAFFICO = '5T Torino · sensori di traffico · IODL 2.0';
  const TRAFFIC_URL = LIVE_URL + '/traffico';
  const ATM_TARIFFE = 'https://www.atm.it/it/AltriServizi/Auto/Documents/tariffe%20e%20aree%20sosta.pdf';
  const AREAC_INFO = 'https://www.atm.it/it/AltriServizi/Auto/Pagine/AreaC.aspx';

  const SRC_BLU = 'Città di Torino · Parcheggi zone blu · CC BY · dato del 2019';
  const SRC_ZTL = 'Città di Torino · Zone a traffico limitato · CC BY · dato del 2019';
  const SRC_PK = '5T Torino · Parcheggi in struttura · CC BY';
  const GTT_SOSTA = 'https://www.gtt.to.it/cms/parcheggi/sosta';
  const GTT_TARIFFE = 'https://www.gtt.to.it/cms/parcheggi/29-sosta/721-tarpark';
  const GTT_MAPPA = 'https://www.gtt.to.it/cms/risorse/parcheggi/sosta/schede/mappa_zona_blu.pdf';
  const VALENTINO_INFO = 'https://www.comune.torino.it/novita/comunicati/ztl-valentino-citta-amplia-larea-traffico-limitato-per-valorizzare-parco';
  const ZTL_INFO = 'https://www.comune.torino.it/servizi/richiedere-permesso-accesso-ad-area-ztl';


  // ---------- Icone (SVG) ----------
  const P = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
    locate: '<path d="M3 11 21 3l-8 18-2-8-8-2Z"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    chev: '<path d="m9 18 6-6-6-6"/>',
    nav: '<path d="M3 11 21 3l-8 18-2-8-8-2Z"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    wheel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.2"/><path d="M3.3 10.5h6.6M13.9 10.5h6.8M12 14.2V21"/>',
    voice: '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    car: '<path d="M5 17H3v-5l2-5h14l2 5v5h-2"/><path d="M3 12h18"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/><path d="M9.5 17h5"/>',
    walk: '<circle cx="13" cy="4" r="2"/><path d="m10 21 2-6 3 3v3M9 12l2-4 4 2 2 3M11 8l-2 5"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/><path d="m3 17.5 9 5 9-5" opacity=".5"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'
  };
  const icon = (n, s = 20) => '<svg class="i" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true">' + P[n] + '</svg>';

  // ---------- Utilità ----------
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtTime = d => d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
  // Pannello laterale su PC e con il telefono in orizzontale (stessa regola del CSS); pannello dal basso altrimenti.
  const SIDE_MQ = window.matchMedia('(min-width: 900px), (min-width: 600px) and (max-height: 500px)');
  const isMobile = () => !SIDE_MQ.matches;
  // Con "riduci movimento" attivo nel telefono, la mappa salta senza animazioni.
  const RM = window.matchMedia('(prefers-reduced-motion: reduce)');
  const dur = ms => RM.matches ? 0 : ms;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const romeNow = c => romeParts(new Date(), c);
  const holNote = n => n.hol ? ' Oggi è festivo (' + n.hol + '): valgono le regole della domenica.' : '';
  const navUrls = (lat, lng) => ({
    waze: 'https://waze.com/ul?ll=' + lat.toFixed(6) + ',' + lng.toFixed(6) + '&navigate=yes',
    gmaps: 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + lat.toFixed(6) + ',' + lng.toFixed(6),
    apple: 'https://maps.apple.com/?daddr=' + lat.toFixed(6) + ',' + lng.toFixed(6) + '&dirflg=d'
  });
  // mini = versione compatta nell'intestazione della scheda, sotto il nome (resta visibile scorrendo).
  function navButtons(lat, lng, mini) {
    const u = navUrls(lat, lng);
    return '<div class="actions' + (mini ? ' nav-mini' : '') + '">' +
      '<a class="btn" href="' + u.gmaps + '" target="_blank" rel="noopener">' + icon('nav') + 'Google Maps</a>' +
      '<a class="btn sec" href="' + u.waze + '" target="_blank" rel="noopener">' + icon('nav') + 'Waze</a>' +
      (isIOS ? '<a class="btn sec' + (mini ? '' : ' wide') + '" href="' + u.apple + '" target="_blank" rel="noopener">' + icon('nav') + 'Mappe di Apple</a>' : '') +
      '</div>';
  }
  let toastTimer = null;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 4500);
  }

  // ---------- Stato ----------
  let PARKS = [];
  let PAY = null;
  let EST = null;              // risposta di /stime: { since, parks: { id: { now: {avg, n}, later: {avg, n} } } }              // data/pagamenti.json: come si paga in ogni parcheggio e in strada
  // Diretta per fonte: { at: Date | null, state: loading | on | stale | error }.
  const LIVE = {};
  const liveOf = c => CITIES[c] && CITIES[c].live ? (LIVE[CITIES[c].live] || { at: null, state: 'loading' }) : null;
  let origin = null;           // { lat, lng, label, kind: 'center' | 'search' | 'me' }
  let view = 'list';           // list | park | zone | info
  let selected = -1;
  let destMarker = null;
  const MARKERS = [];
  // Città attiva: l'ultima vista (salvata sul telefono) o Torino.
  let city = (() => { try { return CITIES[localStorage.getItem('pf-city')] ? localStorage.getItem('pf-city') : 'torino'; } catch (e) { return 'torino'; } })();
  // Città più vicina a un punto (per la mappa, la ricerca e la posizione).
  function cityAt(pt) {
    return Object.keys(CITIES).reduce((a, k) => distance(pt, { lng: CITIES[k].center[0], lat: CITIES[k].center[1] }) <
      distance(pt, { lng: CITIES[a].center[0], lat: CITIES[a].center[1] }) ? k : a, 'torino');
  }

  const isStale = c => { const l = liveOf(c); return !l || !l.at || Date.now() - l.at.getTime() > STALE_MS; };
  function level(p) {
    if (p.liberi == null) return 'nd';
    if (isStale(p.city)) return 'vecchio';
    if (p.liberi === 0) return 'pieno';
    if (p.liberi < Math.max(10, p.posti * 0.1)) return 'quasi';
    return 'ok';
  }
  // Capienza 0 = la fonte non la indica (alcuni parcheggi Open Data Hub): meglio dirlo che inventarla.
  const capienza = p => p.posti > 0 ? p.posti + ' posti' : 'capienza non indicata';
  const LV_COLOR = { ok: 'var(--ok)', quasi: 'var(--warn)', pieno: 'var(--full)', nd: 'var(--muted-pin)', vecchio: 'var(--muted-pin)' };

  // ---------- Mappa ----------
  // Mappa vettoriale OpenFreeMap: gratuita, senza chiave, dati OpenStreetMap. Tema scuro se il telefono è in modalità scura.
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const map = new maplibregl.Map({
    container: 'map', center: CITIES[city].center, zoom: 13.2, minZoom: 10, maxZoom: 19,
    // Rotazione libera a 360°: due dita su telefono, tasto destro o Ctrl+trascina su PC. Niente inclinazione 3D.
    attributionControl: false, pitchWithRotate: false, dragRotate: true, maxPitch: 0,
    style: 'https://tiles.openfreemap.org/styles/' + (dark ? 'dark' : 'positron')
  });
  map.addControl(new maplibregl.AttributionControl({
    compact: true,
    customAttribution: '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> · Dati: Comuni di Torino, Milano, Firenze, Bologna, Napoli, Trento · 5T · ATM · Open Data Hub Alto Adige'
  }), 'bottom-right');
  // Nomi di vie e luoghi in italiano quando disponibili ("Torino", non "Turin").
  map.on('style.load', () => {
    map.getStyle().layers.forEach(l => {
      if (l.type === 'symbol' && l.layout && l.layout['text-field']) {
        map.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:it'], ['get', 'name'], ['get', 'name:latin']]);
      }
    });
    if (dark) softenDark();
  });

  // Il tema scuro di OpenFreeMap è quasi nero e i nomi delle vie hanno contrasto 2,3:1.
  // Lo schiarisco: fondo grigio ardesia, strade visibili, nomi chiari con alone scuro.
  function softenDark() {
    const set = (id, prop, val) => { if (map.getLayer(id)) { try { map.setPaintProperty(id, prop, val); } catch (e) { /* stile cambiato */ } } };
    const BG = '#1f2937';
    set('background', 'background-color', BG);
    set('landuse_residential', 'fill-color', '#243041');
    set('landcover_ice_shelf', 'fill-color', BG);
    set('landcover_wood', 'fill-color', '#1f3a2e');
    set('landuse_park', 'fill-color', '#1f3a2e');
    set('water', 'fill-color', '#1b3a5c');
    set('waterway', 'line-color', '#1b3a5c');
    set('building', 'fill-color', '#2b3748');
    set('building', 'fill-outline-color', '#364456');
    set('road_area_pier', 'fill-color', BG);
    set('road_pier', 'line-color', BG);
    set('highway_path', 'line-color', '#3a4658');
    set('highway_minor', 'line-color', '#46536a');
    set('highway_major_casing', 'line-color', '#5b6880');
    set('highway_major_inner', 'line-color', '#4b586e');
    set('highway_major_subtle', 'line-color', '#4b586e');
    set('highway_motorway_casing', 'line-color', '#6b7891');
    set('highway_motorway_inner', 'line-color', '#5a6780');
    set('highway_motorway_subtle', 'line-color', '#46536a');
    ['railway', 'railway_minor', 'railway_transit'].forEach(id => set(id, 'line-color', '#4b5563'));
    ['railway_dashline', 'railway_minor_dashline', 'railway_transit_dashline'].forEach(id => set(id, 'line-color', BG));
    map.getStyle().layers.filter(l => l.type === 'symbol').forEach(l => {
      const street = l.id.startsWith('highway_name');
      set(l.id, 'text-color', street ? '#cbd5e1' : '#e5e7eb');
      set(l.id, 'text-halo-color', 'rgba(17, 24, 39, 0.9)');
      set(l.id, 'text-halo-width', 1.4);
    });
  }
  // L'attribuzione compatta parte aperta: la chiudo per non coprire la mappa (resta il pulsante "i").
  map.once('idle', () => document.querySelectorAll('.maplibregl-compact-show').forEach(el => el.classList.remove('maplibregl-compact-show')));
  map.touchPitch.disable();

  // Bussola: compare quando la mappa è ruotata, l'ago segue il nord; un tocco la riporta a nord.
  function updateCompass() {
    const b = map.getBearing();
    const btn = $('compass');
    btn.hidden = Math.abs(b) < 0.5;
    btn.firstChild.style.transform = 'rotate(' + (-b) + 'deg)';
  }
  map.on('rotate', updateCompass);
  $('compass').addEventListener('click', () => map.resetNorth({ duration: dur(400) }));

  // Area della mappa non coperta da barra di ricerca e pannello.
  function padding() {
    if (isMobile()) return { top: 140, bottom: sheetHeight() + 24, left: 40, right: 40 };
    return { top: 60, bottom: 60, left: Math.round(sheet.getBoundingClientRect().right) + 40, right: 60 };
  }
  // Centro di quell'area visibile (per "Parcheggi in zona").
  function visibleCenter() {
    const p = padding(), c = map.getContainer();
    const x = p.left + (c.clientWidth - p.left - p.right) / 2;
    const y = p.top + (c.clientHeight - p.top - p.bottom) / 2;
    return map.unproject([x, y]);
  }
  function focus(lngLats, maxZoom = 16) {
    const p = padding(), c = map.getContainer();
    if (lngLats.length === 1) {
      // Un solo punto: centrato nell'area visibile, spostando il centro della mappa.
      const offset = [(p.left - p.right) / 2, (p.top - p.bottom) / 2];
      map.easeTo({ center: lngLats[0], zoom: Math.max(map.getZoom(), Math.min(maxZoom, 15.5)), offset, duration: dur(700) });
      return;
    }
    const b = new maplibregl.LngLatBounds(lngLats[0], lngLats[0]);
    lngLats.forEach(x => b.extend(x));
    if (c.clientWidth - p.left - p.right < 100) { p.left = 40; } // finestra stretta: niente margine del pannello
    // Mantiene la rotazione scelta dall'utente invece di riportare la mappa a nord.
    map.fitBounds(b, { padding: p, maxZoom, duration: dur(700), bearing: map.getBearing() });
  }

  // ---------- Pannello (bottom sheet) ----------
  const sheet = $('sheet');
  let snap = 'peek';
  // mini = solo maniglia e titolo (trascinando in basso), per vedere quasi tutta la mappa.
  function miniHeight() {
    const row = $('sheet-head').firstElementChild;
    const safe = parseFloat(getComputedStyle(sheet).paddingBottom) || 0;
    return Math.round(document.querySelector('.grab').offsetHeight + (row ? row.offsetHeight : 26) + 10 + safe);
  }
  function snapHeights() {
    const vh = window.innerHeight;
    return { mini: miniHeight(), peek: 196, half: Math.round(vh * 0.5), full: Math.round(vh - 120) };
  }
  // Altezza verso cui il pannello sta andando (non quella a metà animazione), per centrare bene la mappa.
  function sheetHeight() { return isMobile() ? snapHeights()[snap] : 0; }
  function setSheet(h) {
    sheet.style.height = h + 'px';
    document.documentElement.style.setProperty('--sheet-h', Math.min(h, snapHeights().half) + 'px');
  }
  function setSnap(name) {
    if (!isMobile()) { sheet.style.height = ''; sheet.classList.remove('mini'); document.documentElement.style.removeProperty('--sheet-h'); return; }
    snap = name; setSheet(snapHeights()[name]);
    sheet.classList.toggle('mini', name === 'mini');
    const g = document.querySelector('.grab');
    g.setAttribute('aria-expanded', String(name !== 'mini'));
    g.setAttribute('aria-label', name === 'mini' ? 'Espandi il pannello' : 'Riduci il pannello');
  }
  // Maniglia: toccata (o premuta da tastiera) riduce il pannello, o lo riapre se è ridotto.
  // Alternativa al trascinamento per chi non può o non vuole trascinare.
  const toggleMini = () => setSnap(snap === 'mini' ? 'peek' : 'mini');
  (function dragSheet() {
    let startY = 0, startH = 0, lastY = 0, lastT = 0, vel = 0, dragging = false, moved = false, onGrab = false;
    const down = e => {
      onGrab = !!e.target.closest('.grab');
      if (!isMobile() || (!onGrab && e.target.closest('button, a'))) return;
      dragging = true; moved = false; startY = lastY = e.clientY; lastT = performance.now();
      startH = sheet.getBoundingClientRect().height; sheet.classList.add('dragging');
      sheet.classList.remove('mini'); // durante il trascinamento si vede di nuovo tutto il contenuto
      e.currentTarget.setPointerCapture(e.pointerId);
    };
    const move = e => {
      if (!dragging) return;
      const dy = startY - e.clientY;
      if (Math.abs(dy) > 4) moved = true;
      const now = performance.now(); vel = (lastY - e.clientY) / Math.max(1, now - lastT); lastY = e.clientY; lastT = now;
      const s = snapHeights();
      setSheet(Math.max(s.mini - 16, Math.min(s.full, startH + dy)));
    };
    const up = () => {
      if (!dragging) return;
      dragging = false; sheet.classList.remove('dragging');
      const s = snapHeights();
      // Tocco senza trascinare: sulla maniglia riduce/riapre; sul titolo ridotto → lista, lista → metà schermo.
      if (!moved) {
        if (onGrab) toggleMini();
        else setSnap(snap === 'mini' ? 'peek' : snap === 'peek' ? 'half' : snap);
        return;
      }
      const h = sheet.getBoundingClientRect().height + vel * 180;
      const best = Object.keys(s).reduce((a, k) => Math.abs(s[k] - h) < Math.abs(s[a] - h) ? k : a, 'peek');
      setSnap(best);
    };
    ['.grab', '#sheet-head'].forEach(sel => {
      const el = document.querySelector(sel);
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
    // Tastiera (Invio/Spazio): il click arriva con detail 0; i tocchi sono già gestiti sopra.
    document.querySelector('.grab').addEventListener('click', e => { if (e.detail === 0 && isMobile()) toggleMini(); });
  })();
  window.addEventListener('resize', () => setSnap(snap));
  // Rotazione del telefono: si passa da pannello in basso a pannello laterale e viceversa.
  SIDE_MQ.addEventListener('change', () => { setSnap(snap); setTimeout(() => map.resize(), 50); });

  // ---------- Viste del pannello ----------
  function headHtml(title, sub, withBack, extra) {
    return '<div class="row">' +
      (withBack ? '<button type="button" class="icon-btn" data-act="back" aria-label="Torna alla lista">' + icon('back') + '</button>' : '') +
      '<h2>' + title + '</h2>' + (extra || '') +
      (withBack ? '<button type="button" class="icon-btn" data-act="back" aria-label="Chiudi">' + icon('x') + '</button>' : '') +
      '</div>' + (sub ? '<p>' + sub + '</p>' : '');
  }
  function liveSummary() {
    const l = liveOf(city);
    if (!l) return CITIES[city].nome + ': posti liberi in diretta non disponibili, mostro la capienza';
    if (l.state === 'on') {
      const qui = PARKS.filter(p => p.city === city), n = qui.filter(p => p.liberi != null).length;
      return 'Posti liberi aggiornati alle ' + fmtTime(l.at) + (n && n < qui.length ? ' · in diretta ' + n + ' parcheggi su ' + qui.length : '');
    }
    if (l.state === 'stale') return 'Ultimo dato alle ' + fmtTime(l.at) + ', forse non aggiornato';
    if (l.state === 'loading') return 'Carico i posti liberi…';
    return 'Posti liberi non disponibili: mostro la capienza';
  }

  // refresh = aggiornamento automatico (nuovi posti liberi): non torna in cima e non cambia l'altezza del pannello.
  // Preferiti e filtri della lista, salvati sul telefono.
  const store = (k, v) => { try { v === undefined ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* privata */ } };
  const recall = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  let FAV = new Set(recall('pf-fav', []));
  let FILT = recall('pf-filt', { free: false, fav: false, open: false, gratis: false, cheap: false });
  // Orari e prezzi dai dati dei gestori: letti una volta per parcheggio. null = non si sa (mai "chiuso" per ipotesi).
  const ORARI = new Map();
  const orarioOf = p => {
    const x = PAY && PAY.parcheggi[p.id];
    if (!x || !x.orario) return null;
    if (!ORARI.has(p.id)) ORARI.set(p.id, parseOrario(x.orario));
    return ORARI.get(p.id);
  };
  const apertoAdesso = (p, oggi, ieri) => apertoOra(orarioOf(p), oggi.d, oggi.m, ieri.d);
  function prezzoOf(p) {
    const x = PAY && PAY.parcheggi[p.id];
    if (!x) return null;
    const v = parsePrice(x.tariffa);
    return v != null ? v : /\bgratuit[oa]\b/i.test(x.note || '') ? 0 : null;
  }
  // Prima voce della tariffa, corta, per la lista ordinata per prezzo ("€ 1,00/ora di giorno (7:30–20)").
  const tariffaBreve = p => {
    // Si taglia alla virgola seguita da spazio (tra due voci), non a quella dei decimali ("€ 0,50").
    const t = ((PAY && PAY.parcheggi[p.id] || {}).tariffa || '').split(/,\s|\s·\s|;|\sIntera/)[0].trim();
    return t.length > 48 ? t.slice(0, 46) + '…' : t;
  };
  const isFav = p => FAV.has(p.id);
  function toggleFav(p) {
    FAV.has(p.id) ? FAV.delete(p.id) : FAV.add(p.id);
    store('pf-fav', [...FAV]);
    toast(FAV.has(p.id) ? p.nome + ' tra i preferiti.' : p.nome + ' tolto dai preferiti.');
  }

  function renderList(refresh) {
    view = 'list'; select(-1);
    const vc = visibleCenter();
    const o = origin || { lat: vc.lat, lng: vc.lng, kind: 'center' };
    const c = cityAt(o);
    const live = !!CITIES[c].live;
    const oggi = romeNow(c), ieri = romeParts(new Date(Date.now() - 864e5), c);
    const inCity = PARKS.map((p, i) => ({ p, i, d: distance(o, p) })).filter(x => x.p.city === c)
      .map(x => Object.assign(x, { apre: apertoAdesso(x.p, oggi, ieri), euro: prezzoOf(x.p) }));
    const favN = inCity.filter(x => isFav(x.p)).length;
    // Filtri mostrati solo dove servono: orari, gratuiti e prezzi esistono solo per alcune città.
    const hasOpen = inCity.some(x => x.apre != null), hasFree = inCity.some(x => x.euro === 0);
    const hasPrice = inCity.filter(x => x.euro > 0).length > 1;
    const on = k => FILT[k] && ({ open: hasOpen, gratis: hasFree, cheap: hasPrice, free: live, fav: true })[k];
    const byPrice = (a, b) => (a.euro == null ? 1e9 : a.euro) - (b.euro == null ? 1e9 : b.euro);
    // Preferiti in cima, poi i parcheggi pieni in fondo, poi la distanza. "Più economici": prima il prezzo.
    const items = inCity
      .filter(x => !(on('fav') && !isFav(x.p)) && !(on('free') && !(x.p.liberi > 0)) && !(on('open') && x.apre === false) && !(on('gratis') && x.euro !== 0))
      .sort((a, b) => (on('cheap') ? byPrice(a, b) : 0) || isFav(b.p) - isFav(a.p) || (a.p.liberi === 0) - (b.p.liberi === 0) || a.d - b.d)
      .slice(0, FILT.fav ? 50 : 12);
    const filt = (k, lab) => '<button type="button" class="filt" data-filt="' + k + '" aria-pressed="' + !!FILT[k] + '">' + lab + '</button>';
    const filters = '<div class="filters" role="group" aria-label="Filtri della lista">' +
      (live ? filt('free', 'Posti liberi') : '') + (hasOpen ? filt('open', 'Aperti ora') : '') + (hasFree ? filt('gratis', 'Gratuiti') : '') +
      (hasPrice ? filt('cheap', 'Più economici') : '') + filt('fav', icon('star', 14) + 'Preferiti' + (favN ? ' · ' + favN : '')) + '</div>';
    const title = o.kind === 'search' ? 'Vicino a ' + esc(o.label) : o.kind === 'me' ? 'Vicino a te' : 'Parcheggi in zona';
    // Menu delle città (oltre al cambio automatico spostando la mappa): un <select> nativo, accessibile e comodo sul telefono.
    const sw = '<label class="sr-only" for="city-select">Città</label><select id="city-select" class="city-btn" data-act="city">' +
      Object.keys(CITIES).sort((a, b) => CITIES[a].nome.localeCompare(CITIES[b].nome)).map(k =>
        '<option value="' + k + '"' + (k === city ? ' selected' : '') + '>' + CITIES[k].nome + (CITIES[k].live ? (CITIES[k].parziale ? ' · in parte in diretta' : '') : ' · capienza') + '</option>').join('') + '</select>';
    $('sheet-head').innerHTML = headHtml(title, liveSummary(), false,
      '<button type="button" class="icon-btn" data-act="drive" aria-label="Modalità guida: numeri grandi e voce">' + icon('wheel', 22) + '</button>' + sw);
    if (!PARKS.length) { $('sheet-body').scrollTop = 0; $('sheet-body').innerHTML = '<p class="empty">Carico i parcheggi…</p>'; return; }
    const keep = refresh ? $('sheet-body').scrollTop : 0;
    const none = !items.length ? '<p class="empty">' + (on('fav') ? 'Nessun preferito qui. Apri un parcheggio e tocca la stella.'
      : on('free') && !on('open') && !on('gratis') ? 'Nessun parcheggio con posti liberi qui.' : 'Nessun parcheggio con questi filtri qui. Togline uno.') + '</p>' : '';
    $('sheet-body').innerHTML = filters + none + '<ul class="list">' + items.map(x => {
      const lv = level(x.p);
      const pct = x.p.liberi == null ? 0 : Math.min(100, Math.round(100 * x.p.liberi / Math.max(1, x.p.posti)));
      const badge = x.p.liberi == null ? 'P<small>' + (x.p.posti || '') + '</small>' : (lv === 'vecchio' ? x.p.liberi + '<small>vecchio</small>' : x.p.liberi + '<small>' + (x.p.liberi === 1 ? 'libero' : 'liberi') + '</small>');
      const walk = o.kind === 'search' ? ' · ' + Math.max(1, Math.round(x.d / 80)) + ' min a piedi' : '';
      const meta = fmtDist(x.d) + walk + (x.p.liberi == null ? ' · ' + capienza(x.p) + (live ? ', senza dato in diretta' : '') : x.p.posti > 0 ? ' · su ' + x.p.posti : '') +
        (x.apre === false ? ' · <span class="closed">chiuso ora</span>' : '') +
        (x.euro === 0 ? ' · gratuito' : on('cheap') && x.euro != null ? ' · ' + esc(tariffaBreve(x.p)) : '');
      return '<li><button type="button" class="card" data-park="' + x.i + '">' +
        '<span class="badge ' + lv + '">' + badge + '</span>' +
        '<span class="txt"><span class="name">' + (isFav(x.p) ? '<span class="fav-mark" aria-label="Preferito">' + icon('star', 14) + '</span>' : '') + esc(x.p.nome) + '</span><span class="meta">' + meta + '</span>' +
        (x.p.liberi == null || !(x.p.posti > 0) ? '' : '<span class="bar"><i style="width:' + pct + '%;background:' + LV_COLOR[lv] + '"></i></span>') +
        '</span><span class="chev">' + icon('chev') + '</span></button></li>';
    }).join('') + '</ul>';
    $('sheet-body').scrollTop = keep;
  }

  function renderPark(i, refresh) {
    const p = PARKS[i]; if (!p) return;
    view = 'park'; select(i); if (!refresh) clusterize();
    const lv = level(p);
    const tag = p.liberi == null ? '<span class="tag inf">Informativo · capienza</span>'
      : lv === 'vecchio' ? '<span class="tag inf">Dato non aggiornato</span>'
      : '<span class="tag ver">Verificato · ' + LIVE_LABEL[CITIES[p.city].live] + '</span>';
    const big = p.liberi == null
      ? (p.posti > 0 ? '<div class="big"><b>' + p.posti + '</b><span>posti totali</span></div>' : '<div class="big"><span>Capienza non indicata dalla fonte</span></div>')
      : '<div class="big"><b style="color:var(--' + (lv === 'vecchio' ? 'nd' : lv) + '-text)">' + p.liberi + '</b><span>' + (p.liberi === 1 ? 'posto libero' : 'posti liberi') + (p.posti > 0 ? ' su ' + p.posti : '') + '</span></div>' +
        (p.posti > 0 ? '' : '<p class="note">La fonte non indica la capienza totale.</p>') +
        '<div class="bar"' + (p.posti > 0 ? '' : ' hidden') + '><i style="width:' + Math.min(100, Math.round(100 * p.liberi / Math.max(1, p.posti))) + '%;background:' + LV_COLOR[lv] + '"></i></div>';
    const facts = [['Città', CITIES[p.city].nome], ['Tipo', 'Parcheggio in struttura']];
    const lv0 = liveOf(p.city);
    if (lv0 && lv0.at && p.liberi != null) facts.push(['Rilevato', '<span id="rilevato">' + ago(lv0.at) + ' · ' + fmtTime(lv0.at) + '</span>']);
    if (origin) facts.push([origin.kind === 'me' ? 'Distanza da te' : 'Distanza', fmtDist(distance(origin, p))]);
    const pay = PAY && PAY.parcheggi[p.id];
    facts.push(['Gestore', pay && pay.gestore ? esc(pay.gestore) : 'Da verificare']);
    if (pay && pay.tariffa) facts.push(['Tariffe', esc(pay.tariffa)]);
    if (pay && pay.orario) {
      const ap = apertoAdesso(p, romeNow(p.city), romeParts(new Date(Date.now() - 864e5), p.city));
      facts.push(['Orario', esc(pay.orario) + (ap == null ? '' : ap ? ' · <b class="open">aperto ora</b>' : ' · <b class="closed">chiuso ora</b>')]);
    }
    const fav = isFav(p);
    $('sheet-head').innerHTML = headHtml(esc(p.nome), '', true,
      '<button type="button" class="icon-btn star-btn" data-act="fav" aria-pressed="' + fav + '" aria-label="' + (fav ? 'Togli dai preferiti' : 'Aggiungi ai preferiti') + '">' + icon('star', 22) + '</button>') + navButtons(p.lat, p.lng, true);
    const keep = refresh ? $('sheet-body').scrollTop : 0;
    $('sheet-body').innerHTML = '<div class="detail"><div class="tagrow">' + tag + '</div>' + big + alertHtml(p) +
      '<dl class="facts">' + facts.map(f => '<div><dt>' + f[0] + '</dt><dd>' + f[1] + '</dd></div>').join('') + '</dl>' +
      estimateHtml(p) + trendHtml(p) + atmAppHtml(p, pay) + parkPayHtml(p) +
      '<p class="note">Posti: ' + esc(p.city === 'milano' ? SRC_PK_MI : p.city === 'torino' ? SRC_PK : CITIES[p.city].src) + '. Distanze in linea d\'aria.</p></div>';
    $('sheet-body').scrollTop = keep;
    // Aperta dall'utente: a metà schermo, così il parcheggio resta visibile sulla mappa.
    if (!refresh && isMobile()) setSnap('half');
  }
  // "Di solito a quest'ora": media storica dei posti liberi (solo Torino), separata dal dato in diretta.
  function estimateHtml(p) {
    const src = CITIES[p.city].live;
    if (!src || !EST || (src === 'bologna' && !p.live)) return '';
    const e = EST.parks[p.id] || {};
    const ok = x => x && x.n >= EST_MIN_N;
    const head = '<h3 class="sec-title">' + icon('clock', 18) + 'Di solito</h3><div class="tagrow"><span class="tag est">Stimato · storico ' + LIVE_LABEL[src] + '</span></div>';
    if (!ok(e.now) && !ok(e.later)) {
      const s0 = (EST.sinceBy || {})[src] || (src === '5t' ? EST.since : null);
      const since = s0 ? 'dal ' + new Date(s0).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', timeZone: 'Europe/Rome' }) : 'da oggi';
      return head + '<p class="pay-note">Sto raccogliendo i posti liberi ' + since + ': la stima per questo giorno e questa ora compare dopo circa 2 settimane di dati.</p>';
    }
    const row = (lab, x) => ok(x) ? '<div><dt>' + lab + '</dt><dd>circa ' + posti(x.avg) + '</dd></div>' : '';
    return head + '<dl class="facts">' + row('A quest\'ora', e.now) + row('Tra un\'ora', e.later) + '</dl>' +
      '<p class="note">Media dei posti liberi nello stesso giorno della settimana e alla stessa mezz\'ora, su ' + (ok(e.now) ? e.now.n : e.later.n) +
      ' rilevazioni. È una stima, non un dato in diretta; non distingue i festivi.</p>';
  }
  // ---------- Andamento (storico del ponte Cloudflare) ----------
  // Ultime 24 ore (una rilevazione ogni 5 minuti) e, quando ci sono abbastanza dati, "di solito oggi" per mezz'ora
  // con il momento migliore delle prossime 4 ore. Grafico a una serie: linea 2 px, area tenue, mirino al passaggio
  // del dito o del mouse, frecce da tastiera, e la tabella con i numeri per chi non vede il grafico.
  const TREND = new Map();   // id → { at, j }
  const hm = t => new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
  const romeHour = t => +new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Rome' }).format(new Date(t));
  const niceMax = v => { const s = [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000]; return s.find(x => x >= v) || Math.ceil(v / 1000) * 1000; };
  // pts: [[x, y]]; ticks: [{ x, label }]; fmt(x) per il mirino; now: x da segnare con una linea verticale.
  function lineChart({ pts, x0, x1, yMax, ticks, fmt, now, label, gap }) {
    const W = 320, H = 132, L = 34, R = 34, T = 10, B = 22, pw = W - L - R, ph = H - T - B;
    const X = x => L + (x - x0) / (x1 - x0) * pw, Y = y => T + ph - y / yMax * ph;
    // Linea spezzata dove mancano dati (niente punti inventati).
    const segs = []; let cur = [];
    pts.forEach((q, i) => { if (i && q[0] - pts[i - 1][0] > gap) { segs.push(cur); cur = []; } cur.push(q); });
    if (cur.length) segs.push(cur);
    const d = segs.map(sg => 'M' + sg.map(q => X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1)).join('L')).join('');
    const area = segs.filter(sg => sg.length > 1).map(sg => 'M' + X(sg[0][0]).toFixed(1) + ' ' + Y(0) + sg.map(q => 'L' + X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1)).join('') + 'L' + X(sg[sg.length - 1][0]).toFixed(1) + ' ' + Y(0) + 'Z').join('');
    const yt = [0, yMax / 2, yMax];
    const last = pts[pts.length - 1];
    return '<div class="chart" tabindex="0" role="group" aria-label="' + esc(label) + '. Usa le frecce per leggere i valori." data-chart=\'' +
      JSON.stringify({ pts, x0, x1, yMax, L, R, T, B, W, H }).replace(/'/g, '&#39;') + '\' data-fmt="' + fmt + '">' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' +
      yt.map(v => '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text class="ax" x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + Math.round(v) + '</text>').join('') +
      ticks.map(t => '<text class="ax" x="' + X(t.x).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + t.label + '</text>').join('') +
      (now != null ? '<line class="now" x1="' + X(now).toFixed(1) + '" x2="' + X(now).toFixed(1) + '" y1="' + T + '" y2="' + (T + ph) + '"/>' : '') +
      '<path class="area" d="' + area + '"/><path class="ln" d="' + d + '"/>' +
      (last ? '<circle class="end" cx="' + X(last[0]).toFixed(1) + '" cy="' + Y(last[1]).toFixed(1) + '" r="4"/><text class="endv" x="' + (X(last[0]) + 7).toFixed(1) + '" y="' + (Y(last[1]) + 4).toFixed(1) + '">' + last[1] + '</text>' : '') +
      '<line class="cross" y1="' + T + '" y2="' + (T + ph) + '" hidden/><circle class="cdot" r="4" hidden/></svg><div class="tip" hidden></div></div>';
  }
  // Mirino: segue il dito o il mouse e si aggancia alla rilevazione più vicina; le frecce fanno lo stesso da tastiera.
  function chartShow(el, i) {
    const c = JSON.parse(el.dataset.chart), q = c.pts[i];
    if (!q) return;
    const x = c.L + (q[0] - c.x0) / (c.x1 - c.x0) * (c.W - c.L - c.R), y = c.T + (c.H - c.T - c.B) - q[1] / c.yMax * (c.H - c.T - c.B);
    const svg = el.querySelector('svg'), cr = svg.querySelector('.cross'), dot = svg.querySelector('.cdot'), tip = el.querySelector('.tip');
    cr.setAttribute('x1', x); cr.setAttribute('x2', x); cr.removeAttribute('hidden');
    dot.setAttribute('cx', x); dot.setAttribute('cy', y); dot.removeAttribute('hidden');
    const when = el.dataset.fmt === 'slot' ? 'di solito alle ' + slotLabel(q[0]) : hm(q[0]);
    tip.textContent = when + ' · ' + posti(q[1]);
    tip.hidden = false;
    const k = el.clientWidth / c.W;
    tip.style.left = Math.min(Math.max(x * k - tip.offsetWidth / 2, 0), el.clientWidth - tip.offsetWidth) + 'px';
    el.dataset.i = i;
    $('sr-status').textContent = tip.textContent;
  }
  function chartHide(el) { el.querySelectorAll('.cross, .cdot').forEach(n => n.setAttribute('hidden', '')); el.querySelector('.tip').hidden = true; }
  function chartNearest(el, clientX) {
    const c = JSON.parse(el.dataset.chart), r = el.getBoundingClientRect();
    const x = c.x0 + ((clientX - r.left) / r.width * c.W - c.L) / (c.W - c.L - c.R) * (c.x1 - c.x0);
    let best = 0;
    c.pts.forEach((q, i) => { if (Math.abs(q[0] - x) < Math.abs(c.pts[best][0] - x)) best = i; });
    return best;
  }
  sheet.addEventListener('pointermove', e => { const el = e.target.closest('.chart'); if (el) chartShow(el, chartNearest(el, e.clientX)); });
  sheet.addEventListener('pointerleave', e => { if (e.target.closest && e.target.closest('.chart')) chartHide(e.target.closest('.chart')); }, true);
  sheet.addEventListener('keydown', e => {
    const el = e.target.closest && e.target.closest('.chart');
    if (!el) return;
    const n = JSON.parse(el.dataset.chart).pts.length, i = el.dataset.i == null ? n - 1 : +el.dataset.i;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); chartShow(el, Math.max(0, Math.min(n - 1, i + (e.key === 'ArrowLeft' ? -1 : 1)))); }
    if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); chartShow(el, e.key === 'Home' ? 0 : n - 1); }
    if (e.key === 'Escape') chartHide(el);
  });
  sheet.addEventListener('focusout', e => { if (e.target.classList && e.target.classList.contains('chart')) chartHide(e.target); });

  function trendHtml(p) {
    const src = CITIES[p.city].live;
    if (!src || (src === 'bologna' && !p.live)) return '';
    const t = TREND.get(p.id);
    const head = '<h3 class="sec-title">' + icon('clock', 18) + 'Andamento</h3>';
    if (!t) { loadTrend(p); return head + '<div id="trend"><p class="pay-note">Carico l\'andamento…</p></div>'; }
    if (Date.now() - t.at > 5 * 60 * 1000) loadTrend(p);
    if (t.err) return head + '<div id="trend"><p class="pay-note">Andamento non disponibile adesso.</p></div>';
    return head + '<div id="trend">' + trendBody(p, t.j) + '</div>';
  }
  function trendBody(p, j) {
    let html = '';
    const now = Date.now(), from = now - 864e5;
    const pts = (j.recent || []).filter(q => q[0] >= from && q[1] != null);
    const yMax = niceMax(Math.max(p.posti || 0, ...pts.map(q => q[1]), 10));
    if (pts.length >= 6) {
      const ticks = [];
      for (let h = Math.ceil(from / 36e5) * 36e5; h <= now; h += 36e5) if (romeHour(h) % 6 === 0) ticks.push({ x: h, label: romeHour(h) + ':00' });
      const lo = pts.reduce((a, q) => q[1] < a[1] ? q : a, pts[0]), hi = pts.reduce((a, q) => q[1] > a[1] ? q : a, pts[0]);
      const label = 'Posti liberi nelle ultime ' + Math.max(1, Math.round((now - pts[0][0]) / 36e5)) + ' ore: ora ' + pts[pts.length - 1][1] +
        ', minimo ' + lo[1] + ' alle ' + hm(lo[0]) + ', massimo ' + hi[1] + ' alle ' + hm(hi[0]);
      html += '<p class="chart-title">Posti liberi, ultime 24 ore</p>' + lineChart({ pts, x0: from, x1: now, yMax, ticks, fmt: 'time', label, gap: 20 * 60 * 1000 }) +
        '<p class="note chart-sum">' + esc(label) + '.</p>';
      // Tabella: l'ultima rilevazione di ogni ora, dalla più recente.
      const perOra = new Map(); pts.forEach(q => perOra.set(Math.floor(q[0] / 36e5), q));
      html += '<details class="chart-table"><summary>Vedi i numeri</summary><table><thead><tr><th scope="col">Ora</th><th scope="col">Posti liberi</th></tr></thead><tbody>' +
        [...perOra.values()].reverse().map(q => '<tr><td>' + hm(q[0]) + '</td><td>' + q[1] + '</td></tr>').join('') + '</tbody></table></details>';
    } else html += '<p class="pay-note">Sto ancora raccogliendo le rilevazioni di oggi: il grafico compare dopo circa mezz\'ora.</p>';
    // Di solito oggi + momento migliore.
    const oggi = romeNow(p.city), slot = Math.floor(oggi.m / 30);
    const day = ((j.days || [])[oggi.d] || []).filter(x => x.n >= EST_MIN_N).sort((a, b) => a.slot - b.slot);
    const nomeG = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'][oggi.d];
    if (day.length >= 12) {
      const best = bestSlot(day, slot, 4, EST_MIN_N);
      html += '<p class="chart-title">Di solito di ' + nomeG + '</p>' +
        lineChart({ pts: day.map(x => [x.slot, x.avg]), x0: 0, x1: 47, yMax, ticks: [0, 12, 24, 36].map(sx => ({ x: sx, label: slotLabel(sx) })),
          fmt: 'slot', now: slot, label: 'Posti liberi medi di ' + nomeG + ' per mezz\'ora, linea verticale: adesso', gap: 1 });
      html += best ? '<p class="pay-note best">' + (best.slot === slot ? 'Di solito adesso è il momento con più posti nelle prossime 4 ore'
        : 'Nelle prossime 4 ore di solito ci sono più posti verso le <b>' + slotLabel(best.slot) + '</b>') + ' (circa ' + posti(best.avg) + ').</p>' : '';
      html += '<p class="note">Media per mezz\'ora dei ' + nomeG + ' passati, con almeno ' + EST_MIN_N + ' rilevazioni. Stima, non dato in diretta.</p>';
    } else html += '<p class="note">Il "di solito di ' + nomeG + '" e il momento migliore per arrivare compaiono dopo circa 2 settimane di rilevazioni.</p>';
    return html;
  }
  async function loadTrend(p) {
    const t = TREND.get(p.id);
    if (t && t.loading) return;
    TREND.set(p.id, Object.assign(t || { at: 0 }, { loading: true }));
    try {
      const r = await fetch(LIVE_URL + '/storico?id=' + encodeURIComponent(p.id));
      if (!r.ok) throw new Error('HTTP ' + r.status);
      TREND.set(p.id, { at: Date.now(), j: await r.json() });
    } catch (e) { TREND.set(p.id, { at: Date.now(), err: true }); }
    const t2 = TREND.get(p.id);
    if (view === 'park' && PARKS[selected] === p && $('trend')) $('trend').innerHTML = t2.err ? '<p class="pay-note">Andamento non disponibile adesso.</p>' : trendBody(p, t2.j);
  }
  async function loadEstimates() {
    try {
      const r = await fetch(EST_URL);
      if (!r.ok) return;
      EST = await r.json();
      if (view === 'park') renderPark(selected, true);
    } catch (e) { /* senza stime la scheda funziona lo stesso */ }
  }

  // Parcheggi ATM di Milano: niente posti liberi come dato aperto, quindi un tocco per controllarli nell'app ATM.
  // Su telefono si apre la scheda dello store (con "Apri" se l'app c'è già), su PC la pagina ATM del parcheggio.
  const isAndroid = /Android/i.test(navigator.userAgent);
  function atmAppHtml(p, pay) {
    if (!pay || pay.gestore !== 'ATM') return '';
    const url = isIOS ? 'https://apps.apple.com/it/app/atm-milano-official-app/id415637297'
      : isAndroid ? 'https://play.google.com/store/apps/details?id=it.atm.appmobile' : pay.url;
    const label = isIOS || isAndroid ? 'Controlla nell\'app ATM' : 'Pagina ATM del parcheggio';
    return '<div class="actions"><a class="btn sec wide" href="' + url + '" target="_blank" rel="noopener">' + icon('list') + label + '</a></div>' +
      '<p class="note">ATM non pubblica i posti liberi come dato aperto. Nell\'app ATM apri la mappa e attiva la voce Parcheggi.</p>';
  }

  // ---------- Modalità di pagamento ----------
  // Elenco "come pagare" della sosta in strada (zone blu GTT).
  function streetPayHtml(c) {
    if (!PAY) return '';
    return '<ul class="pay-list">' + PAY.strada[c || 'torino'].map(s => '<li><b>' + esc(s.titolo) + '</b><span>' + esc(s.dettaglio) + '</span></li>').join('') + '</ul>';
  }
  // Sezione "Come pagare" di un parcheggio in struttura: metodi confermati dal gestore, poi cosa resta da verificare.
  function parkPayHtml(p) {
    if (!PAY) return '';
    const x = PAY.parcheggi[p.id];
    let html = '<h3 class="sec-title">' + icon('card', 18) + 'Come pagare</h3>';
    if (!x) return html + '<p class="pay-todo">Da verificare: nessuna fonte trovata.</p>';
    if (x.strada) html += '<p class="pay-note">' + esc(x.note) + '</p>' + streetPayHtml(p.city);
    else if (x.metodi.length) html += '<ul class="pay-chips">' + x.metodi.map(k => '<li>' + icon('check', 16) + esc(PAY.metodi[k] || k) + '</li>').join('') + '</ul>';
    const has = k => x.metodi.includes(k);
    const todo = has('cassa') && !has('contanti') && !has('carta') && !x.note ? 'Quali monete e carte accetta la cassa: il gestore non lo indica, da verificare.' : '';
    if (!x.strada && x.note) html += '<p class="' + (x.metodi.length ? 'pay-note' : 'pay-todo') + '">' + esc(x.note) + '</p>';
    if (todo) html += '<p class="pay-todo">' + todo + '</p>';
    // Dati della comunità OpenStreetMap: utili come indizio, mai mostrati come metodi confermati.
    const o = x.osm;
    if (o) html += '<p class="pay-note">Secondo <a href="' + o.url + '" target="_blank" rel="noopener">OpenStreetMap</a> (mappa fatta dagli utenti, non dal gestore): '
      + [o.nome && '«' + esc(o.nome) + '»', o.gestore && 'gestito da ' + esc(o.gestore), o.metodi && 'pagamenti indicati: ' + esc(o.metodi.join(', '))]
        .filter(Boolean).join(', ') + '. Da verificare sul posto.</p>';
    const g = x.gestore && PAY.gestori[x.gestore];
    html += '<p class="note">' + (x.url ? '<a href="' + x.url + '" target="_blank" rel="noopener">' + (g ? esc(g.fonte) : 'Dati aperti') + '</a>, verificato il '
      : 'Nessuna fonte ufficiale trovata nella ricerca del ') + esc((g && g.verificato) || PAY.verificato) + '. Fanno fede i cartelli alla cassa.</p>';
    return html;
  }

  // Aggiorna solo la riga "Rilevato", senza ridisegnare la scheda (non perde lo scorrimento).
  function renderParkFacts() {
    const el = $('rilevato');
    const l = PARKS[selected] && liveOf(PARKS[selected].city);
    if (el && l && l.at) el.textContent = ago(l.at) + ' · ' + fmtTime(l.at);
  }

  function renderZone(feats, lngLat) {
    if (feats.some(f => /-mi-/.test(f.layer.id))) return renderZoneMilano(feats, lngLat);
    if (feats.some(f => /-bo-/.test(f.layer.id))) return renderZoneBologna(feats, lngLat);
    const sf = feats.find(f => f.layer.id === 'stima-fill');
    if (!feats.some(f => f.layer.id === 'ztl-fill' || f.layer.id === 'blu-fill')) return renderStima(lngLat, sf);
    view = 'zone'; select(-1);
    const now = romeNow('torino'), { d, m } = now;
    const z = feats.find(f => f.layer.id === 'ztl-fill');
    const b = feats.find(f => f.layer.id === 'blu-fill');
    let html = '', title = '';
    if (z) {
      const key = String(z.properties.DENOMINAZI || '').toLowerCase();
      const info = ZTL[key] || { nome: 'ZTL', quando: z.properties.ORA_INIZIO + '–' + z.properties.ORA_FINE, libera: 'Da verificare', active: null };
      title = info.nome;
      const st = info.active == null ? '<span class="tag inf">Orario da verificare</span>'
        : info.active(d, m) ? '<span class="tag on">Divieto attivo ora</span>' : '<span class="tag off">Accesso libero ora</span>';
      html += '<div class="tagrow">' + st + '<span class="tag inf">Informativo</span></div>' +
        '<dl class="facts"><div><dt>Divieto</dt><dd>' + esc(info.quando) + '</dd></div>' +
        '<div><dt>Accesso libero</dt><dd>' + esc(info.libera) + '</dd></div></dl>' +
        (info.nota ? '<p class="pay-note">' + esc(info.nota) + '</p>' : '') +
        '<p class="note">"Ora" considera festivi nazionali e patrono.' + holNote(now) + ' Perimetro: ' + esc(SRC_ZTL) + '. <a href="' + (key === 'valentino' ? VALENTINO_INFO : ZTL_INFO) + '" target="_blank" rel="noopener">Regole sul sito del Comune</a>.</p>';
    }
    if (b) {
      const p = b.properties;
      if (!title) title = 'Zona blu · ' + esc(String(p.ZONA).toLowerCase().replace(/(^|\s|-)\S/g, c => c.toUpperCase()));
      const inZtl = !!z && String(z.properties.DENOMINAZI).toLowerCase() === 'centrale';
      const qui = tariffeTo(p.SOTTOZONA, inZtl);
      // Festivo straordinario a pagamento (solo sottozone A, in orario).
      const extra = /^A/.test(String(p.SOTTOZONA)) && TO_FESTIVI_PAGAMENTO.includes(now.y + '-' + now.mo + '-' + now.day) && m >= 480 && m < 1170;
      const st = paidNow(d, m) || extra ? '<span class="tag on">A pagamento ora</span>' : '<span class="tag off">Sosta gratuita ora</span>';
      html += (z ? '<h3 class="sec-title">Zona blu · sottozona ' + esc(p.SOTTOZONA) + '</h3>' : '') +
        '<div class="tagrow">' + st + '<span class="tag inf">Informativo</span></div>' +
        '<dl class="facts">' + (z ? '' : '<div><dt>Sottozona</dt><dd>' + esc(p.SOTTOZONA) + '</dd></div>') +
        '<div><dt>A pagamento</dt><dd>Lun–sab 8:00–19:30<br><small style="font-weight:400;color:var(--ink-3)">vicino agli ospedali fino alle 18:30</small></dd></div>' +
        '<div><dt>Tariffe</dt><dd><ul class="tariffe"><li class="th"><span></span><span>1 ora</span><span>giornata</span></li>' +
        TARIFFE.map(t => '<li class="' + (qui.includes(t[0]) ? 'hl' : '') + '"><span>' + t[0] + '</span><span>' + t[1] + '</span><span>' + t[2] + '</span></li>').join('') + '</ul></dd></div></dl>' +
        '<p class="pay-note">' + (qui.length ? 'In questa sottozona: tariffa ' + qui.map(c => c === 'ZTL centrale' ? c : c.toLowerCase()).join(' e ') +
          (/^D/.test(p.SOTTOZONA) ? ' (smart verso ovest)' : '') + (/^(D|B2)/.test(p.SOTTOZONA) ? '; sui corsi principali di solito ordinaria' : '') + '. '
          : 'Questa sottozona non compare nella mappa GTT di marzo 2026. ') +
          'Fa fede il cartello della via. <a href="' + GTT_MAPPA + '" target="_blank" rel="noopener">Mappa GTT delle tariffe</a></p>' +
        '<h3 class="sec-title">' + icon('card', 18) + 'Come pagare</h3>' + streetPayHtml('torino') +
        '<div class="actions"><a class="btn wide" href="' + GTT_SOSTA + '" target="_blank" rel="noopener">' + icon('card') + 'Paga con SostAPP</a></div>' +
        (extra ? '<p class="pay-note">Oggi è festivo ma in centro (sottozone A) la sosta è a pagamento per l\'apertura dei negozi (avviso GTT).</p>' : '') +
        '<p class="note">"Ora" considera festivi nazionali e patrono.' + (extra ? '' : holNote(now)) + ' La tariffa della via è sul cartello e sul parcometro. <a href="' + GTT_TARIFFE + '" target="_blank" rel="noopener">Tariffe e pagamenti GTT</a>, verificati il 4/12/2026. Zone: ' + esc(SRC_BLU) + '.</p>';
    }
    html += stimaHtml(lngLat, sf);
    html += '<div class="actions"><button type="button" class="btn sec wide" data-act="near" data-lat="' + lngLat.lat + '" data-lng="' + lngLat.lng + '">' + icon('list') + 'Parcheggi vicino a questo punto</button></div>';
    $('sheet-head').innerHTML = headHtml(title, '', true);
    $('sheet-body').scrollTop = 0; $('sheet-body').innerHTML = '<div class="detail">' + html + '</div>';
    if (isMobile()) setSnap('half');
  }

  // Scheda di un punto a Milano: Area C, Area B, ZTL e aree pedonali, poi la sosta su strada dell'ambito.
  function renderZoneMilano(feats, lngLat) {
    view = 'zone'; select(-1);
    const now = romeNow('milano'), { d, m, mo } = now;
    const order = { AREA_C: 0, ZTL: 1, AP: 2, AREA_B: 3 };
    const areas = feats.filter(f => f.layer.id === 'ztl-mi-fill').map(f => f.properties)
      .filter((p, i, a) => a.findIndex(q => q.nome === p.nome && q.tipo === p.tipo) === i)
      .sort((a, b) => order[a.tipo] - order[b.tipo]);
    const amb = (feats.find(f => f.layer.id === 'blu-mi-fill') || {}).properties;
    const tags = (st, inf) => '<div class="tagrow">' + st + '<span class="tag inf">' + (inf || 'Informativo') + '</span></div>';
    const onOff = (on, a, b) => on ? '<span class="tag on">' + a + '</span>' : '<span class="tag off">' + b + '</span>';
    let html = '', title = '';
    areas.forEach((a, i) => {
      const h = n => (i === 0 ? '' : '<h3 class="sec-title">' + n + '</h3>');
      if (a.tipo === 'AREA_C') {
        if (!title) title = 'Area C';
        html += h('Area C') + tags(onOff(areaActive(d, m), 'Attiva ora: serve il ticket', 'Non attiva ora')) +
          '<dl class="facts"><div><dt>Attiva</dt><dd>Lun–ven 7:30–19:30<br><small style="font-weight:400;color:var(--ink-3)">non sabato e festivi</small></dd></div>' +
          '<div><dt>Ticket</dt><dd>7,50 € al giorno, su MyAreaC</dd></div></dl>';
      } else if (a.tipo === 'AREA_B') {
        if (!title) title = 'Area B';
        html += h('Area B') + tags(onOff(areaActive(d, m), 'Attiva ora', 'Non attiva ora')) +
          '<dl class="facts"><div><dt>Attiva</dt><dd>Lun–ven 7:30–19:30<br><small style="font-weight:400;color:var(--ink-3)">esclusi festivi</small></dd></div>' +
          '<div><dt>Regola</dt><dd>Vietata ai veicoli più inquinanti; non si paga</dd></div></dl>';
      } else {
        const n = (a.tipo === 'AP' ? 'Area pedonale · ' : 'ZTL · ') + esc(a.nome);
        if (!title) title = n;
        html += h(n) + tags('<span class="tag inf">Orario da verificare sul cartello</span>') +
          '<dl class="facts stack">' + (a.note ? '<div><dt>Orario e note</dt><dd>' + esc(a.note) + '</dd></div>' : '') +
          (a.deroghe ? '<div><dt>Possono entrare</dt><dd>' + esc(a.deroghe) + '</dd></div>' : '') + '</dl>';
      }
    });
    if (areas.length) html += '<p class="note">"Ora" considera festivi nazionali e patrono.' + holNote(now) + ' Perimetri: ' + esc(SRC_ZTL_MI) + '. <a href="' + AREAC_INFO + '" target="_blank" rel="noopener">Area B e Area C su ATM</a>.</p>';
    if (amb) {
      const codes = String(amb.codici || '').split(',').filter(Boolean);
      const paid = codes.map(c => MI_RULES[c.slice(2)]).filter(Boolean).map(r => r.paid(d, m, mo));
      const st = !paid.length ? '<span class="tag inf">Tariffa da verificare</span>'
        : paid.every(Boolean) ? '<span class="tag on">A pagamento ora</span>'
        : paid.some(Boolean) ? '<span class="tag inf">Ora dipende dal codice sul cartello</span>' : '<span class="tag off">Sosta gratuita ora</span>';
      const n = 'Sosta · ' + esc(amb.nome);
      if (!title) title = n;
      html += (areas.length ? '<h3 class="sec-title">' + n + '</h3>' : '') + tags(st) +
        '<dl class="facts"><div><dt>Ambito</dt><dd>' + esc(amb.ambito) + '</dd></div></dl>' +
        (codes.length ? '<ul class="pay-list">' + codes.map(c => '<li><b>Codice ' + c + '</b><span>' + esc((MI_RULES[c.slice(2)] || { txt: 'Da verificare' }).txt) + '</span></li>').join('') + '</ul>'
          : '<p class="pay-todo">Nessun codice nella tabella ATM per questo ambito: guarda il cartello.</p>') +
        '<h3 class="sec-title">' + icon('card', 18) + 'Come pagare</h3>' + streetPayHtml('milano') +
        '<p class="note">Il codice della via è sul cartello: tariffa e orari dipendono da quello. Nella Cerchia dei Bastioni si sosta al massimo 2 ore di fila; dalle 24 alle 8 non si paga. "Ora" considera festivi nazionali e patrono.' + holNote(now) + ' <a href="' + ATM_TARIFFE + '" target="_blank" rel="noopener">Tariffe ATM</a> (in vigore dal 1/11/2023), verificate il 4/12/2026. Zone: ' + esc(SRC_SOSTA_MI) + '.</p>';
    }
    html += '<div class="actions"><button type="button" class="btn sec wide" data-act="near" data-lat="' + lngLat.lat + '" data-lng="' + lngLat.lng + '">' + icon('list') + 'Parcheggi vicino a questo punto</button></div>';
    $('sheet-head').innerHTML = headHtml(title, '', true);
    $('sheet-body').scrollTop = 0; $('sheet-body').innerHTML = '<div class="detail">' + html + '</div>';
    if (isMobile()) setSnap('half');
  }

  // Scheda di un punto a Bologna: zona pedonale, area T, ZTL (dalla più restrittiva), poi la stima su strada.
  function renderZoneBologna(feats, lngLat) {
    view = 'zone'; select(-1);
    const now = romeNow('bologna'), { d, m } = now;
    const order = { AP: 0, T: 1, ZTL: 2 };
    const areas = feats.filter(f => f.layer.id === 'ztl-bo-fill').map(f => f.properties)
      .filter((p, i, a) => a.findIndex(q => q.tipo === p.tipo) === i)
      .sort((a, b) => order[a.tipo] - order[b.tipo]);
    const sf = feats.find(f => f.layer.id === 'stima-fill');
    let html = '', title = '';
    areas.forEach((a, i) => {
      const info = ZTL_BO[a.tipo];
      const n = info.nome + (a.tipo === 'AP' && a.nome ? ' · ' + esc(a.nome) : '');
      if (!title) title = n;
      const st = info.active(d, m) ? '<span class="tag on">Divieto attivo ora</span>' : '<span class="tag off">Accesso libero ora</span>';
      html += (i ? '<h3 class="sec-title">' + n + '</h3>' : '') + '<div class="tagrow">' + st + '<span class="tag inf">Informativo</span></div>' +
        '<dl class="facts"><div><dt>Divieto</dt><dd>' + info.quando + '</dd></div><div><dt>Accesso libero</dt><dd>' + info.libera + '</dd></div></dl>';
    });
    html += '<p class="note">Possono entrare, tra gli altri, moto e ciclomotori, clienti di alberghi e autorimesse, e chi ha il ticket o il contrassegno. ' +
      'Nelle ZTL speciali (Università, San Francesco-Pratello, Moline-Capo di Lucca) e nell\'area T valgono regole in più: guarda il cartello. ' +
      'La sosta sulle strisce blu di Bologna non è nei dati aperti. Perimetri: ' + esc(SRC_ZTL_BO) + '. <a href="' + ZTL_BO_INFO + '" target="_blank" rel="noopener">Regole sul sito del Comune</a>, verificate il 4/12/2026.</p>';
    html += stimaHtml(lngLat, sf);
    html += '<div class="actions"><button type="button" class="btn sec wide" data-act="near" data-lat="' + lngLat.lat + '" data-lng="' + lngLat.lng + '">' + icon('list') + 'Parcheggi vicino a questo punto</button></div>';
    $('sheet-head').innerHTML = headHtml(title, '', true);
    $('sheet-body').scrollTop = 0; $('sheet-body').innerHTML = '<div class="detail">' + html + '</div>';
    if (isMobile()) setSnap('half');
  }

  // Punto fuori dalle zone di Torino, Milano e Bologna: solo la stima della sosta su strada.
  function renderStima(lngLat, sf) {
    view = 'zone'; select(-1);
    $('sheet-head').innerHTML = headHtml('Sosta su strada', '', true);
    $('sheet-body').scrollTop = 0;
    $('sheet-body').innerHTML = '<div class="detail">' + stimaHtml(lngLat, sf).replace(/^<h3[^>]*>.*?<\/h3>/, '') +
      '<div class="actions"><button type="button" class="btn sec wide" data-act="near" data-lat="' + lngLat.lat + '" data-lng="' + lngLat.lng + '">' + icon('list') + 'Parcheggi vicino a questo punto</button></div></div>';
    if (isMobile()) setSnap('half');
  }

  // Stato delle fonti: per ogni fonte in diretta se risponde, quanto è vecchio l'ultimo dato e quanti parcheggi hanno il numero.
  function sourcesHtml() {
    const row = (nome, stato, cls, dett) => '<li><span class="tag ' + cls + '">' + stato + '</span><span class="fonte-txt"><b>' + nome + '</b><span>' + dett + '</span></span></li>';
    const quando = d => ago(d) + ' (' + fmtTime(d) + ')';
    const rows = Object.keys(LIVE_LABEL).map(src => {
      const l = LIVE[src] || { state: 'loading', at: null };
      const ps = PARKS.filter(p => hasLive(p, src)), n = ps.filter(p => p.liberi != null).length;
      const citta = [...new Set(ps.map(p => CITIES[p.city].nome))].join(', ');
      const [stato, cls] = l.state === 'on' ? ['Attiva', 'ver'] : l.state === 'stale' ? ['Ferma', 'warn'] : l.state === 'error' ? ['Non risponde', 'err'] : ['Carico', 'inf'];
      return row(LIVE_LABEL[src] + ' · ' + citta, stato, cls, (l.at ? 'Ultimo dato ' + quando(l.at) : 'Nessun dato') + ' · ' + n + ' parcheggi su ' + ps.length + ' con il numero');
    });
    const s0 = EST && Object.values(EST.sinceBy || {}).concat(EST.since || []).filter(Boolean).sort()[0];
    rows.push(EST ? row('Storico e stime (ponte Cloudflare)', 'Attiva', 'ver', 'Salva i posti liberi ogni 5 minuti' + (s0 ? ', dal ' + new Date(s0).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', timeZone: 'Europe/Rome' }) : ''))
      : row('Storico e stime (ponte Cloudflare)', 'Non risponde', 'err', 'Senza stime e andamento; i posti liberi funzionano lo stesso'));
    rows.push(trafficAt ? row('Traffico di Torino (sensori 5T)', Date.now() - trafficAt > 15 * 60 * 1000 ? 'Ferma' : 'Attiva', Date.now() - trafficAt > 15 * 60 * 1000 ? 'warn' : 'ver', 'Ultimo dato ' + quando(trafficAt))
      : row('Traffico di Torino (sensori 5T)', 'Spenta', 'inf', 'Si carica quando accendi il livello Traffico'));
    rows.push(row('Dati fissi: parcheggi, zone, ZTL, varchi, servizi', 'Ogni lunedì', 'inf', 'Aggiornati in automatico ogni settimana' + (PAY ? '; pagamenti, tariffe e orari verificati il ' + esc(PAY.verificato) : '')));
    return '<h3 class="sec-title" id="fonti">Stato delle fonti</h3><ul class="fonti">' + rows.join('') + '</ul>';
  }
  function renderInfo(focusFonti) {
    view = 'info'; select(-1);
    const pin = (cls, txt) => '<span class="pk ' + cls + '">' + txt + '</span>';
    $('sheet-head').innerHTML = headHtml('Come leggere la mappa', '', true);
    $('sheet-body').scrollTop = 0; $('sheet-body').innerHTML = '<div class="detail"><ul class="legend">' +
      '<li>' + pin('ok', '77') + 'Parcheggio con posti liberi (numero in diretta)</li>' +
      '<li>' + pin('quasi', '6') + 'Quasi pieno</li>' +
      '<li>' + pin('pieno', '0') + 'Pieno</li>' +
      '<li>' + pin('vecchio', icon('clock', 16)) + 'Dato più vecchio di 15 minuti</li>' +
      '<li>' + pin('nd', 'P') + 'Nessun dato in diretta: solo capienza (Milano, Napoli, Trento, Messina, parte di Bologna e le città prese da OpenStreetMap)</li>' +
      '<li><span class="area" style="background:rgba(37,99,235,.12);border:2px solid var(--blu)"></span>Zona blu (Torino) o ambito della sosta (Milano)</li>' +
      '<li><span class="area" style="background:rgba(220,38,38,.08);border:2px dashed var(--ztl)"></span>ZTL, Area C e aree pedonali</li>' +
      '<li><span class="area" style="border:2px dotted var(--ztl)"></span>Area B (Milano): quasi tutta la città</li>' +
      '<li><span class="dot" style="background:var(--ztl)"></span>Varco ZTL attivo ora (grigio: spento)</li>' +
      '<li><span class="dot" style="background:linear-gradient(90deg,#16a34a 33%,#f59e0b 33% 66%,#dc2626 66%)"></span>Traffico in diretta a Torino: scorrevole, rallentato, coda (dal pannello Livelli)</li>' +
      '<li><span class="area" style="background:linear-gradient(90deg,rgba(22,163,74,.35) 33%,rgba(245,158,11,.35) 33% 66%,rgba(220,38,38,.35) 66%)"></span>Stima della sosta su strada: facile, possibile, difficile (si accende dal pannello Livelli)</li>' +
      '</ul>' + sourcesHtml() + '<h3 class="sec-title">Quanto fidarsi dei dati</h3>' +
      '<dl class="facts stack"><div><dt><span class="tag ver">Verificato</span></dt><dd>Posti liberi in diretta: Torino (5T), Firenze (Firenze Parcheggi), Bologna (3 parcheggi del Comune), Bolzano, Merano, Bressanone, Brunico e Val Gardena (Open Data Hub)</dd></div>' +
      '<div><dt><span class="tag est">Stimato</span></dt><dd>Sosta su strada: dall\'occupazione dei parcheggi in struttura entro 1 km (almeno 2 con dato in diretta). Non è un conteggio dei posti in strada</dd></div>' +
      '<div><dt><span class="tag est">Stimato</span></dt><dd>"Di solito": media dei posti liberi nello stesso giorno e alla stessa ora, dallo storico salvato ogni 5 minuti (città con diretta)</dd></div>' +
      '<div><dt><span class="tag inf">Informativo</span></dt><dd>Torino: zone blu e ZTL del Comune (2019), orari e tariffe GTT verificati il 4/12/2026. Rispetto alla mappa GTT di marzo 2026 mancano le vie a pagamento a nord di corso Regina Margherita (verso Aurora) e l\'ampliamento della ZTL Valentino; la sottozona Lingotto non compare più nella mappa GTT</dd></div>' +
      '<div><dt><span class="tag ver">Verificato</span></dt><dd>Varchi ZTL: Torino (5T) e Area C e B di Milano (Comune). Traffico in diretta a Torino: sensori 5T</dd></div>' +
      '<div><dt><span class="tag inf">Informativo</span></dt><dd>Roma, Genova, Venezia, Verona, Padova, Bergamo, Brescia, Bari, Palermo, Catania e Cagliari: i Comuni non pubblicano i parcheggi come dati aperti. Garage e grandi parcheggi vengono da OpenStreetMap, la mappa fatta dagli utenti: posizione e capienza da verificare, niente posti liberi in diretta, niente zone di sosta e ZTL</dd></div>' +
      '<div><dt><span class="tag inf">Informativo</span></dt><dd>Messina: il Comune non pubblica dati aperti sui parcheggi. I parcheggi ATM vengono dalla pagina ufficiale dell\'azienda (letta il 9/12/2026) e vanno aggiornati a mano; i posti liberi dello smart parking ATM non sono pubblici. Niente zone di sosta e ZTL</dd></div>' +
      '<div><dt><span class="tag inf">Informativo</span></dt><dd>Bologna: ZTL (7–20 tutti i giorni), area T e zone pedonali dal Comune; strisce blu non disponibili come dati aperti</dd></div>' +
      '<div><dt><span class="tag inf">Informativo</span></dt><dd>Parcheggi gratuiti, disabili, ricariche, moto e camper: OpenStreetMap, inseriti da volontari</dd></div>' +
      '<div><dt><span class="tag inf">Informativo</span></dt><dd>Milano: ambiti della sosta, ZTL, Area B e Area C del Comune (2026), tariffe ATM verificate il 4/12/2026. Posti liberi in diretta non disponibili come dati aperti</dd></div>' +
      '<div><dt><span class="tag inf">Informativo</span></dt><dd>Pagamenti: dai siti dei gestori, verificati il 4/12/2026. "Da verificare" dove il gestore non li pubblica; dove manca il gestore, un indizio da OpenStreetMap (segnalato come tale)</dd></div>' +
      '<div><dt><span class="tag inf">Informativo</span></dt><dd>Orari e prezzi: dai gestori (GTT, ATM, Firenze Parcheggi, ANM) dove li pubblicano. "Aperti ora" nasconde solo i parcheggi sicuramente chiusi; "Più economici" ordina per la prima tariffa indicata</dd></div></dl>' +
      '<p class="note">Fonti: 5T Torino (IODL 2.0) e Città di Torino (open data, CC BY), GTT, Comune di Milano e AMAT (open data, CC BY), ATM, Comuni di Firenze, Bologna, Napoli e Trento (open data), Open Data Hub Alto Adige, OpenStreetMap (ODbL), mappa OpenFreeMap, ricerca indirizzi Nominatim e Photon. App personale e non commerciale. Fanno sempre fede i cartelli in strada.</p></div>';
    if (isMobile()) setSnap('full');
    if (focusFonti === true) setTimeout(() => $('fonti').scrollIntoView({ block: 'start' }), 60);  // dal chip "In diretta"
  }

  function backToList() { renderList(); if (isMobile()) setSnap(origin ? 'half' : 'peek'); }

  // ---------- La mia auto ("Ho parcheggiato qui") ----------
  // Salvata solo su questo telefono (localStorage): posizione, ora, nota (piano, posto) e scadenza della sosta.
  const CAR_KEY = 'pf-car';
  const loadCar = () => { try { return JSON.parse(localStorage.getItem(CAR_KEY)); } catch (e) { return null; } };
  function saveCar(c) {
    try { c ? localStorage.setItem(CAR_KEY, JSON.stringify(c)) : localStorage.removeItem(CAR_KEY); } catch (e) { toast('Non riesco a salvare sul telefono (navigazione privata?).'); }
    drawCar();
  }
  let carMarker = null;
  function drawCar() {
    const c = loadCar();
    if (carMarker) { carMarker.remove(); carMarker = null; }
    $('car').classList.toggle('active', !!c);
    $('car').setAttribute('aria-label', c ? 'La mia auto: dove l\'ho lasciata' : 'Ho parcheggiato qui: salva dove lasci l\'auto');
    if (!c) return;
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'car-pin'; el.tabIndex = -1; el.innerHTML = icon('car', 18);
    el.setAttribute('aria-label', 'La mia auto');
    el.addEventListener('click', ev => { ev.stopPropagation(); renderCar(); });
    carMarker = new maplibregl.Marker({ element: el }).setLngLat([c.lng, c.lat]).addTo(map);
  }
  const fmtLeft = ms => { const min = Math.round(ms / 60000); return min < 60 ? min + ' min' : Math.floor(min / 60) + ' h ' + (min % 60 ? (min % 60) + ' min' : ''); };
  function renderCar() {
    view = 'car'; select(-1);
    const c = loadCar();
    $('sheet-head').innerHTML = headHtml('La mia auto', '', true);
    let html;
    if (!c) {
      html = '<p class="pay-note">Salva dove lasci l\'auto: la trovi sulla mappa e l\'app ti riporta lì a piedi. Resta solo su questo telefono.</p>' +
        '<div class="actions"><button type="button" class="btn wide" data-act="car-gps">' + icon('locate') + 'Ho parcheggiato qui</button>' +
        '<button type="button" class="btn sec wide" data-act="car-center">' + icon('car') + 'Usa il centro della mappa</button></div>' +
        '<p class="note">"Usa il centro della mappa" serve quando il GPS non prende, per esempio in un garage sotterraneo: sposta la mappa sul punto giusto.</p>';
    } else {
      const at = new Date(c.at);
      const left = c.until ? c.until - Date.now() : null;
      const until = c.until ? fmtTime(new Date(c.until)) + (left > 0 ? ' · tra ' + fmtLeft(left) : ' · scaduta') : 'Nessuna';
      const u = navUrls(c.lat, c.lng);
      const walk = isIOS ? u.apple.replace('dirflg=d', 'dirflg=w') : u.gmaps.replace('travelmode=driving', 'travelmode=walking');
      html = (left !== null && left <= 10 * 60000 ? '<p class="pay-todo">' + (left > 0 ? 'La sosta scade tra ' + fmtLeft(left) + '.' : 'La sosta è scaduta alle ' + fmtTime(new Date(c.until)) + '.') + '</p>' : '') +
        '<dl class="facts"><div><dt>Parcheggiata</dt><dd>' + ago(at) + ' · ' + fmtTime(at) + '</dd></div>' +
        '<div><dt>Scadenza sosta</dt><dd id="car-until-txt">' + until + '</dd></div></dl>' +
        '<label class="field"><span>Nota (piano, posto, colonna)</span><input id="car-note" type="text" maxlength="80" value="' + esc(c.note || '') + '" placeholder="Es. piano -2, posto 48"></label>' +
        '<label class="field"><span>La sosta scade</span><select id="car-until">' +
        [['', c.until ? 'Cambia la scadenza…' : 'Scegli…'], ['30', 'Tra 30 minuti'], ['60', 'Tra 1 ora'], ['90', 'Tra 1 ora e mezza'], ['120', 'Tra 2 ore'], ['180', 'Tra 3 ore'], ['240', 'Tra 4 ore'], ['time', 'A un orario…']].concat(c.until ? [['none', 'Togli la scadenza']] : [])
          .map(o => '<option value="' + o[0] + '">' + o[1] + '</option>').join('') + '</select></label>' +
        '<label class="field" id="car-time-wrap" hidden><span>Orario di scadenza</span><input id="car-time" type="time"></label>' +
        '<div class="actions"><a class="btn wide" href="' + walk + '" target="_blank" rel="noopener">' + icon('walk') + 'Portami all\'auto a piedi</a>' +
        (c.until && left > 0 ? '<button type="button" class="btn sec wide" data-act="car-ics">' + icon('cal') + 'Promemoria nel calendario</button>' : '') +
        '<button type="button" class="btn sec wide" data-act="car-clear">' + icon('check') + 'Ho ripreso l\'auto</button></div>' +
        '<p class="note">Il promemoria nel calendario suona 10 minuti prima della scadenza anche con l\'app chiusa. Con l\'app aperta ti avviso anche qui.</p>';
    }
    $('sheet-body').scrollTop = 0; $('sheet-body').innerHTML = '<div class="detail">' + html + '</div>';
    if (c) map.easeTo({ center: [c.lng, c.lat], zoom: Math.max(map.getZoom(), 16), offset: [(padding().left - padding().right) / 2, (padding().top - padding().bottom) / 2], duration: dur(600) });
    if (isMobile()) setSnap('half');
  }
  function carSave(lat, lng) {
    saveCar({ lat, lng, at: Date.now(), note: '', until: null, warned: false });
    toast('Posizione dell\'auto salvata.'); renderCar();
  }
  function setCarUntil(ms) {
    const c = loadCar(); if (!c) return;
    c.until = ms; c.warned = false; saveCar(c); renderCar();
  }
  // File .ics con allarme 10 minuti prima: l'iPhone lo apre nel Calendario.
  function carIcs() {
    const c = loadCar(); if (!c || !c.until) return;
    const z = t => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ParkFinder//IT', 'BEGIN:VEVENT', 'UID:pf-' + c.at + '@parkfinder', 'DTSTAMP:' + z(Date.now()),
      'DTSTART:' + z(c.until - 10 * 60000), 'DTEND:' + z(c.until), 'SUMMARY:Scade la sosta', 'LOCATION:' + c.lat.toFixed(6) + '\\,' + c.lng.toFixed(6),
      'DESCRIPTION:' + (c.note ? 'Auto: ' + c.note.replace(/[,;\\]/g, ' ') + '. ' : '') + 'https://maps.apple.com/?ll=' + c.lat.toFixed(6) + '\\,' + c.lng.toFixed(6),
      'BEGIN:VALARM', 'TRIGGER:-PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:La sosta scade tra 10 minuti', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'scadenza-sosta.ics';
    document.body.appendChild(a); a.click(); a.remove();
  }
  // Avviso nell'app 10 minuti prima della scadenza (e alla scadenza), controllato ogni 30 secondi.
  function checkCarExpiry() {
    const c = loadCar(); if (!c || !c.until) return;
    const left = c.until - Date.now();
    if (left <= 10 * 60000 && !c.warned) {
      c.warned = true; saveCar(c);
      toast(left > 0 ? 'La sosta scade tra ' + fmtLeft(left) + '.' : 'La sosta è scaduta.');
      try { if ('Notification' in window && Notification.permission === 'granted') new Notification('ParkFinder', { body: left > 0 ? 'La sosta scade tra ' + fmtLeft(left) + '.' : 'La sosta è scaduta.' }); } catch (e) { /* niente notifiche */ }
    }
    if (view === 'car' && $('car-until-txt')) $('car-until-txt').textContent = fmtTime(new Date(c.until)) + (left > 0 ? ' · tra ' + fmtLeft(left) : ' · scaduta');
  }

  // ---------- Segnaposto ----------
  function renderMarkers() {
    PARKS.forEach((p, i) => {
      const lv = level(p);
      const label = lv === 'nd' ? 'P' : lv === 'vecchio' ? '' : (p.liberi > 999 ? '999+' : String(p.liberi));
      let m = MARKERS[i];
      if (!m) {
        // Contenitore mosso da MapLibre + pulsante interno che si può ingrandire senza spostare il segnaposto.
        const wrap = document.createElement('div');
        wrap.className = 'pk-wrap';
        const btn = document.createElement('button');
        btn.type = 'button';
        // Fuori dal giro del tasto Tab: da tastiera si usa la lista, che ha gli stessi parcheggi (41 fermate in meno).
        btn.tabIndex = -1;
        btn.addEventListener('click', ev => { ev.stopPropagation(); renderPark(i); focus([[p.lng, p.lat]]); });
        wrap.appendChild(btn);
        m = MARKERS[i] = new maplibregl.Marker({ element: wrap }).setLngLat([p.lng, p.lat]).addTo(map);
      }
      const el = m.getElement().firstChild;
      el.className = 'pk ' + lv + (i === selected ? ' sel' : '');
      // Dato vecchio: icona orologio (SVG, come le altre icone) invece di un'emoji.
      if (lv === 'vecchio') el.innerHTML = icon('clock', 16); else el.textContent = label;
      el.setAttribute('aria-label', p.nome + ': ' + (p.liberi == null ? capienza(p) + ', nessun dato in diretta' : posti(p.liberi) + (lv === 'vecchio' ? ', dato non aggiornato' : '')));
    });
  }
  // ---------- Stima della sosta su strada ----------
  // Ipotesi: se i parcheggi in struttura vicini sono quasi pieni, di solito lo è anche la strada intorno.
  // Per un punto: media dell'occupazione dei parcheggi con dato in diretta entro 1 km, pesata per vicinanza.
  // È una stima (etichetta Stimato), non un dato misurato sulla strada.
  const stimaAt = pt => stimaFrom(pt, PARKS.filter(p => p.liberi != null && p.posti > 0 && CITIES[p.city].live && !isStale(p.city)));
  // Griglia di quadrati da circa 280 m sulle città con dati in diretta.
  function stimaGeoJSON() {
    const feats = [], dLat = 0.0025, dLng = 0.0035;
    Object.keys(CITIES).filter(c => CITIES[c].live).forEach(c => {
      const ps = PARKS.filter(p => p.city === c);
      if (!ps.length) return;
      const lat0 = Math.min(...ps.map(p => p.lat)) - 0.01, lat1 = Math.max(...ps.map(p => p.lat)) + 0.01;
      const lng0 = Math.min(...ps.map(p => p.lng)) - 0.012, lng1 = Math.max(...ps.map(p => p.lng)) + 0.012;
      for (let la = lat0; la < lat1; la += dLat) for (let ln = lng0; ln < lng1; ln += dLng) {
        const st = stimaAt({ lat: la + dLat / 2, lng: ln + dLng / 2 });
        if (!st) continue;
        feats.push({ type: 'Feature', properties: { cls: st.cls.k, occ: Math.round(st.occ * 100), n: st.n },
          geometry: { type: 'Polygon', coordinates: [[[ln, la], [ln + dLng, la], [ln + dLng, la + dLat], [ln, la + dLat], [ln, la]]] } });
      }
    });
    return { type: 'FeatureCollection', features: feats };
  }
  function updateStima() {
    const src = map.getSource('stima');
    if (src) src.setData(stimaGeoJSON());
  }
  // Sezione della scheda per il punto toccato.
  // f = quadrato toccato sulla mappa: la scheda usa i suoi valori, così mappa e scheda dicono la stessa cosa.
  function stimaHtml(lngLat, f) {
    const c = cityAt(lngLat);
    if (!CITIES[c].live) return '';
    const st = f ? { occ: f.properties.occ / 100, n: f.properties.n, cls: STIMA_CLASS.find(x => x.k === f.properties.cls) } : stimaAt(lngLat);
    const head = '<h3 class="sec-title">' + icon('car', 18) + 'Sosta su strada qui</h3>';
    if (!st) return head + '<div class="tagrow"><span class="tag est">Stimato</span></div><p class="pay-note">Stima non disponibile: meno di ' + STIMA_MIN + ' parcheggi con posti liberi in diretta entro 1 km.</p>';
    return head + '<div class="tagrow"><span class="tag est">Stimato</span><span class="tag stima-' + st.cls.k + '">' + st.cls.txt + '</span></div>' +
      '<p class="pay-note">Entro 1 km ci sono ' + st.n + ' parcheggi in struttura con dato in diretta, pieni in media al ' + Math.round(st.occ * 100) + '%. Quando i garage vicini sono così ' +
      (st.cls.k === 'facile' ? 'liberi, di solito si trova posto anche in strada.' : st.cls.k === 'medio' ? 'occupati, in strada spesso serve girare un po\'.' : 'pieni, di solito anche la strada lo è.') + '</p>' +
      '<p class="note">È una stima basata sui parcheggi in struttura, non un conteggio dei posti in strada.</p>';
  }

  // Raggruppamento: i segnaposto a meno di 60 px uno dall'altro diventano una bolla con il numero di parcheggi.
  // Toccandola la mappa si avvicina. Sopra lo zoom 15 si vedono sempre tutti.
  let parksOn = recall('pf-layers', {}).parks !== false, CLUSTERS = [];
  function clusterize() {
    CLUSTERS.forEach(m => m.remove()); CLUSTERS = [];
    const show = new Array(PARKS.length).fill(parksOn);
    if (parksOn && map.getZoom() < 15) {
      const pts = PARKS.map(p => map.project([p.lng, p.lat]));
      const used = new Array(PARKS.length).fill(false);
      const w = map.getContainer().clientWidth, h = map.getContainer().clientHeight;
      for (let i = 0; i < PARKS.length; i++) {
        if (used[i] || i === selected) continue;
        const a = pts[i];
        if (a.x < -50 || a.y < -50 || a.x > w + 50 || a.y > h + 50) continue;
        const g = [i];
        for (let j = i + 1; j < PARKS.length; j++) {
          if (used[j] || j === selected) continue;
          if (Math.abs(pts[j].x - a.x) < 60 && Math.abs(pts[j].y - a.y) < 60) g.push(j);
        }
        if (g.length < 2) continue;
        g.forEach(k => { used[k] = true; show[k] = false; });
        const lng = g.reduce((s0, k) => s0 + PARKS[k].lng, 0) / g.length, lat = g.reduce((s0, k) => s0 + PARKS[k].lat, 0) / g.length;
        const live = g.filter(k => PARKS[k].liberi != null);
        const free = live.reduce((s0, k) => s0 + PARKS[k].liberi, 0);
        const el = document.createElement('button');
        el.type = 'button'; el.className = 'pk-cluster'; el.tabIndex = -1;
        el.innerHTML = '<b>' + g.length + '</b>' + (live.length ? '<small>' + (free > 9999 ? Math.round(free / 1000) + 'k' : free) + ' liberi</small>' : '<small>parcheggi</small>');
        el.setAttribute('aria-label', g.length + ' parcheggi' + (live.length ? ', ' + free + ' posti liberi in diretta' : '') + ': tocca per avvicinarti');
        el.addEventListener('click', ev => {
          ev.stopPropagation();
          const b = new maplibregl.LngLatBounds([PARKS[g[0]].lng, PARKS[g[0]].lat], [PARKS[g[0]].lng, PARKS[g[0]].lat]);
          g.forEach(k => b.extend([PARKS[k].lng, PARKS[k].lat]));
          map.fitBounds(b, { padding: padding(), maxZoom: Math.max(map.getZoom() + 2, 15), duration: dur(600), bearing: map.getBearing() });
        });
        CLUSTERS.push(new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(map));
      }
    }
    MARKERS.forEach((m, i) => { m.getElement().style.display = show[i] ? '' : 'none'; });
  }

  function select(i) {
    selected = i;
    MARKERS.forEach((m, j) => {
      m.getElement().firstChild.classList.toggle('sel', j === i);
      m.getElement().style.zIndex = j === i ? '3' : '';
    });
  }

  // ---------- Dati ----------
  function setLiveChip() {
    const c = $('live');
    const l = liveOf(city);
    const mi = !l, liveState = l ? l.state : 'none';
    const t = l && l.at ? fmtTime(l.at) : '';
    // Testo lungo su PC, corto sul telefono (così i quattro filtri stanno in una riga).
    c.classList.toggle('on', !mi && liveState === 'on');
    c.classList.toggle('stale', !mi && liveState === 'stale');
    const long = mi ? CITIES[city].nome + ' · capienza' : liveState === 'on' ? 'In diretta · ' + t : liveState === 'stale' ? 'Dato delle ' + t
      : liveState === 'loading' ? 'Collegamento…' : 'Diretta non disponibile';
    const short = mi ? CITIES[city].nome : liveState === 'on' ? t : liveState === 'stale' ? 'Vecchio ' + t
      : liveState === 'loading' ? 'Carico…' : 'Offline';
    c.querySelector('.long').textContent = long;
    c.querySelector('.short').textContent = short;
    c.title = long;
    c.parentElement.dispatchEvent(new Event('scroll')); // ricalcola la sfumatura: la larghezza del testo è cambiata
    // Il lettore di schermo annuncia solo i cambi di stato, non ogni nuovo orario ogni 2 minuti.
    const key = mi ? 'mi' : liveState;
    if (key !== lastAnnounced) {
      lastAnnounced = key;
      $('sr-status').textContent = mi ? long : liveState === 'on' ? 'Posti liberi in diretta' : liveState === 'loading' ? '' : long;
    }
  }
  let lastAnnounced = 'loading';
  const getJSON = async url => { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
  // Ogni lettore restituisce { at: Date, byId: { idParcheggio: postiLiberi } }.
  const PROVIDERS = {
    // Torino: 5T tramite il ponte Cloudflare (aggiunge l'intestazione CORS).
    '5t': async () => {
      const res = await fetch(LIVE_URL, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const xml = new DOMParser().parseFromString(await res.text(), 'application/xml');
      const byId = {};
      for (const el of xml.getElementsByTagName('PK_data')) {
        const free = el.getAttribute('Free');
        byId[el.getAttribute('ID')] = el.getAttribute('status') === '1' && free !== null ? parseInt(free, 10) : null;
      }
      return { at: new Date(xml.documentElement.getAttribute('end_time') || Date.now()), byId };
    },
    // Firenze: GeoJSON del Comune (Firenze Parcheggi); "aggiornamento" è nell'ora di Firenze, es. "04-12-2026 16:55".
    firenze: async () => {
      const j = await getJSON('https://datigis.comune.fi.it/resources/open-data/dati-in-tempo-reale-sui-posti-liberi-nei-parcheggi-di-firenze-posti-liberi/fipark_posti_liberi.geojson');
      const byId = {}; let at = null;
      j.features.forEach(f => {
        const p = f.properties; byId['fi-' + p.id] = Number.isFinite(p.posti_liberi) ? p.posti_liberi : null;
        const m = /(\d+)-(\d+)-(\d+) (\d+):(\d+)/.exec(p.aggiornamento || '');
        if (m) { const t = fromRome(+m[3], +m[2], +m[1], +m[4], +m[5]); if (!at || t > at) at = t; }
      });
      return { at, byId };
    },
    // Bologna: tre parcheggi con sbarre. Il campo "data" porta l'ora di Bologna anche se dichiara +00:00.
    bologna: async () => {
      const j = await getJSON('https://opendata.comune.bologna.it/api/explore/v2.1/catalog/datasets/disponibilita-parcheggi-vigente/records?limit=20');
      const byName = {}; let at = null;
      j.results.forEach(x => {
        byName[x.parcheggio] = x.posti_liberi;
        const m = /(\d+)-(\d+)-(\d+)T(\d+):(\d+)/.exec(x.data || '');
        if (m) { const t = fromRome(+m[1], +m[2], +m[3], +m[4], +m[5]); if (!at || t > at) at = t; }
      });
      const byId = {};
      PARKS.forEach(p => { if (p.city === 'bologna' && p.live && p.live in byName) byId[p.id] = byName[p.live]; });
      return { at, byId };
    },
    // Alto Adige: Open Data Hub (Bolzano, Merano, Bressanone, Brunico, Val Gardena), orari in UTC.
    odh: async () => {
      const j = await getJSON('https://mobility.api.opendatahub.com/v2/flat/ParkingStation/free/latest?limit=-1&select=scode,mvalue,mvalidtime&where=sactive.eq.true');
      const byId = {}; let at = null;
      j.data.forEach(x => {
        const t = new Date(x.mvalidtime.replace(' ', 'T').replace(/\.\d+/, '').replace('+0000', 'Z'));
        // Solo dati recenti: una stazione ferma da giorni non deve sembrare in diretta.
        if (Date.now() - t.getTime() < STALE_MS * 4) { byId['odh-' + x.scode] = x.mvalue; if (!at || t > at) at = t; }
      });
      return { at, byId };
    }
  };
  // Parcheggi che hanno un dato in diretta: Torino tutti (5T), Bologna solo i tre con sbarre, gli altri secondo la fonte.
  const hasLive = (p, src) => CITIES[p.city].live === src && (src !== 'bologna' || p.live);
  async function loadLive() {
    const prima = new Map(PARKS.filter(p => ALERT.has(p.id)).map(p => [p.id, level(p)]));
    const srcs = [...new Set(Object.values(CITIES).map(c => c.live).filter(Boolean))];
    await Promise.all(srcs.map(async src => {
      try {
        const r = await PROVIDERS[src]();
        PARKS.forEach(p => { if (hasLive(p, src)) p.liberi = p.id in r.byId ? r.byId[p.id] : null; });
        LIVE[src] = { at: r.at, state: r.at && Date.now() - r.at.getTime() <= STALE_MS ? 'on' : 'stale' };
      } catch (err) {
        PARKS.forEach(p => { if (hasLive(p, src)) p.liberi = null; });
        LIVE[src] = { at: null, state: 'error' };
      }
    }));
    setLiveChip(); renderMarkers(); clusterize(); updateStima();
    checkAlerts(prima);
    if (view === 'list') renderList(true);
    else if (view === 'park') renderPark(selected, true);
    if (DRIVE) renderDrive(true);
  }

  async function loadLayers() {
    const [blu, ztl] = await Promise.all([
      fetch('data/zone_blu.geojson').then(r => r.json()),
      fetch('data/ztl.geojson').then(r => r.json())
    ]);
    map.addSource('blu', { type: 'geojson', data: blu });
    // Nel tema scuro blu e rosso più chiari, altrimenti spariscono sul fondo.
    const BLU = dark ? '#60a5fa' : '#2563eb', ROSSO = dark ? '#f87171' : '#dc2626';
    // Stima della sosta su strada: sotto le zone, colori tenui.
    map.addSource('stima', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'stima-fill', type: 'fill', source: 'stima', paint: {
      'fill-color': ['match', ['get', 'cls'], 'facile', '#16a34a', 'medio', '#f59e0b', '#dc2626'],
      'fill-opacity': ['interpolate', ['linear'], ['zoom'], 11, dark ? 0.24 : 0.18, 16, dark ? 0.14 : 0.1] } });
    map.addLayer({ id: 'blu-fill', type: 'fill', source: 'blu', paint: { 'fill-color': BLU, 'fill-opacity': dark ? 0.12 : 0.07 } });
    map.addLayer({ id: 'blu-line', type: 'line', source: 'blu', paint: { 'line-color': BLU, 'line-width': 1.5, 'line-opacity': dark ? 0.8 : 0.7 } });
    map.addSource('ztl', { type: 'geojson', data: ztl });
    map.addLayer({ id: 'ztl-fill', type: 'fill', source: 'ztl', paint: { 'fill-color': ROSSO, 'fill-opacity': dark ? 0.07 : 0.05 } });
    map.addLayer({ id: 'ztl-line', type: 'line', source: 'ztl', paint: { 'line-color': ROSSO, 'line-width': 2.5, 'line-dasharray': [2, 1.5] } });
    // Milano: ambiti della sosta (blu) e ZTL / Area C / aree pedonali (rosso). L'Area B copre quasi tutta la città:
    // solo un bordo puntinato, ma toccando la mappa compare nella scheda.
    const [bluMi, ztlMi] = await Promise.all([
      fetch('data/milano/zone_sosta.geojson').then(r => r.json()),
      fetch('data/milano/ztl.geojson').then(r => r.json())
    ]);
    map.addSource('blu-mi', { type: 'geojson', data: bluMi });
    map.addLayer({ id: 'blu-mi-fill', type: 'fill', source: 'blu-mi', paint: { 'fill-color': BLU, 'fill-opacity': dark ? 0.1 : 0.05 } }, 'ztl-fill');
    map.addLayer({ id: 'blu-mi-line', type: 'line', source: 'blu-mi', paint: { 'line-color': BLU, 'line-width': 1.2, 'line-opacity': dark ? 0.7 : 0.6 } }, 'ztl-fill');
    map.addSource('ztl-mi', { type: 'geojson', data: ztlMi });
    map.addLayer({ id: 'ztl-mi-fill', type: 'fill', source: 'ztl-mi', paint: { 'fill-color': ROSSO,
      'fill-opacity': ['match', ['get', 'tipo'], 'AREA_B', 0, 'AREA_C', dark ? 0.05 : 0.035, 'AP', dark ? 0.22 : 0.16, dark ? 0.1 : 0.07] } });
    // Il tratteggio non può cambiare per area in MapLibre: due livelli, tratteggiato (ZTL, Area C, pedonali) e puntinato (Area B).
    // Aree pedonali solo riempite (sono 110 strade e piazze: col bordo coprirebbero il perimetro dell'Area C).
    map.addLayer({ id: 'ztl-mi-line', type: 'line', source: 'ztl-mi', filter: ['in', ['get', 'tipo'], ['literal', ['AREA_C', 'ZTL']]],
      paint: { 'line-color': ROSSO, 'line-width': ['match', ['get', 'tipo'], 'AREA_C', 2.5, 1.5], 'line-dasharray': [2, 1.5] } });
    // Bologna: ZTL del centro storico, area T e zone pedonali.
    const ztlBo = await fetch('data/bologna/ztl.geojson').then(r => r.json()).catch(() => null);
    if (ztlBo) {
      map.addSource('ztl-bo', { type: 'geojson', data: ztlBo });
      map.addLayer({ id: 'ztl-bo-fill', type: 'fill', source: 'ztl-bo', filter: ['!=', ['get', 'tipo'], 'BORDO'], paint: { 'fill-color': ROSSO,
        'fill-opacity': ['match', ['get', 'tipo'], 'ZTL', dark ? 0.07 : 0.05, dark ? 0.22 : 0.16] } });
      map.addLayer({ id: 'ztl-bo-line', type: 'line', source: 'ztl-bo', filter: ['in', ['get', 'tipo'], ['literal', ['BORDO', 'T']]],
        paint: { 'line-color': ROSSO, 'line-width': ['match', ['get', 'tipo'], 'BORDO', 2.5, 1.5], 'line-dasharray': [2, 1.5] } });
    }
    map.addSource('osm', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'osm-pt', type: 'circle', source: 'osm', minzoom: 11, filter: NO_OSM, paint: {
      'circle-color': ['case', ['in', 'ricarica', ['get', 'k']], '#7c3aed', ['in', 'moto', ['get', 'k']], '#ea580c', ['in', 'camper', ['get', 'k']], '#92400e',
        ['in', 'disabili', ['get', 'k']], '#1d4ed8', '#0d9488'],
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 3, 16, 7.5], 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });
    map.addLayer({ id: 'ztl-mi-bline', type: 'line', source: 'ztl-mi', filter: ['==', ['get', 'tipo'], 'AREA_B'],
      paint: { 'line-color': ROSSO, 'line-width': 1.8, 'line-dasharray': [0.6, 2], 'line-opacity': 0.8 } });
    // Traffico di Torino: velocità dei sensori 5T (rosso = coda, arancio = rallentato, verde = scorrevole).
    map.addSource('traffico', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'traffico-pt', type: 'circle', source: 'traffico', minzoom: 10, paint: {
      'circle-color': ['step', ['get', 'v'], '#dc2626', 20, '#f59e0b', 35, '#16a34a'],
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 4, 16, 9],
      'circle-stroke-color': dark ? '#0f172a' : '#fff', 'circle-stroke-width': 2 } });
    // Varchi ZTL (telecamere): rossi se la zona è attiva ora, grigi se spenta. I 149 dell'Area B solo da vicino.
    VARCHI = await fetch('data/varchi.geojson').then(r => r.json()).catch(() => null);
    if (VARCHI) {
      const fadeB = ['interpolate', ['linear'], ['zoom'], 13, ['case', ['==', ['get', 'z'], 'B'], 0, 1], 14, 1];
      map.addSource('varchi', { type: 'geojson', data: varchiData() });
      map.addLayer({ id: 'varchi-pt', type: 'circle', source: 'varchi', minzoom: 12, paint: {
        'circle-color': ['case', ['get', 'on'], ROSSO, dark ? '#64748b' : '#94a3b8'],
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 3.5, 16, 7],
        'circle-stroke-color': dark ? '#0f172a' : '#fff', 'circle-stroke-width': 2,
        'circle-opacity': fadeB, 'circle-stroke-opacity': fadeB } });
    }
  }

  // ---------- Ricerca e posizione ----------
  function setDest(lat, lng) {
    if (destMarker) destMarker.remove();
    const el = document.createElement('div'); el.className = 'dest';
    destMarker = new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(map);
  }
  function showNear(o) {
    origin = o;
    setDest(o.lat, o.lng);
    renderList();
    if (isMobile()) setSnap('half');
    const near = PARKS.map(p => ({ p, d: distance(o, p) })).sort((a, b) => a.d - b.d).slice(0, 3);
    focus([[o.lng, o.lat], ...near.map(x => [x.p.lng, x.p.lat])]);
  }
  // Cerca nella città scritta nella ricerca ("..., Milano") o, se manca, in quella attiva.
  async function geocode(q) {
    const c = /milano/i.test(q) ? 'milano' : /torino/i.test(q) ? 'torino' : city;
    const query = new RegExp(CITIES[c].nome, 'i').test(q) ? q : q + ', ' + CITIES[c].nome;
    const url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=it&accept-language=it' +
      '&viewbox=' + CITIES[c].viewbox + '&bounded=1&q=' + encodeURIComponent(query);
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const j = await res.json();
    return j.length ? { lat: parseFloat(j[0].lat), lng: parseFloat(j[0].lon) } : null;
  }
  $('search').addEventListener('submit', async e => {
    e.preventDefault();
    const q = $('q').value.trim();
    if (!q) return;
    $('q').blur();
    try {
      const pos = await geocode(q);
      if (!pos) { toast('Indirizzo non trovato a ' + CITIES[/milano/i.test(q) ? 'milano' : /torino/i.test(q) ? 'torino' : city].nome + '. Prova con via e numero civico, o aggiungi la città.'); return; }
      remember({ ...pos, label: q });
      showNear({ ...pos, label: q, kind: 'search' });
    } catch (err) { toast('Ricerca non riuscita. Controlla la connessione e riprova.'); }
  });

  // ---------- Suggerimenti di ricerca ----------
  // Mentre scrivi: i parcheggi della città con quel nome, le ricerche recenti e gli indirizzi di Photon
  // (OpenStreetMap, fatto apposta per l'autocompletamento: Nominatim non lo permette). Le recenti restano sul telefono.
  let RECENT = recall('pf-recent', []);
  let SG = [], sgAct = -1, sgTitle = '', sgCtl = null, sgTimer = null;
  const bboxOf = c => { const v = CITIES[c].viewbox.split(',').map(Number); return [Math.min(v[0], v[2]), Math.min(v[1], v[3]), Math.max(v[0], v[2]), Math.max(v[1], v[3])].join(','); };
  function remember(r) {
    RECENT = [{ label: r.label, lat: r.lat, lng: r.lng }, ...RECENT.filter(x => x.label.toLowerCase() !== r.label.toLowerCase())].slice(0, 6);
    store('pf-recent', RECENT);
  }
  function drawSugg() {
    const ul = $('sugg'), q = $('q');
    q.setAttribute('aria-expanded', String(SG.length > 0));
    if (!SG.length) { ul.hidden = true; ul.innerHTML = ''; q.removeAttribute('aria-activedescendant'); return; }
    ul.innerHTML = (sgTitle ? '<li class="sg-head" role="presentation">' + sgTitle + '</li>' : '') + SG.map((x, i) =>
      '<li role="option" id="sg-' + i + '" class="sg' + (x.kind === 'clear' ? ' sg-clear' : '') + '" aria-selected="' + (i === sgAct) + '" data-sg="' + i + '">' + icon(x.ico, 18) +
      '<span><b>' + esc(x.label) + '</b>' + (x.sub ? '<small>' + esc(x.sub) + '</small>' : '') + '</span></li>').join('');
    ul.hidden = false;
    if (sgAct >= 0) { q.setAttribute('aria-activedescendant', 'sg-' + sgAct); $('sg-' + sgAct).scrollIntoView({ block: 'nearest' }); }
    else q.removeAttribute('aria-activedescendant');
  }
  function closeSugg() { clearTimeout(sgTimer); if (sgCtl) sgCtl.abort(); SG = []; sgAct = -1; drawSugg(); }
  function suggest() {
    const q = $('q').value.trim();
    clearTimeout(sgTimer); if (sgCtl) sgCtl.abort();
    sgAct = -1;
    if (!q) {
      SG = RECENT.map(r => ({ kind: 'recent', ico: 'clock', label: r.label, lat: r.lat, lng: r.lng }));
      if (SG.length) SG.push({ kind: 'clear', ico: 'x', label: 'Cancella le ricerche recenti' });
      sgTitle = SG.length ? 'Ricerche recenti' : '';
      return drawSugg();
    }
    sgTitle = '';
    const low = q.toLowerCase();
    SG = [
      ...PARKS.map((p, i) => ({ p, i })).filter(x => x.p.city === city && x.p.nome.toLowerCase().includes(low)).slice(0, 3)
        .map(x => ({ kind: 'park', ico: 'car', label: x.p.nome, sub: 'Parcheggio · ' + CITIES[city].nome, i: x.i })),
      ...RECENT.filter(r => r.label.toLowerCase().includes(low)).slice(0, 2).map(r => ({ kind: 'recent', ico: 'clock', label: r.label, sub: 'Ricerca recente', lat: r.lat, lng: r.lng }))
    ];
    drawSugg();
    if (q.length < 3) return;
    sgTimer = setTimeout(async () => {
      const c = /milano/i.test(q) ? 'milano' : /torino/i.test(q) ? 'torino' : city;
      const ctl = sgCtl = new AbortController();
      try {
        const res = await fetch('https://photon.komoot.io/api/?limit=6&q=' + encodeURIComponent(q) + '&bbox=' + bboxOf(c) +
          '&lat=' + CITIES[c].center[1] + '&lon=' + CITIES[c].center[0], { signal: ctl.signal });
        const j = await res.json();
        if (ctl !== sgCtl || $('q').value.trim() !== q) return;
        const key = x => (x.label + '|' + (x.sub || '')).toLowerCase();
        const seen = new Set(SG.map(key));
        const addr = (j.features || []).map(f => {
          const pr = f.properties || {}, [lng, lat] = f.geometry.coordinates;
          const via = [pr.street, pr.housenumber].filter(Boolean).join(' ');
          const label = pr.name || via;
          const sub = [...new Set([pr.name ? via : '', pr.district || pr.locality, pr.city || pr.county].filter(Boolean))].join(', ');
          return label ? { kind: 'addr', ico: 'pin', label, sub, lat, lng, qui: pr.city === CITIES[c].nome } : null;
        }).filter(x => x && !seen.has(key(x)) && seen.add(key(x)))
          .sort((a, b) => b.qui - a.qui);  // prima gli indirizzi dentro la città, poi i comuni intorno
        SG = [...SG, ...addr].slice(0, 8);
        drawSugg();
      } catch (e) { /* senza rete restano parcheggi e recenti; Invio usa comunque la ricerca normale */ }
    }, 250);
  }
  function pickSugg(i) {
    const x = SG[i];
    if (!x) return;
    closeSugg();
    if (x.kind === 'clear') { RECENT = []; store('pf-recent'); toast('Ricerche recenti cancellate.'); return; }
    $('q').value = x.label; $('clear').hidden = false; $('q').blur();
    if (x.kind === 'park') { renderPark(x.i); focus([[PARKS[x.i].lng, PARKS[x.i].lat]]); if (isMobile()) setSnap('half'); return; }
    remember(x);
    showNear({ lat: x.lat, lng: x.lng, label: x.label, kind: 'search' });
  }
  $('q').addEventListener('focus', suggest);
  let sgPress = false;  // dito appoggiato su un suggerimento: non chiudere la lista perché la tastiera si abbassa
  $('q').addEventListener('blur', () => setTimeout(() => { if (!sgPress && document.activeElement !== $('q')) closeSugg(); }, 150));
  // Frecce su e giù tra i suggerimenti (si torna alla casella dopo l'ultimo), Invio sceglie, Esc chiude.
  $('q').addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeSugg(); return; }
    if (!SG.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); sgAct = sgAct === SG.length - 1 ? -1 : sgAct + 1; drawSugg(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sgAct = sgAct === -1 ? SG.length - 1 : sgAct - 1; drawSugg(); }
    else if (e.key === 'Enter' && sgAct >= 0) { e.preventDefault(); pickSugg(sgAct); }
  });
  // Il tocco su un suggerimento non deve togliere il fuoco alla casella prima del click.
  $('sugg').addEventListener('pointerdown', e => { sgPress = true; e.preventDefault(); });
  $('sugg').addEventListener('pointercancel', () => { sgPress = false; });
  $('sugg').addEventListener('click', e => { sgPress = false; const li = e.target.closest('[data-sg]'); if (li) pickSugg(+li.dataset.sg); });
  $('search').addEventListener('submit', () => closeSugg(), true);
  $('q').addEventListener('input', () => { $('clear').hidden = !$('q').value; suggest(); });
  $('clear').addEventListener('click', () => {
    $('q').value = ''; $('clear').hidden = true;
    origin = null; if (destMarker) { destMarker.remove(); destMarker = null; }
    backToList();
  });
  $('locate').addEventListener('click', () => {
    if (!navigator.geolocation) { toast('Posizione non disponibile su questo dispositivo.'); return; }
    $('locate').classList.add('active');
    navigator.geolocation.getCurrentPosition(
      pos => showNear({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: 'te', kind: 'me' }),
      () => { $('locate').classList.remove('active'); toast('Non riesco a trovare la posizione: consenti l\'accesso nelle impostazioni.'); },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  });
  $('info').addEventListener('click', () => renderInfo());
  $('live').addEventListener('click', () => renderInfo(true));
  $('car').addEventListener('click', renderCar);

  // ---------- Livelli della mappa ----------
  // Servizi da OpenStreetMap (dati inseriti da volontari, © OpenStreetMap ODbL): caricati solo quando si accendono.
  const OSM_KINDS = {
    gratuito: { nome: 'Parcheggi gratuiti', uno: 'Parcheggio gratuito', col: '#0d9488' },
    disabili: { nome: 'Posti per disabili', uno: 'Posto per disabili', col: '#1d4ed8' },
    ricarica: { nome: 'Ricariche elettriche', uno: 'Ricarica elettrica', col: '#7c3aed' },
    moto: { nome: 'Parcheggi moto', uno: 'Parcheggio moto', col: '#ea580c' },
    camper: { nome: 'Aree camper', uno: 'Area camper', col: '#92400e' }
  };
  // Valori di OpenStreetMap (in inglese) tradotti per la scheda.
  const OSM_ACCESS = { yes: 'Pubblico', public: 'Pubblico', permissive: 'Aperto al pubblico', customers: 'Solo clienti', destination: 'Solo per chi va lì',
    private: 'Privato', no: 'Vietato', permit: 'Con permesso', residents: 'Solo residenti', designated: 'Riservato' };
  const OSM_YESNO = { yes: 'Sì', no: 'No' };
  const LAYER_DEF = [
    { k: 'parks', nome: 'Parcheggi in struttura', sw: 'var(--ok)' },
    { k: 'blu', nome: 'Zone blu e sosta su strada', sw: 'var(--blu)', note: 'Torino e Milano' },
    { k: 'ztl', nome: 'ZTL e aree pedonali', sw: 'var(--ztl)', note: 'Torino, Milano (con Area B e C) e Bologna' },
    { k: 'varchi', nome: 'Varchi ZTL (telecamere)', sw: 'var(--ztl)', note: 'Rosso = attivo ora · Torino, Area C e B di Milano' },
    { k: 'traffico', nome: 'Traffico in diretta', sw: 'linear-gradient(90deg,#16a34a 33%,#f59e0b 33% 66%,#dc2626 66%)', note: 'Torino · sensori 5T sulle strade principali' },
    { k: 'stima', nome: 'Stima della sosta su strada', sw: 'linear-gradient(90deg,#16a34a 33%,#f59e0b 33% 66%,#dc2626 66%)', note: 'Città con dati in diretta' },
    ...Object.entries(OSM_KINDS).map(([k, v]) => ({ k: 'osm-' + k, nome: v.nome, sw: v.col, note: 'OpenStreetMap', osm: true }))
  ];
  const LAYERS = Object.assign({ parks: true, blu: true, ztl: true, stima: true, varchi: true }, recall('pf-layers', {}));
  // Varchi: lo stato "attivo ora" si ricalcola ogni minuto con l'ora italiana (festivi come la domenica).
  let VARCHI = null;
  function varchiData() {
    const now = { torino: romeNow('torino'), milano: romeNow('milano') };
    return { type: 'FeatureCollection', features: VARCHI.features.map(f => {
      const n = now[VARCHI_ZONA[f.properties.z].citta];
      return { ...f, properties: { ...f.properties, on: varcoActive(f.properties.z, n.d, n.m) } };
    }) };
  }
  setInterval(() => { if (VARCHI && map.getSource('varchi')) map.getSource('varchi').setData(varchiData()); }, 60000);
  // Traffico: scaricato solo con il livello acceso, poi ogni 2 minuti (come il dato di 5T).
  let trafficAt = null, trafficTimer = null;
  async function loadTraffic() {
    if (!map.getSource('traffico') || document.visibilityState !== 'visible') return;
    try {
      const r = await fetch(TRAFFIC_URL);
      if (!r.ok) return;
      const j = await r.json();
      trafficAt = j.at ? new Date(j.at) : null;
      map.getSource('traffico').setData({ type: 'FeatureCollection', features: j.s.map(([lat, lng, v, n]) =>
        ({ type: 'Feature', properties: { v, n }, geometry: { type: 'Point', coordinates: [lng, lat] } })) });
    } catch (e) { /* senza traffico la mappa funziona lo stesso */ }
  }
  let osmLoaded = false;
  const NO_OSM = ['==', ['get', 'k'], '-']; // filtro che non mostra nessun punto (espressione, non il vecchio formato)
  async function loadOsm() {
    if (osmLoaded || !map.getSource('osm')) return;
    osmLoaded = true;
    const all = await Promise.all(Object.keys(CITIES).map(c => fetch('data/' + c + '/osm.json').then(r => r.ok ? r.json() : null).catch(() => null)));
    map.getSource('osm').setData({ type: 'FeatureCollection', features: all.filter(Boolean).flatMap(x => x.features) });
  }
  function updateOsmFilter() {
    if (!map.getLayer('osm-pt')) return;
    const on = Object.keys(OSM_KINDS).filter(k => LAYERS['osm-' + k]);
    map.setFilter('osm-pt', on.length ? ['any', ...on.map(k => ['in', k, ['get', 'k']])] : NO_OSM);
  }
  function applyLayer(key) {
    const on = !!LAYERS[key];
    document.querySelectorAll('.chip[data-layer="' + key + '"]').forEach(b => b.setAttribute('aria-pressed', String(on)));
    if (key === 'parks') { parksOn = on; clusterize(); return; }
    if (key.startsWith('osm-')) { if (on) loadOsm(); updateOsmFilter(); return; }
    if (key === 'traffico') {
      clearInterval(trafficTimer); trafficTimer = null;
      if (on) { loadTraffic(); trafficTimer = setInterval(loadTraffic, 120000); }
    }
    [key + '-fill', key + '-line', key + '-mi-fill', key + '-mi-line', key + '-mi-bline', key + '-bo-fill', key + '-bo-line', key + '-pt'].forEach(id => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'));
  }
  function setLayer(key, on) { LAYERS[key] = on; store('pf-layers', LAYERS); applyLayer(key); }
  document.querySelectorAll('.chip[data-layer]').forEach(btn => btn.addEventListener('click', () => setLayer(btn.dataset.layer, !LAYERS[btn.dataset.layer])));

  // Pannello "Livelli": tutti gli interruttori, compresi quelli che non stanno nella fila di pulsanti.
  function renderLayers() {
    view = 'layers'; select(-1);
    $('sheet-head').innerHTML = headHtml('Livelli della mappa', '', true);
    $('sheet-body').scrollTop = 0;
    $('sheet-body').innerHTML = '<div class="detail"><ul class="layer-list">' + LAYER_DEF.map(l =>
      '<li><button type="button" class="layer-row" role="switch" data-layer-row="' + l.k + '" aria-checked="' + !!LAYERS[l.k] + '">' +
      '<i class="sw" style="background:' + l.sw + '" aria-hidden="true"></i><span><b>' + l.nome + '</b>' + (l.note ? '<small>' + l.note + '</small>' : '') + '</span>' +
      '<span class="switch" aria-hidden="true"></span></button></li>').join('') + '</ul>' +
      '<p class="note">I livelli da OpenStreetMap sono inseriti da volontari: utili, ma possono essere incompleti o non aggiornati. Dati © OpenStreetMap (ODbL).</p></div>';
    if (isMobile()) setSnap('full');
  }
  $('layers').addEventListener('click', renderLayers);

  // Scheda di un varco ZTL.
  function renderVarco(f) {
    view = 'zone'; select(-1);
    const p = f.properties, z = VARCHI_ZONA[p.z];
    const now = romeNow(z.citta), on = varcoActive(p.z, now.d, now.m);
    const what = p.z === 'TO' ? 'Chi entra quando il varco è attivo, senza permesso, riceve la multa.'
      : p.z === 'C' ? 'Quando è attiva serve il ticket di Area C (7,50 € al giorno, su MyAreaC): senza ticket arriva la multa.'
      : 'Quando è attiva non possono entrare i veicoli più inquinanti; per gli altri non si paga.';
    $('sheet-head').innerHTML = headHtml('Varco ' + esc(p.n), '', true);
    $('sheet-body').scrollTop = 0;
    $('sheet-body').innerHTML = '<div class="detail"><div class="tagrow">' +
      (on ? '<span class="tag on">Varco attivo ora</span>' : '<span class="tag off">Varco spento ora</span>') + '<span class="tag inf">Informativo</span></div>' +
      '<dl class="facts"><div><dt>Zona</dt><dd>' + z.nome + '</dd></div><div><dt>Attivo</dt><dd>' + z.quando + '<br><small style="font-weight:400;color:var(--ink-3)">non sabato e festivi</small></dd></div></dl>' +
      '<p class="pay-note">' + what + '</p>' +
      '<p class="note">"Ora" considera festivi nazionali e patrono.' + holNote(now) + ' ' + esc(SRC_VARCHI) + '.</p></div>';
    if (isMobile()) setSnap('half');
  }

  // Scheda di un sensore di traffico (Torino).
  function renderTraffico(f) {
    view = 'zone'; select(-1);
    const { v, n } = f.properties;
    const st = v < 20 ? '<span class="tag on">Coda o forte rallentamento</span>' : v < 35 ? '<span class="tag inf">Traffico rallentato</span>' : '<span class="tag off">Scorrevole</span>';
    $('sheet-head').innerHTML = headHtml(esc(n || 'Sensore di traffico'), '', true);
    $('sheet-body').scrollTop = 0;
    $('sheet-body').innerHTML = '<div class="detail"><div class="tagrow">' + st + (trafficAt && Date.now() - trafficAt < 20 * 60000 ? '<span class="tag inf">In diretta</span>' : '<span class="tag inf">Dato non aggiornato</span>') + '</div>' +
      '<dl class="facts"><div><dt>Velocità media</dt><dd>' + v + ' km/h</dd></div>' +
      (trafficAt ? '<div><dt>Rilevato</dt><dd>' + ago(trafficAt) + ' · ' + fmtTime(trafficAt) + '</dd></div>' : '') + '</dl>' +
      '<p class="note">Velocità media dei veicoli negli ultimi 5 minuti in quel punto, in una direzione. I sensori sono sulle strade principali: ' +
      'non dicono quanto è trafficata una via laterale. ' + esc(SRC_TRAFFICO) + '.</p></div>';
    if (isMobile()) setSnap('half');
  }

  // Scheda di un punto OpenStreetMap (parcheggio gratuito, posto disabili, ricarica, moto, camper).
  function renderOsm(f) {
    view = 'zone'; select(-1);
    const p = f.properties, kinds = p.k.split(',');
    const [lng, lat] = f.geometry.coordinates;
    const title = p.name || OSM_KINDS[kinds[0]].uno;
    const facts = [['Tipo', kinds.map(k => OSM_KINDS[k].nome).join(', ')]];
    if (p.capacity) facts.push(['Posti', esc(p.capacity)]);
    if (p['capacity:disabled'] && p['capacity:disabled'] !== 'yes') facts.push(['Posti per disabili', esc(p['capacity:disabled'])]);
    if (p.operator || p.network) facts.push(['Gestore', esc(p.operator || p.network)]);
    if (p.opening_hours) facts.push(['Orari', esc(p.opening_hours)]);
    if (p.maxstay) facts.push(['Sosta massima', esc(p.maxstay)]);
    const prese = [['socket:type2', 'Tipo 2'], ['socket:type2_combo', 'CCS'], ['socket:chademo', 'CHAdeMO'], ['socket:schuko', 'Schuko']].filter(x => p[x[0]]).map(x => x[1] + ' (' + p[x[0]] + ')');
    if (prese.length) facts.push(['Prese', prese.join(', ')]);
    if (p.charge) facts.push(['Costo', esc(p.charge)]);
    if (p.fee) facts.push(['A pagamento', OSM_YESNO[p.fee] || esc(p.fee)]);
    if (p.access) facts.push(['Accesso', OSM_ACCESS[p.access] || esc(p.access)]);
    if (p.covered) facts.push(['Coperto', OSM_YESNO[p.covered] || esc(p.covered)]);
    $('sheet-head').innerHTML = headHtml(esc(title), '', true);
    $('sheet-body').scrollTop = 0;
    $('sheet-body').innerHTML = '<div class="detail"><div class="tagrow"><span class="tag inf">Informativo · OpenStreetMap</span></div>' +
      '<dl class="facts">' + facts.map(x => '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>').join('') + '</dl>' + navButtons(lat, lng) +
      '<p class="note">Dati © <a href="https://www.openstreetmap.org/' + ({ n: 'node', w: 'way', r: 'relation' })[p.osm[0]] + '/' + p.osm.slice(1) + '" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL), inseriti da volontari: verifica i cartelli sul posto.</p></div>';
    if (isMobile()) setSnap('half');
  }

  sheet.addEventListener('click', e => { const r = e.target.closest('[data-layer-row]'); if (r) { setLayer(r.dataset.layerRow, !LAYERS[r.dataset.layerRow]); r.setAttribute('aria-checked', String(!!LAYERS[r.dataset.layerRow])); } });
  // Scelta della città dal menu
  sheet.addEventListener('change', e => {
    if (e.target.id === 'city-select') goCity(e.target.value);
    if (e.target.id === 'car-until') {
      const v = e.target.value;
      if (!v) return;
      if (v === 'time') { $('car-time-wrap').hidden = false; $('car-time').focus(); return; }
      setCarUntil(v === 'none' ? null : Date.now() + v * 60000);
      // Il permesso per le notifiche si chiede solo qui, dopo un gesto dell'utente.
      if (v !== 'none' && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
    }
    if (e.target.id === 'car-time' && e.target.value) {
      const [h, mi] = e.target.value.split(':').map(Number);
      const n = romeNow(); let t = fromRome(n.y, n.mo, n.day, h, mi).getTime();
      if (t < Date.now()) t += 86400000; // orario già passato: domani
      setCarUntil(t);
    }
  });
  sheet.addEventListener('input', e => {
    if (e.target.id === 'car-note') { const c = loadCar(); if (c) { c.note = e.target.value; try { localStorage.setItem(CAR_KEY, JSON.stringify(c)); } catch (er) { /* */ } } }
  });
  // ---------- Avvisi sui preferiti ----------
  // Quando un preferito passa da "posti" a "quasi pieno" o "pieno": messaggio, vibrazione e, se permesso, notifica.
  // Funziona mentre l'app è aperta o da poco in sottofondo: non c'è un server che manda notifiche al telefono.
  let ALERT = new Set(recall('pf-alert', []));
  function alertHtml(p) {
    if (!isFav(p) || p.liberi == null) return '';
    const on = ALERT.has(p.id);
    return '<button type="button" class="btn sec alert-btn" data-act="alert" aria-pressed="' + on + '">' + icon('bell', 18) +
      (on ? 'Ti avviso se si riempie' : 'Avvisami se si riempie') + '</button>';
  }
  function toggleAlert(p) {
    ALERT.has(p.id) ? ALERT.delete(p.id) : ALERT.add(p.id);
    store('pf-alert', [...ALERT]);
    if (ALERT.has(p.id)) {
      toast('Ti avviso quando ' + p.nome + ' si riempie, finché l\'app resta aperta.');
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
    } else toast('Avviso tolto per ' + p.nome + '.');
  }
  function checkAlerts(prima) {
    PARKS.forEach(p => {
      const a = prima.get(p.id), b = level(p);
      if (!a || a === b || !['ok', 'quasi'].includes(a) || !['quasi', 'pieno'].includes(b) || (a === 'quasi' && b === 'quasi')) return;
      const msg = b === 'pieno' ? p.nome + ' è pieno.' : p.nome + ' si sta riempiendo: ' + posti(p.liberi) + '.';
      toast(msg);
      if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
      if (DRIVE && DRIVE.voce) say(msg);
      if (document.visibilityState !== 'visible' && 'Notification' in window && Notification.permission === 'granted')
        navigator.serviceWorker.ready.then(r => r.showNotification('ParkFinder', { body: msg, tag: 'pf-' + p.id })).catch(() => {});
    });
  }

  // ---------- Modalità guida ----------
  // Da guardare di sfuggita (meglio se la usa chi siede accanto): i 3 parcheggi più vicini non pieni, numeri grandi,
  // un tasto per navigare. Vicino alla meta cercata, altrimenti vicino a te. Voce italiana a richiesta, schermo acceso.
  let DRIVE = null;   // { watch, lock, voce, pos, primo }
  function driveOrigin() {
    if (origin && origin.kind === 'search') return origin;
    if (DRIVE && DRIVE.pos) return DRIVE.pos;
    if (origin) return origin;
    const c = visibleCenter(); return { lat: c.lat, lng: c.lng, kind: 'center' };
  }
  function driveList() {
    const o = driveOrigin(), c = cityAt(o);
    return PARKS.filter(p => p.city === c && p.liberi !== 0).map(p => ({ p, d: distance(o, p) })).sort((a, b) => a.d - b.d).slice(0, 3);
  }
  const spokenDist = d => d < 1000 ? Math.max(50, Math.round(d / 50) * 50) + ' metri' : (d / 1000).toFixed(1).replace('.', ',') + ' chilometri';
  const spokenPark = x => x.p.nome + ': ' + (x.p.liberi == null ? 'nessun dato in diretta' : x.p.liberi === 1 ? 'un posto libero' : x.p.liberi + ' posti liberi') + ', a ' + spokenDist(x.d);
  function say(text) {
    if (!('speechSynthesis' in window)) { toast('La voce non è disponibile su questo dispositivo.'); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'it-IT';
    const v = speechSynthesis.getVoices().find(x => /^it/i.test(x.lang));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }
  function renderDrive(update) {
    if (!DRIVE) return;
    const o = driveOrigin(), items = driveList();
    const where = o.kind === 'search' ? 'Vicino a ' + esc(o.label) : o.kind === 'me' ? 'Vicino a te' : 'Vicino al centro della mappa';
    $('drive').innerHTML = '<div class="drive-top"><h2 id="drive-title">' + where + '</h2>' +
      '<button type="button" class="drive-x" data-drive="exit">Esci</button></div>' +
      (items.length ? '<ol class="drive-list">' + items.map(x => {
        const lv = level(x.p), col = { ok: 'ok', quasi: 'quasi', pieno: 'pieno' }[lv] || 'nd', u = navUrls(x.p.lat, x.p.lng);
        return '<li class="drive-item"><span class="drive-num" style="color:var(--' + col + '-text)">' + (x.p.liberi == null ? 'P' : x.p.liberi) + '</span>' +
          '<span class="drive-txt"><b>' + esc(x.p.nome) + '</b><span>' + (x.p.liberi == null ? capienza(x.p) + ', senza dato in diretta'
            : (x.p.liberi === 1 ? 'posto libero' : 'posti liberi') + (lv === 'vecchio' ? ' (dato vecchio)' : '')) + ' · ' + fmtDist(x.d) + '</span></span>' +
          '<a class="drive-go" href="' + (isIOS ? u.apple : u.gmaps) + '" target="_blank" rel="noopener" aria-label="Naviga verso ' + esc(x.p.nome) + '">' + icon('nav', 30) + '</a></li>';
      }).join('') + '</ol>' : '<p class="drive-empty">Nessun parcheggio con posti qui vicino.</p>') +
      '<div class="drive-bar"><button type="button" class="drive-btn" data-drive="speak">' + icon('voice', 24) + 'Leggi</button>' +
      '<button type="button" class="drive-btn" data-drive="voce" aria-pressed="' + DRIVE.voce + '">' + icon('bell', 24) + 'Avvisi a voce</button></div>' +
      '<p class="drive-note">' + liveSummary() + '. Alla guida non toccare il telefono: lo usi chi è con te, oppure fermati.</p>';
    // Avvisi a voce: quando cambia il parcheggio più vicino o il suo livello (posti → quasi pieno).
    const primo = items[0] ? items[0].p.id + ':' + level(items[0].p) : '';
    if (update && DRIVE.voce && primo !== DRIVE.primo && items[0]) say(spokenPark(items[0]));
    DRIVE.primo = primo;
  }
  async function keepAwake() {
    try { if (DRIVE && 'wakeLock' in navigator && document.visibilityState === 'visible') DRIVE.lock = await navigator.wakeLock.request('screen'); } catch (e) { /* schermo normale */ }
  }
  function openDrive() {
    DRIVE = { voce: recall('pf-voce', false), pos: null, primo: '' };
    $('drive').hidden = false;
    renderDrive();
    keepAwake();
    if (navigator.geolocation) DRIVE.watch = navigator.geolocation.watchPosition(pos => {
      if (!DRIVE) return;
      const nuovo = { lat: pos.coords.latitude, lng: pos.coords.longitude, kind: 'me', label: 'te' };
      const mosso = !DRIVE.pos || distance(DRIVE.pos, nuovo) > 80;
      DRIVE.pos = nuovo;
      if (mosso) renderDrive(true);
    }, () => {}, { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 });
    $('drive').querySelector('[data-drive="exit"]').focus();
  }
  function closeDrive() {
    if (!DRIVE) return;
    if (DRIVE.watch != null) navigator.geolocation.clearWatch(DRIVE.watch);
    if (DRIVE.lock) DRIVE.lock.release().catch(() => {});
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    DRIVE = null;
    $('drive').hidden = true; $('drive').innerHTML = '';
    const b = document.querySelector('[data-act="drive"]'); if (b) b.focus();
  }
  $('drive').addEventListener('click', e => {
    const b = e.target.closest('[data-drive]');
    if (!b || !DRIVE) return;
    if (b.dataset.drive === 'exit') closeDrive();
    if (b.dataset.drive === 'speak') { const items = driveList(); say(items.length ? items.map(spokenPark).join('. ') : 'Nessun parcheggio con posti qui vicino.'); }
    if (b.dataset.drive === 'voce') {
      DRIVE.voce = !DRIVE.voce; store('pf-voce', DRIVE.voce);
      b.setAttribute('aria-pressed', String(DRIVE.voce));
      if (DRIVE.voce) { const it = driveList()[0]; say(it ? spokenPark(it) : 'Avvisi a voce attivi.'); } else speechSynthesis.cancel();
    }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && DRIVE) closeDrive(); });
  document.addEventListener('visibilitychange', () => { if (DRIVE && document.visibilityState === 'visible') keepAwake(); });

  // Clic nel pannello
  sheet.addEventListener('click', e => {
    const f = e.target.closest('[data-filt]');
    if (f) { FILT[f.dataset.filt] = !FILT[f.dataset.filt]; store('pf-filt', FILT); renderList(); return; }
    const card = e.target.closest('[data-park]');
    if (card) { const i = +card.dataset.park; renderPark(i); focus([[PARKS[i].lng, PARKS[i].lat]]); return; }
    const act = e.target.closest('[data-act]');
    if (!act) return;
    if (act.dataset.act === 'back') backToList();
    if (act.dataset.act === 'car-center') { const c = visibleCenter(); carSave(c.lat, c.lng); }
    if (act.dataset.act === 'car-gps') {
      if (!navigator.geolocation) { toast('Posizione non disponibile: usa il centro della mappa.'); return; }
      navigator.geolocation.getCurrentPosition(pos => carSave(pos.coords.latitude, pos.coords.longitude),
        () => toast('GPS non disponibile qui: sposta la mappa sul punto e usa il centro della mappa.'), { enableHighAccuracy: true, timeout: 10000 });
    }
    if (act.dataset.act === 'car-ics') carIcs();
    if (act.dataset.act === 'fav' && selected >= 0) { toggleFav(PARKS[selected]); renderPark(selected, true); }
    if (act.dataset.act === 'alert' && selected >= 0) { toggleAlert(PARKS[selected]); renderPark(selected, true); }
    if (act.dataset.act === 'drive') openDrive();
    if (act.dataset.act === 'car-clear' && confirm('Cancello la posizione salvata dell\'auto?')) { saveCar(null); backToList(); }
    if (act.dataset.act === 'near') showNear({ lat: +act.dataset.lat, lng: +act.dataset.lng, label: 'questo punto', kind: 'search' });
  });

  // Clic sulla mappa: scheda di zona blu / ZTL
  map.on('click', e => {
    const box = [[e.point.x - 8, e.point.y - 8], [e.point.x + 8, e.point.y + 8]];
    const near = id => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== 'none' ? map.queryRenderedFeatures(box, { layers: [id] }) : [];
    const vc = near('varchi-pt').filter(f => f.properties.z !== 'B' || map.getZoom() >= 14);
    if (vc.length) { renderVarco(vc[0]); return; }
    const tr = near('traffico-pt');
    if (tr.length) { renderTraffico(tr[0]); return; }
    const pt = near('osm-pt');
    if (pt.length) { renderOsm(pt[0]); return; }
    const layers = ['ztl-fill', 'blu-fill', 'ztl-mi-fill', 'blu-mi-fill', 'ztl-bo-fill', 'stima-fill'].filter(id => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== 'none');
    const hits = map.queryRenderedFeatures(e.point, { layers });
    if (hits.length) renderZone(hits, e.lngLat);
    else if (view !== 'list') backToList();
  });
  let moveTimer = null;
  // Cambio città: titolo, stato della diretta e testo della ricerca seguono la città al centro della mappa.
  function setCity(c) {
    if (c === city) return;
    city = c;
    try { localStorage.setItem('pf-city', c); } catch (e) { /* modalità privata */ }
    $('q').placeholder = 'Dove vai a ' + CITIES[c].nome + '?';
    setLiveChip();
    if (view === 'list') renderList(true);
  }
  function goCity(c) {
    origin = null; if (destMarker) { destMarker.remove(); destMarker = null; }
    const p = padding();
    map.easeTo({ center: CITIES[c].center, zoom: 13.2, offset: [(p.left - p.right) / 2, (p.top - p.bottom) / 2], duration: dur(0) });
    setCity(c);
    renderList();
  }
  map.on('moveend', () => {
    clusterize();
    const c = map.getCenter();
    setCity(cityAt({ lat: c.lat, lng: c.lng }));
    if (view === 'list' && !origin) { clearTimeout(moveTimer); moveTimer = setTimeout(renderList, 150); }
  });

  // ---------- Avvio ----------
  $('clear').innerHTML = icon('x');
  $('info').innerHTML = icon('info', 22);
  $('layers').innerHTML = icon('layers', 22);
  $('locate').innerHTML = icon('locate', 22);
  $('car').innerHTML = icon('car', 22);
  setInterval(checkCarExpiry, 30000);
  setLiveChip();
  setSnap('peek');
  // Su PC il centro della città va a destra del pannello laterale.
  if (!isMobile()) { const p = padding(); map.easeTo({ center: CITIES[city].center, offset: [(p.left - p.right) / 2, 0], duration: 0 }); }
  $('q').placeholder = 'Dove vai a ' + CITIES[city].nome + '?';
  // Sfumatura sui filtri solo se non stanno tutti nello schermo e non si è già in fondo.
  const chips = document.querySelector('.chips');
  const chipFade = () => chips.classList.toggle('overflow', chips.scrollLeft + chips.clientWidth < chips.scrollWidth - 2);
  chips.addEventListener('scroll', chipFade, { passive: true });
  window.addEventListener('resize', chipFade);
  chipFade();
  renderList();

  map.on('load', async () => {
    drawCar(); checkCarExpiry();
    try { await loadLayers(); } catch (err) { toast('Zone blu e ZTL non caricate.'); }
    Object.keys(LAYERS).forEach(applyLayer);
    try {
      const lists = await Promise.all(Object.keys(CITIES).map(c =>
        fetch(CITIES[c].data).then(r => r.json()).then(a => a.map(p => ({ ...p, city: c, liberi: null }))).catch(() => [])));
      PARKS = lists.flat();
      // Pagamenti: se il file manca, le schede funzionano lo stesso senza la sezione.
      fetch('data/pagamenti.json').then(r => r.json()).then(j => { PAY = j; if (view === 'park') renderPark(selected, true); else if (view === 'list') renderList(true); }).catch(() => {});
      renderMarkers(); clusterize(); renderList();
      await loadLive();
      setInterval(loadLive, LIVE_REFRESH_MS);
      loadEstimates(); setInterval(loadEstimates, 10 * 60 * 1000);
      // Aggiorna "x min fa" nella scheda aperta senza aspettare il prossimo dato.
      setInterval(() => { if (view === 'park' && document.visibilityState === 'visible') renderParkFacts(); }, 30000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') loadLive(); });
    } catch (err) { toast('Parcheggi non caricati. Controlla la connessione.'); }
  });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
