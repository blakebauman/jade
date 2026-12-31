import { expect, type Page, test } from "@playwright/test";
import { openLanding } from "./helpers.ts";

const SLOW = { timeout: 30_000 };

async function setup(page: Page) {
	await openLanding(page);
	const headers = { Origin: new URL(page.url()).origin };
	await page.request.post("/api/auth/sign-up/email", {
		headers,
		data: { email: `menus-${crypto.randomUUID()}@example.com`, password: "spelling-bee-1", name: "P" },
	});
	const { id } = await (await page.request.post("/api/children", { headers, data: { name: "Ivy" } })).json();
	return id as string;
}

const setState = (page: Page, name: string) =>
	page.evaluate(
		(s) =>
			(
				window as unknown as { __THREE_GAME_TEST_HOOKS__: { setState: (n: string) => Promise<unknown> } }
			).__THREE_GAME_TEST_HOOKS__.setState(s),
		name,
	);

const today = () => new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const menu = (page: Page) => page.getByRole("dialog", { name: "Paused" });

for (const { path, opens, restart } of [
	{ path: "gobble", opens: "Start", restart: true },
	{ path: "jelly", opens: "Start", restart: true },
	{ path: "phoenix", opens: "Start the party", restart: true },
	{ path: "piano", opens: null, restart: false },
	{ path: "bloom", opens: null, restart: false },
	{ path: "woods", opens: "Start", restart: false },
	{ path: "squishy", opens: null, restart: true },
	{ path: "havoc", opens: null, restart: true },
])
	test(`${path} pauses to the same menu as every game`, async ({ page }) => {
		test.setTimeout(90_000);
		const id = await setup(page);
		await page.goto(`/play/${id}/games/${path}`);
		if (opens) {
			await expect(page.getByRole("button", { name: opens, exact: true })).toBeEnabled(SLOW);
			await page.getByRole("button", { name: opens, exact: true }).click();
		}
		const pause = page.getByRole("button", { name: path === "havoc" ? "Menu" : "Pause", exact: true }).last();
		await expect(pause).toBeEnabled(SLOW);
		// Campfire Woods holds the mouse while it's played (where the browser lets it), so there P pauses.
		if (path === "woods") await page.keyboard.press("KeyP");
		else await pause.click();
		await expect(menu(page)).toBeVisible();
		await expect(menu(page).locator(".game-logo-art")).toHaveAttribute("src", `/tiles/${path}-logo.webp`);
		await expect(menu(page).getByRole("link", { name: "All games" })).toBeInViewport();
		await expect(page.getByRole("button", { name: "Carry on" })).toBeFocused();

		// Sound is one setting for every game.
		await menu(page).getByRole("button", { name: "Turn sound off" }).click();
		await expect(menu(page).getByRole("button", { name: "Turn sound on" })).toBeVisible();
		expect(await page.evaluate(() => localStorage.getItem("jade.games.muted"))).toBe("1");

		await menu(page).getByRole("button", { name: "How to play" }).click();
		await expect(menu(page).getByRole("listitem").first()).toBeVisible();
		await expect(menu(page).getByRole("link", { name: "All games" })).toBeVisible();

		// Starting again asks first, and Escape takes it back.
		await expect(menu(page).getByRole("button", { name: "Start again" })).toHaveCount(restart ? 1 : 0);
		if (restart) {
			await menu(page).getByRole("button", { name: "Start again" }).click();
			const sure = page.getByRole("dialog", { name: "Start again?" });
			await expect(sure.getByRole("button", { name: "Keep playing this one" })).toBeFocused();
			await page.keyboard.press("Escape");
			await expect(menu(page)).toBeVisible();
			await menu(page).getByRole("button", { name: "Start again" }).click();
			await sure.getByRole("button", { name: "Start again" }).click();
			await expect(sure).toBeHidden();
		} else {
			await page.keyboard.press("KeyP");
			await expect(menu(page)).toBeHidden();
		}
	});

