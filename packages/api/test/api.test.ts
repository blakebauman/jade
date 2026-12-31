import { env } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { call, fakeAi, mp3Stream, signUp } from "./helpers.ts";

afterEach(() => vi.restoreAllMocks());

describe("health", () => {
	it("GET /health returns ok", async () => {
		const res = await call("/health");
		expect(res.status).toBe(200);
		expect(await res.text()).toBe("ok");
	});
});

describe("auth guard", () => {
	it("rejects API calls without a session", async () => {
		expect((await call("/api/children")).status).toBe(401);
	});
});

describe("children + lists", () => {
	it("creates a child and keeps parents isolated", async () => {
		const a = await signUp();
		const b = await signUp();
		const created = await call("/api/children", { method: "POST", cookie: a, json: { name: "Jade", avatar: "7", grade: 4 } });
		expect(created.status).toBe(201);
		const child = (await created.json()) as { id: string; settings: { showLength: boolean; font: string } };
		expect(child.settings).toMatchObject({ showLength: false, font: "fredoka", gender: "neutral" });

		expect(((await (await call("/api/children", { cookie: a })).json()) as unknown[]).length).toBe(1);
		expect(((await (await call("/api/children", { cookie: b })).json()) as unknown[]).length).toBe(0);
		expect((await call(`/api/children/${child.id}/progress`, { cookie: b })).status).toBe(404);
	});

	it("changes only what a PATCH sends", async () => {
		const cookie = await signUp();
		const { id } = (await (
			await call("/api/children", { method: "POST", cookie, json: { name: "Jade", avatar: "7", grade: 4 } })
		).json()) as {
			id: string;
		};
		const patch = async (json: unknown) => (await call(`/api/children/${id}`, { method: "PATCH", cookie, json })).json();
		// A settings change leaves the tile number and grade alone.
		expect(await patch({ settings: { rate: 1.1 } })).toMatchObject({ name: "Jade", avatar: "7", grade: 4, settings: { rate: 1.1 } });
		expect(await patch({ name: "Jadey", grade: null })).toMatchObject({ name: "Jadey", avatar: "7", grade: null, settings: { rate: 1.1 } });
		// The kid names Code's turtle the same way, and a name too long for it is refused.
		expect(await patch({ settings: { turtleName: " Pebble " } })).toMatchObject({ settings: { rate: 1.1, turtleName: "Pebble" } });
		expect(
			(await call(`/api/children/${id}`, { method: "PATCH", cookie, json: { settings: { turtleName: "x".repeat(17) } } })).status,
		).toBe(400);
		// One setting changed leaves every other one as it was, not back at its default.
		expect(await patch({ settings: { gender: "girl" } })).toMatchObject({ settings: { gender: "girl", rate: 1.1, turtleName: "Pebble" } });
		expect(await patch({ settings: { voice: "orion" } })).toMatchObject({
			settings: { voice: "orion", gender: "girl", rate: 1.1, turtleName: "Pebble" },
		});
		expect((await call(`/api/children/${id}`, { method: "PATCH", cookie, json: { settings: { gender: "invalid" } } })).status).toBe(400);
	});

	it("keeps lists for chosen kids, and moves them to past lists and back", async () => {
		const cookie = await signUp();
		const other = await signUp();
		const kid = async (c: string, name: string) =>
			((await (await call("/api/children", { method: "POST", cookie: c, json: { name } })).json()) as { id: string }).id;
		const maya = await kid(cookie, "Maya");
		await kid(cookie, "Theo");
		const stranger = await kid(other, "Zed");
		const created = (await (
			await call("/api/lists", { method: "POST", cookie, json: { name: "W6", words: [{ word: "cat" }], childIds: [maya, stranger] } })
		).json()) as { id: string; childIds: string[]; archived: boolean };
		// Another family's child is never attached.
		expect(created).toMatchObject({ childIds: [maya], archived: false });

		const patch = async (json: unknown) =>
			(await (await call(`/api/lists/${created.id}`, { method: "PATCH", cookie, json })).json()) as {
				childIds: string[];
				archived: boolean;
			};
		expect(await patch({ archived: true })).toMatchObject({ archived: true, childIds: [maya] });
		const [summary] = (await (await call("/api/lists", { cookie })).json()) as { archived: boolean; childIds: string[] }[];
		expect(summary).toMatchObject({ archived: true, childIds: [maya] });
		// Back to "This week", now for nobody until the parent chooses again.
		expect(await patch({ archived: false, childIds: [] })).toMatchObject({ archived: false, childIds: [] });
	});

	it("never gives a list to every kid by default", async () => {
		const cookie = await signUp();
		const kid = async (name: string) =>
			((await (await call("/api/children", { method: "POST", cookie, json: { name } })).json()) as { id: string }).id;
		const list = async () =>
			(
				(await (await call("/api/lists", { method: "POST", cookie, json: { name: "W", words: [{ word: "cat" }] } })).json()) as {
					childIds: string[];
				}
			).childIds;
		// Made before there are kids: the first kid takes it.
		const before = await list();
		expect(before).toEqual([]);
		const maya = await kid("Maya");
		// With one kid, a list is theirs.
		expect(await list()).toEqual([maya]);
		// A second kid gets neither list, and a list made now is for nobody until the parent chooses.
		await kid("Theo");
		expect(await list()).toEqual([]);
		const summaries = (await (await call("/api/lists", { cookie })).json()) as { childIds: string[] }[];
		expect(summaries.map((l) => l.childIds)).toEqual([[maya], [maya], []]);
	});

	it("normalizes and de-duplicates list words, and copies packs", async () => {
		const cookie = await signUp();
		const res = await call("/api/lists", {
			method: "POST",
			cookie,
			json: {
				name: "Week 3",
				words: [{ word: "Friend" }, { word: "friend" }, { word: "Don’t" }, { word: "because", sentence: "I smiled because it was sunny." }],
			},
		});
		expect(res.status).toBe(201);
		const list = (await res.json()) as { id: string; words: { word: string; sentence: string | null }[] };
		expect(list.words.map((w) => w.word)).toEqual(["friend", "don't", "because"]);
		expect(list.words[2]?.sentence).toBe("I smiled because it was sunny.");

		// More than one D1 insert chunk (15 rows) survives the batch.
		const many = Array.from({ length: 40 }, (_, i) => ({
			word: `word${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}`,
		}));
		const replaced = await call(`/api/lists/${list.id}/words`, { method: "PUT", cookie, json: { words: many } });
		expect(((await replaced.json()) as { words: unknown[] }).words).toHaveLength(40);

		const pack = await call("/api/lists/packs/dolch-third", { method: "POST", cookie });
		expect(pack.status).toBe(201);
		const lists = (await (await call("/api/lists", { cookie })).json()) as {
			id: string;
			wordCount: number;
			source: string;
			preview: string[];
		}[];
		expect(lists.find((l) => l.source === "pack")?.wordCount).toBe(41);
		// Each list shows its first four words, in order.
		expect(lists.find((l) => l.id === list.id)?.preview).toEqual(many.slice(0, 4).map((w) => w.word));
	});
});

