import { api, site } from "@jade/api";

// Durable Object classes the Worker hosts (cloudflare.config.ts binds them).
export { WoodsWorld } from "@jade/api";

// This version's files are served before this runs (see cloudflare.config.ts), so it sees /api/*, /health, the app's
// screens and files that belong to another release.
export default {
	fetch(request, env, ctx) {
		const { pathname } = new URL(request.url);
		return pathname.startsWith("/api/") || pathname === "/health" ? api.fetch(request, env, ctx) : site(request, env);
	},
} satisfies ExportedHandler<Env>;
