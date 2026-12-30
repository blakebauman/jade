import { normalizeWorld, starterWorld, type World } from "@jade/core/roxy";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api.ts";
import { permanent } from "./offline.ts";
import { roxyQuery } from "./roxy.ts";

/**
 * The sky city on this device. Like the look and the home, each change is kept here at once and sent shortly after, or
 * when the device is back online. A world is saved whole: when two devices have both changed it, the last to save wins.
 *
 * `at` is when the server last saved this device's copy. A copy from the server is only taken when it's newer: the
 * service worker or a slow answer can hand over one from before this device's last save.
 */

const key = (childId: string) => `jade.roxyworld.${childId}`;
const AUTOSAVE_MS = 1500;
type Draft = { world: World; dirty: boolean; at: number };

function read(childId: string): Draft | null {
	try {
		const raw = JSON.parse(localStorage.getItem(key(childId)) ?? "null") as { world: unknown; dirty: boolean; at?: number } | null;
		const world = raw && normalizeWorld(raw.world);
		return world ? { world, dirty: !!raw.dirty, at: raw.at ?? 0 } : null;
	} catch {
		return null;
	}
}
function write(childId: string, d: Draft) {
	try {
		localStorage.setItem(key(childId), JSON.stringify(d));
	} catch {
		// Storage full or blocked: the server copy still saves.
	}
}

const save = (childId: string, world: World) =>
	api<{ world: World; at: number }>(`/api/children/${childId}/roxy/world`, { method: "PUT", json: { world } });

/** Each kid's draft and the save on its way, shared by every place: going to another one doesn't start a second line of saves. */
type Desk = { draft: Draft; sending: Promise<void>; timer?: ReturnType<typeof setTimeout> };
const desks = new Map<string, Desk>();

function deskOf(childId: string, server: World | undefined, serverAt: number): Desk {
	const old = desks.get(childId);
	const local = old?.draft.dirty ? old.draft : (read(childId) ?? old?.draft);
	const theirs = server && normalizeWorld(server);
	const newer = theirs && (!local || (!local.dirty && serverAt > local.at));
	const draft = newer ? { world: theirs, dirty: false, at: serverAt } : (local ?? { world: starterWorld(), dirty: false, at: 0 });
	const desk = old ?? { draft, sending: Promise.resolve() };
	desk.draft = draft;
	desks.set(childId, desk);
	return desk;
}

export function useWorld(childId: string, server: World | undefined, serverAt = 0) {
	const qc = useQueryClient();
	const [desk] = useState(() => deskOf(childId, server, serverAt));
	const [world, setWorld] = useState(desk.draft.world);

	const send = useCallback(async () => {
		const d = desk.draft;
		if (!d.dirty || !navigator.onLine) return;
		let { at } = d;
		try {
			const saved = await save(childId, d.world);
			at = saved.at;
			qc.setQueryData(roxyQuery(childId).queryKey, (old) => old && { ...old, world: saved.world, worldAt: at });
		} catch (err) {
			// Offline or a hiccup: kept here, and the next change or reconnect tries again. Refused: sending it again never
			// helps, but it's the kid's room, so what's on screen stays.
			if (!permanent(err)) return;
		}
		// Changed since, here or in the next place: that still has to go.
		desk.draft = desk.draft.world === d.world ? { world: d.world, dirty: false, at } : { ...desk.draft, at };
		write(childId, desk.draft);
	}, [childId, desk, qc]);
	/** One at a time, so an older save can't land after a newer one. */
	const flush = useCallback(() => {
		desk.sending = desk.sending.then(send);
		return desk.sending;
	}, [desk, send]);

	const set = useCallback(
		(next: World) => {
			if (next === desk.draft.world) return;
			desk.draft = { world: next, dirty: true, at: desk.draft.at };
			write(childId, desk.draft);
			setWorld(next);
			clearTimeout(desk.timer);
			desk.timer = setTimeout(flush, AUTOSAVE_MS);
		},
		[childId, desk, flush],
	);
	/** The world as it is now, for a change made outside a render. */
	const now = useCallback(() => desk.draft.world, [desk]);

	useEffect(() => {
		const online = () => void flush();
		window.addEventListener("online", online);
		void flush();
		return () => {
			window.removeEventListener("online", online);
			clearTimeout(desk.timer);
			void flush();
		};
	}, [desk, flush]);

	return { world, set, now };
}

/** For tests: as if the app had just been opened. */
export const forgetWorlds = () => desks.clear();
