import { preview } from "vite";

// Keep the lab suite independent of any other game or Jade's World already running.
const server = await preview({ preview: { port: 0 } });
try {
	process.env.LAB_URL = server.resolvedUrls.local[0];
	await import("./qa.mjs");
	await import("./experiments.mjs");
	await import("./workshop.mjs");
	await import("./library.mjs");
	await import("./rotation.mjs");
	await import("./living.mjs");
	await import("./combat.mjs");
	await import("./floors.mjs");
} finally {
	await server.close();
}
