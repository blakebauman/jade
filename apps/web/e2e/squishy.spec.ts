import { expect, test } from "@playwright/test";
import { homeTile, openLanding } from "./helpers.ts";

test("Squishy Studio opens from Games, restores only its owner's creation and respects play limits", async ({ page }, info) => {
	test.setTimeout(90_000);
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	await openLanding(page);
	const headers = { Origin: new URL(page.url()).origin };
	const signup = await page.request.post("/api/auth/sign-up/email", {
		headers,
		data: { email: `squishy-${crypto.randomUUID()}@example.com`, password: "spelling-bee-1", name: "P" },
	});
	expect(signup.ok()).toBeTruthy();
	async function child(name: string) {
		const response = await page.request.post("/api/children", { headers, data: { name } });
		expect(response.ok()).toBeTruthy();
		return (await response.json()).id as string;
	}
	const owner = await child("Ana");
	const other = await child("Ben");
	const home = `/play/${owner}`;
	const tile = homeTile(page, "Squishy Studio");
	const back = page.getByRole("link", { name: "Back to Games" });
	const pour = page.getByRole("button", { name: "Hold to pour" });
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	const done = page.getByRole("button", { name: "Make another" });
	await page.goto(home);
	await expect(tile).toBeVisible();
	await page.screenshot({ path: `../../artifacts/squishy/${info.project.name}-shelf.png` });
	await tile.click();
	await expect(pour).toBeVisible({ timeout: 15000 });
	await expect(page.getByRole("heading", { name: /Squishy Studio/ })).toBeAttached();
	const logo = page.locator("h1 img.game-logo-art");
	await expect(logo).toBeInViewport();
	await expect(page.getByRole("progressbar", { name: "Pour glue" })).toBeVisible();
	await expect(page.locator('li[aria-current="step"]')).toHaveText("Glue");
	await page.screenshot({ path: `../../artifacts/squishy/${info.project.name}-studio.png` });
	await page.getByRole("button", { name: "Sound off" }).click();
	await page.getByRole("button", { name: "Sound on" }).click();
	await button("Pause").click();
	await button("Carry on").click();
	if (info.project.name === "laptop") {
		// Full gesture coverage lives in the isolated app. Here prove the shared route saves the actual result.
		async function holdUntil(label: string) {
			await page.locator("#do").focus();
			await page.keyboard.down("Space");
			await expect(page.getByRole("button", { name: label, exact: true })).toBeVisible({ timeout: 15000 });
			await page.keyboard.up("Space");
		}
		await holdUntil("Hold to add");
		await holdUntil("Drag to stir");
		await holdUntil("Next");
		await page.getByRole("button", { name: "Mint" }).click();
		await back.click();
		await tile.click();
		await expect(page.getByRole("button", { name: "Mint" })).toHaveAttribute("aria-pressed", "true");
		for (const name of ["Purple", "Rainbow", "Hearts"]) {
			await page.getByRole("button", { name, exact: true }).click();
			await page.getByRole("button", { name: "Next" }).click();
		}
		await holdUntil("Make another");
		await expect(done).toBeVisible();
		await expect(page.getByText("New trophy: First squish!")).toBeVisible();
		await page.screenshot({ path: "../../artifacts/squishy/laptop-trophy.png" });
		for (const name of ["Clothes", "Sweater", "Party dress", "Undo"]) await button(name).click();
		await expect(button("Sweater")).toHaveAttribute("aria-pressed", "true");
		for (const name of ["Back", "Hats", "Bow", "Back", "Dance"]) await button(name).click();
		await page.screenshot({ path: "../../artifacts/squishy/laptop-dance.png" });
	}
	await back.click();
	await expect(tile).toBeVisible();
	await expect(page.locator("#stage")).toHaveCount(0);
	await tile.click();
	if (info.project.name === "laptop") {
		await expect(done).toBeVisible();
		await button("Clothes").click();
		await expect(button("Sweater")).toHaveAttribute("aria-pressed", "true");
	} else await expect(pour).toBeVisible();
	await page.goto(`/play/${other}/games/squishy`);
	await expect(pour).toBeVisible({ timeout: 15000 });
	const settings = await page.request.put(`/api/children/${owner}/play`, {
		headers,
		data: { free: false, stars: false, practiceFirst: false, goal: "round", timeCosts: true },
	});
	expect(settings.ok()).toBeTruthy();
	await page.goto(`${home}/games/squishy`);
	await expect(tile).toHaveAttribute("aria-disabled", "true");
	await expect(page.locator("#stage")).toHaveCount(0);
	if (info.project.name === "laptop") {
		const time = `/api/children/${owner}/play/time`;
		const gift = await page.request.post(`${time}/gift`, { headers, data: { previousMinutes: 0 } });
		expect(gift.ok()).toBeTruthy();
		const {
			time: { secondsLeft },
		} = await gift.json();
		await page.request.post(`${time}/used`, { headers, data: { secondsUsed: secondsLeft - 4 } });
		await page.goto(`${home}/games/squishy`);
		await expect(done).toBeVisible();
		await expect(page.getByRole("alertdialog")).toBeVisible({ timeout: 12000 });
		await expect(page.locator("#stage")).toHaveCount(0);
		await page.getByRole("link", { name: "Back to Play" }).click();
		await expect(tile).toBeVisible();
	}
	expect(errors).toEqual([]);
});
