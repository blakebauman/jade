import { expect, test } from "@playwright/test";

test("standalone ride loads its own assets and supports retry and new trails", async ({ page }, info) => {
	const failures: string[] = [];
	page.on("pageerror", (error) => failures.push(error.message));
	page.on("response", (r) => {
		if (r.status() >= 400 || r.url().includes("/api/")) failures.push(r.url());
	});
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	const capture = (state: string) =>
		page.screenshot({ path: `../../artifacts/ridge/standalone/${info.project.name}-${state}.png`, scale: "css" });
	await page.goto("/");
	await expect(page.getByRole("img", { name: "Ridgeline" })).toBeInViewport();
	await expect(button("Drop in")).toBeInViewport();
	await expect(page.locator("canvas")).toBeVisible();
	await page.waitForLoadState("networkidle");
	await capture("menu");
	await button("Drop in").click();
	await button("Sound off").click();
	await button("Sound on").click();
	if (info.project.name === "desktop") {
		await page.keyboard.down("ArrowRight");
		await expect(page.getByText(/Off trail/)).toBeVisible();
		await page.keyboard.up("ArrowRight");
	} else {
		await button("Jump").tap();
		await button("Right").tap();
	}
	await expect(page.locator(".ridge-hud")).not.toContainText("780 m");
	await capture("ride");
	await button("Pause").click();
	await button("Retry").click();
	await button("Pause").click();
	await button("Sound off").click();
	await button("New trail").click();
	await expect(button("Snowline")).toHaveAttribute("aria-pressed", "true");
	await page.emulateMedia({ reducedMotion: "reduce" });
	await button("Sedona").click();
	await expect(button("Sedona")).toHaveAttribute("aria-pressed", "true");
	await page.waitForLoadState("networkidle");
	await expect(button("Sound on")).toBeVisible();
	await capture("sedona");
	await button("Drop in").click();
	await expect(page.locator("canvas")).toHaveCount(1);
	await expect(button("Pause")).toBeInViewport();
	expect(failures).toEqual([]);
});

test("races a saved trail and keeps the time comparison in reduced motion", async ({ page }) => {
	const { Ride } = await import("../src/ride.ts");
	const { sample } = await import("../src/pace.ts");
	const r = new Ride(42, () => {});
	const run = { seed: 42, poses: [] };
	r.phase = "riding";
	r.press("pedal");
	sample(run, r);
	for (let i = 0; i < 16000 && r.phase === "riding"; i++) {
		r.tick();
		sample(run, r);
	}
	await page.addInitScript((data) => localStorage.setItem("ridge.standalone.best.pace.v1", JSON.stringify([data])), run);
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	await page.goto("/");
	await expect(button("Ghost on")).toBeVisible();
	await button("New trail").click();
	await page.getByLabel("Race a saved trail").selectOption("42");
	await expect(button("Alpine")).toHaveAttribute("aria-pressed", "true");
	await button("Drop in").click();
	await expect(page.locator(".ridge-gap")).toContainText("behind");
	await expect(page.locator(".ridge-rival")).toBeVisible();
	await button("Pause").click();
	await button("Ghost on").click();
	await expect(button("Ghost off")).toHaveAttribute("aria-pressed", "false");
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect(button("Ghost off")).toBeHidden();
	await button("Resume").click();
	await expect(page.locator(".ridge-gap")).toBeVisible();
	await expect(page.locator(".ridge-rival")).toBeHidden();
});

