import { normalizeWorld, starterWorld, type World } from "@jade/core/roxy";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api.ts";
import { permanent } from "./offline.ts";
import { roxyQuery } from "./roxy.ts";

/**
 * The sky city on this device. Like the look and the home, each change is kept here at once and sent shortly after, or
 * when the device is back online. A world is saved whole: when two devices have both changed it, the last to save wins.
 */

const key = (childId: string) => `jade.roxyworld.${childId}`;
const AUTOSAVE_MS = 1500;
type Draft = { world: World; dirty: boolean };

function read(childId: string): Draft | null {
	try {
		const raw = JSON.parse(localStorage.getItem(key(childId)) ?? "null") as { world: unknown; dirty: boolean } | null;
		const world = raw && normalizeWorld(raw.world);
		return world ? { world, dirty: !!raw.dirty } : null;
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

const save = (childId: string, world: World) => api<World>(`/api/children/${childId}/roxy/world`, { method: "PUT", json: { world } });

export function useWorld(childId: string, server: World | undefined) {
	const qc = useQueryClient();
	const [state, setState] = useState<Draft>(() => {
		const local = read(childId);
		// Offline, the "server" copy is a cached one that can be older than what this device last saved. A copy cached
		// before the sky city existed has no world in it at all.
		return local && (local.dirty || !navigator.onLine)
			? local
			: { world: (server && normalizeWorld(server)) ?? local?.world ?? starterWorld(), dirty: false };
	});
	const latest = useRef(state);
	const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const sending = useRef<Promise<void>>(Promise.resolve());

	const send = useCallback(async () => {
		const d = latest.current;
		if (!d.dirty || !navigator.onLine) return;
		try {
			const saved = await save(childId, d.world);
			qc.setQueryData(roxyQuery(childId).queryKey, (old) => old && { ...old, world: saved });
		} catch (err) {
			// Offline or a hiccup: kept here, and the next change or reconnect tries again. Refused: sending it again never
			// helps, but it's the kid's room, so what's on screen stays.
			if (!permanent(err)) return;
		}
		if (latest.current !== d) return;
		latest.current = { world: d.world, dirty: false };
		write(childId, latest.current);
	}, [childId, qc]);
	/** One at a time, so an older save can't land after a newer one. */
	const flush = useCallback(() => {
		sending.current = sending.current.then(send);
		return sending.current;
	}, [send]);

	const set = useCallback(
		(next: World) => {
			if (next === latest.current.world) return;
			latest.current = { world: next, dirty: true };
			write(childId, latest.current);
			setState(latest.current);
			clearTimeout(timer.current);
			timer.current = setTimeout(flush, AUTOSAVE_MS);
		},
		[childId, flush],
	);
	/** The world as it is now, for a change made outside a render. */
	const now = useCallback(() => latest.current.world, []);

	useEffect(() => {
		const online = () => void flush();
		window.addEventListener("online", online);
		void flush();
		return () => {
			window.removeEventListener("online", online);
			clearTimeout(timer.current);
			void flush();
		};
	}, [flush]);

	return { world: state.world, set, now };
}
