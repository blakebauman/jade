import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { illustrations, pages } from "../src/pages.ts";

const errors: string[] = [];
test.beforeEach(async ({ page }) => {
	errors.length = 0;
	page.on("pageerror", (err) => errors.push(err.message));
	page.on("console", (msg) => {
		if (msg.type() === "error") errors.push(msg.text());
	});
	await page.goto("/");
	await page.locator("#game-canvas").waitFor();
});
test.afterEach(() => expect(errors).toEqual([]));
async function state(page: Page) {
	const box = (await page.locator("#game-canvas").boundingBox())!;
	const points = await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__!.points);
	return points.map(([x = 0, y = 0]) => ({ x: box.x + (box.width * x) / 1000, y: box.y + (box.height * y) / 1000 }));
}
const inspect = (page: Page, id = 1) => page.evaluate((i) => window.__THREE_GAME_TEST_HOOKS__!.inspect(i), id);
test("complete using pointer input, undo, replay and export", async ({ page, isMobile }, info) => {
	const logo = page.getByAltText("Paperbloom", { exact: true });
	await expect(logo).toBeInViewport();
	await logo.evaluate((img: HTMLImageElement) => img.decode());
	const points = await state(page);
	const dir = `artifacts/flow-${info.project.name}`;
	mkdirSync(dir, { recursive: true });
	for (const [i, { x, y }] of points.entries()) {
		if (i % 3 === 0) await page.getByTitle(["Peony", "Apricot", "Honey"][(i / 3) % 3]!, { exact: true }).click();
		if (isMobile) await page.touchscreen.tap(x, y);
		else await page.mouse.click(x, y);
		if (i === 2)
			for (const t of [0, 95, 165, 500]) {
				await page.waitForTimeout(t);
				await page.screenshot({ path: `${dir}/motion-${t}.png`, scale: "css" });
			}
	}
	await expect(page.getByText("Reveal", { exact: true })).toBeVisible();
	const before = await inspect(page);
	await page.getByTitle("Undo").click();
	await expect(page.getByText("14 / 15")).toBeVisible();
	await page.reload();
	await expect(page.getByText("14 / 15")).toBeVisible();
	await page.getByTitle("Redo").click();
	expect(await inspect(page)).toEqual(before);
	await page.getByText("Reveal", { exact: true }).click();
	await page.getByText("Save to gallery").click();
	await page.getByRole("dialog").getByText("Butterfly gardens").click();
	await page.getByText("Share", { exact: true }).click();
	for (const title of ["Download PNG", "Export video"]) {
		if (title === "Export video" && isMobile) continue;
		const got = page.waitForEvent("download");
		await page.getByText(title).click();
		const path = await (await got).path();
		expect(statSync(path).size).toBeGreaterThan(5000);
	}
	writeFileSync(`${dir}/result.json`, JSON.stringify({ regions: points.length, before, errors }));
});
test("lock mask confines paint and reload preserves an unfinished stroke", async ({ page }) => {
	const [a, b] = await state(page);
	await page.getByTitle("Pencil", { exact: true }).click();
	await page.mouse.move(a!.x, a!.y);
	await page.mouse.down();
	await page.mouse.move(b!.x, b!.y, { steps: 12 });
	await page.waitForTimeout(100);
	const before = await inspect(page);
	expect(before.out).toBe(0);
	expect(before.total).toBeGreaterThan(50);
	await page.reload();
	await page.mouse.up();
	await page.getByText("Pop it").waitFor();
	expect(await inspect(page)).toEqual(before);
	await page.getByText("Pop it").click();
	await expect(page.getByText("1 / 15")).toBeVisible();
	await page.getByTitle("Lock Lines").click();
	await page.getByTitle("Marker", { exact: true }).click();
	await page.mouse.move(a!.x, a!.y);
	await page.mouse.down();
	await page.mouse.move(b!.x, b!.y);
	await page.mouse.up();
	expect((await inspect(page)).out).toBeGreaterThan(0);
});
for (const repeated of [false, true])
	test(repeated ? "kaleidoscope painting frame intervals and idle" : "painting frame intervals and idle", async ({ page }, info) => {
		await page.getByTitle("Lock Lines").click();
		await page.getByTitle("Watercolor").click();
		if (repeated) await pattern(page, "Kaleidoscope");
		const box = (await page.locator("canvas").boundingBox())!;
		await page.mouse.move(box.x + 10, box.y + box.height / 2);
		await page.mouse.down();
		await page.evaluate(() => {
			const samples: number[] = [];
			Object.assign(window, { samples });
			function tick(t: number) {
				samples.push(t);
				if (samples.length < 400) requestAnimationFrame(tick);
			}
			requestAnimationFrame(tick);
		});
		for (let i = 0; i < 100; i++)
			await page.mouse.move(box.x + box.width * (0.05 + 0.009 * i), box.y + box.height * (0.5 + 0.2 * Math.sin(i * 0.17)));
		const samples = await page.evaluate(() => (window as unknown as { samples: number[] }).samples);
		await page.mouse.up();
		const delta = samples
			.slice(1)
			.map((n, i) => n - samples[i]!)
			.sort((a, b) => a - b);
		const stats = {
			samples: delta.length,
			median: delta[Math.floor(delta.length / 2)],
			p95: delta[Math.floor(delta.length * 0.95)],
			mean: delta.reduce((a, b) => a + b, 0) / delta.length,
		};
		console.log(info.project.name, stats);
		mkdirSync("artifacts", { recursive: true });
		writeFileSync(`artifacts/${info.project.name}${repeated ? "-kaleidoscope" : ""}-frames.json`, JSON.stringify({ stats, delta }));
		await page.waitForTimeout(900);
		const frame = () => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__!.frame);
		const idle = await frame();
		await page.waitForTimeout(200);
		expect(await frame()).toBe(idle);
	});
