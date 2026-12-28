import { expect, test } from "@playwright/test";
import { openLanding, shelfTile } from "./helpers.ts";

test("parents can give time, lower a goal and open play without changing item settings", async ({ page }) => {
	await openLanding(page);
	const headers = { Origin: new URL(page.url()).origin };
	await page.request.post("/api/auth/sign-up/email", {
		headers,
		data: { email: `play-${crypto.randomUUID()}@example.com`, password: "spelling-bee-1", name: "P" },
	});
	const { id } = await (await page.request.post("/api/children", { headers, data: { name: "Ava" } })).json();
	const url = `/api/children/${id}/play`;
	const status = async () => (await page.request.get(url)).json();
	await page.request.put(url, { headers, data: { free: false, stars: true, practiceFirst: true, goal: "stars20", timeCosts: true } });
	await page.goto(`/parent/kids?edit=${id}`);
	await page.getByRole("combobox", { name: /Today’s goal/ }).selectOption("stars5");
	await expect.poll(async () => (await status()).settings.goal).toBe("stars5");
	await page.getByRole("button", { name: "Give 10 minutes without stars" }).click();
	await expect(page.getByText(/Added 10 minutes/)).toBeVisible();
	expect(await status()).toMatchObject({ open: false, shut: true, time: { secondsLeft: 600 } });
	await page.goto(`/play/${id}`);
	const games = page.getByRole("list", { name: "Games, Spelling, Math and Code" });
	await expect(shelfTile(page, "Havoc Lab")).toHaveAttribute("aria-disabled", "true");
	await expect(shelfTile(page, "Spelling")).toBeEnabled();
	await page.goto(`/parent/kids?edit=${id}`);
	await page.getByRole("button", { name: "Turn off practice goal and timer" }).click();
	await expect.poll(async () => (await status()).open).toBe(true);
	await page.reload();
	await expect(page.getByText(/Ava can play anytime/)).toBeVisible();
	expect(await status()).toMatchObject({
		settings: { free: false, stars: true, practiceFirst: false, timeCosts: false },
		time: { secondsLeft: 600 },
	});
	await page.goto(`/play/${id}`);
	await expect(games.getByRole("button").first()).toBeEnabled();
	await expect(page.getByRole("button", { name: "More time" })).toHaveCount(0);
});
