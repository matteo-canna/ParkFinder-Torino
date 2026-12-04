/* ParkFinder – logica pura (senza mappa né pagina): regole, orari, festivi, distanze, stime.
   È un modulo separato così si può provare con i test automatici (tests/logic.test.mjs). */

// ---------- Distanze e testi ----------
export function distance(a, b) {
  const R = 6371000, rad = x => x * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export const fmtDist = m => m < 1000 ? (Math.round(m / 10) * 10) + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';
export const posti = n => n === 1 ? '1 posto libero' : n + ' posti liberi';
// "adesso", "3 min fa", "2 ore fa": quanto è vecchio un dato.
export function ago(d, now = Date.now()) {
  const min = Math.floor((now - d.getTime()) / 60000);
  if (min < 1) return 'adesso';
  if (min < 60) return min + ' min fa';
  const h = Math.floor(min / 60);
  return h + (h === 1 ? ' ora fa' : ' ore fa');
}

// ---------- Festivi ----------
// Festivi nazionali, Pasquetta (calcolata ogni anno) e patrono della città.
export const PATRONI = { torino: [6, 24, 'San Giovanni, patrono'], milano: [12, 7, 'Sant\'Ambrogio, patrono'], firenze: [6, 24, 'San Giovanni, patrono'],
  bologna: [10, 4, 'San Petronio, patrono'], napoli: [9, 19, 'San Gennaro, patrono'], trento: [6, 26, 'San Vigilio, patrono'],
  bassano: [1, 19, 'San Bassiano, patrono'] };
// In Alto Adige è festivo anche il Lunedì di Pentecoste (50 giorni dopo Pasqua).
export const ALTO_ADIGE = ['bolzano', 'merano', 'bressanone', 'brunico', 'valgardena'];
export const FESTIVI = { '1-1': 'Capodanno', '1-6': 'Epifania', '4-25': 'Festa della Liberazione', '5-1': 'Festa del lavoro', '6-2': 'Festa della Repubblica',
  '8-15': 'Ferragosto', '11-1': 'Ognissanti', '12-8': 'Immacolata', '12-25': 'Natale', '12-26': 'Santo Stefano' };
export function easter(y) { // algoritmo di Gauss (calendario gregoriano)
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mo = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(y, mo - 1, day));
}
export function holidayName(y, mo, day, c) {
  if (FESTIVI[mo + '-' + day]) return FESTIVI[mo + '-' + day];
  const pm = new Date(easter(y).getTime() + 86400000);
  if (pm.getUTCMonth() + 1 === mo && pm.getUTCDate() === day) return 'Lunedì dell\'Angelo';
  if (ALTO_ADIGE.includes(c)) {
    const pen = new Date(easter(y).getTime() + 50 * 86400000);
    if (pen.getUTCMonth() + 1 === mo && pen.getUTCDate() === day) return 'Lunedì di Pentecoste';
  }
  const pt = c && PATRONI[c];
  return pt && pt[0] === mo && pt[1] === day ? pt[2] : null;
}

// ---------- Ora italiana ----------
// Giorno (0 = domenica), data e minuti dalla mezzanotte, ora italiana. Nei festivi d vale 0: le regole li trattano come la domenica.
export function romeParts(date, c) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', weekday: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(date).reduce((o, p) => (o[p.type] = p.value, o), {});
  const y = +parts.year, mo = +parts.month, day = +parts.day;
  const hol = holidayName(y, mo, day, c);
  const d = hol ? 0 : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  return { d, y, mo, day, hol, m: (parseInt(parts.hour, 10) % 24) * 60 + parseInt(parts.minute, 10) };
}
// Ora "di muro" italiana (es. 16:55 del 4/12) → istante vero, con ora solare e legale.
export function fromRome(y, mo, d, h, mi) {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(guess)).reduce((o, x) => (o[x.type] = +x.value, o), {});
  return new Date(guess - (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - guess));
}

