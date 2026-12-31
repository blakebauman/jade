import type { Tool } from "./advice.ts";
import type { Game } from "./game.ts";
import { newBot, think } from "./sim/bot.ts";
import { type City, day, newCity, save } from "./sim/city.ts";
import { DEBT_DAYS, KIND, SIZE } from "./sim/data.ts";
import { refresh, run } from "./sim/rules.ts";
import type { Lens } from "./view/view.ts";

/** A bay built by the test player, so the same one can be looked at and measured every time. */
export function grown(seed: number, days: number, rich = false): City {
	const c = newCity(seed);
	const bot = newBot();
	refresh(c);
	while (day(c) < days && !c.over) {
		if (rich) c.money = Math.max(c.money, 60_000);
		think(c, bot);
		if (rich) think(c, bot);
		run(c, 2);
	}
	c.events.length = 0;
	return c;
}

export function expose(game: Game | null) {
	const w = window as unknown as Record<string, unknown>;
	if (!game) {
		delete w.lumen;
		return;
	}
	const look = (c: City, clock: number, pose?: { x: number; z: number; far: number; turn: number; tilt: number }) => {
		game.begin(c);
		game.view!.clock = clock;
		if (pose) game.view!.rig.set(pose);
	};
	const cities = new Map<string, City>();
	const city = (seed: number, days: number, rich = false) => {
		const key = `${seed}:${days}:${rich}`;
		if (!cities.has(key)) cities.set(key, grown(seed, days, rich));
		return structuredClone(cities.get(key)!);
	};
	const states: Record<string, () => void> = {
		street: () => look(city(7, 420, true), 0.3, { x: 0, z: -4, far: 11, turn: 2.5, tilt: -0.05 }),
		early: () => look(city(7, 14), 0.14, { x: -1.5, z: -2.6, far: 24, turn: 2.12, tilt: -0.24 }),
		dense: () => look(city(7, 420, true), 0.22, { x: -7, z: -4, far: 36, turn: 1.2, tilt: -0.36 }),
		night: () => look(city(7, 420, true), 0.78, { x: -7, z: -3, far: 35, turn: 1.25, tilt: -0.36 }),
		dusk: () => look(city(7, 420, true), 0.56, { x: -6, z: 9, far: 34, turn: 3.6, tilt: -0.42 }),
		bay: () => look(city(7, 420, true), 0.47, { x: -8, z: 5, far: 38, turn: 0.15, tilt: -0.45 }),
		wide: () => look(city(7, 420, true), 0.16, { x: 0, z: -4, far: 78, turn: 2.8, tilt: -0.1 }),
		lens: () => {
			look(city(7, 420, true), 0.2, { x: -2, z: -2, far: 48, turn: 2.6, tilt: 0.05 });
			game.setLens("value");
		},
		crisis: () => {
			const c = city(7, 120, true);
			look(c, 0.5, { x: -1, z: -4, far: 22, turn: 2.6, tilt: -0.14 });
			c.stormAt = day(c);
			c.stormEnds = c.stormAt + 40;
			let n = 0;
			for (let i = 0; i < SIZE && n < 7; i++) {
				const [x, y] = [i % 64, Math.floor(i / 64)];
				if (
					c.level[i]! > 0 &&
					c.kind[i]! >= KIND.homes &&
					c.kind[i]! <= KIND.works &&
					Math.hypot(x - 31, y - 29) < 7 &&
					(i * 7) % 11 === 0
				) {
					c.fire[i] = 120;
					c.events.push({ t: "fire", i });
					n++;
				}
			}
		},
		broke: () => {
			const c = city(7, 60);
			look(c, 0.3);
			c.money = -4000;
			c.debt = DEBT_DAYS - 2;
			c.tax.homes = c.tax.shops = c.tax.works = 0;
		},
	};
	w.lumen = {
		game,
		save: () => save(game.city),
		state: (n: string) => states[n]!(),
		tool: (t: Tool) => game.use(t),
		lens: (l: Lens | null) => game.setLens(l),
		/** The middle of a tile on the page. */
		at: (x: number, y: number) => {
			const p = game.view!.project(y * 64 + x);
			const r = game.view!.renderer.domElement.getBoundingClientRect();
			return { x: p.x + r.left, y: p.y + r.top };
		},
		run: (days: number) => run(game.city, days),
		frames: () => {
			const t = [...game.view!.times].sort((a, b) => a - b);
			return { n: t.length, median: t[t.length >> 1], p95: t[Math.floor(t.length * 0.95)], worst: t.at(-1) };
		},
		clearFrames: () => (game.view!.times.length = 0),
	};
	let held = 0;
	w.__THREE_GAME_TEST_HOOKS__ = {
		seed: () => true,
		setState: async (n: string) => {
			states[n]!();
			await new Promise((r) => setTimeout(r, 2600));
			return { state: n };
		},
		setPausedForScreenshot: (on: boolean) => {
			if (on) held = game.speed || held;
			game.setSpeed(on ? 0 : held || 1);
		},
	};
	Object.defineProperty(w, "__THREE_GAME_DIAGNOSTICS__", {
		configurable: true,
		get: () => {
			const i = game.view?.renderer.info;
			if (!i) return null;
			const l = game.city.level.reduce(
				(n, v, k) => n + (v && game.city.kind[k]! >= KIND.homes && game.city.kind[k]! <= KIND.works ? 1 : 0),
				0,
			);
			return {
				renderer: {
					calls: i.render.calls,
					triangles: i.render.triangles,
					geometries: i.memory.geometries,
					textures: i.memory.textures,
					programs: i.programs?.length,
				},
				drawn: game.view!.drawn(),
				buildings: l,
				built: game.city.built.length,
				people: game.city.totals.people,
				day: day(game.city),
				rank: game.city.rank,
				over: game.city.over,
				sound: game.sound.state,
			};
		},
	});
}
