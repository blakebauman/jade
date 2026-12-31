import { expect, type Page, test } from "@playwright/test";
import { homeTile, openLanding } from "./helpers.ts";

const SLOW = { timeout: 30_000 };

async function setup(page: Page) {
	await openLanding(page);
	const headers = { Origin: new URL(page.url()).origin };
	await page.request.post("/api/auth/sign-up/email", {
		headers,
		data: { email: `profile-${crypto.randomUUID()}@example.com`, password: "spelling-bee-1", name: "P" },
	});
	const { id } = await (await page.request.post("/api/children", { headers, data: { name: "Ivy" } })).json();
	return { id: id as string, headers };
}

const myPage = (page: Page) => page.getByRole("link", { name: /^Ivy, level \d+: your page and trophies/ });
const game = (page: Page, name: string) =>
	page.getByRole("listitem").filter({ has: page.getByRole("link", { name: new RegExp(`^${name}`) }) });

test("a finished game earns a trophy, which waits on the kid's page and is seen once", async ({ page }) => {
	test.setTimeout(90_000);
	const { id } = await setup(page);
	await page.goto(`/play/${id}/games/jelly`);
	await expect(page.getByRole("button", { name: "Start", exact: true })).toBeVisible(SLOW);
	await page.evaluate(() =>
		(window as unknown as { __THREE_GAME_TEST_HOOKS__: { setState: (n: string) => Promise<unknown> } }).__THREE_GAME_TEST_HOOKS__.setState(
			"results",
		),
	);
	const results = page.getByRole("region", { name: "Results" });
	await expect(results.getByText("New trophy: First wobble")).toBeVisible(SLOW);
	await expect(results.getByText("Level up! You can wear the Bubblegum frame.")).toBeVisible();

	await page.getByRole("link", { name: "All games" }).click();
	await expect(homeTile(page, "Jelly Blocks")).toBeVisible();
	await expect(myPage(page)).toHaveAccessibleName(/\d+ new$/);
	await myPage(page).click();
	await expect(page.getByRole("heading", { name: "Ivy", level: 1 })).toBeVisible();
	if ((page.viewportSize()?.width ?? 0) < 1024) {
		await page.getByRole("link", { name: "Jump to trophies" }).click();
		await expect(page.getByRole("heading", { name: "Trophies" })).toBeInViewport();
	}
	const jelly = game(page, "Jelly Blocks");
	await expect(jelly.getByText("New", { exact: true }).first()).toBeVisible();
	await expect(jelly.getByText(/^Best: [\d,]+$/)).toBeVisible();
	await expect(jelly.getByText("Jelly legend (not yet)")).toBeVisible();

	await page.getByRole("link", { name: "Games", exact: true }).click();
	await expect(myPage(page)).toHaveAccessibleName(/^Ivy, level \d+: your page and trophies$/);
});

test("bests and trophies follow the kid to another device", async ({ page, browser }) => {
	const { id, headers } = await setup(page);
	const records = { "gobble.goes": 3, "gobble.best": 2898, "gobble.time": 600 };
	await page.request.post(`/api/children/${id}/records`, { headers, data: { device: crypto.randomUUID(), records } });
	const other = await browser.newContext({ storageState: await page.context().storageState({}) });
	const p = await other.newPage();
	await p.goto(`${headers.Origin}/play/${id}/profile`);
	await expect(p.getByText("Favorite game: Gobble Town")).toBeVisible();
	await expect(game(p, "Gobble Town").getByText("Best: 2,898")).toBeVisible();
	await expect(p.getByText("3 of 52 trophies")).toBeVisible();
	const filter = p.getByRole("checkbox", { name: "Earned only" });
	await filter.check();
	await expect(p.locator(".profile-game-head")).toHaveCount(1);
	await expect(p.locator(".trophy")).toHaveCount(3);
	await expect(game(p, "Gobble Town").locator(".trophy.foil")).toHaveCount(1);
	await filter.uncheck();
	await expect(p.locator(".profile-game-head")).toHaveCount(13);
	// The game itself knows the best too.
	await p.goto(`${headers.Origin}/play/${id}/games/gobble`);
	await expect(p.getByText(/Your best:/)).toContainText(/2,?898/, SLOW);
	await other.close();
});

test("with games shut by a parent's limit the page still opens, but starts no game", async ({ page }) => {
	const { id, headers } = await setup(page);
	await page.request.put(`/api/children/${id}/play`, {
		headers,
		data: { free: false, stars: false, practiceFirst: true, goal: "round", timeCosts: false },
	});
	await page.goto(`/play/${id}/profile`);
	await expect(page.getByText("0 of 52 trophies")).toBeVisible();
	await expect(page.getByText("Havoc Lab")).toBeVisible();
	await expect(page.getByRole("link", { name: /Havoc Lab|look/ })).toHaveCount(0);
});

test("a level opens frames and titles to wear, which show wherever the kid does", async ({ page }) => {
	const { id, headers } = await setup(page);
	await page.request.post("/api/children", { headers, data: { name: "Theo" } });
	// 2 trophies and 3 rounds: 260 points, level 3.
	await page.request.post(`/api/children/${id}/records`, {
		headers,
		data: { device: crypto.randomUUID(), records: { "gobble.goes": 3, "gobble.best": 1200 } },
	});
	await page.goto(`/play/${id}/profile`);
	await expect(page.getByText("Level 3", { exact: true })).toBeVisible();
	await expect(page.getByText("Level 4 unlocks the Ocean frame")).toBeVisible();
	await expect(page.getByText("190 to level 4")).toBeVisible();
	await page.getByRole("button", { name: "Frames and titles, 2 new" }).click();
	const sheet = page.getByRole("dialog", { name: "Frames and titles" });
	await expect(sheet.getByRole("button", { name: /^Ocean/ })).toBeDisabled();
	await sheet.getByRole("button", { name: /^Bubblegum/ }).click();
	await expect(sheet.getByRole("button", { name: /^Bubblegum/ })).toHaveAttribute("aria-pressed", "true");
	await sheet.getByRole("button", { name: /^Explorer/ }).click();
	await sheet.getByRole("button", { name: "Close" }).click();
	await expect(page.getByRole("region", { name: "About you" }).getByText("Explorer")).toBeVisible();

	// Saved: the picker shows it after loading everything again, and only on this kid.
	await expect
		.poll(async () => (await (await page.request.get("/api/children")).json())[0])
		.toMatchObject({ frame: "bubblegum", title: "explorer" });
	await page.goto("/profiles");
	await expect(page.locator(".kid-sticker[data-frame='bubblegum']")).toHaveCount(1);
	await expect(page.locator(".kid-sticker")).toHaveCount(2);
});
