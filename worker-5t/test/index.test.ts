import { SELF } from "cloudflare:test";
import { expect, it } from "vite-plus/test";

it("risponde alle richieste preliminari del browser con l'intestazione CORS", async () => {
	const response = await SELF.fetch("https://example.com/", { method: "OPTIONS" });
	expect(response.status).toBe(200);
	expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
});

it("rifiuta i metodi diversi da GET", async () => {
	const response = await SELF.fetch("https://example.com/", { method: "POST" });
	expect(response.status).toBe(405);
});

import { parseFeed, romeSlot } from "../src/index.ts";

it("legge orario e posti liberi dal feed 5T, ignorando i parcheggi senza dato", () => {
	const xml = `<traffic_data end_time="2026-12-04T15:30:00.000Z"><PK_data Name="D'AZEGLIO" ID="4" status="1" Total="223" Free="73"/><PK_data Name="X" ID="9" status="0" Total="10" Free=""/></traffic_data>`;
	const r = parseFeed(xml);
	expect(r.time).toBe(Date.parse("2026-12-04T15:30:00.000Z"));
	expect(r.parks).toEqual([{ id: "4", free: 73 }]);
});

it("calcola giorno e mezz'ora nell'ora di Torino", () => {
	// 4/12/2026 15:30 UTC = venerdì 16:30 a Torino (ora solare) → mezz'ora 33
	expect(romeSlot(new Date("2026-12-04T15:30:00Z"))).toEqual({ dow: 5, slot: 33 });
	// 1/7/2026 22:10 UTC = 2/7 alle 00:10 a Torino (ora legale), giovedì → mezz'ora 0
	expect(romeSlot(new Date("2026-07-01T22:10:00Z"))).toEqual({ dow: 4, slot: 0 });
});

import { fromRome } from "../src/index.ts";

it("converte l'ora italiana in UTC con ora solare e legale", () => {
	expect(new Date(fromRome(2026, 12, 4, 16, 55)).toISOString()).toBe("2026-12-04T15:55:00.000Z");
	expect(new Date(fromRome(2026, 7, 1, 9, 0)).toISOString()).toBe("2026-07-01T07:00:00.000Z");
});

import { parseTraffic } from "../src/index.ts";

it("legge le velocità dei sensori 5T, ignorando quelli senza dato", () => {
	const xml = `<traffic_data end_time="2026-12-04T20:15:00.000Z"><FDT_data Road_name="Corso Allamano(TO)" lat="45.0507" lng="7.6225" accuracy="95" period="5"><speedflow flow="132" speed="44.22"/></FDT_data>` +
		`<FDT_data Road_name="Corso Moncalieri(TO)" lat="45.03" lng="7.68" accuracy="0" period="5"><speedflow flow="0" speed="0"/></FDT_data>` +
		`<FDT_data Road_name="Via dell&apos;Arsenale(TO)" lat="45.06" lng="7.67" accuracy="80" period="5"><speedflow flow="10" speed="12.6"/></FDT_data></traffic_data>`;
	const r = parseTraffic(xml);
	expect(r.at).toBe(Date.parse("2026-12-04T20:15:00.000Z"));
	expect(r.s).toEqual([[45.0507, 7.6225, 44, "Corso Allamano"], [45.06, 7.67, 13, "Via dell'Arsenale"]]);
});

it("rifiuta un identificativo di parcheggio non valido nello storico", async () => {
	const response = await SELF.fetch("https://example.com/storico?id=" + encodeURIComponent("x' OR 1=1"));
	expect(response.status).toBe(400);
});
