import { expect, it } from "vitest";
import type { Bookmark } from "./bookmarks.ts";
import { lessons } from "./lessons.ts";
import { creditFavorite, defaults } from "./path.ts";
import { songs } from "./songbook.ts";
import { songPick } from "./songPlan.ts";

it("follows experience, timing goals and trouble notes without sending a player to a locked finale", () => {
	const p = defaults();
	expect(songPick(p, [], [], [])).toMatchObject({ id: 0, section: 0 });
	expect(songPick({ ...p, goal: 4 }, [], [], []).id).toBe(1);
	expect(songPick({ ...p, level: 2, goal: 1 }, [], [], []).id).toBe(5);
	p.weak[11] = 3;
	expect(songPick({ ...p, goal: 4 }, [], [], [])).toMatchObject({ id: 1, section: 1 });
	p.weak[6] = 4;
	expect(songPick({ ...p, level: 2, goal: 1 }, [], [], []).id).toBe(2);
	expect(songPick(p, [], [100], []).id).toBe(3);
	expect(songPick(p, [], [100, 0, 0, 82], []).id).toBe(6);
});
it("resumes saved songs and picks weakest sections, new sections and complete runs", () => {
	const p = defaults();
	const scores = [[0, 91, 62, 75]];
	const saved: Bookmark = {
		index: lessons.length + 1,
		title: songs[1]!.title,
		style: "Practice",
		step: 2,
		range: [7, 13],
		missed: [],
		misses: 0,
		stageId: -1,
		day: p.day,
		seconds: 3,
		loop: false,
		repeats: 0,
		part: "Both",
	};
	expect(songPick(p, scores, [], [saved])).toMatchObject({ id: 1, section: 1, saved });
	expect(songPick(p, scores, [], [])).toMatchObject({ id: 0, section: 1 });
	expect(songPick(p, [[0, 90, 80, 0]], [], [])).toMatchObject({ id: 0, section: 2 });
	expect(songPick(p, [[0, 90, 80, 85]], [], [])).toMatchObject({ id: 0, section: -1 });
	expect(
		songPick(
			p,
			[],
			songs.map((_, i) => (i === 7 ? 80 : 100)),
			[],
		),
	).toMatchObject({ id: 7, section: -1 });
});
it("credits Favorite alone and discards time from prior days", () => {
	const p = { ...defaults(), seconds: [4, 5, 6, 7] };
	expect(creditFavorite(p, 3)).toEqual({ ...p, seconds: [4, 5, 6, 10] });
	expect(creditFavorite({ ...p, day: "past" }, 3).seconds).toEqual([0, 0, 0, 3]);
});
