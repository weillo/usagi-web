import express from "express";
import cors from "cors";
import { discoverParsers } from "./parser/registry";
import { apiRouter } from "./routes";

/**
 * Usagi parser backend — Node.js server-side execution of the ported
 * tsuki/Kotatsu ("uma") parsers. The SvelteKit frontend is a static SPA and
 * talks to this server exclusively through the REST API under /api.
 */

async function main() {
	await discoverParsers();

	const app = express();
	app.use(cors()); // CORS at the API boundary for frontend -> backend calls
	app.use(express.json());

	app.get("/health", (_req, res) => res.json({ ok: true }));
	app.use("/api", apiRouter);

	app.use((_req, res) => res.status(404).json({ error: "Not found" }));

	const port = Number(process.env.PORT ?? 3001);
	app.listen(port, () => {
		console.log(`[server] Usagi parser backend listening on http://localhost:${port}`);
	});
}

main().catch((err) => {
	console.error("Fatal startup error:", err);
	process.exit(1);
});