test("every sheet loads and creator demo starts", async ({ page }) => {
	test.setTimeout(60000);
	for (const p of pages) {
		await page.evaluate((id) => localStorage.setItem("paperbloom.last", JSON.stringify(id)), p.id);
		await page.reload();
		await page.locator("canvas").waitFor();
		expect(await state(page)).toHaveLength(p.parts.length);
	}
	await page.getByTitle("Pages", { exact: true }).click();
	await page.getByText("AI Creator").click();
	await page.getByPlaceholder("A cat in the garden").fill("kitten");
	await page.getByText("Try demo").click();
	await expect(page.getByText("My design 1")).toBeVisible();
});

test("tool materials, clear and touch sizes", async ({ page }) => {
	const box = (await page.locator("canvas").boundingBox())!;
	const hashes = new Set<number>();
	for (const tool of ["Pencil", "Marker", "Airbrush", "Glitter", "Watercolor"]) {
		await page.getByTitle(tool, { exact: true }).click();
		await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
		const result = await inspect(page, 15);
		expect(result.total).toBeGreaterThan(50);
		hashes.add(result.hash);
		await page.getByTitle("Undo").click();
	}
	expect(hashes.size).toBe(5);
	await page.getByTitle("Marker", { exact: true }).click();
	await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
	await page.getByTitle("Eraser", { exact: true }).click();
	await page.getByLabel("Size", { exact: true }).press("End");
	await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
	expect((await inspect(page)).total).toBe(0);
	await page.getByTitle("Studio settings").click();
	await page.getByText("Start again", { exact: true }).click();
	await page.getByText("Clear sheet").click();
	await expect(page.getByTitle("Undo")).toBeDisabled();
	const undersized = await page
		.locator(".pb button")
		.evaluateAll((nodes) => nodes.filter((n) => n.clientWidth < 44 || n.clientHeight < 44).map((n) => n.getAttribute("title")));
	expect(undersized).toEqual([]);
});

test("pixel art, blank sheet and unsupported video", async ({ page }) => {
	await page.evaluate(() => Reflect.deleteProperty(window, "MediaRecorder"));
	await page.getByTitle("Pages", { exact: true }).click();
	await page.getByRole("button", { name: "Pixel art" }).click();
	await page.getByText("0 / 64").waitFor();
	const [a] = await state(page);
	await page.mouse.click(a!.x, a!.y);
	await page.getByText("Reveal", { exact: true }).click();
	await page.getByText("Share", { exact: true }).click();
	await expect(page.getByText(/Video export is unavailable/)).toBeVisible();
	await page.getByTitle("Close").click();
	await page.getByTitle("Pages", { exact: true }).click();
	await page.getByRole("button", { name: "Blank canvas" }).click();
	await page.locator("canvas").click();
	await page.getByText("Finish", { exact: true }).click();
	await expect(page.getByText("Save to gallery")).toBeVisible();
});

test("pen pressure, palm rejection and pinch", async ({ page }) => {
	const client = await page.context().newCDPSession(page);
	await client.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
	const canvas = page.locator("canvas");
	const b = (await canvas.boundingBox())!,
		x = b.x + b.width / 2,
		y = b.y + b.height / 2;
	await page.getByTitle("Lock Lines").click();
	await page.getByTitle("Pencil", { exact: true }).click();
	const pen = async (force: number) => {
		await client.send("Input.dispatchMouseEvent", { type: "mousePressed", pointerType: "pen", button: "left", buttons: 1, x, y, force });
		const count = (await inspect(page)).total;
		await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x + 80, y: y + 60 }] });
		await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
		expect((await inspect(page)).total).toBe(count);
		await client.send("Input.dispatchMouseEvent", { type: "mouseReleased", pointerType: "pen", button: "left", x, y });
		return count;
	};
	const thin = await pen(0.25);
	await page.getByTitle("Undo").click();
	expect(await pen(0.9)).toBeGreaterThan(5 * thin);
	const before = await inspect(page);
	await client.send("Input.dispatchTouchEvent", {
		type: "touchStart",
		touchPoints: [
			{ x: x - 25, y },
			{ x: x + 25, y },
		],
	});
	await client.send("Input.dispatchTouchEvent", {
		type: "touchMove",
		touchPoints: [
			{ x: x - 55, y },
			{ x: x + 55, y },
		],
	});
	await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
	expect((await canvas.boundingBox())!.width).toBeGreaterThan(b.width * 1.5);
	expect(await inspect(page)).toEqual(before);
});

test("custom palette, gradient and eyedropper", async ({ page }) => {
	await page.getByTitle("Choose palette").click();
	const dialog = page.getByRole("dialog");
	await dialog.getByText("Add color").click();
	await dialog.locator("input[type=color]").fill("#334488");
	await dialog.getByText("Add color").click();
	await dialog.getByText("Save palette").click();
	await page.reload();
	await page.getByTitle("Choose palette").click();
	await dialog.getByText("Mix 1").click();
	await page.getByTitle("Gradient fill").click();
	const a = (await state(page))[0]!;
	await page.mouse.click(a.x, a.y);
	const before = await inspect(page);
	expect(before.out).toBe(0);
	await page.getByTitle("Dropper", { exact: true }).click();
	await page.mouse.click(a.x, a.y);
	await expect(page.getByTitle("Fill", { exact: true })).toHaveAttribute("aria-pressed", "true");
	await page.reload();
	expect(await inspect(page)).toEqual(before);
});

test("scenery changes only the reveal and settles without idle rendering", async ({ page }) => {
	await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__!.setState("complete"));
	const paint = await inspect(page);
	const stats = () => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__!);
	const before = (await stats()).renderer;
	const canvas = page.locator("#game-canvas");
	const image = () => canvas.evaluate((c) => (c as HTMLCanvasElement).toDataURL());
	const original = await image();
	for (const scene of ["Plain paper", "Lagoon", "Starry night", "Meadow"]) {
		await page.getByTitle("Scenery").click();
		await page.getByRole("button", { name: scene, exact: true }).click();
		expect((await image()) === original).toBe(scene === "Meadow");
		expect(await inspect(page)).toEqual(paint);
		const { renderer } = await stats();
		expect(renderer.calls).toBe(before.calls);
		expect(renderer.geometries).toBeLessThanOrEqual(before.geometries);
		expect(renderer.textures).toBe(before.textures);
	}
	const frame = (await stats()).frame;
	await page.waitForTimeout(200);
	expect((await stats()).frame).toBe(frame);
	await page.getByText("Edit", { exact: true }).click();
	await expect(page.getByTitle("Scenery")).toHaveCount(0);
	expect(await inspect(page)).toEqual(paint);
});

