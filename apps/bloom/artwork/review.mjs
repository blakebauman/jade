import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { books } from "./briefs.mjs";

const folder = "artifacts/drafts";
const output = "src/collections.json";
const [action = "review", approval] = process.argv.slice(2);
if (!["review", "approve", "check"].includes(action)) throw Error("Use review, approve or check");
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
mkdirSync(folder, { recursive: true });
const shipped = existsSync(output) ? read(output) : [];
const rows = [];
const ids = new Set();
const missing = [];
const existing = shipped.flatMap((book) => book.sheets);
for (const [book, sheets] of Object.entries(books)) {
	for (const [id, [title]] of Object.entries(sheets)) {
		if (!/^[a-z][a-z0-9-]*$/.test(id) || ids.has(id) || !title.trim()) throw Error(`Invalid or duplicate ID or title for ${id}`);
		ids.add(id);
		const file = `${folder}/${id}.json`;
		const old = existing.find((sheet) => sheet.id === id);
		const source = old ?? (action !== "check" && existsSync(file) ? read(file) : undefined);
		if (!source) {
			missing.push(id);
			continue;
		}
		const parts = source.parts.map(({ d, height, layer }) => ({ d, height, layer }));
		rows.push({ book, id, title, parts, preview: source.preview ?? parts.map((_, i) => [4, 5, 6, 2, 1, 0, 7, 3][i % 8]) });
	}
}
if (!rows.length) throw Error("No drawings to review");
const next = Object.keys(books).map((title) => ({
	title,
	sheets: rows.filter((row) => row.book === title).map(({ id, title, parts, preview }) => ({ id, title, parts, preview })),
}));
const data = JSON.stringify(next);
const digest = createHash("sha256").update(data).digest("hex").slice(0, 16);
const server = await createServer({ configFile: false, server: { host: "127.0.0.1", port: 18478, strictPort: true }, logLevel: "error" });
const browser = await chromium.launch({ channel: "chromium" });
try {
	await server.listen();
	const page = await browser.newPage({ viewport: { width: 1120, height: 760 } });
	await page.goto("http://127.0.0.1:18478/src/pages.ts");
	const report = await page.evaluate(
		async ({ rows, published }) => {
			const { maps, N, pages } = await import("/src/pages.ts");
			const reserved = pages.filter((p) => !published.includes(p.id)).map((p) => p.id);
			if (new Set(pages.map((p) => p.id)).size !== pages.length || rows.some((row) => reserved.includes(row.id)))
				throw Error("Duplicate page IDs");
			const { palettes } = await import("/src/palettes.ts");
			document.body.replaceChildren();
			document.body.style = "margin:12px;display:grid;grid-template-columns:repeat(4,1fr);gap:10px;background:#eee9e4;font:16px system-ui";
			return rows.map(({ parts, title, id, preview }) => {
				const card = document.createElement("div");
				card.style = "background:white;text-align:center;padding:8px;color:#372848";
				document.body.append(card);
				const label = document.createElement("strong");
				label.textContent = title;
				card.append(label);
				try {
					if (
						parts.length < 6 ||
						parts.length > 32 ||
						preview.length !== parts.length ||
						preview.some((i) => !Number.isInteger(i) || i < 0 || i > 9)
					)
						throw Error("Invalid count or swatches");
					for (const { d, height, layer } of parts) {
						if (!Number.isInteger(height) || height < 10 || height > 160 || !Number.isInteger(layer) || layer < 1 || layer > 6)
							throw Error("Invalid relief");
						if (typeof d !== "string" || d.length > 1400 || !/^M[0-9 ,LQC]+Z$/.test(d)) throw Error("Invalid path");
						for (const cmd of d.slice(0, -1).split(/(?=[LQC])/)) {
							const coords = cmd.slice(1).trim().split(/[ ,]+/);
							if (coords.length !== { M: 2, L: 2, Q: 4, C: 6 }[cmd[0]] || coords.some((n) => !/^\d{1,4}$/.test(n) || +n > 1000))
								throw Error(`Invalid segment ${cmd}`);
						}
					}
					const { lines, totals, pixels } = maps(parts);
					// Largest axis-aligned square fully inside each topmost region, measured in map texels.
					const widths = new Uint16Array(N * N),
						best = parts.map(() => 0);
					for (let i = 0; i < pixels.length; i++) {
						const region = pixels[i];
						if (!region) continue;
						const size =
							1 +
							(i >= N && i % N && pixels[i - 1] === region && pixels[i - N] === region && pixels[i - N - 1] === region
								? Math.min(widths[i - 1], widths[i - N], widths[i - N - 1])
								: 0);
						widths[i] = size;
						best[region - 1] = Math.max(best[region - 1], size);
					}
					const canvas = document.createElement("canvas");
					canvas.width = canvas.height = N;
					canvas.style = "width:100%;display:block";
					const ctx = canvas.getContext("2d");
					ctx.scale(N / 1000, N / 1000);
					parts.forEach((part, i) => {
						ctx.fillStyle = palettes["Flower market"][preview[i]];
						ctx.fill(new Path2D(part.d));
					});
					ctx.drawImage(lines, 0, 0, 1000, 1000);
					card.append(canvas);
					const min = Math.min(...best);
					const small = best.flatMap((w, i) => (w < 28 ? [i + 1] : []));
					card.append(`${parts.length} pieces · ${min} px min`);
					return { id, pieces: parts.length, min, small, area: Math.round(100 * (1 - totals[0] / pixels.length)) };
				} catch (e) {
					card.append(String(e));
					return { id, error: e.message };
				}
			});
		},
		{ rows, published: existing.map((sheet) => sheet.id) },
	);
	await page.screenshot({ path: `${folder}/proof.png`, fullPage: true });
	writeFileSync(`${folder}/report.json`, JSON.stringify({ digest, missing, report }, null, 2));
	console.table(report);
	if (missing.length) console.log("Missing", missing);
	if (missing.length || report.some((row) => row.error || row.small.length))
		throw Error("Review failed. Inspect artifacts/drafts/report.json");
	if (action === "approve") {
		if (approval !== digest) throw Error("Review this version before approval");
		for (const old of existing) {
			const sheet = rows.find((r) => r.id === old.id);
			if (!sheet || JSON.stringify(old.parts) !== JSON.stringify(sheet.parts)) throw Error(`Preserve existing IDs and geometry: ${old.id}`);
		}
		writeFileSync(output, `${JSON.stringify(next, null, "\t")}\n`);
	} else if (action === "check") {
		if (JSON.stringify(shipped) !== data) throw Error("Catalog does not match briefs");
	} else console.log("Inspect artifacts/drafts/proof.png before approval:", digest);
} finally {
	await browser.close();
	await server.close();
}
