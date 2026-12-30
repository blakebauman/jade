import { expect, test } from "@playwright/test";
import { homeTile, openLanding } from "./helpers.ts";

test("cold start with no connection; offline sign-out is refused", async ({ page, context }) => {
	test.setTimeout(90_000);
	await openLanding(page);
	// Better Auth trusts the dev origin (5190, or E2E_PORT as in .dev.vars); cookies on localhost aren't port-scoped, so the session carries over.
	const h = { Origin: `http://localhost:${process.env.E2E_PORT ?? 5190}` };
	const signUp = await page.request.post("/api/auth/sign-up/email", {
		headers: h,
		data: { email: `off-${Date.now()}@example.com`, password: "spelling-bee-1", name: "P" },
	});
	expect(signUp.ok()).toBeTruthy();
	const child = await (await page.request.post("/api/children", { headers: h, data: { name: "Maya" } })).json();
	const list = await (
		await page.request.post("/api/lists", { headers: h, data: { name: "Week 6", words: [{ word: "cat" }, { word: "dog" }] } })
	).json();
	expect(list.id).toBeTruthy();

	// Online once: the service worker installs and the family's screens are visited.
	await page.goto("/profiles");
	await page.evaluate(() => navigator.serviceWorker.ready);
	await page.reload(); // now controlled by the service worker
	await expect(page).toHaveURL(new RegExp(`/play/${child.id}$`));
	await expect(homeTile(page, "Spelling")).toBeVisible();
	await page.goto(`/play/${child.id}/spelling`);
	await expect(page.getByRole("heading", { name: "Week 6" })).toBeVisible();
	await page.waitForTimeout(800); // list prefetch
	await page.goto(`/play/${child.id}/math`);
	await expect(page.getByRole("heading", { name: "Math: pick a topic" })).toBeVisible();

	// App closed; reopened later with no connection at all.
	const offlinePage = await context.newPage();
	await page.close();
	await context.setOffline(true);
	await offlinePage.goto("/");
	await expect(homeTile(offlinePage, "Havoc Lab")).toBeVisible({ timeout: 10_000 });
	// Paperbloom has never been opened online. Its studio, drafts and photo tracing must work without inference.
	await homeTile(offlinePage, "Paperbloom").click();
	await expect(offlinePage.locator(".curtain")).toHaveCount(0, { timeout: 25000 });
	await offlinePage.locator("#game-canvas").click({ timeout: 15000 });
	await expect(offlinePage.getByText("1 / 15", { exact: true })).toBeVisible();
	await offlinePage.reload();
	await expect(offlinePage.getByText("1 / 15", { exact: true })).toBeVisible({ timeout: 15000 });
	await offlinePage.getByTitle("Pages", { exact: true }).click();
	await offlinePage.getByLabel("Collection", { exact: true }).selectOption("Woodland wonders");
	await offlinePage.getByText("Autumn fox", { exact: true }).click();
	await expect(offlinePage.getByText("0 / 14", { exact: true })).toBeVisible();
	await offlinePage.locator("#game-canvas").click();
	await expect(offlinePage.getByText("1 / 14", { exact: true })).toBeVisible();
	await offlinePage.getByTitle("Pages", { exact: true }).click();
	await offlinePage.getByText("AI Creator", { exact: true }).click();
	await offlinePage.getByLabel("Describe a page").fill("a turtle");
	await expect(offlinePage.getByRole("button", { name: "Generate", exact: true })).toBeDisabled();
	await expect(offlinePage.getByRole("button", { name: "Try demo" })).toBeEnabled();
	await offlinePage.locator("input[type=file]").setInputFiles("public/tiles/bloom-512.webp");
	await offlinePage.getByText("Use outline", { exact: true }).click();
	await expect(offlinePage.getByText("My design 1", { exact: true })).toBeVisible();
	await offlinePage.getByRole("link", { name: "Back to Games" }).click();
	await homeTile(offlinePage, "Havoc Lab").click();
	await expect(offlinePage.getByRole("button", { name: "Detonate" })).toBeVisible({ timeout: 15000 });
	await offlinePage.getByRole("button", { name: "Detonate" }).click();
	await expect
		.poll(() => offlinePage.evaluate((key) => Number(localStorage.getItem(key)), `jade.havoc.best.${child.id}`))
		.toBeGreaterThan(0);
	await offlinePage.getByRole("link", { name: "Back to Games" }).click();
	await homeTile(offlinePage, "Math").click();
	await offlinePage.getByRole("link", { name: "Play" }).first().click();
	await offlinePage.getByRole("button", { name: "Start" }).click();
	await offlinePage.getByRole("button", { name: "1", exact: true }).click();
	await offlinePage.getByRole("button", { name: "Check" }).click();
	await expect(offlinePage.getByText(/Spot on!|Not quite|The answer is/).first()).toBeVisible();

	// A spelling list that was never played online still starts.
	await offlinePage.goto(`/play/${child.id}/round/${list.id}/bee`);
	await expect(offlinePage.getByRole("button", { name: "Start" })).toBeVisible({ timeout: 10_000 });

	// The math answer above is still queued, so signing out warns first. Even "Sign out anyway" needs the server:
	// offline it says it couldn't, and the practice and the remembered family both stay.
	await offlinePage.goto("/parent/settings");
	await offlinePage.getByRole("button", { name: "Sign out" }).click();
	await expect(offlinePage.getByRole("heading", { name: /hasn’t been saved yet/ })).toBeVisible();
	await offlinePage.getByRole("button", { name: "Sign out anyway" }).click();
	await expect(offlinePage.getByRole("alert").filter({ hasText: "Couldn’t sign out" })).toBeVisible();
	expect(await offlinePage.evaluate(() => localStorage.getItem("jade.user"))).not.toBeNull();
	const queued = await offlinePage.evaluate(
		() =>
			new Promise<number>((resolve) => {
				const req = indexedDB.open("jade");
				req.onsuccess = () => {
					const c = req.result.transaction("ops").objectStore("ops").count();
					c.onsuccess = () => resolve(c.result);
				};
			}),
	);
	expect(queued).toBeGreaterThan(0);
});
