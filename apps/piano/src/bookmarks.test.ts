import { expect, it } from "vitest";
import { type Bookmark, decodeBookmarks, sizeOf } from "./bookmarks.ts";
import { lessons } from "./lessons.ts";
import { today } from "./path.ts";

const base: Bookmark = {
	index: 14,
	title: lessons[14]!.title,
	style: "Practice",
	step: 1,
	misses: 1,
	missed: [0],
	stageId: 2,
	seconds: 8,
	day: today(),
	range: [1, 3],
	part: "Right",
	loop: true,
	repeats: 3,
};
it("restores a hand and section once, discarding stale or finished entries", () => {
	expect(sizeOf(base)).toBe(2);
	const invalid = [
		{ step: 2 },
		{ range: [3, 1] },
		{ title: "old" },
		{ style: "Rhythm" },
		{ missed: [1, 1] },
		{ seconds: -2 },
		{ index: 99 },
		{ part: "unknown" },
		{ misses: null },
	];
	expect(decodeBookmarks(JSON.stringify([...invalid.map((p) => ({ ...base, ...p })), base, base]))).toEqual([base]);
	expect(decodeBookmarks("{")).toEqual([]);
});
it("keeps the attempt across midnight without crediting yesterday's time", () => {
	expect(decodeBookmarks(JSON.stringify([{ ...base, day: "yesterday" }]))).toEqual([{ ...base, stageId: -1, seconds: 0 }]);
});
it("keeps completed rhythm marks and tolerates checkpoints from older versions", () => {
	const saved = { ...base, style: "Rhythm", range: [0, 0], part: "Both", repeats: 0, step: 3 };
	expect(decodeBookmarks(JSON.stringify([saved]))[0]?.outcomes).toEqual(["Missed", "Unrecorded", "Unrecorded"]);
	const outcomes = ["Missed", "A little early", "On time"];
	expect(decodeBookmarks(JSON.stringify([{ ...saved, outcomes }]))[0]?.outcomes).toEqual(outcomes);
});
