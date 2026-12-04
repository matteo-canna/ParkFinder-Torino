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
