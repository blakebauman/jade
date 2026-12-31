import type { Volumes } from "./sound.ts";
import type { Quality } from "./view/quality.ts";

/** Browser storage that never throws: blocked or full, the game still plays. */
export const read = (key: string) => {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
};
export const write = (key: string, value: string) => {
	try {
		localStorage.setItem(key, value);
		return true;
	} catch {
		return false;
	}
};
export const drop = (key: string) => {
	try {
		localStorage.removeItem(key);
	} catch {}
};

export type Settings = {
	volumes: Volumes;
	muted: boolean;
	quality: Quality;
	/** Phones buzz along with what's built. */
	buzz: boolean;
	/** The little map stays out on screens with room for it. */
	map: boolean;
};
const KEY = "lumen.settings.v1";
const START: Settings = {
	volumes: { all: 0.8, effects: 0.9, city: 0.7, music: 0.5 },
	muted: false,
	quality: "auto",
	buzz: true,
	map: true,
};
/** Sound and picture settings belong to the device, not the city. */
export function readSettings(): Settings {
	try {
		const s = JSON.parse(read(KEY) ?? "{}") as Partial<Settings>;
		return { ...START, ...s, volumes: { ...START.volumes, ...s.volumes } };
	} catch {
		return START;
	}
}
export const writeSettings = (s: Settings) => write(KEY, JSON.stringify(s));

export const SLOTS = [1, 2, 3] as const;
export type Slot = (typeof SLOTS)[number];
export type Shelf = { people: number; day: number; rank: number; when: number };
