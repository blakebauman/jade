import { expect, type Page, test } from "@playwright/test";
import { earnStars, homeTile, negativeTouchIds, openLanding } from "./helpers.ts";

const today = () => new Date().toISOString().slice(0, 10);

async function setup(page: Page, names = ["Ava"]) {
	await openLanding(page);
	const h = { Origin: new URL(page.url()).origin };
	await page.request.post("/api/auth/sign-up/email", {
		headers: h,
		data: { email: `roxy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`, password: "spelling-bee-1", name: "P" },
	});
	const ids: string[] = [];
	for (const name of names) ids.push((await (await page.request.post("/api/children", { headers: h, data: { name } })).json()).id);
	return { h, ids };
}

/** Earn tickets the real way: things found around the city, 10 tickets each. */
async function findThings(page: Page, h: Record<string, string>, childId: string, findIds: string[]) {
	for (const findId of findIds) await page.request.post(`/api/children/${childId}/roxy/find`, { headers: h, data: { findId } });
}

/**
 * Hold the page's date still, and nothing else. `page.clock` also swaps requestAnimationFrame for timers, which don't
 * wait for the last frame to be drawn: without a GPU the studio's drawing piles up until a tap can't get through.
 */
async function fixDate(page: Page, at: string) {
	await page.addInitScript((now) => {
		window.Date = new Proxy(Date, {
			construct: (real, args) => Reflect.construct(real, args.length ? args : [now]),
			get: (real, key) => (key === "now" ? () => now : Reflect.get(real, key)),
		});
	}, new Date(at).getTime());
}

/** The panel beside the scene, opened if it isn't already. */
async function showPanel(page: Page) {
	const show = page.getByRole("button", { name: /^Show / });
	const hide = page.getByRole("button", { name: /^Hide / });
	await expect(show.or(hide).first()).toBeVisible();
	if (await show.first().isVisible()) await show.first().click();
}

test("style a character, add cat ears with a gem, and save it to the gallery", async ({ page }) => {
	const { ids } = await setup(page);
	await page.goto(`/play/${ids[0]}`);
	await homeTile(page, "Jade").click();

	const starters = page.getByRole("group", { name: "Looks to start from" });
	await expect(starters.getByRole("button")).toHaveCount(4);
	for (let i = 1; i <= 4; i++) await expect(starters.getByRole("img", { name: `Look ${i}` })).toBeVisible();
	const second = starters.getByRole("button", { name: "Look 2" });
	await second.click();
	await expect(second).toHaveAttribute("aria-pressed", "true");
	await page.getByRole("button", { name: "Start with this one" }).click();
	await expect(starters).toBeHidden();

	// One primary key in the studio.
	await expect(page.locator('main [data-variant="go"]')).toHaveCount(1);
	await page.getByRole("tab", { name: "Hair" }).click();
	// Each starter look is random, so start from a known style before checking Undo.
	await page.getByRole("button", { name: "Buzz", exact: true }).click();
	await page.getByRole("button", { name: "Coily", exact: true }).click();
	await expect(page.getByRole("button", { name: "Coily", exact: true })).toHaveAttribute("aria-pressed", "true");
	await page.getByRole("button", { name: "Undo" }).click();
	await expect(page.getByRole("button", { name: "Coily", exact: true })).toHaveAttribute("aria-pressed", "false");
	await page.getByRole("button", { name: "Coily", exact: true }).click();

	await page.getByRole("tab", { name: "Extras" }).click();
	await page.getByRole("button", { name: "Sapphire: cat", exact: true }).click();
	await expect(page.getByRole("button", { name: "Sapphire: cat", exact: true })).toHaveAttribute("aria-pressed", "true");

	// A pet of their own, with a name.
	await page.getByRole("tab", { name: "Pets" }).click();
	await page.getByRole("button", { name: "Dog", exact: true }).click();
	await page.getByRole("button", { name: "Mochi", exact: true }).click();
	await expect(page.getByText("and Mochi")).toBeVisible();

	await page.getByRole("button", { name: "Save look" }).click();
	await page.getByRole("button", { name: "Comet", exact: true }).click();
	await expect(page.locator('main [data-variant="go"]')).toHaveCount(1);
	await page.getByRole("button", { name: "Save", exact: true }).click();
	await expect(page.getByText(/Saved “Comet” to your looks\./)).toBeVisible();

	await page.getByRole("link", { name: /My looks/ }).click();
	await expect(page.getByRole("heading", { name: "Comet and Mochi" })).toBeVisible();
	await expect(page.getByText("On stage")).toBeVisible();
});

