import { Link, useLocation, useParams } from "@tanstack/react-router";
import { useEffect, useId, useRef } from "react";
import { TileArt } from "#/components/home/TileArt.tsx";
import { gameAt } from "#/lib/games.ts";

/**
 * Play time is up: the go has finished and everything is saved, so the scene stays behind and only the way out is
 * offered. The Play home says how to get more.
 */
export function TimeUp() {
	const { childId } = useParams({ strict: false }) as { childId: string };
	const id = useId();
	const game = useLocation({ select: (location) => gameAt(location.pathname) });
	const back = useRef<HTMLAnchorElement>(null);
	useEffect(() => back.current?.focus(), []);
	return (
		<div className="fixed inset-0 z-30 grid place-items-center overflow-auto bg-black/65 p-safe-4">
			<section
				role="alertdialog"
				aria-modal="true"
				aria-labelledby={id}
				className="w-full max-w-sm overflow-hidden rounded-3xl bg-page-raised text-center text-page-ink shadow-xl"
			>
				{game && (
					<div className="relative h-32 short:hidden">
						<TileArt id={game} sizes="24rem" />
					</div>
				)}
				<div className="grid gap-4 p-6 short:gap-2 short:p-4">
					<h2 id={id} className="font-display text-2xl font-semibold">
						Time’s up
					</h2>
					<p className="text-page-muted">Head back to see how to earn more play time.</p>
					<Link ref={back} to="/play/$childId/games" params={{ childId }} className="key" data-variant="go">
						Back to Play
					</Link>
				</div>
			</section>
		</div>
	);
}
