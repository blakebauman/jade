import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { homeTile, openLanding } from "./helpers.ts";

/** A new version of the app is offered, and never reloads a tab by itself. Against a production build, one at a time. */

const BUILT = join(import.meta.dirname, "../.cloudflare/output/v1/workers/default/assets");

/** What puts the build back. Kept outside the tests, so one that fails halfway still leaves it as it was. */
let restore = async () => {};
test.afterEach(async () => {
	await restore();
	restore = async () => {};
});

/** Releases a version whose page says which it is: an open page finds it the next time it looks. */
async function publish(version: string, { broken = false } = {}) {
	// A second release in one test starts from the real build too.
	await restore();
	const [page, worker] = [join(BUILT, "index.html"), join(BUILT, "sw.js")];
	const [html, sw] = await Promise.all([readFile(page, "utf8"), readFile(worker, "utf8")]);
	const revision = /(url:"index\.html",revision:")[^"]+/;
	if (!revision.test(sw)) throw new Error("The service worker doesn't keep index.html as expected");
	restore = async () => {
		await Promise.all([writeFile(page, html), writeFile(worker, sw)]);
	};
	const named = html.replace("<head>", `<head><meta name="version" content="${version}" />`);
	const entry = /<script type="module"[^>]*src="[^"]+"[^>]*><\/script>/;
	if (!entry.test(html)) throw new Error("The page doesn't name the app's script as expected");
	await writeFile(page, broken ? named.replace(entry, '<script type="module">throw new Error("broken release");</script>') : named);
	await writeFile(worker, sw.replace(revision, `$1${version}`));
}

const offer = (page: Page) => page.getByRole("button", { name: "Update now" });
const says = (page: Page) => page.getByRole("status").filter({ hasText: "A new version is ready." });
const isVersion = (page: Page, version: string) => expect(page.locator(`meta[name="version"][content="${version}"]`)).toHaveCount(1);
/** Marks the page, so a reload shows. */
const mark = (page: Page) => page.evaluate(() => void Object.assign(window, { stillHere: true }));
const stillHere = (page: Page) => page.evaluate(() => "stillHere" in window);

/** Has the page look, as it does on coming back to it, until the new version is all on the device. */
async function find(page: Page) {
	await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
	await expect
		.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting?.state), { timeout: 30_000 })
		.toBe("installed");
}

/** A new family with one kid and one list, on the kid's home, with the app kept on the device. */
async function family(page: Page) {
	await openLanding(page);
	const h = { Origin: `http://localhost:${process.env.E2E_PORT ?? 5190}` };
	const signUp = await page.request.post("/api/auth/sign-up/email", {
		headers: h,
		data: { email: `update-${crypto.randomUUID()}@example.com`, password: "spelling-bee-1", name: "P" },
	});
	expect(signUp.ok()).toBeTruthy();
	const child = await (await page.request.post("/api/children", { headers: h, data: { name: "Maya" } })).json();
	const list = await (await page.request.post("/api/lists", { headers: h, data: { name: "Week 6", words: [{ word: "cat" }] } })).json();
	await page.evaluate(() => navigator.serviceWorker.ready);
	const home = `/play/${child.id}`;
	await page.goto(home);
	await expect(homeTile(page, "Havoc Lab")).toBeVisible();
	await mark(page);
	return { home, list: list.id as string };
}

async function openHavoc(page: Page) {
	await homeTile(page, "Havoc Lab").click();
	await expect(page.getByRole("button", { name: "Detonate" })).toBeVisible({ timeout: 15_000 });
}
const leaveGame = (page: Page) => page.getByRole("link", { name: "Back to Games" }).click();

async function secondTab(context: BrowserContext, home: string) {
	const other = await context.newPage();
	await other.goto(home);
	await expect(homeTile(other, "Havoc Lab")).toBeVisible();
	await mark(other);
	return other;
}

test.beforeEach(() => test.setTimeout(90_000));

