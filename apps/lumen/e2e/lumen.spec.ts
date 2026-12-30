import { type CDPSession, expect, type Page, test } from "@playwright/test";

type Diag = {
	people: number;
	day: number;
	rank: number;
	over: boolean;
	buildings: number;
	sound: { running: string; loaded: number; loops: number; level: number };
	renderer: { calls: number };
};
type Hooks = {
	at(x: number, y: number): { x: number; y: number };
	save(): string;
	run(days: number): void;
	state(n: string): void;
	game: {
		ready: boolean;
		tool: string;
		city: { money: number; kind: Uint8Array; level: Uint8Array; tax: { homes: number } };
		view: { rig: { goal: Record<string, number>; now: Record<string, number> } };
		sound: { heard: string[] };
		done: unknown[];
		lens: string | null;
		speed: number;
	};
};
declare global {
	interface Window {
		lumen: Hooks;
		__THREE_GAME_DIAGNOSTICS__: Diag;
	}
}

let errors: string[];
test.beforeEach(({ page }) => {
	errors = [];
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("console", (m) => {
		if (m.type() === "error") errors.push(m.text());
	});
});
test.afterEach(() => expect(errors).toEqual([]));

async function open(page: Page, state = "") {
	await page.goto("/?qa&seed=7");
	await page.waitForFunction(() => window.lumen?.game.ready, null, { timeout: 40_000 });
	if (state) await page.evaluate((s) => window.lumen.state(s), state);
	// The opening glide has to finish before tiles stay put.
	await page.waitForFunction(() => {
		const { goal, now } = window.lumen.game.view.rig;
		return Object.keys(goal).every((k) => Math.abs(goal[k]! - now[k]!) < 0.01);
	});
}
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
const diag = (page: Page) => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__);
const at = (page: Page, x: number, y: number) => page.evaluate(([a, b]) => window.lumen.at(a!, b!), [x, y]);

/** A hand on the game: a mouse on a computer, real fingers on a phone. */
async function hand(page: Page, touch: boolean) {
	const cdp: CDPSession | null = touch ? await page.context().newCDPSession(page) : null;
	const send = (type: string, pts: { x: number; y: number }[]) =>
		cdp!.send("Input.dispatchTouchEvent", { type: type as "touchStart", touchPoints: pts.map((p, id) => ({ ...p, id })) });
	return {
		async drag(a: { x: number; y: number }, b: { x: number; y: number }) {
			const steps = Array.from({ length: 8 }, (_, k) => ({ x: a.x + ((b.x - a.x) * (k + 1)) / 8, y: a.y + ((b.y - a.y) * (k + 1)) / 8 }));
			if (!cdp) {
				await page.mouse.move(a.x, a.y);
				await page.mouse.down();
				for (const p of steps) await page.mouse.move(p.x, p.y);
				await page.mouse.up();
				return;
			}
			await send("touchStart", [a]);
			for (const p of steps) await send("touchMove", [p]);
			await send("touchEnd", []);
		},
		async tap(p: { x: number; y: number }) {
			if (!cdp) return page.mouse.click(p.x, p.y);
			await send("touchStart", [p]);
			await send("touchEnd", []);
		},
		async fingers(from: [{ x: number; y: number }, { x: number; y: number }], to: [{ x: number; y: number }, { x: number; y: number }]) {
			await send("touchStart", [from[0]]);
			await send("touchStart", from);
			for (let k = 1; k <= 8; k++)
				await send(
					"touchMove",
					from.map((p, i) => ({ x: p.x + ((to[i]!.x - p.x) * k) / 8, y: p.y + ((to[i]!.y - p.y) * k) / 8 })),
				);
			await send("touchEnd", []);
		},
	};
}

