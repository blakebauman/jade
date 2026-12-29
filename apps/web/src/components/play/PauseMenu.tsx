import { Link } from "@tanstack/react-router";
import { ChevronDown, LayoutGrid, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { GameLogo } from "#/components/home/GameLogo.tsx";
import { useMuted } from "#/lib/gameSound.ts";
import type { GameId } from "#/lib/wall.ts";

/**
 * The menu every game pauses to, the same everywhere: Carry on, Start again (asked first: it drops the go), Sound, How to
 * play and Games. Pass it to `GameScreen` as `menu`. P or Escape carries on.
 */
export function PauseMenu({
	game,
	childId,
	onResume,
	onRestart,
	restartNote = "This go won’t count.",
	how,
}: {
	game: Exclude<GameId, "roxy" | "town">;
	childId: string;
	onResume: () => void;
	/** Left out where there's no go to start again (Campfire Woods keeps its island). */
	onRestart?: () => void;
	/** What starting again loses. */
	restartNote?: string;
	how: ReactNode;
}) {
	const id = useId();
	const [muted, toggleSound] = useMuted();
	const [asking, setAsking] = useState(false);
	const [showHow, setShowHow] = useState(false);
	const first = useRef<HTMLButtonElement>(null);
	const keep = useRef<HTMLButtonElement>(null);
	useEffect(() => {
		// Asking to start again puts the safe answer under the keyboard; saying no goes back to the top.
		(asking ? keep : first).current?.focus({ preventScroll: true });
	}, [asking]);
	return (
		<div className="game-menu-scrim">
			<section
				role="dialog"
				aria-modal="true"
				aria-labelledby={id}
				className="game-menu glass"
				onKeyDown={(e) => {
					if (e.repeat || (e.code !== "KeyP" && e.code !== "Escape")) return;
					e.preventDefault();
					if (asking && e.code === "Escape") setAsking(false);
					else onResume();
				}}
			>
				<header className="pause-heading">
					<GameLogo id={game} />
					<h2 id={id}>{asking ? "Start again?" : "Paused"}</h2>
				</header>
				{asking ? (
					<>
						<p className="text-center text-page-muted">{restartNote}</p>
						<button type="button" className="key w-full" onClick={onRestart}>
							<RotateCcw className="size-5" aria-hidden /> Start again
						</button>
						<button ref={keep} type="button" className="key w-full" data-variant="go" onClick={() => setAsking(false)}>
							Keep playing this one
						</button>
					</>
				) : (
					<>
						<button ref={first} type="button" className="key w-full" data-variant="go" onClick={onResume}>
							<Play className="size-5 fill-current" aria-hidden /> Carry on
						</button>
						{onRestart && (
							<button type="button" className="key w-full" onClick={() => setAsking(true)}>
								<RotateCcw className="size-5" aria-hidden /> Start again
							</button>
						)}
						<button type="button" className="key w-full" onClick={toggleSound}>
							{muted ? <VolumeX className="size-5" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}
							Turn sound {muted ? "on" : "off"}
						</button>
						<button
							type="button"
							className="key w-full"
							aria-expanded={showHow}
							aria-controls={showHow ? `${id}-how` : undefined}
							onClick={() => setShowHow(!showHow)}
						>
							How to play
							<ChevronDown className={`size-5 transition-transform ${showHow ? "rotate-180" : ""}`} aria-hidden />
						</button>
						{showHow && (
							<div id={`${id}-how`} className="game-menu-how">
								{how}
							</div>
						)}
						<Link to="/play/$childId/games" params={{ childId }} className="key w-full">
							<LayoutGrid className="size-5" aria-hidden /> All games
						</Link>
					</>
				)}
			</section>
		</div>
	);
}
