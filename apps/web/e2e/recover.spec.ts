import { type BrowserContext, expect, test } from "@playwright/test";

/** Just after a release, a server without a new file answers with the app's page and a 200. */
async function missing(context: BrowserContext, file: RegExp, times: number) {
	const seen = { n: 0 };
	await context.route(file, (route) =>
		seen.n++ < times ? route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>x</title>" }) : route.continue(),
	);
	return seen;
}

const FRONT = "A world to play in. Room to grow.";

test.describe("without a service worker", () => {
	test.use({ serviceWorkers: "block" });

	test("the app's own script is missing twice, and the page comes back by itself", async ({ page, context }) => {
		const seen = await missing(context, /\/assets\/index-[^/]*\.js$/, 2);
		await page.goto("/");
		await expect(page.getByRole("heading", { name: FRONT })).toBeVisible({ timeout: 20_000 });
		expect(seen.n).toBeGreaterThanOrEqual(3);
	});

	test("a page's script is missing, and it comes back by itself", async ({ page, context }) => {
		const seen = await missing(context, /\/assets\/routes-[^/]*\.js$/, 4);
		await page.goto("/");
		await expect(page.getByRole("heading", { name: FRONT })).toBeVisible({ timeout: 25_000 });
		expect(seen.n).toBeGreaterThan(4);
	});

	test("a script that never comes stops the reloads and says so", async ({ page, context }) => {
		test.setTimeout(60_000);
		await missing(context, /\/assets\/index-[^/]*\.js$/, Number.POSITIVE_INFINITY);
		let loads = 0;
		page.on("load", () => loads++);
		await page.goto("/");
		await expect(page.getByRole("heading", { name: "Jade’s World didn’t load" })).toBeVisible({ timeout: 30_000 });
		expect(loads).toBeLessThanOrEqual(4);
		// Asking again works once the file is there.
		await context.unrouteAll();
		await page.getByRole("button", { name: "Try again" }).click();
		await expect(page.getByRole("heading", { name: FRONT })).toBeVisible();
	});
});

test("the service worker never keeps a page as a script, and installs on a later visit", async ({ page, context }) => {
	test.setTimeout(90_000);
	const kept = () =>
		page.evaluate(async () => {
			const bad: string[] = [];
			let good = 0;
			for (const name of await caches.keys())
				for (const r of await (await caches.open(name)).keys()) {
					if (!/\.js$/.test(new URL(r.url).pathname)) continue;
					const type = (await (await caches.open(name)).match(r))?.headers.get("content-type") ?? "";
					if (/javascript/.test(type)) good++;
					else bad.push(r.url);
				}
			return { bad, good, active: !!(await navigator.serviceWorker.getRegistration())?.active };
		});
	// A game's code, which the front page doesn't load: only the service worker asks for it.
	const seen = await missing(context, /\/assets\/WoodsScene-[^/]*\.js$/, Number.POSITIVE_INFINITY);
	await page.goto("/");
	await expect.poll(() => seen.n, { timeout: 30_000 }).toBeGreaterThan(0);
	await page.waitForTimeout(3000);
	expect(await kept()).toMatchObject({ bad: [], active: false });

	await context.unrouteAll();
	await page.reload();
	await expect.poll(async () => (await kept()).active, { timeout: 30_000 }).toBe(true);
	const after = await kept();
	expect(after.bad).toEqual([]);
	expect(after.good).toBeGreaterThan(50);
});

test("a file no release has is missing, not the app's page, and every screen still gets the page", async ({ request }) => {
	const gone = await request.get("/assets/Gone-abc123.js");
	expect(gone.status()).toBe(404);
	expect(gone.headers()["cache-control"]).toBe("no-store");
	const screen = await request.get("/play/abc/games");
	expect(screen.status()).toBe(200);
	expect(await screen.text()).toContain("<!doctype html>");
});
