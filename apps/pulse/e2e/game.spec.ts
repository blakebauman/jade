import { expect, test } from "@playwright/test";

test("career, pause and retry", async ({ page, isMobile }) => {
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("console", (m) => {
		if (m.type() === "error") errors.push(m.text());
	});
	await page.goto("/?qa");
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	await button("Start").click();
	await page.waitForFunction(() => Reflect.get(window, "pulseSession")?.time >= -35);
	if (isMobile) await button("D").tap();
	else await page.keyboard.press("d");
	await expect(page.locator(".pf-hud strong")).not.toHaveText("000000");
	await button("Pause").click();
	await button("Resume").click();
	await expect(page.getByText("Track stopped")).toBeVisible({ timeout: 22000 });
	await expect(page.getByText("Timing of notes you hit")).toBeVisible();
	await expect(page.getByText("Missed beat")).toContainText("×10");
	await expect(button("Practice · Find the line")).toBeVisible();
	await button("Play again from the start").click();
	await expect(page.getByRole("status").filter({ hasText: "Retries 10" })).toBeVisible();
	await expect(button("Pause")).toBeVisible();
	await page.evaluate(() => window.dispatchEvent(new Event("blur")));
	await button("Career").click();
	await button("Start").click();
	await page.evaluate(async () => {
		const g = Reflect.get(window, "pulseSession");
		await new Promise<void>((resolve) => {
			function tap() {
				if (g.done) {
					resolve();
					return;
				}
				if (g.run.current && g.time >= g.run.current.at) {
					const k = Math.log2(g.run.current.mask);
					window.dispatchEvent(new KeyboardEvent("keydown", { key: "dfjk"[k] }));
				}
				requestAnimationFrame(tap);
			}
			tap();
		});
	});
	await button("Next track").click();
	await expect(button("Side Street")).toBeEnabled();
	expect(errors).toEqual([]);
});
test("save a pack, record, sequence both halves, persist and play", async ({ page, isMobile }) => {
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	await page.goto("/");
	await button("Custom Pack").click();
	await button("Clear").click();
	await expect(button("Save")).toBeDisabled();
	await button("Random").click();
	await button("Save").click();
	await button("Choose a pack in Free Play").click();
	await page.getByLabel("Deck pack").selectOption("3");
	await button("Rec").click();
	await expect(button("Stop")).toBeVisible();
	const pad = page.locator(".pf-drums button").first();
	if (isMobile) await pad.tap();
	else await pad.click();
	await button("Stop").click();
	await expect(page.getByText(/1 hit on deck A/)).toBeVisible();
	await button("Step sequencer").click();
	await expect(page.locator(".pf-steps button[aria-pressed=true]")).toHaveCount(1);
	const firstStep = await button("Pad 1 step 1").boundingBox();
	expect(firstStep?.width).toBeGreaterThanOrEqual(44);
	await button("Deck B").click();
	await button("Pad 1 step 1").click();
	await button("Undo").click();
	await expect(button("Pad 1 step 1")).toHaveAttribute("aria-pressed", "false");
	await button("Pad 1 step 1").click();
	if (isMobile) await button("Steps 13–16").click();
	await button("Pad 2 step 13").click();
	await button("Play").click();
	await expect(page.locator(".pf-steps button[data-lit=true]").first()).toBeVisible();
	await button("Stop").click();
	await page.reload();
	await button("Free Play").click();
	await button("Deck B").click();
	await button("Step sequencer").click();
	await expect(button("Pad 1 step 1")).toHaveAttribute("aria-pressed", "true");
	expect(errors).toEqual([]);
});

test("lesson demo and calibration return to a paused performance", async ({ page }) => {
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	await page.goto("/?qa");
	await button("Lessons").click();
	await page.getByRole("button", { name: /Find the pulse/ }).click();
	await expect(page.locator("output")).toHaveText("Listen");
	await expect(page.locator(".pf-on").first()).toBeVisible();
	await button("Pause").click();
	await button("Calibration").click();
	await page.getByRole("slider", { name: "Visual offset" }).press("ArrowRight");
	await button("Save").click();
	await button("Resume").click();
	// Sample in the same browser frame that observes the cue. A second
	// automation round trip could consume most of the lead on a busy host.
	const lead = await page.waitForFunction(
		() => {
			if (document.querySelector("output")?.textContent !== "Your turn") return false;
			const game = Reflect.get(window, "pulseSession");
			return { ms: game.run.current.at - game.time };
		},
		undefined,
		{ timeout: 5000 },
	);
	const sample = await lead.jsonValue();
	if (!sample) throw new Error("Missing response cue");
	const { ms } = sample;
	expect(ms).toBeGreaterThan(110);
	await button("Pause").click();
	await button("Career").click();
	await button("Settings").click();
	await button("Calibration").click();
	await expect(page.getByRole("slider", { name: "Visual offset" })).toHaveValue("1");
});

