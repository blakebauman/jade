import { expect, test } from "@playwright/test";
import { homeTile, openLanding } from "./helpers.ts";

test("Pulse Foundry opens from the wall, pauses and respects play limits", async ({ page }, info) => {
	test.setTimeout(process.env.CI ? 150_000 : 90_000);
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	await openLanding(page);
	const headers = { Origin: new URL(page.url()).origin };
	const signup = await page.request.post("/api/auth/sign-up/email", {
		headers,
		data: { email: `pulse-${crypto.randomUUID()}@example.com`, password: "spelling-bee-1", name: "P" },
	});
	expect(signup.ok()).toBeTruthy();
	async function child(name: string) {
		const response = await page.request.post("/api/children", { headers, data: { name } });
		expect(response.ok()).toBeTruthy();
		return (await response.json()).id as string;
	}
	const owner = await child("Ana");
	const home = `/play/${owner}`;
	const tile = homeTile(page, "Pulse Foundry");
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	const shot = (state: string) => page.screenshot({ path: `../../artifacts/pulse/${info.project.name}-${state}.png`, scale: "css" });
	await page.goto(home);
	await expect(tile.locator('img[src="/tiles/pulse-logo.webp"]')).toHaveJSProperty("naturalWidth", 860);
	await tile.screenshot({ path: `../../artifacts/pulse/${info.project.name}-tile.png`, scale: "css" });
	await tile.click();
	await expect(button("Start")).toBeVisible({ timeout: 20000 });
	await expect(page.getByRole("heading", { name: "Games: Pulse Foundry" })).toBeVisible();
	await expect(page.locator('h1 img[src="/tiles/pulse-logo.webp"]')).toBeInViewport();
	await expect(page.locator(".curtain")).toBeHidden();
	await shot("menu");
	await button("Sound off").click();
	await button("Sound on").click();
	await button("Start").click();
	// With software WebGL, serial Playwright calls can outlast all ten retries.
	// Check the same live board in parallel, keeping the real audio clock running.
	const note = page.locator(".pf-note:not([hidden]) i").first();
	await expect(note).toBeInViewport();
	const [pads] = await Promise.all([
		page.locator(".pf-pad").evaluateAll((items) => items.map((item) => item.getBoundingClientRect())),
		expect(button("Pause")).toBeVisible(),
		expect(page.locator("canvas").first()).toBeInViewport(),
		...Array.from("DFJK", (key) => expect(button(key)).toBeInViewport()),
		info.project.name === "laptop" ? page.keyboard.press("d") : button("D").tap(),
		shot("play"),
	]);
	expect(pads).toHaveLength(4);
	for (const pad of pads) {
		expect(pad.y).toBe(pads[0]!.y);
		expect(Math.min(pad.width, pad.height)).toBeGreaterThanOrEqual(44);
	}
	if (info.project.name === "laptop") await page.keyboard.press("Escape");
	else await button("Pause").click();
	await button("Resume").click();
	await expect(button("Pause")).toBeVisible();
	await page.getByRole("link", { name: "Back to Games" }).click();
	await expect(tile).toBeVisible();
	await expect(page.locator("canvas")).toHaveCount(0);
	const settings = await page.request.put(`/api/children/${owner}/play`, {
		headers,
		data: { free: false, stars: false, practiceFirst: false, goal: "round", timeCosts: true },
	});
	expect(settings.ok()).toBeTruthy();
	await page.goto(`${home}/games/pulse`);
	await expect(tile).toHaveAttribute("aria-disabled", "true");
	await expect(page.locator("canvas")).toHaveCount(0);
	if (info.project.name === "laptop") {
		const time = `/api/children/${owner}/play/time`;
		const gift = await page.request.post(`${time}/gift`, { headers, data: { previousMinutes: 0 } });
		expect(gift.ok()).toBeTruthy();
		const {
			time: { secondsLeft },
		} = await gift.json();
		const used = await page.request.post(`${time}/used`, { headers, data: { secondsUsed: secondsLeft - 4 } });
		expect(used.ok()).toBeTruthy();
		await page.goto(`${home}/games/pulse`);
		await expect(button("Start")).toBeVisible({ timeout: 15000 });
		await expect(page.getByRole("alertdialog")).toBeVisible({ timeout: 12000 });
		await expect(page.locator("canvas")).toHaveCount(0);
		await page.getByRole("link", { name: "Back to Play" }).click();
		await expect(tile).toBeVisible();
	}
	expect(errors).toEqual([]);
});
