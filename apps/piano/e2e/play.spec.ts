import { expect, test } from "@playwright/test";
import { lessons, letters, pitch } from "../src/lessons.ts";
import { beatMap } from "../src/rhythm.ts";
import { songs } from "../src/songbook.ts";

test("listen, correct a slip, retry, finish every study and improvise", async ({ page }, info) => {
	test.setTimeout(150000);
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await page.goto("/");
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	async function note(i: number) {
		if (info.project.name === "desktop") return page.keyboard.press("Key" + letters[i]);
		const key = button(pitch(i));
		const box = await key.boundingBox();
		if (!box) throw Error("No key");
		await key.tap({ position: { x: box.width / 2, y: box.height * 0.79 } });
	}
	await button("Listen").click();
	await expect(button("Stop")).toBeVisible();
	await button("Stop").click();
	await note(2);
	await expect(page.getByText("That was D4. Try C4.")).toBeVisible();
	await button("Restart").click();
	for (const [i, lesson] of lessons.entries()) {
		await expect(page.getByRole("heading", { name: lesson.title })).toBeVisible();
		const map = beatMap(lesson.line.length, lesson.beats);
		for (const [step, key] of lesson.line.entries()) {
			if (lesson.chords) {
				const keys = lesson.chords[step]!;
				if (info.project.name === "desktop") {
					for (const n of keys) await page.keyboard.down("Key" + letters[n]);
					for (const n of keys) await page.keyboard.up("Key" + letters[n]);
				} else {
					if (i === 10 && !step) await button("One finger").click();
					for (const n of keys) await note(n);
				}
			} else if (map.lengths[step]! > 1) {
				await page.keyboard.down("Key" + letters[key]);
				await expect(page.locator("progress").first()).toHaveAttribute("value", String(step + 1));
				await page.keyboard.up("Key" + letters[key]);
			} else {
				await note(key);
				if (map.rests.includes(map.starts[step]! + 1))
					await expect(page.locator("progress").first()).toHaveAttribute("value", String(step + 1));
			}
		}
		await expect(page.getByText(/100% accuracy/)).toBeVisible();
		if (!i) {
			await button("Try again").click();
			for (const key of lesson.line) await note(key);
		}
		await button(i + 1 === lessons.length ? "Free play" : "Next lesson")
			.last()
			.click();
	}
	await note(1);
	await button("Back to lesson").click();
	await page.reload();
	await button("Lessons").click();
	await expect(page.getByText("100% best")).toHaveCount(lessons.length);
	expect(errors).toEqual([]);
});

test("MIDI observes note range, note-off, velocity and a sounding middle C", async ({ page }, info) => {
	test.skip(info.project.name !== "desktop", "Web MIDI test double in Chromium");
	await page.addInitScript(() => {
		const port = new EventTarget();
		const access = Object.assign(new EventTarget(), { inputs: new Map([["keyboard", port]]) });
		Object.defineProperty(navigator, "requestMIDIAccess", { value: async () => access });
		window.addEventListener("note", (e) =>
			port.dispatchEvent(Object.assign(new Event("midimessage"), { data: (e as CustomEvent).detail })),
		);
		const Base = window.AudioContext;
		window.AudioContext = class extends Base {
			override createGain() {
				const gain = super.createGain();
				const analyser = this.createAnalyser();
				analyser.fftSize = 4096;
				if (!document.body.dataset.probing) {
					document.body.dataset.probing = "1";
					gain.connect(analyser);
				}
				window.addEventListener("sample", () => {
					const bins = new Float32Array(analyser.frequencyBinCount);
					analyser.getFloatFrequencyData(bins);
					if (Math.max(...bins) > -60) {
						document.body.dataset.peak = String((bins.indexOf(Math.max(...bins)) * this.sampleRate) / analyser.fftSize);
					}
				});
				return gain;
			}
		};
	});
	await page.goto("/");
	await page.getByRole("button", { name: "Settings" }).click();
	await page.getByText("Connect MIDI keyboard").click();
	await expect(page.getByText(/Connected/)).toBeVisible();
	await page.getByRole("button", { name: "Close" }).click();
	const send = (...detail: number[]) => page.evaluate((detail) => window.dispatchEvent(new CustomEvent("note", { detail })), detail);
	await send(144, 49, 100);
	await send(144, 60, 0);
	await expect(page.locator("progress")).toHaveAttribute("value", "0");
	await send(144, 60, 90);
	await expect(page.locator("progress")).toHaveAttribute("value", "1");
	await expect
		.poll(() =>
			page.evaluate(() => {
				window.dispatchEvent(new Event("sample"));
				return Math.abs(Number(document.body.dataset.peak) - 261.63);
			}),
		)
		.toBeLessThan(8);
	await send(128, 60, 0);
	await expect(page.locator("[data-held=true]")).toHaveCount(0);
	await page.getByRole("button", { name: "Lessons", exact: true }).click();
	await page.getByRole("button", { name: /Three reflections/ }).click();
	await send(144, 62, 90);
	await send(144, 60, 90);
	await send(144, 64, 90);
	await send(144, 67, 90);
	await expect(page.getByText("Lift D4")).toBeVisible();
	await expect(page.locator("progress")).toHaveAttribute("value", "0");
	for (const n of [62, 60, 64, 67]) await send(128, n, 0);
	await page.evaluate(() => {
		for (const n of [67, 60, 64]) window.dispatchEvent(new CustomEvent("note", { detail: [144, n, 90] }));
	});
	await expect(page.locator("progress")).toHaveAttribute("value", "1");
	await page.getByRole("button", { name: "Free play", exact: true }).click();
	await send(176, 64, 127);
	for (const key of [60, 64, 69]) {
		await send(144, key, 90);
		await send(128, key, 0);
	}
	await expect(page.locator("h2")).toHaveText("A minor");
	await send(176, 64, 0);
	await expect(page.locator("[data-sustained=true]")).toHaveCount(0);
	await send(176, 64, 127);
	await send(144, 67, 120);
	await send(144, 67, 0);
	await send(176, 123, 0);
	await expect(page.getByRole("button", { name: "Sustain" })).toHaveAttribute("aria-pressed", "false");
});

