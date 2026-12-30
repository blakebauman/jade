import { FURNITURE_BY_ID, footprint, type Home, hex, type Look, type Placed, ROOM } from "@jade/core/roxy";
import { FINISH } from "@jade/gloss";
import type { ThreeEvent } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo } from "react";
import { ToyMat } from "#/components/three/toy.tsx";
import * as sound from "../sound.ts";
import type { DriveInput } from "./drive.ts";
import { FurnitureMesh, Toon } from "./Furniture.tsx";
import { flooring, WALL_H, wallpaper } from "./home.ts";
import type { Block } from "./path.ts";
import { Board } from "./place/board.tsx";
import { type Spot, Walkers, WorldCanvas } from "./stage.tsx";

/** Roxy's home: one room on a grid (see `HomeSchema`), with Roxy and her pet walking about in it. */

export type { Spot };

type Props = {
	home: Home;
	look: Look;
	/** The furniture picked for moving or turning, outlined in the room. */
	selected?: string | null;
	onFloor: (spot: Spot) => void;
	onWall: (wall: "back" | "left", at: number) => void;
	onFurniture: (uid: string) => void;
	/** Where Roxy should walk to. */
	walkTo: Spot | null;
	/** Walks Roxy directly (keys or the touch stick), while playing. */
	drive?: RefObject<DriveInput>;
	label: string;
};

export function HomeScene(props: Props) {
	const blocks = useMemo(() => furnitureBlocks(props.home), [props.home]);
	// Where everything stands: its shadows are drawn again when this changes.
	const stamp = useMemo(() => JSON.stringify(props.home.items), [props.home]);
	return (
		<WorldCanvas area={ROOM} label={props.label} stamp={stamp}>
			<Board area={ROOM} kind="indoor" />
			<Room home={props.home} onFloor={props.onFloor} onWall={props.onWall} />
			{props.home.items.map((p) => (
				<PlacedThing key={p.uid} placed={p} selected={p.uid === props.selected} onPick={props.onFurniture} />
			))}
			<Walkers
				look={props.look}
				walkTo={props.walkTo}
				area={ROOM}
				blocks={blocks}
				drive={props.drive}
				onStep={() => sound.step(FLOOR_SURFACE[props.home.floor.style])}
				onHop={sound.hop}
			/>
		</WorldCanvas>
	);
}

/** What each floor sounds like underfoot. */
const FLOOR_SURFACE: Record<Home["floor"]["style"], sound.Surface> = { wood: "wood", darkwood: "wood", checker: "tile", carpet: "carpet" };

/** Floor furniture is in Roxy's way; rugs and wall things aren't. */
function furnitureBlocks(home: Home): Block[] {
	return home.items.flatMap((p) => {
		const item = FURNITURE_BY_ID.get(p.item);
		if (item?.kind !== "floor") return [];
		const f = footprint(p, item);
		return [{ x0: f.x0, z0: f.z0, x1: f.x0 + f.w, z1: f.z0 + f.d }];
	});
}

// ── The room ──

