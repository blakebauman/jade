import { expect, it, vi } from "vitest";
import type { AudioKit } from "./audio.ts";
import { makeChallenge } from "./challenge.ts";
import { Run } from "./engine.ts";
import { type Deck, fresh } from "./sequencer.ts";
import { Session } from "./session.ts";

const bank = (deck: Deck) => deck.savedPads ?? Array.from({ length: 12 }, (_, i) => deck.pack * 12 + i);
const bar = (deck: Deck, bpm = 120) => ({ name: "One", decks: [deck], bpm, swing: 60 });

it("uses the original hits, leaving dense and extra simultaneous sounds in the backing", () => {
	const deck = fresh();
	deck.rows.fill(0xffff);
	deck.pack = 1;
	const muted = fresh();
	muted.rows[0] = 1;
	muted.muted = true;
	const entry = { ...bar(deck, 160), decks: [deck, muted] };
	const { chart, parts } = makeChallenge("Dense", Array(16).fill(entry), bank, "My song")!.challenge!;
	expect(chart.events.length + parts.flat().length).toBe(16 * 12 * 16);
	const run = new Run(chart.notes);
	for (const [i, n] of chart.notes.entries()) {
		expect(n.mask).toBe(3);
		if (i) expect(n.at - chart.notes[i - 1]!.at).toBeGreaterThanOrEqual(280);
		run.press(0, n.at);
		run.press(1, n.at);
	}
	expect(run.stars).toBe(3);
	expect(makeChallenge("Empty", [bar(muted)], bank, "My song")).toBeNull();
});

it("follows tempo changes, swing, recorded timing and kit assignments on retry", () => {
	const a = fresh(),
		b = fresh();
	a.rows[0] = 2;
	a.savedPads = [26];
	a.pack = 4;
	a.accents = [2];
	b.hits.push({ phase: 0.25, sound: 1 }, { phase: 0.26, sound: 15 });
	const song = makeChallenge("First Light", [bar(a), bar(b, 80)], bank, "Saved songs")!;
	const ctx = { currentTime: 0 };
	const audio = { ctx, stop: vi.fn(), play: vi.fn() };
	const game = new Session(audio as unknown as AudioKit, song, false, 0);
	expect(game.chart.notes.map((n) => n.at)).toEqual([150, 2750]);
	expect(game.beatTime(5)).toBe(2750);
	expect(game.beatAt(3125)).toBe(5.5);
	expect(game.chart.events.map((e) => e.sound)).toEqual([15]);
	game.seek(300);
	game.tick();
	expect(game.run.misses).toBe(1);
	game.seek(150);
	game.hit(2, performance.now(), true);
	expect(audio.play).toHaveBeenCalledWith(26, undefined, 1.4);
	expect(game.run.index).toBe(1);
	game.seek(2750);
	game.tick();
	expect(audio.play).toHaveBeenCalledWith(15, expect.closeTo(0.03), 1);
	game.hit(1, performance.now(), true);
	expect(audio.play).toHaveBeenCalledWith(1, undefined, 1);
	expect(game.run.stars).toBe(3);
});

it("keeps eighth notes at 96 BPM and retains close taps as backing audio", () => {
	const deck = fresh();
	deck.rows[0] = 0x1111;
	deck.rows[2] = 0x4444;
	deck.hits = [{ phase: 0.004, sound: 3 }];
	const { chart } = makeChallenge("Offbeat", [bar(deck, 96)], bank, "My song")!.challenge!;
	expect(chart.notes.map((n) => n.mask)).toEqual([1, 4, 1, 4, 1, 4, 1, 4]);
	expect(chart.events).toMatchObject([{ at: 10, sound: 3 }]);
});
