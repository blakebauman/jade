import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { arrive, curtainNow, drop, load, MAX_UP_MS, MIN_UP_MS, raise } from "./curtain.ts";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
	drop();
	vi.useRealTimers();
});

it("stays up until the game's screen is there and everything in it has loaded", () => {
	raise("gobble");
	vi.advanceTimersByTime(5000);
	expect(curtainNow()?.lifting).toBe(false);
	const loaded = load("gobble", "Rolling out the town…");
	arrive();
	vi.advanceTimersByTime(1000);
	expect(curtainNow()).toMatchObject({ label: "Rolling out the town…", lifting: false });
	loaded();
	vi.advanceTimersByTime(1);
	expect(curtainNow()?.lifting).toBe(true);
});

it("never just flashes when a game is ready at once", () => {
	raise("jelly");
	arrive();
	vi.advanceTimersByTime(MIN_UP_MS - 1);
	expect(curtainNow()?.lifting).toBe(false);
	vi.advanceTimersByTime(1);
	expect(curtainNow()?.lifting).toBe(true);
});

it("comes up by itself for a game opened without its tile", () => {
	const loaded = load("woods");
	arrive();
	expect(curtainNow()).toMatchObject({ id: "woods", from: undefined });
	loaded();
	loaded();
	vi.advanceTimersByTime(MIN_UP_MS);
	expect(curtainNow()?.lifting).toBe(true);
	// Counted once, so the next game still waits for its own loading.
	const next = load("havoc");
	arrive();
	vi.advanceTimersByTime(MIN_UP_MS * 2);
	expect(curtainNow()?.lifting).toBe(false);
	next();
});

it("gives way in the end, whatever is stuck", () => {
	raise("phoenix");
	const stuck = load("phoenix");
	vi.advanceTimersByTime(MAX_UP_MS);
	expect(curtainNow()?.lifting).toBe(true);
	stuck();
});
