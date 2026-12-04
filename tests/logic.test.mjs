// Test della logica pura di ParkFinder. Esegui con: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { distance, fmtDist, posti, ago, easter, holidayName, romeParts, fromRome, ZTL_TO, paidNowTo, tariffeTo, MI_RULES, areaActive, ZTL_BO, varcoActive,
  stimaFrom, parsePrice, bestSlot, slotLabel, parseOrario, apertoOra } from '../assets/logic.js';

test('Pasqua e Pasquetta', () => {
  assert.equal(easter(2026).toISOString().slice(0, 10), '2026-04-05');
  assert.equal(holidayName(2026, 4, 6), 'Lunedì dell\'Angelo');
  assert.equal(holidayName(2027, 3, 29), 'Lunedì dell\'Angelo');
  assert.equal(holidayName(2026, 12, 4, 'torino'), null);
});

test('patroni e festivi locali', () => {
  assert.equal(holidayName(2026, 12, 7, 'milano'), 'Sant\'Ambrogio, patrono');
  assert.equal(holidayName(2026, 12, 7, 'torino'), null);
  assert.equal(holidayName(2026, 6, 24, 'torino'), 'San Giovanni, patrono');
  assert.equal(holidayName(2026, 5, 25, 'merano'), 'Lunedì di Pentecoste'); // Pasqua 5/4 + 50 giorni
  assert.equal(holidayName(2026, 5, 25, 'torino'), null);
});

test('ora italiana: solare, legale e festivi come domenica', () => {
  assert.equal(fromRome(2026, 12, 4, 16, 55).toISOString(), '2026-12-04T15:55:00.000Z');
  assert.equal(fromRome(2026, 7, 1, 9, 0).toISOString(), '2026-07-01T07:00:00.000Z');
  const ven = romeParts(new Date('2026-12-04T15:30:00Z'), 'torino');
  assert.deepEqual([ven.d, ven.m], [5, 16 * 60 + 30]);
  assert.equal(romeParts(new Date('2026-12-08T10:00:00Z'), 'torino').d, 0); // Immacolata
});

test('regole di Torino', () => {
  assert.equal(ZTL_TO.centrale.active(2, 8 * 60), true);   // martedì 8:00
  assert.equal(ZTL_TO.centrale.active(6, 8 * 60), false);  // sabato
  assert.equal(ZTL_TO.romana.active(3, 22 * 60), true);
  assert.equal(paidNowTo(6, 12 * 60), true);   // sabato mezzogiorno
  assert.equal(paidNowTo(0, 12 * 60), false);  // domenica
  assert.equal(paidNowTo(2, 19 * 60 + 45), false);
  assert.equal(ZTL_TO.valentino.active(0, 3 * 60), true); // 24 ore su 24
  assert.deepEqual(tariffeTo('A3', true), ['ZTL centrale']);
  assert.deepEqual(tariffeTo('A3', false), ['Ordinaria']);
  assert.deepEqual(tariffeTo('C2'), ['Ordinaria']);
  assert.deepEqual(tariffeTo('B2'), ['Ridotta']);
  assert.deepEqual(tariffeTo('LINGOTTO'), []);
});

test('regole di Milano', () => {
  assert.equal(MI_RULES['11'].paid(6, 10 * 60), true);   // feriali = anche sabato
  assert.equal(MI_RULES['11'].paid(0, 10 * 60), false);
  assert.equal(MI_RULES['27'].paid(0, 10 * 60, 12), true); // festivi di dicembre
  assert.equal(MI_RULES['27'].paid(0, 10 * 60, 11), false);
  assert.equal(areaActive(5, 19 * 60), true);
  assert.equal(areaActive(6, 10 * 60), false);
});

test('regole di Bologna', () => {
  assert.equal(ZTL_BO.ZTL.active(0, 8 * 60), true);    // anche la domenica
  assert.equal(ZTL_BO.ZTL.active(3, 20 * 60), false);  // dalle 20 libera
  assert.equal(ZTL_BO.ZTL.active(3, 6 * 60 + 59), false);
  assert.equal(ZTL_BO.T.active(6, 2 * 60), true);      // area T sempre
});

test('varchi attivi', () => {
  assert.equal(varcoActive('TO', 1, 8 * 60), true);   // lunedì 8:00
  assert.equal(varcoActive('TO', 1, 11 * 60), false); // dopo le 10:30
  assert.equal(varcoActive('C', 1, 11 * 60), true);
  assert.equal(varcoActive('B', 0, 11 * 60), false);  // domenica o festivo
});

test('stima della sosta su strada', () => {
  const pt = { lat: 45.07, lng: 7.68 };
  assert.equal(stimaFrom(pt, [{ lat: 45.07, lng: 7.68, liberi: 10, posti: 100 }]), null); // un solo parcheggio
  const pieni = [{ lat: 45.071, lng: 7.68, liberi: 5, posti: 100 }, { lat: 45.069, lng: 7.681, liberi: 2, posti: 50 }];
  assert.equal(stimaFrom(pt, pieni).cls.k, 'difficile');
  const liberi = [{ lat: 45.071, lng: 7.68, liberi: 80, posti: 100 }, { lat: 45.069, lng: 7.681, liberi: 40, posti: 50 }];
  assert.equal(stimaFrom(pt, liberi).cls.k, 'facile');
  const lontani = [{ lat: 45.2, lng: 7.68, liberi: 0, posti: 100 }, { lat: 45.2, lng: 7.69, liberi: 0, posti: 100 }];
  assert.equal(stimaFrom(pt, lontani), null);
});

