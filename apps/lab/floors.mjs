import { strict as assert } from "node:assert";
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
try {
	const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
	const errors = [];
	page.on("pageerror", (e) => errors.push(e.message));
	await page.goto(process.env.LAB_URL || "http://localhost:5190");
	const tap = (id) => page.tap(`#${id}`);
	const choose = async (id) => {
		await tap("toolbox");
		await tap(id);
	};
	const state = () => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__.state);
	const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("havocBuild")));
	await tap("blueprints");
	await tap("examples");
	await tap("empty");
	const base = (await page.locator("#tools").boundingBox()).y - 844 * 0.064;
	const place = (x, y) => page.touchscreen.tap(195 + (x * 390) / 19, base - (y * 390) / 19);
	await choose("snap");
	await tap("done");
	await choose("floor-wood");
	await choose("floor");
	await place(-3.1, 3.1);
	await choose("floor-ice");
	await place(0, 3);
	await choose("copy");
	await place(-3, 3);
	await place(3, 3);
	await place(6, 5);
	await choose("turn");
	await place(6, 5);
	await page.reload();
	await page.waitForSelector("#toolbox");
	const build = await saved();
	assert.deepEqual(build.floors, ["wood", "ice", "wood", "wood"]);
	assert.deepEqual(
		build.poses.map(([x, y]) => [x, y]),
		[
			[-3, 3],
			[0, 3],
			[3, 3],
			[6, 5],
		],
	);
	assert(Math.abs(build.poses[3][2] + Math.PI / 4) < 0.01);
	assert.equal(await page.getAttribute("#floor-ice", "aria-pressed"), "true");
	await tap("blueprints");
	await tap("save-plan");
	await tap("erase");
	await place(6, 5);
	assert.equal((await state()).physics.bodies, 3);
	await tap("blueprints");
	await tap("load-plan");
	assert.deepEqual((await saved()).floors, build.floors);
	await tap("blast");
	await tap("erase");
	await place(6, 5);
	assert.equal((await state()).physics.bodies, 3);
	await tap("rewind");
	assert.deepEqual((await saved()).floors, build.floors);
	assert.deepEqual((await saved()).poses, build.poses);
	await choose("windigo");
	await place(-3, 5.2);
	await choose("builder");
	await place(3, 4.4);
	await tap("grab");
	await tap("pause");
	await page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__.state.actors[0].x > -1);
	await tap("pause");
	assert((await state()).actors[0].y > 4.9);
	await tap("blueprints");
	await tap("slot-2");
	await tap("save-plan");
	const after = await page.evaluate(() => JSON.parse(localStorage.getItem("havocBuild.blueprint.2")));
	assert.deepEqual(after.poses.slice(0, 4), build.poses);
	if (process.env.LAB_FLOOR_SHOTS) {
		await page.waitForTimeout(2300);
		for (const [width, height] of [
			[390, 844],
			[844, 390],
			[834, 1194],
			[1194, 834],
			[1280, 720],
		]) {
			await page.setViewportSize({ width, height });
			await tap("toolbox");
			await page.locator("#floors").evaluate((el) => el.scrollIntoView({ block: "center" }));
			await page.screenshot({ path: `artifacts/run/floor-ui-${width}.png` });
			assert(
				await page
					.locator("#floors button")
					.evaluateAll(
						(buttons) =>
							buttons.length === 5 && buttons.every((b) => b.scrollWidth <= b.clientWidth && b.offsetWidth >= 44 && b.offsetHeight >= 44),
					),
			);
			await tap("done");
			for (const style of ["deck", "wood", "grass", "ice", "tile"]) {
				await choose(`floor-${style}`);
				await page.waitForTimeout(200);
				await page.screenshot({ path: `artifacts/run/floor-${style}-${width}.png` });
			}
		}
	}
	assert.deepEqual(errors, []);
	console.log("Floor styles, touch building, saves, platforms and undo passed");
} finally {
	await browser.close();
}
