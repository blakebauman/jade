import { at, type City, day } from "./sim/city.ts";
import { KIND, RANKS, SIZE, STORM, STORM_RANK } from "./sim/data.ts";
import type { Lens } from "./view/view.ts";

export type Tool = "look" | "road" | "skyway" | "homes" | "shops" | "works" | "clear" | import("./sim/data.ts").CivicId;
export type Goal = {
	id: string;
	text: string;
	/** The tool that does it, picked when the goal is tapped. */
	tool?: Tool;
	lens?: Lens;
	/** Tiles that glow to say "here". */
	hint?: number[];
	/** First steps pick their own tool up. */
	first?: boolean;
	urgent?: boolean;
	have?: number;
	need?: number;
};

const tally = (c: City, k: number) => c.kind.reduce((n, v) => n + (v === k ? 1 : 0), 0);
const free = (c: City, tiles: number[]) =>
	tiles.filter((i) => c.ground[i] && (c.kind[i] === KIND.empty || (c.kind[i]! <= KIND.works && !c.level[i] && c.kind[i] !== KIND.road)));
const area = (x0: number, y0: number, x1: number, y1: number) => {
	const list: number[] = [];
	for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) list.push(at(x, y));
	return list;
};

/** What to do next: the first steps one at a time, then the most pressing problem, then the next ring of the spire. */
export function goalFor(c: City): Goal {
	const homes = tally(c, KIND.homes);
	const works = tally(c, KIND.works);
	const shops = tally(c, KIND.shops);
	const t = c.totals;
	if (c.rank === 0) {
		if (homes < 6)
			return {
				id: "homes",
				text: "Drag over the glowing land to paint homes",
				tool: "homes",
				hint: free(c, area(29, 20, 30, 25)),
				first: true,
			};
		if (!t.made)
			return {
				id: "wind",
				text: "Homes need power. Put a wind turbine by the road",
				tool: "wind",
				hint: free(c, [at(32, 26)]),
				first: true,
			};
		if (works < 4)
			return {
				id: "works",
				text: "People need jobs. Paint some works across the road",
				tool: "works",
				hint: free(c, area(32, 19, 33, 23)),
				first: true,
			};
		if (shops < 3 && t.people > 25)
			return {
				id: "shops",
				text: "They want somewhere to shop. Paint some shops",
				tool: "shops",
				hint: free(c, area(29, 16, 30, 19)),
				first: true,
			};
	}
	const trouble = problem(c);
	if (trouble) return trouble;
	const next = RANKS[c.rank + 1];
	if (next)
		return {
			id: `rank${c.rank + 1}`,
			text: `Reach ${next.people.toLocaleString()} people to light ring ${c.rank + 1} of the spire`,
			have: t.people,
			need: next.people,
			...(roomLeft(c) ? {} : { tool: c.demand.homes > 0.15 ? "road" : undefined }),
		};
	return { id: "free", text: "Every ring is lit. Build the bay you want" };
}

const roomLeft = (c: City) => {
	for (let i = 0; i < SIZE; i++) if (c.kind[i]! >= KIND.homes && c.kind[i]! <= KIND.works && !c.level[i]) return true;
	return false;
};

function problem(c: City): Goal | null {
	const t = c.totals;
	if (c.debt > 0) return { id: "debt", text: "You’re out of money. Raise taxes, take the loan or close something", urgent: true };
	if (t.dark > 0 && t.used > t.made)
		return {
			id: "dark",
			text: `The city needs ${(t.used - t.made).toLocaleString()} more power`,
			tool: "wind",
			lens: "power",
			urgent: true,
		};
	const today = day(c);
	if (c.rank >= STORM_RANK && c.stormAt > today && c.stormAt - today <= STORM.warn)
		return {
			id: "storm",
			text: `Ion storm in ${c.stormAt - today} days. Drone hubs shield what’s near them`,
			tool: "hub",
			lens: "safety",
			urgent: true,
		};
	if (t.people < 40) return null;
	let [cut, jam, roads, smoke, homes, noSchool, noClinic] = [0, 0, 0, 0, 0, 0, 0];
	for (let i = 0; i < SIZE; i++) {
		const k = c.kind[i]!;
		if (k === KIND.road) {
			roads++;
			if (c.traffic[i]! > 95) jam++;
		}
		if (k < KIND.homes || k > KIND.works || !c.level[i]) continue;
		if (!c.linked[i]) cut++;
		if (k !== KIND.homes) continue;
		homes++;
		if (c.smoke[i]! > 28) smoke++;
		if (c.school[i]! < 40) noSchool++;
		if (c.clinic[i]! < 40) noClinic++;
	}
	if (cut > 3) return { id: "cut", text: "Some places can’t reach the highway. Join their roads up", tool: "road" };
	if (t.happy < 45) return { id: "sad", text: "People aren’t happy. Tap a home to see why", lens: "happy", urgent: true };
	if (smoke > homes * 0.25) return { id: "smoke", text: "Smoke is reaching homes. Parks clean the air", tool: "park", lens: "smoke" };
	if (jam > Math.max(6, roads * 0.08))
		return {
			id: "jam",
			text: c.rank >= 2 ? "Roads are jammed. Try a skyway or a maglev station" : "Roads are jammed. Add another way through",
			tool: c.rank >= 2 ? "skyway" : "road",
			lens: "traffic",
		};
	const best = (["homes", "shops", "works"] as const).reduce((a, b) => (c.demand[b] > c.demand[a] ? b : a));
	let empty = 0;
	for (let i = 0; i < SIZE; i++) if (c.kind[i] === KIND[best] && !c.level[i]) empty++;
	if (c.demand[best] > 0.45 && empty < 4)
		return {
			id: `want-${best}`,
			text:
				best === "homes"
					? "More people want to move in. Paint homes"
					: best === "shops"
						? "The city could use more shops"
						: "People need more jobs. Paint works",
			tool: best,
		};
	if (c.rank >= 2 && noSchool > homes * 0.6 && t.people > 500)
		return { id: "school", text: "Homes need a Learning campus nearby to grow taller", tool: "school", lens: "school" };
	if (c.rank >= 3 && noClinic > homes * 0.7)
		return { id: "clinic", text: "A Healing centre lets homes become towers", tool: "clinic", lens: "clinic" };
	return null;
}