test("two simultaneous touches hold a linked note at Max", async ({ page, browserName }) => {
	test.skip(browserName !== "chromium", "Chromium supplies the multi-touch input protocol");
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	const device = await page.context().newCDPSession(page);
	await device.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 2 });
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/?qa");
	await page.getByRole("button", { name: "Start", exact: true }).click();
	await page.waitForSelector(".pf-pad");
	await page.evaluate(async () => {
		await window.__THREE_GAME_TEST_HOOKS__!.setState("max");
		const g = Reflect.get(window, "pulseSession");
		g.seek(g.run.current.at - 1000);
	});
	const points = await page.locator(".pf-pad").evaluateAll((nodes) =>
		[0, 3].map((id) => {
			const rect = nodes[id]!.getBoundingClientRect();
			return { id, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
		}),
	);
	await page.waitForFunction(() => {
		const g = Reflect.get(window, "pulseSession");
		return g.time >= g.run.current.at - 30;
	});
	await device.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points });
	await page.waitForFunction(() => Reflect.get(window, "pulseSession").run.held === 9, undefined, { timeout: 1000 });
	await page.waitForFunction(() => Reflect.get(window, "pulseSession").run.index === 25, undefined, { timeout: 1000 });
	await device.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
	expect(await page.evaluate(() => Reflect.get(window, "pulseSession").run.misses)).toBe(0);
	expect(errors).toEqual([]);
});

test("suspending the audio device freezes the song and preserves progress on resume", async ({ page }) => {
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	await page.goto("/?qa");
	await button("Start").click();
	await button("Pause").waitFor();
	await page.evaluate(async () => {
		const session = Reflect.get(window, "pulseSession");
		await session.audio.ctx.suspend();
	});
	await expect(button("Resume")).toBeVisible();
	const frozen = await page.evaluate(() => Reflect.get(window, "pulseSession").time);
	await page.evaluate(() => window.dispatchEvent(new Event("blur")));
	expect(await page.evaluate(() => Reflect.get(window, "pulseSession").time)).toBe(frozen);
	await button("Resume").click();
	await page.waitForFunction((t) => Reflect.get(window, "pulseSession").time > t + 100, frozen);
	expect(await page.evaluate(() => Reflect.get(window, "pulseSession").run.misses)).toBe(0);
});

test("live deck edits, tempo and interruptions preserve the shared playhead", async ({ page }, info) => {
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	await page.goto("/?qa");
	// Enter and leave Career to reuse the instrument and its real AudioContext.
	await button("Start").click();
	await button("Pause").click();
	await button("Career").click();
	await button("Free Play").click();
	await button("Step sequencer").click();
	await button("Pad 1 step 1").click();
	await button("Deck B").click();
	await button("Pad 2 step 1").click();
	await button("Play").click();
	await button("Stop").waitFor();
	const tempo = page.getByRole("slider", { name: "Tempo" });
	await tempo.press("ArrowRight");
	await expect(tempo).toHaveValue("109");
	await button("Clear deck").click();
	await expect(button("Stop")).toBeVisible();
	await expect(button("Pad 2 step 1")).toHaveAttribute("aria-pressed", "false");
	await button("Deck A").click();
	await expect(button("Pad 1 step 1")).toHaveAttribute("aria-pressed", "true");
	await page.waitForFunction(() => document.querySelector(".pf-pattern i:nth-child(6)[data-lit=true]"));
	await page.evaluate(() => Reflect.get(window, "pulseSession").audio.ctx.suspend());
	await expect(button("Resume")).toBeVisible();
	const read = () => page.locator(".pf-pattern i").evaluateAll((nodes) => nodes.findIndex((n) => n.getAttribute("data-lit") === "true"));
	const step = await read();
	expect(step).toBeGreaterThan(0);
	await page.screenshot({ path: `artifacts/paused-${info.project.name}.png`, scale: "css" });
	await button("Resume").click();
	await expect(button("Stop")).toBeVisible();
	expect(await read()).toBeGreaterThanOrEqual(step);
	await page.evaluate(() => window.dispatchEvent(new Event("blur")));
	await button("Reset playhead").click();
	await expect(button("Play")).toBeVisible();
	expect(await read()).toBe(-1);
	expect(errors).toEqual([]);
});

