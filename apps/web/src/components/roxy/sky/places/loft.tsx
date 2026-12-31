import { FURNITURE_BY_ID, type Furniture, footprint, type Home, hex, type Placed } from "@jade/core/roxy";
import { FINISH } from "@jade/gloss";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { type Group, ShapeGeometry } from "three";
import { ToyMat } from "#/components/three/toy.tsx";
import { prefersReducedMotion } from "#/lib/hooks.ts";
import { Static } from "../../world/batch.tsx";
import { FurnitureMesh } from "../../world/Furniture.tsx";
import { flooring, wallpaper } from "../../world/home.ts";
import { Model } from "../../world/Model.tsx";
import { useWake } from "../../world/pace.tsx";
import { modelOf } from "../models.ts";
import { Built, Toy } from "../paint.tsx";
import { DOOR, type Palette, papered, shell, WALL_H } from "../room.ts";
import { ball, box, cone, cyl, type Piece, part, ring, type V3 } from "../sculpt.ts";
import { BRASS, CORAL, LILAC, longShelves, PEARL, secretShelves } from "./kit.tsx";
import type { MachineState, SkyPlace } from "./types.ts";

/**
 * The cloud loft: the kid's own home, up in the sky. Their wallpaper, floor and furniture are where they put them
 * (`/roxy/home` changes them); the city adds the platform, the dream maker and the room behind the wall.
 */

const { wet, matte } = FINISH;
export const loftPalette: Palette = {
	wall: "#fff8ee",
	side: "#fbf1e2",
	trim: "#fff3e2",
	base: "#efd9b4",
	hull: "#f6efe6",
	accent: "#c9b8f5",
	nook: "#6f66b8",
	panel: "#ffffff",
};

const room = (): Piece[] => [
	...shell(loftPalette, [], [], { papered: true }),
	// Up over anything they hang, so it's never in the way of their own things.
	...longShelves(1, 7.7, [3.42], "#f3bf86", LILAC),
	...secretShelves("#a99be0", ["#fff1bd", "#c9b8ff", "#ffffff", "#8ff1ff", "#ffb9cf"]),
];

/** The kid's wallpaper over both walls, cut round the secret door, and their floor. */
function Papered({ home }: { home: Home }) {
	const colour = hex("fabric", home.wall.c1);
	const paper = useMemo(() => wallpaper(home.wall.pattern, colour, [1 / 1.5, 1 / 1.5]), [home.wall.pattern, colour]);
	const floor = useMemo(() => flooring(home.floor.style, home.floor.c1 && hex("fabric", home.floor.c1)), [home.floor.style, home.floor.c1]);
	const left = useMemo(() => new ShapeGeometry(papered(), 20), []);
	const back = useMemo(() => {
		const g = new ShapeGeometry(papered(false), 1);
		return g;
	}, []);
	useEffect(() => () => paper.dispose(), [paper]);
	useEffect(() => () => floor.dispose(), [floor]);
	useEffect(
		() => () => {
			left.dispose();
			back.dispose();
		},
		[left, back],
	);
	return (
		<>
			<mesh geometry={back} position={[0, 0, 0.006]}>
				<ToyMat map={paper} gloss={matte} />
			</mesh>
			<mesh geometry={left} position={[0.006, 0, 8]} rotation={[0, Math.PI / 2, 0]}>
				<ToyMat map={paper} gloss={matte} color="#f3ede6" />
			</mesh>
			<mesh position={[5, 0.001, 4]} rotation={[-Math.PI / 2, 0, 0]}>
				<planeGeometry args={[10, 8]} />
				<ToyMat map={floor} gloss={FINISH.satin} />
			</mesh>
		</>
	);
}

/** Where a piece stands or hangs. Anything hung where the secret door is goes above it. */
export function standing(placed: Placed, item: Furniture): { at: V3; turn: number } {
	if (item.kind === "wall") {
		const left = placed.wall === "left";
		const from = left ? placed.z : placed.x;
		const over = left && from < DOOR.at + DOOR.w / 2 && from + item.w > DOOR.at - DOOR.w / 2;
		const y = over ? WALL_H - 2.45 : 0;
		const mid = from + item.w / 2;
		return { at: left ? [0.05, y, mid] : [mid, y, 0.05], turn: left ? Math.PI / 2 : 0 };
	}
	const f = footprint(placed, item);
	return { at: [f.x0 + f.w / 2, 0, f.z0 + f.d / 2], turn: (-placed.rot * Math.PI) / 2 };
}

function Piece3D({ placed }: { placed: Placed }) {
	const item = FURNITURE_BY_ID.get(placed.item);
	if (!item) return null;
	const { at, turn } = standing(placed, item);
	return (
		<group position={at} rotation={[0, turn, 0]}>
			<FurnitureMesh item={item} colour={placed.c1 ? hex("fabric", placed.c1) : undefined} />
		</group>
	);
}