// ---------- Regole di Torino ----------
// Orari ZTL verificati il 4/12/2026; i perimetri del Comune sono del 2019. active(giorno, minuti); null = orario non verificato.
export const ZTL_TO = {
  centrale: { nome: 'ZTL Centrale', quando: 'Lunedì–venerdì 7:30–10:30', libera: 'Sabato, domenica, festivi e fuori orario',
    active: (d, m) => d >= 1 && d <= 5 && m >= 450 && m < 630 },
  romana: { nome: 'ZTL Romana', quando: 'Tutti i giorni 21:00–7:30', libera: 'Dalle 7:30 alle 21:00 (piazza Emanuele Filiberto: divieto dalle 19:30)',
    active: (d, m) => m >= 1260 || m < 450 },
  // Comunicato del Comune n. 112 del 24/3/2026: divieto "tutti i giorni, 24 ore su 24", eccetto i mezzi autorizzati.
  valentino: { nome: 'ZTL Valentino', quando: 'Tutti i giorni, 24 ore su 24', libera: 'Mai: solo mezzi autorizzati', active: () => true,
    nota: 'Dal 24/3/2026 la ZTL comprende anche viale Medaglie d\'Oro e il tratto nord di viale Ceppi, che il perimetro sulla mappa (del 2019) non mostra ancora.' }
};
// Sosta a pagamento GTT (verificata il 4/12/2026): classe, 1 ora, biglietto giornaliero.
export const TARIFFE_TO = [['ZTL centrale', '2,80 €', '19,00 €'], ['Ordinaria', '1,70 €', '11,50 €'], ['Ridotta', '1,50 €', '10,50 €'], ['Smart', '1,20 €', '8,00 €']];
// Tariffe presenti in ogni sottozona, lette sulla mappa GTT della sosta a pagamento (aggiornamento marzo 2026).
// La tariffa vale via per via: questa è l'indicazione per la sottozona, il cartello fa fede.
export function tariffeTo(sz, inZtl) {
  const z = String(sz || '').toUpperCase();
  if (/^A\d/.test(z)) return inZtl ? ['ZTL centrale'] : ['Ordinaria'];
  if (/^[BCE]1$|^C\d$/.test(z)) return ['Ordinaria'];
  if (z === 'B2') return ['Ridotta'];
  if (/^D\d$/.test(z)) return ['Ridotta', 'Smart'];
  if (z === 'VALENTINO') return ['Smart'];
  return [];
}
export const paidNowTo = (d, m) => d >= 1 && d <= 6 && m >= 480 && m < 1170;
// GTT rende a pagamento le strisce blu dell'area centrale (sottozone A) in alcuni festivi di dicembre.
export const TO_FESTIVI_PAGAMENTO = ['2026-12-8', '2026-12-13', '2026-12-20'];

// ---------- Regole di Milano ----------
// Sosta su strada (tabella ATM in vigore dal 1/11/2023, verificata il 4/12/2026). Codice sul cartello = ambito (2 cifre) + classe (2 cifre).
export const fer = d => d >= 1 && d <= 6;
export const MI_RULES = {
  '23': { txt: 'Tutti i giorni 8–19: 3 € l\'ora, max 2 ore al giorno · 19–24: 3 € l\'ora le prime 2 ore, poi gratis', paid: (d, m) => m >= 480 },
  '11': { txt: 'Lun–sab 8–19: 2 € l\'ora', paid: (d, m) => fer(d) && m >= 480 && m < 1140 },
  '15': { txt: 'Tutti i giorni 8–24: 2 € l\'ora', paid: (d, m) => m >= 480 },
  '27': { txt: 'Lun–sab e festivi di dicembre 8–19: 2 € l\'ora', paid: (d, m, mo) => (fer(d) || mo === 12) && m >= 480 && m < 1140 },
  '12': { txt: 'Lun–sab e festivi di dicembre 10:30–19: 2 €, max 1 ora', paid: (d, m, mo) => (fer(d) || mo === 12) && m >= 630 && m < 1140 },
  '13': { txt: 'Lun–sab 8–24: 2 € l\'ora', paid: (d, m) => fer(d) && m >= 480 },
  '19': { txt: 'Lun–sab 8–19: 1,20 € l\'ora', paid: (d, m) => fer(d) && m >= 480 && m < 1140 },
  '18': { txt: 'Tutti i giorni 8–19: 1,20 € l\'ora', paid: (d, m) => m >= 480 && m < 1140 },
  '31': { txt: 'Lun–sab 8–19: 1,20 € l\'ora · con eventi a Stadio e Ippodromo fino alle 24, o 10 € al giorno', paid: (d, m) => fer(d) && m >= 480 && m < 1140 },
  '17': { txt: 'Tutti i giorni 8–19: 1,20 € l\'ora · con eventi a Stadio e Ippodromo fino alle 24, o 10 € al giorno', paid: (d, m) => m >= 480 && m < 1140 },
  '07': { txt: 'Tutti i giorni 6–1: 1,50 € fino a 5 ore, 2 € fino a 10, 2,50 € fino a 15, 4 € fino a 19', paid: (d, m) => m >= 360 || m < 60 }
};
// Area C e Area B: lunedì–venerdì 7:30–19:30, non nei festivi.
export const areaActive = (d, m) => d >= 1 && d <= 5 && m >= 450 && m < 1170;