describe("practice rounds", () => {
	it("records a round once, updates SRS, stars, streak and badges", async () => {
		const cookie = await signUp();
		const child = (await (await call("/api/children", { method: "POST", cookie, json: { name: "Sam" } })).json()) as { id: string };
		const list = (await (
			await call("/api/lists", { method: "POST", cookie, json: { name: "L", words: [{ word: "cat" }, { word: "friend" }] } })
		).json()) as {
			id: string;
		};
		const sessionId = crypto.randomUUID();
		const start = { id: sessionId, childId: child.id, listId: list.id, mode: "bee", startedAt: Date.now() };
		expect((await call("/api/sessions", { method: "POST", cookie, json: start })).status).toBe(201);
		// Replayed start from the offline queue is harmless.
		expect((await call("/api/sessions", { method: "POST", cookie, json: start })).status).toBe(201);

		const finish = {
			finishedAt: Date.now(),
			day: "2026-09-28",
			attempts: [
				{ clientId: crypto.randomUUID(), word: "cat", typed: "cat", correct: true, tries: 1, hintsUsed: 0, replays: 0, ms: 3000 },
				{ clientId: crypto.randomUUID(), word: "friend", typed: "freind", correct: false, tries: 2, hintsUsed: 0, replays: 1, ms: 9000 },
			],
		};
		const res = await call(`/api/sessions/${sessionId}/finish`, { method: "POST", cookie, json: finish });
		const summary = (await res.json()) as { correct: number; total: number; stars: number; streak: number; newBadges: { id: string }[] };
		expect(summary).toMatchObject({ correct: 1, total: 2, streak: 1 });
		expect(summary.newBadges.map((b) => b.id)).toContain("first-round");

		const again = (await (await call(`/api/sessions/${sessionId}/finish`, { method: "POST", cookie, json: finish })).json()) as {
			newBadges: unknown[];
		};
		expect(again.newBadges).toEqual([]);

		const progress = (await (await call(`/api/children/${child.id}/progress`, { cookie })).json()) as {
			stats: { totalStars: number; wordsSpelled: number; currentStreak: number };
			reviewDue: string[];
			trouble: { word: string; misses: number }[];
		};
		expect(progress.stats).toMatchObject({ totalStars: 3, wordsSpelled: 1, currentStreak: 1 });
		expect(progress.reviewDue).toEqual(["friend"]);
		expect(progress.trouble).toEqual([{ word: "friend", misses: 1, box: 1, misspelt: ["freind"] }]);
		// The parent's list shows it has been played; nothing is mastered after one round.
		const [summary2] = (await (await call("/api/lists", { cookie })).json()) as {
			perChild: { childId: string; lastPlayedAt: unknown; mastered: number }[];
		}[];
		expect(summary2?.perChild).toEqual([{ childId: child.id, lastPlayedAt: expect.anything(), mastered: 0 }]);
	});

	it("saves answers mid-round, ignores replays, and finishing doesn't double-count", async () => {
		const cookie = await signUp();
		const child = (await (await call("/api/children", { method: "POST", cookie, json: { name: "Mia" } })).json()) as { id: string };
		const sessionId = crypto.randomUUID();
		await call("/api/sessions", {
			method: "POST",
			cookie,
			json: { id: sessionId, childId: child.id, listId: null, mode: "review", startedAt: Date.now() },
		});

		const a1 = {
			clientId: crypto.randomUUID(),
			word: "receive",
			typed: "receive",
			correct: true,
			tries: 1,
			hintsUsed: 0,
			replays: 0,
			ms: 2000,
		};
		const a2 = {
			clientId: crypto.randomUUID(),
			word: "weird",
			typed: "wierd",
			correct: false,
			tries: 2,
			hintsUsed: 0,
			replays: 0,
			ms: 5000,
		};
		const save = (attempts: unknown[]) =>
			call(`/api/sessions/${sessionId}/attempts`, { method: "POST", cookie, json: { attempts, at: Date.now(), day: "2026-09-28" } });

		expect(await (await save([a1])).json()).toMatchObject({ recorded: 1, streak: 1 });
		// The child leaves here without finishing: progress is already saved.
		const mid = (await (await call(`/api/children/${child.id}/progress`, { cookie })).json()) as {
			stats: { totalStars: number; wordsSpelled: number; currentStreak: number };
			boxes: Record<string, number>;
		};
		expect(mid.stats).toMatchObject({ totalStars: 3, wordsSpelled: 1, currentStreak: 1 });
		expect(mid.boxes).toEqual({ receive: 2 });

		// Offline queue replays the same answer: ignored.
		expect(await (await save([a1])).json()).toMatchObject({ recorded: 0 });

		await save([a2]);
		// Finish re-sends everything (belt and braces); nothing is counted twice.
		const done = (await (
			await call(`/api/sessions/${sessionId}/finish`, {
				method: "POST",
				cookie,
				json: { attempts: [a1, a2], finishedAt: Date.now(), day: "2026-09-28" },
			})
		).json()) as { correct: number; total: number };
		expect(done).toMatchObject({ correct: 1, total: 2 });
		const after = (await (await call(`/api/children/${child.id}/progress`, { cookie })).json()) as {
			stats: { totalStars: number; wordsSpelled: number };
			trouble: { word: string; misses: number }[];
		};
		expect(after.stats).toMatchObject({ totalStars: 3, wordsSpelled: 1 });
		expect(after.trouble).toEqual([{ word: "weird", misses: 1, box: 1, misspelt: ["wierd"] }]);
	});

	it("shows parents how each trouble word was first spelled wrong: latest first, no repeats, at most three", async () => {
		const cookie = await signUp();
		const child = (await (await call("/api/children", { method: "POST", cookie, json: { name: "Ivy" } })).json()) as { id: string };
		const round = async (startedAt: number, attempts: { word: string; typed: string; correct: boolean; tries: number }[]) => {
			const id = crypto.randomUUID();
			await call("/api/sessions", { method: "POST", cookie, json: { id, childId: child.id, listId: null, mode: "bee", startedAt } });
			const json = {
				finishedAt: startedAt + 1000,
				day: "2026-10-21",
				attempts: attempts.map((a) => ({ clientId: crypto.randomUUID(), hintsUsed: 0, replays: 0, ms: 4000, ...a })),
			};
			expect((await call(`/api/sessions/${id}/finish`, { method: "POST", cookie, json })).status).toBe(200);
		};
		const t = Date.now() - 10 * 60_000;
		await round(t, [{ word: "necessary", typed: "neccesary", correct: false, tries: 2 }]);
		await round(t + 60_000, [{ word: "necessary", typed: "Necesary", correct: false, tries: 2 }]);
		await round(t + 120_000, [{ word: "necessary", typed: "neccesary", correct: false, tries: 2 }]);
		await round(t + 180_000, [{ word: "necessary", typed: "nessesary", correct: false, tries: 2 }]);
		await round(t + 240_000, [
			{ word: "necessary", typed: "necessery", correct: false, tries: 2 },
			// Right on the second try: the first try is what counts.
			{ word: "rhythm", typed: "rythm", correct: true, tries: 2 },
			// Saved before first tries were kept: the right spelling, so nothing to show.
			{ word: "people", typed: "people", correct: true, tries: 2 },
			// Gave up without typing anything.
			{ word: "island", typed: "", correct: false, tries: 1 },
		]);
		const p = (await (await call(`/api/children/${child.id}/progress`, { cookie })).json()) as {
			trouble: { word: string; misspelt: string[] }[];
		};
		const of = (w: string) => p.trouble.find((x) => x.word === w)?.misspelt;
		expect(of("necessary")).toEqual(["necessery", "nessesary", "neccesary"]);
		expect(of("rhythm")).toEqual(["rythm"]);
		expect(of("people")).toEqual([]);
		expect(of("island")).toEqual([]);
	});

	it("refuses sessions for another parent's child", async () => {
		const a = await signUp();
		const b = await signUp();
		const child = (await (await call("/api/children", { method: "POST", cookie: a, json: { name: "Kid" } })).json()) as { id: string };
		const res = await call("/api/sessions", {
			method: "POST",
			cookie: b,
			json: { id: crypto.randomUUID(), childId: child.id, listId: null, mode: "review", startedAt: Date.now() },
		});
		expect(res.status).toBe(404);
	});
});

