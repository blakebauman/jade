import type { Look } from "@jade/core/roxy";
import type { CSSProperties } from "react";
import { type Place, WALL_COLUMNS, wallLayout } from "#/lib/wall.ts";
import { GameTile, type Tile } from "./GameTile.tsx";

const area = (p: Place) => `${p.row} / ${p.col} / span ${p.span} / span ${p.span}`;

/**
 * The wall: every game at once, the one played last first and double where it fits. Each kind of screen has its own layout,
 * all whole rows; the stylesheet picks which one applies, so nothing is measured.
 */
export function GameWall({
	tiles,
	look,
	characterName,
	onShut,
}: {
	tiles: Tile[];
	look?: Look;
	characterName: string;
	onShut?: () => void;
}) {
	const wide = wallLayout(tiles.length, WALL_COLUMNS.wide);
	const mid = wallLayout(tiles.length, WALL_COLUMNS.mid);
	const narrow = wallLayout(tiles.length, WALL_COLUMNS.narrow);
	return (
		<ul
			className="wall"
			aria-label="Games"
			style={{ "--cols-wide": wide.columns, "--cols-mid": mid.columns, "--cols-narrow": narrow.columns } as CSSProperties}
		>
			{tiles.map((t, i) => {
				const [w, m, n] = [wide.places[i]!, mid.places[i]!, narrow.places[i]!];
				const share = (p: Place, columns: number) => `${Math.round((p.span / columns) * 100)}vw`;
				return (
					<li key={t.id} style={{ "--wide": area(w), "--mid": area(m), "--narrow": area(n) } as CSSProperties}>
						<GameTile
							tile={t}
							look={look}
							characterName={characterName}
							onShut={onShut}
							sizes={`(max-width: 40rem) ${share(n, narrow.columns)}, (orientation: portrait) ${share(m, mid.columns)}, ${share(w, wide.columns)}`}
						/>
					</li>
				);
			})}
		</ul>
	);
}
