import { QUESTS } from "@jade/core";
import { expect, type Page, test } from "@playwright/test";
import { openLanding } from "./helpers.ts";

async function setup(page: Page) {
	await openLanding(page);
	const h = { Origin: new URL(page.url()).origin };
	await page.request.post("/api/auth/sign-up/email", {
		headers: h,
		data: { email: `quests-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`, password: "spelling-bee-1", name: "P" },
	});
	return (await (await page.request.post("/api/children", { headers: h, data: { name: "Ava" } })).json()).id as string;
}

const today = (page: Page) =>
	page.evaluate(() => new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()));

test("today's quests show on the Play page, and a finished one pays its tickets once", async ({ page }) => {
	const id = await setup(page);
	await page.goto(`/play/${id}/games`);
	await page.getByRole("button", { name: "Quests" }).click();
	const board = page.getByRole("region", { name: "Today’s quests" });
	await expect(board).toBeVisible();
	await expect(board.getByRole("listitem")).toHaveCount(3);
	await expect(board.getByText("0 of 3 done")).toBeVisible();

	// Every quest finished on this device (whichever three today's are).
	const day = await today(page);
	const progress = Object.fromEntries(
		QUESTS.map((q) => [q.id, q.mode === "distinct" ? Array.from({ length: q.need }, (_, i) => `x${i}`) : q.need]),
	);
	await page.evaluate(
		([key, value]) => localStorage.setItem(key!, value!),
		[`jade.quests.${id}`, JSON.stringify({ day, progress, collected: [] })],
	);
	await page.reload();
	await page.getByRole("button", { name: "Quests" }).click();
	await expect(board.getByText("3 of 3 done")).toBeVisible();

	const collect = board.getByRole("button", { name: /^Collect/ }).first();
	const tickets = Number((await collect.textContent())!.replace(/\D/g, ""));
	await collect.click();
	await expect(board.getByText(`Done! ${tickets} tickets collected`)).toBeVisible();
	await expect(board.getByRole("button", { name: /^Collect/ })).toHaveCount(2);
	const wallet = async () => (await (await page.request.get(`/api/children/${id}/play?day=${day}`)).json()).wallet.tickets as number;
	await expect(board.locator(".quest-summary .ticket")).toHaveText(`${tickets} tickets`);
	await expect.poll(wallet).toBe(tickets);

	// A second collect of the same quest (another tab, a resend) pays nothing more.
	const key = `quest:${day}-${(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).collected[0], `jade.quests.${id}`)) as string}`;
	const again = await page.request.post(`/api/children/${id}/play/earn`, {
		headers: { Origin: new URL(page.url()).origin },
		data: { key, tickets, day },
	});
	expect((await again.json()).earned).toBe(0);
	expect(await wallet()).toBe(tickets);
});

test("an offline claim syncs on the home screen without another tap", async ({ page, context }) => {
	const id = await setup(page);
	const day = await today(page);
	const progress = Object.fromEntries(
		QUESTS.map((q) => [q.id, q.mode === "distinct" ? Array.from({ length: q.need }, (_, i) => String(i)) : q.need]),
	);
	await page.evaluate(
		({ id, day, progress }) => localStorage.setItem(`jade.quests.${id}`, JSON.stringify({ day, progress, collected: [] })),
		{ id, day, progress },
	);
	await page.goto(`/play/${id}`);
	await page.getByRole("button", { name: "Quests, 3 to collect" }).click();
	const board = page.getByRole("region", { name: "Today’s quests" });
	const collect = board.getByRole("button", { name: /^Collect/ });
	const tickets = Number((await collect.first().textContent())!.replace(/\D/g, ""));
	await context.setOffline(true);
	try {
		await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);
		await collect.first().click();
		await expect(board.getByText("Waiting to sync")).toBeVisible();
		await expect(collect).toHaveCount(2);
		await expect(board.locator(".quest-summary .ticket")).toHaveText("0 tickets");
		await page.getByRole("button", { name: "Close", exact: true }).click();
		await page.getByRole("button", { name: "Quests, 2 to collect" }).click();
	} finally {
		await context.setOffline(false);
	}
	await expect(board.getByText(`Done! ${tickets} tickets collected`)).toBeVisible();
	await expect(board.locator(".quest-summary .ticket")).toHaveText(`${tickets} tickets`);
	await expect(collect).toHaveCount(2);
	await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), `jade.playearn.${id}`)).toBeNull();
});

test("a quest still to do takes the kid straight to its game", async ({ page }) => {
	const id = await setup(page);
	await page.goto(`/play/${id}/games`);
	await page.getByRole("button", { name: "Quests" }).click();
	const board = page.getByRole("region", { name: "Today’s quests" });
	const card = board.getByRole("button").first();
	const text = (await card.textContent())!;
	const game = QUESTS.find((q) => text.includes(q.label))!.game;
	await card.click();
	const where = {
		gobble: /\/games\/gobble$/,
		jelly: /\/games\/jelly$/,
		town: /\/games\/roxy\/town$/,
		studio: /\/games\/roxy$/,
		woods: /\/games\/woods$/,
		phoenix: /\/games\/phoenix$/,
		havoc: /\/games\/havoc$/,
	};
	await expect(page).toHaveURL(where[game]);
});

test("visiting a place in town counts toward today's town quests", async ({ page }) => {
	const id = await setup(page);
	await page.goto(`/play/${id}/games/roxy/place/park`);
	await expect(page.getByRole("heading", { name: /park/i })).toBeVisible();
	const day = await today(page);
	const stored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), `jade.quests.${id}`);
	expect(stored.day).toBe(day);
	// Only today's quests keep progress; a town quest today has the park in it.
	for (const [qid, value] of Object.entries(stored.progress)) {
		expect(qid).toMatch(/^town-/);
		expect(value).toEqual(["park"]);
	}
});

test("a quest finished while games were Free shows Done and never offers to collect", async ({ page }) => {
	const id = await setup(page);
	await page.goto(`/play/${id}/games`);
	await page.getByRole("button", { name: "Quests" }).click();
	const board = page.getByRole("region", { name: "Today’s quests" });
	await expect(board).toBeVisible();
	const day = await today(page);
	const progress = Object.fromEntries(
		QUESTS.map((q) => [q.id, q.mode === "distinct" ? Array.from({ length: q.need }, (_, i) => `x${i}`) : q.need]),
	);
	await page.evaluate(
		([key, value]) => localStorage.setItem(key!, value!),
		[`jade.quests.${id}`, JSON.stringify({ day, progress, collected: [], unpaid: QUESTS.map((q) => q.id) })],
	);
	await page.reload();
	await page.getByRole("button", { name: "Quests" }).click();
	await expect(board.getByText("3 of 3 done")).toBeVisible();
	await expect(board.getByText("Done!", { exact: true })).toHaveCount(3);
	await expect(board.getByRole("button", { name: /^Collect/ })).toHaveCount(0);
});
