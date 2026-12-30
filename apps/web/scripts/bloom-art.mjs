import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { cloudflare } from "@cloudflare/vite-plugin";
import { bindings } from "cf/config";
import { createServer } from "vite";
import { books } from "../../bloom/artwork/briefs.mjs";
import collections from "../../bloom/src/collections.json" with { type: "json" };

const published = new Set(collections.flatMap((book) => book.sheets.map((sheet) => sheet.id)));
const ids = Object.values(books).flatMap(Object.keys);
const args = process.argv.slice(2);
if (args.shift() !== "--generate" || !args.length || args.some((id) => !ids.includes(id)) || new Set(args).size !== args.length)
	throw Error("Specify --generate and unique brief IDs");
const dir = "../bloom/artifacts/drafts";
mkdirSync(dir, { recursive: true });
// An existing draft never incurs a second charge. Avoid opening a remote session for a no-op.
const pending = args.filter((id) => !published.has(id) && !existsSync(`${dir}/${id}.json`));
if (!pending.length) {
	console.log("All requested sheets are already published or drafted.");
	process.exit(0);
}
if (process.env.JADE_LOCAL_ONLY === "1" || process.env.CI) throw Error("Remote drafting is disabled in CI and local-only mode");
const nonce = crypto.randomUUID();
const server = await createServer({
	configFile: false,
	optimizeDeps: { noDiscovery: true, include: [] },
	logLevel: "error",
	server: { host: "127.0.0.1", port: 5218, strictPort: true, cors: false },
	plugins: [
		cloudflare({
			types: { generate: false },
			inspectorPort: false,
			persistState: false,
			remoteBindings: true,
			config: () => ({
				worker: {
					name: "bloom-drafts",
					entrypoint: "./scripts/bloom-worker.mjs",
					compatibilityDate: "2026-08-22",
					env: { AI: bindings.ai({ dev: { remote: true } }), NONCE: bindings.text(nonce) },
				},
			}),
		}),
	],
});
try {
	await server.listen();
	async function draft(id) {
		const path = `${dir}/${id}.json`;
		if (existsSync(path)) return;
		const response = await fetch(`http://127.0.0.1:5218/${id}`, {
			method: "POST",
			headers: { "x-art-session": nonce },
			signal: AbortSignal.timeout(90000),
		});
		if (!response.ok) throw Error(`${id} failed: ${response.status}`);
		const result = await response.json();
		if (!Array.isArray(result.parts)) throw Error("Missing geometry");
		writeFileSync(path, JSON.stringify(result), { flag: "wx" });
		console.log(id, result.model, result.parts.length);
	}
	await Promise.all(
		Array.from({ length: 3 }, async () => {
			while (pending.length) {
				const id = pending.shift();
				try {
					await draft(id);
				} catch (e) {
					console.error(id, e.message);
					process.exitCode = 1;
				}
			}
		}),
	);
} finally {
	await server.close();
}

// The remote binding keeps its proxy alive after Vite closes. All files are written synchronously above.
process.exit(process.exitCode ?? 0);
