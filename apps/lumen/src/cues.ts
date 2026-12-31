import type { CityEvent } from "./sim/city.ts";

/** Sounds that run all the time, each as loud as the moment calls for. */
export const LOOPS = ["day", "night", "street", "high", "storm", "fire", "music"] as const;
export type Loop = (typeof LOOPS)[number];

type Mix = {
	/** How loud it sits, 0 to 1. */
	loud: number;
	/** The shortest gap between two of them, in seconds. */
	gap: number;
	/** A buzz to go with it on a phone that can, in milliseconds: on, off, on… */
	buzz?: number[];
	/** Comes from a place in the city: it's quieter far off, and leans to the side it's on. */
	placed?: boolean;
};
/** Every one-shot sound in the game. Adding one takes a line here and a file of the same name in `assets/audio`. */
export const CUES = {
	road: { loud: 0.5, gap: 0.06, buzz: [8], placed: true },
	zone: { loud: 0.45, gap: 0.05, buzz: [8], placed: true },
	build: { loud: 0.6, gap: 0.12, buzz: [18], placed: true },
	grow: { loud: 0.24, gap: 0.5, placed: true },
	tower: { loud: 0.7, gap: 1.6, buzz: [12, 60, 24], placed: true },
	clear: { loud: 0.5, gap: 0.15, buzz: [14], placed: true },
	error: { loud: 0.5, gap: 0.2, buzz: [10, 40, 10] },
	click: { loud: 0.3, gap: 0.03 },
	open: { loud: 0.4, gap: 0.08 },
	close: { loud: 0.35, gap: 0.08 },
	camera: { loud: 0.6, gap: 0.3 },
	undo: { loud: 0.5, gap: 0.05, buzz: [8] },
	unlock: { loud: 0.85, gap: 1, buzz: [20, 60, 20, 60, 50] },
	firework: { loud: 0.5, gap: 0.2, placed: true },
	train: { loud: 0.4, gap: 5, placed: true },
	alarm: { loud: 0.5, gap: 1.5, buzz: [30, 80, 30] },
	drone: { loud: 0.4, gap: 0.8, placed: true },
	saved: { loud: 0.45, gap: 0.4 },
	thunder: { loud: 0.7, gap: 0.4, buzz: [60] },
	powerdown: { loud: 0.6, gap: 2 },
	powerup: { loud: 0.55, gap: 2 },
	over: { loud: 0.8, gap: 2 },
} as const satisfies Record<string, Mix>;
export type Cue = keyof typeof CUES;

/** What the city's own events sound like. */
export const HEARD: Partial<Record<CityEvent["t"], Cue>> = {
	grow: "grow",
	burnt: "clear",
	fire: "alarm",
	saved: "saved",
	strike: "thunder",
	stormwarn: "alarm",
	storm: "thunder",
	powercut: "powerdown",
	powerback: "powerup",
	debt: "alarm",
	rank: "unlock",
	over: "over",
};

/** A place on the ground, in the view's own units. */
export type Place = { x: number; z: number };
/** What a listener hears about: which sound, where it came from, and how loud and to which side it was worked out to be. */
export type Heard = { cue: Cue; at?: Place; loud: number; pan: number };

/** How a sound at `at` reaches someone looking at `to` from `far` away, with the view turned by `turn`. */
export function reach(at: Place, to: Place & { far: number; turn: number }) {
	const [dx, dz] = [at.x - to.x, at.z - to.z];
	const right = dx * Math.cos(to.turn) - dz * Math.sin(to.turn);
	const wide = 5 + to.far * 0.55;
	const away = Math.hypot(dx, dz) / wide;
	return { pan: Math.max(-0.85, Math.min(0.85, right / wide)), loud: Math.max(0.12, 1 / (1 + away * away * 0.9)) * (1.12 - to.far / 220) };
}
/** How near the street it is: 1 down among the people, 0 up in the clouds. */
export const nearness = (far: number) => Math.max(0, Math.min(1, (34 - far) / 24));