test("locked items cost tickets, stars too once a parent links them, and an exact copy of someone's look can't be saved", async ({
	page,
}) => {
	const { h, ids } = await setup(page, ["Ava", "Theo"]);
	const [ava, theo] = ids as [string, string];
	await page.goto(`/play/${ava}/games/roxy`);
	await page.getByRole("tab", { name: "Face" }).click();
	await page.getByRole("button", { name: "Starry, 15 tickets" }).click();
	await expect(page.getByText(/Earn 15 more in the Sky City or Gobble Town/)).toBeVisible();
	await page.getByRole("button", { name: "Not now", exact: true }).click();

	// Stars from practice don't spend in games until a parent links them.
	await earnStars(page, h, ava, ["cat", "dog", "sun", "hat", "pig"]);
	await findThings(page, h, ava, ["park-acorn", "park-kite"]);
	await page.reload();
	await page.getByRole("tab", { name: "Face" }).click();
	await page.getByRole("button", { name: "Starry, 15 tickets" }).click();
	await expect(page.getByRole("button", { name: "15 tickets", exact: true })).toBeVisible();
	await expect(page.getByRole("button", { name: "15 stars", exact: true })).toHaveCount(0);
	await page.getByRole("button", { name: "Not now" }).click();

	const link = { free: false, stars: true, practiceFirst: false, goal: "round", timeCosts: false, day: today() };
	expect((await page.request.put(`/api/children/${ava}/play`, { headers: h, data: link })).ok()).toBe(true);
	await page.reload();
	await page.getByRole("tab", { name: "Face" }).click();
	await page.getByRole("button", { name: "Starry, 15 tickets" }).click();
	await expect(page.getByRole("button", { name: "15 tickets", exact: true })).toBeVisible();
	await page.getByRole("button", { name: "15 stars", exact: true }).click();
	await expect(page.getByRole("button", { name: "Starry", exact: true })).toHaveAttribute("aria-pressed", "true");
	// Paid in stars: the tickets are all still there.
	await expect(page.locator(".ticket").first()).toContainText("20");

	// Theo's look, saved by Theo, then Ava tries the very same one. Leave the studio first so no autosave of Ava's
	// own look lands after it.
	await page.goto(`/play/${ava}`);
	// The home has finished opening, so nothing it does cuts into the next page.
	await expect(page.getByRole("list", { name: "Games" })).toBeVisible();
	await page.evaluate((id) => localStorage.removeItem(`jade.roxy.${id}`), ava);
	const theoLook = (await (await page.request.get(`/api/children/${theo}/roxy`)).json()).current;
	await page.request.post(`/api/children/${theo}/roxy/looks`, { headers: h, data: { name: "Mine", look: theoLook } });
	await page.request.put(`/api/children/${ava}/roxy/current`, { headers: h, data: { look: theoLook } });
	await page.goto(`/play/${ava}/games/roxy`);
	await page.getByRole("button", { name: "Save look" }).click();
	await page.getByRole("button", { name: "Save", exact: true }).click();
	await expect(page.getByText("Someone already made this exact look! Change one thing to make it yours.")).toBeVisible();
});