test("gallery preserves the chosen view, playback restores it and Back returns to the draft", async ({ page }) => {
	await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__!.setState("complete"));
	const box = (await page.locator("canvas").boundingBox())!;
	await page.mouse.move(box.x + 100, box.y + 130);
	await page.mouse.down();
	await page.mouse.move(box.x + 157, box.y + 110, { steps: 8 });
	await page.mouse.up();
	await page.getByLabel("Light", { exact: true }).press("Home");
	const image = () => page.locator("canvas").evaluate((c) => (c as HTMLCanvasElement).toDataURL());
	await page.getByTitle("Scenery").click();
	await page.getByRole("button", { name: "Starry night" }).click();
	const selected = await image();
	await page.getByText("Save to gallery").click();
	const gallery = page.getByRole("dialog");
	await expect(gallery.getByText("Butterfly gardens")).toBeVisible();
	await page.reload();
	const a = (await state(page))[0]!;
	await page.mouse.click(a.x, a.y);
	const draft = await inspect(page);
	await page.getByTitle("Gallery", { exact: true }).click();
	await gallery.getByText("Butterfly gardens").click();
	await expect(page.getByLabel("Light", { exact: true })).toHaveValue("0");
	expect((await image()) === selected).toBe(true);
	await page.getByText("Share", { exact: true }).click();
	await page.getByText("Watch timelapse").click();
	await page.getByText("Stop timelapse").click();
	await expect(page.getByText("Stop timelapse")).toBeHidden();
	expect((await image()) === selected).toBe(true);
	await page.getByText("Back", { exact: true }).click();
	expect(await inspect(page)).toEqual(draft);
	await expect(page.getByText("1 / 15")).toBeVisible();
});

test("older pictures with no saved pose still open on plain paper", async ({ page }) => {
	await page.evaluate(() => {
		localStorage.setItem(
			"paperbloom.gallery",
			JSON.stringify([
				{
					id: "butterfly",
					title: "Old butterfly",
					image: document.querySelector("canvas")!.toDataURL(),
					version: 1,
					log: [{ tool: "Fill", color: "#ee527e", size: 18, lock: true, id: 1, points: [[100, 100, 1]], up: [1] }],
				},
			]),
		);
	});
	await page.reload();
	await page.getByTitle("Gallery", { exact: true }).click();
	await page.getByText("Old butterfly").click();
	await page.getByTitle("Scenery").click();
	await expect(page.getByRole("button", { name: "Plain paper" })).toHaveAttribute("aria-pressed", "true");
});

test("migrate a local gallery once and keep it separate from unfinished work", async ({ page }) => {
	await page.evaluate(() => {
		const log = [{ tool: "Fill", color: "#ee527e", size: 18, lock: true, id: 1, points: [[100, 100, 1]], up: [1] }];
		localStorage.setItem(
			"paperbloom.gallery",
			JSON.stringify([{ id: "pixel", title: "My old grid", image: document.querySelector("canvas")!.toDataURL(), version: 1, log }]),
		);
	});
	for (let i = 0; i < 2; i++) {
		await page.reload();
		await page.getByTitle("Gallery", { exact: true }).click();
		const item = page.getByText("My old grid");
		await expect(item).toHaveCount(1);
		expect(await page.evaluate(() => localStorage.getItem("paperbloom.gallery"))).toBeNull();
		await item.click();
		await expect(page.getByText("1 / 64")).toBeVisible();
		await page.getByText("Back", { exact: true }).click();
		await expect(page.getByText("0 / 64")).toBeVisible();
	}
});

test("long brush session survives snapshot eviction, a history branch and reload", async ({ page }) => {
	await page.getByTitle("Pages", { exact: true }).click();
	await page.getByRole("button", { name: "Blank canvas" }).click();
	await expect(page.getByTitle("Pencil", { exact: true })).toHaveAttribute("aria-pressed", "true");
	const canvas = page.locator("canvas");
	const box = (await canvas.boundingBox())!;
	for (let n = 0; n < 52; n++) {
		if (n % 10 === 0)
			await page.getByTitle(["Marker", "Pencil", "Watercolor", "Glitter", "Airbrush", "Eraser"][n / 10]!, { exact: true }).click();
		const y = box.y + (box.height * (n + 1)) / 54;
		await page.mouse.move(box.x + 12, y);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width - 16, y + 5);
		await page.mouse.up();
	}
	const before = await inspect(page);
	for (let n = 0; n < 6; n++) await page.getByTitle("Undo").click();
	for (let n = 0; n < 6; n++) await page.getByTitle("Redo").click();
	expect(await inspect(page)).toEqual(before);
	for (let n = 0; n < 6; n++) await page.getByTitle("Undo").click();
	await page.getByTitle("Glitter", { exact: true }).click();
	await canvas.click();
	await expect(page.getByTitle("Redo")).toBeDisabled();
	const after = await inspect(page);
	expect(after.hash).not.toEqual(before.hash);
	await page.reload();
	await page.locator("canvas").waitFor();
	expect(await inspect(page)).toEqual(after);
});