describe("tts", () => {
	it("synthesizes once, then serves from R2", async () => {
		const cookie = await signUp();
		const { ai, calls } = fakeAi({ "@cf/deepgram/aura-2-en": () => mp3Stream() });
		const first = await call("/api/tts?text=necessary&kind=word&voice=luna", { cookie }, ai);
		expect(first.status).toBe(200);
		expect(first.headers.get("Content-Type")).toBe("audio/mpeg");
		expect(first.headers.get("X-Audio-Cache")).toBe("miss");
		expect(new Uint8Array(await first.arrayBuffer()).length).toBe(4);

		const second = await call("/api/tts?text=necessary&kind=word&voice=luna", { cookie }, ai);
		expect(second.headers.get("X-Audio-Cache")).toBe("hit");
		await second.arrayBuffer();
		expect(calls).toHaveLength(1);
		expect(calls[0]?.options).toEqual({ gateway: { id: "jadesworld", collectLog: false, skipCache: true } });
		expect(calls[0]?.input).toMatchObject({ text: "necessary", speaker: "luna", encoding: "mp3" });

		const etag = second.headers.get("ETag")!;
		expect((await call("/api/tts?text=necessary&kind=word&voice=luna", { cookie, headers: { "If-None-Match": etag } }, ai)).status).toBe(
			304,
		);
	});

	it("pre-generates clips for every speller's voice, skipping ones already cached", async () => {
		const cookie = await signUp();
		await call("/api/children", { method: "POST", cookie, json: { name: "A", settings: { voice: "orion" } } });
		await call("/api/children", { method: "POST", cookie, json: { name: "B", settings: { voice: "athena" } } });
		const { ai, calls } = fakeAi({ "@cf/deepgram/aura-2-en": () => mp3Stream() });
		const items = [
			{ text: "separate", kind: "word" },
			{ text: "Please keep the toys separate.", kind: "sentence" },
		];
		const first = await (await call("/api/tts/warm", { method: "POST", cookie, json: { items } }, ai)).json();
		expect(first).toMatchObject({ generated: 4, cached: 0, failed: 0 });
		expect(new Set(calls.map((c) => (c.input as { speaker: string }).speaker))).toEqual(new Set(["orion", "athena"]));

		const again = await (await call("/api/tts/warm", { method: "POST", cookie, json: { items } }, ai)).json();
		expect(again).toMatchObject({ generated: 0, cached: 4 });

		// The round's own request (same text/kind/voice) now hits the cache without touching the model.
		const res = await call("/api/tts?text=separate&kind=word&voice=orion", { cookie }, ai);
		expect(res.headers.get("X-Audio-Cache")).toBe("hit");
		await res.arrayBuffer();
		expect(calls).toHaveLength(4);
	});

	it("returns 502 when the voice model fails so the client can fall back", async () => {
		const cookie = await signUp();
		const { ai } = fakeAi({
			"@cf/deepgram/aura-2-en": () => {
				throw new Error("boom");
			},
		});
		expect((await call("/api/tts?text=rhythm", { cookie }, ai)).status).toBe(502);
	});
});