test("a holiday's collection shows in its week, with a free gift", async ({ page }) => {
	await fixDate(page, "2026-11-05T12:00:00");
	const { ids } = await setup(page);
	await page.goto(`/play/${ids[0]}/games/roxy`);
	await expect(page.getByRole("tab", { name: "Diwali" })).toHaveAttribute("aria-selected", "true");
	await expect(page.getByRole("heading", { name: "Diwali" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Bindi gem, free gift" })).toBeVisible();
	// The gift tile opens the gift (free), never a star price. The server's real date is far from this fixed clock, and
	// the kid hears why it didn't open.
	await page.getByRole("button", { name: "Bindi gem, free gift" }).click();
	await expect(page.getByText("Open your free bindi gem?")).toBeVisible();
	await expect(page.getByText(/for \d+ stars/)).toHaveCount(0);
	await page.getByRole("button", { name: "Open it" }).click();
	await expect(page.getByText("Couldn’t open the gift. Check the date on this device.")).toBeVisible();
});

// Its own test, since opening the studio takes most of a test's time on a machine without a GPU.
test("a parent can turn a holiday off", async ({ page }) => {
	await fixDate(page, "2026-11-05T12:00:00");
	const { h, ids } = await setup(page);
	expect((await page.request.put("/api/parent", { headers: h, data: { roxyHolidaysOff: ["diwali"] } })).ok()).toBe(true);
	await page.goto(`/play/${ids[0]}/games/roxy`);
	await page.getByRole("tab", { name: "Clothes" }).click();
	await expect(page.getByRole("tab", { name: "Diwali" })).toHaveCount(0);
	await expect(page.getByRole("button", { name: /^Lehenga/ })).toHaveCount(0);
	await expect(page.getByRole("button", { name: /^Qipao, 25 tickets, Lunar New Year/ })).toBeVisible();
});

test("decorate the loft, and it's still there after a reload", async ({ page }) => {
	const { ids } = await setup(page);
	await page.goto(`/play/${ids[0]}/games/roxy`);
	// Let the studio settle first: isVisible doesn't wait, and going home while it still loads gets interrupted.
	await expect(page.getByRole("button", { name: "Save look" })).toBeVisible();
	// On a phone the studio's corner keeps Home in Go to….
	if (await page.getByRole("link", { name: "Home" }).isVisible()) await page.getByRole("link", { name: "Home" }).click();
	else await page.goto(`/play/${ids[0]}/games/roxy/place/loft`);
	// Attached, not visible: on an upright phone the keys beside it leave the masthead no room, so only a reader hears it.
	await expect(page.getByRole("heading", { name: "Cloud loft" })).toBeAttached();
	await page.getByRole("link", { name: "Decorate" }).click();
	await expect(page.getByRole("heading", { name: "Decorate the loft" })).toBeAttached();
	await showPanel(page);

	const jump = page.getByRole("combobox", { name: "Jump to a section" });
	await jump.selectOption({ label: "Living room" });
	await expect(page.getByRole("heading", { name: "Living room" })).toBeFocused();
	const inRoom = page.getByRole("region", { name: "In the room" });
	await page.getByRole("button", { name: "Add Sofa" }).click();
	const sofa = page.getByRole("heading", { name: "Sofa", exact: true });
	await expect(sofa).toBeInViewport();
	await expect.poll(async () => (await sofa.boundingBox())!.y - (await jump.boundingBox())!.y).toBeGreaterThan(44);
	await page.getByRole("button", { name: "Turn" }).click();
	await inRoom.getByRole("button", { name: "Bed", exact: true }).click();
	await page.getByRole("button", { name: "Put away" }).click();
	// Saved shortly after each change. Listen before the last change: the save can land while the next steps run.
	const saved = page.waitForResponse(
		(r) => r.url().endsWith("/roxy/home") && r.request().method() === "PUT" && r.ok() && (r.request().postData() ?? "").includes('"dots"'),
	);
	await page.getByRole("button", { name: "Dots", exact: true }).click();
	// Locked furniture asks for tickets it doesn't have yet.
	await page.getByRole("button", { name: "Add Piano, 30 tickets" }).click();
	await expect(page.getByText(/Earn 30 more in the Sky City or Gobble Town/)).toBeVisible();

	await saved;
	await page.evaluate((id) => localStorage.removeItem(`jade.roxyhome.${id}`), ids[0]!);
	await page.reload();
	await showPanel(page);
	await expect(inRoom.getByRole("button", { name: "Sofa", exact: true })).toBeVisible();
	await expect(inRoom.getByRole("button", { name: "Bed", exact: true })).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Dots", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("unlocking a piece of furniture puts it in the room", async ({ page }) => {
	const { h, ids } = await setup(page);
	await findThings(page, h, ids[0]!, ["park-acorn", "park-kite", "school-book"]);
	await page.goto(`/play/${ids[0]}/games/roxy/home`);
	await showPanel(page);
	await page.getByRole("button", { name: "Add Piano, 30 tickets" }).click();
	await page.getByRole("button", { name: "30 tickets", exact: true }).click();
	await expect(page.getByText("The piano is yours, and it’s in the room!")).toBeVisible();
	await expect(page.getByRole("region", { name: "In the room" }).getByRole("button", { name: "Piano", exact: true })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await expect(page.getByRole("heading", { name: "Piano", exact: true })).toBeInViewport();
});

test("something found offline is saved once the device is back online", async ({ page, context }) => {
	const { ids } = await setup(page);
	await page.goto(`/play/${ids[0]}/games/roxy/town`);
	await page.getByRole("link", { name: /^Sky park/ }).click();
	await expect(page.getByRole("heading", { name: "Sky park" })).toBeAttached();
	await expect(page.getByText("0 of 5 found")).toBeVisible();
	await context.setOffline(true);
	await expect(page.getByText("You’re offline. Everything is kept on this device.")).toBeVisible();
	await showPanel(page);
	await page.getByRole("button", { name: "Help me look" }).click();
	await expect(page.locator(".sky-note", { hasText: "You found the golden acorn!" })).toBeVisible();

	await page.getByRole("link", { name: "Back to the city" }).click();
	await expect(page.getByRole("link", { name: /^Sky park.*1 of 5 found/ })).toBeVisible();
	await expect(page.getByText("1 of 15 found")).toBeVisible();
	const saved = page.waitForResponse((r) => r.url().endsWith("/roxy/find") && r.request().method() === "POST" && r.ok());
	await context.setOffline(false);
	await saved;
	expect((await (await page.request.get(`/api/children/${ids[0]}/roxy`)).json()).finds).toEqual(["park-acorn"]);
});

test("without 3D, the list still plays: find things, use the machine, open the secret room", async ({ page }) => {
	await page.addInitScript(() => {
		const getContext = HTMLCanvasElement.prototype.getContext;
		// @ts-expect-error: a device with no WebGL gets no context.
		HTMLCanvasElement.prototype.getContext = function (kind: string, ...rest: unknown[]) {
			return kind.startsWith("webgl") ? null : getContext.call(this, kind, ...(rest as []));
		};
	});
	const { ids } = await setup(page);
	await page.goto(`/play/${ids[0]}/games/roxy/place/park`);
	await expect(page.getByText(/This device can’t show the 3D city/)).toBeVisible();
	await showPanel(page);
	await page.getByRole("button", { name: "Help me look" }).click();
	await expect(page.locator(".sky-note", { hasText: "You found the golden acorn!" })).toBeVisible();
	await expect(page.getByText("1 of 5 found")).toBeVisible();

	await page.goto(`/play/${ids[0]}/games/roxy/place/cafe`);
	await showPanel(page);
	const things = page.locator("section", { has: page.getByRole("heading", { name: "Things", exact: true }) }).last();
	const rows = things.getByRole("listitem");
	const before = await rows.count();
	// Two things in, one new thing out.
	for (let i = 0; i < 2; i++) {
		await rows.first().getByRole("button").first().click();
		await rows.first().getByRole("button", { name: "Into the smoothie machine" }).click();
	}
	await expect(rows).toHaveCount(before - 1);
	await page.getByRole("button", { name: "Try the starry door" }).click();
	await expect(page.getByRole("button", { name: "Shut the secret room" })).toHaveAttribute("aria-pressed", "true");
});

test("from the wall to the city, find something hidden in the park, and it's counted", async ({ page }) => {
	const { ids } = await setup(page);
	await page.goto(`/play/${ids[0]}`);
	await homeTile(page, "Jade’s Sky City").click();
	await expect(page.getByRole("heading", { name: "Jade’s Sky City" })).toBeVisible();
	await expect(page.locator(".sky-map").getByRole("link")).toHaveCount(6);
	await page.getByRole("link", { name: /^Sky park/ }).click();
	await expect(page.getByRole("link", { name: "Back to the city" })).toBeVisible();
	await expect(page.getByText("0 of 5 found")).toBeVisible();
	await showPanel(page);
	await page.getByRole("button", { name: "Help me look" }).click();
	await expect(page.locator(".sky-note", { hasText: "You found the golden acorn!" })).toBeVisible();
	await expect(page.getByText("1 of 5 found")).toBeVisible();

	await page.getByRole("link", { name: "Back to the city" }).click();
	await expect(page.getByRole("link", { name: /^Sky park.*1 of 5 found/ })).toBeVisible();

	// The pet shop leads to choosing a pet.
	await page.getByRole("link", { name: /^Pet shop/ }).click();
	await showPanel(page);
	await page.getByRole("link", { name: "Choose a pet" }).click();
	await expect(page.getByRole("tab", { name: "Pets" })).toHaveAttribute("aria-selected", "true");
});

test("Go to… hops between places without going back through the map", async ({ page }) => {
	const { ids } = await setup(page);
	await page.goto(`/play/${ids[0]}/games/roxy/place/park`);
	await expect(page.getByRole("heading", { name: "Sky park" })).toBeAttached();
	await page.getByRole("button", { name: "Go to…" }).click();
	const menu = page.getByRole("dialog", { name: "Where to?" });
	await expect(menu.getByRole("link", { name: "Sky park" })).toHaveAttribute("aria-current", "page");
	await menu.getByRole("link", { name: "Cloud café" }).click();
	await expect(page.getByRole("heading", { name: "Cloud café" })).toBeAttached();
	await expect(menu).toBeHidden();
});

/** How many are in the room, from the scene's own description. */
const counts = async (page: Page) => {
	const label = await page.getByRole("img", { name: /people? and \d+ things|person and \d+ things/ }).getAttribute("aria-label");
	const [, people, things] = label!.match(/(\d+) (?:person|people) and (\d+) things/)!;
	return { people: Number(people), things: Number(things) };
};

test("pull a thing and a friend off the shelf into the room, and they're still there next time", async ({ page }) => {
	test.slow();
	const { h, ids } = await setup(page);
	await page.goto(`/play/${ids[0]}/games/roxy/place/cafe`);
	await expect(page.locator("canvas").first()).toBeVisible();
	const was = await counts(page);
	const box = (await page.locator("canvas").first().boundingBox())!;
	const pull = async (name: string) => {
		const chip = (await page.getByRole("button", { name, exact: true }).boundingBox())!;
		await page.mouse.move(chip.x + chip.width / 2, chip.y + chip.height / 2);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.55, { steps: 14 });
		await page.mouse.up();
	};
	// The shelf is out already where there's room for it.
	const shelf = page.getByRole("button", { name: "Things", exact: true });
	if ((await shelf.getAttribute("aria-expanded")) === "false") await shelf.click();
	await pull("Strawberry");
	await expect.poll(async () => (await counts(page)).things).toBe(was.things + 1);
	// The save with Nova in it: on a slow machine the strawberry's goes by itself first.
	const saved = page.waitForResponse(
		(r) => r.url().endsWith("/roxy/world") && r.request().method() === "PUT" && r.ok() && (r.request().postData() ?? "").includes('"nova"'),
	);
	await page.getByRole("button", { name: "Friends", exact: true }).click();
	await pull("Nova");
	await expect.poll(async () => (await counts(page)).people).toBe(was.people + 1);
	await saved;

	// Another device: nothing kept here, so it comes from the account.
	await page.evaluate(() => localStorage.clear());
	expect((await page.request.get(`/api/children/${ids[0]}/roxy`, { headers: h })).ok()).toBe(true);
	await page.reload();
	await expect.poll(async () => counts(page)).toEqual({ people: was.people + 1, things: was.things + 1 });
});

test("a finger drags a friend in, and two fingers pinch without losing anything", async ({ browser, browserName }) => {
	test.slow();
	test.skip(browserName !== "chromium", "Real fingers are sent through Chromium's DevTools.");
	const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 834, height: 1194 } });
	const page = await context.newPage();
	await negativeTouchIds(page);
	const { ids } = await setup(page);
	await page.goto(`/play/${ids[0]}/games/roxy/place/cafe`);
	await expect(page.locator("canvas").first()).toBeVisible();
	const was = await counts(page);
	const cdp = await context.newCDPSession(page);
	const touch = (type: "touchStart" | "touchMove" | "touchEnd", ...at: [number, number][]) =>
		cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at.map(([x, y], i) => ({ x, y, id: i + 3 })) });
	await page.getByRole("button", { name: "Friends", exact: true }).click();
	const chip = (await page.getByRole("button", { name: "Nova", exact: true }).boundingBox())!;
	const from = [chip.x + chip.width / 2, chip.y + chip.height / 2] as const;
	const to = [417, 620] as const;
	await touch("touchStart", [...from]);
	for (let i = 1; i <= 14; i++) await touch("touchMove", [from[0] + ((to[0] - from[0]) * i) / 14, from[1] + ((to[1] - from[1]) * i) / 14]);
	await touch("touchEnd");
	await expect.poll(async () => (await counts(page)).people).toBe(was.people + 1);

	// Two fingers on the sky.
	await touch("touchStart", [60, 260], [760, 260]);
	for (let i = 1; i <= 8; i++) await touch("touchMove", [60 + i * 20, 260], [760 - i * 20, 260]);
	await touch("touchEnd");
	expect(await counts(page)).toEqual({ people: was.people + 1, things: was.things });
	await context.close();
});

