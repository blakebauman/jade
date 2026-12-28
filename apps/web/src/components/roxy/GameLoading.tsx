import { useLoading } from "#/lib/curtain.ts";
import type { GameId } from "#/lib/wall.ts";

/** Stands in while a game's 3D loads: it keeps the game's loading screen up (`Curtain`), and tells a reader. */
export function GameLoading({ game, label = "Getting ready…" }: { game: GameId; label?: string }) {
	useLoading(game, label);
	return (
		<p className="sr-only" role="status">
			{label}
		</p>
	);
}
