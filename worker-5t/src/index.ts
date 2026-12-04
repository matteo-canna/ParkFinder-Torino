// ParkFinder – ponte 5T e storico dei posti liberi di Torino.
// GET /        → feed XML di 5T con l'intestazione CORS (come prima).
// GET /stime   → medie storiche dei posti liberi per ogni parcheggio, adesso e tra un'ora.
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

async function ensureSchema(db: D1Database) {
	await db.batch(SCHEMA.map((s) => db.prepare(s)));
}

// Salva una rilevazione: niente doppioni se 5T non ha ancora aggiornato.
async function record(env: Env) {
	const res = await fetch(UPSTREAM);
	if (!res.ok) return;
	const { time, parks } = parseFeed(await res.text());
	if (!Number.isFinite(time) || !parks.length) return;
	await ensureSchema(env.DB);
	const last = await env.DB.prepare("SELECT v FROM meta WHERE k = 'last'").first<{ v: string }>();
	if (last && Number(last.v) >= time) return;
	const { dow, slot } = romeSlot(new Date(time));
	const st = [
		...parks.map((p) => env.DB.prepare("INSERT OR IGNORE INTO samples (ts, id, free) VALUES (?, ?, ?)").bind(time, p.id, p.free)),
		...parks.map((p) => env.DB.prepare(
			"INSERT INTO stats (id, dow, slot, n, sum) VALUES (?, ?, ?, 1, ?) ON CONFLICT (id, dow, slot) DO UPDATE SET n = n + 1, sum = sum + excluded.sum",
		).bind(p.id, dow, slot, p.free)),
		env.DB.prepare("INSERT INTO meta (k, v) VALUES ('last', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(String(time)),
		env.DB.prepare("INSERT OR IGNORE INTO meta (k, v) VALUES ('since', ?)").bind(String(time)),
	];
	await env.DB.batch(st);
	// Le rilevazioni grezze servono solo per analisi future: tengo gli ultimi 120 giorni.
	if (slot === 6 && new Date(time).getUTCMinutes() < 5) {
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
	const since = await env.DB.prepare("SELECT v FROM meta WHERE k = 'since'").first<{ v: string }>();
	return Response.json(
		{ since: since ? Number(since.v) : null, now, later, parks },
		{ headers: { ...CORS, "Cache-Control": "public, max-age=600" } },
	);
}

export default {
	async fetch(request, env) {
		if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
		if (request.method !== "GET") return new Response("Metodo non consentito", { status: 405, headers: CORS });
		if (new URL(request.url).pathname === "/stime") {
			try { return await estimates(env); }
			catch { return new Response("Stime non disponibili", { status: 503, headers: CORS }); }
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