test("the playhead stays fixed, a selected section repeats without rewards", async ({ page }) => {
	await page.goto("/");
	const cue = page.locator(".pd-playhead");
	const pos = await cue.boundingBox();
	await page.keyboard.press("s");
	await expect(page.locator(".pd-quarter[data-now=true]")).toHaveAttribute("data-index", "0");
	await page.keyboard.press("a");
	await expect(page.locator(".pd-quarter[data-now=true]")).toHaveAttribute("data-index", "1");
	await expect
		.poll(async () => {
			const b = await page.locator(".pd-quarter[data-now=true] ellipse").boundingBox();
			return Math.abs(b!.x + b!.width / 2 - pos!.x - pos!.width / 2);
		})
		.toBeLessThan(1);
	await page.getByText("Follow", { exact: true }).click();
	await page.getByLabel("Tempo").selectOption("120");
	await page.getByLabel("Finger hints").selectOption("Both hands");
	await page.getByRole("button", { name: /^Practice Loop/ }).click();
	await page.getByLabel("First note").selectOption("2");
	await page.getByLabel("Last note").selectOption("3");
	await page.getByText("Play section").click();
	await expect(page.locator(".pd-quarter")).toHaveCount(2);
	await page.getByText("Listen", { exact: true }).click();
	await expect(page.getByText("Listen", { exact: true })).toBeVisible();
	await page.keyboard.press("s");
	await page.keyboard.press("d");
	await expect(page.getByText(/Practice · 1/)).toBeVisible();
	expect(await page.evaluate(() => localStorage.getItem("piano.preview"))).toBeNull();
});
test("the path saves preferences and targets missed pitches", async ({ page }) => {
	await page.goto("/");
	await page.getByText("My path", { exact: true }).click();
	await page.getByLabel("Experience").selectOption("2");
	await page.getByRole("combobox", { name: "Goal" }).selectOption("1");
	await page.getByLabel("Daily time").selectOption("5");
	await page.getByRole("button", { name: /Learn Glass lake/ }).click();
	await expect(page.getByRole("heading", { name: "Glass lake" })).toBeVisible();
	for (const key of "sssadgdgkgda") await page.keyboard.press(key);
	await expect(page.getByText("Lesson complete", { exact: true })).toBeVisible();
	await page.reload();
	await page.getByText("My path", { exact: true }).click();
	await expect(page.getByLabel("Daily time")).toHaveValue("5");
	await expect(page.getByText(/Review C4/)).toBeVisible();
	await expect(page.getByRole("button", { name: /Learn Glass lake/ })).toBeVisible();
});
test("rhythm scrolls without input, stops cleanly and grades real presses", async ({ page }) => {
	await page.goto("/");
	await page.getByText("Follow", { exact: true }).click();
	await page.getByLabel("Tempo").selectOption("120");
	await page.getByRole("button", { name: /^Rhythm Play/ }).click();
	await page.getByText("Start rhythm").click();
	await expect(page.locator("progress")).toHaveAttribute("value", "1");
	await page.getByLabel("Stop rhythm").click();
	await page.getByLabel("Restart").click();
	await page.getByText("Start rhythm").click();
	for (const [i, key] of [..."asdsa"].entries()) {
		await page.waitForFunction(
			(i) => {
				const note = document.querySelectorAll(".pd-quarter ellipse")[i]?.getBoundingClientRect();
				const head = document.querySelector(".pd-playhead")?.getBoundingClientRect();
				if (!note || !head) return false;
				return Math.abs(note.x + note.width / 2 - head.x - head.width / 2) < 6;
			},
			i,
			{ timeout: 4000 },
		);
		await page.keyboard.press(key);
	}
	await expect(page.getByText(/100% accuracy/)).toBeVisible();
	await expect(page.locator(".pd-timing-keys button")).toHaveCount(5);
	await page.getByRole("button", { name: /Step 5, C4/ }).click();
	await page.getByRole("button", { name: "Loop steps 3–5" }).click();
	await expect(page.locator(".pd-quarter")).toHaveCount(3);
	for (const key of "dsa") await page.keyboard.press(key);
	await expect(page.getByRole("button", { name: /Practice · 1/ })).toBeVisible();
});

