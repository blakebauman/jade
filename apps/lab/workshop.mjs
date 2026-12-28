import { strict as assert } from "node:assert";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
try {
	await mkdir("artifacts/run", { recursive: true });
	const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
	const errors = [];
	page.on("pageerror", (e) => errors.push(e.message));
	await page.goto(process.env.LAB_URL || "http://localhost:5190");
	const tap = (id) => page.tap(`#${id}`);
	const choose = async (id) => {
		await tap("toolbox");
		await tap(id);
	};
	const shot = (name) => page.screenshot({ path: `artifacts/run/tools-${name}.png` });
	const state = () => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__.state);
	await tap("pause");
	await tap("toolbox");
	await shot("drawer");
	await tap("scene-forest");
	await tap("blueprints");
	await tap("examples");
	await tap("party");
	await shot("forest");
	await choose("turn");
	await page.touchscreen.tap(31, 560);
	await tap("blueprints");
	await tap("save-plan");
	const plan = await page.evaluate(() => JSON.parse(localStorage.getItem("havocBuild.blueprint")));
	assert(Math.abs(plan.poses[0][2] + Math.PI / 4) < 0.01);
	await choose("scene-orbit");
	await shot("orbit");
	await tap("toolbox");
	await page.setInputFiles("#photo", "src/assets/doctor.webp");
	await page.waitForSelector("#workshop", { state: "hidden" });
	await tap("toolbox");
	assert.equal(await page.getAttribute("#scene-picture", "aria-pressed"), "true");
	await tap("done");
	await page.reload();
	await page.waitForSelector("#toolbox");
	assert.equal(await page.getAttribute("#scene-orbit", "aria-pressed"), "true");
	assert.equal((await state()).physics.bodies, 8);
	await tap("blueprints");
	await tap("examples");
	await tap("rover");
	await choose("snip");
	await page.touchscreen.tap(72, 570);
	assert.equal((await state()).links, 0);
	await choose("hammer");
	await page.touchscreen.tap(72, 570);
	assert.equal(await page.textContent("#notice"), "Hammer hit");
	const items = await page.locator("#extras button").evaluateAll((nodes) => nodes.map((n) => n.id));
	for (const [i, id] of items.entries()) {
		await choose(id);
		await page.touchscreen.tap(60 + (i % 5) * 62, 225 + Math.floor(i / 5) * 72);
	}
	assert.equal((await state()).physics.bodies, 19 + items.length);
	await page.reload();
	await page.waitForSelector("#toolbox");
	assert.equal((await state()).physics.bodies, 19 + items.length);
	await tap("pause");
	await page.waitForTimeout(1200);
	assert(!(await state()).escaped);
	// Drop a sword on the left crate of a linked pair.
	await page.evaluate((blueprint) => {
		localStorage.setItem(
			"havocBuild.blueprint",
			JSON.stringify({
				...blueprint,
				actors: undefined,
				kinds: ["crate", "crate", "sword"],
				links: [[0, 1]],
				poses: [
					[-1, 0.68],
					[1, 0.68],
					[-1, 5],
				].map(([x, y]) => [x, y, 0, 0, 0, 0, -1, 0]),
			}),
		);
	}, plan);
	await tap("blueprints");
	await tap("load-plan");
	assert.equal((await state()).links, 1);
	await tap("pause");
	await page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__.state.links === 0);
	assert((await state()).score >= 25);
	await tap("toolbox");
	await tap("snap");
	await tap("done");
	assert((await state()).paused);
	assert(await page.locator("#grid").isVisible());
	await tap("blueprints");
	await tap("examples");
	await tap("empty");
	assert.equal((await state()).physics.bodies, 0);
	await choose("wall");
	await page.touchscreen.tap(195, 387);
	await choose("turn");
	await page.touchscreen.tap(195, 387);
	await page.touchscreen.tap(195, 387);
	await choose("copy");
	await page.touchscreen.tap(195, 387);
	await page.touchscreen.tap(118, 386);
	await page.touchscreen.tap(272, 388);
	await shot("shelves");
	await page.reload();
	await page.waitForSelector("#toolbox");
	const shelves = await page.evaluate(() => JSON.parse(localStorage.getItem("havocBuild")));
	assert.deepEqual(shelves.kinds, ["wall", "wall", "wall"]);
	for (const [x, y, angle] of shelves.poses) {
		assert.equal(x * 2, Math.round(x * 2));
		assert.equal(y, shelves.poses[0][1]);
		assert.equal(y * 2, Math.round(y * 2));
		assert(Math.abs(angle + Math.PI / 2) < 0.01);
	}
	assert.equal((await state()).physics.bodies, 3);
	assert.deepEqual(errors, []);
	console.log("Workshop passed", items.length, "toys");
} finally {
	await browser.close();
}
