import type { Quest } from "@jade/core";
import { withName } from "@jade/core/roxy";
import { type GameId, isGame, tileOrder } from "./wall.ts";

/** Every game's name and where it lives. Roxy's two say the name the kid gave their character (`gameName`). */
export const GAMES = {
	squishy: { name: "Squishy Studio", to: "/play/$childId/games/squishy" },
	havoc: { name: "Havoc Lab", to: "/play/$childId/games/havoc" },
	roxy: { name: "Roxy", to: "/play/$childId/games/roxy" },
	gobble: { name: "Gobble Town", to: "/play/$childId/games/gobble" },
	jelly: { name: "Jelly Blocks", to: "/play/$childId/games/jelly" },
	town: { name: "Roxy’s town", to: "/play/$childId/games/roxy/town" },
	woods: { name: "Campfire Woods", to: "/play/$childId/games/woods" },
	phoenix: { name: "Phoenix DJ Party", to: "/play/$childId/games/phoenix" },
} as const satisfies Record<GameId, { name: string; to: string }>;

export const gameName = (id: GameId, roxyName: string) => withName(GAMES[id].name, roxyName);

/** The game a quest is played in: the studio's is Roxy's. */
export const questGame = (q: Quest): GameId => (q.game === "studio" ? "roxy" : q.game);

/** Another game to try after `from`: one with a quest still to do today, else the one played longest ago. */
export function nextUp(childId: string, from: GameId, todo: readonly Quest[]): { id: GameId; quest?: Quest } {
	const quest = todo.find((q) => questGame(q) !== from);
	if (quest) return { id: questGame(quest), quest };
	return {
		id: tileOrder(childId)
			.filter(isGame)
			.findLast((id) => id !== from)!,
	};
}