test("a new player has a working district inside a minute, just by following the line at the top", async ({ page, isMobile }) => {
	await open(page);
	const start = Date.now();
	const h = await hand(page, isMobile);
	await expect(page.locator(".lb-goal")).toContainText("paint homes");
	await h.drag(await at(page, 30, 25), await at(page, 29, 20));
	await expect(page.locator(".lb-goal")).toContainText("wind turbine");
	await h.tap(await at(page, 32, 26));
	await expect(page.locator(".lb-goal")).toContainText("works");
	await h.drag(await at(page, 32, 23), await at(page, 33, 19));
	await page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__.people > 25, null, { timeout: 45_000 });
	const seconds = (Date.now() - start) / 1000;
	test.info().annotations.push({ type: "first district", description: `${seconds.toFixed(1)}s` });
	expect(seconds).toBeLessThan(60);
	await expect(page.locator(".lb-goal")).toContainText("shop");
	const heard = await page.evaluate(() => window.lumen.game.sound.heard);
	expect(heard).toEqual(expect.arrayContaining(["zone", "build"]));
	const d = await diag(page);
	expect(d.sound.running).toBe("running");
	expect(d.sound.loaded).toBeGreaterThan(18);
	expect(d.sound.loops).toBe(5);
});

test("roads, clearing and undo all work, and undo gives the money back", async ({ page, isMobile }) => {
	await open(page);
	const h = await hand(page, isMobile);
	const money = () => page.evaluate(() => window.lumen.game.city.money);
	const roads = () => page.evaluate(() => window.lumen.game.city.kind.filter((k) => k === 1).length);
	await button(page, "Pause").click();
	const [m0, r0] = [await money(), await roads()];
	await button(page, "Roads").click();
	await expect(button(page, /^Skyway/)).toBeDisabled();
	await h.drag(await at(page, 31, 27), await at(page, 27, 27));
	expect(await roads()).toBe(r0 + 4);
	expect(await money()).toBeLessThan(m0);
	await button(page, "Clear").click();
	await h.tap(await at(page, 27, 27));
	expect(await roads()).toBe(r0 + 3);
	await button(page, "Undo").click();
	await button(page, "Undo").click();
	expect(await roads()).toBe(r0);
	expect(await money()).toBe(m0);
	await expect(button(page, "Undo")).toBeDisabled();
});

test("the view moves every way it can", async ({ page, isMobile }) => {
	await open(page);
	const goal = () => page.evaluate(() => ({ ...window.lumen.game.view.rig.goal }) as { x: number; z: number; far: number; turn: number });
	const h = await hand(page, isMobile);
	await button(page, "Look").click();
	const { width, height } = page.viewportSize()!;
	const mid = { x: width / 2, y: height / 2 };
	const a = await goal();
	await h.drag(mid, { x: mid.x + 70, y: mid.y + 30 });
	const b = await goal();
	expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(0.5);
	if (isMobile) {
		await h.fingers(
			[
				{ x: mid.x - 40, y: mid.y },
				{ x: mid.x + 40, y: mid.y },
			],
			[
				{ x: mid.x - 60, y: mid.y - 60 },
				{ x: mid.x + 60, y: mid.y + 60 },
			],
		);
		const c = await goal();
		expect(c.far).toBeLessThan(b.far * 0.8);
		expect(Math.abs(c.turn - b.turn)).toBeGreaterThan(0.4);
		// A second finger landing calls off whatever the first was drawing.
		await button(page, /^Homes/).click();
		const done = await page.evaluate(() => window.lumen.game.done.length);
		await h.fingers(
			[mid, { x: mid.x + 50, y: mid.y }],
			[
				{ x: mid.x, y: mid.y + 40 },
				{ x: mid.x + 50, y: mid.y + 40 },
			],
		);
		expect(await page.evaluate(() => window.lumen.game.done.length)).toBe(done);
	} else {
		await page.mouse.move(mid.x, mid.y);
		await page.mouse.wheel(0, -300);
		await page.mouse.down({ button: "right" });
		await page.mouse.move(mid.x + 120, mid.y);
		await page.mouse.up({ button: "right" });
		const c = await goal();
		expect(c.far).toBeLessThan(b.far * 0.8);
		expect(Math.abs(c.turn - b.turn)).toBeGreaterThan(0.4);
		await page.keyboard.down("w");
		await page.waitForTimeout(300);
		await page.keyboard.up("w");
		const d = await goal();
		expect(Math.hypot(d.x - c.x, d.z - c.z)).toBeGreaterThan(0.5);
	}
	const c = await goal();
	await button(page, "Turn left").click();
	await button(page, "Zoom out").click();
	const e = await goal();
	expect(e.far).toBeGreaterThan(c.far);
	expect(Math.abs(e.turn - c.turn)).toBeCloseTo(Math.PI / 4, 1);
});