test("travel to saved looks, edit an outfit and confirm before removing it", async ({ page }) => {
	test.slow();
	const { h, ids } = await setup(page);
	const base = `/api/children/${ids[0]}/roxy`;
	const current = (await (await page.request.get(base)).json()).current;
	const name = "BlackberryVanillaSwirl";
	expect((await page.request.post(`${base}/looks`, { headers: h, data: { name, look: current } })).ok()).toBeTruthy();
	const path = `/play/${ids[0]}/games/roxy`;
	await page.goto(`${path}/place/park`);
	await page.getByRole("button", { name: "Go to…" }).click();
	const menu = page.getByRole("dialog", { name: "Where to?" });
	await menu.getByRole("link", { name: "My looks" }).click();
	await expect(page.getByRole("heading", { name })).toBeVisible();
	await page.getByRole("button", { name: "Edit", exact: true }).click();
	await expect(page.getByRole("button", { name: "Save look" })).toBeVisible();
	const changed = page.waitForResponse((r) => r.url().endsWith(`${base}/current`) && r.request().method() === "PUT" && r.ok());
	await page.getByRole("button", { name: "Surprise me" }).click();
	await changed;
	await page.getByRole("link", { name: /My looks/ }).click();
	await page.getByRole("button", { name: "Wear", exact: true }).click();
	await expect(page.getByRole("button", { name: "Save look" })).toBeDisabled();
	await page.getByRole("link", { name: /My looks/ }).click();
	await expect(page.getByText("On stage")).toBeVisible();
	const remove = page.getByRole("button", { name: `Delete ${name}` });
	await remove.click();
	const prompt = page.getByRole("alertdialog");
	await expect(prompt.getByRole("button", { name: "Cancel" })).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(prompt).toBeHidden();
	await remove.click();
	await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	await prompt.getByRole("button", { name: "Delete" }).click();
	await expect(page.getByText("No saved looks yet")).toBeVisible();
});

