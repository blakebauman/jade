import { strict as assert } from "node:assert";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
try {
	await mkdir("artifacts/run", { recursive: true });
	for (const [width, height] of [
		[1440, 900],
		[390, 844],
		[844, 390],
	]) {
		const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 1000 });
		const errors = [];
		page.on("pageerror", (e) => errors.push(e.message));
		await page.goto(process.env.LAB_URL || "http://localhost:5190");
		const press = (id) => page.locator(`#${id}`)[width < 1000 ? "tap" : "click"]();
		const state = () => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__.state);
		const shot = (name) => page.screenshot({ path: `artifacts/run/${width}-${name}.png` });
		await press("blueprints");
		await press("save-plan");
		for (const [name, count] of [
			["rover", 19],
			["launch", 24],
			["chain", 41],
		]) {
			await press("blueprints");
			await press("examples");
			if (name === "rover") {
				await shot("experiments");
				await press("back-plan");
				await press("examples");
			}
			await press(name);
			const start = await state();
			assert(start.paused);
			assert.equal(start.physics.bodies, count);
			assert.equal(start.links, name === "rover" ? 2 : 0);
			await shot(name);
			await press("pause");
			await page.waitForFunction(
				(name) => {
					const s = window.__THREE_GAME_DIAGNOSTICS__.state;
					if (name === "rover") return s.beamX > -1 && s.score > 0;
					if (name === "launch") return s.score >= 30;
					return s.physics.bodies <= 35;
				},
				name,
				{ timeout: 15000 },
			);
			if (name === "rover") {
				await page.waitForTimeout(650);
				await shot("impact");
			}
			console.log(width, name, (await state()).score);
		}
		await press("blueprints");
		await press("load-plan");
		assert.equal((await state()).physics.bodies, 27);
		assert.deepEqual(errors, []);
		await page.close();
	}
} finally {
	await browser.close();
}