test("a city comes back just as it was left, by itself and from a slot", async ({ page }) => {
	await open(page, "early");
	await button(page, "Pause").click();
	const save = () => page.evaluate(() => window.lumen.save());
	const was = await save();
	await button(page, "Menu").click();
	await button(page, "Saved cities").click();
	await button(page, "Save in slot 2").click();
	await expect(page.locator(".lb-slot").nth(1)).toContainText("people");
	await button(page, "Close").click();
	await page.reload();
	await page.waitForFunction(() => window.lumen?.game.ready);
	const first = JSON.parse(await save()) as Record<string, unknown>;
	expect(first.id).toBe((JSON.parse(was) as Record<string, unknown>).id);
	await button(page, "Pause").click();
	await button(page, "Menu").click();
	await button(page, "Saved cities").click();
	await page.evaluate(() => {
		window.lumen.game.city.money = 1;
	});
	await button(page, "Open slot 2").click();
	await button(page, "Leave this city").click();
	await button(page, "Pause").click();
	const back = JSON.parse(await save()) as Record<string, unknown>;
	expect(back.id).toBe((JSON.parse(was) as Record<string, unknown>).id);
	expect(await page.evaluate(() => window.lumen.game.city.money)).toBeGreaterThan(1000);
});

test("taxes, maps, sound, picture and what's in a building can all be reached", async ({ page, isMobile }) => {
	await open(page, "early");
	const h = await hand(page, isMobile);
	await button(page, /Open the budget/).click();
	const homes = page.getByRole("slider", { name: "Homes" });
	await homes.fill("14");
	expect(await page.evaluate(() => window.lumen.game.city.tax.homes)).toBe(14);
	await button(page, "Close").click();
	await button(page, "City maps").click();
	await button(page, "Smoke").click();
	await expect(page.locator(".lb-legend")).toContainText("Smoky");
	await button(page, "Close map").click();
	await button(page, "Look").click();
	const home = await page.evaluate(() => {
		const c = window.lumen.game.city;
		return [...c.kind.keys()]
			.filter((i) => c.kind[i] === 1 && c.level[i])
			.map((i) => ({ i, ...window.lumen.at(i % 64, Math.floor(i / 64)) }));
	});
	const { width, height } = page.viewportSize()!;
	const seen = home.filter((p) => p.x > width * 0.2 && p.x < width * 0.75 && p.y > height * 0.4 && p.y < height * 0.62);
	expect(seen.length).toBeGreaterThan(0);
	await h.tap(seen[0]!);
	await expect(page.locator(".lb-panel h2")).toContainText(/Homes|Street|Shops|Works/);
	await button(page, "Close").click();
	await button(page, "Menu").click();
	await button(page, "Sound").click();
	await page.getByRole("slider", { name: "Everything" }).fill("0.2");
	await button(page, /Turn sound off/).click();
	await expect.poll(async () => (await diag(page)).sound.level).toBeLessThan(0.01);
	await button(page, /Turn sound on/).click();
	await expect.poll(async () => (await diag(page)).sound.level).toBeCloseTo(0.2, 1);
	await button(page, "Close").click();
	await button(page, "Menu").click();
	await button(page, "Picture").click();
	for (const q of ["Performance", "High", "Auto"]) {
		await button(page, q).click();
		await page.waitForTimeout(250);
	}
	await expect(page.locator(".lb-panel")).toContainText(/Drawing at \d+ × \d+/);
});

test("going broke ends the city, and there's a way back", async ({ page }) => {
	await open(page, "broke");
	await expect(page.getByRole("alertdialog")).toContainText("took back the keys", { timeout: 20_000 });
	await button(page, "Start a new bay").click();
	await expect(page.getByRole("alertdialog")).toHaveCount(0);
	expect((await diag(page)).over).toBe(false);
	await expect(page.locator(".lb-goal")).toContainText("paint homes");
});