test("the studio lettering follows the player from the wall into dress-up and Sky City", async ({ page }) => {
	const { h, ids } = await setup(page, ["Alex", "Sam", "Rae"]);
	for (const [i, gender, colour] of [
		[0, "boy", "rgb(72, 127, 245)"],
		[1, "girl", "rgb(240, 66, 143)"],
		[2, "neutral", "rgb(35, 195, 172)"],
	] as const) {
		const id = ids[i]!;
		if (gender !== "neutral")
			expect((await page.request.patch(`/api/children/${id}`, { headers: h, data: { settings: { gender } } })).ok()).toBeTruthy();
		await page.goto(`/play/${id}`);
		const tile = homeTile(page, "Jade");
		await expect(tile.locator(".tile-lettering stop").last()).toHaveCSS("stop-color", colour);
		if (gender === "boy") {
			await tile.click();
			await expect(page.locator(".game-logo-art stop").last()).toHaveCSS("stop-color", colour);
			await expect(page.getByRole("button", { name: "Look 1", exact: true })).toHaveAttribute("aria-pressed", "true");
		} else if (gender === "girl") {
			await page.goto(`/play/${id}/games/roxy/town`);
			await expect(page.locator(".place-lettering stop").last()).toHaveCSS("stop-color", colour);
		}
	}
});
