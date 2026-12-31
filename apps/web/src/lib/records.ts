import {
	addRecords,
	type Level,
	levelAt,
	levelPoints,
	type PlayGame,
	type PlayRecords,
	type Quest,
	type QuestEvent,
	RECORD_KEYS,
	type RecordKey,
	type Reward,
	recordsOf,
	rewardsBetween,
	type Trophy,
	trophiesEarned,
} from "@jade/core";
import { FINDS } from "@jade/core/roxy";
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { api } from "./api.ts";
import { questEvent } from "./quests.ts";

/**
 * A kid's numbers from the games (`RECORDS` in @jade/core): what this device has counted (`own`), and what the account
 * says everything else has (`others`). They show and earn trophies offline; the account gets this device's totals soon
 * after, and as it only ever keeps the higher number, sending them again changes nothing.
 */
type Saved = {
	own: PlayRecords;
	others: PlayRecords /** Trophies, and what their level opened, that the kid has seen on their page. */;
	seen: string[];
};

const CHANGED = "jade:records";
const storeKey = (childId: string) => `jade.records.${childId}`;
/** Bests the games keep for themselves, from before there were records. They read them, so an account's best goes back in. */
const BESTS = {
	"gobble.best": "jade.gobble.best.",
	"jelly.best": "jade.jelly.best.",
	"phoenix.best": "jade.phoenix.best.",
	"ridge.best": "jade.ridge.best.",
	"havoc.best": "jade.havoc.best.",
	"woods.nights": "jade.woods.nights.",
} as const satisfies Partial<Record<RecordKey, string>>;
const bests = Object.entries(BESTS) as [keyof typeof BESTS, string][];

function get(key: string) {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}
function put(key: string, value: string) {
	try {
		localStorage.setItem(key, value);
	} catch {
		// Storage blocked: it lasts as long as the page.
	}
}

function read(childId: string): Saved {
	let saved: Partial<Saved> = {};
	try {
		saved = (JSON.parse(get(storeKey(childId)) ?? "{}") as Partial<Saved> | null) ?? {};
	} catch {
		// Unreadable: the account still has what was sent.
	}
	const kept = Object.fromEntries(bests.map(([k, at]) => [k, Math.floor(Number(get(at + childId))) || 0]).filter(([, n]) => n));
	return { own: addRecords(saved.own ?? {}, kept as PlayRecords), others: saved.others ?? {}, seen: saved.seen ?? [] };
}

function write(childId: string, s: Saved) {
	put(storeKey(childId), JSON.stringify(s));
	window.dispatchEvent(new Event(CHANGED));
}

const total = (s: Saved) => addRecords(s.others, s.own);

/** This device, to the account: its numbers are kept apart from other devices', so they can be added up. */
function deviceId() {
	const id = get("jade.device") ?? crypto.randomUUID();
	put("jade.device", id);
	return id;
}

/** Sends this device's numbers and takes in the rest. Offline, or if it can't, the next one does it. */
export async function syncRecords(childId: string) {
	clearTimeout(timers.get(childId));
	timers.delete(childId);
	if (!navigator.onLine) return;
	const { own } = read(childId);
	const records = Object.fromEntries(RECORD_KEYS.flatMap((k) => (own[k] ? [[k, own[k]]] : [])));
	try {
		const got = await api<Pick<Saved, "others"> & { mine: PlayRecords }>(`/api/children/${childId}/records`, {
			method: "POST",
			json: { device: deviceId(), records },
		});
		// Read again: more may have been counted while it was away.
		const now = read(childId);
		const mine = { ...now.own };
		for (const [k, n] of Object.entries(got.mine) as [RecordKey, number][]) mine[k] = Math.max(mine[k] ?? 0, n);
		const next = { ...now, own: mine, others: got.others };
		const all = total(next);
		for (const [k, at] of bests) if (all[k]) put(at + childId, String(all[k]));
		write(childId, next);
	} catch {
		// Kept on the device.
	}
}

const SOON_MS = 20_000;
const timers = new Map<string, ReturnType<typeof setTimeout>>();

/** What something done in a game finished, and how far it took the kid's level. */
export type Finished = { quests: Quest[]; trophies: Trophy[]; level: { was: Level; now: Level; points: number } | null };
export const NOTHING: Finished = { quests: [], trophies: [], level: null };

/** Counts something done, and returns the trophies and level it earned. */
export function record(childId: string, more: PlayRecords): Finished {
	const was = read(childId);
	const next = { ...was, own: addRecords(was.own, more) };
	const before = new Set(trophiesEarned(total(was)).map((t) => t.id));
	write(childId, next);
	if (!timers.has(childId))
		timers.set(
			childId,
			setTimeout(() => void syncRecords(childId), SOON_MS),
		);
	const [from, to] = [levelPoints(total(was)), levelPoints(total(next))];
	return {
		quests: [],
		trophies: trophiesEarned(total(next)).filter((t) => !before.has(t.id)),
		level: { was: levelAt(from), now: levelAt(to), points: to - from },
	};
}

