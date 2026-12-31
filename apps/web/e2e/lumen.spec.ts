import { expect, test } from "@playwright/test";
import { homeTile, openLanding } from "./helpers.ts";

test("Lumen Bay opens from the wall, keeps its city and respects play limits", async ({ page }, info) => {
	test.setTimeout(process.env.CI ? 180_000 : 120_000);
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	await openLanding(page);
	const headers = { Origin: new URL(page.url()).origin };
	const signup = await page.request.post("/api/auth/sign-up/email", {
		headers,
		data: { email: `lumen-${crypto.randomUUID()}@example.com`, password: "spelling-bee-1", name: "P" },
	});
	expect(signup.ok()).toBeTruthy();
	const child = (await (await page.request.post("/api/children", { headers, data: { name: "Ana" } })).json()) as { id: string };
	const home = `/play/${child.id}`;
	const tile = homeTile(page, "Lumen Bay");
	const button = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
	const shot = (state: string) => page.screenshot({ path: `../../artifacts/lumen/${info.project.name}-${state}.png`, scale: "css" });
	await page.goto(home);
	await expect(tile.locator('img[src="/tiles/lumen-logo.webp"]')).toHaveJSProperty("naturalWidth", 860);
	await tile.click();
	await expect(button("Look")).toBeVisible({ timeout: 40_000 });
	await expect(page.locator(".curtain")).toHaveCount(0, { timeout: 40_000 });
	await expect(page.getByRole("heading", { name: "Games: Lumen Bay" })).toBeVisible();
	await expect(page.locator('h1 img[src="/tiles/lumen-logo.webp"]')).toBeInViewport();
	await expect(page.locator("canvas.lb-canvas")).toBeInViewport();
	await expect(page.locator(".lb-goal")).toContainText("paint homes");
	await shot("start");

	// The page's keys and the game's never sit on each other.
	const clashes = await page.evaluate(() => {
		const box = (s: string) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
		const host = box("header .orb, h1 img");
		const game = box(".lb-status, .lb-goal, .lb-cam button, .lb-speed, .lb-hand, .lb-map, .lb-tools");
		return host.flatMap((a) =>
			game.filter((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1),
		).length;
	});
	expect(clashes).toBe(0);

	await button("Sound off").click();
	await button("Menu").click();
	await expect(page.getByRole("dialog", { name: "Paused" })).toBeVisible();
	await button("Sound").click();
	await button("Turn sound on").click();
	await expect(button("Sound off")).toBeVisible();
	await button("Close").click();
	await button(/Open the budget/).click();
	await page.getByRole("slider", { name: "Homes" }).fill("12");
	await button("Close").click();

	await page.getByRole("link", { name: "Back to Games" }).click();
	await expect(tile).toBeVisible();
	await expect(page.locator("canvas")).toHaveCount(0);
	const saved = await page.evaluate((id) => localStorage.getItem(`jade.lumen.v1.${id}`), child.id);
	expect(saved).toContain('"homes":12');

	const settings = await page.request.put(`/api/children/${child.id}/play`, {
		headers,
		data: { free: false, stars: false, practiceFirst: false, goal: "round", timeCosts: true },
	});
	expect(settings.ok()).toBeTruthy();
	await page.goto(`${home}/games/lumen`);
	await expect(tile).toHaveAttribute("aria-disabled", "true");
	await expect(page.locator("canvas")).toHaveCount(0);
	if (info.project.name === "laptop") {
		const time = `/api/children/${child.id}/play/time`;
		const gift = await page.request.post(`${time}/gift`, { headers, data: { previousMinutes: 0 } });
		expect(gift.ok()).toBeTruthy();
		const {
			time: { secondsLeft },
		} = (await gift.json()) as { time: { secondsLeft: number } };
		expect((await page.request.post(`${time}/used`, { headers, data: { secondsUsed: secondsLeft - 6 } })).ok()).toBeTruthy();
		await page.goto(`${home}/games/lumen`);
		await expect(button("Look")).toBeVisible({ timeout: 20_000 });
		await expect(page.getByRole("alertdialog")).toBeVisible({ timeout: 20_000 });
		await expect(page.locator("canvas")).toHaveCount(0);
		await page.getByRole("link", { name: "Back to Play" }).click();
		await expect(tile).toBeVisible();
	}
	expect(errors).toEqual([]);
});