test("Max keeps linked holds, dial and touch targets visible after resize", async ({ page }) => {
	await page.goto("/?qa");
	await page.getByRole("button", { name: "Start", exact: true }).click();
	await page.locator(".pf-rails").waitFor();
	await page.evaluate(() => {
		const hooks = Reflect.get(window, "__THREE_GAME_TEST_HOOKS__");
		if (!hooks) throw new Error("Missing game test hooks");
		hooks.setState("max");
		hooks.setPausedForScreenshot(true);
	});
	await expect(page.locator(".pf-dial")).toHaveText("MAX");
	await expect(page.locator("output")).toHaveText("");
	const pair = page.locator('.pf-note[data-link="true"]:not([hidden])');
	await expect(pair.first()).toBeVisible();
	expect(await pair.first().evaluate((el) => parseFloat(getComputedStyle(el, "::after").width))).toBeGreaterThan(0);
	for (const [width, height] of [
		[320, 568],
		[844, 390],
		[768, 1024],
	] as const) {
		await page.setViewportSize({ width, height });
		const bounds = await page.locator(".pf-board").evaluate((root) => {
			const hud = root.querySelector(".pf-hud")!;
			const rails = root.querySelector(".pf-rails")!.getBoundingClientRect();
			const pads = [...root.querySelectorAll(".pf-pad")].map((p) => p.getBoundingClientRect());
			return {
				fits: hud.scrollWidth <= hud.clientWidth && hud.getBoundingClientRect().bottom < rails.top,
				targets: pads.every((p) => p.width >= 44 && p.height >= 44 && p.bottom <= innerHeight && p.top >= rails.bottom),
			};
		});
		expect(bounds).toEqual({ fits: true, targets: true });
	}
});

test("editor drafts, pack undo and keyboard recording", async ({ page }) => {
	await page.goto("/");
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	await button("Custom Pack").click();
	const name = page.getByLabel("Pack name");
	await name.fill("Shuffle lab");
	const pads = page.locator(".pf-assign button");
	const original = await pads.allTextContents();
	await button("Random").click();
	await button("Undo").click();
	expect(await pads.allTextContents()).toEqual(original);
	await button("Clear").click();
	await button("Career").click();
	await button("Custom Pack").click();
	await expect(name).toHaveValue("Shuffle lab");
	await expect(button("Save")).toBeDisabled();
	await button("Undo").click();
	await button("Save").click();
	expect(await page.evaluate(() => sessionStorage.getItem("pulse.standalone.v1.draft"))).toBeNull();
	await button("Choose a pack in Free Play").click();
	await expect(page.locator(".pf-guide")).toContainText("Tap Rec");
	await button("Rec").click();
	await expect(button("Stop")).toBeVisible();
	await page.keyboard.press("1");
	await page.locator(".pf-drums button").nth(1).press("Enter");
	await page.locator(".pf-drums button").nth(2).focus();
	await page.keyboard.down("Space");
	await expect(page.getByText(/3 hits on deck A/)).toBeVisible();
	await page.keyboard.up("Space");
	await button("Stop").click();
	await expect(page.getByText(/3 hits on deck A/)).toBeVisible();
	await page.getByLabel("Deck pack").selectOption("3");
	await button("Undo").click();
	await expect(page.getByLabel("Deck pack")).toHaveValue("0");
	await expect(page.getByText(/3 hits on deck A/)).toBeVisible();
	await button("Step sequencer").click();
	await expect(page.locator(".pf-step-head")).toBeVisible();
	await expect(button("Pad 1 step 1")).toHaveText("");
	await page.locator(".pf-steps").evaluate((el) => {
		el.scrollTop = el.scrollHeight;
	});
	await expect(page.locator(".pf-step-head")).toBeInViewport();
});

test("practice after a failed run returns to its track without unlocking progress", async ({ page }) => {
	await page.goto("/?qa");
	await page.getByRole("button", { name: "Start", exact: true }).click();
	await page.locator(".pf-rails").waitFor();
	await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__!.setState("failure"));
	await page.getByRole("button", { name: "Practice · Find the line" }).click();
	await expect(page.locator(".pf-hud small")).toHaveText("Find the line");
	await page.evaluate(() => {
		const g = Reflect.get(window, "pulseSession");
		while (g.run.current) g.run.press(Math.log2(g.run.current.mask), g.run.current.at);
		g.seek(g.chart.duration);
	});
	await page.getByRole("button", { name: "Back to Overdrive" }).click();
	await expect(page.locator(".pf-hud small")).toHaveText("Overdrive");
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem("pulse.standalone.v1") ?? "{}").stars ?? {})).toEqual({});
});

