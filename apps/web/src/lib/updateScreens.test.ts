import { describe, expect, it } from "vitest";
import { isPlaying, showsUpdate } from "./updateScreens.ts";

describe("where a new version is offered, and where a reload would lose play", () => {
	it.each([
		["/profiles", true, false],
		["/profiles/", true, false],
		["/parent", true, false],
		["/parent/lists/new", true, false],
		["/play/k1", true, false],
		["/play/k1/", true, false],
		["/play/k1/games/woods", false, true],
		["/play/k1/games/roxy/place/park", false, true],
		["/play/k1/round/l1/bee", false, true],
		["/play/k1/math/mul", false, true],
		["/play/k1/code/loops", false, true],
		["/play/k1/math", false, false],
		["/play/k1/math/", false, false],
		["/play/k1/games/", false, false],
		["/play/k1/spelling", false, false],
		["/play/k1/results", false, false],
		["/play/k1/profile", false, false],
		["/parents", false, false],
		["/", false, false],
	])("%s: offered %s, playing %s", (path, shows, playing) => {
		expect(showsUpdate(path)).toBe(shows);
		expect(isPlaying(path)).toBe(playing);
	});
});