/** The room itself, before anything's in it: the platform, the walls and floor as the kid has them, the secret room. */
export function LoftShell({ home }: { home: Home }) {
	return (
		<>
			<Built make={room} />
			<Papered home={home} />
		</>
	);
}

const cloud = (): Piece[] => [
	...(
		[
			[0, 0, 0, 0.34],
			[-0.36, 0.02, 0.05, 0.25],
			[0.36, 0.01, 0.02, 0.27],
			[0.14, 0.04, 0.26, 0.24],
			[-0.16, 0.02, 0.27, 0.22],
			[0.02, 0.03, -0.25, 0.24],
		] as const
	).map(([x, y, z, r]) => part(ball(r, 18), "#ffffff", { p: [x, y, z], s: [1.1, 0.72, 1] }, matte)),
	part(ring(0.3, 0.03), "#c9b8ff", { p: [0, -0.24, 0], r: [Math.PI / 2, 0, 0] }, wet, "glow"),
];
const hornStandIn = (): Piece[] => [
	part(cyl(0.25, 0.3, 0.4, 24), PEARL, { p: [0, 0.2, 0] }, wet),
	part(cone(0.42, 0.6, 24), BRASS, { p: [0, 0.65, 0], r: [Math.PI, 0, 0] }, wet),
];
const note = (c: string) => () => [
	part(ball(0.05, 10), c, {}, wet, "glow"),
	part(box(0.018, 0.2, 0.018, 0.3), c, { p: [0.045, 0.1, 0] }, wet, "glow"),
];
const NOTES = [note("#fff1bd"), note(LILAC), note(CORAL)];

/** Where it floats: over whatever's in the back corner. */
const AT: V3 = [9.1, 2.62, 0.95];

/** The dream maker: a brass horn on its own little cloud, humming dreams up out of what's dropped in. */
function DreamMaker({ inside, busy }: MachineState) {
	const g = useRef<Group>(null);
	const notes = useRef<Group>(null);
	const reduced = useMemo(prefersReducedMotion, []);
	const wake = useWake();
	useFrame(({ clock }) => {
		const t = clock.elapsedTime;
		const on = busy && !reduced;
		if (g.current && !reduced) {
			g.current.position.y = AT[1] + Math.sin(t * 1.1) * 0.06;
			g.current.rotation.z = Math.sin(t * (on ? 9 : 0.8)) * (on ? 0.07 : 0.025);
			const s = on ? 1 + Math.sin(t * 13) * 0.04 : 1;
			g.current.scale.set(2 - s, s, 2 - s);
		}
		notes.current?.children.forEach((n, i) => {
			const k = (t * 0.55 + i / 6) % 1;
			n.visible = on;
			n.position.set(Math.sin(i * 2.1 + k * 3) * (0.2 + k * 0.5), 1.1 + k * 0.9, Math.cos(i * 1.6) * 0.3);
			n.scale.setScalar(Math.sin(k * Math.PI) * 1.2);
		});
		if (busy) wake();
		else if (!reduced) wake("ambient");
	});
	return (
		<group ref={g} position={AT} userData={{ noCast: true }}>
			<Built make={cloud} cast={false} />
			<Model
				id="sky-dreammaker"
				height={1.05}
				at={[0, 0.12, 0]}
				rot={-Math.PI / 2 + 0.4}
				fallback={
					<group position={[0, 0.12, 0]}>
						<Built make={hornStandIn} cast={false} />
					</group>
				}
			/>
			{inside.map((kind, i) => {
				const m = modelOf(kind);
				return (
					m && (
						<group key={`${i}${kind}`} position={[i ? 0.12 : -0.12, 1, 0]} rotation={[0.2, i * 2, i ? -0.3 : 0.3]} scale={0.8}>
							<Toy baked={m} />
						</group>
					)
				);
			})}
			<group ref={notes}>
				{Array.from({ length: 6 }, (_, i) => (
					<group key={i} visible={false}>
						<Built make={NOTES[i % 3]!} cast={false} />
					</group>
				))}
			</group>
		</group>
	);
}

function Room({ machine, home }: { machine: MachineState; open: boolean; home: Home }) {
	// Baked into one mesh, and again only when a piece has been moved.
	const furniture = useMemo(() => home.items.map((p) => <Piece3D key={p.uid} placed={p} />), [home.items]);
	return (
		<>
			<LoftShell home={home} />
			<Static>{furniture}</Static>
			<DreamMaker {...machine} />
		</>
	);
}

export const loft: SkyPlace = { palette: loftPalette, near: 1.28, Room };
