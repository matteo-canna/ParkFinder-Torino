// Cloudflare Worker (piano gratuito): legge i posti liberi dei parcheggi di Torino da 5T
// e li rende leggibili dall'app. 5T non permette la lettura diretta dal browser (manca l'intestazione CORS).
const UPSTREAM = 'https://opendata.5t.torino.it/get_pk';

export default {
  async fetch(request, env, ctx) {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET' };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    const upstream = await fetch(UPSTREAM, { cf: { cacheTtl: 60, cacheEverything: true } });
    if (!upstream.ok) return new Response('5T non disponibile', { status: 502, headers: cors });
    return new Response(await upstream.text(), {
      headers: { ...cors, 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=60' }
    });
  }
};
