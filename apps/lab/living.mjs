import { strict as assert } from "node:assert";
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
try {
	const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
	const errors = [];
	page.on("pageerror", (e) => {
		errors.push(e.message);
		console.error(e.message);
	});
	await page.goto(process.env.LAB_URL || "http://localhost:5190");
	const tap = (id) => page.tap("#" + id);
	const state = () => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__.state);
	const trial = async (id) => {
		await tap("blueprints");
		await tap("examples");
		await tap(id);
	};
	const shot = (name) => page.screenshot({ path: "artifacts/run/life-" + name + ".png" });
	await trial("chase");
	await shot("start");
	// Restore an older chamber with the shorter Windigo standing on the floor.
	await page.evaluate(() => {
		const save = JSON.parse(localStorage.getItem("havocBuild"));
		save.poses[save.actors[1].index][1] = 1.41;
		delete save.actors;
		localStorage.setItem("havocBuild.blueprint", JSON.stringify(save));
	});
	await tap("blueprints");
	await tap("load-plan");
	const monster = (await state()).actors[1];
	assert.equal(monster.kind, "windigo");
	assert(Math.abs(monster.y - 1.8) < 0.01);
	await tap("toolbox");
	for (const name of ["builder", "windigo", "blob", "cat", "rabbit"]) {
		const portrait = page.locator(`#${name} img`);
		await portrait.evaluate(async (image) => image.decode());
		const { naturalWidth, naturalHeight, height } = await portrait.evaluate((image) => ({
			naturalWidth: image.naturalWidth,
			naturalHeight: image.naturalHeight,
			height: image.height,
		}));
		assert(
			Math.max(naturalWidth, naturalHeight) >= 512 && Math.min(naturalWidth, naturalHeight) >= 320 && height >= 80,
			`Missing or undersized ${name} portrait`,
		);
	}
	await page.locator("#rabbit").scrollIntoViewIfNeeded();
	await shot("characters");
	await tap("done");
	const wear = async (id) => {
		await tap("toolbox");
		await tap("wear_" + id);
		await page.touchscreen.tap(256, 577);
		assert.equal((await state()).actors[0].gear, id);
	};
	await wear("bare");
	await wear("mallet");
	await page.reload();
	await page.waitForSelector("#toolbox");
	assert.equal((await state()).actors[0].gear, "mallet");
	await wear("saber");
	await wear("sword");
	assert.equal((await state()).actors[0].gear, "sword");
	await tap("pause");
	await page.waitForFunction(() => {
		const s = window.__THREE_GAME_DIAGNOSTICS__.state;
		return !s.links && s.actors[1].x > -5;
	});
	await trial("mutants");
	await tap("pause");
	await page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__.state.actors.every((a) => a.form));
	await tap("pause");
	await shot("forms");
	assert.deepEqual(
		(await state()).actors.map((a) => a.form),
		["uranium", "radium"],
	);
	await page.reload();
	await page.waitForSelector("#toolbox");
	assert.deepEqual(
		(await state()).actors.map((a) => a.form),
		["uranium", "radium"],
	);
	await trial("fetch");
	await tap("pause");
	await page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__.state.actors.every((a) => a.clock >= 7), null, { timeout: 60000 });
	await tap("pause");
	await shot("nap");
	const cat = (await state()).actors[0];
	await tap("grab");
	await page.touchscreen.tap(195 + (cat.x * 390) / 19, 599 - (cat.y * 390) / 19);
	assert.equal((await state()).actors[0].clock, 0);
	// A v2 chamber has poses and kinds without actor metadata.
	await page.evaluate(() => {
		const plan = JSON.parse(localStorage.getItem("havocBuild"));
		delete plan.actors;
		localStorage.setItem("havocBuild.blueprint", JSON.stringify(plan));
	});
	await tap("blueprints");
	await tap("load-plan");
	assert.deepEqual(
		(await state()).actors.map((a) => a.kind),
		["cat", "rabbit"],
	);
	assert.deepEqual(errors, []);
} finally {
	await browser.close();
}