// Varchi elettronici: Torino = ZTL Centrale, Milano = Area C e Area B. d e m dall'ora italiana (festivi = domenica).
export const VARCHI_ZONA = { TO: { citta: 'torino', nome: 'ZTL Centrale', quando: 'Lunedì–venerdì 7:30–10:30' },
  C: { citta: 'milano', nome: 'Area C', quando: 'Lunedì–venerdì 7:30–19:30' }, B: { citta: 'milano', nome: 'Area B', quando: 'Lunedì–venerdì 7:30–19:30' } };
export const varcoActive = (z, d, m) => z === 'TO' ? ZTL_TO.centrale.active(d, m) : areaActive(d, m);

// ---------- Bologna ----------
// Dal sito del Comune (verificato il 4/12/2026): ZTL del centro storico "tutti i giorni, dalle 7 alle 20";
// area T e zone pedonali limitate 24 ore su 24.
export const ZTL_BO = {
  ZTL: { nome: 'ZTL centro storico', quando: 'Tutti i giorni 7:00–20:00, festivi compresi', libera: 'Dalle 20:00 alle 7:00', active: (d, m) => m >= 420 && m < 1200 },
  T: { nome: 'Area T', quando: '24 ore su 24', libera: 'Mai (solo autorizzati)', active: () => true },
  AP: { nome: 'Zona pedonale', quando: '24 ore su 24', libera: 'Mai (solo autorizzati)', active: () => true }
};

// ---------- Stima della sosta su strada ----------
// Ipotesi: se i parcheggi in struttura vicini sono quasi pieni, di solito lo è anche la strada intorno.
// Media dell'occupazione dei parcheggi con dato in diretta entro 1 km, pesata per vicinanza (almeno 2).
export const STIMA_R = 1000, STIMA_MIN = 2;
export const STIMA_CLASS = [
  { k: 'facile', max: 0.6, txt: 'Probabile trovare posto' },
  { k: 'medio', max: 0.85, txt: 'Possibile, cerca un po\'' },
  { k: 'difficile', max: 2, txt: 'Difficile trovare posto' }
];
// liveParks: parcheggi con posti liberi in diretta e capienza nota.
export function stimaFrom(pt, liveParks) {
  let sw = 0, so = 0, n = 0;
  for (const p of liveParks) {
    const d = distance(pt, p);
    if (d > STIMA_R) continue;
    const w = 1 / Math.pow(d + 200, 2);
    sw += w; so += w * Math.min(1, Math.max(0, 1 - p.liberi / p.posti)); n++;
  }
  if (n < STIMA_MIN) return null;
  const occ = so / sw;
  return { occ, n, cls: STIMA_CLASS.find(c => occ < c.max) };
}

// ---------- Prezzi ----------
// Primo importo in euro di un testo di tariffa ("Prima ora: € 2,80", "1,70 €/ora"): per ordinare i parcheggi per prezzo.
// null se il testo non ha un importo; 0 per i parcheggi gratuiti.
export function parsePrice(t) {
  if (!t) return null;
  if (/gratuit|gratis|free/i.test(t)) return 0;
  // Solo numeri attaccati al simbolo dell'euro ("€ 2,80" o "1,50 €"), non le ore o le date.
  const m = /€\s*(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s*(?:€|euro)/i.exec(t.replace(/\s+/g, ' '));
  return m ? parseFloat((m[1] || m[2]).replace(',', '.')) : null;
}

// ---------- Orario migliore ----------
// Dallo storico (medie per mezz'ora) la mezz'ora con più posti liberi nelle prossime ore.
// slots: [{ slot, avg, n }]; from: mezz'ora attuale; minN: rilevazioni minime per fidarsi.
export function bestSlot(slots, from, hours = 4, minN = 12) {
  const ok = slots.filter(s => s.n >= minN && s.slot >= from && s.slot < from + hours * 2);
  if (!ok.length) return null;
  return ok.reduce((a, b) => b.avg > a.avg ? b : a);
}
export const slotLabel = s => String(Math.floor(s / 2)).padStart(2, '0') + ':' + (s % 2 ? '30' : '00');
