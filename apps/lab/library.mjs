import { strict as assert } from "node:assert";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
try {
	await mkdir("artifacts/run", { recursive: true });
	const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true });
	const errors = [];
	page.on("pageerror", (e) => errors.push(e.message));
	const tap = (id) => page.tap(`#${id}`);
	const key = "havocBuild.blueprint";
	const read = () => page.evaluate((k) => localStorage.getItem(k), key);
	await page.goto(process.env.LAB_URL || "http://localhost:5190");
	await tap("blueprints");
	await tap("save-plan");
	// Simulate an existing unnamed blueprint from the single-slot lab.
	await page.evaluate((k) => {
		const old = JSON.parse(localStorage.getItem(k));
		delete old.name;
		localStorage.setItem(k, JSON.stringify(old));
		localStorage.setItem(`${k}.3`, "{");
	}, key);
	const original = await read();
	await tap("blueprints");
	await tap("examples");
	await tap("loft");
	await tap("blueprints");
	await tap("slot-4");
	await page.fill("#plan-name", "My room");
	await tap("save-plan");
	await page.reload();
	await tap("blueprints");
	await tap("slot-4");
	await tap("rename-plan");
	await page.fill("#plan-name", "Jade’s loft");
	await page.press("#plan-name", "Enter");
	assert.equal(await page.getAttribute("#slot-4", "aria-label"), "Slot 4, Jade’s loft");
	await page.screenshot({ path: "artifacts/run/blueprints-landscape.png" });
	await tap("delete-plan");
	await tap("cancel");
	await tap("load-plan");
	assert.equal((await page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__.state)).physics.bodies, 17);
	await tap("blueprints");
	await tap("save-plan");
	await tap("slot-1");
	assert.equal(await page.textContent("#save-plan"), "Replace blueprint");
	await tap("slot-4");
	await tap("delete-plan");
	await tap("save-plan");
	assert.equal(await page.getAttribute("#slot-4", "aria-label"), "Slot 4, empty");
	assert.equal(await read(), original);
	await tap("slot-1");
	await tap("load-plan");
	assert.equal((await page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__.state)).physics.bodies, 27);
	assert.deepEqual(errors, []);
	console.log("Blueprint library passed");
} finally {
	await browser.close();
}
