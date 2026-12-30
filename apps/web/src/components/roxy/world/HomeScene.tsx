import { FURNITURE_BY_ID, footprint, type Home, hex, type Placed, ROOM } from "@jade/core/roxy";
import { Canvas, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { type ReactNode, useEffect, useMemo, useRef } from "react";
import { type PerspectiveCamera, Plane, Vector3 } from "three";
import { aim } from "../sky/camera.ts";
import { LoftShell, loftPalette, standing } from "../sky/places/loft.tsx";
import { Door, Engines, GOLDEN } from "../sky/SkyScene.tsx";
import { Diagnostics } from "./diagnostics.tsx";
import { FurnitureMesh } from "./Furniture.tsx";
import { TownLights } from "./light.tsx";
import { Pace, useContextLoss } from "./pace.tsx";
import { softwareGl } from "./software.ts";
import { type Spot, Thrift } from "./stage.tsx";

/** Decorating the cloud loft: the same room on its grid (see `HomeSchema`), with every piece there to be dragged. */

export type { Spot };

type Props = {
	home: Home;
	/** The furniture picked for moving or turning, outlined in the room. */
	selected?: string | null;
	onFloor: (spot: Spot) => void;
	onWall: (wall: "back" | "left", at: number) => void;
	onFurniture: (uid: string) => void;
	/** A piece dragged so its middle is here, or along a wall. Called as it goes, and only for a new square. */
	onDrag: (uid: string, to: Spot | { wall: "back" | "left"; at: number }) => void;
	label: string;
};

/** How far the pointer goes before a press is a drag rather than a tap. */
const SLOP = 6;
type Drag = { uid: string; id: number; sx: number; sy: number; moved: boolean; dx: number; dz: number; last: string };

export function HomeScene(props: Props) {
	const { home } = props;
	const software = useMemo(softwareGl, []);
	const onCreated = useContextLoss();
	// Where everything stands: its shadows are drawn again when this changes.
	const stamp = useMemo(() => JSON.stringify(home.items), [home]);
	const drag = useRef<Drag | null>(null);
	const dragged = useRef(false);
	const latest = useRef(props);
	latest.current = props;
	useEffect(() => {
		const up = (e: PointerEvent) => {
			if (drag.current?.id !== e.pointerId) return;
			dragged.current = drag.current.moved;
			drag.current = null;
		};
		window.addEventListener("pointerup", up, true);
		window.addEventListener("pointercancel", up, true);
		return () => {
			window.removeEventListener("pointerup", up, true);
			window.removeEventListener("pointercancel", up, true);
		};
	}, []);
	const grab = (placed: Placed) => (e: ThreeEvent<PointerEvent>) => {
		if (drag.current) return;
		e.stopPropagation();
		dragged.current = false;
		const { at } = standing(placed, FURNITURE_BY_ID.get(placed.item)!);
		// Held by where it was grabbed, so it doesn't jump under the finger.
		const ground = e.ray.intersectPlane(GROUND, hit) ?? hit.set(...at);
		drag.current = {
			uid: placed.uid,
			id: e.pointerId,
			sx: e.clientX,
			sy: e.clientY,
			moved: false,
			dx: at[0] - ground.x,
			dz: at[2] - ground.z,
			last: "",
		};
	};
	const move = (e: ThreeEvent<PointerEvent>) => {
		const d = drag.current;
		if (!d || d.id !== e.pointerId) return;
		if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < SLOP) return;
		d.moved = true;
		const p = latest.current;
		const placed = p.home.items.find((o) => o.uid === d.uid);
		const item = placed && FURNITURE_BY_ID.get(placed.item);
		if (!placed || !item) return;
		let to: Parameters<Props["onDrag"]>[1];
		if (item.kind === "wall") {
			// Whichever wall the ray meets inside the room.
			const back = e.ray.intersectPlane(BACK, hit);
			if (back && back.x >= 0) to = { wall: "back", at: back.x };
			else {
				const left = e.ray.intersectPlane(LEFT, hit);
				if (!left) return;
				to = { wall: "left", at: left.z };
			}
		} else {
			const g = e.ray.intersectPlane(GROUND, hit);
			if (!g) return;
			to = { x: g.x + d.dx, z: g.z + d.dz };
		}
		// Half squares: a piece an odd number wide has its middle on one.
		const key = "at" in to ? `${to.wall}${Math.round(to.at * 2)}` : `${Math.round(to.x * 2)},${Math.round(to.z * 2)}`;
		if (key === d.last) return;
		d.last = key;
		p.onDrag(d.uid, to);
	};
	return (
		<div
			className="h-full w-full"
			style={{ touchAction: "none" }}
			// A finger's drag has no click after it, so a new press always starts clean.
			onPointerDownCapture={() => {
				dragged.current = false;
			}}
			// A mouse's drag ends in a click; swallow it before the scene sees a tap on the floor.
			onClickCapture={(e) => {
				if (!dragged.current) return;
				dragged.current = false;
				e.stopPropagation();
			}}
		>
			<Canvas
				flat
				shadows={!software ? "percentage" : false}
				frameloop="demand"
				onCreated={onCreated}
				dpr={software ? 1 : [1, 2]}
				gl={{ alpha: true, antialias: true }}
				aria-label={props.label}
				role="img"
				style={{ touchAction: "none" }}
			>
				<Pace>
					<Thrift />
					{import.meta.env.DEV && <Diagnostics />}
					<TownLights area={ROOM} rig={GOLDEN} stamp={stamp} />
					<Framed />
					<LoftShell home={home} />
					<Door open={false} palette={loftPalette} />
					<Engines />
					<Touch at={[ROOM.w / 2, 0.01, ROOM.d / 2]} turn={[-Math.PI / 2, 0, 0]} size={[ROOM.w, ROOM.d]} onTap={(p) => props.onFloor(p)} />
					<Touch at={[ROOM.w / 2, 2, 0.01]} size={[ROOM.w, 4]} onTap={(p) => props.onWall("back", p.x)} />
					<Touch at={[0.01, 2, ROOM.d / 2]} turn={[0, Math.PI / 2, 0]} size={[ROOM.d, 4]} onTap={(p) => props.onWall("left", p.z)} />
					{/* Everywhere the pointer can go while something's held. */}
					<mesh
						position={[ROOM.w / 2, -0.02, ROOM.d / 2]}
						rotation={[-Math.PI / 2, 0, 0]}
						onPointerMove={move}
						userData={{ noShadow: true }}
					>
						<planeGeometry args={[90, 90]} />
						<meshBasicMaterial colorWrite={false} depthWrite={false} />
					</mesh>
					{home.items.map((p) => (
						<PlacedThing key={p.uid} placed={p} selected={p.uid === props.selected} onPick={props.onFurniture} onGrab={grab(p)} />
					))}
				</Pace>
			</Canvas>
		</div>
	);
}
const GROUND = new Plane(new Vector3(0, 1, 0), 0);
const BACK = new Plane(new Vector3(0, 0, 1), 0);
const LEFT = new Plane(new Vector3(1, 0, 0), 0);
const hit = new Vector3();