describe("words", () => {
	it("uses the dictionary, masks the word in definitions, and caches", async () => {
		const cookie = await signUp();
		const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
			Response.json([
				{
					phonetic: "/fɹɛnd/",
					meanings: [
						{
							partOfSpeech: "noun",
							definitions: [{ definition: "A person you like; a friendly companion.", example: "she is my best friend" }],
						},
					],
				},
			]),
		);
		const res = await call("/api/words/Friend", { cookie });
		const info = (await res.json()) as { definition: string; sentence: string; partOfSpeech: string; syllables: string[] };
		expect(info.definition).toBe("A person you like; a this word companion.");
		expect(info.sentence).toBe("She is my best friend.");
		expect(info.partOfSpeech).toBe("noun");

		await call("/api/words/friend", { cookie });
		expect(fetchSpy).toHaveBeenCalledTimes(1);
		const row = await env.DB.prepare("select source from word_info where word = 'friend'").first<{ source: string }>();
		expect(row?.source).toBe("dictionaryapi.dev");
	});

	it("falls back to Workers AI for a sentence when the dictionary has none", async () => {
		const cookie = await signUp();
		vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("not found", { status: 404 }));
		const { ai, calls } = fakeAi({
			"@cf/meta/llama-3.3-70b-instruct-fp8-fast": () => ({
				response: '{"definition":"a pattern of beats in music","partOfSpeech":"noun","sentence":"We clapped to the rhythm of the drum."}',
			}),
		});
		const info = (await (await call("/api/words/rhythm", { cookie }, ai)).json()) as { sentence: string; definition: string };
		expect(calls[0]?.options).toEqual({ gateway: { id: "jadesworld", collectLog: false, skipCache: true } });
		expect(info.sentence).toBe("We clapped to the rhythm of the drum.");
		expect(info.definition).toBe("a pattern of beats in music");
	});
});