test("erasing elsewhere keeps sparse manual pops raised until their last mark is gone", async ({ page }) => {
	const center = (await state(page))[14]!;
	await page.getByTitle("Marker", { exact: true }).click();
	await page.mouse.click(center.x, center.y);
	await page.getByText("Pop it", { exact: true }).click();
	await page.getByTitle("Lock Lines").click();
	await page.getByTitle("Eraser", { exact: true }).click();
	await page.getByLabel("Size", { exact: true }).press("End");
	const corner = (await state(page))[2]!;
	await page.mouse.click(corner.x, corner.y);
	await expect(page.getByText("1 / 15")).toBeVisible();
	await page.mouse.click(center.x, center.y);
	await expect(page.getByText("0 / 15")).toBeVisible();
	await page.getByTitle("Undo").click();
	await expect(page.getByText("1 / 15")).toBeVisible();
});

test("all portrait tools and palette swatches fit without scrolling", async ({ page }) => {
	for (const [width, height] of [
		[320, 568],
		[390, 664],
		[430, 932],
	] as const) {
		await page.setViewportSize({ width, height });
		const size = await page
			.locator(".pb-tools,.pb-colors,.pb-swatches")
			.evaluateAll((nodes) => nodes.map((node) => [node.scrollWidth - node.clientWidth, node.scrollHeight - node.clientHeight]));
		expect(size).toEqual([
			[0, 0],
			[0, 0],
			[0, 0],
		]);
	}
});

test("dismissed photo never follows the next Creator request", async ({ page }) => {
	await page.getByTitle("Pages", { exact: true }).click();
	await page.getByText("AI Creator").click();
	const file = await page.locator("canvas").screenshot();
	await page.locator("input[type=file]").setInputFiles({ name: "drawing.png", buffer: file, mimeType: "image/png" });
	await expect(page.getByAltText("Selected for this page")).toBeVisible();
	await page.keyboard.press("Escape");
	await page.getByTitle("Pages", { exact: true }).click();
	await page.getByText("AI Creator").click();
	await expect(page.getByAltText("Selected for this page")).toHaveCount(0);
	await expect(page.getByText("Try demo")).toBeDisabled();
});

test("native sharing is opt-in, sends just the PNG and leaves the draft unchanged", async ({ page }) => {
	await page.evaluate(() => {
		Object.defineProperties(navigator, {
			canShare: { value: () => true },
			share: {
				value: async (data: ShareData) => {
					const f = data.files![0]!;
					document.body.dataset.shared = JSON.stringify([data.files?.length, f.type, f.size]);
				},
			},
		});
	});
	await page.locator("canvas").click();
	await page.keyboard.press("Control+z");
	await expect(page.getByTitle("Undo")).toBeDisabled();
	await page.keyboard.press("Control+Shift+z");
	const before = await inspect(page);
	await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__!.setState("complete"));
	await page.getByText("Share", { exact: true }).click();
	expect(await page.locator("body").getAttribute("data-shared")).toBeNull();
	await page.getByText("Share PNG").click();
	await expect(page.locator("body")).toHaveAttribute("data-shared", /image\/png/);
	const payload = JSON.parse((await page.locator("body").getAttribute("data-shared"))!);
	expect(payload[0]).toBe(1);
	expect(payload[2]).toBeGreaterThan(5000);
	await page.reload();
	await page.locator("canvas").waitFor();
	expect(await inspect(page)).toEqual(before);
});

test("the full shelf unlocks in sequence and every shape is reachable", async ({ page, isMobile }, info) => {
	test.setTimeout(180_000);
	await page.getByTitle("Studio settings").click();
	await page.getByLabel("Reduced motion").check();
	await page.getByTitle("Close").click();
	const dir = `artifacts/flow-${info.project.name}`;
	mkdirSync(dir, { recursive: true });
	const report = [];
	for (const sheet of pages.filter((p) => p.id !== "blank")) {
		await page.getByTitle("Pages", { exact: true }).click();
		await page.getByRole("dialog").getByText(sheet.title, { exact: true }).click();
		await expect(page.getByText(`0 / ${sheet.parts.length}`, { exact: true })).toBeVisible();
		const points = await state(page);
		expect(points).toHaveLength(sheet.parts.length);
		const colors = ["Peony", "Orchid", "Apricot", "Lagoon", "Iris", "Jade", "Honey"];
		for (const [i, point] of points.entries()) {
			await page.getByTitle(colors[i % colors.length]!, { exact: true }).click();
			if (isMobile) await page.touchscreen.tap(point.x, point.y);
			else await page.mouse.click(point.x, point.y);
		}
		const raised = await page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__!.score);
		expect(raised, sheet.title).toBe(sheet.parts.length);
		report.push({ page: sheet.id, raised });
		await page.getByText("Reveal", { exact: true }).click();
		await page.locator("canvas").screenshot({ path: `${dir}/${sheet.id}.png`, scale: "css" });
		await page.getByText("Save to gallery").click();
		await page.getByRole("dialog").getByText(sheet.title).waitFor();
		await page.getByTitle("Close").click();
	}
	writeFileSync(`${dir}/tour.json`, JSON.stringify(report));
});

test("local photo tracing makes playable pieces without retaining the source image", async ({ page, isMobile }, info) => {
	const writes: string[] = [];
	page.on("request", (r) => {
		if (r.method() === "POST") writes.push(r.url());
	});
	await page.getByTitle("Pages", { exact: true }).click();
	await page.getByText("AI Creator").click();
	const upload = page.locator("input[type=file]");
	const flat = await page.evaluate(() => document.createElement("canvas").toDataURL().split(",")[1]!);
	await upload.setInputFiles({ name: "blank.png", mimeType: "image/png", buffer: Buffer.from(flat, "base64") });
	await expect(page.getByText(/more contrast/)).toBeVisible();
	await upload.setInputFiles("../web/public/tiles/bloom-512.webp");
	const paths = page.getByRole("img", { name: "Outline preview" }).locator("path");
	await expect(paths.first()).toBeVisible();
	const simple = await paths.count();
	expect(simple).toBeGreaterThan(2);
	expect(simple).toBeLessThanOrEqual(20);
	await page.getByText("Detailed", { exact: true }).click();
	const n = await paths.count();
	expect(n).toBeGreaterThan(simple);
	expect(n).toBeLessThanOrEqual(38);
	const dir = `artifacts/flow-${info.project.name}`;
	await page.screenshot({ path: `${dir}/trace.png`, scale: "css" });
	await page.getByText("Use outline").click();
	await expect(page.getByText(`0 / ${n}`, { exact: true })).toBeVisible();
	const stored = await page.evaluate(() => localStorage.getItem("paperbloom.created")!);
	expect(stored).not.toContain("data:image");
	expect(JSON.parse(stored)[0].parts).toHaveLength(n);
	const points = await state(page);
	for (const [i, { x, y }] of points.entries()) {
		await page.getByTitle(["Peony", "Apricot", "Honey"][i % 3]!, { exact: true }).click();
		if (isMobile) await page.touchscreen.tap(x, y);
		else await page.mouse.click(x, y);
	}
	await expect(page.getByText("Reveal", { exact: true })).toBeVisible();
	await page.reload();
	await expect(page.getByText("Reveal", { exact: true })).toBeVisible();
	await page.getByText("Reveal", { exact: true }).click();
	await page.waitForTimeout(950);
	await page.screenshot({ path: `${dir}/trace-reveal.png`, scale: "css" });
	expect(writes).toEqual([]);
});

