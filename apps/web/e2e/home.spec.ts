import { expect, type Page, test } from "@playwright/test";
import { earnStars, homeTile, openLanding } from "./helpers.ts";

async function family(page: Page, names: string[]) {
	await openLanding(page);
	const headers = { Origin: new URL(page.url()).origin };
	await page.request.post("/api/auth/sign-up/email", {
		headers,
		data: { email: `home-${crypto.randomUUID()}@example.com`, password: "spelling-bee-1", name: "P" },
	});
	const ids: string[] = [];
	for (const name of names) ids.push((await (await page.request.post("/api/children", { headers, data: { name } })).json()).id);
	return { headers, ids };
}

test("one kid goes straight to the games, reaches the parent area from there, and leaving it locks the PIN", async ({ page }) => {
	const { headers, ids } = await family(page, ["Ivy"]);
	await page.request.put("/api/parent", { headers, data: { pin: "2468" } });
	await page.goto("/");
	await expect(page).toHaveURL(new RegExp(`/play/${ids[0]}$`));
	await expect(page.getByRole("link", { name: /Who’s playing/ })).toHaveCount(0);

	const gate = page.getByRole("heading", { name: "Parents only" });
	await page.getByRole("link", { name: "Parents" }).click();
	await expect(gate).toBeVisible();
	await page.getByLabel("Enter the 4-digit PIN").fill("2468");
	await page.getByRole("button", { name: "Unlock" }).click();
	await page.getByRole("link", { name: "Back to games. Locks the parent area" }).click();
	await expect(homeTile(page, "Havoc Lab")).toBeVisible();
	await page.getByRole("link", { name: "Parents" }).click();
	await expect(gate).toBeVisible();
	// Someone who opened the gate by mistake gets back to the games too.
	await page.getByRole("link", { name: "Back to games" }).click();
	await expect(homeTile(page, "Havoc Lab")).toBeVisible();
});

test("two kids pick who's playing", async ({ page }) => {
	const { ids } = await family(page, ["Ivy", "Max"]);
	await page.goto("/");
	await expect(page.getByRole("heading", { name: "Who’s playing?" })).toBeVisible();
	await page.getByRole("link", { name: "Max" }).click();
	await expect(page).toHaveURL(new RegExp(`/play/${ids[1]}$`));
	await expect(page.getByRole("link", { name: "Parents" })).toHaveCount(0);
	await page.getByRole("link", { name: /Who’s playing/ }).click();
	await expect(page.getByRole("heading", { name: "Who’s playing?" })).toBeVisible();
});

test("/play goes to the only kid's games, or asks who's playing", async ({ page }) => {
	const { headers, ids } = await family(page, ["Ivy"]);
	await page.goto("/play");
	await expect(page).toHaveURL(new RegExp(`/play/${ids[0]}$`));
	await expect(homeTile(page, "Havoc Lab")).toBeVisible();

	await page.request.post("/api/children", { headers, data: { name: "Max" } });
	await page.goto("/play");
	await expect(page).toHaveURL(/\/profiles$/);
	await expect(page.getByRole("heading", { name: "Who’s playing?" })).toBeVisible();
});

test("every game is on the wall at once, the one played last first", async ({ page }) => {
	const { ids } = await family(page, ["Ivy"]);
	await page.goto(`/play/${ids[0]}`);
	const games = page.getByRole("list", { name: "Games" }).getByRole("button");
	await expect(games).toHaveCount(13);
	await expect(page.getByRole("list", { name: "Learn" }).getByRole("button")).toHaveCount(3);
	// Nothing runs off the side.
	expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
	await homeTile(page, "Jelly Blocks").click();
	await expect(page).toHaveURL(/\/games\/jelly/);
	await page.getByRole("link", { name: "Back to Games" }).click();
	await expect(games.first()).toHaveAccessibleName(/^Jelly Blocks/);
});