describe("ocr import", () => {
	it("keeps provider details out of errors and logs", async () => {
		const cookie = await signUp();
		const log = vi.spyOn(console, "error").mockImplementation(() => {});
		const { ai } = fakeAi({
			"@cf/meta/llama-4-scout-17b-16e-instruct": () => {
				throw Error("private photo data");
			},
		});
		const form = new FormData();
		form.set("image", new File([new Uint8Array([0xff, 0xd8, 0xff])], "list.jpg", { type: "image/jpeg" }));
		const res = await call("/api/import/ocr", { method: "POST", cookie, body: form }, ai);
		expect(res.status).toBe(502);
		expect(await res.text()).not.toContain("private photo data");
		expect(log).not.toHaveBeenCalled();
		log.mockRestore();
	});
	it("extracts candidate words from a photo without saving anything", async () => {
		const cookie = await signUp();
		const { ai, calls } = fakeAi({
			"@cf/meta/llama-4-scout-17b-16e-instruct": () => ({
				response: 'Here you go: {"title":"Week 5","words":["1. Receive","believe","Believe"]}',
			}),
		});
		const form = new FormData();
		form.set("image", new File([new Uint8Array([0xff, 0xd8, 0xff])], "list.jpg", { type: "image/jpeg" }));
		const res = await call("/api/import/ocr", { method: "POST", cookie, body: form }, ai);
		expect(calls[0]?.options).toEqual({ gateway: { id: "jadesworld", collectLog: false, skipCache: true } });
		expect(await res.json()).toEqual({ title: "Week 5", words: ["receive", "believe"] });
	});
});

