import { describe, expect, it } from "vitest";
import { HAVOC_GOALS, havocGoalKey, havocGoalsMet } from "../havoc.ts";
import { MAX_TICKETS_PER_GO } from "../play.ts";
import { emptyQuestDay, QUESTS, questDone, recordQuestEvent } from "../quests.ts";

describe("Havoc Lab's day", () => {
	it("meets each goal once as the points climb, and two at once in a big blast", () => {
		const [a, b] = HAVOC_GOALS as [(typeof HAVOC_GOALS)[0], (typeof HAVOC_GOALS)[0]];
		expect(havocGoalsMet(0, a.points - 1)).toEqual([]);
		expect(havocGoalsMet(a.points - 1, a.points)).toEqual([a]);
		expect(havocGoalsMet(a.points, a.points + 1)).toEqual([]);
		expect(havocGoalsMet(0, b.points)).toEqual([a, b]);
	});

	it("pays under keys the earn route takes, never past a go's cap", () => {
		for (const g of HAVOC_GOALS) {
			expect(havocGoalKey("2026-12-28", g)).toMatch(/^[a-z]+:[\w-]{1,64}$/);
			expect(g.tickets).toBeLessThanOrEqual(MAX_TICKETS_PER_GO);
		}
	});

	it("counts chaos toward quests: points add up, a combo is the best one", () => {
		const quests = QUESTS.filter((q) => q.game === "havoc");
		let s = emptyQuestDay("2026-12-28");
		s = recordQuestEvent(s, quests, { game: "havoc", points: 39_900, combo: 4 }).state;
		s = recordQuestEvent(s, quests, { game: "havoc", points: 100, combo: 3 }).state;
		expect(quests.filter((q) => questDone(q, s)).map((q) => q.id)).toEqual(["havoc-play", "havoc-points"]);
		expect(recordQuestEvent(s, quests, { game: "havoc", points: 0, combo: 12 }).done.map((q) => q.id)).toEqual(["havoc-combo"]);
	});
});
