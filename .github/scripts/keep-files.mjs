// Keeps a build's files in R2 before it's deployed. While a release spreads, some of Cloudflare's servers still run the
// version before it and are asked for files it doesn't have; the Worker gets them from here (packages/api/src/site.ts).
// It also serves pages left open since an older release, so nothing is deleted. A file's name has its contents' hash
// in it, so one that's already there is left alone.
//
//   node .github/scripts/keep-files.mjs <bucket> <folder of built assets>
//
// Needs CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID.
import { readdir, readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const [bucket, dir] = process.argv.slice(2);
const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account } = process.env;
if (!bucket || !dir) throw new Error("Usage: keep-files.mjs <bucket> <folder of built assets>");
if (!token || !account) throw new Error("CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID must be set");

const PREFIX = "app/assets/";
const TYPES = {
	".js": "text/javascript",
	".css": "text/css",
	".woff2": "font/woff2",
	".webp": "image/webp",
	".png": "image/png",
	".svg": "image/svg+xml",
	".mp3": "audio/mpeg",
	".glb": "model/gltf-binary",
	".json": "application/json",
	".wasm": "application/wasm",
};
const base = `${process.env.CLOUDFLARE_API_BASE_URL ?? "https://api.cloudflare.com/client/v4"}/accounts/${account}/r2/buckets/${bucket}/objects`;

/** A call, tried again if the server is busy or doesn't answer. */
async function call(url, init = {}) {
	for (let go = 1; ; go++) {
		let problem;
		try {
			const res = await fetch(url, {
				...init,
				headers: { ...init.headers, Authorization: `Bearer ${token}` },
				signal: AbortSignal.timeout(60_000),
			});
			if (res.ok) return await res.json();
			problem = new Error(
				`${init.method ?? "GET"} ${new URL(url).pathname.split("/objects")[1] || "objects"}: ${res.status} ${await res.text()}`,
			);
			if (res.status !== 429 && res.status < 500) go = 4;
		} catch (error) {
			problem = error;
		}
		if (go >= 4) throw problem;
		await wait(go * 2000);
	}
}

const kept = new Set();
for (let cursor = ""; ; ) {
	const page = await call(`${base}?${new URLSearchParams({ prefix: PREFIX, per_page: "1000", ...(cursor && { cursor }) })}`);
	for (const o of page.result) kept.add(o.key);
	cursor = page.result_info?.cursor;
	if (!cursor || page.result_info?.is_truncated === false) break;
}

const names = (await readdir(join(dir, "assets"), { withFileTypes: true })).filter((f) => f.isFile()).map((f) => f.name);
if (!names.some((n) => n.endsWith(".js"))) throw new Error(`No built scripts in ${dir}/assets`);
const left = names.filter((n) => !kept.has(PREFIX + n));
const total = left.length;
await Promise.all(
	Array.from({ length: 8 }, async () => {
		for (let name = left.pop(); name; name = left.pop()) {
			const type = TYPES[extname(name)];
			if (!type) throw new Error(`What type is ${name}? Add it to TYPES.`);
			await call(`${base}/${encodeURIComponent(PREFIX + name)}`, {
				method: "PUT",
				headers: { "Content-Type": type },
				body: await readFile(join(dir, "assets", name)),
			});
		}
	}),
);
console.log(`Kept ${total} new files; ${names.length - total} were already there.`);
