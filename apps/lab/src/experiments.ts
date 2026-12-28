import type { Game } from "./game";

export const experiments = [
	{
		id: "rover",
		name: "Crash rover",
		icon: "wheel",
		description: "Drive two motorized wheels into a crate tower.",
		build(game: Game) {
			game.spawn("beam", -6, 1.25);
			game.spawn("wheel", -7, 0.61);
			game.spawn("wheel", -5, 0.61);
			const [beam, left, right] = game.parts.values();
			for (const wheel of [left, right]) {
				game.link(beam!);
				game.link(wheel!);
			}
			game.spawn("bot", -6, 2.63);
			// Give the rider and chassis the same running start so the bot stays aboard.
			for (const { body, kind } of game.parts.values()) {
				body.setLinvel({ x: 14, y: 0 }, true);
				if (kind === "wheel") body.setAngvel(-14 / 0.6, true);
			}
			for (let i = 0; i < 3; i++) game.spawn("crate", 1.6, 0.68 + i * 1.36);
			game.spawn("barrel", 4.5, 0.74);
			game.spawn("bot", 6.5, 1.2);
		},
	},
	{
		id: "launch",
		name: "Bot launch",
		icon: "bot",
		description: "Drop three bots onto pads at different heights.",
		build(game: Game) {
			for (let i = 0; i < 3; i++) {
				const x = -6 + i * 5;
				game.spawn("spring", x, 0.23 + i * 0.85);
				game.spawn("bot", x, Math.min(game.height - 1.2, 4.4 + i * 0.9));
				game.spawn("crate", x + 2, 0.68);
			}
		},
	},
	{
		id: "chain",
		name: "Chain reaction",
		icon: "bomb",
		description: "Watch one timed bomb ignite a row of barrels.",
		build(game: Game) {
			game.spawn("bomb", -7, 0.41);
			for (const x of [-5, -2, 1, 4, 7]) {
				game.spawn("barrel", x, 0.74);
				game.spawn("crate", x, 2.15);
				game.spawn("bot", x, 4.05);
			}
		},
	},
];
