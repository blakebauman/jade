import { expect, type Page, test } from "@playwright/test";
import { homeTile, openLanding } from "./helpers.ts";

const PASSWORD = "spelling-bee-1";

async function setup(page: Page) {
	await openLanding(page);
	const h = { Origin: new URL(page.url()).origin };
	await page.request.post("/api/auth/sign-up/email", {
		headers: h,
		data: { email: `loading-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`, password: PASSWORD, name: "Parent" },
	});
	return ((await (await page.request.post("/api/children", { headers: h, data: { name: "Ivy" } })).json()) as { id: string }).id;
}

/** Notes where the loading screen's picture starts from, and whether it moves at all. */
const watch = (page: Page) =>
	page.addInitScript(() => {
		const w = window as unknown as { __starts: string[] };
		w.__starts = [];
		const animate = Element.prototype.animate;
		Element.prototype.animate = function (...args) {
			const a = animate.apply(this, args);
			if (this.className === "curtain-art") {
				a.currentTime = 0;
				const { left, width } = this.getBoundingClientRect();
				w.__starts.push(`${Math.round(left)},${Math.round(width)}`);
			}
			return a;
		};
	});
const starts = (page: Page) => page.evaluate(() => (window as unknown as { __starts: string[] }).__starts);

test("a pressed tile grows into the game's loading screen, which gives way to the game", async ({ page }) => {
	await watch(page);
	const id = await setup(page);
	await page.goto(`/play/${id}`);
	const tile = homeTile(page, "Gobble Town");
	await tile.scrollIntoViewIfNeeded();
	await tile.click();
	await expect(page.locator(".curtain")).toBeVisible();
	await expect(page).toHaveURL(/\/gobble/);
	await expect(page.locator(".curtain")).toHaveCount(0, { timeout: 25_000 });
	await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
	// Every time it was set going, it set off from a tile, not from the full screen.
	const from = await starts(page);
	expect(from.length).toBeGreaterThan(0);
	const wide = page.viewportSize()!.width;
	for (const s of from) expect(Number(s.split(",")[1])).toBeLessThan(wide);
});

test("a game opened by its address has the loading screen too", async ({ page }) => {
	const id = await setup(page);
	await page.goto(`/play/${id}/games/havoc`, { waitUntil: "commit" });
	await expect(page.locator(".curtain")).toBeVisible();
	await expect(page.locator(".curtain")).toHaveCount(0, { timeout: 25_000 });
	await expect(page.getByRole("button", { name: "Menu", exact: true })).toBeVisible();
});

test("going back while a game loads takes the loading screen away", async ({ page }) => {
	const id = await setup(page);
	await page.goto(`/play/${id}`);
	await homeTile(page, "Phoenix DJ Party").click();
	await expect(page).toHaveURL(/\/phoenix/);
	await page.goBack();
	await expect(page.getByRole("list", { name: "Games" })).toBeVisible();
	await expect(page.locator(".curtain")).toHaveCount(0);
});

test("with reduced motion the loading screen only fades", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await watch(page);
	const id = await setup(page);
	await page.goto(`/play/${id}`);
	await homeTile(page, "Jade").click();
	await expect(page.locator(".curtain")).toBeVisible();
	await expect(page.locator(".curtain-pixels span").first()).toHaveCSS("animation-name", "none");
	await expect(page.locator(".curtain")).toHaveCount(0, { timeout: 25_000 });
	expect(await starts(page)).toEqual([]);
});

test("on a wide screen the loading picture is never stretched past what it can show sharply", async ({ page }, info) => {
	test.skip(info.project.name !== "laptop", "sets its own wide screen");
	await page.setViewportSize({ width: 1920, height: 1080 });
	const id = await setup(page);
	// One game for each size of picture.
	for (const game of ["gobble", "squishy", "havoc", "ridge"]) {
		await page.goto(`/play/${id}/games/${game}`, { waitUntil: "commit" });
		// The curtain can unmount between resolving a locator and reading its size.
		// Take both dimensions in the frame that first has a laid-out picture.
		const size = await page.waitForFunction(() => {
			const art = document.querySelector<HTMLElement>(".curtain-art");
			return art?.offsetWidth ? { width: art.offsetWidth, height: art.offsetHeight } : null;
		});
		const shown = await size.jsonValue();
		await size.dispose();
		if (!shown) throw new Error(`Missing loading picture for ${game}`);
		const real = await page.evaluate(async (src) => {
			const image = new Image();
			image.src = src;
			await image.decode();
			return image.naturalWidth;
		}, `/tiles/${game}.webp`);
		expect(shown.width).toBeGreaterThan(300);
		expect(shown.height).toBe(shown.width);
		// At most 1.5 screen pixels to each of its own on a retina screen.
		expect((shown.width * 2) / real).toBeLessThanOrEqual(1.51);
	}
});