test("the hold drill models a full press, coaches a short press and accepts the retry", async ({ page }) => {
	await page.goto("/?qa");
	await page.getByRole("button", { name: "Start", exact: true }).click();
	await page.locator(".pf-rails").waitFor();
	await page.evaluate(async () => {
		await window.__THREE_GAME_TEST_HOOKS__!.setState("max");
		const g = Reflect.get(window, "pulseSession");
		while (!g.done) {
			const n = g.run.current;
			if (n.mask !== 9 || !n.length) throw Error("Expected linked hold");
			g.update(n.at, 0, true);
			g.update(n.at, 3, true);
			g.update(n.at + 50, 0, false);
		}
	});
	await expect(page.getByText(/Finish the track before your tenth miss/)).toBeVisible();
	await page.getByRole("button", { name: "Practice · Hold to the end" }).click();
	const hold = page.locator('.pf-demo[data-lane="0"]:not([hidden])');
	await expect(hold).toBeVisible();
	const sample = async (time: number) => {
		await page.evaluate((t) => {
			const g = Reflect.get(window, "pulseSession");
			g.seek(t);
			g.pause();
		}, time);
		await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
	};
	await sample(25);
	const size = await hold.evaluate((el) => el.clientHeight);
	await sample(350);
	const tops = await page.locator(".pf-pad").evaluateAll((items) => items.map((el) => el.getBoundingClientRect().top));
	expect(new Set(tops).size).toBe(1);
	await expect(page.locator('.pf-pad[data-lane="0"]')).toHaveClass(/pf-on/);
	expect(await hold.evaluate((el) => el.clientHeight)).toBeLessThan(size);
	await sample(560);
	await expect(hold).not.toBeVisible();
	await expect(page.locator('.pf-pad[data-lane="0"]')).not.toHaveClass(/pf-on/);
	await page.evaluate(() => {
		const g = Reflect.get(window, "pulseSession");
		g.seek(g.run.current.at - 200);
	});
	const wait = () =>
		page.waitForFunction(
			() => {
				const g = Reflect.get(window, "pulseSession");
				return g.time >= g.run.current.at - 30;
			},
			undefined,
			{ timeout: 3000 },
		);
	await wait();
	await page.keyboard.press("d");
	await expect(page.locator("output")).toHaveText("Hold longer");
	await wait();
	await page.keyboard.down("d");
	await expect(page.locator(".pf-chain")).toHaveText("1 streak");
	await page.keyboard.up("d");
	await expect(page.locator(".pf-retries")).toHaveText("Retries 9");
	await wait();
	await page.keyboard.down("j");
	await expect(page.getByText(/You got it on the retry/)).toBeVisible();
	await page.keyboard.up("j");
});

