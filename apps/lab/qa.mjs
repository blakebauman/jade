import { strict as assert } from "node:assert";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const out = "artifacts/run";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const results = [];
try {
	for (const [width, height] of [
		[1440, 900],
		[390, 844],
		[844, 390],
	]) {
		const mobile = width < 1000,
			errors = [];
		const page = await browser.newPage({ viewport: { width, height }, hasTouch: mobile });
		page.on("pageerror", (e) => {
			console.error(e.message);
			errors.push(e.message);
		});
		page.on("console", (m) => {
			if (m.type() === "error") errors.push(m.text());
		});
		page.on("response", (r) => {
			if (r.status() >= 400) errors.push(r.url());
		});
		await page.goto(process.env.LAB_URL || "http://localhost:5190");
		await page.waitForSelector("#grab");
		const get = () => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__.state);
		const shot = (label) => page.screenshot({ path: `${out}/${width}-${label}.png` });
		const press = (id) => page.locator(`#${id}`)[mobile ? "tap" : "click"]();
		const tap = (x, y) => (mobile ? page.touchscreen.tap(width * x, height * y) : page.mouse.click(width * x, height * y));
		await page.waitForTimeout(1000);
		const start = await get();
		assert.equal(start.physics.bodies, 27);
		await shot("start");
		assert(
			await page.evaluate(() =>
				Array.from(document.querySelectorAll("button")).every(
					(b) => b.closest("dialog") || (b.getBoundingClientRect().right <= innerWidth && b.getBoundingClientRect().left >= 0),
				),
			),
		);
		await press("help");
		await shot("manual");
		await press("close");
		await press("pause");
		await press("bot");
		await tap(0.69, 0.41);
		assert.equal((await get()).physics.bodies, 33);
		await press("beam");
		await tap(0.27, 0.37);
		await press("wheel");
		await tap(0.27, 0.5);
		await press("link");
		await tap(0.27, 0.37);
		await tap(0.27, 0.5);
		assert.equal((await get()).links, 1);
		await shot("build");
		await page.reload();
		await page.waitForSelector("#grab");
		const restored = await get();
		assert.equal(restored.paused, true);
		assert.equal(restored.physics.bodies, 35);
		assert.equal(restored.links, 1);
		assert.equal(restored.held, true);
		await shot("restored");
		await press("blueprints");
		await press("save-plan");
		await press("blast");
		await page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__.state.score > 0);
		await press("blueprints");
		await shot("blueprint");
		await press("cancel");
		await shot("after-blast");
		await press("rewind");
		const rewound = await get();
		assert.equal(rewound.paused, true);
		assert.equal(rewound.links, 1);
		assert.equal(rewound.held, true);
		assert.equal(rewound.physics.bodies, 35);
		assert.equal(rewound.score, restored.score);
		assert(await page.locator("#rewind").isDisabled());
		await press("blast");
		await press("blueprints");
		await press("load-plan");
		assert(await page.locator("#rewind").isDisabled());
		assert.equal((await get()).score, 0);
		assert.equal((await get()).links, 1);
		assert.equal((await get()).held, true);
		await press("erase");
		await tap(0.27, 0.5);
		assert.equal((await get()).links, 0);
		await press("gravity");
		await press("speed");
		assert.equal((await get()).speed, 0.5);
		await press("sound");
		assert.equal((await get()).muted, true);
		await press("sound");
		await press("reset");
		if (!mobile) {
			await page.mouse.move(753, 318);
			await page.mouse.down();
			await page.mouse.move(1000, 400, { steps: 10 });
			await page.mouse.up();
			await page.waitForTimeout(300);
			await shot("fling");
		}
		await press("blast");
		for (let i = 0; i < 5; i++) {
			await page.waitForTimeout(100);
			await shot(`blast${i}`);
		}
		const result = await get();
		console.log(width, result, errors);
		assert(result.score > 0);
		assert.equal(result.audio, "running");
		await press("reset");
		assert.equal((await get()).score, 0);
		await press("bomb");
		await tap(0.48, 0.48);
		await page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__.state.score > 0, null, { timeout: 8000 });
		await press("reset");
		await press("crate");
		for (let i = 0; i < 20; i++) await tap(0.25 + (i % 6) * 0.1, 0.33 + (i % 3) * 0.08);
		await shot("stress");
		const stress = await get();
		assert.equal(stress.physics.bodies, 47);
		assert.deepEqual(errors, []);
		results.push({ width, height, start, result, stress, errors });
		await page.close();
	}
	await writeFile(`${out}/playtest.json`, JSON.stringify(results, null, 2));
} finally {
	await browser.close();
}