test("a go started again pays nothing for the one it dropped", async ({ page }) => {
	test.setTimeout(60_000);
	const id = await setup(page);
	await page.goto(`/play/${id}/games/jelly`);
	await expect(page.getByRole("button", { name: "Start", exact: true })).toBeVisible(SLOW);
	await setState(page, "active-play");
	await page.getByRole("button", { name: "Pause", exact: true }).click();
	await menu(page).getByRole("button", { name: "Start again" }).click();
	await page.getByRole("dialog", { name: "Start again?" }).getByRole("button", { name: "Start again" }).click();
	await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
	await expect(page.getByText(/^0 rows|^Rows$/).first()).toBeAttached();
	const status = await (await page.request.get(`/api/children/${id}/play?day=${today()}`)).json();
	expect(status.wallet.tickets).toBe(0);
});

test("results are the same in every game with rounds, and lead on to another", async ({ page }) => {
	test.setTimeout(120_000);
	const id = await setup(page);
	for (const [path, opens] of [
		["gobble", "Start"],
		["jelly", "Start"],
		["phoenix", "Start the party"],
	] as const) {
		await page.goto(`/play/${id}/games/${path}`);
		await expect(page.getByRole("button", { name: opens, exact: true })).toBeVisible(SLOW);
		await setState(page, "results");
		const results = page.getByRole("region", { name: "Results" });
		await expect(results).toBeVisible(SLOW);
		await expect(results.getByText(/best/i).first()).toBeVisible();
		await expect(page.getByRole("button", { name: "Play again" })).toBeVisible();
		await expect(page.getByRole("link", { name: "All games" })).toBeVisible();
		await expect(results.locator(".next-art :is(.tile-logo, .tile-lettering)")).toHaveCount(1);
		const replay = page.getByRole("button", { name: "Play again" });
		const home = page.getByRole("link", { name: "All games" });
		await expect(replay).toBeInViewport({ ratio: 0.99 });
		await expect(home).toBeInViewport({ ratio: 0.99 });
		expect(Math.abs((await replay.boundingBox())!.y - (await home.boundingBox())!.y)).toBeLessThan(2);
		await expect(results.getByRole("link", { name: /^Try / })).not.toHaveAttribute("href", new RegExp(`/${path}$`));
	}
	await page.getByRole("region", { name: "Results" }).getByRole("link", { name: /^Try / }).click();
	await expect(page).not.toHaveURL(/phoenix$/);
});

test("Havoc Lab pays a day's goal once, and nothing for chaos made while games are Free", async ({ page }) => {
	test.setTimeout(120_000);
	const id = await setup(page);
	const headers = { Origin: new URL(page.url()).origin };
	const free = (on: boolean) =>
		page.request.put(`/api/children/${id}/play`, {
			headers,
			data: { free: on, stars: false, practiceFirst: false, goal: "round", timeCosts: false },
		});
	const tickets = async () => (await (await page.request.get(`/api/children/${id}/play?day=${today()}`)).json()).wallet.tickets as number;
	const points = () =>
		page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{"points":0}').points as number, `jade.havoc.today.${id}`);
	const nearly = (n: number) =>
		page.evaluate(
			([k, p]) => {
				const saved = JSON.parse(localStorage.getItem(k as string)!);
				localStorage.setItem(k as string, JSON.stringify({ ...saved, points: p }));
			},
			[`jade.havoc.today.${id}`, n] as const,
		);
	const detonate = async () => {
		const was = await points();
		await page.getByRole("button", { name: "Detonate" }).click();
		await expect.poll(points, SLOW).toBeGreaterThan(was);
	};
	await page.goto(`/play/${id}/games/havoc`);
	await expect(page.getByRole("button", { name: "Detonate" })).toBeVisible(SLOW);
	await detonate();
	await page.waitForTimeout(6000);
	await nearly(9_999);
	await detonate();
	await expect.poll(tickets, SLOW).toBe(5);
	const goal = page.getByRole("progressbar", { name: "Daily chaos goal" });
	await expect(goal).toHaveAttribute("aria-valuemax", "50000");

	await free(true);
	await page.reload();
	await expect(page.getByRole("button", { name: "Detonate" })).toBeVisible(SLOW);
	await expect(goal).toHaveCount(0);
	await nearly(49_999);
	await detonate();
	await free(false);
	await page.reload();
	await expect(page.getByRole("button", { name: "Detonate" })).toBeVisible(SLOW);
	await expect(goal).toHaveAttribute("aria-valuemax", "150000");
	await detonate();
	await page.waitForTimeout(1500);
	expect(await tickets()).toBe(5);
});
