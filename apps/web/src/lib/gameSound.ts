import { useSyncExternalStore } from "react";

/**
 * One sound setting for every game, kept on the device: muting Gobble Town mutes Jelly Blocks too. Each game's `sound.ts`
 * follows it (`onMute`) and turns its own output down.
 */
const KEY = "jade.games.muted";

let muted = read();
const listeners = new Set<(muted: boolean) => void>();

function read() {
	try {
		return localStorage.getItem(KEY) === "1";
	} catch {
		return false;
	}
}

export const isMuted = () => muted;

export function setMuted(m: boolean) {
	muted = m;
	try {
		localStorage.setItem(KEY, m ? "1" : "0");
	} catch {}
	for (const l of listeners) l(m);
}

/** Calls back whenever sound is turned off or on. Returns the way to stop. */
export function onMute(cb: (muted: boolean) => void) {
	listeners.add(cb);
	return () => {
		listeners.delete(cb);
	};
}

/** Whether games are muted, and a switch for it. */
export function useMuted(): [boolean, () => void] {
	return [useSyncExternalStore(onMute, isMuted), () => setMuted(!muted)];
}
