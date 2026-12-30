/** Walking with the keyboard or the touch stick, in screen terms: x right, y up the screen, each -1…1. */
export type DriveInput = { x: number; y: number; hop: boolean };

export const STILL: DriveInput = { x: 0, y: 0, hop: false };

const UP = new Set(["ArrowUp", "KeyW"]);
const DOWN = new Set(["ArrowDown", "KeyS"]);
const LEFT = new Set(["ArrowLeft", "KeyA"]);
const RIGHT = new Set(["ArrowRight", "KeyD"]);
/** The keys walking listens to (`KeyboardEvent.code`, so it works the same on any keyboard layout). */
export const DRIVE_KEYS = new Set([...UP, ...DOWN, ...LEFT, ...RIGHT, "Space"]);

const any = (pressed: ReadonlySet<string>, keys: Set<string>) => [...keys].some((k) => pressed.has(k));

/** The keys held down, as a direction no longer than 1 (so walking diagonally isn't faster). */
export function keysToInput(pressed: ReadonlySet<string>): DriveInput {
	const x = (any(pressed, RIGHT) ? 1 : 0) - (any(pressed, LEFT) ? 1 : 0);
	const y = (any(pressed, UP) ? 1 : 0) - (any(pressed, DOWN) ? 1 : 0);
	const len = Math.hypot(x, y);
	return { x: len > 1 ? x / len : x, y: len > 1 ? y / len : y, hop: pressed.has("Space") };
}
