// ParkFinder – ponte 5T e storico dei posti liberi di Torino.
// GET /        → feed XML di 5T con l'intestazione CORS (come prima).
// GET /stime   → medie storiche dei posti liberi per ogni parcheggio, adesso e tra un'ora.
// GET /storico?id=… → andamento di un parcheggio: medie per giorno e mezz'ora, ultime 24 ore.
// GET /traffico → velocità medie dei sensori 5T negli ultimi 5 minuti (get_fdt, IODL 2.0).
// Ogni 5 minuti (cron) salva la rilevazione di 5T nel database D1.
const UPSTREAM = "https://opendata.5t.torino.it/get_pk";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET" };

const SCHEMA = [
	"CREATE TABLE IF NOT EXISTS samples (ts INTEGER NOT NULL, id TEXT NOT NULL, free INTEGER NOT NULL, PRIMARY KEY (id, ts))",
	// Somme per parcheggio, giorno della settimana (0 = domenica) e mezz'ora (0–47), ora di Torino.
	"CREATE TABLE IF NOT EXISTS stats (id TEXT NOT NULL, dow INTEGER NOT NULL, slot INTEGER NOT NULL, n INTEGER NOT NULL, sum INTEGER NOT NULL, PRIMARY KEY (id, dow, slot))",
	"CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)",
];

type Env = { DB: D1Database };

// Giorno della settimana e mezz'ora secondo l'ora di Torino.
export function romeSlot(date: Date): { dow: number; slot: number } {
	const p = new Intl.DateTimeFormat("en-GB", {
		timeZone: "Europe/Rome", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
	}).formatToParts(date).reduce<Record<string, string>>((o, x) => ((o[x.type] = x.value), o), {});
	const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
	return { dow, slot: Number(p.hour) * 2 + (Number(p.minute) >= 30 ? 1 : 0) };
}

// Estrae dal feed 5T l'orario della rilevazione e i posti liberi dei parcheggi attivi.
export function parseFeed(xml: string): { time: number; parks: { id: string; free: number }[] } {
	const end = /end_time="([^"]+)"/.exec(xml);
	const time = end ? Date.parse(end[1]) : NaN;
	const parks: { id: string; free: number }[] = [];
	for (const m of xml.matchAll(/<PK_data\b([^>]*)\/?>/g)) {
		const attr = (k: string) => new RegExp(`\\b${k}="([^"]*)"`).exec(m[1])?.[1];
		const id = attr("ID"), free = attr("Free");
		if (id && attr("status") === "1" && free != null && free !== "" && !Number.isNaN(Number(free))) parks.push({ id, free: Number(free) });
	}
	return { time, parks };
}

// Velocità dei sensori 5T: solo quelli con dato valido (accuratezza > 0). [lat, lng, km/h, strada]
const XML_ENT: Record<string, string> = { amp: "&", apos: "'", quot: '"', lt: "<", gt: ">" };
export function parseTraffic(xml: string): { at: number | null; s: [number, number, number, string][] } {
	const end = /end_time="([^"]+)"/.exec(xml);
	const a = (src: string, k: string) => new RegExp(`\\b${k}="([^"]*)"`).exec(src)?.[1];
	const s: [number, number, number, string][] = [];
	for (const m of xml.matchAll(/<FDT_data\b([^>]*)>\s*<speedflow\b([^>]*)\/>/g)) {
		const acc = Number(a(m[1], "accuracy")), v = Number(a(m[2], "speed"));
		const lat = Number(a(m[1], "lat")), lng = Number(a(m[1], "lng"));
		if (!(acc > 0) || !(v > 0) || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
		const road = (a(m[1], "Road_name") || "").replace(/&(\w+);/g, (x, e) => XML_ENT[e] ?? x).replace(/\s*\(TO\)$/, "").trim();
		s.push([lat, lng, Math.round(v), road]);
	}
	return { at: end ? Date.parse(end[1]) : null, s };
}

async function ensureSchema(db: D1Database) {
	await db.batch(SCHEMA.map((s) => db.prepare(s)));
}

// Ora "di muro" italiana → istante UTC (ora solare e legale).
export function fromRome(y: number, mo: number, d: number, h: number, mi: number): number {
	const guess = Date.UTC(y, mo - 1, d, h, mi);
	const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
		.formatToParts(new Date(guess)).reduce<Record<string, number>>((o, x) => ((o[x.type] = Number(x.value)), o), {});
	return guess - (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - guess);
}

type Reading = { time: number; parks: { id: string; free: number }[] };