/** A game reports something: counts it toward today's quests, and the kid's trophies and level. Returns what it finished. */
export function played(childId: string, e: QuestEvent, free: boolean): Finished {
	return { ...record(childId, recordsOf(e)), quests: questEvent(childId, e, free) };
}

/** What `played` finished, in a line for a game that has no results screen. */
export const newsOf = ({ quests, trophies, level }: Finished) =>
	[
		...trophies.map((t) => `New trophy: ${t.label}!`),
		...(level && level.now.level > level.was.level ? [`Level ${level.now.level}!`] : []),
		...quests.map((q) => `Quest done: ${q.label}!`),
	].join(" ");

/** What a kid's level has opened, by the name it's remembered as seen under. */
const rewardKey = (r: Reward) => `${r.kind}:${r.id}`;
const opened = (records: PlayRecords) => rewardsBetween(1, levelAt(levelPoints(records)).level);

/** Remembers that the kid has seen every trophy they have, and everything their level has opened. */
export function seeTrophies(childId: string) {
	const s = read(childId);
	const ids = [...trophiesEarned(total(s)).map((t) => t.id), ...opened(total(s)).map(rewardKey)];
	if (ids.some((id) => !s.seen.includes(id))) write(childId, { ...s, seen: ids });
}

const subscribe = (cb: () => void) => {
	window.addEventListener(CHANGED, cb);
	window.addEventListener("storage", cb);
	return () => {
		window.removeEventListener(CHANGED, cb);
		window.removeEventListener("storage", cb);
	};
};

/** The kid's numbers from every device, their level, and the trophies and rewards they haven't looked at yet. Brings the account up to date. */
export function useRecords(childId: string) {
	const raw = useSyncExternalStore(
		subscribe,
		useCallback(() => get(storeKey(childId)), [childId]),
	);
	useEffect(() => void syncRecords(childId), [childId]);
	return useMemo(() => {
		const s = read(childId);
		const records = total(s);
		return {
			records,
			level: levelAt(levelPoints(records)),
			fresh: trophiesEarned(records).filter((t) => !s.seen.includes(t.id)),
			freshRewards: opened(records).filter((r) => !s.seen.includes(rewardKey(r))),
		};
	}, [childId, raw]);
}

const TICK_S = 5;

/** Counts the time a game is open and in view, for the favorite, and sends what's been counted on the way out. */
export function useGameTime(childId: string, game: PlayGame | null) {
	useEffect(() => {
		if (!game) return;
		const tick = setInterval(() => {
			if (document.visibilityState === "visible") record(childId, { [`${game}.time`]: TICK_S });
		}, TICK_S * 1000);
		const send = () => void syncRecords(childId);
		const onHide = () => document.visibilityState === "hidden" && send();
		document.addEventListener("visibilitychange", onHide);
		window.addEventListener("online", send);
		return () => {
			clearInterval(tick);
			document.removeEventListener("visibilitychange", onHide);
			window.removeEventListener("online", send);
			send();
		};
	}, [childId, game]);
}

/** A game's best, in a line for its tile and the kid's page. */
export function bestLine(game: PlayGame, r: PlayRecords): string | undefined {
	const n = (k: keyof PlayRecords) => r[k] ?? 0;
	switch (game) {
		case "woods":
			return n("woods.nights") > 0 ? `${n("woods.nights")} ${n("woods.nights") === 1 ? "night" : "nights"} by the fire` : undefined;
		case "town":
			return n("town.finds") > 0 || n("town.visits") > 0 ? `${n("town.finds")} of ${FINDS.length} found` : undefined;
		case "roxy":
			return n("roxy.items") > 0
				? `${n("roxy.items")} ${n("roxy.items") === 1 ? "thing" : "things"} unlocked`
				: n("roxy.tries") > 0
					? "Dressed up"
					: undefined;
		case "piano":
			return n("piano.goes") > 0 ? `Best accuracy: ${n("piano.accuracy")}%` : undefined;
		case "lumen":
			return n("lumen.people") > 0 ? `Biggest city: ${n("lumen.people").toLocaleString()}` : undefined;
		case "bloom":
			return n("bloom.saved") > 0 ? `${n("bloom.saved")} ${n("bloom.saved") === 1 ? "picture" : "pictures"} saved` : undefined;
		case "squishy":
			return n("squishy.made") > 0 ? `${n("squishy.made")} ${n("squishy.made") === 1 ? "squishy" : "squishies"} made` : undefined;
		default:
			return n(`${game}.best`) > 0 ? `Best: ${n(`${game}.best`).toLocaleString()}` : undefined;
	}
}