describe("parent pin", () => {
	it("sets and verifies a 4-digit pin", async () => {
		const cookie = await signUp();
		await call("/api/parent", { method: "PUT", cookie, json: { pin: "2468" } });
		expect(await (await call("/api/parent", { cookie })).json()).toMatchObject({ hasPin: true });
		expect(await (await call("/api/parent/verify-pin", { method: "POST", cookie, json: { pin: "1111" } })).json()).toEqual({ ok: false });
		expect(await (await call("/api/parent/verify-pin", { method: "POST", cookie, json: { pin: "2468" } })).json()).toEqual({ ok: true });
	});

	it("opens with the account password when the PIN is forgotten", async () => {
		const cookie = await signUp();
		await call("/api/parent", { method: "PUT", cookie, json: { pin: "2468" } });
		const verify = (password: string) => call("/api/parent/verify-password", { method: "POST", cookie, json: { password } });
		expect(await (await verify("2468")).json()).toEqual({ ok: false });
		expect(await (await verify("correct-horse-battery")).json()).toEqual({ ok: true });
	});

	it("keeps how long the parent area may sit idle, and only offered choices", async () => {
		const cookie = await signUp();
		expect(await (await call("/api/parent", { cookie })).json()).toMatchObject({ pinRelockMinutes: 5 });
		await call("/api/parent", { method: "PUT", cookie, json: { pin: "2468" } });
		expect((await call("/api/parent", { method: "PUT", cookie, json: { pinRelockMinutes: 7 } })).status).toBe(400);
		await call("/api/parent", { method: "PUT", cookie, json: { pinRelockMinutes: 15 } });
		// Changing the timeout leaves the PIN alone.
		expect(await (await call("/api/parent", { cookie })).json()).toMatchObject({ hasPin: true, pinRelockMinutes: 15 });
	});

	it("keeps the family's Day / Night choice, Auto until they pick", async () => {
		const cookie = await signUp();
		expect(await (await call("/api/parent", { cookie })).json()).toMatchObject({ appearance: "auto" });
		expect((await call("/api/parent", { method: "PUT", cookie, json: { appearance: "dusk" } })).status).toBe(400);
		await call("/api/parent", { method: "PUT", cookie, json: { pin: "2468" } });
		await call("/api/parent", { method: "PUT", cookie, json: { appearance: "night" } });
		// Choosing Night leaves the PIN alone, and changing the PIN leaves Night alone.
		expect(await (await call("/api/parent", { cookie })).json()).toMatchObject({ hasPin: true, appearance: "night" });
		await call("/api/parent", { method: "PUT", cookie, json: { pinRelockMinutes: 15 } });
		expect(await (await call("/api/parent", { cookie })).json()).toMatchObject({ appearance: "night" });
	});
});

