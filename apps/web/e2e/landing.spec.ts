import { expect, test } from "@playwright/test";
import { openLanding } from "./helpers.ts";

test("explore games and switch between joining and signing in", async ({ page }) => {
	await openLanding(page);
	const dialog = page.getByRole("dialog");
	const join = page.getByRole("button", { name: "Join", exact: true });
	await expect(dialog).toBeHidden();
	await expect(page.getByRole("img", { name: "Jade's World" })).toBeInViewport();
	await expect(join).toBeInViewport();
	await join.focus();
	await page.keyboard.press("Enter");
	await expect(dialog.getByLabel("Your name")).toBeVisible();
	await dialog.getByRole("button", { name: "Already joined? Sign in" }).click();
	await expect(dialog.getByLabel("Your name")).toBeHidden();
	await page.keyboard.press("Escape");
	await expect(dialog).toBeHidden();
	await expect(join).toBeFocused();
	await page.getByRole("link", { name: "Games" }).click();
	await page.getByRole("button", { name: "Ridgeline" }).click();
	await expect(page.getByRole("heading", { name: "Ridgeline" })).toBeVisible();
	await page.getByRole("button", { name: "Join to play" }).click();
	await expect(dialog.getByLabel("Your name")).toBeVisible();
	await dialog.getByRole("button", { name: "Close" }).click();
	await page.getByText("Can we practice this week’s spelling list?").click();
	await expect(page.getByText("Paste the list", { exact: false })).toBeVisible();
});

test("every game has its artwork and logo on the public homepage", async ({ page }) => {
	await openLanding(page);
	await page.getByRole("link", { name: "Games" }).click();
	const gallery = page.getByRole("region", { name: "Explore the games" });
	const tiles = gallery.locator("button[aria-pressed]");
	await expect(tiles).toHaveCount(12);
	const havoc = gallery.getByRole("button", { name: "Havoc Lab", pressed: true });
	await expect(havoc.locator(".tile-logo")).toHaveAttribute("src", "/tiles/havoc-logo.webp");
	await expect(tiles.filter({ has: page.locator(".tile-logo, .tile-lettering") })).toHaveCount(12);
	// The pictures load as they come near the screen, and a jump to the last could pass some by.
	for (const tile of await tiles.all()) await tile.scrollIntoViewIfNeeded();
	await expect
		.poll(() =>
			tiles.evaluateAll(
				(buttons) =>
					buttons.filter((button) => {
						const art = button.querySelector("img:not(.tile-logo)");
						return art && Array.from(button.querySelectorAll("img")).every((img) => img.naturalWidth > 0);
					}).length,
			),
		)
		.toBe(12);
	const pulse = gallery.getByRole("button", { name: "Pulse Foundry" });
	await expect(pulse.locator(".tile-logo")).toHaveAttribute("src", "/tiles/pulse-logo.webp");
	await pulse.click();
	await expect(gallery.getByRole("heading", { name: "Pulse Foundry" })).toBeVisible();
	const lumen = gallery.getByRole("button", { name: "Lumen Bay" });
	await expect(lumen.locator(".tile-logo")).toHaveAttribute("src", "/tiles/lumen-logo.webp");
	await lumen.click();
	await expect(gallery.getByRole("heading", { name: "Lumen Bay" })).toBeVisible();
	const bloom = gallery.getByRole("button", { name: "Paperbloom" });
	await expect(bloom.locator(".tile-logo")).toHaveAttribute("src", "/tiles/bloom-logo.webp");
	await bloom.click();
	await expect(gallery.getByRole("heading", { name: "Paperbloom" })).toBeVisible();
	const studio = gallery.getByRole("button", { name: "Jade’s studio" });
	await expect(studio.locator("svg:not(.tile-lettering)")).toBeVisible();
	await studio.click();
	await expect(gallery.getByRole("heading", { name: "Jade’s studio" })).toBeVisible();
});