test("placement waits, offers a level and builds a focused review without lesson rewards", async ({ page }) => {
	await page.goto("/");
	const button = (name: RegExp) => page.getByRole("button", { name });
	await button(/^My path$/).click();
	await button(/^Find my level/).click();
	await expect(page.locator("[data-lit=true]")).toHaveCount(0);
	for (const key of "asd") await page.keyboard.press(key);
	await expect(page.locator(".pd-quarter text")).toHaveCount(0);
	await page.keyboard.press("g");
	await expect(page.getByText(/F is in the first space/)).toBeVisible();
	await expect(button(/^F4$/)).toHaveAttribute("data-lit", "true");
	for (const key of "fghkjt") await page.keyboard.press(key);
	await expect(page.getByText("8 of 9 notes right on the first try")).toBeVisible();
	await button(/^Use this level/).click();
	await button(/^Review Focus on F4/).click();
	await expect(page.getByRole("heading", { name: "Focus on F4" })).toBeVisible();
	// E and G surround the missed F in Up the hill.
	for (const key of "dfgfdf") await page.keyboard.press(key);
	await expect(page.getByText("Review complete")).toBeVisible();
	expect(await page.evaluate(() => localStorage.getItem("piano.preview"))).toBeNull();
	const profile = await page.evaluate(() => JSON.parse(localStorage.getItem("piano.preview.path")!));
	expect(profile.weak[5]).toBe(0);
	expect(profile.seconds[1]).toBeGreaterThan(0);
	await button(/^Continue · Review/).click();
	await expect(page.getByText("Focus on F4")).toHaveCount(0);
});

test("long notes require holding, rests require silence and Listen models both", async ({ page }) => {
	await page.goto("/");
	const pick = async (title: string) => {
		await page.getByRole("button", { name: "Lessons", exact: true }).click();
		await page.getByRole("button", { name: new RegExp(title) }).click();
	};
	await page.getByRole("button", { name: "Settings" }).click();
	await page.getByLabel("Tempo").selectOption("120");
	await page.getByLabel("Close").click();
	await pick("Long shadows");
	await expect(page.locator("[data-length='2']")).toHaveCount(2);
	await page.keyboard.press("a");
	await expect(page.getByText(/Too short/)).toBeVisible();
	await expect(page.locator("progress")).toHaveAttribute("value", "0");
	const key = await page.getByRole("button", { name: "C4", exact: true }).boundingBox();
	await page.mouse.move(key!.x + key!.width / 2, key!.y + key!.height * 0.8);
	await page.mouse.down();
	await expect(page.locator(".pd-duration")).toBeVisible();
	await expect(page.locator("progress")).toHaveAttribute("value", "1");
	await page.mouse.up();
	await pick("Quiet steps");
	await expect(page.locator(".pd-rest")).toHaveCount(2);
	await page.getByRole("button", { name: "Listen", exact: true }).click();
	// Sample every animation frame. At 120 BPM a rest can fit between assertion retries.
	await page.waitForFunction(() => document.querySelector(".pd-rest[data-now=true]") !== null);
	await expect(page.locator("[data-held=true]")).toHaveCount(0);
	await page.getByRole("button", { name: "Stop", exact: true }).click();
	await page.keyboard.press("a");
	await page.keyboard.down("s");
	await page.waitForFunction(() => document.querySelector(".pd-instruction")?.textContent === "Rest · hands up");
	await page.waitForFunction(() => document.querySelector(".pd-instruction")?.textContent === "Lift for the rest");
	await page.keyboard.up("s");
	await expect(page.getByText(/Try again. Lift/)).toBeVisible();
	await expect(page.locator("progress")).toHaveAttribute("value", "1");
	await pick("Still water");
	await expect(page.locator("[data-length='4']")).toHaveCount(2);
});