test("swing, accents and deck mute survive live edits, undo and reload", async ({ page, isMobile }, info) => {
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	const swing = page.getByRole("slider", { name: "Swing" });
	const first = button("Pad 1 step 1");
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("console", (msg) => {
		if (msg.type() === "error") errors.push(msg.text());
	});
	await page.goto("/");
	await button("Free Play").click();
	await button("Step sequencer").click();
	await expect(swing).toHaveValue("50");
	await first.click();
	await button("Pad 3 step 2").click();
	await button("Play").click();
	await button("Stop").waitFor();
	await swing.press("End");
	await button("Accent").click();
	if (isMobile) await first.tap();
	else await first.press("Space");
	await expect(first).toHaveAccessibleDescription("Accented");
	await first.click();
	await expect(first).toHaveAttribute("aria-pressed", "true");
	await expect(first).toHaveAttribute("data-accent", "false");
	await button("Undo").click();
	await button("Pad 2 step 3").click();
	await button("Clear deck").click();
	await expect(first).toHaveAttribute("data-accent", "false");
	await button("Undo").click();
	await expect(first).toHaveAttribute("data-accent", "true");
	await button("Deck B").click();
	await button("Mute deck B").click();
	await button("Deck A").click();
	await expect(button("Mute deck A")).toHaveAttribute("aria-pressed", "false");
	await expect(button("Deck B")).toHaveAccessibleDescription("Muted");
	await expect(button("Stop")).toBeVisible();
	await expect(swing).toHaveValue("70");
	await page.screenshot({ path: `artifacts/groove-${info.project.name}.png`, scale: "css" });
	await button("Stop").click();
	await page.reload();
	await button("Free Play").click();
	await button("Step sequencer").click();
	await expect(swing).toHaveValue("70");
	await expect(first).toHaveAttribute("data-accent", "true");
	await first.click();
	await expect(first).toHaveAttribute("aria-pressed", "false");
	await first.click();
	await expect(first).toHaveAttribute("data-accent", "false");
	await button("Deck B").click();
	await expect(button("Mute deck B")).toHaveAttribute("aria-pressed", "true");
	await button("Mute deck B").click();
	await expect(button("Mute deck B")).toHaveAttribute("aria-pressed", "false");
	for (const width of [320, 390, 768, 1024]) {
		await page.setViewportSize({ width, height: 700 });
		await expect.poll(() => page.locator(".pf-transport").evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
		for (const control of [button("Accent"), button("Mute deck B"), first, swing]) {
			const rect = await control.boundingBox();
			expect(rect?.width).toBeGreaterThanOrEqual(44);
			expect(rect?.height).toBeGreaterThanOrEqual(44);
		}
	}
	expect(errors).toEqual([]);
});

test("career map separates lessons, opens each pack once and resumes the next venue", async ({ page, isMobile }, info) => {
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("console", (m) => {
		if (m.type() === "error") errors.push(m.text());
	});
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	await page.goto("/?qa");
	await expect(button("Side Street")).toBeDisabled();
	await expect(button("Switchback")).toBeDisabled();
	await page.evaluate(() =>
		localStorage.setItem(
			"pulse.standalone.v1",
			JSON.stringify({ stars: { "First Light": 1, "Find the pulse": 3 }, keys: ["D", "F", "J", "K"], motion: true, flash: true }),
		),
	);
	await page.reload();
	await expect(page.locator(".pf-track")).toContainText("1 / 18 stars");
	await expect(button("Side Street")).toHaveAttribute("aria-pressed", "true");
	const clearTrack = async () => {
		await button("Start").click();
		await page.waitForSelector(".pf-rails");
		await page.evaluate(() => {
			const g = Reflect.get(window, "pulseSession");
			while (g.run.current) {
				const n = g.run.current;
				for (let k = 0; k < 4; k++) if (n.mask & (1 << k)) g.run.press(k, n.at);
				g.run.check(n.at + n.length);
			}
			g.seek(g.chart.duration);
		});
		await expect(page.getByRole("heading", { name: "Results" })).toBeVisible();
	};
	for (const [track, pack, next] of [
		["Side Street", "Prism Club", "Switchback"],
		["Twin Peaks", "After Hours", "Undertow"],
	] as const) {
		if (track === "Twin Peaks") {
			await clearTrack();
			await button("Next track").click();
			await page.emulateMedia({ reducedMotion: "reduce" });
		}
		await expect(button(track)).toHaveAttribute("aria-pressed", "true");
		await clearTrack();
		const reward = page.locator(".pf-reward");
		await expect(reward).toContainText(pack);
		const art = reward.locator("svg").first();
		expect((await art.boundingBox())!.width).toBeGreaterThan(64);
		if (track === "Twin Peaks") expect(await reward.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
		await button("Preview " + pack).click();
		await button("Next track").click();
		await expect(button(next)).toHaveAttribute("aria-pressed", "true");
		await button(track).click();
		await clearTrack();
		await expect(reward).toHaveCount(0);
		await button("Career").click();
		await page.reload();
		await expect(button(next)).toHaveAttribute("aria-pressed", "true");
		await button("Free Play").click();
		await expect(page.getByLabel("Deck pack").locator("option").filter({ hasText: pack })).toHaveCount(1);
		await button("Career").click();
	}
	await clearTrack();
	await button("Next track").click();
	await clearTrack();
	await expect(page.getByText("Tour complete · 16 / 18 stars")).toBeVisible();
	await button("Career").click();
	await page.screenshot({ path: `artifacts/map/completed-${info.project.name}.png`, scale: "css" });
	if (isMobile) await page.setViewportSize({ width: 320, height: 568 });
	for (const track of await page.locator(".pf-tour button").all()) expect((await track.boundingBox())!.width).toBeGreaterThanOrEqual(44);
	expect(errors).toEqual([]);
});

test("linked hold cues follow the audio clock with effects disabled", async ({ page }) => {
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	await page.goto("/?qa");
	await button("Settings").click();
	await button("Reduced motion · Off").click();
	await button("Reduced flash · Off").click();
	await button("Career").click();
	await button("Start").click();
	await page.locator(".pf-rails").waitFor();
	await page.evaluate(async () => {
		await window.__THREE_GAME_TEST_HOOKS__!.setState("max");
		const g = Reflect.get(window, "pulseSession");
		g.seek(g.run.current.at - 150);
		g.pause();
	});
	await expect(page.locator(".pf-cued")).toHaveCount(2);
	await expect(page.locator(".pf-beat:visible, .pf-sparks:visible")).toHaveCount(0);
	const pads = page.locator(".pf-pad");
	const bounds = await pads.evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().toJSON()));
	await page.evaluate(() => {
		const g = Reflect.get(window, "pulseSession"),
			n = g.run.current;
		g.run.press(0, n.at);
		g.run.press(3, n.at);
		g.seek(n.at + n.length * 0.5);
		g.pause();
	});
	await expect(page.locator('.pf-note[data-held="true"]:visible')).toHaveCount(2);
	await expect(page.locator(".pf-on")).toHaveCount(2);
	await expect(page.locator(".pf-impact:visible, .pf-sparks:visible")).toHaveCount(0);
	expect(await pads.evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().toJSON()))).toEqual(bounds);
});

test("a missed beat takes down the Max stage without moving the lanes", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 720 });
	await page.goto("/?qa");
	await page.getByRole("button", { name: "Start", exact: true }).click();
	await page.waitForSelector(".pf-rails");
	await page.evaluate(async () => {
		await window.__THREE_GAME_TEST_HOOKS__!.setState("max");
		const g = Reflect.get(window, "pulseSession");
		g.seek(g.run.current.at - 1400);
	});
	const draws = () => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__?.renderer.calls ?? 0);
	await expect.poll(draws).toBeGreaterThan(0);
	await page.waitForFunction(() => window.__THREE_GAME_DIAGNOSTICS__?.score === 8400);
	const before = await draws();
	const rails = page.locator(".pf-rails");
	const area = await rails.boundingBox();
	await page.waitForFunction(() => Reflect.get(window, "pulseSession").run.misses === 1);
	await expect.poll(draws).toBeLessThan(before);
	expect(await rails.boundingBox()).toEqual(area);
	await expect(page.getByRole("status").filter({ hasText: "Retries 9" })).toBeVisible();
});

