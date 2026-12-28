import type { Game } from "./game";
import { equip } from "./living";
import { toys } from "./workshop";

export const experiments = [
	{
		id: "chase",
		name: "Monster chase",
		icon: "windigo",
		description: "Brick cuts the link. Can Windigo catch up?",
		build(game: Game) {
			game.spawn("builder", 3, 1.06);
			game.spawn("crate", 1.25, 0.68);
			game.spawn("crate", -0.5, 0.68);
			const [brick, a, b] = game.parts.values();
			equip(game, brick!, "sword");
			game.link(a!);
			game.link(b!);
			game.spawn("windigo", -6, toys.windigo[2] / 2 + 0.01);
			game.spawn("blob", -8, 0.6);
		},
	},
	{
		id: "mutants",
		name: "Mutation station",
		icon: "radium",
		description: "Compare Bunny’s green super jump with Cat’s purple wings.",
		build(game: Game) {
			game.spawn("uranium", -2, 0.64);
			game.spawn("rabbit", -4, 0.74);
			game.spawn("radium", 2, 0.64);
			game.spawn("cat", 4, 0.66);
			game.spawn("wall", 0, 1.5);
		},
	},
	{
		id: "fetch",
		name: "Fetch and snooze",
		icon: "cat",
		description: "Watch the pets play ball. Grab a sleepy pet to wake it.",
		build(game: Game) {
			game.spawn("cat", -5, 0.66);
			game.spawn("rabbit", 5, 0.74);
			game.spawn("ball", 0, 0.51);
		},
	},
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
	{
		id: "float",
		name: "Air lift",
		icon: "fan",
		description: "Move a fan to drop a floating ball or bot.",
		build(game: Game) {
			for (const x of [-5, 0, 5]) {
				game.spawn("fan", x, 0.31);
				game.spawn(x === 0 ? "bot" : "ball", x, x === 0 ? 1.8 : 1.2);
			}
		},
	},
	{
		id: "ricochet",
		name: "Ricochet alley",
		icon: "ball",
		description: "Bounce a ball off a pad into a stack of crates.",
		build(game: Game) {
			game.spawn("ball", -6, 4.6);
			game.spawn("spring", -6, 0.23);
			for (let i = 0; i < 4; i++) game.spawn("crate", -3, 0.68 + 1.36 * i);
			game.spawn("bot", 0, 1.2);
			game.spawn("barrel", 2, 0.74);
			game.spawn("spring", 5, 0.23);
		},
	},
	{
		id: "lift",
		name: "Flying platform",
		icon: "beam",
		description: "Lift a rider on two beams. Move one fan to tip the deck.",
		build(game: Game) {
			game.spawn("beam", -1.5, 0.85);
			game.spawn("beam", 1.5, 0.85);
			for (const part of game.parts.values()) game.link(part);
			for (const x of [-2, 2]) game.spawn("fan", x, 0.31);
			game.spawn("bot", 0, 2.22);
			for (const x of [-6, 6]) game.spawn("barrel", x, 0.74);
		},
	},
	{
		id: "party",
		name: "Monster party",
		icon: "windigo",
		description: "Bounce a bunny and a slime with the boombox.",
		build(game: Game) {
			game.spawn("wall", -8, 1.5);
			game.spawn("wall", 8, 1.5);
			game.spawn("sofa", -5.6, 0.71);
			game.spawn("cat", -5.6, 2.1);
			game.spawn("boombox", 0, 0.6);
			game.spawn("rabbit", -1.9, 0.74);
			game.spawn("blob", 2, 0.59);
			game.spawn("windigo", 5, toys.windigo[2] / 2 + 0.01);
		},
	},
	{
		id: "reactor",
		name: "Atomic tug",
		icon: "uranium",
		description: "Push balls with uranium and pull them back with radium.",
		build(game: Game) {
			game.spawn("uranium", -3, 0.63);
			game.spawn("radium", 3, 0.63);
			for (let i = -1; i <= 1; i++) game.spawn("ball", i * 1.1, 0.51);
			for (const x of [-6, 6]) game.spawn("wall", x, 1.5);
		},
	},
	{
		id: "loft",
		name: "Bouncy loft",
		icon: "sofa",
		description: "Catch falling balls on a sofa. Copy the shelves to build another floor.",
		build(game: Game) {
			for (const x of [-8, 8]) for (const y of [1.5, 4.5]) game.spawn("wall", x, y);
			for (const x of [-6.25, -3.25, 3.25, 6.25]) game.spawn("wall", x, 3.5, Math.PI / 2);
			game.spawn("table", -5, 0.7);
			game.spawn("cat", -5, 2.08);
			game.spawn("sofa", 0, 0.71);
			game.spawn("chair", 4, 0.91);
			game.spawn("chair", 6, 0.91);
			game.spawn("builder", -5, 4.8);
			game.spawn("rabbit", 5, 4.48);
			for (const x of [-0.62, 0.62]) game.spawn("ball", x, Math.min(6, game.height - 0.55));
		},
	},
	{
		id: "empty",
		name: "Empty room",
		icon: "wall",
		description: "Start a build with a clear floor and your current wallpaper.",
		build(_game: Game) {},
	},
];