test("stacked notes require overlap, and one finger remembers released keys", async ({ page }) => {
	await page.goto("/");
	await page.getByRole("button", { name: "Lessons", exact: true }).click();
	await page.getByRole("button", { name: /Three reflections/ }).click();
	const progress = page.getByRole("progressbar", { name: "Chords played" });
	await expect(page.locator("[data-lit=true]")).toHaveCount(3);
	await page.keyboard.press("a");
	await page.keyboard.down("d");
	await page.keyboard.down("g");
	await expect(page.getByText("Add C4")).toBeVisible();
	await expect(page.locator("[data-collected=true]")).toHaveCount(2);
	await page.keyboard.press("s");
	await expect(page.getByText(/D4 is outside/)).toBeVisible();
	await expect(progress).toHaveAttribute("value", "0");
	await page.keyboard.press("a");
	await page.keyboard.up("d");
	await page.keyboard.up("g");
	await expect(progress).toHaveAttribute("value", "1");
	await page.getByRole("button", { name: "One finger" }).click();
	for (const k of ["s", "s", "f", "h"]) await page.keyboard.press(k);
	await expect(progress).toHaveAttribute("value", "2");
	await page.getByRole("button", { name: "Listen", exact: true }).click();
	await expect(page.locator("[data-held=true]")).toHaveCount(3);
});

test("practice either hand with a partner, then rejoin the same pair without a reward", async ({ page }) => {
	await page.addInitScript(() => {
		const Base = window.AudioContext;
		window.AudioContext = class extends Base {
			override createOscillator() {
				const osc = super.createOscillator();
				const start = osc.start.bind(osc);
				osc.start = (when) => {
					document.body.dataset.tones = (document.body.dataset.tones ?? "") + Math.round(osc.frequency.value) + ",";
					start(when);
				};
				return osc;
			}
		};
	});
	await page.goto("/");
	const button = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
	await button("Lessons").click();
	await button(/Side by side/).click();
	await button("Follow").click();
	await button("Right hand").click();
	await expect(page.locator("[data-lit=true]")).toHaveAttribute("aria-label", "G4");
	await page.keyboard.press("a");
	await expect(page.locator(".pd-progress")).toHaveText("0 / 8");
	await page.evaluate(() => {
		document.body.dataset.tones = "";
	});
	await page.keyboard.press("g");
	await expect(page.locator(".pd-progress")).toHaveText("1 / 8");
	const tones = await page.locator("body").getAttribute("data-tones");
	expect(tones?.split(",")).toEqual(expect.arrayContaining(["392", "262"]));
	await button(/Right · 0/).click();
	await page.getByLabel("First pair").selectOption("2");
	await page.getByLabel("Last pair").selectOption("2");
	await button("Left hand").click();
	await expect(page.locator("[data-lit=true]")).toHaveAttribute("aria-label", "D4");
	await page.keyboard.press("s");
	await button(/Left · 1/).click();
	await button("Both hands").click();
	await expect(page.locator("[data-lit=true]")).toHaveCount(2);
	await page.keyboard.down("s");
	await page.keyboard.press("h");
	await page.keyboard.up("s");
	await expect(button(/Practice · 1/)).toBeVisible();
	expect(await page.evaluate(() => localStorage.getItem("piano.preview"))).toBeNull();
});

test("resume keeps each lesson's attempts across free play and reload, then clears on completion or restart", async ({ page }) => {
	await page.goto("/");
	const button = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
	await expect(button("C4")).toBeVisible();
	await page.keyboard.press("s");
	await page.keyboard.press("a");
	await button("Free play").click();
	await page.keyboard.press("g");
	await button("Back to lesson").click();
	await expect(page.locator(".pd-progress")).toHaveText("1 / 5");
	await button("Lessons").click();
	await button(/Skipping stones/).click();
	await page.keyboard.press("a");
	await page.keyboard.press("d");
	await page.reload();
	await expect(page.locator(".pd-progress")).toHaveText("2 / 7");
	await expect(page.locator("[data-lit=true]")).toHaveAttribute("aria-label", "D4");
	await button("My path").click();
	await button(/Resume Skipping stones/).click();
	await button("Lessons").click();
	await button(/First light.*Resume/).click();
	for (const n of "sdsa") await page.keyboard.press(n);
	await expect(page.getByText(/83% accuracy/)).toBeVisible();
	await page.reload();
	await expect(page.locator(".pd-progress")).toHaveText("2 / 7");
	await button("Restart").click();
	await page.reload();
	await expect(page.locator(".pd-progress")).toHaveText("0 / 5");
	expect(await page.evaluate(() => localStorage.getItem("piano.preview.bookmarks"))).toBeNull();
});

test("a practice loop restores the right hand and range without credit or held keys", async ({ page }) => {
	await page.goto("/");
	const button = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
	await button("Lessons").click();
	await button(/Side by side/).click();
	await button("Follow").click();
	await button("Right hand").click();
	await button(/Right · 0/).click();
	await page.getByLabel("First pair").selectOption("2");
	await page.getByLabel("Last pair").selectOption("3");
	await button("Play section").click();
	for (const n of "hjh") await page.keyboard.press(n);
	await expect(button(/Right · 1/)).toBeVisible();
	await page.reload();
	await expect(button(/Right · 1/)).toBeVisible();
	await expect(page.locator(".pd-progress")).toHaveText("1 / 2");
	await expect(page.locator("[data-lit=true]")).toHaveAttribute("aria-label", "B4");
	await expect(page.locator("[data-held=true]")).toHaveCount(0);
	await page.keyboard.press("j");
	await expect(button(/Right · 2/)).toBeVisible();
	expect(await page.evaluate(() => localStorage.getItem("piano.preview"))).toBeNull();
});