test("graphics quality changes the drawing buffer and survives reload", async ({ page, isMobile }) => {
	test.skip(isMobile, "Desktop buffer sizes assume DPR 1");
	await page.setViewportSize({ width: 1920, height: 1080 });
	await page.goto("/?qa");
	const settings = page.getByRole("button", { name: "Settings", exact: true });
	await settings.click();
	const quality = page.getByLabel("Graphics quality");
	await expect(quality).toHaveValue("Auto");
	await quality.selectOption("Performance");
	await expect(page.locator(".pf-quality span")).toContainText("Scaled");
	await expect(page.locator("canvas")).toHaveAttribute("width", "1788");
	await quality.selectOption("Ultra");
	await expect(page.locator("canvas")).toHaveAttribute("width", "1920");
	await page.reload();
	await settings.click();
	await expect(quality).toHaveValue("Ultra");
	await page.setViewportSize({ width: 2560, height: 1440 });
	await expect(page.locator(".pf-quality span")).toContainText("2560 × 1440");
	await expect(page.locator("canvas")).toHaveAttribute("height", "1440");
});

test("download a playable WAV from the sequencer", async ({ page }) => {
	await page.goto("/");
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	await button("Free Play").click();
	const download = button("Export WAV");
	await expect(download).toBeDisabled();
	await button("Step sequencer").click();
	await button("Pad 1 step 1").click();
	await button("Mute deck A").click();
	await expect(download).toBeDisabled();
	await button("Mute deck A").click();
	const pending = page.waitForEvent("download", { timeout: 8000 });
	await download.click();
	const file = await pending;
	expect(file.suggestedFilename()).toBe("pulse-foundry-108bpm.wav");
	const chunks: Buffer[] = [];
	for await (const chunk of await file.createReadStream()) chunks.push(chunk);
	const data = Buffer.concat(chunks);
	expect(data.toString("ascii", 0, 4)).toBe("RIFF");
	expect(data.toString("ascii", 8, 12)).toBe("WAVE");
	expect(data.length).toBe(44 + 2 * Math.round((data.readUInt32LE(24) * 240) / 108));
	expect(data.subarray(44).some((x) => x !== 0)).toBe(true);
});

test("My beats restores both decks and keeps a recoverable copy of the last mix", async ({ page }) => {
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	await page.goto("/");
	await button("Free Play").click();
	await button("Step sequencer").click();
	await button("Pad 1 step 1").click();
	await button("Deck B").click();
	await button("Pad 2 step 2").click();
	await button("Mute deck B").click();
	await page.getByLabel("Tempo").press("ArrowRight");
	await page.getByLabel("Swing").press("ArrowRight");
	await button("My beats").click();
	await page.getByLabel("Beat name").fill("Moon mix");
	await button("Save beat").click();
	await page.getByLabel("Beat name").fill("moon mix ");
	await expect(button("Save beat")).toBeDisabled();
	await button("Back to Free Play").click();
	await button("Pad 2 step 2").click();
	await page.getByLabel("Tempo").press("ArrowRight");
	await page.reload();
	await button("Free Play").click();
	await button("My beats").click();
	await button("Open Moon mix").click();
	await expect(page.getByLabel("Tempo")).toHaveValue("109");
	await expect(page.getByLabel("Swing")).toHaveValue("51");
	await button("Step sequencer").click();
	await expect(button("Pad 1 step 1")).toHaveAttribute("aria-pressed", "true");
	await button("Deck B").click();
	await expect(button("Pad 2 step 2")).toHaveAttribute("aria-pressed", "true");
	await expect(button("Mute deck B")).toHaveAttribute("aria-pressed", "true");
	await button("My beats").click();
	await button("Restore previous mix").click();
	await expect(page.getByLabel("Tempo")).toHaveValue("110");
	await button("Deck B").click();
	await expect(button("Pad 2 step 2")).toHaveAttribute("aria-pressed", "false");
	await button("My beats").click();
	await button("Delete Moon mix").click();
	await button("Keep").click();
	await button("Delete Moon mix").click();
	await button("Delete").click();
	await expect(button("Open Moon mix")).toHaveCount(0);
});