test("arrow keys move over the wall in both directions and into Learn", async ({ page }, info) => {
	test.skip(info.project.name !== "laptop", "a keyboard, and the laptop's layout");
	const { ids } = await family(page, ["Ivy"]);
	await page.goto(`/play/${ids[0]}`);
	await expect(homeTile(page, "Havoc Lab")).toBeVisible();
	const press = async (key: string, tile: string) => {
		await page.keyboard.press(key);
		await expect(homeTile(page, tile)).toBeFocused();
	};
	await press("ArrowRight", "Squishy Studio");
	await press("ArrowRight", "Havoc Lab");
	await press("ArrowRight", "Jelly Blocks");
	await press("ArrowDown", "Jade’s Sky City");
	await press("ArrowDown", "Campfire Woods");
	await press("ArrowDown", "Phoenix DJ Party");
	await press("ArrowDown", "Piano Drift");
	await press("ArrowLeft", "Lumen Bay");
	await press("ArrowUp", "Gobble Town");
	await press("Home", "Squishy Studio");
	await press("ArrowDown", "Jade");
	await press("ArrowDown", "Ridgeline");
	await press("ArrowDown", "Spelling");
	await press("ArrowRight", "Math");
	await press("End", "Code");
	await page.keyboard.press("Enter");
	await expect(page).toHaveURL(/\/code$/);
});

test("games shut by a limit say what opens them, and Learn comes first", async ({ page }) => {
	const { headers, ids } = await family(page, ["Ivy"]);
	await page.request.put(`/api/children/${ids[0]}/play`, {
		headers,
		data: { free: false, stars: false, practiceFirst: true, goal: "round", timeCosts: false },
	});
	await page.goto(`/play/${ids[0]}`);
	await expect(page.getByText("Finish a round to open the games")).toBeVisible();
	const havoc = homeTile(page, "Havoc Lab");
	await expect(havoc).toHaveAccessibleName("Havoc Lab, opens after practice");
	// Playwright waits for a disabled button to open; a kid just presses it.
	await havoc.click({ force: true });
	await expect(page).toHaveURL(new RegExp(`/play/${ids[0]}$`));
	const y = async (name: string) => (await homeTile(page, name).boundingBox())!.y;
	expect(await y("Spelling")).toBeLessThan(await y("Havoc Lab"));
	await page.getByRole("button", { name: "Go to Math" }).click();
	await expect(page).toHaveURL(/\/math$/);
});

test("limits are put away in the parent's settings until one is on", async ({ page }) => {
	const { headers, ids } = await family(page, ["Ivy"]);
	await page.goto(`/parent/kids?edit=${ids[0]}`);
	const limits = page.getByRole("button", { name: /^Limits/ });
	const practice = page.getByRole("checkbox", { name: /Practice first/ });
	await expect(limits).toHaveAttribute("aria-expanded", "false");
	await expect(practice).toBeHidden();
	await limits.click();
	await expect(practice).toBeVisible();
	await page.request.put(`/api/children/${ids[0]}/play`, {
		headers,
		data: { free: false, stars: false, practiceFirst: false, goal: "round", timeCosts: true },
	});
	await page.reload();
	await expect(limits).toHaveAttribute("aria-expanded", "true");
});

test("the time sheet spends practice stars once and offers more practice", async ({ page }) => {
	const { headers, ids } = await family(page, ["Ivy"]);
	const id = ids[0]!;
	await page.request.put(`/api/children/${id}/play`, {
		headers,
		data: { free: false, stars: false, practiceFirst: false, goal: "round", timeCosts: true },
	});
	await earnStars(page, headers, id, ["oak", "pine"]);
	await page.goto(`/play/${id}`);
	await page.getByRole("button", { name: "More play time", exact: true }).click();
	const sheet = page.getByRole("dialog", { name: "More play time" });
	await expect(sheet.getByText("6 stars to spend")).toBeVisible();
	await sheet.getByRole("button", { name: "Spend 5 stars for 10 minutes" }).click();
	await expect(sheet.getByText("10 min left")).toBeVisible();
	await expect(sheet.getByText("1 star to spend")).toBeVisible();
	await expect(sheet.getByText(/Earn 4 more stars/)).toBeVisible();
	await sheet.getByRole("button", { name: "Go to Math" }).click();
	await expect(page).toHaveURL(/\/math$/);
	await page.getByRole("link", { name: "Home", exact: true }).click();
	await expect(page.getByRole("button", { name: /10 min of play time left/ })).toBeVisible();
});