test("remix keeps the original and draft, saves the new palette, and supports gallery favorites", async ({ page }, info) => {
	const dir = `artifacts/flow-${info.project.name}`;
	const click = (label: string) => page.getByText(label, { exact: true }).click();
	const gallery = page.getByRole("dialog", { name: "Gallery" });
	const before = await page.evaluate(() => localStorage.getItem("paperbloom.butterfly"));
	await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__!.setState("complete"));
	const original = await inspect(page);
	await click("Save to gallery");
	await gallery.getByText("Butterfly gardens").click();
	await click("Remix");
	const sea = await inspect(page);
	expect(sea.hash).not.toBe(original.hash);
	expect(sea.total).toEqual(original.total);
	await click("Show original");
	expect(await inspect(page)).toEqual(original);
	await expect(page.getByText("Save copy")).toBeDisabled();
	await click("Show remix");
	expect(await inspect(page)).toEqual(sea);
	await page.getByTitle("Rotate colors").click();
	expect((await inspect(page)).hash).not.toEqual(sea.hash);
	await page.keyboard.press("Escape");
	expect(await inspect(page)).toEqual(original);
	await click("Remix");
	await page.getByTitle("Next palette").click();
	await page.getByTitle("Previous palette").click();
	expect(await inspect(page)).toEqual(sea);
	await page.getByLabel("Remix palette").selectOption({ label: "Polar night" });
	const changed = await inspect(page);
	await page.screenshot({ path: `${dir}/remix.png`, scale: "css" });
	await click("Save copy");
	const copy = "Butterfly gardens · Polar night";
	await gallery.getByTitle(`Rename ${copy}`).click();
	await gallery.getByLabel("Picture name").fill("Moon wings");
	await click("Save name");
	await gallery.getByTitle("Favorite Moon wings").click();
	await expect(gallery.getByTitle("Favorite Moon wings")).toHaveAttribute("aria-pressed", "true");
	await page.screenshot({ path: `${dir}/favorites.png`, scale: "css" });
	expect(await page.evaluate(() => localStorage.getItem("paperbloom.butterfly"))).toBe(before);
	await page.reload();
	await page.getByTitle("Gallery", { exact: true }).click();
	await click("Favorites");
	await expect(gallery.getByText("Butterfly gardens")).toHaveCount(0);
	await click("Moon wings");
	await expect(gallery).toBeHidden();
	await expect(page.locator(".pb-progress b")).toHaveText("Moon wings");
	expect(await inspect(page)).toEqual(changed);
	await page.getByTitle("Gallery", { exact: true }).click();
	await gallery.getByText("Butterfly gardens").click();
	await expect(gallery).toBeHidden();
	expect(await inspect(page)).toEqual(original);
	await click("Back");
	await expect(page.getByText("0 / 15")).toBeVisible();
});

test("a gradient and brush remix can be canceled without losing the blank canvas redo branch", async ({ page }) => {
	const click = (text: string) => page.getByText(text, { exact: true }).click();
	await page.getByTitle("Pages", { exact: true }).click();
	await page.getByRole("button", { name: "Blank canvas" }).click();
	await page.getByTitle("Gradient fill").click();
	const c = page.locator("canvas");
	await c.click();
	await page.getByTitle("Glitter", { exact: true }).click();
	await c.click();
	const before = await inspect(page);
	await page.getByTitle("Eraser", { exact: true }).click();
	await c.click();
	const erased = await inspect(page);
	await page.getByTitle("Undo").click();
	await click("Finish");
	await click("Remix");
	expect((await inspect(page)).hash).not.toBe(before.hash);
	await click("Cancel");
	expect(await inspect(page)).toEqual(before);
	await click("Edit");
	await page.getByTitle("Redo").click();
	expect(await inspect(page)).toEqual(erased);
	await page.reload();
	expect(await inspect(page)).toEqual(erased);
});

async function pattern(page: Page, label: string) {
	await page.getByTitle("Symmetry", { exact: true }).click();
	await page.getByRole("dialog").getByText(label, { exact: true }).click();
}

