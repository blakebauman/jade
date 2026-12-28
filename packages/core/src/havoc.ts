/**
 * Havoc Lab is a sandbox: a go never ends, so it pays at a few chaos-point goals a day instead, each once. Points add up
 * across the day's builds, and starting a chamber over never makes a goal pay again.
 */
export type HavocGoal = { points: number; tickets: number };

/** Setting off the starting chamber scores about 6,000. */
export const HAVOC_GOALS: readonly HavocGoal[] = [
	{ points: 10_000, tickets: 5 },
	{ points: 50_000, tickets: 10 },
	{ points: 150_000, tickets: 15 },
];

/** The goals passed going from `before` to `after` points in a day. */
export const havocGoalsMet = (before: number, after: number) => HAVOC_GOALS.filter((g) => before < g.points && after >= g.points);

/** The ticket key a goal pays under: once per kid per day. */
export const havocGoalKey = (day: string, g: HavocGoal) => `havoc:${day}-${g.points}`;