test("saved beats retain custom pad assignments after a kit change", async ({ page }) => {
	const tap = (name: string) => page.getByRole("button", { name, exact: true }).click();
	await page.goto("/");
	await tap("Custom Pack");
	await page.getByLabel("Pack name").fill("Original");
	await tap("Save");
	await tap("Choose a pack in Free Play");
	await page.getByLabel("Deck pack").selectOption("3");
	const pads = page.locator(".pf-drums button");
	const original = await pads.allTextContents();
	await tap("Step sequencer");
	await tap("Pad 1 step 1");
	await tap("My beats");
	await page.getByLabel("Beat name").fill("First cut");
	await tap("Save beat");
	await tap("Back to Free Play");
	await tap("Career");
	await tap("Custom Pack");
	await tap("Random");
	await tap("Save");
	await tap("Choose a pack in Free Play");
	expect(await pads.allTextContents()).not.toEqual(original);
	await tap("My beats");
	await tap("Open First cut");
	await expect(page.getByLabel("Deck pack")).toHaveValue("4");
	expect(await pads.allTextContents()).toEqual(original);
	await page.reload();
	await tap("Free Play");
	expect(await pads.allTextContents()).toEqual(original);
});

test("audition saved loops without changing the working beat or recovery slot", async ({ page }) => {
	await page.addInitScript(() => {
		const create = AudioContext.prototype.createAnalyser;
		AudioContext.prototype.createAnalyser = function () {
			const analyser = create.call(this);
			const data = new Float32Array(512);
			Reflect.set(window, "hasAudio", () => {
				analyser.getFloatTimeDomainData(data);
				return data.some((x) => Math.abs(x) > 0.001);
			});
			return analyser;
		};
	});
	await page.goto("/");
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	const tap = (name: string) => button(name).click();
	const save = async (name: string) => {
		await page.getByLabel("Beat name").fill(name);
		await tap("Save beat");
	};
	await tap("Free Play");
	await tap("Step sequencer");
	await tap("Pad 1 step 1");
	await tap("Pad 1 step 3");
	await tap("My beats");
	await save("Kick");
	await tap("Back to Free Play");
	await tap("Pad 2 step 2");
	await tap("My beats");
	await save("Bounce");
	await tap("Back to Free Play");
	await tap("Mute deck A");
	await tap("My beats");
	await save("Silent");
	await expect(button("Preview Silent")).toBeDisabled();
	const state = () => page.evaluate(() => JSON.stringify(localStorage));
	const before = await state();
	await tap("Preview Kick");
	await expect(button("Stop preview Kick")).toBeVisible();
	await page.waitForFunction(() => Reflect.get(window, "hasAudio")(), undefined, { timeout: 5000 });
	await expect(page.locator(".pf-entry [data-lit=true]")).toHaveCount(1);
	await tap("Preview Bounce");
	await expect(button("Preview Kick")).toBeVisible();
	await tap("Stop preview Bounce");
	await expect(page.locator(".pf-entry [data-lit=true]")).toHaveCount(0);
	await tap("Preview Kick");
	await page.evaluate(() => window.dispatchEvent(new Event("blur")));
	await expect(button("Preview Kick")).toBeVisible();
	await tap("Preview Bounce");
	await tap("Back to Free Play");
	await expect(button("Mute deck A")).toHaveAttribute("aria-pressed", "true");
	await expect(button("Pad 2 step 2")).toHaveAttribute("aria-pressed", "true");
	await expect(page.locator(".pf-entry [data-lit=true]")).toHaveCount(0);
	expect(await state()).toBe(before);
});

test("arrange, play and export saved beats across tempo changes", async ({ page }) => {
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	const tap = (name: string) => button(name).click();
	const save = async (name: string) => {
		await tap("My beats");
		await page.getByLabel("Beat name").fill(name);
		await tap("Save beat");
	};
	await page.goto("/");
	await tap("Free Play");
	await tap("Step sequencer");
	await tap("Pad 1 step 1");
	await save("Intro");
	await tap("Back to Free Play");
	await tap("Pad 2 step 2");
	await page.getByLabel("Tempo").press("ArrowRight");
	await save("Drop");
	await tap("My song");
	await expect(button("Play song")).toBeDisabled();
	await tap("Add bar");
	await page.getByLabel("Saved beat").selectOption("1");
	await tap("Add bar");
	await tap("Add bar");
	await tap("Move bar 2 up");
	await tap("Remove bar 3");
	await page.getByRole("dialog", { name: "My song" }).getByRole("button", { name: "Undo" }).click();
	await expect(button("Remove bar 3")).toBeEnabled();
	await tap("Remove bar 3");
	await page.reload();
	await tap("Free Play");
	await tap("My beats");
	await tap("Delete Intro");
	await tap("Delete");
	await tap("My song");
	const bars = page.getByRole("list", { name: "Song bars" }).getByRole("listitem");
	await expect(bars).toHaveCount(2);
	await expect(bars.first()).toContainText("Intro");
	await expect(bars.last()).toContainText("Drop");
	await tap("Play song");
	await expect(button("Add bar")).toBeDisabled();
	await expect(bars.first()).toHaveAttribute("aria-current", "step");
	await expect(bars.last()).toHaveAttribute("aria-current", "step");
	await tap("Stop song");
	const pending = page.waitForEvent("download", { timeout: 8000 });
	await tap("Song WAV");
	const file = await pending;
	expect(file.suggestedFilename()).toBe("pulse-foundry-song.wav");
	const chunks: Buffer[] = [];
	for await (const chunk of await file.createReadStream()) chunks.push(chunk);
	const data = Buffer.concat(chunks);
	const rate = data.readUInt32LE(24);
	expect(data.length).toBe(44 + 2 * Math.round(rate * (240 / 108 + 240 / 109)));
	const split = 44 + Math.round((rate * 240) / 108) * 2;
	expect(data.subarray(44, split).some((v) => v !== 0)).toBe(true);
	expect(data.subarray(split).some((v) => v !== 0)).toBe(true);
	await tap("Play song");
	await page.evaluate(() => window.dispatchEvent(new Event("blur")));
	await expect(button("Play song")).toBeEnabled();
	await tap("Back to My beats");
	await tap("Back to Free Play");
	await expect(page.getByLabel("Tempo")).toHaveValue("109");
});

