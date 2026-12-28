import { expect, test } from "@playwright/test";
import { homeTile, openLanding } from "./helpers.ts";

test("Havoc Lab launches from Games, remembers a personal best and respects the timer", async ({ page }, info) => {
	// Allow for software rendering across the workshop, experiments and relaunch on CI.
	test.setTimeout(process.env.CI && info.project.name === "laptop" ? 120_000 : 60_000);
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	await openLanding(page);
	const headers = { Origin: new URL(page.url()).origin };
	await page.request.post("/api/auth/sign-up/email", {
		headers,
		data: { email: `havoc-${crypto.randomUUID()}@example.com`, password: "spelling-bee-1", name: "P" },
	});
	const { id } = await (await page.request.post("/api/children", { headers, data: { name: "Ava" } })).json();
	const home = `/play/${id}`;
	await page.goto(home);
	const launch = () => homeTile(page, "Havoc Lab").click();
	await launch();
	await expect(page.getByRole("heading", { name: /Havoc Lab/ })).toBeVisible();
	await expect(page.getByRole("button", { name: "Grab", exact: true })).toBeVisible({ timeout: 15000 });
	await expect(page.locator('img[src="/tiles/havoc-logo.webp"]').first()).toBeInViewport();
	await page.waitForTimeout(650);
	await page.screenshot({ path: `../../artifacts/lab/${info.project.name}-jade.png` });
	const afterRender = () =>
		page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
	const tools = page.getByRole("button", { name: "Tools", exact: true });
	await tools.click();
	await expect(page.getByRole("button", { name: "Windigo" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Copy", exact: true })).toBeVisible();
	await page.locator("#snap").click();
	await page.getByRole("button", { name: "Forest" }).click();
	await expect(page.locator("#grid")).toBeVisible();
	await page.locator("#blueprints").click();
	await page.locator("#examples").click();
	await page.locator("#chase").click();
	await tools.click();
	await page.getByRole("button", { name: "Equip Mallet" }).click();
	await expect(page.locator("#wear_mallet")).toHaveAttribute("aria-pressed", "true");
	await page.locator("#blueprints").click();
	await page.locator("#examples").click();
	await page.locator("#loft").click();
	await afterRender();
	await page.screenshot({ path: `../../artifacts/lab/${info.project.name}-loft.png` });
	await page.locator("#pause").click();
	await expect(page.locator("#grid")).toBeHidden();
	await tools.click();
	await page.locator("#snap").click();
	await page.locator("#done").click();
	await page.locator("#blueprints").click();
	await page.locator("#examples").click();
	await page.locator("#party").click();
	await afterRender();
	await expect(page.locator("#pause")).toHaveAccessibleName("Resume");
	await page.screenshot({ path: `../../artifacts/lab/${info.project.name}-party.png` });
	await page.locator("#reset").click();
	await page.getByRole("button", { name: "Menu", exact: true }).click();
	await page.getByRole("button", { name: "How to play" }).click();
	await page.getByRole("button", { name: "Lab manual" }).click();
	await page.getByRole("button", { name: "Back to lab" }).click();
	await page.getByRole("button", { name: "Detonate" }).click();
	const best = () => page.evaluate((key) => Number(localStorage.getItem(key)), `jade.havoc.best.${id}`);
	await expect.poll(best).toBeGreaterThan(0);
	const record = await best();
	const undo = page.getByRole("button", { name: "Undo detonation" });
	await expect(undo).toBeEnabled();
	await undo.click();
	await expect(page.locator("#pause")).toHaveAccessibleName("Resume");
	await expect(undo).toBeDisabled();
	expect(await best()).toBeGreaterThanOrEqual(record);
	await page.getByRole("button", { name: "Detonate" }).click();
	await expect(undo).toBeEnabled();
	await page.locator("#reset").click();
	await expect(undo).toBeDisabled();
	await page.getByRole("link", { name: "Back to Games" }).click();
	await expect(homeTile(page, "Havoc Lab")).toHaveAccessibleDescription(/Best: [\d,]+/);
	await launch();
	await expect(page.getByRole("button", { name: "Grab", exact: true })).toBeVisible();
	await page.getByRole("link", { name: "Back to Games" }).click();
	await expect(homeTile(page, "Havoc Lab")).toBeVisible();
	await page.request.put(`/api/children/${id}/play`, {
		headers,
		data: { free: false, stars: false, practiceFirst: false, goal: "round", timeCosts: true },
	});
	await page.goto(`${home}/games/havoc`);
	await expect(homeTile(page, "Havoc Lab")).toHaveAttribute("aria-disabled", "true");
	await expect(page.getByRole("button", { name: "Detonate" })).toHaveCount(0);
	expect(errors).toEqual([]);
});

test("lab restores a linked build paused for its owner and reset clears it", async ({ page }, info) => {
	// This flow recreates the WebGL scene across multiple reloads and profiles.
	test.setTimeout(process.env.CI && info.project.name === "laptop" ? 150_000 : 90_000);
	await openLanding(page);
	const headers = { Origin: new URL(page.url()).origin };
	await page.request.post("/api/auth/sign-up/email", {
		headers,
		data: { email: `havoc-${crypto.randomUUID()}@example.com`, password: "spelling-bee-1", name: "P" },
	});
	const child = async (name: string) => (await (await page.request.post("/api/children", { headers, data: { name } })).json()).id;
	const owner = await child("Ana");
	const other = await child("Ben");
	const open = async (id: string) => {
		await page.goto(`/play/${id}/games/havoc`);
		await expect(page.locator("#grab")).toBeVisible({ timeout: 15000 });
	};
	const key = `jade.havoc.build.${owner}`;
	const read = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), key);
	const { width, height } = page.viewportSize()!;
	const place = (y: number) => page.mouse.click(width * 0.27, height * y);
	await open(owner);
	await page.locator("#pause").click();
	await page.locator("#beam").click();
	await place(0.37);
	await page.locator("#wheel").click();
	await place(0.5);
	await page.locator("#link").click();
	await place(0.37);
	await place(0.5);
	await page.locator("#gravity").click();
	await page.locator("#speed").click();
	await page.locator("#blueprints").click();
	await page.locator("#save-plan").click();
	await page.getByRole("link", { name: "Back to Games" }).click();
	await expect.poll(async () => (await read())?.links).toEqual([[27, 28]]);
	await open(other);
	await page.locator("#blueprints").click();
	await expect(page.locator("#load-plan")).toBeHidden();
	await expect(page.getByRole("button", { name: /^Slot [1-4], empty$/ })).toHaveCount(4);
	await page.locator("#cancel").click();
	await expect(page.locator("#pause")).toHaveAccessibleName("Pause");
	await expect(page.locator("#gravity")).toHaveAttribute("aria-pressed", "false");
	await open(owner);
	await expect(page.locator("#pause")).toHaveAccessibleName("Resume");
	await expect(page.locator("#speed")).toContainText("0.5×");
	await expect(page.locator("#gravity")).toHaveAttribute("aria-pressed", "true");
	await page.locator("#erase").click();
	await place(0.5);
	await page.reload();
	await expect(page.locator("#pause")).toHaveAccessibleName("Resume", { timeout: 15000 });
	expect((await read()).poses).toHaveLength(28);
	expect((await read()).links).toEqual([]);
	await page.locator("#reset").click();
	expect(await read()).toBeNull();
	await page.locator("#blueprints").click();
	await page.locator("#save-plan").click();
	await expect(page.locator("#save-plan")).toHaveAccessibleName("Yes, replace blueprint");
	await page.locator("#cancel").click();
	await page.locator("#blueprints").click();
	await page.locator("#examples").click();
	await page.locator("#rover").click();
	expect((await read()).links).toHaveLength(2);
	await expect(page.locator("#pause")).toHaveAccessibleName("Resume");
	await page.locator("#blueprints").click();
	await page.locator("#slot-2").click();
	await page.getByRole("textbox", { name: "Blueprint name" }).fill("Test rover");
	await page.locator("#save-plan").click();
	await page.locator("#blueprints").click();
	await expect(page.locator("#slot-2")).toHaveAccessibleName("Slot 2, Test rover");
	await page.screenshot({ path: `../../artifacts/lab/${info.project.name}-blueprints.png` });
	await page.locator("#slot-1").click();
	await page.locator("#load-plan").click();
	expect((await read()).links).toEqual([[27, 28]]);
	expect((await read()).score).toBe(0);
	await expect(page.locator("#pause")).toHaveAccessibleName("Resume");
	await page.locator("#reset").click();
	await page.evaluate((k) => localStorage.setItem(k, '{"version":1,"poses":[]}'), key);
	await page.reload();
	await expect(page.locator("#pause")).toHaveAccessibleName("Pause", { timeout: 15000 });
	expect(await read()).toBeNull();

	await page.locator("#pause").click();
	await page.getByRole("button", { name: "Fan", exact: true }).click();
	await place(0.5);
	await page.getByRole("button", { name: "Ball", exact: true }).click();
	await place(0.37);
	await page.locator("#blast").click();
	await page.locator("#rewind").click();
	expect((await read()).kinds.slice(-2)).toEqual(["fan", "ball"]);
	await page.reload();
	await expect(page.locator("#pause")).toHaveAccessibleName("Resume", { timeout: 15000 });
	await page.locator("#blueprints").click();
	await page.locator("#save-plan").click();
	await page.locator("#save-plan").click();
	await page.locator("#reset").click();
	await page.locator("#blueprints").click();
	await page.locator("#load-plan").click();
	expect((await read()).kinds.slice(-2)).toEqual(["fan", "ball"]);

	await page.locator("#blueprints").click();
	await page.locator("#slot-2").click();
	await page.locator("#load-plan").click();
	expect((await read()).links).toHaveLength(2);
	await open(other);
	await page.locator("#blueprints").click();
	await expect(page.getByRole("button", { name: /^Slot [1-4], empty$/ })).toHaveCount(4);
});
