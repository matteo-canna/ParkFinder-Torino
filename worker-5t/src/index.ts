// Legge i posti liberi dei parcheggi di Torino da 5T e aggiunge l'intestazione CORS
// che manca, così l'app ParkFinder li può leggere dal browser.
const UPSTREAM = "https://opendata.5t.torino.it/get_pk";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET" };

export default {
	async fetch(request) {
		if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
		if (request.method !== "GET") return new Response("Metodo non consentito", { status: 405, headers: CORS });
		const upstream = await fetch(UPSTREAM, { cf: { cacheTtl: 60, cacheEverything: true } });
		if (!upstream.ok) return new Response("5T non disponibile", { status: 502, headers: CORS });
		return new Response(await upstream.text(), {
			headers: { ...CORS, "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=60" },
		});
	},
} satisfies ExportedHandler;