// Altre città con posti liberi in diretta (stessi identificativi dell'app).
// [lng, lat, raggio km]: Bolzano, Merano, Bressanone, Brunico, Val Gardena (valle lunga: raggio più ampio).
// Stesso elenco di tools/build_citta.py (CENTRI).
const ODH_CENTRI = [[11.3548, 46.4983, 4], [11.1594, 46.6713, 4], [11.6566, 46.7155, 4], [11.9362, 46.7963, 4], [11.7225, 46.5596, 7.5]];
const near = (x: number, y: number) => ODH_CENTRI.some(([cx, cy, r]) => Math.hypot((x - cx) * 77, (y - cy) * 111) < r);
export const SOURCES: Record<string, () => Promise<Reading>> = {
	"5t": async () => {
		const res = await fetch(UPSTREAM);
		if (!res.ok) throw new Error("5T " + res.status);
		return parseFeed(await res.text());
	},
	firenze: async () => {
		const j = await (await fetch("https://datigis.comune.fi.it/resources/open-data/dati-in-tempo-reale-sui-posti-liberi-nei-parcheggi-di-firenze-posti-liberi/fipark_posti_liberi.geojson")).json<any>();
		let time = 0;
		const parks = j.features.filter((f: any) => Number.isFinite(f.properties.posti_liberi)).map((f: any) => {
			const m = /(\d+)-(\d+)-(\d+) (\d+):(\d+)/.exec(f.properties.aggiornamento || "");
			if (m) time = Math.max(time, fromRome(+m[3], +m[2], +m[1], +m[4], +m[5]));
			return { id: "fi-" + f.properties.id, free: f.properties.posti_liberi };
		});
		return { time, parks };
	},
	bologna: async () => {
		const j = await (await fetch("https://opendata.comune.bologna.it/api/explore/v2.1/catalog/datasets/disponibilita-parcheggi-vigente/records?limit=20")).json<any>();
		let time = 0;
		// Il campo "data" porta l'ora italiana anche se dichiara +00:00.
		const parks = j.results.filter((x: any) => Number.isFinite(x.posti_liberi)).map((x: any) => {
			const m = /(\d+)-(\d+)-(\d+)T(\d+):(\d+)/.exec(x.data || "");
			if (m) time = Math.max(time, fromRome(+m[1], +m[2], +m[3], +m[4], +m[5]));
			return { id: "bo-" + x.guid, free: x.posti_liberi };
		});
		return { time, parks };
	},
	odh: async () => {
		const j = await (await fetch("https://mobility.api.opendatahub.com/v2/flat/ParkingStation/free/latest?limit=-1&select=scode,mvalue,mvalidtime,scoordinate&where=sactive.eq.true")).json<any>();
		let time = 0;
		const parks = j.data.filter((x: any) => {
			const t = Date.parse(x.mvalidtime.replace(" ", "T").replace(/\.\d+/, "").replace("+0000", "Z"));
			const ok = Date.now() - t < 3600000 && x.scoordinate && near(x.scoordinate.x, x.scoordinate.y);
			if (ok) time = Math.max(time, t);
			return ok;
		}).map((x: any) => ({ id: "odh-" + x.scode, free: x.mvalue }));
		return { time, parks };
	},
};

// Salva una rilevazione per ogni fonte: niente doppioni se la fonte non ha ancora aggiornato.
async function record(env: Env) {
	await ensureSchema(env.DB);
	await Promise.all(Object.entries(SOURCES).map(async ([src, read]) => {
		try { await recordReading(env, src, await read()); } catch { /* una fonte ferma non blocca le altre */ }
	}));
}

