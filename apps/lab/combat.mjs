import { strict as assert } from "node:assert";
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
try {
	const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, hasTouch: true });
	const errors = [];
	page.on("pageerror", (e) => errors.push(e.message));
	await page.goto((process.env.LAB_URL || "http://localhost:5190").replace(/\/$/, "") + "/?inspect");
	await page.waitForFunction(() => window.__THREE_GAME_TEST_HOOKS__);
	const setup = async (parts, gear = "bare", gravity = -16) => {
		const data = { version: 1, gravity, speed: 1, score: 0, combo: 0, elapsed: 3, held: -1, links: [], kinds: [], poses: [], actors: [] };
		for (const [kind, x, y, angle = 0, vx = 0, vy = 0] of parts) {
			data.kinds.push(kind);
			if (kind === "windigo")
				data.actors.push({ index: data.poses.length, gear, form: "", clock: 0, remaining: 0, wait: 0, swing: 0, facing: 1 });
			data.poses.push([x, y, angle, vx, vy, 0, kind === "bomb" ? 0.01 : -1, 0]);
			if (kind === "bot")
				for (const [dx, dy] of [
					[0, 0.77],
					[-0.19, -0.81],
					[-0.54, 0.08],
					[0.19, -0.81],
					[0.54, 0.08],
				])
					data.poses.push([x + dx, y + dy, 0, 0, 0, 0, -1, 0]);
		}
		await page.evaluate((raw) => window.__THREE_GAME_TEST_HOOKS__.setBuild(raw), JSON.stringify(data));
	};
	const advance = (steps) =>
		page.evaluate((n) => {
			window.__THREE_GAME_TEST_HOOKS__.advance(n);
			return window.__THREE_GAME_DIAGNOSTICS__.state;
		}, steps);
	const monster = ["windigo", -4, 1.81],
		brick = ["builder", 2, 1.06];
	for (const gear of ["bare", "mallet", "sword", "saber"]) {
		await setup([monster, brick], gear);
		const [walk] = (await advance(50)).actors;
		assert(walk.x > -3 && walk.walk > 0.9);
		if (gear !== "bare") assert(walk.gearError < 1e-5);
		await advance(60);
		let seen = false;
		const samples = await page.evaluate(() =>
			Array.from({ length: 100 }, () => {
				window.__THREE_GAME_TEST_HOOKS__.advance(1);
				return window.__THREE_GAME_DIAGNOSTICS__.state.actors;
			}),
		);
		for (const [w, b] of samples) {
			if (gear !== "bare") assert(w.gearError < 1e-5);
			if (!w.attack) continue;
			if (w.attack < 0.36) assert.equal(b.ko, 0);
			else {
				assert(b.ko > 4.9 && b.x > 2);
				seen = true;
				break;
			}
		}
		assert(seen, gear);
	}
	for (const [kind, y] of [
		["bot", 1.18],
		["builder", 1.06],
		["blob", 0.58],
		["rabbit", 0.73],
		["cat", 0.66],
	]) {
		await setup([
			[kind, 0, y],
			["bomb", 1.2, 0.41],
		]);
		const [hit] = (await advance(22)).actors;
		assert(hit.ko > 4.65 && hit.ko < 5, kind);
		const [awake] = (await advance(510)).actors;
		assert(Math.abs(awake.angle) < 0.2, kind);
		assert.equal(awake.ko, 0, kind);
	}
	await setup([
		["windigo", 0, 1.81],
		["bomb", 1.2, 0.41],
	]);
	for (let i = 0; i < 8; i++) assert.equal((await advance(50)).actors[0].ko, 0);
	await setup([["windigo", 0, 6, 1.5, 0, -20]]);
	const [fallen] = (await advance(30)).actors;
	assert.equal(fallen.ko, 0);
	const [up] = (await advance(400)).actors;

	assert(Math.abs(up.angle) < 0.2);
	await setup([
		["windigo", 0, 1.81],
		["crate", -4, 1, 0, 20],
	]);
	assert.equal((await advance(25)).actors[0].ko, 0);
	await setup([["builder", 0, 6, 0, 0, -20]]);
	assert((await advance(30)).actors[0].ko > 4);
	await setup([["windigo", 0, 3], brick], "bare", 0);
	const [floating] = (await advance(100)).actors;
	assert.equal(floating.walk, 0);
	assert.equal(floating.attack, 0);
	await setup([
		["floor", -1.5, 2],
		["floor", 1.5, 2],
		["windigo", -2, 4.06],
		["builder", 2, 3.31],
	]);
	assert((await advance(130)).actors[1].ko > 4);
	// A swipe at a loose ball should send it into the air.
	await setup([
		["windigo", 0, 1.81],
		["ball", 1.6, 0.51],
	]);
	assert((await advance(60)).ballY > 1);
	await setup(
		[
			["windigo", 0, 1.81],
			["windigo", 2, 1.81],
		],
		"mallet",
	);
	const pair = (await advance(70)).actors;
	assert(pair.every((a) => a.ko === 0) && pair[1].x - pair[0].x > 2.5);

	// Exercise real storage, rewind and a touch rescue outside the inspection hooks.
	await page.goto(process.env.LAB_URL || "http://localhost:5190");
	await page.waitForSelector("#grab");
	const tap = (id) => page.tap("#" + id);
	const timer = () => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__.state.actors[0].ko);
	await tap("blueprints");
	await tap("examples");
	await tap("empty");
	await tap("toolbox");
	await tap("builder");
	await page.touchscreen.tap(640, 490);
	await tap("blast");
	await page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__.state.actors[0].ko > 0);
	await tap("pause");
	const left = await timer();
	assert(left > 0);
	await tap("blueprints");
	await tap("save-plan");
	await page.reload();
	await page.waitForSelector("#grab");
	assert.equal(await timer(), left);
	await tap("blast");
	await tap("rewind");
	assert.equal(await timer(), left);
	const { x, y, scale, base } = await page.evaluate(() => {
		const { actors, extent } = window.__THREE_GAME_DIAGNOSTICS__.state;
		return {
			...actors[0],
			scale: innerWidth / (2 * (extent[0] + 0.06)),
			base: document.querySelector("#tools").getBoundingClientRect().top - innerHeight * 0.064,
		};
	});
	await tap("grab");
	await page.touchscreen.tap(640 + x * scale, base - y * scale);
	assert.equal(await timer(), 0);
	await tap("blueprints");
	await tap("load-plan");
	assert.equal(await timer(), left);
	assert.deepEqual(errors, []);
	console.log("Walk, gear, contact, immunity, knockout, recovery, touch rescue and saves passed");
} finally {
	await browser.close();
}
