import type { ReactNode } from "react";
import { GameTile, type Tile } from "./GameTile.tsx";

/** Spelling, Math and Code, each with what's waiting in it written underneath, and what practice has earned beside them. */
export function LearnRow({ tiles, children }: { tiles: Tile[]; children?: ReactNode }) {
	return (
		<section aria-labelledby="learn" className="space-y-3">
			<h2 id="learn" className="font-display text-2xl font-semibold">
				Learn
			</h2>
			<div className="learn">
				<ul aria-label="Learn">
					{tiles.map((t) => (
						<li key={t.id}>
							<GameTile tile={t} characterName="" sizes="(max-width: 40rem) 33vw, 20vw" />
							<p className="mt-2.5 text-sm font-medium text-balance text-page-muted tabular-nums" aria-hidden>
								{t.line}
							</p>
						</li>
					))}
				</ul>
				{children}
			</div>
		</section>
	);
}
