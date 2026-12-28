import { strict as assert } from "node:assert";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
try {
	const errors = [];
	const page = await browser.newPage({ hasTouch: true, viewport: { width: 390, height: 844 } });
	page.on("pageerror", (e) => errors.push(e.message));
	await page.goto(process.env.LAB_URL || "http://localhost:5190");
	await page.waitForSelector("#grab");
	const state = () => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__.state);
	const results = [];
	for (const [width, height] of [
		[390, 844],
		[844, 390],
		[390, 844],
		[1280, 720],
	]) {
		await page.setViewportSize({ width, height });
		await page.waitForTimeout(250);
		assert.equal((await state()).physics.bodies, 27);
		await page.tap("#reset");
		await page.tap("#gravity");
		assert.equal((await state()).gravity, 0);
		await page.tap("#gravity");
		const {
			extent: [half, ceiling],
		} = await state();
		const scale = width / (2 * (half + 0.06));
		const floor = (await page.locator("#tools").boundingBox()).y - Math.min(55, height * 0.064);
		await page.touchscreen.tap(width / 2 + 0.55 * scale, floor - 0.6 * ceiling * scale);
		assert.equal((await state()).held, false);
		await page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__.state.score > 0, null, { timeout: 6000 });
		const stats = await page.evaluate(async () => {
			const now = () => new Promise((resolve) => requestAnimationFrame(resolve));
			const start = await now();
			let t = start;
			const samples = [];
			while (t - start < 1500) {
				const next = await now();
				samples.push(next - t);
				t = next;
			}
			samples.sort((a, b) => a - b);
			return {
				fps: Math.round((1000 * samples.length) / (t - start)),
				p95ms: samples[Math.floor(samples.length * 0.95)],
				renderer: window.__THREE_GAME_DIAGNOSTICS__.renderer,
			};
		});
		const current = await state();
		assert(!current.escaped);
		results.push({ width, height, ...stats, current });
		await page.tap("#reset");
	}
	assert.deepEqual(errors, []);
	await mkdir("artifacts/run", { recursive: true });
	await writeFile("artifacts/run/rotation.json", JSON.stringify(results, null, 2));
	console.log(results.map((r) => [r.width, r.fps, r.p95ms]));
} finally {
	await browser.close();
}