test("a difficult rhythm suggests a slower retry without changing speed until accepted", async ({ page }) => {
	await page.goto("/");
	const click = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).click();
	await click("Follow");
	await page.getByLabel("Tempo").selectOption("120");
	await click(/^Rhythm Play/);
	await click("Start rhythm");
	await expect(page.locator(".pd-timing-keys [data-mark=Missed]")).toHaveCount(5, { timeout: 10000 });
	const speed = () => page.evaluate(() => JSON.parse(localStorage.getItem("piano.preview.path")!).tempo);
	expect(await speed()).toBe(120);
	await click("Retry at 100 BPM");
	await expect(page.getByRole("button", { name: "Rhythm · 100" })).toBeVisible();
	await expect(page.getByText("Start rhythm")).toBeVisible();
	expect(await speed()).toBe(100);
	expect(await page.evaluate(() => localStorage.getItem("piano.preview"))).toBeNull();
});

test("songbook sections resume and lead to a full performance with separate scores", async ({ page }) => {
	await page.goto("/");
	const click = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).click();
	const play = async (line: number[]) => {
		for (const n of line) await page.keyboard.press("Key" + letters[n]);
	};
	await click("Songs");
	await click(/Driftwood/);
	await expect(page.getByLabel("Accompaniment")).toBeChecked();
	await click(/Push off/);
	const song = songs[0]!;
	await play(song.line.slice(0, 3));
	await page.reload();
	await expect(page.locator(".pd-progress")).toHaveText("3 / 8");
	await play(song.line.slice(3, 8));
	await click("Next section");
	await play(song.line.slice(8, 16));
	await click("Next section");
	await play(song.line.slice(16));
	await click("Play whole song");
	await expect(page.locator(".pd-progress")).toHaveText("0 / 24");
	await play(song.line);
	await expect(page.getByRole("heading", { name: "Song complete" })).toBeVisible();
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem("piano.preview.songs")!)[0])).toEqual([100, 100, 100, 100]);
	expect(await page.evaluate(() => localStorage.getItem("piano.preview"))).toBeNull();
	await click("All songs");
	await click(/Night train/);
	await page.getByLabel("Accompaniment").uncheck();
	await click(/Play whole song/);
	await expect(page.locator(".pd-rest")).toHaveCount(1);
	await click("Listen");
	await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeVisible();
	await click("Stop");
	await click("Lessons");
	await expect(page.getByText("0 of 16 mastered")).toBeVisible();
	await click("Hands");
	await expect(page.getByText("Coordinate hands", { exact: false }).first()).toBeInViewport();
	await click(/Echo hands/);
	await expect(page.getByRole("heading", { name: "Echo hands" })).toBeVisible();
});

test("Studio loads real samples on demand, recognizes sustained chords and clears on exit", async ({ page }) => {
	const assets = new Set<string>();
	page.on("response", (r) => {
		if (r.url().includes(".mp3") && r.ok()) assets.add(r.url());
	});
	await page.addInitScript(() => {
		const Base = window.AudioContext;
		window.AudioContext = class extends Base {
			override createBufferSource() {
				const s = super.createBufferSource();
				const start = s.start.bind(s);
				s.start = (when, offset, duration) => {
					if (s.buffer && s.buffer.duration > 4)
						document.body.dataset.sampleCount = String(Number(document.body.dataset.sampleCount ?? 0) + 1);
					start(when, offset, duration);
				};
				return s;
			}
		};
	});
	await page.goto("/");
	const button = (name: string) => page.getByRole("button", { name, exact: true });
	await expect(button("Free play")).toBeVisible();
	expect(assets.size).toBe(0);
	await button("Free play").click();
	await expect(page.getByText(/Try C, E/)).toBeVisible({ timeout: 15000 });
	expect(assets.size).toBe(15);
	await button("Sustain").click();
	for (const key of "adg") await page.keyboard.press(key);
	await expect(page.locator("body")).toHaveAttribute("data-sample-count", "3");
	await expect(page.locator("h2")).toHaveText("C major");
	await expect(page.locator("[data-held=true]")).toHaveCount(0);
	await expect(page.locator("[data-sustained=true]")).toHaveCount(3);
	await page.keyboard.down("a");
	await button("Sustain").click();
	await expect(page.locator("h2")).toHaveText("C4");
	await page.keyboard.up("a");
	await page.keyboard.down("Shift");
	for (const key of "dgk") await page.keyboard.press(key);
	await expect(page.getByText("First inversion")).toBeVisible();
	await page.keyboard.up("Shift");
	await expect(page.locator("[data-sustained=true]")).toHaveCount(0);
	await page.getByLabel("Studio sound").selectOption("synth");
	await button("Sustain").click();
	await page.keyboard.press("a");
	await button("Back to lesson").click();
	await expect(page.locator("[data-sustained=true]")).toHaveCount(0);
	await expect(page.locator(".pd-progress")).toHaveText("0 / 5");
	await button("Free play").click();
	await expect(button("Sustain")).toHaveAttribute("aria-pressed", "false");
});
test("Studio keeps playing with synthesis when grand samples are unavailable", async ({ page }) => {
	await page.route("**/pp-0*.mp3", (route) => route.abort());
	await page.goto("/");
	await page.getByRole("button", { name: "Free play", exact: true }).click();
	await expect(page.getByText(/Grand unavailable/)).toBeVisible();
	await page.keyboard.down("a");
	await expect(page.locator("h2")).toHaveText("C4");
	await page.keyboard.up("a");
	await page.unroute("**/pp-0*.mp3");
	await page.getByLabel("Studio sound").selectOption("synth");
	await page.getByLabel("Studio sound").selectOption("grand");
	await expect(page.getByText(/Try C, E/)).toBeVisible();
});