test("saved songs keep independent versions, named WAVs and a recoverable draft", async ({ page }) => {
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	const tap = (name: string) => button(name).click();
	const open = async () => {
		await tap("Free Play");
		await tap("My beats");
		await tap("My song");
	};
	const bars = page.getByRole("list", { name: "Song bars" }).getByRole("listitem");
	const name = page.getByLabel("Song name");
	await page.goto("/");
	await tap("Free Play");
	await tap("Step sequencer");
	await tap("Pad 1 step 1");
	await tap("My beats");
	await page.getByLabel("Beat name").fill("Kick");
	await tap("Save beat");
	await tap("My song");
	await tap("Add bar");
	await tap("Songs");
	await name.fill("Night ride");
	await tap("Save song");
	await name.fill(" NIGHT RIDE ");
	await expect(button("Save song")).toBeDisabled();
	await tap("Back to My song");
	await tap("Add bar");
	await tap("Songs");
	await name.fill("Extended");
	await tap("Save song");
	await tap("New song");
	await expect(bars).toHaveCount(0);
	await page.reload();
	await open();
	await tap("Songs");
	await tap("Restore draft");
	await expect(bars).toHaveCount(2);
	await tap("Add bar");
	await tap("Songs");
	const file = page.waitForEvent("download", { timeout: 8000 });
	await tap("Download Night ride WAV");
	const wav = await file;
	expect(wav.suggestedFilename()).toBe("pulse-Night-ride.wav");
	const chunks: Buffer[] = [];
	for await (const chunk of await wav.createReadStream()) chunks.push(chunk);
	const data = Buffer.concat(chunks);
	expect(data.length).toBe(44 + 2 * Math.round((data.readUInt32LE(24) * 240) / 108));
	await tap("Open song Night ride");
	await expect(bars).toHaveCount(1);
	await tap("Songs");
	await tap("Restore draft");
	await expect(bars).toHaveCount(3);
	await tap("Songs");
	await tap("Delete song Night ride");
	await tap("Keep");
	await tap("Delete song Night ride");
	await tap("Delete");
	await page.reload();
	await open();
	await expect(bars).toHaveCount(3);
	await tap("Songs");
	await expect(button("Open song Night ride")).toHaveCount(0);
	await tap("Open song Extended");
	await expect(bars).toHaveCount(2);
});

// Only the standalone test project exposes Pulse's hooks as browser globals.
declare global {
	interface Window extends PulseQA {}
}

import type { PulseQA } from "../src/vite-env.d.ts";

test("play a studio draft and a saved song without changing career or studio saves", async ({ page }) => {
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	const tap = (name: string) => button(name).click();
	await page.goto("/?qa");
	await tap("Free Play");
	await tap("Step sequencer");
	await tap("Pad 1 step 1");
	await tap("Pad 2 step 1");
	await tap("My beats");
	await page.getByLabel("Beat name").fill("Pair");
	await tap("Save beat");
	await tap("My song");
	await expect(button("Play on pads")).toBeDisabled();
	await tap("Add bar");
	await tap("Play on pads");
	await expect(page.locator(".pf-note:not([hidden])")).toHaveCount(2);
	await tap("Pause");
	await tap("Back to My song");
	await tap("Songs");
	await page.getByLabel("Song name").fill("First Light");
	await tap("Save song");
	const state = () => page.evaluate(() => JSON.stringify(localStorage));
	const before = await state();
	await tap("Play First Light on pads");
	await page.waitForFunction(() => Reflect.get(window, "pulseSession")?.time >= -25);
	await page.evaluate(() => {
		for (const key of ["d", "f"]) window.dispatchEvent(new KeyboardEvent("keydown", { key }));
	});
	await expect(page.getByText("100 / 100 · 100%")).toBeVisible();
	await expect(button("Next track")).toHaveCount(0);
	await expect(page.getByText(/Studio challenge/)).toBeVisible();
	await tap("Play again from the start");
	await tap("Pause");
	await tap("Back to Saved songs");
	await expect(button("Open song First Light")).toBeVisible();
	expect(await state()).toBe(before);
});
