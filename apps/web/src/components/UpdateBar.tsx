import { useLocation } from "@tanstack/react-router";
import { useEffect, useState, useSyncExternalStore } from "react";
import { isUpdateHeld } from "#/lib/updateHold.ts";
import { showsUpdate } from "#/lib/updateScreens.ts";
import { updates } from "#/lib/updates.ts";

/** An installed app can stay open for days, so it looks by itself. */
const LOOK_EVERY_MS = 60 * 60_000;
/** How often to ask whether a tab is busy, while there's something to offer. */
const ASK_EVERY_MS = 1000;

const never = () => () => {};

/** Looks for new versions of the app, and offers one where a reload loses nothing and no tab is busy. */
export function UpdateBar() {
	const ready = useSyncExternalStore(updates?.onChange ?? never, () => updates?.isReady() ?? false);
	const here = useLocation({ select: (l) => showsUpdate(l.pathname) });
	const [free, setFree] = useState(false);
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		const look = () => {
			if (document.visibilityState === "visible") void updates?.look();
		};
		const timer = setInterval(look, LOOK_EVERY_MS);
		document.addEventListener("visibilitychange", look);
		window.addEventListener("online", look);
		return () => {
			clearInterval(timer);
			document.removeEventListener("visibilitychange", look);
			window.removeEventListener("online", look);
		};
	}, []);

	useEffect(() => {
		if (!ready || !here) return;
		let gone = false;
		const ask = async () => {
			const held = await isUpdateHeld();
			if (!gone) setFree(!held);
		};
		void ask();
		const timer = setInterval(ask, ASK_EVERY_MS);
		return () => {
			gone = true;
			clearInterval(timer);
			setFree(false);
		};
	}, [ready, here]);

	const offered = ready && free;
	async function update() {
		setBusy(true);
		// False when a tab became busy just then: the page stays, and the offer comes back once it's free.
		if (!(await updates?.apply())) setBusy(false);
	}
	// Nowhere else, so a game has only its own status to read out.
	if (!here) return null;
	return (
		<div className={offered ? "pointer-events-none sticky bottom-0 z-20 flex justify-center px-safe-4 pt-3 pb-safe-4" : undefined}>
			<div
				className={
					offered
						? "pointer-events-auto flex flex-wrap items-center justify-center gap-x-5 gap-y-2 rounded-[1.25rem] border border-page-line bg-page-raised py-2 pr-2 pl-5 shadow-lg"
						: undefined
				}
			>
				{/* Here before there's anything to say: a screen reader only says what changes in a status it already knows. */}
				<p role="status" data-update-status className="font-medium">
					{offered && "A new version is ready."}
				</p>
				{offered && (
					<button type="button" className="key" data-variant="go" disabled={busy} onClick={update}>
						{busy ? "Updating…" : "Update now"}
					</button>
				)}
			</div>
		</div>
	);
}