/** The sky city's own view of the room, still, between the keys and the edge of the panel. */
function Framed() {
	const camera = useThree((s) => s.camera) as PerspectiveCamera;
	const size = useThree((s) => s.size);
	const pad = size.height < 420 ? { top: 14, bottom: 14 } : { top: 76, bottom: 76 };
	useFrame(() => void aim(camera, size, { zoom: 1, x: 0, y: 0 }, pad), -2);
	return null;
}

/** A part of the room that can be tapped, over what's drawn there. */
function Touch({
	at,
	turn = [0, 0, 0],
	size,
	onTap,
}: {
	at: [number, number, number];
	turn?: [number, number, number];
	size: [number, number];
	onTap: (p: Vector3) => void;
}): ReactNode {
	return (
		<mesh
			position={at}
			rotation={turn}
			userData={{ noShadow: true }}
			onClick={(e) => {
				e.stopPropagation();
				onTap(e.point);
			}}
		>
			<planeGeometry args={size} />
			<meshBasicMaterial colorWrite={false} depthWrite={false} />
		</mesh>
	);
}

function PlacedThing({
	placed,
	selected,
	onPick,
	onGrab,
}: {
	placed: Placed;
	selected: boolean;
	onPick: (uid: string) => void;
	onGrab: (e: ThreeEvent<PointerEvent>) => void;
}) {
	const item = FURNITURE_BY_ID.get(placed.item);
	if (!item) return null;
	const { at, turn } = standing(placed, item);
	const wall = item.kind === "wall";
	const f = footprint(placed, item);
	return (
		<group
			position={at}
			onPointerDown={onGrab}
			onClick={(e) => {
				e.stopPropagation();
				onPick(placed.uid);
			}}
		>
			<group rotation={[0, turn, 0]}>
				<FurnitureMesh item={item} colour={placed.c1 ? hex("fabric", placed.c1) : undefined} />
				{selected && wall && <Outline w={item.w} d={0.1} y={1.7} upright />}
			</group>
			{selected && !wall && <Outline w={f.w} d={f.d} y={0.04} />}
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
