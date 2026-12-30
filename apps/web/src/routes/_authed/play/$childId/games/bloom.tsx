import type { BloomCreatorMode } from "@jade/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Pause } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { GameLogo } from "#/components/home/GameLogo.tsx";
import { PauseMenu } from "#/components/play/PauseMenu.tsx";
import { GameLoading } from "#/components/roxy/GameLoading.tsx";
import { GameScreen } from "#/components/roxy/GameScreen.tsx";
import { api } from "#/lib/api.ts";
import { useMuted } from "#/lib/gameSound.ts";
import { usePlayClockValue } from "#/lib/play.ts";
import { parentQuery } from "#/lib/queries.ts";
import { record } from "#/lib/records.ts";
import { orReload } from "#/lib/recover.ts";

const Paperbloom = lazy(() => orReload(import("@jade/bloom")).then(({ Paperbloom }) => ({ default: Paperbloom })));

export const Route = createFileRoute("/_authed/play/$childId/games/bloom")({ component: Studio });

function Studio() {
	const { childId } = Route.useParams();
	const { up } = usePlayClockValue();
	const { data: parent, refetch } = useQuery(parentQuery);
	const mode = parent?.bloomCreator;
	const qc = useQueryClient();
	async function checkAccess(signal: AbortSignal) {
		const { mode: current } = await api<{ mode: BloomCreatorMode }>("/api/bloom/access", { signal, cache: "no-store" });
		signal.throwIfAborted();
		if (current !== "local" && current !== "text" && current !== "photo") throw Error("Invalid Creator access");
		if (current !== mode) qc.setQueryData(parentQuery.queryKey, (old) => old && { ...old, bloomCreator: current });
		return current;
	}
	const [muted] = useMuted();
	const [paused, setPaused] = useState(false);
	// WebKit can leave focus on the document after a tap inside the pause menu.
	useEffect(() => {
		if (up) return;
		function pause(e: KeyboardEvent) {
			if (e.repeat || e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey) return;
			if (e.target instanceof Element && e.target.closest("input,textarea,[contenteditable],[role=dialog],dialog")) return;
			if (e.code === "KeyP" || (paused && e.code === "Escape")) {
				e.preventDefault();
				setPaused(!paused);
			}
		}
		window.addEventListener("keydown", pause);
		return () => window.removeEventListener("keydown", pause);
	}, [up, paused]);
	const onComplete = useCallback(() => {
		record(childId, { "bloom.saved": 1 });
	}, [childId]);
	return (
		<GameScreen
			title="Paperbloom"
			logo={<GameLogo id="bloom" />}
			eyebrow="Games"
			panelLabel="Studio"
			insetScene
			back={
				<Link to="/play/$childId/games" params={{ childId }} className="orb glass" aria-label="Back to Games">
					<ArrowLeft />
				</Link>
			}
			orbs={
				<button type="button" className="orb glass" onClick={() => setPaused(true)} aria-label="Pause">
					<Pause aria-hidden />
				</button>
			}
			menu={
				paused &&
				!up && (
					<PauseMenu
						game="bloom"
						childId={childId}
						onResume={() => setPaused(false)}
						how={
							<ul>
								<li>Choose a color and tap a shape to fill it.</li>
								<li>Draw with a brush. Turn off Lock Lines to paint across shapes.</li>
								<li>Use Pop it to lift a shape while some paper is still showing.</li>
								<li>Save your finished picture to the gallery on this device.</li>
							</ul>
						}
					/>
				)
			}
			scene={
				!up && (
					<Suspense fallback={<GameLoading game="bloom" label="Laying out the paper…" />}>
						<Paperbloom
							key={childId}
							onCreatorOpen={() => {
								if (navigator.onLine) void refetch();
							}}
							creator={
								mode === "text" || mode === "photo" ? { url: "/api/bloom", allowPhoto: mode === "photo", check: checkAccess } : undefined
							}
							storageKey={`jade.bloom.${childId}`}
							onComplete={onComplete}
							muted={muted || paused}
						/>
					</Suspense>
				)
			}
		/>
	);
}
