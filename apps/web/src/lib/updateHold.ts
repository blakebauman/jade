import { useEffect } from "react";

/**
 * Holds back a new version of the app while a kid is playing or a parent has edits, in this tab and in every other one
 * on the device: they share one service worker and one store.
 */

/** A Web Lock. Those who are busy share it, and an update needs it alone. */
const LOCK = "jade-busy";

let holders = 0;

/** Holds back updates until what it returns is called. In a component, use `useUpdateHold`. */
export function holdUpdate(): () => void {
	let release = () => {};
	const released = new Promise<void>((resolve) => {
		release = resolve;
	});
	let held = true;
	holders++;
	// Refused only as the page goes away, and then there's nothing left to hold.
	void navigator.locks?.request(LOCK, { mode: "shared" }, () => released).catch(() => {});
	return () => {
		if (!held) return;
		held = false;
		holders--;
		release();
	};
}

/** Whether any tab holds updates back. One waiting for the lock counts: it became busy as an update began. */
export async function isUpdateHeld(): Promise<boolean> {
	if (holders > 0) return true;
	if (!navigator.locks) return false;
	const { held = [], pending = [] } = await navigator.locks.query();
	return [...held, ...pending].some((lock) => lock.name === LOCK && lock.mode === "shared");
}

/** Runs an update unless a tab holds it back, and says whether it ran. */
export async function unlessHeld(run: () => Promise<void>): Promise<boolean> {
	if (holders > 0) return false;
	if (!navigator.locks) {
		await run();
		return true;
	}
	return navigator.locks.request(LOCK, { ifAvailable: true }, async (lock) => {
		if (!lock) return false;
		await run();
		return true;
	});
}

/** Holds back updates while `active`: a game, a round, or edits a reload would lose. */
export function useUpdateHold(active: boolean) {
	useEffect(() => (active ? holdUpdate() : undefined), [active]);
}
