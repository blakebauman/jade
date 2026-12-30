import { bindings, defineConfig, exports } from "cf/config";

export default defineConfig(({ mode }) => ({
	worker: {
		name: "jade",
		entrypoint: "./src/worker.ts",
		compatibilityDate: "2026-08-22",
		compatibilityFlags: ["nodejs_compat", "enable_request_signal"],
		// Built files are served by the asset layer. What isn't one wakes the Worker: the API, the app's screens (it answers
		// with the page) and another release's files (`site` in packages/api). Not notFoundHandling's
		// "single-page-application": that answers for a missing script with the page and a 200.
		assets: { runWorkerFirst: ["/api/*", "/health"] },
		observability: { enabled: true },
		// Served at https://jadesworld.app. www.jadesworld.app is attached too and 301s to the apex via a zone Redirect
		// Rule. workers.dev and per-version preview URLs are off: Better Auth trusts one origin, and previews would share
		// the production database.
		domains: ["jadesworld.app", "www.jadesworld.app"],
		workersDev: false,
		previewUrls: false,
		env: {
			ASSETS: bindings.assets(),
			// Its migrations are in packages/db/migrations; the db:migrate scripts in the root package.json name this id.
			DB: bindings.d1({ name: "jade-learning", id: "b2e97606-f398-475b-bf8f-5624091087a4" }),
			AUDIO: bindings.r2({ name: "jade-learning-audio" }),
			// Campfire Woods: one island per family (named by the parent's user id), holding what kids built and the fire.
			WOODS: bindings.durableObject({ worker: "jade", exportName: "WoodsWorld" }),
			// Workers AI always runs remotely (even in `pnpm dev`), billed per use; `remote: true` makes that explicit.
			AI: bindings.ai({ dev: { remote: true } }),
			RATE_LIMIT: bindings.rateLimit({ namespace: "4201", simple: { limit: 60, period: 60 } }),
			// Only declared secrets are read from .dev.vars, and a deploy fails if one isn't set on the Worker.
			BETTER_AUTH_SECRET: bindings.secret(),
			...(mode === "production"
				? { BETTER_AUTH_URL: bindings.text("https://jadesworld.app") }
				: {
						// Dev and `pnpm preview` take the origin from .dev.vars (.dev.vars never overrides a text value).
						BETTER_AUTH_URL: bindings.secret(),
						// Optional, so not declared for production, where a deploy keeps it if it's set. Dev warns when it's missing.
						MW_KEY: bindings.secret(),
					}),
		},
		// Every live Durable Object class. Taking one out, or changing its storage, can lose the islands kids built.
		exports: { WoodsWorld: exports.durableObject({ storage: "sqlite" }) },
	},
}));
