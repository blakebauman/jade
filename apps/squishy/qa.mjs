import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { preview } from "vite";

const server = process.env.URL ? null : await preview({ preview: { port: 0 } });
await mkdir("artifacts", { recursive: true });
const errors = [];
const browser = await chromium.launch({ channel: "chromium" });
for (const [width, height] of [
	[1366, 820],
	[390, 844],
]) {
	const page = await browser.newPage({ viewport: { width, height }, hasTouch: true });
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("response", (r) => {
		if (r.status() >= 400) errors.push(r.url());
	});
	page.on("console", (m) => {
		if (m.type() === "error") errors.push(m.text());
	});
	await page.goto(process.env.URL || server.resolvedUrls.local[0]);
	await page.waitForTimeout(500);
	const snap = (name) => page.screenshot({ path: `artifacts/${width}${name}.png` });
	await snap("start");
	const cdp = await page.context().newCDPSession(page);
	let x = 0,
		y = 0,
		down = false;
	const touch = (type) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: down ? [{ x, y }] : [] });
	const mouse =
		width > 500
			? page.mouse
			: {
					async move(a, b) {
						x = a;
						y = b;
						if (down) await touch("touchMove");
					},
					async down() {
						down = true;
						await touch("touchStart");
					},
					async up() {
						down = false;
						await touch("touchEnd");
					},
				};
	await page.locator("#sound").tap();
	await page.getByLabel("Unmute").tap();
	const step = async (n) => page.waitForSelector(`.studio[data-step="${n}"]`, { timeout: 7000 });
	async function hold(n) {
		const rect = await page.locator("#do").boundingBox();
		await mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
		await mouse.down();
		await page.waitForTimeout(950);
		await snap(`pour${n}`);
		await step(n);
		await mouse.up();
	}
	async function drag(n) {
		await mouse.move(width * 0.46, height * 0.56);
		await mouse.down();
		for (let i = 0; i < 60; i++) {
			await mouse.move(width * 0.5 + width * 0.12 * Math.sin(i * 0.4), height * 0.55 + height * 0.09 * Math.cos(i * 0.4));
		}
		await mouse.up();
		await step(n);
	}
	await hold(1);
	await hold(2);
	await snap("mix");
	await drag(3);
	if (width === 390) {
		for (const [w, h] of [
			[844, 390],
			[320, 568],
			[820, 1180],
			[390, 844],
		]) {
			await page.setViewportSize({ width: w, height: h });
			await page.waitForTimeout(250);
			await snap(`resize${w}`);
			for (const b of await page.locator("button:visible").all()) {
				const r = await b.boundingBox();
				assert(r.x >= 0 && r.y >= 0 && r.x + r.width <= w + 1 && r.y + r.height <= h + 1, JSON.stringify(r));
			}
		}
	}
	await snap("colour");
	for (const name of ["Purple", "Rainbow", "Hearts"]) {
		await page.getByRole("button", { name, exact: true }).tap();
		await page.waitForTimeout(500);
		await snap(name);
		await page.locator("#do").tap();
	}
	await drag(7);
	await page.waitForTimeout(900);
	await snap("free");
	// Sample before WebGL discards the frame. Ignore antialiased edges and
	// check for a substantial translucent body as well as the solid face.
	const coverage = await page.locator("canvas").evaluate(
		(canvas) =>
			new Promise((resolve) =>
				requestAnimationFrame(() => {
					const gl = canvas.getContext("webgl2");
					const side = Math.floor(canvas.width * 0.5);
					const pixels = new Uint8Array(side * side * 4);
					gl.readPixels(Math.floor(canvas.width / 4), Math.floor(canvas.height / 4), side, side, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
					let jelly = 0,
						solid = 0;
					for (let i = 3; i < pixels.length; i += 4) {
						if (pixels[i] > 120 && pixels[i] < 242) jelly++;
						if (pixels[i] === 255) solid++;
					}
					resolve({ jelly: jelly / (side * side), solid: solid / (side * side) });
				}),
			),
	);
	assert(coverage.jelly > 0.15 && coverage.solid > 0.05, JSON.stringify(coverage));
	console.log(
		width,
		"fps",
		await page.evaluate(async () => {
			const t = performance.now();
			for (let i = 0; i < 60; i++) await new Promise(requestAnimationFrame);
			return Math.round(60000 / (performance.now() - t));
		}),
	);
	await mouse.move(width * 0.5, height * 0.52);
	await mouse.down();
	await page.waitForTimeout(200);
	await snap("press");
	for (let i = 1; i <= 14; i++) await mouse.move(width * (0.5 + (0.22 * i) / 14), height * (0.52 - (0.18 * i) / 14));
	await page.waitForTimeout(120);
	await snap("stretch");
	await mouse.up();
	await page.waitForTimeout(500);
	await snap("release");
	const button = (name) => page.getByRole("button", { name, exact: true });
	const tap = (name) => button(name).tap({ timeout: 5000 });
	for (const [category, item] of [
		["Skin", "Spots"],
		["Clothes", "Overalls"],
		["Hats", "Crown"],
		["Glasses", "Hearts"],
		["Arms", "Paws"],
		["Legs", "Slippers"],
	]) {
		await tap(category);
		await tap(item);
		if (category === "Clothes") {
			await tap("Party dress");
			await tap("Undo");
		}
		assert.equal(await button(item).getAttribute("aria-pressed"), "true");
		await tap("Back");
	}
	await page.waitForTimeout(600);
	await snap("outfit");
	const stage = page.locator("#stage");
	const bounds = await stage.boundingBox();
	const moveTo = (x, y) => mouse.move(bounds.x + x * bounds.width, bounds.y + y * bounds.height);
	await moveTo(0.03, 0.03);
	await mouse.down();
	assert.equal(await stage.evaluate((el) => el.classList.contains("held")), false);
	await mouse.up();
	const fun = async () => Number(await page.locator(".care b").last().getAttribute("aria-valuenow"));
	const beforePet = await fun();
	await moveTo(0.41, 0.46);
	await mouse.down();
	assert(await stage.evaluate((el) => el.classList.contains("held")));
	await moveTo(0.55, 0.46);
	await moveTo(0.43, 0.46);
	await mouse.up();
	await page.waitForTimeout(510);
	assert.equal(await page.locator(".message").innerText(), "That tickles!");
	assert((await fun()) > beforePet);
	await snap("pet");
	await tap("Undo");
	assert((await fun()) <= beforePet + 1);
	for (const [i, name] of ["Feed", "Wash", "Sleep", "Play"].entries()) {
		const level = async () => Number(await page.locator(".care b").nth(i).getAttribute("aria-valuenow"));
		const before = await level();
		await tap(name);
		await page.waitForTimeout(900);
		await snap(name);
		if (name === "Sleep") await tap("Wake up");
		if (name === "Play") {
			for (let hit = 0; hit < 3; hit++) {
				assert.match(await page.locator(".message").innerText(), new RegExp(`${hit} / 3`));
				await tap("Bounce ball");
				if (hit === 0) {
					await page.waitForTimeout(220);
					await snap("pass");
				}
			}
			assert.equal(await page.locator(".message").innerText(), "Great catch!");
			await snap("catch");
		}
		await page.locator('[data-action="idle"]').waitFor({ timeout: 12000 });
		assert((await level()) > before, name);
	}
	await tap("Dance");
	await page.waitForTimeout(700);
	await snap("dance");
	await tap("Stop dance");
	await tap("Make another");
	await step(0);
	await tap("Undo");
	await step(7);
	await page.locator("#do").tap();
	await step(0);
	await page.locator("#reset").tap();
	await page.locator("#cancel").tap();
	await page.locator("#reset").tap();
	await page.locator("#confirm").tap();
	await page.close();
}
await browser.close();
await server?.close();
assert.deepEqual(errors, []);
