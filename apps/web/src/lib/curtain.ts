import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";
import type { GameId } from "./wall.ts";

/**
 * The loading screen every game opens behind: one curtain with the game's art and logo, over all the routes, so it stays
 * put while the page under it changes. Pressing a tile raises it from that tile; a game's screen opened any other way
 * raises it itself (`GameLoading`). It lifts once the game's screen is there and nothing in it is still loading.
 */
export type Box = { left: number; top: number; width: number; height: number };
/** Where the curtain grows from: the tile's picture and the logo on it. */
export type From = { tile: Box; logo?: Box; src?: string };
export type Curtain = { id: GameId; from?: From; label?: string; lifting: boolean };

/** Up at least this long, so it never just flashes. */
export const MIN_UP_MS = 700;
/** It never strands a kid: whatever happens, it's gone by now and the screen under it says what's wrong. */
export const MAX_UP_MS = 20_000;

let curtain: Curtain | null = null;
let raisedAt = 0;
let loading = 0;
/** A game's screen is under it. */
let arrived = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let giveUp: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: Curtain | null) {
	curtain = next;
	for (const l of listeners) l();
}

export const curtainNow = () => curtain;

/** Something is about to open. `from` is what was pressed. */
export function raise(id: GameId, from?: From, label?: string) {
	clearTimeout(timer);
	clearTimeout(giveUp);
	raisedAt = Date.now();
	arrived = false;
	giveUp = setTimeout(lift, MAX_UP_MS);
	set({ id, from, label, lifting: false });
}

function lift() {
	clearTimeout(timer);
	clearTimeout(giveUp);
	if (curtain && !curtain.lifting) set({ ...curtain, lifting: true });
}

/** Lifts it if the game is ready, once it has been up long enough. */
function check() {
	clearTimeout(timer);
	if (!curtain || curtain.lifting || !arrived || loading > 0) return;
	timer = setTimeout(lift, Math.max(0, raisedAt + MIN_UP_MS - Date.now()));
}

/** A game's screen has opened under it. */
export function arrive() {
	arrived = true;
	check();
}

/** Something in the game started loading. Returns what to call when it has loaded. */
export function load(id: GameId, label?: string) {
	loading++;
	// Already up for this game (its tile was pressed): only the words are news. Otherwise raise it now.
	if (curtain?.id === id && !curtain.lifting) set({ ...curtain, label });
	else {
		const was = arrived;
		raise(id, undefined, label);
		arrived = was;
	}
	let done = false;
	return () => {
		if (done) return;
		done = true;
		loading--;
		check();
	};
}

/** Takes it away: it has finished lifting, or the kid ended up somewhere that isn't a game. */
export function drop() {
	clearTimeout(timer);
	clearTimeout(giveUp);
	arrived = false;
	if (curtain) set(null);
}

const subscribe = (cb: () => void) => {
	listeners.add(cb);
	return () => {
		listeners.delete(cb);
	};
};
export const useCurtain = () => useSyncExternalStore(subscribe, curtainNow);

/** For a game's screen: lets the curtain lift once everything in it has loaded. */
export function useArrive() {
	useEffect(() => {
		arrive();
		return () => {
			arrived = false;
		};
	}, []);
}

/** For what stands in while a game loads: keeps the curtain up until it goes. */
export function useLoading(id: GameId, label?: string) {
	useLayoutEffect(() => load(id, label), [id, label]);
}

/** What the curtain needs from a pressed tile or thumbnail. */
export function boxesOf(el: Element): From {
	const box = (e: Element): Box => {
		const { left, top, width, height } = e.getBoundingClientRect();
		return { left, top, width, height };
	};
	const logo = el.querySelector(".tile-logo, .tile-lettering");
	return { tile: box(el), logo: logo ? box(logo) : undefined, src: el.querySelector("img")?.currentSrc };
}