function Room({ home, onFloor, onWall }: { home: Home; onFloor: Props["onFloor"]; onWall: Props["onWall"] }) {
	const wallColour = hex("fabric", home.wall.c1);
	const wallTexture = useMemo(() => wallpaper(home.wall.pattern, wallColour), [home.wall.pattern, wallColour]);
	const floorTexture = useMemo(
		() => flooring(home.floor.style, home.floor.c1 && hex("fabric", home.floor.c1)),
		[home.floor.style, home.floor.c1],
	);
	useEffect(() => () => wallTexture.dispose(), [wallTexture]);
	useEffect(() => () => floorTexture.dispose(), [floorTexture]);

	const floorClick = (e: ThreeEvent<MouseEvent>) => {
		e.stopPropagation();
		onFloor({ x: e.point.x, z: e.point.z });
	};
	return (
		<group>
			{/* Floor: a slab, so the room reads as a toy box rather than a flat sheet. */}
			<mesh position={[ROOM.w / 2, -0.15, ROOM.d / 2]} onClick={floorClick}>
				<boxGeometry args={[ROOM.w, 0.3, ROOM.d]} />
				<ToyMat map={floorTexture} gloss={FINISH.satin} />
			</mesh>
			<mesh
				position={[ROOM.w / 2, WALL_H / 2, -0.1]}
				onClick={(e) => {
					e.stopPropagation();
					onWall("back", e.point.x);
				}}
			>
				<boxGeometry args={[ROOM.w, WALL_H, 0.2]} />
				<ToyMat map={wallTexture} gloss={FINISH.matte} />
			</mesh>
			<mesh
				position={[-0.1, WALL_H / 2, ROOM.d / 2]}
				rotation={[0, Math.PI / 2, 0]}
				onClick={(e) => {
					e.stopPropagation();
					onWall("left", e.point.z);
				}}
			>
				<boxGeometry args={[ROOM.d, WALL_H, 0.2]} />
				<ToyMat map={wallTexture} gloss={FINISH.matte} color="#e8e2d8" />
			</mesh>
			{/* Skirting boards. */}
			<mesh position={[ROOM.w / 2, 0.08, 0.02]}>
				<boxGeometry args={[ROOM.w, 0.16, 0.06]} />
				<Toon color="#f6f1e7" />
			</mesh>
			<mesh position={[0.02, 0.08, ROOM.d / 2]}>
				<boxGeometry args={[0.06, 0.16, ROOM.d]} />
				<Toon color="#f6f1e7" />
			</mesh>
		</group>
	);
}

function PlacedThing({ placed, selected, onPick }: { placed: Placed; selected: boolean; onPick: (uid: string) => void }) {
	const item = FURNITURE_BY_ID.get(placed.item);
	if (!item) return null;
	const colour = placed.c1 ? hex("fabric", placed.c1) : undefined;
	const pick = (e: ThreeEvent<MouseEvent>) => {
		e.stopPropagation();
		onPick(placed.uid);
	};
	if (item.kind === "wall") {
		const left = placed.wall === "left";
		const at = (left ? placed.z : placed.x) + item.w / 2;
		return (
			<group position={left ? [0.03, 0, at] : [at, 0, 0.03]} rotation={[0, left ? Math.PI / 2 : 0, 0]} onClick={pick}>
				<FurnitureMesh item={item} colour={colour} />
				{selected && <Outline w={item.w} d={0.1} y={1.7} upright />}
			</group>
		);
	}
	const f = footprint(placed, item);
	return (
		<group position={[f.x0 + f.w / 2, 0, f.z0 + f.d / 2]} onClick={pick}>
			<group rotation={[0, (-placed.rot * Math.PI) / 2, 0]}>
				<FurnitureMesh item={item} colour={colour} />
			</group>
			{selected && <Outline w={f.w} d={f.d} y={0.04} />}
		</group>
	);
}

/** A chalk-white frame around the picked furniture. */
function Outline({ w, d, y, upright }: { w: number; d: number; y: number; upright?: boolean }) {
	const t = 0.07;
	const bars: [number, number, number, number][] = upright
		? [
				[0, 0.7, w, t],
				[0, -0.7, w, t],
				[-w / 2, 0, t, 1.4],
				[w / 2, 0, t, 1.4],
			]
		: [
				[0, -d / 2, w, t],
				[0, d / 2, w, t],
				[-w / 2, 0, t, d],
				[w / 2, 0, t, d],
			];
	return (
		<group position={[0, y, upright ? 0.12 : 0]}>
			{bars.map(([x, z, bw, bd]) => (
				<mesh key={`${x}${z}`} position={upright ? [x, z, 0] : [x, 0, z]}>
					<boxGeometry args={upright ? [bw, bd, 0.02] : [bw, 0.02, bd]} />
					<meshBasicMaterial color="#ffffff" />
				</mesh>
			))}
		</group>
	);
}
