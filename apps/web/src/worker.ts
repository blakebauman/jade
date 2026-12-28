import { api } from "@jade/api";

// Durable Object classes the Worker hosts (cloudflare.config.ts binds them).
export { WoodsWorld } from "@jade/api";

// Assets are served before this runs (see cloudflare.config.ts runWorkerFirst); the Worker only sees /api/* and /health.
export default {
	fetch: api.fetch,
} satisfies ExportedHandler<Env>;
