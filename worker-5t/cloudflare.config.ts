import { bindings, defineConfig, triggers } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

// Ponte per i posti liberi 5T e storico per le stime "di solito a quest'ora".
export default defineConfig({
	worker: {
		name: "parkfinder-5t",
		compatibilityDate: "2026-11-27",
		entrypoint,
		env: {
			// Database D1 (piano gratuito): rilevazioni e medie per giorno della settimana e mezz'ora.
			DB: bindings.d1({ name: "parkfinder-storico" }),
		},
		// Ogni 5 minuti, come l'aggiornamento di 5T.
		triggers: [triggers.scheduled({ schedule: "*/5 * * * *" })],
	},
});