test("a returning parent signs in from the homepage", async ({ page }) => {
	await openLanding(page);
	const email = `landing-${crypto.randomUUID()}@example.com`;
	const password = "spelling-bee-1";
	const response = await page.request.post("/api/auth/sign-up/email", {
		headers: { Origin: new URL(page.url()).origin },
		data: { name: "Parent", email, password },
	});
	expect(response.ok()).toBe(true);
	await page.context().clearCookies();
	await page.getByRole("button", { name: "Sign in", exact: true }).click();
	const dialog = page.getByRole("dialog");
	await dialog.getByLabel("Email").fill(email);
	await dialog.getByLabel("Password").fill(password);
	await dialog.getByRole("button", { name: "Sign in", exact: true }).click();
	await expect(page).toHaveURL(/\/profiles/);
});

test("Learn previews check answers without starting a saved session", async ({ page }) => {
	const sessions: string[] = [];
	const preview = page.getByRole("heading", { name: "Try a practice round" });
	page.on("request", (request) => {
		if (request.url().includes("/api/sessions")) sessions.push(request.url());
	});
	await openLanding(page);
	await expect(preview).toHaveCount(0);
	await page.getByRole("link", { name: "Learn" }).click();
	const learn = page.getByRole("region", { name: "Try a practice round" });
	const key = (name: string) => learn.getByRole("button", { name, exact: true });
	for (const letter of "trial") await key(`Place ${letter}`).first().click();
	await key("Check").click();
	await expect(learn.getByRole("status")).toContainText("Try again");
	await key("Clear").click();
	for (const letter of "trail") await key(`Place ${letter}`).first().click();
	await key("Check").click();
	await key("Next word").click();
	await expect(learn.getByText(/A machine/)).toBeVisible();
	await key("Math").click();
	await key("1").click();
	await key("Check").click();
	await expect(learn.getByRole("status")).toContainText("6 × 7 = 42");
	await key("4").click();
	await key("2").click();
	await key("Check").click();
	await key("Next problem").click();
	await expect(learn.getByRole("img", { name: "32 divided by 4 equals blank" })).toBeVisible();
	expect(sessions).toEqual([]);
});

test("a stalled session lookup still lets visitors open the homepage", async ({ page }) => {
	await page.route("**/api/auth/get-session**", () => {
		/* Keep the request pending until the client aborts. */
	});
	await page.goto("/");
	await expect(page.getByRole("button", { name: "Join", exact: true })).toBeVisible({ timeout: 8000 });
});

test("the local preview preserves a signed-in family", async ({ page }) => {
	await openLanding(page);
	const response = await page.request.post("/api/auth/sign-up/email", {
		headers: { Origin: new URL(page.url()).origin },
		data: { email: `preview-${crypto.randomUUID()}@example.com`, password: "spelling-bee-1", name: "Parent" },
	});
	expect(response.ok()).toBe(true);
	await page.goto("/?preview=true");
	await expect(page.getByRole("button", { name: "Join", exact: true })).toBeVisible();
	await page.goto("/");
	await expect(page.getByRole("heading", { name: "Who’s playing?" })).toBeVisible();
});

for (const stalled of ["session", "children"]) {
	test(`a signed-in family can retry a stalled ${stalled} request`, async ({ page }) => {
		await openLanding(page);
		const response = await page.request.post("/api/auth/sign-up/email", {
			headers: { Origin: new URL(page.url()).origin },
			data: { email: `recovery-${crypto.randomUUID()}@example.com`, password: "spelling-bee-1", name: "Parent" },
		});
		expect(response.ok()).toBe(true);
		let checks = 0;
		if (stalled === "session") {
			await page.route("**/api/auth/get-session**", (route) => {
				if (++checks !== 2) return route.continue();
			});
		} else {
			await page.route("**/api/children", () => {});
		}
		await page.goto("/");
		await expect(page.getByRole("heading", { name: "This is taking too long" })).toBeVisible({ timeout: 8500 });
		const retry = page.getByRole("button", { name: "Try again" });
		await expect(retry).toBeVisible({ timeout: 8500 });
		if (stalled === "children") await page.unroute("**/api/children");
		await retry.click();
		await expect(page.getByRole("heading", { name: "Who’s playing?" })).toBeVisible();
	});
}