test("the stage stays painted while shrinking the window", async ({ page }) => {
	await page.goto("/");
	await page.locator("canvas[data-calls]").waitFor();
	await page.keyboard.press("a");
	// Sample immediately after each drawing buffer change. A screenshot taken
	// after the next frame would miss a transient transparent stage.
	const samples = await page.evaluateHandle(() => {
		const canvas = document.querySelector("canvas")!;
		const gl = canvas.getContext("webgl2")!;
		const pixel = new Uint8Array(4);
		const alpha: number[] = [];
		new MutationObserver(() => {
			gl.readPixels(canvas.width >> 1, canvas.height >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
			alpha.push(pixel[3]!);
		}).observe(canvas, { attributes: true, attributeFilter: ["width", "height"] });
		return alpha;
	});
	for (let i = 0; i < 10; i++) {
		await page.setViewportSize({ width: 1320 - i * 90, height: 820 - i * 40 });
		await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
	}
	const alpha = await samples.jsonValue();
	expect(alpha.length).toBeGreaterThanOrEqual(8);
	expect(alpha).not.toContain(0);
	await expect(page.locator(".pd-progress")).toHaveText("1 / 5");
});

test("finger guidance follows the player and respects settings, collected keys and placement", async ({ page }) => {
	await page.goto("/");
	const button = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
	await expect(page.getByRole("img", { name: "Right hand, thumb on C4" })).toBeVisible();
	await page.keyboard.press("s");
	await expect(page.locator(".pd-tip[data-on=true]")).toHaveAttribute("data-finger", "R1");
	await page.keyboard.press("a");
	await expect(page.locator(".pd-tip[data-on=true]")).toHaveAttribute("data-finger", "R2");
	await expect(button("D4").locator("b")).toHaveText("R2");
	await button("Settings").click();
	await page.getByLabel("Finger hints").selectOption("Left");
	await button("Close").click();
	await expect(page.locator(".pd-tip[data-on=true]")).toHaveAttribute("data-finger", "L4");
	await button("Lessons").click();
	await button(/Side by side/).click();
	await expect(page.locator(".pd-tip[data-on=true]")).toHaveCount(2);
	await page.keyboard.down("a");
	await expect(page.locator(".pd-tip[data-played=true]")).toHaveAttribute("data-finger", "L3");
	await page.keyboard.up("a");
	await button("My path").click();
	await button(/Find my level/).click();
	await expect(page.locator(".pd-hands")).toHaveCount(0);
	await button("Exit").click();
	await button("Close").click();
	await button("Settings").click();
	await page.getByLabel("Finger hints").selectOption("Off");
	await button("Close").click();
	await page.reload();
	await expect(page.locator(".pd-staff")).toBeVisible();
	await expect(page.locator(".pd-hands")).toHaveCount(0);
});

test("Follow offers an unscored transition drill without penalizing a pause", async ({ page }) => {
	await page.goto("/");
	await page.locator(".pd-staff").waitFor();
	await page.keyboard.press("a");
	await page.keyboard.press("s");
	await page.waitForTimeout(1450);
	for (const key of "dsa") await page.keyboard.press(key);
	await expect(page.getByText(/100% accuracy/)).toBeVisible();
	await page.getByRole("button", { name: "Practice D4 to E4" }).click();
	await expect(page.locator(".pd-tip[data-on=true]")).toHaveAttribute("data-finger", "R2");
	for (const key of "sdsdsd") await page.keyboard.press(key);
	await expect(page.getByText("Review complete", { exact: true })).toBeVisible();
	await page.getByRole("button", { name: "Back to First light" }).click();
	await expect(page.locator(".pd-progress")).toHaveText("0 / 5");
	expect(JSON.parse(await page.evaluate(() => localStorage.getItem("piano.preview") ?? "[]"))[0]).toBe(100);
});

test("song practice builds speed on the difficult notes and returns without changing scores or tempo", async ({ page }) => {
	await page.goto("/");
	const click = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).click();
	await click("Settings");
	await page.getByLabel("Tempo").selectOption("120");
	await click("Close");
	await click("Songs");
	await click(/Driftwood/);
	await click(/Push off/);
	for (const key of "adgsdgdfs") await page.keyboard.press(key);
	await expect(page.getByText(/89% accuracy/)).toBeVisible();
	await click(/Practice notes 2–4/);
	await expect(page.locator(".pd-progress")).toHaveText("0 / 3");
	await click("Start loop");
	// When no one plays, the trainer goes quiet until explicitly restarted.
	await expect(page.getByRole("button", { name: "Start loop" })).toBeVisible({ timeout: 7000 });
	await click("Start loop");
	for (const bpm of [100, 110, 120]) {
		await expect(page.locator(".pd-speeds [aria-current=step]")).toHaveText(String(bpm));
		for (const [i, key] of [..."dsd"].entries()) {
			await page.waitForFunction(
				(index) => {
					const note = document.querySelectorAll(".pd-quarter ellipse")[index]?.getBoundingClientRect();
					const head = document.querySelector(".pd-playhead")?.getBoundingClientRect();
					return note && head && Math.abs(note.x + note.width / 2 - head.x - head.width / 2) < 5;
				},
				i,
				{ timeout: 4000 },
			);
			await page.keyboard.press(key);
		}
	}
	await expect(page.getByRole("heading", { name: "Passage mastered" })).toBeVisible();
	await click("Replay section");
	await expect(page.locator(".pd-progress")).toHaveText("0 / 8");
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem("piano.preview.songs")!)[0])).toEqual([0, 89, 0, 0]);
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem("piano.preview.path")!).tempo)).toBe(120);
	expect(await page.evaluate(() => localStorage.getItem("piano.preview.bookmarks"))).toBeNull();
});

