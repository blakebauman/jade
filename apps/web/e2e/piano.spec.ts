import { expect, test } from "@playwright/test";
import { homeTile, openLanding } from "./helpers.ts";

test("Piano Drift opens from the wall, rewards a lesson and respects play limits", async ({ page }, info) => {
	test.setTimeout(process.env.CI ? 180_000 : 120_000);
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	await openLanding(page);
	const headers = { Origin: new URL(page.url()).origin };
	const signup = await page.request.post("/api/auth/sign-up/email", {
		headers,
		data: { email: `piano-${crypto.randomUUID()}@example.com`, password: "spelling-bee-1", name: "P" },
	});
	expect(signup.ok()).toBeTruthy();
	const child = (await (await page.request.post("/api/children", { headers, data: { name: "Ana" } })).json()) as { id: string };
	const home = `/play/${child.id}`;
	const tile = homeTile(page, "Piano Drift");
	const button = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
	const shot = (state: string) => page.screenshot({ path: `../../artifacts/piano/${info.project.name}-${state}.png`, scale: "css" });
	await page.goto(home);
	await expect(tile.locator('img[src="/tiles/piano-logo.webp"]')).toHaveJSProperty("naturalWidth", 860);
	await tile.click();
	await expect(button("C4")).toBeVisible({ timeout: 40_000 });
	await expect(page.locator(".curtain")).toHaveCount(0, { timeout: 40_000 });
	await expect(page.getByRole("heading", { name: "Games: Piano Drift" })).toBeVisible();
	await expect(page.locator('h1 img[src="/tiles/piano-logo.webp"]')).toBeInViewport();
	await shot("start");
	if (info.project.name === "laptop") {
		await button("Free play").click();
		await expect(page.getByText(/Try C, E/)).toBeVisible({ timeout: 15_000 });
		await button("Sustain").click();
		for (const key of "adg") await page.keyboard.press(key);
		await expect(page.getByRole("heading", { name: "C major" })).toBeVisible();
		await button("Back to lesson").click();
		await expect(page.locator(".pd-progress")).toHaveText("0 / 5");
	}
	await button("Pause").click();
	await expect(page.getByRole("dialog", { name: "Paused" })).toBeVisible();
	await page.keyboard.press("KeyD");
	await button("Carry on").click();
	if (info.project.name === "laptop") {
		await page.keyboard.press("KeyA");
		await expect(page.locator(".pd-progress")).toHaveText("1 / 5");
		await page.getByRole("link", { name: "Back to Games" }).click();
		await expect(tile).toBeVisible();
		await tile.click();
		await expect(page.locator(".pd-progress")).toHaveText("1 / 5", { timeout: 20000 });
		await expect(page.locator(".curtain")).toHaveCount(0, { timeout: 20000 });
		expect((await (await page.request.get(`/api/children/${child.id}/play`)).json()).wallet.tickets).toBe(0);
		for (const code of "SDSA") await page.keyboard.press(`Key${code}`);
	} else {
		for (const note of ["C4", "D4", "E4", "D4", "C4"]) {
			const box = (await button(note).boundingBox())!;
			await button(note).tap({ position: { x: box.width / 2, y: box.height * 0.85 } });
		}
	}
	await expect(page.getByText("Lesson complete", { exact: true })).toBeVisible();
	await shot("complete");
	await button("Try again").click();
	await expect
		.poll(async () => {
			const status = await page.request.get(`/api/children/${child.id}/play`);
			return (await status.json()).wallet.tickets;
		})
		.toBe(5);

	await page.getByRole("link", { name: "Back to Games" }).click();
	await expect(tile).toBeVisible();
	await expect(page.locator("canvas")).toHaveCount(0);
	const saved = await page.evaluate((id) => localStorage.getItem(`jade.piano.v1.${id}`), child.id);
	expect(JSON.parse(saved ?? "[]")[0]).toBe(100);
	await expect(tile).toHaveAccessibleDescription(/Best accuracy: 100%/);

	const settings = await page.request.put(`/api/children/${child.id}/play`, {
		headers,
		data: { free: false, stars: false, practiceFirst: false, goal: "round", timeCosts: true },
	});
	expect(settings.ok()).toBeTruthy();
	await page.goto(`${home}/games/piano`);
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
		await page.goto(`${home}/games/piano`);
		await expect(button("C4")).toBeVisible({ timeout: 20_000 });
		await expect(page.getByRole("alertdialog")).toBeVisible({ timeout: 20_000 });
		await expect(page.locator("canvas")).toHaveCount(0);
		await page.getByRole("link", { name: "Back to Play" }).click();
		await expect(tile).toBeVisible();
	}
	expect(errors).toEqual([]);
});
