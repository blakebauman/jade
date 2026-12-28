import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { newsOf, played, record, syncRecords } from "./records.ts";

const store = new Map<string, string>();
const saved = () => JSON.parse(store.get("jade.records.k")!) as { own: Record<string, number>; others: Record<string, number> };

beforeEach(() => {
	vi.useFakeTimers();
	store.clear();
	vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

const answer = (body: unknown) => {
	const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status: 200 }));
	vi.stubGlobal("fetch", fetch);
	return fetch;
};

it("gives a trophy once, when its number is reached", () => {
	const go = () => played("k", { game: "jelly", rows: 5, score: 900 }, false).trophies.map((t) => t.id);
	expect(go()).toEqual(["jelly-first"]);
	expect(go()).toEqual([]);
	expect(saved().own).toMatchObject({ "jelly.goes": 2, "jelly.rows": 10 });
});

it("counts a best from before there were records", () => {
	store.set("jade.gobble.best.k", "2898");
	record("k", { "gobble.goes": 1 });
	expect(saved().own["gobble.best"]).toBe(2898);
});

it("sends its own numbers, takes in the others', and hands the games the account's best", async () => {
	record("k", { "jelly.rows": 10, "jelly.best": 900 });
	const fetch = answer({ mine: { "jelly.rows": 10, "jelly.best": 900 }, others: { "jelly.rows": 95, "jelly.best": 4000 } });
	await syncRecords("k");
	expect(JSON.parse(fetch.mock.calls[0]![1].body as string).records).toEqual({ "jelly.rows": 10, "jelly.best": 900 });
	expect(store.get("jade.jelly.best.k")).toBe("4000");
	expect(record("k", { "jelly.rows": 1 }).trophies.map((t) => t.id)).toEqual([]);
	// The account's best isn't this device's doing, but sending it as a best again changes nothing.
	expect(saved().own["jelly.rows"]).toBe(11);
});

it("keeps what was counted while it was sending, and gets back what a cleared device had", async () => {
	answer({ mine: { "gobble.holes": 7 }, others: {} });
	const sending = syncRecords("k");
	record("k", { "jelly.rows": 3 });
	await sending;
	expect(saved().own).toEqual({ "gobble.holes": 7, "jelly.rows": 3 });
});

it("says what was finished in one line", () => {
	expect(newsOf(played("k", { game: "studio", item: "hat" }, false))).toMatch(/^New trophy: New look! Level 2!/);
});

it("fills the level, and says when it goes up", () => {
	const first = record("k", { "jelly.goes": 1 }).level!;
	expect([first.was.level, first.now.level, first.points]).toEqual([1, 2, 110]);
	const next = record("k", { "jelly.goes": 1 });
	expect(next.level).toMatchObject({ was: { level: 2, into: 10 }, now: { level: 2, into: 20 }, points: 10 });
	expect(newsOf(next)).toBe("");
});