test("Performance keeps playing over missed bars and preserves the unfinished song", async ({ page }) => {
	await page.addInitScript(() => {
		const Base = window.AudioContext;
		window.AudioContext = class extends Base {
			override createOscillator() {
				const node = super.createOscillator();
				const start = node.start.bind(node);
				node.start = (when) => {
					// Each synthesized bass note has two fundamental oscillators.
					if (node.frequency.value < 170) document.body.dataset.low = String(Number(document.body.dataset.low ?? 0) + 1);
					start(when);
				};
				return node;
			}
		};
	});
	await page.goto("/");
	const click = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).click();
	await click("Settings");
	await page.getByLabel("Tempo").selectOption("120");
	await click("Close");
	await click("Songs");
	await click(/Driftwood/);
	await click(/Push off/);
	await page.keyboard.press("a");
	await expect(page.locator(".pd-progress")).toHaveText("1 / 8");
	const saved = await page.evaluate(() => localStorage.getItem("piano.preview.bookmarks"));
	expect(saved).toBeTruthy();
	await click("Songs");
	await click(/Driftwood/);
	await click(/^Performance/);
	await click("Start take");
	await expect(page.locator(".pd-progress")).toHaveText("1 / 24");
	await click("Stop take");
	await expect(page.locator(".pd-progress")).toHaveText("0 / 24");
	await page.evaluate(() => {
		document.body.dataset.low = "0";
	});
	await click("Start take");
	for (const [i, n] of songs[0]!.line.entries()) {
		if (i < 4) continue;
		await page.waitForFunction(
			(index) => {
				const note = document.querySelectorAll(".pd-quarter ellipse")[index]?.getBoundingClientRect();
				const head = document.querySelector(".pd-playhead")?.getBoundingClientRect();
				return note && head && Math.abs(note.x + note.width / 2 - head.x - head.width / 2) < 5;
			},
			i,
			{ timeout: 6000 },
		);
		await page.keyboard.press("Key" + letters[n]);
	}
	await expect(page.getByRole("heading", { name: "Performance complete" })).toBeVisible();
	await expect(page.locator(".pd-counts span").first()).toHaveText("20/24Correct");
	await expect(page.getByLabel("Push off correct notes")).toHaveAttribute("value", "4");
	await expect(page.locator("body")).toHaveAttribute("data-low", "12");
	expect(await page.evaluate(() => localStorage.getItem("piano.preview.bookmarks"))).toBe(saved);
	expect(await page.evaluate(() => localStorage.getItem("piano.preview.songs"))).toBeNull();
	const best = await page.evaluate(() => JSON.parse(localStorage.getItem("piano.preview.recitals")!)[0]);
	expect(best).toBeGreaterThanOrEqual(63);
	expect(best).toBeLessThanOrEqual(83);
	await click("Perform again");
	await expect(page.locator(".pd-progress")).toHaveText("0 / 24");
	await page.reload();
	await expect(page.locator(".pd-progress")).toHaveText("1 / 8");
});

