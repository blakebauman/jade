import { expect, test } from "@playwright/test";
import { homeTile, openLanding } from "./helpers.ts";

test("Ridgeline starts, rides, changes trail and respects play limits", async ({ page }, info) => {
	test.setTimeout(process.env.CI ? 150_000 : 90_000);
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	await openLanding(page);
	const headers = { Origin: new URL(page.url()).origin };
	const signup = await page.request.post("/api/auth/sign-up/email", {
		headers,
		data: { email: `ridge-${crypto.randomUUID()}@example.com`, password: "spelling-bee-1", name: "P" },
	});
	expect(signup.ok()).toBeTruthy();
	async function child(name: string) {
		const response = await page.request.post("/api/children", { headers, data: { name } });
		expect(response.ok()).toBeTruthy();
		return (await response.json()).id as string;
	}
	const owner = await child("Ana");
	const home = `/play/${owner}`;
	const tile = homeTile(page, "Ridgeline");
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	const shot = (state: string) => page.screenshot({ path: `../../artifacts/ridge/${info.project.name}-${state}.png`, scale: "css" });
	await page.goto(home);
	await tile.click();
	await expect(button("Drop in")).toBeVisible({ timeout: 20000 });
	await expect(page.getByRole("heading", { name: /Ridgeline/ })).toBeVisible();
	await expect(page.locator('h1 img[src="/tiles/ridge-logo.webp"]')).toBeInViewport();
	await expect(page.getByRole("img", { name: /trail map/ })).toBeVisible();
	await shot("menu");
	await button("Daily challenge").click();
	await expect(button("Daily challenge")).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByText(/Finish in 40 s/)).toBeInViewport();
	await button("Sound off").click();
	await button("Sound on").click();
	await button("Drop in").click();
	if (info.project.name === "laptop") {
		await page.keyboard.down("ArrowRight");
		await expect(page.getByText(/Off trail/)).toBeVisible({ timeout: 15000 });
		await page.keyboard.up("ArrowRight");
		await page.keyboard.press("r");
		await page.keyboard.press("Space");
	} else {
		await button("Jump").tap();
		await button("Right").tap();
	}
	await expect(page.getByRole("progressbar", { name: "Trail progress" })).toHaveAttribute("aria-valuemax", "780");
	await shot("ride");
	await button("Pause").click();
	await expect(button("Resume")).toBeVisible();
	await shot("paused");
	await button("New trail").click();
	await expect(button("Daily challenge")).toHaveAttribute("aria-pressed", "false");
	await button("Drop in").click();
	await page.getByRole("link", { name: "Back to Games" }).click();
	await expect(tile).toBeVisible();
	await expect(page.locator("canvas")).toHaveCount(0);
	const settings = await page.request.put(`/api/children/${owner}/play`, {
		headers,
		data: { free: false, stars: false, practiceFirst: false, goal: "round", timeCosts: true },
	});
	expect(settings.ok()).toBeTruthy();
	await page.goto(`${home}/games/ridge`);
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
		await page.goto(`${home}/games/ridge`);
		await expect(button("Drop in")).toBeVisible({ timeout: 15000 });
		await expect(page.getByRole("alertdialog")).toBeVisible({ timeout: 12000 });
		await expect(page.locator("canvas")).toHaveCount(0);
		await page.getByRole("link", { name: "Back to Play" }).click();
		await expect(tile).toBeVisible();
	}
	expect(errors).toEqual([]);
});
