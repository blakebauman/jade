// Checks that a release arrived: the site answers, and every script, stylesheet, font and model it serves is the one
// that was built. For a minute or so after a deploy some servers answer for a new file with the app's page, so it
// asks again until all of them have been right three times running, for up to five minutes.
//
//   node .github/scripts/check-live.mjs <origin> <folder of built assets>
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const [origin, dir] = process.argv.slice(2);
if (!origin || !dir) throw new Error("Usage: check-live.mjs <origin> <folder of built assets>");
const MINUTES = Number(process.env.CHECK_MINUTES ?? 5);
const PAUSE_MS = Number(process.env.CHECK_PAUSE_MS ?? 10_000);

const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const get = (path) => fetch(new URL(path, origin), { signal: AbortSignal.timeout(20_000), cache: "no-store" });

const files = [];
for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
	if (!entry.isFile() || !/\.(js|css|woff2|glb)$/.test(entry.name)) continue;
	const path = join(entry.parentPath, entry.name);
	files.push({ path: relative(dir, path), sha: hash(await readFile(path)) });
}
if (!files.some((f) => f.path.endsWith(".js"))) throw new Error(`No built scripts in ${dir}`);

/** What's wrong right now, a line each. */
async function problems() {
	const wrong = [];
	const check = async (name, test) => {
		try {
			const problem = await test();
			if (problem) wrong.push(`${name}: ${problem}`);
		} catch (error) {
			wrong.push(`${name}: ${error.message}`);
		}
	};
	await check("/health", async () => {
		const res = await get("/health");
		await res.arrayBuffer();
		return res.ok ? null : `status ${res.status}`;
	});
	const left = [...files];
	const worker = async () => {
		for (let f = left.pop(); f; f = left.pop()) {
			const { path, sha } = f;
			await check(path, async () => {
				const res = await get(path);
				const body = Buffer.from(await res.arrayBuffer());
				return hash(body) === sha ? null : `not the built file (status ${res.status}, ${res.headers.get("content-type")})`;
			});
		}
	};
	await Promise.all(Array.from({ length: 12 }, worker));
	return wrong;
}

const until = Date.now() + MINUTES * 60_000;
let good = 0;
for (;;) {
	const wrong = await problems();
	good = wrong.length ? 0 : good + 1;
	console.log(wrong.length ? `${wrong.length} wrong, such as ${wrong[0]}` : `All ${files.length} files are right (${good} of 3)`);
	if (good === 3) break;
	if (Date.now() > until) {
		console.log(wrong.join("\n"));
		console.log(`::error::The release is out, but ${origin} still isn't serving all of it. See the list above.`);
		process.exit(1);
	}
	await wait(PAUSE_MS);
}
