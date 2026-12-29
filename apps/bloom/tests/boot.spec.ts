import { expect, test } from "@playwright/test";

test("the opening wordmark loads before the game and carries through to the studio", async ({ page }, info) => {
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("console", (msg) => {
		if (msg.type() === "error") errors.push(msg.text());
	});
	let resume!: () => void;
	const paused = new Promise<void>((resolve) => {
		resume = resolve;
	});
	await page.route("**/assets/*.js", async (route) => {
		await paused;
		await route.continue();
	});
	await page.goto("/", { waitUntil: "commit" });
	const logo = page.locator("#opening img");
	let source: string | null = null;
	try {
		await expect(logo).toBeInViewport();
		source = await logo.getAttribute("src");
		await logo.evaluate((img: HTMLImageElement) => img.decode());
		await expect(page.getByRole("status")).toHaveText("Laying out the paper…");
		await page.locator('link[rel="icon"]').evaluate(async (el: HTMLLinkElement) => {
			const icon = new Image();
			icon.src = el.href;
			await icon.decode();
		});
		await page.screenshot({ path: `artifacts/flow-${info.project.name}/opening.png`, scale: "css" });
	} finally {
		resume();
	}
	await expect(page.locator("#game-canvas")).toBeVisible();
	await expect(logo).toHaveCount(0);
	await expect(page.locator(".pb-logo")).toHaveAttribute("src", new URL(source!, page.url()).href);
	expect(errors).toEqual([]);
});

// Intercepting the bundle disables the HTTP cache. Measure reuse on a normal navigation.
test("the browser loads the shared logo only once", async ({ page }) => {
	await page.goto("/");
	await page.locator(".pb-logo").evaluate((img: HTMLImageElement) => img.decode());
	const resources = await page.evaluate(
		() => performance.getEntriesByType("resource").filter((entry) => entry.name.includes("wordmark-")).length,
	);
	expect(resources).toBe(1);
});

test("retry recovers from a missing studio bundle", async ({ page }) => {
	await page.route("**/assets/*.js", (route) => route.abort(), { times: 1 });
	await page.goto("/");
	await expect(page.getByRole("status")).toHaveText("The studio couldn’t load.");
	await page.getByRole("button", { name: "Try again" }).click();
	await expect(page.locator("#game-canvas")).toBeVisible();
	await expect(page.locator("#opening")).toHaveCount(0);
});
