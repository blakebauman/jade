import { expect, type Page, test } from "@playwright/test";
import { openLanding, stubVoice } from "./helpers.ts";

/** An iPhone's notch and home bar, as the installed app sees them. Playwright can't emulate env(safe-area-inset-*). */
const TOP = 47;
const BOTTOM = 34;

async function fakeNotch(page: Page) {
	await page.addInitScript(
		([top, bottom]) => {
			// Inline on <html>: outranks the stylesheet's :root whenever Vite adds it. Init scripts run before the
			// parser has made <html>, so wait for it rather than writing to nothing.
			const apply = () => {
				document.documentElement.style.setProperty("--safe-top", `${top}px`);
				document.documentElement.style.setProperty("--safe-bottom", `${bottom}px`);
			};
			if (document.documentElement) apply();
			else
				new MutationObserver((_, watch) => {
					if (!document.documentElement) return;
					watch.disconnect();
					apply();
				}).observe(document, { childList: true });
		},
		[TOP, BOTTOM],
	);
}

async function setup(page: Page) {
	await openLanding(page);
	const h = { Origin: new URL(page.url()).origin };
	await page.request.post("/api/auth/sign-up/email", {
		headers: h,
		data: { email: `dev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`, password: "spelling-bee-1", name: "P" },
	});
	return (await (await page.request.post("/api/children", { headers: h, data: { name: "Ivy" } })).json()).id as string;
}

const top = async (el: ReturnType<Page["locator"]>) => {
	await expect(el).toBeVisible();
	return (await el.boundingBox())!.y;
};

test("nothing sits under the notch or the home bar", async ({ page }) => {
	await fakeNotch(page);
	await stubVoice(page);
	const childId = await setup(page);

	await page.goto(`/play/${childId}`);
	expect(await top(page.getByRole("heading", { level: 1 }).locator("xpath=following-sibling::header"))).toBeGreaterThanOrEqual(TOP);

	await page.goto(`/play/${childId}/math/facts`);
	await page.getByRole("button", { name: "Start" }).click();
	expect(await top(page.getByRole("link", { name: "Leave round" }))).toBeGreaterThanOrEqual(TOP);
	// The Keypad is the lowest thing on the screen: its last key clears the home bar.
	const check = page.getByRole("button", { name: "Check" });
	await check.scrollIntoViewIfNeeded();
	const main = (await page.locator("main").boundingBox())!;
	const box = (await check.boundingBox())!;
	expect(main.y + main.height - (box.y + box.height)).toBeGreaterThanOrEqual(BOTTOM);

	await page.goto("/parent");
	expect(await top(page.getByRole("link", { name: "Back to games", exact: true }))).toBeGreaterThanOrEqual(TOP);
});

test("a phone on its side keeps the studio's panel beside the scene", async ({ page }, info) => {
	test.skip(info.project.name !== "phone-landscape", "phone-on-its-side layout");
	const childId = await setup(page);
	await page.goto(`/play/${childId}/games/roxy`);
	const panel = page.getByRole("region", { name: "Dress-up panel" });
	await expect(panel).toBeVisible();
	const toggle = page.getByRole("button", { name: "Hide dress-up panel" });
	// The wardrobe mounts behind the loading screen. Wait until the controls can receive taps.
	await toggle.tap({ trial: true });
	const box = (await panel.boundingBox())!;
	const { width, height } = page.viewportSize()!;
	expect(box.x).toBeGreaterThan(width / 2);
	// A floating column down the right, inset from the edges: not a bottom sheet.
	expect(box.height).toBeGreaterThan(height * 0.75);
	const button = (await toggle.boundingBox())!;
	expect(box.y).toBeGreaterThan(button.y + button.height);
	await page.screenshot({ path: "test-results/phone-landscape-studio.png" });
});

test("metered games keep the timer tappable and sheet controls clear of the notch", async ({ page }, info) => {
	test.skip(info.project.name !== "phone", "Rotate one WebKit phone through narrow and landscape layouts");
	const id = await setup(page);
	await page.request.put(`/api/children/${id}/play`, {
		headers: { Origin: new URL(page.url()).origin },
		data: { free: false, stars: false, practiceFirst: false, goal: "round", timeCosts: true },
	});
	await page.route("**/api/children/*/play?*", async (route) => {
		const response = await route.fetch();
		const data = await response.json();
		data.wallet.tickets = 12345;
		await route.fulfill({ response, json: data });
	});
	await page.goto(`/play/${id}`);
	const timer = page.getByRole("button", { name: /Get more time/ });
	const quests = page.getByRole("button", { name: "Quests" });
	const sheet = page.getByRole("dialog");
	const close = sheet.getByRole("button", { name: "Close" });
	for (const [width, height, edge] of [
		[320, 568, 0],
		[844, 390, 59],
		[568, 320, 42],
	] as const) {
		await page.setViewportSize({ width, height });
		await page.evaluate((inset) => {
			for (const side of ["left", "right"]) document.documentElement.style.setProperty(`--safe-${side}`, `${inset}px`);
			document.documentElement.style.setProperty("--safe-bottom", "21px");
		}, edge);
		await expect(timer).toBeVisible();
		await expect(page.locator(".home-kid").getByText("Ivy")).toBeVisible();
		await timer.tap();
		await expect(sheet).toHaveAccessibleName("More play time");
		const box = (await close.boundingBox())!;
		expect(box.x + box.width).toBeLessThanOrEqual(width - edge);
		await close.tap();
		await quests.tap();
		await expect(sheet).toHaveAccessibleName("Today’s quests");
		await sheet.getByRole("listitem").last().scrollIntoViewIfNeeded();
		await expect(close).toBeInViewport({ ratio: 1 });
		await close.tap();
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
	}
});

test("a short phone keeps Join, Sign in and Close reachable", async ({ page }, info) => {
	test.skip(info.project.name !== "phone-landscape", "compact account dialog");
	await page.setViewportSize({ width: 568, height: 320 });
	await openLanding(page);
	await page.evaluate(() => {
		for (const side of ["left", "right"]) document.documentElement.style.setProperty(`--safe-${side}`, "44px");
		document.documentElement.style.setProperty("--safe-bottom", "21px");
	});
	const join = page.getByRole("button", { name: "Join", exact: true });
	await join.tap();
	const dialog = page.getByRole("dialog");
	const close = dialog.getByRole("button", { name: "Close" });
	await expect(dialog.getByRole("button", { name: "Create family account" })).toBeInViewport({ ratio: 1 });
	const switchMode = dialog.getByRole("button", { name: "Already joined? Sign in" });
	await switchMode.scrollIntoViewIfNeeded();
	await expect(close).toBeInViewport({ ratio: 1 });
	await switchMode.tap();
	await expect(dialog.getByLabel("Email")).toBeInViewport({ ratio: 1 });
	await close.tap();
	await join.tap();
	await expect(dialog.getByLabel("Your name")).toBeInViewport({ ratio: 1 });
});
