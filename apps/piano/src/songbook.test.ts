import { expect, it } from "vitest";
import { nextPassage, selectPassage } from "./passage.ts";
import { recitalScore } from "./recital.ts";
import type { Outcome } from "./rhythm.ts";
import { beatMap } from "./rhythm.ts";
import { bassAt, collections, openSongs, sectionAt, songs } from "./songbook.ts";

it("matches every section to two complete bars and two low accompaniment cues", () => {
	for (const song of songs) {
		const map = beatMap(song.line.length, song.beats);
		expect(map.total).toBe(24);
		expect(song.beats.filter(Boolean)).toHaveLength(song.line.length);
		expect(song.line.every((n) => n >= 0 && n <= 12)).toBe(true);
		for (const [i, { from, to }] of song.sections.entries()) {
			expect(beatMap(to - from, song.beats, from).total).toBe(8);
			expect(sectionAt(song, [from, to])).toBe(i);
			expect(map.starts[from]).toBe(i * 8);
		}
		expect(song.line.map((_, i) => bassAt(song, i)).filter((n) => n !== undefined)).toEqual(song.bass);
	}
});

it("targets clusters and translates section positions into full song notes", () => {
	expect(selectPassage(8, 8, 80, [], [], [])).toBeUndefined();
	expect(selectPassage(8, 8, 80, [0, 4, 5], [], [])).toMatchObject({ from: 11, to: 14, tempo: 60, target: 80 });
	expect(selectPassage(8, 8, 80, [0, 4], [1, 0, 0, 0, 3], [])).toMatchObject({ from: 11, to: 14 });
	expect(selectPassage(6, 0, 50, [], [], ["On time", "On time", "On time", "On time", "On time", "A little late"])).toMatchObject({
		from: 3,
		to: 6,
		tempo: 30,
	});
});
it("raises the tempo only after a steady pass, slows for misses and stops at the target", () => {
	const first = selectPassage(8, 0, 80, [2], [], [])!;
	const clean: Outcome[] = ["On time", "A little early", "On time"];
	const miss: Outcome[] = ["On time", "Missed", "On time"];
	expect(nextPassage(first, miss, 0)?.tempo).toBe(60);
	expect(nextPassage(first, clean, 1)?.tempo).toBe(60);
	const second = nextPassage(first, clean, 0)!;
	expect(second.tempo).toBe(70);
	expect(nextPassage(second, miss, 0)?.tempo).toBe(60);
	expect(nextPassage(second, ["A little late", "A little early", "On time"], 0)?.tempo).toBe(70);
	const last = nextPassage(second, clean, 0)!;
	expect(last).toMatchObject({ tempo: 80, round: 3 });
	expect(nextPassage(last, clean, 0)).toBeUndefined();
});

it("scores completed notes, centered attacks and extra taps separately", () => {
	expect(recitalScore(["On time", "On time"], 0).score).toBe(100);
	expect(recitalScore(["A little late", "A little early"], 0).score).toBe(75);
	expect(recitalScore(["On time", "On time"], 2).score).toBe(50);
	expect(recitalScore(["On time", "A little early", "Released early", "Missed", "Played through rest"], 0)).toEqual({
		total: 5,
		centered: 1,
		played: 2,
		score: 35,
	});
});

it("introduces each level with two songs and opens its finale at mastery", () => {
	expect([...openSongs([], [])].sort()).toEqual([0, 1, 2, 3, 4, 5]);
	expect(collections.flatMap((c) => [...c.ids, c.finale]).sort()).toEqual(songs.map((_, i) => i));
	for (const { ids, level, finale } of collections) {
		expect(songs[finale]!.level).toBe(level);
		for (const id of ids) {
			expect(songs[id]!.level).toBe(level);
			const scores: number[][] = [],
				takes: number[] = [];
			scores[id] = [79, 100, 79, 100];
			takes[id] = 79;
			expect(openSongs(scores, takes).has(finale)).toBe(false);
			scores[id] = [0, 80, 80, 80];
			expect(openSongs(scores, takes).has(finale)).toBe(true);
			scores[id] = [80, 0, 0, 0];
			expect(openSongs(scores, takes).has(finale)).toBe(true);
			scores[id] = [0, 0, 0, 0];
			takes[id] = 80;
			expect(openSongs(scores, takes).has(finale)).toBe(true);
		}
	}
});
