import { defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

// Ponte per i posti liberi 5T: rende leggibile dal browser il feed dei parcheggi di Torino.
export default defineConfig({
	worker: {
		name: "parkfinder-5t",
		compatibilityDate: "2026-11-27",
		entrypoint,
	},
});
