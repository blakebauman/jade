import { expect, it } from "vitest";
import { countHits, fresh, patternMask, recordHit, schedule, Transport } from "./sequencer.ts";

it("snaps across the bar boundary and merges overdubs into editable steps", () => {
	const deck = fresh();
	for (const ms of [-5, 0, 1599, 1602]) recordHit(deck, 1, 1, ms, 1600, true);
	recordHit(deck, 1, 1, 1510, 1600, true);
	expect(countHits(deck)).toBe(2);
	expect(deck.rows[1]).toBe(0x8001);
	expect(deck.hits).toEqual([]);
});
it("schedules each step exactly once across uneven windows, preserving raw timing on the other deck", () => {
	const a = fresh(),
		b = fresh();
	a.rows[0] = 0x8001;
	recordHit(b, 0, 12, 1537, 1600, false);
	const notes: number[][] = [];
	let from = 0;
	for (const end of [97, 226, 1500, 1537, 1600, 1610]) {
		schedule([a, b], [[0], [12]], 500, 1600, from, end, (sound, t) => notes.push([sound, t]));
		from = end;
	}
	expect(notes).toEqual([
		[0, 0.5],
		[0, 2],
		[12, 2.037],
		[0, 2.1],
	]);
});

function rig() {
	const a = fresh(),
		b = fresh();
	a.rows[0] = b.rows[0] = 0xffff;
	const attacks: number[][] = [];
	const transport = new Transport(
		{
			play(sound, when) {
				attacks.push([sound, when]);
			},
			stop() {
				attacks.length = 0;
			},
			cancelFrom(when) {
				for (let i = attacks.length - 1; i >= 0; i--) if (attacks[i]![1]! >= when) attacks.splice(i, 1);
			},
		},
		[a, b],
		[[0], [12]],
		1600,
	);
	return { transport, a, b, attacks };
}
it("replaces a deleted queued hit and preserves the other deck and current tails", () => {
	const { transport, a, attacks } = rig();
	transport.start(0);
	transport.tick(60);
	expect(attacks).toEqual([
		[0, 0.04],
		[12, 0.04],
		[0, 0.14],
		[12, 0.14],
	]);
	a.rows.fill(0);
	transport.edit(61);
	expect(attacks).toEqual([
		[0, 0.04],
		[12, 0.04],
		[12, 0.14],
	]);
	transport.tick(140);
	expect(attacks.at(-1)).toEqual([12, 0.24]);
});
it("keeps both decks in phase through live tempo changes", () => {
	const { transport, attacks } = rig();
	transport.start(1000);
	transport.tick(1120);
	transport.edit(1122, 2400);
	// 90% through step one at 1130. 10% of a 150ms step remains.
	expect(transport.tick(1144)).toBe(0);
	expect(transport.tick(1145)).toBe(1);
	expect(attacks).toEqual([
		[0, 1.04],
		[12, 1.04],
		[0, 1.145],
		[12, 1.145],
	]);
});
it("pauses once, survives a long interruption, resumes both decks and resets", () => {
	const { transport, attacks } = rig();
	transport.start(0);
	transport.pause(1150);
	transport.pause(1230);
	expect(transport.tick(99999)).toBe(11);
	expect(attacks).toEqual([]);
	transport.start(100000);
	expect(transport.tick(100000)).toBe(11);
	expect(transport.tick(100039)).toBe(11);
	expect(transport.tick(100130)).toBe(12);
	expect(attacks).toEqual([
		[0, 100.13],
		[12, 100.13],
		[0, 100.23],
		[12, 100.23],
	]);
	transport.stop();
	transport.start(100200);
	expect(transport.tick(100240)).toBe(0);
});

it("snaps to the nearer swung step, including across the bar boundary", () => {
	const deck = fresh();
	for (const [row, ms] of [69, 70, 169, 170, 1569, 1570, -1].entries()) recordHit(deck, row, row, ms, 1600, true, 70);
	expect(deck.rows.slice(0, 7)).toEqual([1, 2, 2, 4, 0x8000, 1, 1]);
});

it("accents just the selected steps, leaves raw taps alone and silences both kinds of hit on a muted deck", () => {
	const a = fresh(),
		b = fresh();
	a.rows[0] = 3;
	a.accents = [6];
	a.rows[1] = 2;
	recordHit(a, 0, 3, 100, 1600, false, 70);
	b.rows[0] = 1;
	b.muted = true;
	recordHit(b, 1, 13, 105, 1600, false);
	const attacks: number[][] = [];
	let from = 0;
	for (const until of [140, 1600]) {
		schedule(
			[a, b],
			[
				[0, 1],
				[12, 13],
			],
			0,
			1600,
			from,
			until,
			(id, t, gain) => attacks.push([id, t, gain!]),
			70,
		);
		from = until;
	}
	expect(attacks).toEqual([
		[0, 0, 1],
		[3, 0.1, 1],
		[0, 0.14, 1.4],
		[1, 0.14, 1],
	]);
	expect(countHits(b)).toBe(2);
});

it("moves both decks and the playhead together after editing swing in the lookahead", () => {
	const { transport, attacks } = rig();
	transport.start(0);
	transport.tick(60);
	transport.swing = 70;
	transport.edit(61);
	expect(transport.tick(179)).toBe(0);
	expect(transport.tick(180)).toBe(1);
	expect(transport.tick(240)).toBe(2);
	expect(attacks).toEqual([
		[0, 0.04],
		[12, 0.04],
		[0, 0.18],
		[12, 0.18],
		[0, 0.24],
		[12, 0.24],
	]);
	transport.pause(370);
	expect(transport.tick(500)).toBe(2);
	transport.start(800);
	expect(transport.tick(850)).toBe(3);
});

it.each([
	[50, 70, 0.14, 0.38],
	[70, 50, 0.18, 0.34],
])("avoids repeating or losing hits when swing moves from %i to %i across the playhead", (before, after, first, next) => {
	const { transport, b, attacks } = rig();
	b.muted = true;
	transport.swing = before;
	transport.start(0);
	transport.tick(100);
	transport.swing = after;
	transport.edit(150);
	expect(transport.swingAt(110)).toBe(before);
	expect(transport.tick(151)).toBe(before === 50 ? 1 : 0);
	expect(transport.swingAt(200)).toBe(after);
	transport.tick(260);
	expect(attacks).toEqual([
		[0, 0.04],
		[0, first],
		[0, 0.24],
		[0, next],
	]);
});

it("treats an onset exactly at the edit guard as still pending", () => {
	const { transport, b, attacks } = rig();
	b.muted = true;
	transport.start(0);
	transport.tick(100);
	transport.swing = 70;
	transport.edit(172); // Guard ends at 180 ms, the new second step.
	expect(attacks).toEqual([
		[0, 0.04],
		[0, 0.14],
		[0, 0.24],
	]);
});

it("shows both audible decks and places unsnapped taps on the swung playhead", () => {
	const a = fresh(),
		b = fresh();
	a.rows[1] = 4;
	b.hits.push({ phase: 0.07, sound: 3 }, { phase: 0.999, sound: 2 });
	expect(patternMask([a, b], 50)).toBe(0x8006);
	expect(patternMask([a, b], 65)).toBe(0x8005);
	b.muted = true;
	expect(patternMask([a, b], 50)).toBe(4);
	a.muted = true;
	expect(patternMask([a, b], 50)).toBe(0);
});
