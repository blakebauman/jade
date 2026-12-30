/**
 * Plays the production build for ten minutes with real mouse and keys, and reports anything the browser complained of.
 *   npx vite build && npx vite preview --port 4197 --strictPort   (in another terminal)
 *   node scripts/soak.mjs [minutes]
 */
import { chromium } from "@playwright/test";

const minutes = Number(process.argv[2] ?? 10);
const browser = await chromium.launch({
	args: ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "darwin" ? ["--use-angle=metal"] : [])],
	channel: "chromium",
});
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const heard = [];
page.on("console", (m) => ["error", "warning"].includes(m.type()) && heard.push(`${m.type()}: ${m.text().slice(0, 300)}`));
page.on("pageerror", (e) => heard.push(`page: ${e.message}`));
page.on("requestfailed", (r) => heard.push(`request: ${r.url()}`));
await page.goto("http://localhost:4197/?qa");
await page.waitForFunction(() => window.lumen?.game.ready);
const look = () =>
	page.evaluate(() => {
		const { game } = window.lumen;
		const { memory, programs } = game.view.renderer.info;
		return {
			day: Math.floor(game.city.step / 8),
			people: game.city.totals.people,
			geometries: memory.geometries,
			textures: memory.textures,
			programs: programs.length,
			heap: Math.round(performance.memory.usedJSHeapSize / 1e6),
		};
	});
const [w, h] = [1440, 900];
let seed = 11;
const rnd = (a, b) => {
	seed = (seed * 16807) % 2147483647;
	return a + (seed / 2147483647) * (b - a);
};
const end = Date.now() + minutes * 60_000;
const rows = [await look()];
let acts = 0;
let next = Date.now() + 60_000;
const states = ["early", "crisis", "dense", "night"];
while (Date.now() < end) {
	const step = acts++ % 9;
	if (acts % 120 === 1) await page.evaluate((s) => window.lumen.state(s), states[Math.floor(acts / 120) % states.length]);
	if (step < 5) {
		await page.keyboard.press(String(Math.floor(rnd(1, 9.99))));
		await page.mouse.move(rnd(200, w - 200), rnd(260, h - 260));
		await page.mouse.down();
		await page.mouse.move(rnd(200, w - 200), rnd(260, h - 260), { steps: 8 });
		await page.mouse.up();
	} else if (step === 5) await page.mouse.wheel(0, rnd(-500, 500));
	else if (step === 6) await page.keyboard.press("Control+z");
	else if (step === 7) await page.keyboard.press(rnd(0, 1) > 0.5 ? "q" : "e");
	else await page.evaluate(() => (window.lumen.game.sheet || window.lumen.game.city.over ? null : window.lumen.game.setSpeed(3)));
	await page.keyboard.press("Escape");
	if (await page.evaluate(() => !!window.lumen.game.sheet)) await page.keyboard.press("Escape");
	await page.waitForTimeout(250);
	if (Date.now() > next) {
		next += 60_000;
		rows.push(await look());
		if (rows.length === 6) {
			await page.reload();
			await page.waitForFunction(() => window.lumen?.game.ready);
		}
	}
}
rows.push(await look());
console.table(rows);
console.log(`${minutes} minutes, ${acts} actions, ${heard.length} complaints`);
for (const x of new Set(heard)) console.log(x);
await browser.close();
process.exit(heard.length ? 1 : 0);
