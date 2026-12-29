import { havocGoalKey, havocGoalsMet } from "@jade/core";
import { dayKey } from "./hooks.ts";
import { earnTickets } from "./play.ts";
import { type Finished, played } from "./records.ts";

/** Chaos points scored today on this device, across builds; a new day starts over. */
const storeKey = (childId: string) => `jade.havoc.today.${childId}`;

export function pointsToday(childId: string, day = dayKey()) {
	try {
		const saved = JSON.parse(localStorage.getItem(storeKey(childId)) ?? "null") as { day: string; points: number } | null;
		return saved?.day === day ? Number(saved.points) || 0 : 0;
	} catch {
		return 0;
	}
}

/**
 * Havoc Lab scored: counts it toward today's quests, trophies and point goals, and pays any goal it reached. A goal passed while
 * games are Free is passed for the day, and never pays later. Returns what it finished, for the screen to say.
 */
export function scoredChaos(childId: string, points: number, combo: number, free: boolean): Finished & { tickets: number } {
	const day = dayKey();
	const before = pointsToday(childId, day);
	try {
		localStorage.setItem(storeKey(childId), JSON.stringify({ day, points: before + points }));
	} catch {}
	const met = free ? [] : havocGoalsMet(before, before + points);
	for (const g of met) void earnTickets(childId, havocGoalKey(day, g), g.tickets);
	return { ...played(childId, { game: "havoc", points, combo }, free), tickets: met.reduce((n, g) => n + g.tickets, 0) };
}