test("the expanded shelf preserves earlier scores and unlocks a finale across reloads", async ({ page }) => {
	await page.goto("/");
	await page.evaluate(() => {
		localStorage.setItem(
			"piano.preview.songs",
			JSON.stringify([
				[79, 90, 0, 0],
				[0, 89, 81, 100],
				[0, 0, 0, 0],
			]),
		);
		localStorage.setItem("piano.preview.recitals", JSON.stringify([0, 0, 92]));
	});
	await page.reload();
	const click = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).click();
	await click("Songs");
	await expect(page.locator(".pd-cover")).toHaveCount(9);
	await expect(page.locator(".pd-cover[data-locked=true]")).toHaveCount(1);
	await click("Easy");
	await expect(page.locator(".pd-cover")).toHaveCount(3);
	await click(/Windmill/);
	await expect(page.getByText("Unlock Windmill", { exact: true })).toBeVisible();
	await click(/Paper kite/);
	await click(/Play whole song/);
	for (const n of songs[3]!.line) await page.keyboard.press("Key" + letters[n]);
	await click(/Unlocked Windmill/);
	await click(/Play whole song/);
	await expect(page.getByRole("heading", { name: "Windmill" })).toBeVisible();
	await page.keyboard.press("a");
	await page.reload();
	await expect(page.locator(".pd-progress")).toHaveText("1 / 24");
	await click("Songs");
	await expect(page.getByText(/9 of 9 songs open/)).toBeVisible();
	await click("Stretch");
	await click(/Starfall/);
	await click(/First spark/);
	await expect(page.locator(".pd-progress")).toHaveText("0 / 7");
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem("piano.preview.songs")!)[0])).toEqual([79, 90, 0, 0]);
});

test("My path resumes a song section and credits active time once before suggesting the next section", async ({ page }) => {
	await page.goto("/");
	const click = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).click();
	await click("My path");
	const pick = page.locator(".pd-song-pick");
	await expect(pick).toContainText("Driftwood");
	await page.getByRole("combobox", { name: "Goal" }).selectOption("4");
	await expect(pick).toContainText("Night train");
	await page.getByRole("combobox", { name: "Goal" }).selectOption("0");
	await pick.click();
	const keys = songs[0]!.line.slice(0, 8);
	for (const key of keys.slice(0, 3)) await page.keyboard.press("Key" + letters[key]);
	await expect(page.locator(".pd-progress")).toHaveText("3 / 8");
	const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("piano.preview.bookmarks")!)[0].seconds);
	expect(saved).toBeGreaterThan(0);
	await page.reload();
	await click("My path");
	await expect(pick).toContainText("Resume song");
	await expect(page.getByText("3 of 8 notes played")).toBeVisible();
	await pick.click();
	await expect(page.locator(".pd-progress")).toHaveText("3 / 8");
	for (const key of keys.slice(3)) await page.keyboard.press("Key" + letters[key]);
	await expect(page.getByText("Section complete", { exact: true })).toBeVisible();
	const time = () => page.evaluate(() => JSON.parse(localStorage.getItem("piano.preview.path")!).seconds);
	const earned = await time();
	expect(earned[3]).toBeGreaterThan(saved);
	expect(earned.slice(0, 3)).toEqual([0, 0, 0]);
	await click("See my path");
	await expect(pick).toContainText("On the water");
	await pick.click();
	await expect(page.locator(".pd-focus small")).toHaveText(/Section 2/);
	expect(await time()).toEqual(earned);
	expect(await page.evaluate(() => localStorage.getItem("piano.preview"))).toBeNull();
});

test("My path keeps yesterday’s goal when a player changes today’s plan", async ({ page }) => {
	await page.goto("/");
	await page.locator(".pd-staff").waitFor();
	await page.evaluate(() => {
		const d = new Date();
		d.setDate(d.getDate() - 1);
		const day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].join("-");
		localStorage.setItem("piano.preview.path", JSON.stringify({ day, minutes: 5, seconds: [80, 90, 90, 60] }));
	});
	await page.reload();
	const open = async () => {
		await page.getByRole("button", { name: "My path", exact: true }).click();
		await page.getByText("Last 7 days · 1 day played").click();
	};
	await open();
	const days = page.locator(".pd-week li");
	await expect(days).toHaveCount(7);
	await expect(days.nth(5)).toContainText("5:00");
	await expect(days.nth(5).getByLabel("Goal reached")).toBeVisible();
	await page.getByRole("combobox", { name: "Daily time" }).selectOption("10");
	await expect(page.getByText("10:00 left", { exact: true })).toBeVisible();
	await page.reload();
	await open();
	await expect(days.nth(5).getByLabel("Goal reached")).toBeVisible();
	await expect(days.last()).toContainText("Today");
	await expect(page.getByRole("progressbar", { name: "Daily practice" })).toHaveAttribute("value", "0");
});