test("a new version is offered, and starts on the same screen when asked", async ({ page }) => {
	const { home } = await family(page);
	await expect(offer(page)).toHaveCount(0);
	await publish("new");
	await find(page);
	await expect(says(page)).toBeVisible();
	expect(await stillHere(page)).toBe(true);
	await offer(page).click();
	await isVersion(page, "new");
	await expect(page).toHaveURL(new RegExp(`${home}$`));
	await expect(homeTile(page, "Havoc Lab")).toBeVisible();
	await page.waitForTimeout(1500);
	await expect(offer(page)).toHaveCount(0);
});

test("a game is never reloaded or interrupted; the home offers the version after it", async ({ page }) => {
	await family(page);
	await openHavoc(page);
	await publish("new");
	await find(page);
	await page.waitForTimeout(3000);
	expect(await stillHere(page)).toBe(true);
	await expect(offer(page)).toHaveCount(0);
	await leaveGame(page);
	await expect(offer(page)).toBeVisible();
	expect(await stillHere(page)).toBe(true);
});

test("a game in another tab holds the offer back until it's left", async ({ page, context }) => {
	const { home } = await family(page);
	const other = await secondTab(context, home);
	await openHavoc(other);
	await publish("new");
	await find(page);
	await page.waitForTimeout(3000);
	await expect(offer(page)).toHaveCount(0);
	await leaveGame(other);
	await expect(offer(page)).toBeVisible();
});

test("one tab updates, and the other stays as it is until it's asked", async ({ page, context }) => {
	const { home } = await family(page);
	const other = await secondTab(context, home);
	await publish("new");
	await find(page);
	await offer(page).click();
	await isVersion(page, "new");
	expect(await stillHere(other)).toBe(true);
	// A game this tab hasn't loaded yet still opens on the version before.
	await homeTile(other, "Jelly Blocks").click();
	await expect(other).toHaveURL(/\/games\/jelly/);
	await expect(other.locator("canvas").first()).toBeVisible({ timeout: 15_000 });
	expect(await stillHere(other)).toBe(true);
	await other.goBack();
	await offer(other).click();
	await isVersion(other, "new");
});

test("a version nobody asked for starts once the app is closed and opened again", async ({ page, context }) => {
	const { home } = await family(page);
	await publish("new");
	await find(page);
	await page.close();
	// The browser changes over a moment after the last page has gone.
	await new Promise((resolve) => setTimeout(resolve, 1000));
	const later = await context.newPage();
	await later.goto(home);
	await isVersion(later, "new");
});

test("the version on the device starts with no connection", async ({ page, context }) => {
	await family(page);
	await publish("new");
	await find(page);
	await context.setOffline(true);
	await offer(page).click();
	await isVersion(page, "new");
	await expect(homeTile(page, "Havoc Lab")).toBeVisible();
});

test("a word a parent typed but hasn't added holds the offer back until they leave the screen", async ({ page }) => {
	const { list } = await family(page);
	await page.goto(`/parent/lists/${list}`);
	await publish("new");
	await find(page);
	await expect(offer(page)).toBeVisible();
	await page.getByLabel("Add one word").fill("elephant");
	await expect(offer(page)).toHaveCount(0);
	await page.waitForTimeout(1500);
	await expect(offer(page)).toHaveCount(0);
	await page.getByRole("navigation", { name: "Parent" }).getByRole("link", { name: "Settings" }).click();
	await expect(offer(page)).toBeVisible();
});

test("the page's own recovery changes to the version that waits", async ({ page }) => {
	await family(page);
	await publish("new");
	await find(page);
	await page.evaluate(() => window.jadeFresh?.());
	await isVersion(page, "new");
});

test("a release that arrives but can't start says so, and its fix starts by itself", async ({ page }) => {
	await family(page);
	await publish("broken", { broken: true });
	await find(page);
	await offer(page).click();
	await isVersion(page, "broken");
	await expect(page.getByRole("heading", { name: "Jade’s World didn’t load" })).toBeVisible({ timeout: 10_000 });
	await publish("fixed");
	await page.reload();
	await isVersion(page, "fixed");
	await expect(homeTile(page, "Havoc Lab")).toBeVisible({ timeout: 30_000 });
});

test("a game has no empty status of the offer's", async ({ page }) => {
	await family(page);
	await expect(page.locator("[data-update-status]")).toHaveCount(1);
	await openHavoc(page);
	await expect(page.locator("[data-update-status]")).toHaveCount(0);
});