test("matches display density through widescreen resizes and device rotation", async ({ page }, info) => {
	await page.goto("/");
	await expect(page.getByRole("button", { name: "Drop in" })).toBeVisible();
	const desktop = info.project.name === "desktop";
	const viewport = page.viewportSize()!;
	const sizes = desktop
		? ([
				[3440, 1440],
				[1920, 1080],
				[1366, 820],
			] as const)
		: ([
				[viewport.height, viewport.width],
				[viewport.width, viewport.height],
			] as const);
	const { dpr, software } = await page.locator(".ridge-viewport canvas").evaluate((canvas: HTMLCanvasElement) => {
		const gl = canvas.getContext("webgl2")!;
		const debug = gl.getExtension("WEBGL_debug_renderer_info");
		return {
			dpr: window.devicePixelRatio,
			software: !!debug && /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)),
		};
	});
	for (const [width, height] of sizes) {
		await page.setViewportSize({ width, height });
		const scale = Math.min(dpr, Math.sqrt((software ? 360000 : desktop ? 4096 * 2304 : 3200000) / (width * height)));
		await expect
			.poll(() =>
				page.locator(".ridge-viewport canvas").evaluate((c: HTMLCanvasElement) => [c.width, c.height, c.clientWidth, c.clientHeight]),
			)
			.toEqual([Math.round(width * scale), Math.round(height * scale), width, height]);
	}
});

test("holds a manual and scores on release", async ({ page }, info) => {
	await page.goto("/");
	await page.getByRole("button", { name: "Drop in", exact: true }).click();
	const desktop = info.project.name === "desktop";
	if (desktop) await page.keyboard.down("KeyM");
	else {
		const button = page.getByRole("button", { name: "Manual", exact: true });
		await expect(button).toBeInViewport();
		await button.hover();
		await page.mouse.down();
	}
	const cue = page.locator(".ridge-pop");
	await expect(cue).toContainText("Release manual");
	if (desktop) await page.keyboard.up("KeyM");
	else await page.mouse.up();
	await expect(cue).toContainText("Manual +50");
});

test("previews a trail number, cancels safely and opens the same course by touch or keyboard", async ({ page }, info) => {
	await page.goto("/");
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	const picker = page.getByRole("dialog", { name: "Find a trail" });
	await button("Trail 42").click();
	const input = picker.getByLabel("Trail number");
	await expect(input).toBeFocused();
	await expect(button("Load trail")).toBeDisabled();
	await page.keyboard.type("0r");
	await expect(input).toHaveValue("0");
	await expect(button("Load trail")).toBeDisabled();
	await page.keyboard.press("Escape");
	await expect(picker).toBeHidden();
	await expect(button("Drop in")).toBeVisible();
	await button("Trail 42").click();
	if (info.project.name === "desktop") {
		await page.keyboard.type("0045");
	} else {
		for (const digit of "0046") await button(digit).tap();
		await button("Delete digit").tap();
		await button("5").tap();
	}
	await expect(picker).toContainText("Wolf Falls · Sedona");
	if (info.project.name === "desktop") await page.keyboard.press("Enter");
	else await button("Load trail").tap();
	await expect(button("Trail 45")).toBeInViewport();
	await expect(button("Sedona")).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByRole("heading", { name: "Wolf Falls" })).toBeVisible();
	await button("Drop in").click();
	await expect(page.getByText("Canyon flow", { exact: true })).toBeVisible();
});

test.describe("Daily challenge", () => {
	test.use({ timezoneId: "UTC" });
	test("loads today's shared course and keeps it through a retry", async ({ page }, info) => {
		const date = new Date("2026-12-28T12:00:00Z");

		await page.clock.setFixedTime(date);
		await page.goto("/");
		const button = (name: string) => page.getByRole("button", { name, exact: true });
		const daily = button("Daily challenge");
		await expect(daily).toBeInViewport({ ratio: 1 });
		await daily.click();
		await expect(daily).toHaveAttribute("aria-pressed", "true");
		await expect(page.getByRole("heading", { name: "Eagle Crest" })).toBeVisible();
		await expect(page.getByText(/Finish in 40 s/)).toBeVisible();
		await expect(button("Sedona")).toBeInViewport({ ratio: 1 });
		await page.screenshot({ path: `../../artifacts/ridge/standalone/${info.project.name}-daily.png`, scale: "css" });
		await button("Drop in").click();
		await button("Pause").click();
		await button("Retry").click();
		await button("Pause").click();
		await expect(page.getByText(/Finish in 40 s/)).toBeVisible();
	});
});