test("a single gesture draws each symmetry pattern and undo removes every copy", async ({ page, isMobile }) => {
	await page.getByTitle("Pages", { exact: true }).click();
	await page.getByRole("button", { name: "Blank canvas" }).click();
	await page.getByTitle("Marker", { exact: true }).click();
	const box = (await page.locator("canvas").boundingBox())!;
	const x = box.x + box.width * 0.604,
		y = box.y + box.height * 0.152;
	let base = 0;
	for (const [label, n] of [
		["Off", 1],
		["Left and right", 2],
		["Top and bottom", 2],
		["4 petals", 4],
		["6 petals", 6],
		["8 petals", 8],
		["Kaleidoscope", 12],
	] as const) {
		await pattern(page, label);
		if (isMobile) await page.touchscreen.tap(x, y);
		else await page.mouse.click(x, y);
		const { total } = await inspect(page);
		if (n === 1) base = total;
		expect(base).toBeGreaterThan(100);
		expect(Math.abs(total / base - n), label).toBeLessThan(0.2);
		await page.getByTitle("Undo").click();
		expect((await inspect(page)).total).toBe(0);
	}
	await page.getByTitle("Redo").click();
	const last = await inspect(page);
	await page.getByTitle("Eraser").click();
	await page.getByLabel("Size", { exact: true }).press("End");
	await page.mouse.click(x, y);
	expect((await inspect(page)).total).toBe(0);
	await page.getByTitle("Undo").click();
	expect(await inspect(page)).toEqual(last);
	await page.reload();
	expect(await inspect(page)).toEqual(last);
	await expect(page.locator(".pb-guides")).toBeVisible();
});

test("symmetric pencil respects the starting region, pressure and mid-stroke restore", async ({ page }) => {
	await page.getByTitle("Pencil", { exact: true }).click();
	await pattern(page, "Left and right");
	const [a, b] = await state(page);
	const client = await page.context().newCDPSession(page);
	const pen = (type: "mousePressed" | "mouseMoved" | "mouseReleased", point: { x: number; y: number }, force: number) =>
		client.send("Input.dispatchMouseEvent", {
			type,
			pointerType: "pen",
			button: "left",
			buttons: type === "mouseReleased" ? 0 : 1,
			...point,
			force,
		});
	await pen("mousePressed", a!, 0.2);
	const thin = await inspect(page);
	await pen("mouseReleased", a!, 0);
	await page.getByTitle("Undo").click();
	await pen("mousePressed", a!, 0.9);
	expect((await inspect(page)).total).toBeGreaterThan(thin.total * 5);
	await pen("mouseMoved", b!, 0.6);
	await page.waitForTimeout(80);
	const locked = await inspect(page);
	expect(locked.out).toBe(0);
	await page.reload();
	await pen("mouseReleased", b!, 0);
	await page.getByText("Pop it").waitFor();
	expect(await inspect(page)).toEqual(locked);
	await page.getByTitle("Lock Lines").click();
	await page.getByTitle("Pencil", { exact: true }).click();
	await page.mouse.click(a!.x, a!.y);
	expect((await inspect(page)).out).toBeGreaterThan(0);
});

test("kaleidoscope guides follow zoom, stay out of the artwork and survive replay", async ({ page }, info) => {
	await page.getByTitle("Pages", { exact: true }).click();
	await page.getByRole("button", { name: "Blank canvas" }).click();
	await pattern(page, "Kaleidoscope");
	const canvas = page.locator("canvas");
	const box = (await canvas.boundingBox())!;
	const move = (x: number, y: number) => page.mouse.move(box.x + (x * box.width) / 1000, box.y + (y * box.height) / 1000);
	for (const [color, x, y] of [
		["Peony", 535, 220],
		["Jade", 643, 131],
		["Honey", 536, 111],
	] as const) {
		await page.getByTitle(color, { exact: true }).click();
		await move(x, y);
		await page.mouse.down();
		for (let i = 1; i <= 25; i++) await move(x + 52 * Math.sin(i * 0.14), y + 7 * i);
		await page.mouse.up();
	}
	const dir = `artifacts/flow-${info.project.name}`;
	await page.screenshot({ path: `${dir}/kaleidoscope.png`, scale: "css" });
	const before = await inspect(page);
	const png = () => canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
	const initial = await png();
	await page.getByTitle("Zoom in").click();
	const guide = page.locator(".pb-guides");
	expect((await guide.boundingBox())!.width).toBeCloseTo((await canvas.boundingBox())!.width, 0);
	await page.getByTitle("Symmetry", { exact: true }).click();
	await page.getByLabel("Show guides").uncheck();
	await page.getByTitle("Close").click();
	await expect(guide).toHaveCount(0);
	expect((await png()) === initial).toBe(true);
	await page.reload();
	expect(await inspect(page)).toEqual(before);
	await expect(guide).toHaveCount(0);
	await page.getByText("Finish", { exact: true }).click();
	await page.getByText("Share", { exact: true }).click();
	await page.getByText("Watch timelapse").click();
	await expect(page.getByText("Stop timelapse")).toBeVisible();
	await expect(page.getByText("Stop timelapse")).toBeHidden();
	expect(await inspect(page)).toEqual(before);
});

test("pixel drags fill full rows, erase as one gesture and recover an interrupted diagonal", async ({ page, isMobile }) => {
	await page.getByTitle("Pages", { exact: true }).click();
	await page.getByRole("button", { name: "Pixel art" }).click();
	await page.getByText("0 / 64").waitFor();
	const box = (await page.locator("canvas").boundingBox())!;
	const xy = (col: number, row: number) => ({ x: box.x + box.width * (0.115 + 0.11 * col), y: box.y + box.height * (0.115 + 0.11 * row) });
	const client = await page.context().newCDPSession(page);
	const row = async () => {
		const a = xy(0, 0),
			b = xy(7, 0);
		if (isMobile) {
			await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [a] });
			await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [b] });
			await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [a] });
			await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
		} else {
			await page.mouse.move(a.x, a.y);
			await page.mouse.down();
			await page.mouse.move(b.x, b.y);
			await page.mouse.move(a.x, a.y);
			await page.mouse.up();
		}
	};
	const log = () => page.evaluate(() => JSON.parse(localStorage.getItem("paperbloom.pixel")!).log);
	await row();
	await expect(page.getByText("8 / 64")).toBeVisible();
	expect(await log()).toHaveLength(1);
	expect((await log())[0].cells).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
	const painted = await inspect(page);
	await page.getByTitle("Eraser", { exact: true }).click();
	await row();
	expect((await inspect(page)).total).toBe(0);
	await expect(page.getByText("0 / 64")).toBeVisible();
	await page.getByTitle("Undo").click();
	expect(await inspect(page)).toEqual(painted);
	await page.getByTitle("Undo").click();
	expect((await inspect(page)).total).toBe(0);
	await page.getByTitle("Redo").click();
	expect(await inspect(page)).toEqual(painted);
	await page.getByTitle("Fill", { exact: true }).click();
	const a = xy(0, 0),
		b = xy(7, 7);
	await page.mouse.move(a.x, a.y);
	await page.mouse.down();
	await page.mouse.move(b.x, b.y);
	await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("paperbloom.pixel.draft") ?? "{}").cells?.length)).toBe(8);
	const draft = await inspect(page);
	await page.reload();
	await page.mouse.up();
	await expect(page.getByText("15 / 64")).toBeVisible();
	expect((await log())[1].cells).toEqual([1, 10, 19, 28, 37, 46, 55, 64]);
	expect(await inspect(page)).toEqual(draft);
	await page.getByTitle("Undo").click();
	expect(await inspect(page)).toEqual(painted);
	await page.getByTitle("Studio settings").click();
	await page.getByLabel("Erase whole blocks").uncheck();
	await page.getByTitle("Close").click();
	await page.getByTitle("Eraser", { exact: true }).click();
	await page.getByLabel("Size", { exact: true }).press("Home");
	await page.mouse.click(a.x, a.y);
	const partial = await inspect(page);
	expect(partial.total).toBeLessThan(painted.total);
	expect(partial.total).toBeGreaterThan(painted.total * 0.98);
});

