import { expect, it } from "vitest";
import { ZONES } from "../sim/data.ts";
import { building, LOOKS } from "./buildings.ts";
import { Kit, PART } from "./kit.ts";

const parts = (g: ReturnType<Kit["build"]>) => new Set(g.getAttribute("part").array as Float32Array);
const box = (k: Kit, y: number, w = 1) => k.box(w, 0.1, w, 0, y, 0, { paint: "slate" }).build();

it("makes a roof of a building's flat top, and of nothing else", () => {
	expect(parts(box(new Kit(true), 1))).toContain(PART.deck);
	expect(parts(box(new Kit(), 1)), "a skyway").not.toContain(PART.deck);
	expect(parts(box(new Kit(true), 0)), "the ground it stands on").not.toContain(PART.deck);
	expect(parts(box(new Kit(true), 1, 0.1)), "the top of a post").not.toContain(PART.deck);
});

it("keeps every building sound, and the far one cheaper than the near one", () => {
	for (const zone of ZONES)
		for (let level = 1; level <= 5; level++)
			for (let look = 0; look < LOOKS.full; look++) {
				const [near, far] = [building(zone, level, look, false), building(zone, level, look, true)];
				const count = (g: typeof near) => g.getAttribute("position").count / 3;
				expect(count(far), `${zone} ${level} ${look}`).toBeLessThan(count(near));
				expect(count(near), `${zone} ${level} ${look}`).toBeLessThan(3000);
				for (const name of ["position", "normal", "wall"])
					expect((near.getAttribute(name).array as Float32Array).every(Number.isFinite), `${zone} ${level} ${look} ${name}`).toBe(true);
			}
});
