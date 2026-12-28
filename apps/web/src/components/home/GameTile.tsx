import type { Look } from "@jade/core/roxy";
import { Lock, Target } from "lucide-react";
import { useId, useState } from "react";
import type { TileId } from "#/lib/wall.ts";
import { TileArt, TileLogo } from "./TileArt.tsx";

export type Tile = {
	id: TileId;
	/** What it's called, as a reader says it. */
	name: string;
	/** What it is, or what's waiting in it. */
	line: string;
	/** A short fact shown (today's quest instead, when there is one) while the tile is pointed at or focused: a best score, finds, a holiday. */
	stat?: string;
	/** Words, facts or puzzles waiting: a red count on the corner. */
	count?: number;
	/** How far a waiting round has come, as a bar along the tile's foot. */
	progress?: number;
	/** Today's quest in this game, in words. */
	quest?: string;
	/** Why it's shut, while a parent's limit has games closed. */
	locked?: string;
	go: () => void;
};

/** One square on the home: a big picture, the game's own logo, and small marks for what's in it. */
export function GameTile({
	tile: t,
	look,
	characterName,
	sizes,
	onShut,
	described = true,
}: {
	tile: Tile;
	look?: Look;
	characterName: string;
	sizes?: string;
	/** A shut game was pressed. */
	onShut?: () => void;
	/** False when the page already prints the tile's line beside it and ties it up itself. */
	described?: boolean;
}) {
	const id = useId();
	const [nudged, setNudged] = useState(false);
	// The disc on the tile, in words, comes before a best score.
	const fact = t.locked ? undefined : (t.quest ?? t.stat);
	const says = [t.line, t.stat, t.quest && `Quest: ${t.quest}`].filter(Boolean).join(" ");
	return (
		<>
			<button
				type="button"
				className="game-tile"
				data-home-tile
				data-locked={t.locked ? true : undefined}
				data-nudge={nudged || undefined}
				aria-disabled={t.locked ? true : undefined}
				aria-label={`${t.name}${t.count ? `, ${t.count} waiting` : ""}${t.quest ? ", a quest today" : ""}${t.locked ? `, ${t.locked}` : ""}`}
				aria-describedby={described ? id : undefined}
				onAnimationEnd={() => setNudged(false)}
				onClick={() => {
					if (!t.locked) return t.go();
					// A shut game answers the press: it shakes, and the line that says what opens games comes into view.
					setNudged(true);
					onShut?.();
				}}
			>
				<TileArt id={t.id} look={look} sizes={sizes} />
				<TileLogo id={t.id} name={characterName} />
				{t.count ? (
					<span className="tile-count" aria-hidden>
						{t.count > 99 ? "99+" : t.count}
					</span>
				) : null}
				{t.quest && !t.locked && (
					<span className="tile-quest" aria-hidden>
						<Target />
					</span>
				)}
				{fact && (
					<span className="tile-stat" aria-hidden>
						{fact}
					</span>
				)}
				{t.locked && (
					<span className="tile-quest" aria-hidden>
						<Lock />
					</span>
				)}
				{t.progress !== undefined && (
					<span className="tile-progress" aria-hidden>
						<span style={{ width: `${Math.max(6, t.progress * 100)}%` }} />
					</span>
				)}
			</button>
			{described && (
				<span id={id} className="sr-only">
					{says}
				</span>
			)}
		</>
	);
}
