import { PLACE_KIT, SKY_PLACES, type Vec } from "@jade/core/roxy";
import { describe, expect, it } from "vitest";
import { type Body, bodyOf, clearOf, FINGER, landing, pick, type Ray } from "./drag.ts";

const kit = PLACE_KIT.cafe;
/** Looking from the camera's corner through a point in the room. */
const through = (p: Vec): Ray => {
	const o = { x: p.x + 8, y: p.y + 9, z: p.z + 10.5 };
	const n = Math.hypot(8, 9, 10.5);
	return { o, d: { x: -8 / n, y: -9 / n, z: -10.5 / n } };
};
const me: Body = { uid: "me", x: 5.6, y: 0, z: 6.4, pet: false };
const thing = (t: string) => ({ kind: "thing", thing: t }) as const;

describe("where a thing lands", () => {
	it("goes on the table it's over", () => {
		const l = landing(through({ x: 3.2, y: 0.78, z: 5.4 }), kit, [], thing("donut"), false);
		expect(l.kind).toBe("surface");
		expect(l.at.y).toBe(0.78);
	});
	it.each(SKY_PLACES)("reaches every top in the %s, one over another, and everything there stands on something", (p) => {
		const { surfaces, starts } = PLACE_KIT[p];
		for (const s of surfaces.filter((o) => !o.secret)) {
			// A machine may reach over part of one, but never all of it.
			const lands = [0.2, 0.5, 0.8].map((k) =>
				landing(through({ x: s.x0 + (s.x1 - s.x0) * k, y: s.y, z: (s.z0 + s.z1) / 2 }), PLACE_KIT[p], [], thing("donut"), false),
			);
			expect(
				lands.some((l) => l.kind === "surface" && l.at.y === s.y),
				s.id,
			).toBe(true);
		}
		for (const [kind, x, y, z] of starts) {
			if (kind === "cookie" && p === "park" && y === 0.5) continue; // On the bench's seat.
			const at = `${kind} at ${x}, ${y}, ${z}`;
			if (y > 0)
				expect(
					surfaces.some((s) => s.y === y && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1),
					at,
				).toBe(true);
			else expect(clearOf(PLACE_KIT[p], { x, y, z }), at).toEqual({ x, y, z });
		}
	});
	it.each(SKY_PLACES)("leaves the secret room's treats in the %s where they can be seen and taken", (p) => {
		for (const [kind, x, y, z] of PLACE_KIT[p].secret) {
			const l = landing(through({ x, y, z }), PLACE_KIT[p], [], thing("donut"), true);
			expect(l.kind, kind).toBe("floor");
			expect(l.at.x, kind).toBeLessThan(0);
		}
	});
	it("is eaten at the mouth, held at the hands and worn on the head", () => {
		const head = through({ x: me.x, y: 1.8, z: me.z });
		const hands = through({ x: me.x, y: 0.9, z: me.z });
		expect(landing(head, kit, [me], thing("donut"), false)).toMatchObject({ kind: "person", do: "eat" });
		expect(landing(hands, kit, [me], thing("donut"), false)).toMatchObject({ kind: "person", do: "hold" });
		expect(landing(head, kit, [me], thing("crown"), false)).toMatchObject({ kind: "person", do: "wear" });
		expect(landing(head, kit, [me], thing("rocket"), false)).toMatchObject({ kind: "person", do: "hold" });
	});
	it("feeds a pet, but doesn't hand it a rocket", () => {
		const pet = { ...me, pet: true };
		const ray = through({ x: me.x, y: 0.4, z: me.z });
		expect(landing(ray, kit, [pet], thing("cookie"), false)).toMatchObject({ kind: "person", do: "eat" });
		expect(landing(ray, kit, [pet], thing("rocket"), false).kind).toBe("floor");
	});
	it("goes in the machine, unless it's full", () => {
		const ray = through(kit.machine.in);
		expect(landing(ray, kit, [], thing("kiwi"), false).kind).toBe("machine");
		expect(landing(ray, kit, [], thing("kiwi"), false, true).kind).not.toBe("machine");
	});
	it("always lands somewhere in the room, wherever the finger went", () => {
		const wild: Ray[] = [
			through({ x: 90, y: 0, z: 90 }),
			through({ x: -60, y: 0, z: -40 }),
			{ o: { x: 5, y: 2, z: 20 }, d: { x: 0, y: 0.6, z: -0.8 } },
			{ o: { x: 5, y: 2, z: 20 }, d: { x: 0, y: 0, z: -1 } },
		];
		for (const p of SKY_PLACES)
			for (const ray of wild) {
				const { at } = landing(ray, PLACE_KIT[p], [], thing("cookie"), false);
				expect(at.x).toBeGreaterThanOrEqual(0);
				expect(at.x).toBeLessThanOrEqual(PLACE_KIT[p].area.w);
				expect(at.z).toBeGreaterThanOrEqual(0);
				expect(at.z).toBeLessThanOrEqual(PLACE_KIT[p].area.d);
			}
	});
	it("never ends up hidden inside the counter", () => {
		const spot = clearOf(kit, { x: 3, y: 0, z: 1.8 });
		expect(spot.z).toBeGreaterThan(2.35);
	});
	it("can go in the secret room only while it's open", () => {
		const ray = through({ x: -0.8, y: 0, z: 4 });
		expect(landing(ray, kit, [], thing("cookie"), true).at.x).toBeLessThan(0);
		expect(landing(ray, kit, [], thing("cookie"), false).at.x).toBeGreaterThan(0);
	});
});

describe("where someone lands", () => {
	it("sits them on the seat they're held over", () => {
		for (const p of SKY_PLACES)
			for (const s of PLACE_KIT[p].seats)
				expect(landing(through(s), PLACE_KIT[p], [], { kind: "actor", uid: "a", pet: false }, false), `${p} ${s.id}`).toMatchObject({
					kind: "seat",
					seat: s.id,
				});
	});
	it("lowers them so their hips meet the seat", () => {
		const b = bodyOf({ uid: "a", who: { kind: "me" }, at: { seat: "pod-a" } }, kit);
		expect(b.y).toBeLessThan(0);
		expect(b.x).toBe(1.75);
	});
});

describe("what a finger picks up", () => {
	const donut = { kind: "thing", uid: "d", x: 100, y: 100, r: 8, depth: 5 } as const;
	const person = { kind: "actor", uid: "p", x: 100, y: 180, r: 26, depth: 5, top: { x: 100, y: 60 } } as const;
	it("reaches past a small thing's edge", () => {
		expect(pick(122, 100, [donut], FINGER)?.uid).toBe("d");
		expect(pick(140, 100, [donut], FINGER)).toBeNull();
	});
	it("takes the thing in someone's hand before the person", () => {
		expect(pick(102, 100, [person, donut], FINGER)?.uid).toBe("d");
		expect(pick(100, 170, [person, donut], FINGER)?.uid).toBe("p");
	});
});
