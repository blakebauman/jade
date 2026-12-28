import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as gobble from "#/components/gobble/sound.ts";
import * as jelly from "#/components/jelly/sound.ts";
import * as phoenix from "#/components/phoenix/sound.ts";
import * as roxy from "#/components/roxy/sound.ts";
import * as woods from "#/components/woods/sound.ts";
import { isMuted, onMute, setMuted } from "./gameSound.ts";

/** A plain in-memory store: some jsdom setups leave `localStorage` undefined. */
function memoryStorage(): Storage {
	const m = new Map<string, string>();
	return {
		get length() {
			return m.size;
		},
		clear: () => m.clear(),
		getItem: (k) => m.get(k) ?? null,
		key: (i) => [...m.keys()][i] ?? null,
		removeItem: (k) => void m.delete(k),
		setItem: (k, v) => void m.set(k, String(v)),
	};
}

beforeEach(() => vi.stubGlobal("localStorage", memoryStorage()));
afterEach(() => setMuted(false));

it("mutes every game from any one of them, and remembers it", () => {
	gobble.setMuted(true);
	for (const s of [gobble, jelly, phoenix, roxy, woods]) expect(s.isMuted()).toBe(true);
	expect(localStorage.getItem("jade.games.muted")).toBe("1");
	woods.setMuted(false);
	for (const s of [gobble, jelly, phoenix, roxy, woods]) expect(s.isMuted()).toBe(false);
	expect(isMuted()).toBe(false);
});

it("tells a listener until it stops listening", () => {
	const heard: boolean[] = [];
	const stop = onMute((m) => heard.push(m));
	setMuted(true);
	stop();
	setMuted(false);
	expect(heard).toEqual([true]);
});