test("voxel height changes the reveal and survives timelapse, gallery and refresh", async ({ page }, info) => {
	const title = (t: string) => page.getByTitle(t, { exact: true }).click();
	const click = (t: string) => page.getByText(t, { exact: true }).click();
	await title("Pages");
	await click("Pixel art");
	await page.getByText("0 / 64").waitFor();
	const box = (await page.locator("canvas").boundingBox())!;
	const go = (x: number, y: number) => page.mouse.move(box.x + (0.115 + 0.11 * x) * box.width, box.y + (0.115 + 0.11 * y) * box.height);
	const drag = async (x: number, y: number, X: number, Y: number) => {
		await go(x, y);
		await page.mouse.down();
		await go(X, Y);
		await page.mouse.up();
	};
	const image = () => page.locator("canvas").evaluate((el) => (el as HTMLCanvasElement).toDataURL());
	const dir = `artifacts/flow-${info.project.name}`;
	await title("Block height");
	await page.screenshot({ path: `${dir}/block-heights.png`, scale: "css" });
	await click("Low");
	await title("Jade");
	await drag(0, 7, 7, 7);
	await drag(3, 6, 3, 4);
	await drag(4, 6, 5, 5);
	await title("Block height");
	await click("Medium");
	await title("Peony");
	await drag(2, 0, 4, 0);
	await drag(1, 1, 5, 1);
	await drag(0, 2, 6, 2);
	await drag(1, 3, 5, 3);
	await drag(2, 4, 4, 4);
	await title("Honey");
	const center = async () => {
		await drag(2, 2, 4, 2);
		await drag(3, 1, 3, 3);
	};
	await center();
	await click("Reveal");
	const flat = await image();
	await click("Edit");
	const paint = await inspect(page);
	await title("Block height");
	await click("High");
	await center();
	expect(await inspect(page)).toEqual(paint);
	await page.waitForTimeout(850);
	await page.screenshot({ path: `${dir}/block-paint.png`, scale: "css" });
	await click("Reveal");
	const high = await image();
	expect(high === flat).toBe(false);
	await page.screenshot({ path: `${dir}/block-reveal.png`, scale: "css" });
	await click("Share");
	await click("Watch timelapse");
	await expect(page.getByText("Stop timelapse")).toBeVisible();
	await expect(page.getByText("Stop timelapse")).toBeHidden({ timeout: 10000 });
	expect((await image()) === high).toBe(true);
	await click("Save to gallery");
	await page.getByRole("dialog").getByText("Pixel art").waitFor();
	await page.reload();
	await expect(page.getByTitle("Block height")).toContainText("High");
	await title("Gallery");
	await page.getByRole("dialog").getByText("Pixel art").click();
	await expect(page.getByRole("dialog")).toBeHidden();
	expect((await image()) === high).toBe(true);
});

test("each book starts open and a daily ocean drawing can be resumed after rollover", async ({ page, isMobile }, info) => {
	const picker = page.getByRole("dialog", { name: "Pages" });
	const open = () => page.getByTitle("Pages", { exact: true }).click();
	const tile = (name: string) => picker.getByRole("button", { name: new RegExp(name) });
	const dateFor = (id: string) => {
		const period = illustrations.length;
		const base = Math.floor(Date.UTC(2026, 11, 1) / 86400000);
		const index = illustrations.findIndex((p) => p.id === id);
		return (base + ((index - (base % period) + period) % period)) * 86400000 + 12 * 3600000;
	};
	await page.clock.setFixedTime(dateFor("butterfly"));
	await open();
	await expect(tile("Butterfly gardens")).toBeEnabled();
	await expect(tile("Reef explorer")).toBeEnabled();
	await expect(tile("Jellyfish ballet")).toBeDisabled();
	await expect(tile("Whale song")).toBeDisabled();
	await expect(picker.getByText("Page of the day")).toHaveCount(1);
	await page.getByTitle("Close").click();
	await page.clock.setFixedTime(dateFor("jellyfish"));
	await open();
	await expect(tile("Jellyfish ballet")).toBeEnabled();
	await expect(tile("Jellyfish ballet")).toContainText("Page of the day");
	await page.screenshot({ path: `artifacts/flow-${info.project.name}/book-picker.png`, scale: "css" });
	await tile("Jellyfish ballet").click();
	await expect(page.getByText("0 / 20")).toBeVisible();
	const a = (await state(page))[0]!;
	if (isMobile) await page.touchscreen.tap(a.x, a.y);
	else await page.mouse.click(a.x, a.y);
	const draft = await inspect(page);
	expect(draft.total).toBeGreaterThan(0);
	await open();
	await tile("Butterfly gardens").click();
	await page.clock.setFixedTime(dateFor("whale"));
	await page.reload();
	await open();
	await expect(tile("Whale song")).toContainText("Page of the day");
	await expect(tile("Jellyfish ballet")).toBeEnabled();
	await tile("Jellyfish ballet").click();
	await expect(page.getByText("1 / 20")).toBeVisible();
	expect(await inspect(page)).toEqual(draft);
});

