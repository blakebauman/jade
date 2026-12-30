import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";

/** Where the browser's files were built to, for `checksums`. */
let built = "";
const builtTo: Plugin = {
	name: "jade-built-to",
	applyToEnvironment: (env) => env.name === "client",
	writeBundle(options) {
		built = options.dir ?? "";
	},
};

/**
 * `vite preview` gives a file the same ETag for as long as it runs, so a browser would be told that a changed service
 * worker hasn't. Always sent whole, one released under it (e2e/update.spec.ts) is found, as in production.
 */
const freshWorker: Plugin = {
	name: "jade-fresh-worker",
	configurePreviewServer(server) {
		server.middlewares.use("/sw.js", (req, _res, next) => {
			delete req.headers["if-none-match"];
			next();
		});
	},
};

/** What the service worker checks before keeping a file. Not the page or the pictures, which a proxy may rewrite. */
const CHECKED = /\.(js|css|woff2|glb)$/;

/**
 * Gives each file the service worker keeps its checksum. Just after a release a server without the new files answers
 * with the page and a 200, and without this it would be kept as the script for good. With it the install fails, the
 * old version carries on, and the browser tries again on the next visit.
 */
async function checksums<T extends { url: string }>(entries: T[]) {
	if (!built) throw new Error("The service worker was made before the browser's files were built");
	const manifest = await Promise.all(
		entries.map(async (entry) => {
			if (!CHECKED.test(entry.url)) return entry;
			const file = await readFile(join(built, entry.url));
			return { ...entry, integrity: `sha384-${createHash("sha384").update(file).digest("base64")}` };
		}),
	);
	return { manifest };
}

export default defineConfig({
	resolve: { tsconfigPaths: true },
	server: { port: 5190, strictPort: true },
	plugins: [
		freshWorker,
		tanstackRouter({ target: "react", autoCodeSplitting: true }),
		react(),
		tailwindcss(),
		// JADE_LOCAL_ONLY=1 (CI e2e) turns off remote bindings, so the dev server starts without Cloudflare credentials.
		// Workers AI then isn't reachable; e2e stubs speech and word info in the browser, and the client falls back.
		cloudflare({ remoteBindings: process.env.JADE_LOCAL_ONLY !== "1" }),
		builtTo,
		VitePWA({
			// A new version waits until someone presses "Update now", or the app is closed: it never reloads a game. The app
			// registers it itself (src/lib/updates.ts).
			registerType: "prompt",
			injectRegister: false,
			includeAssets: ["favicon.svg", "apple-touch-icon.png"],
			manifest: {
				name: "Jade's World",
				short_name: "Jade's World",
				description:
					"Play Havoc Lab, Jade’s studio and Sky City, Gobble Town, Jelly Blocks, Campfire Woods and Phoenix DJ Party, with Spelling, Math and Code to practice.",
				theme_color: "#212224",
				background_color: "#212224",
				display: "standalone",
				orientation: "any",
				id: "/",
				start_url: "/",
				icons: [
					{ src: "/icon-192.png", sizes: "192x192", type: "image/png" },
					{ src: "/icon-512.png", sizes: "512x512", type: "image/png" },
					{ src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
				],
			},
			workbox: {
				// Names the store of the app's files. Changed once, when checksums came in: a bad copy kept before then has the
				// same name as the good file, so only starting a new store clears it. The old one is deleted.
				cacheId: "jade-2",
				cleanupOutdatedCaches: true,
				// The first visit is kept for offline at once.
				clientsClaim: true,
				manifestTransforms: [checksums],
				navigateFallback: "/index.html",
				navigateFallbackDenylist: [/^\/api\//, /^\/health$/],
				globPatterns: ["**/*.{js,css,html,svg,png,webp,woff2,glb}"],
				// Basic Latin type only: latin-ext and the other scripts' subsets load on demand (unicode-range) and would only weigh down the
				// install on a phone. Splash screens are fetched by iOS itself when the app is added, never by the app.
				globIgnores: ["**/*-{latin-ext,cyrillic,cyrillic-ext,greek,greek-ext,vietnamese,hebrew}-*.woff2", "splash/**"],
				runtimeCaching: [
					{
						// The games' recorded sounds (about 1.6MB, so not precached). Their names are hashed, so a copy never goes
						// stale; once a game has been played online, it sounds the same offline.
						urlPattern: ({ url }) => url.pathname.startsWith("/assets/") && url.pathname.endsWith(".mp3"),
						handler: "CacheFirst",
						options: {
							cacheName: "jade-game-audio",
							expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 365 },
							cacheableResponse: { statuses: [200] },
						},
					},
					{
						// Spoken words never change for a given text+voice; once heard, a round replays offline.
						urlPattern: ({ url }) => url.pathname === "/api/tts",
						handler: "CacheFirst",
						options: {
							cacheName: "jade-tts",
							expiration: { maxEntries: 3000, maxAgeSeconds: 60 * 60 * 24 * 180 },
							cacheableResponse: { statuses: [200] },
						},
					},
					{
						// The family's data, last copy kept so the app opens and rounds start offline (progress feeds levels
						// and review; /api/parent keeps the PIN gate up). Cleared on sign-out: keep the name in step with DATA_CACHE
						// in src/lib/device.ts.
						urlPattern: ({ url, request }) =>
							request.method === "GET" &&
							(url.pathname.startsWith("/api/words/") ||
								/^\/api\/lists(\/|$)/.test(url.pathname) ||
								/^\/api\/children(\/[^/]+\/progress)?$/.test(url.pathname) ||
								url.pathname === "/api/parent"),
						handler: "NetworkFirst",
						options: { cacheName: "jade-data", networkTimeoutSeconds: 4, cacheableResponse: { statuses: [200] } },
					},
					{
						// Roxy's studio and the kid's Play status. Their `?day=` changes daily, so offline they match whatever day was
						// last loaded.
						urlPattern: ({ url, request }) => request.method === "GET" && /^\/api\/children\/[^/]+\/(roxy|play)$/.test(url.pathname),
						handler: "NetworkFirst",
						options: {
							cacheName: "jade-data",
							networkTimeoutSeconds: 4,
							cacheableResponse: { statuses: [200] },
							matchOptions: { ignoreSearch: true },
						},
					},
				],
			},
		}),
	],
});