describe("math", () => {
	async function mathSetup(mode: "facts" | "mental" = "facts") {
		const cookie = await signUp();
		const child = (await (await call("/api/children", { method: "POST", cookie, json: { name: "Max" } })).json()) as { id: string };
		const id = crypto.randomUUID();
		await call("/api/sessions", {
			method: "POST",
			cookie,
			json: { id, childId: child.id, listId: null, subject: "math", mode, startedAt: Date.now() },
		});
		return { cookie, childId: child.id, sessionId: id };
	}
	const attempt = (word: string, correct: boolean, skill: string, level: number, ms = 2000) => ({
		clientId: crypto.randomUUID(),
		word,
		typed: correct ? "ok" : "no",
		correct,
		tries: correct ? 1 : 2,
		hintsUsed: 0,
		replays: 0,
		ms,
		skill,
		level,
	});

	it("tracks facts for review, keeps math out of spelling progress, and one-off problems make no progress rows", async () => {
		const { cookie, childId, sessionId } = await mathSetup();
		await call(`/api/sessions/${sessionId}/attempts`, {
			method: "POST",
			cookie,
			json: {
				attempts: [attempt("m:mul:7x8", false, "mul", 1), attempt("m:mul:3x4", true, "mul", 1), attempt("m:add:47+38", true, "addsub", 1)],
				at: Date.now(),
				day: "2026-09-28",
			},
		});
		const p = (await (await call(`/api/children/${childId}/progress`, { cookie })).json()) as {
			boxes: Record<string, number>;
			reviewDue: string[];
			stats: { totalStars: number };
			math: { factBoxes: Record<string, number>; factsDue: string[]; trouble: { word: string }[] };
		};
		expect(p.boxes).toEqual({});
		expect(p.reviewDue).toEqual([]);
		expect(p.math.factBoxes).toEqual({ "m:mul:7x8": 1, "m:mul:3x4": 2 });
		expect(p.math.factsDue).toEqual(["m:mul:7x8"]);
		expect(p.math.trouble.map((t) => t.word)).toEqual(["m:mul:7x8"]);
		// Rewards are shared across subjects.
		expect(p.stats.totalStars).toBe(6);
		const row = await env.DB.prepare("select skill, level from attempts where word = 'm:add:47+38'").first<{
			skill: string;
			level: number;
		}>();
		expect(row).toEqual({ skill: "addsub", level: 1 });
	});

	it("moves a skill's level up after a strong round and down after misses", async () => {
		const { cookie, childId, sessionId } = await mathSetup();
		const strong = Array.from({ length: 6 }, (_, i) => attempt(`m:mul:${i + 2}x7`, true, "mul", 1));
		const res = (await (
			await call(`/api/sessions/${sessionId}/finish`, {
				method: "POST",
				cookie,
				json: { attempts: strong, finishedAt: Date.now(), day: "2026-09-28" },
			})
		).json()) as { levels: Record<string, number> };
		expect(res.levels).toEqual({ mul: 2 });

		const s2 = crypto.randomUUID();
		await call("/api/sessions", {
			method: "POST",
			cookie,
			json: { id: s2, childId, listId: null, subject: "math", mode: "facts", startedAt: Date.now() + 1 },
		});
		const weak = [attempt("m:mul:6x8", false, "mul", 2), attempt("m:mul:7x9", false, "mul", 2)];
		const res2 = (await (
			await call(`/api/sessions/${s2}/finish`, {
				method: "POST",
				cookie,
				json: { attempts: weak, finishedAt: Date.now(), day: "2026-09-28" },
			})
		).json()) as { levels: Record<string, number> };
		expect(res2.levels).toEqual({ mul: 1 });

		const p = (await (await call(`/api/children/${childId}/progress`, { cookie })).json()) as { math: { levels: Record<string, number> } };
		expect(p.math.levels).toEqual({ mul: 1 });
	});

	it("lets a parent set a level", async () => {
		const { cookie, childId } = await mathSetup();
		const res = await call(`/api/children/${childId}/math-level`, { method: "PUT", cookie, json: { skill: "fractions", level: 3 } });
		expect(await res.json()).toEqual({ fractions: 3 });
	});
});

describe("admin", () => {
	const signIn = async (email: string) => {
		const res = await call("/api/auth/sign-in/email", { method: "POST", json: { email, password: "correct-horse-battery" } });
		return res.headers
			.getSetCookie()
			.map((c) => c.split(";")[0])
			.join("; ");
	};

	it("lets only admins list and ban parents, and a banned parent can't sign in", async () => {
		const email = `admin-${crypto.randomUUID().slice(0, 6)}@example.com`;
		await call("/api/auth/sign-up/email", { method: "POST", json: { email, password: "correct-horse-battery", name: "Admin" } });
		const parent = await signUp();
		const me = (await (await call("/api/auth/get-session", { cookie: parent })).json()) as { user: { id: string; email: string } };

		expect((await call("/api/auth/admin/list-users", { cookie: parent })).status).toBe(403);

		await env.DB.prepare("update user set role = 'admin' where email = ?").bind(email).run();
		const admin = await signIn(email);
		const list = (await (await call("/api/auth/admin/list-users", { cookie: admin })).json()) as { users: { id: string }[] };
		expect(list.users.some((u) => u.id === me.user.id)).toBe(true);

		const ban = await call("/api/auth/admin/ban-user", { method: "POST", cookie: admin, json: { userId: me.user.id, banReason: "test" } });
		expect(ban.status).toBe(200);
		// The ban holds straight away, even for a session cookie that still carries a cached copy of the session.
		expect((await call("/api/children", { cookie: parent })).status).toBe(401);
		const again = await call("/api/auth/sign-in/email", {
			method: "POST",
			json: { email: me.user.email, password: "correct-horse-battery" },
		});
		expect(again.status).toBe(403);
	});
});

