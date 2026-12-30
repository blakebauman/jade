import { expect, test } from "@playwright/test";
import { homeTile, openLanding } from "./helpers.ts";

test("Paperbloom opens from the wall, closes its canvas and respects play time", async ({ page }, info) => {
	test.setTimeout(process.env.CI ? 150_000 : 90_000);
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	const calls: boolean[] = [];
	await page.route("**/api/bloom", (route) => {
		const photo = "image" in route.request().postDataJSON();
		calls.push(photo);
		if (photo && calls.length === 1)
			return route.fulfill({ json: { parts: Array(3).fill({ d: "M50 50 L500 50 L500 500Z", layer: 1, height: 40 }) } });
		return route.fulfill({
			json: {
				parts: [
					// The first piece is fully covered. It must never become an unreachable goal.
					{ d: "M180 260 L220 260 L200 300Z", layer: 1, height: 20 },
					{ d: "M80 200 L320 200 L200 650Z", layer: 1, height: 40 },
					{ d: "M380 200 L620 200 L500 650Z", layer: 2, height: 70 },
					{ d: "M680 200 L920 200 L800 650Z", layer: 3, height: 90 },
				],
			},
		});
	});
	await openLanding(page);
	const headers = { Origin: new URL(page.url()).origin };
	const signup = await page.request.post("/api/auth/sign-up/email", {
		headers,
		data: { email: `bloom-${crypto.randomUUID()}@example.com`, password: "spelling-bee-1", name: "P" },
	});
	expect(signup.ok()).toBeTruthy();
	const child = await page.request.post("/api/children", { headers, data: { name: "Ivy" } });
	expect(child.ok()).toBeTruthy();
	const { id } = await child.json();
	const home = `/play/${id}`;
	const tile = homeTile(page, "Paperbloom");
	const canvas = page.locator("#game-canvas");
	await page.goto(home);
	await expect(tile).toBeVisible();
	await expect(tile.locator("img")).toHaveCount(2);
	await tile.locator('img[src="/tiles/bloom-logo.webp"]').evaluate((img: HTMLImageElement) => img.decode());
	await tile.screenshot({ path: info.outputPath("bloom-tile.png") });
	await tile.click();
	await expect(page.getByRole("heading", { name: /Paperbloom/, level: 1 }).first()).toBeVisible({ timeout: 20000 });
	await expect(page.locator('h1 img[src="/tiles/bloom-logo.webp"]')).toBeInViewport();
	await expect(page.locator(".curtain")).toHaveCount(0, { timeout: 25000 });
	await expect(canvas).toBeInViewport();
	if (info.project.name === "laptop") await canvas.click();
	else await canvas.tap();
	await expect(page.getByText("1 / 15", { exact: true })).toBeVisible();
	await page.getByTitle("Pages", { exact: true }).click();
	await page.getByText("AI Creator", { exact: true }).click();
	await page.locator("input[type=file]").setInputFiles("public/tiles/bloom-512.webp");
	await expect(page.getByText("Use outline", { exact: true })).toBeVisible();
	expect(calls).toEqual([]);
	const include = page.getByRole("checkbox", { name: "Include this photo in Generate" });
	const generate = page.getByText("Generate", { exact: true });
	await expect(generate).toBeDisabled();
	await include.check();
	await page.locator("input[type=file]").setInputFiles("public/tiles/bloom-512.webp");
	await expect(include).not.toBeChecked();
	await expect(generate).toBeDisabled();
	await include.check();
	await page.getByText("Generate", { exact: true }).click();
	await expect(page.getByRole("alert")).toContainText("Use outline");
	await expect(generate).toBeDisabled();
	await include.check();
	await page.getByText("Generate", { exact: true }).click();
	await expect(page.getByRole("button", { name: "Use generated page" })).toBeVisible();
	await page.getByText("Back to my idea").click();
	await expect(page.getByAltText("Selected for this page")).toBeVisible();
	await expect(include).not.toBeChecked();
	await page.getByLabel("Describe a page").fill("Only my idea");
	await generate.click();
	await page.getByText("Back to my idea").click();
	// Cancel after the generation request itself has left the browser.
	const endpoint = "**/api/bloom";
	let finish!: () => void;
	const pending = new Promise<void>((resolve) => {
		finish = resolve;
	});
	await page.route(
		endpoint,
		async (route) => {
			await pending;
			await route.fulfill({ status: 502, json: { error: "Late error" } });
		},
		{ times: 1 },
	);
	const submitted = page.waitForRequest(endpoint);
	await generate.click();
	const sent = await submitted;
	expect(sent.postDataJSON()).toEqual({ prompt: "Only my idea" });
	const cancelled = page.waitForEvent("requestfailed", (request) => request === sent);
	await page.getByRole("button", { name: "Cancel generation" }).click();
	finish();
	await cancelled;
	await expect(page.getByLabel("Describe a page")).toHaveValue("Only my idea");
	await expect(page.getByRole("alert")).toHaveCount(0);
	// Keep the same Creator open while another device tightens permissions.
	const setMode = async (bloomCreator: string) => {
		const res = await page.request.put("/api/parent", { headers, data: { bloomCreator } });
		expect(res.ok()).toBe(true);
	};
	const access = "**/api/bloom/access";
	// Hold a check open until the player cancels. A late success must never submit the draft.
	let release!: () => void;
	const held = new Promise<void>((resolve) => {
		release = resolve;
	});
	await page.route(
		access,
		async (route) => {
			await held;
			await route.fulfill({ json: { mode: "photo" } });
		},
		{ times: 1 },
	);
	await include.check();
	const started = page.waitForRequest(access);
	await generate.click();
	await started;
	await page.getByRole("button", { name: "Cancel generation" }).click();
	release();
	await expect(include).not.toBeChecked();
	await expect(generate).toBeEnabled();
	await expect(page.getByAltText("Selected for this page")).toBeVisible();
	await page.route(access, (route) => route.fulfill({ json: { mode: "unknown" } }), { times: 1 });
	await include.check();
	await generate.click();
	await expect(page.getByRole("alert")).toContainText("Couldn’t check family settings");
	expect(calls).toEqual([true, true, false]);
	await setMode("text");
	await include.check();
	const check = page.waitForRequest(access);
	await generate.click();
	const request = await check;
	expect(request.method()).toBe("GET");
	expect(request.postData()).toBeNull();
	await expect(include).toHaveCount(0);
	await expect(page.getByRole("alert")).toContainText("Photos stay on this device");
	expect(calls).toEqual([true, true, false]);
	await setMode("local");
	await generate.click();
	await expect(generate).toHaveCount(0);
	await expect(page.getByRole("alert")).toContainText("Online generation is off");
	await expect(page.getByLabel("Describe a page")).toHaveValue("Only my idea");
	await setMode("photo");
	await page.getByText("Use outline", { exact: true }).click();
	await expect(page.getByText("My design 1", { exact: true })).toBeVisible();
	expect(calls).toEqual([true, true, false]);
	await page.getByTitle("Pages", { exact: true }).click();
	await page.getByText("AI Creator", { exact: true }).click();
	await page.getByLabel("Describe a page").fill("Three flags");
	await page.getByText("Generate", { exact: true }).click();
	await page.getByRole("button", { name: "Use generated page" }).click();
	await expect(page.getByText("0 / 3", { exact: true })).toBeVisible();
	expect(calls).toEqual([true, true, false, false]);
	await page.getByRole("link", { name: "Back to Games" }).click();
	await expect(tile).toBeVisible();
	await expect(canvas).toHaveCount(0);

	for (const mode of ["text", "local"]) {
		await page.goto("/parent/settings");
		const choice = page.getByLabel("What can your family send to Cloudflare Workers AI?");
		await choice.selectOption(mode);
		await expect(page.getByText("Paperbloom settings saved.")).toBeVisible();
		await page.goto(home + "/games/bloom");
		await expect(page.locator(".curtain")).toHaveCount(0, { timeout: 25000 });
		await page.getByTitle("Pages", { exact: true }).click({ timeout: 15000 });
		await page.getByText("AI Creator", { exact: true }).click();
		await page.locator("input[type=file]").setInputFiles("public/tiles/bloom-512.webp");
		await expect(page.getByText("Use outline", { exact: true })).toBeVisible();
		await expect(include).toHaveCount(0);
		await page.getByLabel("Describe a page").fill("Kitten");
		if (mode === "text") {
			await generate.click();
			await expect(page.getByRole("button", { name: "Use generated page" })).toBeVisible();
		} else {
			await expect(generate).toHaveCount(0);
			await page.getByText("Use outline", { exact: true }).click();
			await expect(page.getByText("My design 3", { exact: true })).toBeVisible();
		}
	}
	expect(calls).toEqual([true, true, false, false, false]);

	const play = `/api/children/${id}/play`;
	const settings = await page.request.put(play, {
		headers,
		data: { free: false, stars: false, practiceFirst: false, goal: "round", timeCosts: true },
	});
	expect(settings.ok()).toBeTruthy();
	await page.goto(`${home}/games/bloom`);
	await expect(tile).toHaveAttribute("aria-disabled", "true");
	await expect(canvas).toHaveCount(0);

	if (info.project.name === "laptop") {
		const gift = await page.request.post(`${play}/time/gift`, { headers, data: { previousMinutes: 0 } });
		expect(gift.ok()).toBeTruthy();
		const {
			time: { secondsLeft },
		} = await gift.json();
		const used = await page.request.post(`${play}/time/used`, { headers, data: { secondsUsed: secondsLeft - 5 } });
		expect(used.ok()).toBeTruthy();
		await page.goto(`${home}/games/bloom`);
		await expect(canvas).toBeVisible({ timeout: 15000 });
		await expect(page.getByRole("alertdialog")).toBeVisible({ timeout: 15000 });
		await expect(canvas).toHaveCount(0);
		await page.getByRole("link", { name: "Back to Play" }).click();
		await expect(tile).toBeVisible();
	}
	expect(errors).toEqual([]);
});
