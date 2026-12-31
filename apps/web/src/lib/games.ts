import type { Quest } from "@jade/core";
import { withName } from "@jade/core/roxy";
import { GAME_IDS, type GameId, isGame, tileOrder } from "./wall.ts";

/** Every game's name and where it lives. Roxy's two say the name the kid gave their character (`gameName`). */
export const GAMES = {
	squishy: { name: "Squishy Studio", to: "/play/$childId/games/squishy" },
	bloom: { name: "Paperbloom", to: "/play/$childId/games/bloom" },
	pulse: { name: "Pulse Foundry", to: "/play/$childId/games/pulse" },
	piano: { name: "Piano Drift", to: "/play/$childId/games/piano" },
	lumen: { name: "Lumen Bay", to: "/play/$childId/games/lumen" },
	ridge: { name: "Ridgeline", to: "/play/$childId/games/ridge" },
	havoc: { name: "Havoc Lab", to: "/play/$childId/games/havoc" },
	roxy: { name: "Jade", to: "/play/$childId/games/roxy" },
	gobble: { name: "Gobble Town", to: "/play/$childId/games/gobble" },
	jelly: { name: "Jelly Blocks", to: "/play/$childId/games/jelly" },
	town: { name: "Jade’s Sky City", to: "/play/$childId/games/roxy/town" },
	woods: { name: "Campfire Woods", to: "/play/$childId/games/woods" },
	phoenix: { name: "Phoenix DJ Party", to: "/play/$childId/games/phoenix" },
} as const satisfies Record<GameId, { name: string; to: string }>;

export const gameName = (id: GameId, roxyName: string) => withName(GAMES[id].name, roxyName);

/** The game a quest is played in: the studio's is Roxy's. */
export const questGame = (q: Quest): GameId => (q.game === "studio" ? "roxy" : q.game);

/** The game a page belongs to: her town and its places are the town, and her studio, looks and home are Roxy. */
export function gameAt(path: string): GameId | null {
	const [, game, room] = path.match(/\/games\/([a-z]+)(?:\/([a-z]+))?/) ?? [];
	if (game === "roxy" && (room === "town" || room === "place")) return "town";
	return GAME_IDS.find((id) => id === game) ?? null;
}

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