test("timelapse pauses, resumes and stops without changing the artwork", async ({ page }, info) => {
	await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__!.setState("complete"));
	const before = await inspect(page);
	const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
	await click("Share");
	await click("0.5×");
	await click("Watch timelapse");
	const progress = page.getByRole("progressbar", { name: "Timelapse progress" });
	const position = () => progress.evaluate((el: HTMLProgressElement) => el.value);
	await expect.poll(position).toBeGreaterThan(0);
	await click("Pause");
	const at = await position();
	await expect(page.locator(".pb-foot")).toBeHidden();
	await page.waitForTimeout(220);
	expect(await position()).toBe(at);
	await page.screenshot({ path: `artifacts/flow-${info.project.name}/pause.png`, scale: "css" });
	await click("Resume");
	await expect.poll(position).toBeGreaterThan(at);
	await click("Pause");
	await click("Stop timelapse");
	await expect(progress).toBeHidden();
	expect(await inspect(page)).toEqual(before);
	await click("Share");
	await click("2×");
	await click("Watch timelapse");
	await expect(progress).toBeVisible();
	await expect(progress).toBeHidden({ timeout: 9000 });
	expect(await inspect(page)).toEqual(before);
});

test("a recorder error discards partial video and returns to PNG export", async ({ page }) => {
	await page.evaluate(() => {
		window.__THREE_GAME_TEST_HOOKS__!.setState("complete");
		Object.defineProperty(window, "MediaRecorder", {
			value: class {
				static isTypeSupported() {
					return true;
				}
				state = "recording";
				onerror?: () => void;
				ondataavailable?: (e: { data: Blob }) => void;
				start() {
					this.ondataavailable?.({ data: new Blob(["incomplete"]) });
					setTimeout(() => this.onerror?.(), 80);
				}
			},
		});
	});
	const before = await inspect(page);
	const downloads: string[] = [];
	page.on("download", (d) => downloads.push(d.suggestedFilename()));
	await page.getByText("Share", { exact: true }).click();
	await page.getByText("Export video").click();
	await expect(page.getByText(/Video export is unavailable/)).toBeVisible();
	expect(await inspect(page)).toEqual(before);
	await page.getByText("Download PNG").click();
	await expect.poll(() => downloads).toEqual(["Paperbloom.png"]);
});

test("Creator samples open offline without AI", async ({ page, context }) => {
	await context.setOffline(true);
	for (const [name, count] of [
		["Sunny sunflower", 13],
		["Splashing whale", 14],
	] as const) {
		await page.getByTitle("Pages", { exact: true }).click();
		await page.getByText("AI Creator").click();
		await page.getByRole("button", { name }).click();
		await expect(page.getByText("0 / " + count, { exact: true })).toBeVisible();
		expect(await state(page)).toHaveLength(count);
	}
});

test("filter collections and open today's page from any shelf", async ({ page }) => {
	const open = () => page.getByTitle("Pages", { exact: true }).click();
	const picker = page.getByRole("dialog", { name: "Pages" });
	await open();
	const today = await picker.getByText("Page of the day").locator("..").locator("span").innerText();
	const select = picker.getByLabel("Collection", { exact: true });
	for (const title of ["Woodland wonders", "Sky explorers", "Sweet treats", "Enchanted valley", "Blooming patterns"]) {
		await select.selectOption(title);
		await expect(picker.locator(".pb-book")).toHaveCount(1);
		const cards = picker.locator(".pb-grid button");
		await expect(cards).toHaveCount(4);
		await expect(cards.first()).toBeEnabled();
		await expect(cards.first()).toBeInViewport();
		expect(await picker.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
	}
	await picker.getByRole("button", { name: "Today", exact: true }).click();
	await expect(page.getByText(today, { exact: true })).toBeVisible();
});
test("Reveal unfolds once, respects reduced motion and settles before sharing", async ({ page }, info) => {
	const dir = `artifacts/unfold-${info.project.name}`;
	mkdirSync(dir, { recursive: true });
	await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__!.setState("complete"));
	const image = () => page.locator("canvas").evaluate((c) => (c as HTMLCanvasElement).toDataURL());
	const frame = () => page.evaluate(() => window.__THREE_GAME_DIAGNOSTICS__!.frame);
	const settled = await image();
	const paint = await inspect(page);
	const click = (name: string) => page.getByText(name, { exact: true }).click();
	await click("Edit");
	await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
	await page.clock.pauseAt(new Date("2026-01-01T00:00:02Z"));
	await click("Reveal");
	const first = await image();
	await page.clock.fastForward(400);
	const middle = await image();
	expect(middle === first).toBe(false);
	expect(middle === settled).toBe(false);
	await page.screenshot({ path: `${dir}/lifting.png`, scale: "css" });
	await page.clock.fastForward(550);
	expect((await image()) === settled).toBe(true);
	const done = await frame();
	await page.clock.fastForward(500);
	expect(await frame()).toBe(done);
	await click("Edit");
	await click("Reveal");
	await page.clock.fastForward(150);
	await click("Share");
	expect((await image()) === settled).toBe(true);
	await page.getByTitle("Close").click();
	await click("Edit");
	await page.evaluate(() => window.__THREE_GAME_TEST_HOOKS__!.setReducedMotion(true));
	await click("Reveal");
	expect((await image()) === settled).toBe(true);
	const still = await frame();
	await page.clock.fastForward(1000);
	expect(await frame()).toBe(still);
	expect(await inspect(page)).toEqual(paint);
});