describe("code", () => {
	async function codeSetup(mode = "loops") {
		const cookie = await signUp();
		const child = (await (await call("/api/children", { method: "POST", cookie, json: { name: "Max" } })).json()) as { id: string };
		const id = crypto.randomUUID();
		await call("/api/sessions", {
			method: "POST",
			cookie,
			json: { id, childId: child.id, listId: null, subject: "code", mode, startedAt: Date.now() },
		});
		return { cookie, childId: child.id, sessionId: id };
	}
	const program = "for i in range(4):\n    forward(2)\n    right()";
	const attempt = (word: string, correct: boolean, level: number, tries = correct ? 1 : 2) => ({
		clientId: crypto.randomUUID(),
		word,
		typed: correct ? program : "for i in range(3):\n    forward(2)\n    right()",
		correct,
		tries,
		hintsUsed: 0,
		replays: 0,
		ms: 30000,
		skill: "loops",
		level,
	});

	it("keeps whole programs, tracks every puzzle kind for review, and keeps code out of spelling and math", async () => {
		const { cookie, childId, sessionId } = await codeSetup();
		await call(`/api/sessions/${sessionId}/attempts`, {
			method: "POST",
			cookie,
			json: { attempts: [attempt("c:loops:square.3", false, 3), attempt("c:loops:repeat.3", true, 3)], at: Date.now(), day: "2026-10-25" },
		});
		const p = (await (await call(`/api/children/${childId}/progress`, { cookie })).json()) as {
			boxes: Record<string, number>;
			reviewDue: string[];
			math: { factBoxes: Record<string, number> };
			code: { due: string[]; trouble: { word: string; programs: string[] }[] };
		};
		expect(p.boxes).toEqual({});
		expect(p.reviewDue).toEqual([]);
		expect(p.math.factBoxes).toEqual({});
		expect(p.code.due).toEqual(["c:loops:square.3"]);
		expect(p.code.trouble).toEqual([
			expect.objectContaining({ word: "c:loops:square.3", programs: ["for i in range(3):\n    forward(2)\n    right()"] }),
		]);
		const row = await env.DB.prepare("select word, typed from attempts where word = 'c:loops:repeat.3'").first<{
			word: string;
			typed: string;
		}>();
		expect(row).toEqual({ word: "c:loops:repeat.3", typed: program });
	});

	it("moves a unit's level after a strong round, and a parent can open a unit by setting its level", async () => {
		const { cookie, childId, sessionId } = await codeSetup();
		const strong = Array.from({ length: 6 }, (_, i) => attempt(`c:loops:t${i}.1`, true, 1));
		const res = (await (
			await call(`/api/sessions/${sessionId}/finish`, {
				method: "POST",
				cookie,
				json: { attempts: strong, finishedAt: Date.now(), day: "2026-10-25" },
			})
		).json()) as { levels: Record<string, number> };
		expect(res.levels).toEqual({ loops: 2 });
		await call(`/api/children/${childId}/math-level`, { method: "PUT", cookie, json: { skill: "funcs", level: 3 } });
		const p = (await (await call(`/api/children/${childId}/progress`, { cookie })).json()) as {
			math: { levels: Record<string, number> };
			code: { levels: Record<string, number> };
		};
		expect(p.code.levels).toEqual({ loops: 2, funcs: 3 });
		expect((await call(`/api/children/${childId}/math-level`, { method: "PUT", cookie, json: { skill: "nope", level: 3 } })).status).toBe(
			400,
		);
	});
	it("earns the code badges from unit levels on finish", async () => {
		const { cookie, childId, sessionId } = await codeSetup();
		await call(`/api/children/${childId}/math-level`, { method: "PUT", cookie, json: { skill: "loops", level: 3 } });
		await call(`/api/children/${childId}/math-level`, { method: "PUT", cookie, json: { skill: "funcs", level: 3 } });
		const res = (await (
			await call(`/api/sessions/${sessionId}/finish`, {
				method: "POST",
				cookie,
				json: { attempts: [attempt("c:loops:square.3", true, 3)], finishedAt: Date.now(), day: "2026-10-25" },
			})
		).json()) as { newBadges: { id: string }[] };
		const ids = res.newBadges.map((b) => b.id);
		expect(ids).toContain("code-loops-3");
		expect(ids).toContain("code-recipes-3");
		expect(ids).not.toContain("code-10");
	});
});