/** Every button and readout: on the screen, not under another, and big enough for a finger. */
async function clean(page: Page, touch: boolean) {
	return page.evaluate((touch) => {
		const bad: string[] = [];
		const name = (e: Element) => e.getAttribute("aria-label") ?? e.textContent?.trim().slice(0, 30) ?? e.className;
		for (const b of document.querySelectorAll<HTMLElement>(".lb button, .lb input")) {
			if (b.closest("[inert]") || !b.checkVisibility()) continue;
			const r = b.getBoundingClientRect();
			const roll = b.closest(".lb-body, .lb-over");
			if (roll && roll.scrollHeight > roll.clientHeight + 1) b.scrollIntoView({ block: "nearest" });
			const q = b.getBoundingClientRect();
			if (q.left < -0.5 || q.top < -0.5 || q.right > innerWidth + 0.5 || q.bottom > innerHeight + 0.5) bad.push(`off screen: ${name(b)}`);
			const top = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
			const panel = document.querySelector(".lb-panel");
			// An open sheet may lie over the tools on a phone: it's closed to get back to them.
			if (top && !b.contains(top) && !(panel?.contains(top) && !panel.contains(b)))
				bad.push(`covered: ${name(b)} by ${top.className || top.tagName}`);
			if (touch && Math.min(r.width, r.height) < 31) bad.push(`small: ${name(b)} ${Math.round(r.width)}x${Math.round(r.height)}`);
			if (b.scrollWidth > b.clientWidth + 2) bad.push(`clipped: ${name(b)}`);
		}
		for (const b of document.querySelectorAll(".lb-status button")) {
			const box = b.getBoundingClientRect();
			for (const x of b.children) {
				const q = x.getBoundingClientRect();
				if (q.width && (q.left < box.left - 1 || q.right > box.right + 1)) bad.push(`spills: ${x.textContent}`);
			}
		}
		const boxes = [
			".lb-logo",
			".lb-orbs",
			".lb-status",
			".lb-goal",
			".lb-legend",
			".lb-notes",
			".lb-speed",
			".lb-tools",
			".lb-tray",
			".lb-cam",
		]
			.map((s) => [s, document.querySelector(s)?.getBoundingClientRect()] as const)
			.filter((x): x is [string, DOMRect] => !!x[1] && x[1].width > 0 && x[1].height > 0);
		for (const [i, [a, p]] of boxes.entries())
			for (const [b, q] of boxes.slice(i + 1))
				if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) bad.push(`overlap: ${a} ${b}`);
		return bad;
	}, touch);
}

test("nothing overlaps, clips or falls off the screen, whatever's open", async ({ page, isMobile }) => {
	// A rich, crowded city has the longest numbers.
	await open(page, "dense");
	expect(await clean(page, isMobile), "dense").toEqual([]);
	await page.evaluate(() => window.lumen.state("crisis"));
	await page.waitForTimeout(600);
	expect(await clean(page, isMobile), "crisis").toEqual([]);
	await button(page, "City maps").click();
	expect(await clean(page, isMobile), "maps").toEqual([]);
	await button(page, "Land value").click();
	for (const group of ["Roads", "Power", "Services", "Parks"]) {
		await button(page, group).click();
		expect(await clean(page, isMobile), group).toEqual([]);
	}
	await button(page, "Look").click();
	for (const open of [/Open the budget/, /Open the spire/]) {
		await button(page, open).click();
		expect(await clean(page, isMobile), String(open)).toEqual([]);
		await button(page, "Close").click();
	}
	await button(page, "Menu").click();
	expect(await clean(page, isMobile), "menu").toEqual([]);
	for (const item of ["Saved cities", "How to play", "Sound", "Picture"]) {
		await button(page, item).click();
		expect(await clean(page, isMobile), item).toEqual([]);
		await button(page, "Close").click();
		await button(page, "Menu").click();
	}
});

test("Safari opens it and draws it @safari", async ({ page }) => {
	await open(page);
	await button(page, "Pause").tap();
	expect((await diag(page)).renderer.calls).toBeGreaterThan(10);
});