test('testi e distanze', () => {
  assert.equal(posti(1), '1 posto libero');
  assert.equal(posti(3), '3 posti liberi');
  assert.equal(fmtDist(1234), '1,2 km');
  assert.equal(ago(new Date(0), 5 * 60000), '5 min fa');
  assert.ok(Math.abs(distance({ lat: 45, lng: 7 }, { lat: 45.01, lng: 7 }) - 1112) < 5);
});

test('prezzi dai testi delle tariffe', () => {
  assert.equal(parsePrice('Dal Lun al Sab la prima ora o frazione: € 2,80'), 2.8);
  assert.equal(parsePrice('Fino a 5 h 1,50 € · 5–10 h 2 €'), 1.5);
  assert.equal(parsePrice('Parcheggio a raso, gratuito'), 0);
  assert.equal(parsePrice('Aperto 24/24h'), null);
  assert.equal(parsePrice(null), null);
});

test('orario migliore dallo storico', () => {
  const slots = [{ slot: 30, avg: 50, n: 20 }, { slot: 31, avg: 120, n: 20 }, { slot: 32, avg: 200, n: 3 }];
  assert.equal(bestSlot(slots, 30).slot, 31);  // la 32 ha troppe poche rilevazioni
  assert.equal(slotLabel(31), '15:30');
  assert.equal(bestSlot([], 30), null);
});

test('prezzo con "Euro" davanti e ore nel testo', () => {
  assert.equal(parsePrice('Euro 2,50 prima ora o frazione Intera giornata (06.30 - 21.00) € 5,00'), 2.5);
  assert.equal(parsePrice('€ 1,00/ora di giorno (7:30–20), € 0,80/ora di notte'), 1);
});

test('orari di apertura dal testo dei gestori', () => {
  const aperto = (t, d, m, ieri) => apertoOra(parseOrario(t), d, m, ieri);
  assert.deepEqual(parseOrario('24/24h'), { h24: true });
  assert.deepEqual(parseOrario('Aperto 24 ore su 24'), { h24: true });
  assert.equal(parseOrario('Cassa con personale'), null);
  // Lun–sab, domenica e festivi (d = 0) chiuso
  const na1 = 'lunedì – sabato 6.30 – 24.00 domenica e festivi chiuso';
  assert.equal(aperto(na1, 1, 600), true);
  assert.equal(aperto(na1, 0, 600), false);
  assert.equal(aperto(na1, 1, 300), false);
  // Gli orari "solo abbonati" non valgono per tutti
  assert.equal(aperto('lunedì - sabato 6.00 - 24.00 domenica e festivi chiuso; per abbonati H24.', 0, 600), false);
  assert.equal(aperto('lunedì - sabato 6.30 - 24.00 (domenica chiuso) (aperto solo abbonati H24)', 0, 600), false);
  // Dopo mezzanotte: venerdì e sabato fino alle 2 (domenica 1:00 = ancora sabato sera)
  const na12 = 'Dal Lunedì al Giovedì 6.00 – 24.00 Venerdì e Sabato 6.00 – 02.00 Domenica e festivi chiuso';
  assert.equal(aperto(na12, 0, 60, 6), true);
  assert.equal(aperto(na12, 0, 600, 6), false);
  assert.equal(aperto(na12, 5, 60, 4), false);
  // "giorno successivo" non è giovedì
  const na18 = 'Dal Lunedì al Giovedì e Domenica apertura dalle 07:20 -:- 01:00 del giorno successivo. Venerdì e Sabato apertura dalle 07:20 -:- 02:00 del giorno successivo';
  assert.deepEqual(parseOrario(na18).regole.map(r => r.giorni), [[0, 1, 2, 3, 4], [5, 6]]);
  // Sabato mattina sì, pomeriggio no
  const na9 = 'Lunedi - Venerdi 07:00 20:00 ( Festivi esclusi ); Sabato 07:00 13:00 ( Festivi esclusi )';
  assert.equal(aperto(na9, 6, 720), true);
  assert.equal(aperto(na9, 6, 840), false);
  // Giorni scritti dopo l'orario, e "chiuso sabato…" dopo l'orario
  assert.equal(aperto('06:00 20:00 tutti i giorni', 0, 600), true);
  assert.equal(aperto('da lunedì a venerdì 6.00 - 20.00 chiuso sabato, domenica e festivi', 6, 600), false);
  // Senza giorni: tutti i giorni (Milano ATM)
  assert.equal(aperto('Aperto 5:30–1:00 (festivi dalle 6:00)', 3, 30, 2), true);
});