async function recordReading(env: Env, src: string, { time, parks }: Reading) {
	if (!Number.isFinite(time) || !time || !parks.length) return;
	const key = src === "5t" ? "last" : "last_" + src;
	const last = await env.DB.prepare("SELECT v FROM meta WHERE k = ?").bind(key).first<{ v: string }>();
	if (last && Number(last.v) >= time) return;
	const { dow, slot } = romeSlot(new Date(time));
	const st = [
		...parks.map((p) => env.DB.prepare("INSERT OR IGNORE INTO samples (ts, id, free) VALUES (?, ?, ?)").bind(time, p.id, p.free)),
		...parks.map((p) => env.DB.prepare(
			"INSERT INTO stats (id, dow, slot, n, sum) VALUES (?, ?, ?, 1, ?) ON CONFLICT (id, dow, slot) DO UPDATE SET n = n + 1, sum = sum + excluded.sum",
		).bind(p.id, dow, slot, p.free)),
		env.DB.prepare("INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(key, String(time)),
		env.DB.prepare("INSERT OR IGNORE INTO meta (k, v) VALUES (?, ?)").bind(src === "5t" ? "since" : "since_" + src, String(time)),
	];
	await env.DB.batch(st);
	// Le rilevazioni grezze servono solo per analisi future: tengo gli ultimi 120 giorni.
	if (src === "5t" && slot === 6 && new Date(time).getUTCMinutes() < 5) {
		await env.DB.prepare("DELETE FROM samples WHERE ts < ?").bind(time - 120 * 86400000).run();
	}
}

// Medie per tutti i parcheggi nella mezz'ora attuale e in quella tra un'ora.
async function estimates(env: Env): Promise<Response> {
	await ensureSchema(env.DB);
	const now = romeSlot(new Date());
	const later = romeSlot(new Date(Date.now() + 3600000));
	const { results } = await env.DB.prepare(
		"SELECT id, dow, slot, n, sum FROM stats WHERE (dow = ? AND slot = ?) OR (dow = ? AND slot = ?)",
	).bind(now.dow, now.slot, later.dow, later.slot).all<{ id: string; dow: number; slot: number; n: number; sum: number }>();
	const parks: Record<string, { now?: { avg: number; n: number }; later?: { avg: number; n: number } }> = {};
	for (const r of results) {
		const key = r.dow === now.dow && r.slot === now.slot ? "now" : "later";
		(parks[r.id] ??= {})[key] = { avg: Math.round(r.sum / r.n), n: r.n };
	}
	const { results: m } = await env.DB.prepare("SELECT k, v FROM meta WHERE k LIKE 'since%'").all<{ k: string; v: string }>();
	const sinceBy: Record<string, number> = {};
	for (const r of m) sinceBy[r.k === "since" ? "5t" : r.k.slice(6)] = Number(r.v);
	return Response.json(
		{ since: sinceBy["5t"] ?? null, sinceBy, now, later, parks },
		{ headers: { ...CORS, "Cache-Control": "public, max-age=600" } },
	);
}

// Andamento di un parcheggio: medie per giorno della settimana e mezz'ora, più le rilevazioni delle ultime 24 ore.
async function history(env: Env, id: string): Promise<Response> {
	await ensureSchema(env.DB);
	const { results: st } = await env.DB.prepare("SELECT dow, slot, n, sum FROM stats WHERE id = ?").bind(id)
		.all<{ dow: number; slot: number; n: number; sum: number }>();
	const { results: rec } = await env.DB.prepare("SELECT ts, free FROM samples WHERE id = ? AND ts >= ? ORDER BY ts").bind(id, Date.now() - 86400000)
		.all<{ ts: number; free: number }>();
	const days: { slot: number; avg: number; n: number }[][] = Array.from({ length: 7 }, () => []);
	for (const r of st) days[r.dow].push({ slot: r.slot, avg: Math.round(r.sum / r.n), n: r.n });
	days.forEach((d) => d.sort((x, y) => x.slot - y.slot));
	return Response.json({ id, days, recent: rec.map((r) => [r.ts, r.free]) }, { headers: { ...CORS, "Cache-Control": "public, max-age=300" } });
}

export default {
	async fetch(request, env) {
		if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
		if (request.method !== "GET") return new Response("Metodo non consentito", { status: 405, headers: CORS });
		const url = new URL(request.url);
		if (url.pathname === "/stime") {
			try { return await estimates(env); }
			catch { return new Response("Stime non disponibili", { status: 503, headers: CORS }); }
		}
		if (url.pathname === "/storico") {
			const id = url.searchParams.get("id") || "";
			if (!/^[\w.:-]{1,80}$/.test(id)) return new Response("Parcheggio non valido", { status: 400, headers: CORS });
			try { return await history(env, id); }
			catch { return new Response("Storico non disponibile", { status: 503, headers: CORS }); }
		}
		if (url.pathname === "/traffico") {
			const r = await fetch("https://opendata.5t.torino.it/get_fdt", { cf: { cacheTtl: 120, cacheEverything: true } });
			if (!r.ok) return new Response("5T non disponibile", { status: 502, headers: CORS });
			return Response.json(parseTraffic(await r.text()), { headers: { ...CORS, "Cache-Control": "public, max-age=120" } });
		}
		const upstream = await fetch(UPSTREAM, { cf: { cacheTtl: 60, cacheEverything: true } });
		if (!upstream.ok) return new Response("5T non disponibile", { status: 502, headers: CORS });
		return new Response(await upstream.text(), {
			headers: { ...CORS, "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=60" },
		});
	},
	async scheduled(_controller, env, ctx) {
		ctx.waitUntil(record(env));
	},
} satisfies ExportedHandler<Env>;
