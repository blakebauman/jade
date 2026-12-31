import {
	type Actor,
	type Home,
	type Look,
	type PlacedThing,
	type PlaceKit,
	type PlaceState,
	type Pose,
	type SkyPlaceId,
	THING,
	TOWNSFOLK,
	type TownsfolkId,
	townsfolkLook,
	type Vec,
} from "@jade/core/roxy";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import {
	AdditiveBlending,
	CircleGeometry,
	CylinderGeometry,
	DoubleSide,
	type Group,
	InstancedMesh,
	type Mesh,
	MeshBasicMaterial,
	Object3D,
	type PerspectiveCamera,
	Quaternion,
	ShaderMaterial,
	Vector2,
	Vector3,
} from "three";
import { prefersReducedMotion } from "#/lib/hooks.ts";
import { type Surface, step } from "../sound.ts";
import { type Act, PALM, PetModel, RoxyModel, type Sockets } from "../three/RoxyModel.tsx";
import { Diagnostics } from "../world/diagnostics.tsx";
import { type Rig, TownLights } from "../world/light.tsx";
import { Pace, useContextLoss, useWake } from "../world/pace.tsx";
import { findPath, makeGrid, nearestFree } from "../world/path.ts";
import { softwareGl } from "../world/software.ts";
import { Thrift } from "../world/stage.tsx";
import { aim, hold, type View } from "./camera.ts";
import { type Body, bodyOf, FINGER, type Held, type Landing, landing, MOUSE, PERSON, pick, type Ray, type Target } from "./drag.ts";
import { Finds } from "./Finds.tsx";
import { Effects, type Fx } from "./fx.tsx";
import { modelOf } from "./models.ts";
import { Built, Toy } from "./paint.tsx";
import { SKY } from "./places/index.ts";
import type { MachineState } from "./places/types.ts";
import { OWN_PET } from "./play.ts";
import { DOOR, doorPieces, type Palette, THRUSTERS } from "./room.ts";

/**
 * A place in the sky city: the room, everyone and everything in it, and the hands that move them. The world itself is
 * data the route owns; this draws it, eases each thing from where it was to where it now is, and says what was let go
 * where. All movement happens in one frame loop (`Director`), so a full room re-renders React only when the world changes.
 */

export type SkyHandle = {
	/** Something off a shelf, already in the finger that's pulling it. */
	hold: (uid: string, kind: "thing" | "actor", e: { pointerId: number; clientX: number; clientY: number; pointerType: string }) => void;
	/** Where something new appears before it settles where it belongs. */
	from: (uid: string, at: Vec) => void;
	burst: Fx["burst"];
	beam: Fx["beam"];
	chew: (uid: string) => void;
	/** A find was picked up: a shower of stars where it was. */
	find: (id: string) => void;
};
/** What was tapped, other than a drag. */
export type Tap = { on: "thing" | "actor" | "spot"; id: string } | { on: "floor"; at: Vec };

type Props = {
	place: SkyPlaceId;
	/** Where people sit and things stand here. */
	kit: PlaceKit;
	home: Home;
	/** Finds already picked up. */
	found: ReadonlySet<string>;
	state: PlaceState;
	look: Look;
	/** The kid's saved looks, by id. */
	looks: ReadonlyMap<string, Look>;
	machine: MachineState;
	/** Who's doing something for a moment (waving back at a tap). */
	poses: Readonly<Record<string, Pose>>;
	label: string;
	onDrop: (kind: "thing" | "actor", uid: string, l: Landing) => void;
	onTap: (t: Tap) => void;
	onPick?: (kind: "thing" | "actor") => void;
	/** Something was let go over the tray, so it goes back. */
	overTray?: (x: number, y: number) => boolean;
	onTray?: (kind: "thing" | "actor", uid: string) => void;
	/** What the controls cover along the top and bottom (px): the room is framed between them. */
	pad: { top: number; bottom: number };
	handle: RefObject<SkyHandle | null>;
};

/** Golden hour: low peach sun, lilac bounce from the clouds below. */
export const GOLDEN: Rig = { sky: "#fffaf4", ground: "#d3c0d2", fill: 1.45, sun: "#ffe9cf", key: 1.85, rim: "#cdc4ff", rimI: 0.7 };
/** How far a press moves before it's a drag. */
const SLOP = 7;

type Pointer = {
	x: number;
	y: number;
	sx: number;
	sy: number;
	touch: boolean;
	moved: boolean;
	role: "grab" | "view";
	target?: Target | undefined;
	/** Where it was last frame, for the swing of what's held. */
	lx?: number;
	/** What's held is drawn this far from the finger (px), easing to above it. */
	dx: number;
	dy: number;
};
type Live = {
	group: Group | null;
	pos: Vector3;
	/** Where it was when it last changed place, against where it now belongs; it fades out. */
	off: Vector3;
	k: number;
	key: string;
	yaw: number;
	/** 0 to 1 as it first appears. */
	grow: number;
	squash: number;
	poked: number;
	/** How far it swings from the finger, and how fast. */
	lean: number;
	leaning: number;
	/** Let go in the air: it drops. */
	fall: boolean;
	/** Seconds since the last footfall. */
	stride: number;
	route: { x: number; z: number }[];
	walking: { current: number };
	/** Greeting someone. */
	smiling: boolean;
	act: { current: Act };
	sockets: Sockets | null;
	held: boolean;
	seen: boolean;
};
type Stage = {
	live: Map<string, Live>;
	pointers: Map<number, Pointer>;
	from: Map<string, Vec>;
	view: View;
	want: View;
	land: Landing | null;
	unit: number;
	/** Let go in the scene: these ease straight there; anyone else who moved walks. */
	dropped: Set<string>;
};

const liveOf = (s: Stage, uid: string): Live => {
	let l = s.live.get(uid);
	if (!l) {
		l = {
			group: null,
			pos: new Vector3(),
			off: new Vector3(),
			k: 1,
			key: "",
			yaw: 0,
			grow: 0,
			squash: 1,
			poked: 1,
			lean: 0,
			leaning: 0,
			fall: false,
			stride: 0,
			route: [],
			walking: { current: 0 },
			smiling: false,
			act: { current: { hold: [false, false], sit: false, carried: false, bite: 0, mood: "own" } },
			sockets: null,
			held: false,
			seen: false,
		};
		s.live.set(uid, l);
	}
	return l;
};

/** What each of the loft's floors sounds like underfoot. */
const LOFT_FLOOR: Record<Home["floor"]["style"], Surface> = { wood: "wood", darkwood: "wood", checker: "tile", carpet: "carpet" };

const facing = Math.atan2(8, 11);

export function SkyScene(props: Props) {
	const { place, kit, label } = props;
	const onCreated = useContextLoss();
	const software = useMemo(softwareGl, []);
	const stage = useRef<Stage>(null as unknown as Stage);
	stage.current ??= {
		live: new Map(),
		pointers: new Map(),
		from: new Map(),
		view: { zoom: 1, x: 0, y: 0 },
		want: { zoom: 1, x: 0, y: 0 },
		land: null,
		unit: 0.02,
		dropped: new Set(),
	};
	const camera = useRef<PerspectiveCamera>(null);
	const box = useRef<HTMLDivElement>(null);
	const latest = useRef(props);
	latest.current = props;
	const fx = useRef<Fx>(null);
	useHands(stage, camera, box, latest);
	// Forget whoever and whatever has gone. (Something just pulled off the tray is held a moment before it's here.)
	const { things, actors } = props.state;
	useEffect(() => {
		const here = new Set([...things, ...actors].map((o) => o.uid));
		for (const [uid, l] of stage.current.live) if (!here.has(uid) && !l.held) stage.current.live.delete(uid);
	}, [things, actors]);
	useImperativeHandle(props.handle, () => ({
		hold: (uid, kind, e) => {
			const r = box.current!.getBoundingClientRect();
			const x = e.clientX - r.left;
			const y = e.clientY - r.top;
			const target: Target = { kind, uid, x, y, r: 20, depth: 0 };
			stage.current.pointers.set(e.pointerId, {
				x,
				y,
				sx: x,
				sy: y,
				touch: e.pointerType !== "mouse",
				moved: true,
				role: "grab",
				target,
				dx: 0,
				dy: 0,
			});
			liveOf(stage.current, uid).held = true;
		},
		from: (uid, at) => void stage.current.from.set(uid, at),
		burst: (...a) => fx.current?.burst(...a),
		beam: (at) => fx.current?.beam(at),
		find: (id) => {
			const at = SKY[latest.current.place].finds?.[id];
			if (at) fx.current?.burst("made", at);
		},
		chew: (uid) => {
			liveOf(stage.current, uid).act.current.bite = performance.now();
		},
	}));
	const def = SKY[place];
	return (
		<div ref={box} className="h-full w-full cursor-grab select-none" style={{ touchAction: "none" }} data-testid="sky">
			<Canvas
				flat
				shadows={!software ? "percentage" : false}
				frameloop="demand"
				onCreated={(s) => {
					camera.current = s.camera as PerspectiveCamera;
					onCreated(s);
				}}
				dpr={software ? 1 : [1, 2]}
				gl={{ alpha: true, antialias: true }}
				aria-label={label}
				role="img"
				style={{ touchAction: "none" }}
			>
				<Pace>
					<Thrift />
					{import.meta.env.DEV && <Diagnostics />}
					<TownLights area={kit.area} rig={GOLDEN} />
					<Rigging stage={stage} pad={props.pad} near={def.near ?? 1} />
					<def.Room machine={props.machine} open={props.state.open} home={props.home} />
					{def.finds && <Finds at={def.finds} found={props.found} />}
					<Door open={props.state.open} palette={def.palette} />
					<Engines />
					{props.state.actors.map((a) => (
						<Person
							key={a.uid}
							actor={a}
							stage={stage}
							look={lookOf(a, props.look, props.looks)}
							bare={props.state.things.some((t) => "worn" in t.at && t.at.worn === a.uid)}
							pose={props.poses[a.uid]}
						/>
					))}
					{props.state.things.map((t) => (
						<Thing3D key={t.uid} thing={t} stage={stage} />
					))}
					<Director
						stage={stage}
						state={props.state}
						kit={kit}
						fx={fx}
						underfoot={place === "loft" ? LOFT_FLOOR[props.home.floor.style] : place === "park" ? "grass" : "tile"}
					/>
					<Effects ref={fx} />
				</Pace>
			</Canvas>
		</div>
	);
}

/** How someone looks. A look that's since been deleted goes back to the kid's own. */
function lookOf(a: Actor, me: Look, looks: ReadonlyMap<string, Look>): Look {
	if (a.who.kind === "look") return looks.get(a.who.id) ?? me;
	if (a.who.kind === "town") return townLook(a.who.id as TownsfolkId);
	return me;
}
const towns = new Map<string, Look>();
function townLook(id: TownsfolkId) {
	let l = towns.get(id);
	if (!l) {
		l = townsfolkLook(TOWNSFOLK.some((t) => t.id === id) ? id : "nova");
		towns.set(id, l);
	}
	return l;
}

// ── Hands ──

/** The ray through a point on the canvas. */
const ndc = new Vector2();
const near = new Vector3();
const far = new Vector3();
function rayAt(camera: PerspectiveCamera, el: HTMLElement, x: number, y: number): Ray {
	ndc.set((x / el.clientWidth) * 2 - 1, 1 - (y / el.clientHeight) * 2);
	near.set(ndc.x, ndc.y, -1).unproject(camera);
	far.set(ndc.x, ndc.y, 1).unproject(camera).sub(near).normalize();
	return { o: { x: near.x, y: near.y, z: near.z }, d: { x: far.x, y: far.y, z: far.z } };
}
const pr = new Vector3();
function onScreen(camera: PerspectiveCamera, el: HTMLElement, x: number, y: number, z: number) {
	pr.set(x, y, z).project(camera);
	return { x: ((pr.x + 1) / 2) * el.clientWidth, y: ((1 - pr.y) / 2) * el.clientHeight };
}

function targetsOf(s: Stage, camera: PerspectiveCamera, el: HTMLElement, state: PlaceState): Target[] {
	const out: Target[] = [];
	const px = 1 / s.unit;
	for (const t of state.things) {
		const l = s.live.get(t.uid);
		const m = modelOf(t.kind);
		if (!l?.seen || !m) continue;
		const b = (m.solid ?? m.glow ?? m.glass)!.boundingSphere!;
		out.push({
			kind: "thing",
			uid: t.uid,
			...onScreen(camera, el, l.pos.x, l.pos.y + b.center.y, l.pos.z),
			r: b.radius * px,
			depth: camera.position.distanceTo(l.pos),
		});
	}
	for (const a of state.actors) {
		const l = s.live.get(a.uid);
		if (!l?.seen) continue;
		const pet = a.who.kind === "pet";
		const tall = pet ? 0.6 : 1.8;
		out.push({
			kind: "actor",
			uid: a.uid,
			...onScreen(camera, el, l.pos.x, l.pos.y + 0.2, l.pos.z),
			top: onScreen(camera, el, l.pos.x, l.pos.y + tall, l.pos.z),
			r: 0.42 * px,
			depth: camera.position.distanceTo(l.pos),
		});
	}
	return out;
}

/** Every finger and the mouse: one may carry something in each hand; two on nothing pinch; one on nothing slides the view. */
function useHands(
	stage: RefObject<Stage>,
	camera: RefObject<PerspectiveCamera | null>,
	box: RefObject<HTMLDivElement | null>,
	latest: RefObject<Props>,
) {
	useEffect(() => {
		const el = box.current!;
		const s = stage.current;
		const at = (e: { clientX: number; clientY: number }) => {
			const r = el.getBoundingClientRect();
			return { x: e.clientX - r.left, y: e.clientY - r.top };
		};
		const views = () => [...s.pointers.values()].filter((p) => p.role === "view");
		const down = (e: PointerEvent) => {
			if (!camera.current || (e.pointerType === "mouse" && e.button !== 0)) return;
			const { x, y } = at(e);
			const touch = e.pointerType !== "mouse";
			const busy = new Set([...s.pointers.values()].map((p) => p.target?.uid));
			const targets = targetsOf(s, camera.current, el, latest.current.state).filter((t) => !busy.has(t.uid));
			const hit = pick(x, y, targets, touch ? FINGER : MOUSE);
			s.pointers.set(e.pointerId, {
				x,
				y,
				sx: x,
				sy: y,
				touch,
				moved: false,
				role: hit ? "grab" : "view",
				target: hit ?? undefined,
				dx: 0,
				dy: 0,
			});
			try {
				el.setPointerCapture(e.pointerId);
			} catch {
				// A pointer that's already gone.
			}
		};
		const move = (e: PointerEvent) => {
			const p = s.pointers.get(e.pointerId);
			const c = at(e);
			if (!p) {
				if (e.pointerType !== "mouse" || e.buttons || e.target !== el.querySelector("canvas") || !camera.current) return;
				const over = pick(c.x, c.y, targetsOf(s, camera.current, el, latest.current.state), MOUSE);
				el.style.cursor = over ? "grab" : spotAt(c.x, c.y) ? "pointer" : "default";
				return;
			}
			const px = p.x;
			const py = p.y;
			if (!p.moved && Math.hypot(c.x - p.sx, c.y - p.sy) > SLOP) {
				p.moved = true;
				if (p.role === "grab" && p.target) {
					const l = liveOf(s, p.target.uid);
					l.held = true;
					// Held where it was touched, then drawn up clear of the finger.
					p.dx = p.target.x - p.sx;
					p.dy = p.target.y - p.sy;
					el.style.cursor = "grabbing";
					latest.current.onPick?.(p.target.kind);
				}
			}
			if (p.role === "view" && p.moved) {
				const v = views();
				if (v.length >= 2) {
					const [a, b] = v as [Pointer, Pointer];
					const before = Math.hypot(a.x - b.x, a.y - b.y);
					p.x = c.x;
					p.y = c.y;
					const after = Math.hypot(a.x - b.x, a.y - b.y);
					zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, after / Math.max(20, before));
					slide((c.x - px) / 2, (c.y - py) / 2);
				} else slide(c.x - px, c.y - py);
				s.view = { ...s.want };
			}
			p.x = c.x;
			p.y = c.y;
		};
		const slide = (dx: number, dy: number) => {
			s.want = hold({ zoom: s.want.zoom, x: s.want.x - dx * s.unit, y: s.want.y + dy * s.unit });
		};
		const zoomAt = (x: number, y: number, by: number) => {
			const next = hold({ ...s.want, zoom: s.want.zoom * by });
			// What's under the fingers stays under them.
			const u = (s.unit * s.view.zoom) / s.want.zoom;
			const gain = u * (1 - s.want.zoom / next.zoom);
			s.want = hold({ zoom: next.zoom, x: s.want.x + (x - el.clientWidth / 2) * gain, y: s.want.y - (y - el.clientHeight / 2) * gain });
		};
		const spotAt = (x: number, y: number) => {
			const { place, kit, found } = latest.current;
			const def = SKY[place];
			const m = kit.machine.in;
			const spots = [
				...Object.entries(def.finds ?? {})
					.filter(([id]) => !found.has(id))
					.map(([id, at]) => ({ id: `find:${id}`, at: { ...at, y: at.y + 0.15 }, r: 0.3 })),
				{ id: "machine", at: { ...m, y: m.y - 0.6 }, r: 0.75 },
				{ id: "door", at: { x: 0, y: 1.4, z: DOOR.at }, r: 0.95 },
				...(def.friend ? [{ id: "friend", ...def.friend }] : []),
				...(def.spots ?? []),
			];
			return spots.find((o) => {
				const p = onScreen(camera.current!, el, o.at.x, o.at.y, o.at.z);
				return Math.hypot(p.x - x, p.y - y) < Math.max(o.r / s.unit, FINGER);
			})?.id;
		};
		const up = (e: PointerEvent) => {
			const p = s.pointers.get(e.pointerId);
			if (!p) return;
			s.pointers.delete(e.pointerId);
			el.style.cursor = "";
			const { onDrop, onTap, overTray, onTray } = latest.current;
			const gone = e.type === "pointercancel";
			if (p.role === "grab" && p.target) {
				const l = liveOf(s, p.target.uid);
				if (p.moved) {
					l.held = false;
					s.dropped.add(p.target.uid);
					// A call or a system swipe took the finger away: it goes back where it came from, unless it's new.
					if (!gone && overTray?.(e.clientX, e.clientY)) onTray?.(p.target.kind, p.target.uid);
					else {
						const land = camera.current && where(s, camera.current, el, p, latest.current);
						if (land && !gone) onDrop(p.target.kind, p.target.uid, land);
					}
					s.land = null;
				} else if (!gone) {
					l.poked = 0;
					onTap({ on: p.target.kind, id: p.target.uid });
				}
				return;
			}
			if (p.moved || gone || !camera.current || views().length) return;
			const c = at(e);
			const spot = spotAt(c.x, c.y);
			if (spot) return onTap({ on: "spot", id: spot });
			const { kit, state } = latest.current;
			const l = landing(rayAt(camera.current, el, c.x, c.y), { ...kit, seats: [] }, [], { kind: "actor", uid: "", pet: false }, state.open);
			onTap({ on: "floor", at: l.at });
		};
		const wheel = (e: WheelEvent) => {
			e.preventDefault();
			const c = at(e);
			zoomAt(c.x, c.y, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)));
		};
		el.addEventListener("pointerdown", down);
		el.addEventListener("wheel", wheel, { passive: false });
		// On the window: something pulled off the tray belongs to a finger that went down out there.
		window.addEventListener("pointermove", move);
		window.addEventListener("pointerup", up);
		window.addEventListener("pointercancel", up);
		return () => {
			el.removeEventListener("pointerdown", down);
			el.removeEventListener("wheel", wheel);
			window.removeEventListener("pointermove", move);
			window.removeEventListener("pointerup", up);
			window.removeEventListener("pointercancel", up);
		};
	}, [stage, camera, box, latest]);
}

/** Where what a finger holds would land now. */
function where(
	s: Stage,
	camera: PerspectiveCamera,
	el: HTMLElement,
	p: Pointer,
	{ kit, state }: Pick<Props, "kit" | "state">,
): Landing | null {
	if (!p.target) return null;
	const x = p.x + p.dx;
	const y = p.y + p.dy;
	if (p.target.kind === "thing") {
		const t = state.things.find((o) => o.uid === p.target!.uid);
		if (!t) return null;
		const held: Held = { kind: "thing", thing: t.kind };
		const bodies = state.actors.map((a) => bodyOf(a, kit));
		return landing(rayAt(camera, el, x, y), kit, bodies, held, state.open, state.machine.length >= 2);
	}
	const a = state.actors.find((o) => o.uid === p.target!.uid);
	if (!a) return null;
	const held: Held = { kind: "actor", uid: a.uid, pet: a.who.kind === "pet" };
	// A seat is found by their hips, the floor by their feet.
	const hips = landing(rayAt(camera, el, x, y - (held.pet ? 0.2 : 0.75) / s.unit), kit, [], held, state.open);
	return hips.kind === "seat" ? hips : landing(rayAt(camera, el, x, y), { ...kit, seats: [] }, [], held, state.open);
}

// ── What's drawn ──

/** The camera, eased to where the view wants it. */
function Rigging({ stage, pad, near }: { stage: RefObject<Stage>; pad: Props["pad"]; near: number }) {
	const camera = useThree((s) => s.camera) as PerspectiveCamera;
	const size = useThree((s) => s.size);
	const reduced = useMemo(prefersReducedMotion, []);
	const wake = useWake();
	const eased = useRef({ ...pad });
	useEffect(() => {
		// An upright phone starts closer, or the room would be a stamp in the middle of it.
		const tall = size.height / size.width;
		const zoom = Math.max(near, tall > 1.2 ? Math.min(1.75, tall * 0.85) : 1);
		const s = stage.current;
		if (s.want.zoom < zoom) s.want = s.view = hold({ zoom, x: s.want.x, y: s.want.y });
	}, [size, stage, near]);
	useFrame((_, dt) => {
		const s = stage.current;
		const k = reduced ? 1 : Math.min(1, dt * 12);
		const v = s.view;
		const w = s.want;
		if (Math.abs(v.zoom - w.zoom) + Math.abs(v.x - w.x) + Math.abs(v.y - w.y) > 0.002) wake();
		s.view = { zoom: v.zoom + (w.zoom - v.zoom) * k, x: v.x + (w.x - v.x) * k, y: v.y + (w.y - v.y) * k };
		const p = eased.current;
		const gap = Math.abs(p.top - pad.top) + Math.abs(p.bottom - pad.bottom);
		if (gap > 0.5) wake();
		p.top += (pad.top - p.top) * k;
		p.bottom += (pad.bottom - p.bottom) * k;
		s.unit = aim(camera, size, s.view, p);
	}, -2);
	return null;
}

function Person({
	actor,
	look,
	bare,
	pose,
	stage,
}: {
	actor: Actor;
	look: Look;
	bare: boolean;
	pose: Pose | undefined;
	stage: RefObject<Stage>;
}) {
	const l = liveOf(stage.current, actor.uid);
	l.smiling = !!pose;
	const pet = actor.who.kind === "pet" ? actor.who.id : null;
	const shown = useMemo<Look>(() => {
		// Their own pet keeps its colours and what it wears.
		if (actor.uid === OWN_PET) return look;
		if (pet) return { ...look, slots: { pet: { item: pet } } } as Look;
		if (!bare) return look;
		// Something from the room is on their head: their own hat comes off for it.
		const { hat: _, ...slots } = look.slots;
		return { ...look, slots };
	}, [look, bare, pet, actor.uid]);
	return (
		<group
			ref={(g) => {
				l.group = g;
			}}
			visible={false}
			userData={{ noCast: true }}
		>
			<group scale={PERSON}>
				{pet ? (
					<PetModel look={shown} />
				) : (
					<RoxyModel
						look={shown}
						{...(pose && { pose })}
						walking={l.walking}
						act={l.act}
						onSockets={(k) => {
							l.sockets = k;
						}}
					/>
				)}
			</group>
		</group>
	);
}

function Thing3D({ thing, stage }: { thing: PlacedThing; stage: RefObject<Stage> }) {
	const l = liveOf(stage.current, thing.uid);
	const baked = modelOf(thing.kind);
	// Bitten food gets smaller, so a kid can see there's some left.
	const max = THING.get(thing.kind)?.bites ?? 1;
	const left = THING.get(thing.kind)?.use === "eat" ? 0.6 + 0.4 * ((thing.bites ?? max) / max) : 1;
	return (
		<group
			ref={(g) => {
				l.group = g;
			}}
			visible={false}
			userData={{ noCast: true }}
		>
			<group scale={left}>{baked && <Toy baked={baked} />}</group>
		</group>
	);
}

/** How each hat sits on a head (its own units: the head is 0.6 across at the middle, its top about 0.6 up). */
const HATS: Record<string, { y: number; s: number; tilt?: number }> = {
	flowercrown: { y: 0.27, s: 1.75, tilt: -0.12 },
	crown: { y: 0.4, s: 1.6, tilt: -0.08 },
	cap: { y: 0.2, s: 1.85, tilt: -0.05 },
	helmet: { y: -0.78, s: 1.95 },
};

const goal = new Vector3();
const look = new Vector3();
const spin = new Quaternion();
const o3 = new Object3D();
const DISCS = 80;

/** Moves everyone and everything, once a frame. */
function Director({
	stage,
	state,
	kit,
	fx,
	underfoot,
}: {
	stage: RefObject<Stage>;
	state: PlaceState;
	kit: PlaceKit;
	fx: RefObject<Fx | null>;
	underfoot: Surface;
}) {
	const camera = useThree((s) => s.camera) as PerspectiveCamera;
	const el = useThree((s) => s.gl.domElement);
	const wake = useWake();
	const reduced = useMemo(prefersReducedMotion, []);
	const marker = useRef<Group>(null);
	const ring = useRef<Mesh>(null);
	const fill = useRef<MeshBasicMaterial>(null);
	const grid = useMemo(
		() =>
			makeGrid(kit.area, [
				...(kit.blocks ?? []),
				...kit.surfaces.filter((s) => !s.secret && s.y > 0 && s.y < 1.5),
				...kit.seats.map((s) => ({ cx: s.x, cz: s.z, r: 0.35 })),
			]),
		[kit],
	);
	const discs = useMemo(() => {
		const g = new CircleGeometry(0.5, 20);
		g.rotateX(-Math.PI / 2);
		const m = new InstancedMesh(g, new MeshBasicMaterial({ color: "#5b3550", transparent: true, opacity: 0.17, depthWrite: false }), DISCS);
		m.frustumCulled = false;
		m.userData.noShadow = true;
		m.count = 0;
		return m;
	}, []);
	useEffect(
		() => () => {
			discs.geometry.dispose();
			(discs.material as MeshBasicMaterial).dispose();
			discs.dispose();
		},
		[discs],
	);

	useFrame(({ clock }, raw) => {
		const s = stage.current;
		const dt = Math.min(raw, 0.1);
		const t = clock.elapsedTime;
		const px = 1 / s.unit;
		let moving = false;
		let n = 0;
		const disc = (x: number, y: number, z: number, r: number) => {
			if (n >= DISCS || r <= 0) return;
			o3.position.set(x, y + 0.012, z);
			o3.scale.set(r * 2, 1, r * 2);
			o3.updateMatrix();
			discs.setMatrixAt(n++, o3.matrix);
		};

		// ── Fingers ──
		s.land = null;
		/** Who has something held out to them, and what they'd do with it. */
		const offered = new Map<string, string>();
		for (const p of s.pointers.values()) {
			if (p.role !== "grab" || !p.moved || !p.target) continue;
			moving = true;
			const k = Math.min(1, dt * 14);
			const lift = p.target.kind === "thing" ? (p.touch ? -46 : -10) : (p.touch ? 1.5 : 1.15) * px * 0.8;
			p.dx += (0 - p.dx) * k;
			p.dy += (lift - p.dy) * k;
			s.land = where(s, camera, el, p, { kit, state });
			if (s.land?.kind === "person") offered.set(s.land.uid, s.land.do);
			const l = liveOf(s, p.target.uid);
			// It hangs from the finger, so it trails behind and swings back.
			const speed = raw > 0 ? (p.x - (p.lx ?? p.x)) / Math.max(raw, 0.008) : 0;
			p.lx = p.x;
			const pull = Math.max(-0.6, Math.min(0.6, speed * 0.0009));
			const st = Math.min(dt, 0.033);
			l.leaning += ((pull - l.lean) * 110 - l.leaning * 9) * st;
			l.lean = reduced ? 0 : l.lean + l.leaning * st;
			// In front of where it would land, so nothing hides it.
			const ray = rayAt(camera, el, p.x + p.dx, p.y + p.dy);
			const c = s.land?.at ?? { x: 5, y: 1, z: 4 };
			const along = Math.max(8, (c.x - ray.o.x) * ray.d.x + (c.y - ray.o.y) * ray.d.y + (c.z - ray.o.z) * ray.d.z - 2.4);
			l.pos.set(ray.o.x + ray.d.x * along, ray.o.y + ray.d.y * along + (p.target.kind === "actor" ? 0.25 : 0), ray.o.z + ray.d.z * along);
			l.key = "held";
			l.route = [];
			// Near the edge, the view follows, so a zoomed-in phone can reach the whole room.
			const edge = 44;
			const ex = p.x < edge ? p.x - edge : p.x > el.clientWidth - edge ? p.x - el.clientWidth + edge : 0;
			const ey = p.y < edge ? p.y - edge : p.y > el.clientHeight - edge ? p.y - el.clientHeight + edge : 0;
			if (ex || ey) s.want = hold({ zoom: s.want.zoom, x: s.want.x + ex * 0.08 * dt, y: s.want.y - ey * 0.08 * dt });
		}

		// ── People ──
		for (const a of state.actors) {
			const l = liveOf(s, a.uid);
			l.act.current.hold[0] = false;
			l.act.current.hold[1] = false;
		}
		for (const th of state.things) {
			if (!("held" in th.at) || liveOf(s, th.uid).held) continue;
			liveOf(s, th.at.held).act.current.hold[th.at.hand === "right" ? 0 : 1] = true;
		}
		for (const a of state.actors) {
			const l = liveOf(s, a.uid);
			const g = l.group;
			if (!g) continue;
			const b: Body = bodyOf(a, kit);
			const seat = "seat" in a.at ? kit.seats.find((o) => o.id === (a.at as { seat: string }).seat) : undefined;
			const key = seat ? seat.id : `${b.x},${b.z}`;
			goal.set(b.x, b.y, b.z);
			if (seat && b.lying) {
				// On their back: the feet are half their length from the middle of the bed.
				goal.x += Math.sin(seat.face) * 0.95;
				goal.z += Math.cos(seat.face) * 0.95;
				goal.y += 0.18;
			}
			let yaw = seat ? seat.face : facing;
			if (l.held) {
				l.act.current.carried = true;
				l.act.current.sit = false;
				yaw = facing;
			} else {
				l.act.current.carried = false;
				if (!l.seen) {
					l.pos.copy(goal);
					l.key = key;
					l.k = 1;
				} else if (l.key !== key) {
					const far = Math.hypot(goal.x - l.pos.x, goal.z - l.pos.z);
					// Let go: down onto the spot. Moved any other way (a tap on the floor, making room): they walk.
					if (!reduced && l.key !== "held" && !s.dropped.has(a.uid) && far > 0.5 && l.pos.x > 0 && goal.x > 0) {
						const from = nearestFree(grid, { x: l.pos.x, z: l.pos.z });
						const to = nearestFree(grid, { x: goal.x, z: goal.z });
						l.route = [from, ...findPath(grid, from, to)];
						l.pos.y = 0;
						l.k = 1;
						l.off.set(0, 0, 0);
					} else {
						l.off.subVectors(l.pos, goal);
						l.k = reduced ? 1 : 0;
						l.route = [];
						l.fall = l.key === "held";
					}
					l.key = key;
				}
				s.dropped.delete(a.uid);
				const next = l.route[0];
				if (next) {
					moving = true;
					const dx = next.x - l.pos.x;
					const dz = next.z - l.pos.z;
					const d = Math.hypot(dx, dz);
					const step = 3 * dt;
					if (d <= step) {
						l.pos.x = next.x;
						l.pos.z = next.z;
						l.route.shift();
						if (!l.route.length) {
							l.off.subVectors(l.pos, goal);
							l.k = 0;
						}
					} else {
						l.pos.x += (dx / d) * step;
						l.pos.z += (dz / d) * step;
					}
					if (d > 0.01) yaw = Math.atan2(dx, dz);
				} else {
					if (l.k < 1) {
						moving = true;
						l.k = Math.min(1, l.k + dt / 0.26);
						if (l.k >= 1 && l.fall) {
							l.fall = false;
							l.squash = 0;
							if (!seat && !reduced) fx.current?.burst("land", { x: goal.x, y: 0, z: goal.z });
						}
					}
					const e = l.fall ? l.k * l.k : 1 - (1 - l.k) ** 3;
					l.pos.copy(goal).addScaledVector(l.off, 1 - e);
					if (!l.fall) l.pos.y += Math.sin(Math.PI * l.k) * Math.min(0.35, l.off.length() * 0.3);
				}
				l.act.current.sit = !!seat && !b.lying && !l.route.length && l.k > 0.35;
			}
			const gift = offered.get(a.uid);
			l.act.current.mood = l.held
				? "surprised"
				: gift === "eat"
					? "yum"
					: gift || l.smiling
						? "happy"
						: b.lying && !l.route.length
							? "sleep"
							: "own";
			const walking = l.route.length ? 1 : 0;
			l.walking.current += (walking - l.walking.current) * Math.min(1, dt * 10);
			if (l.walking.current > 0.01) moving = true;
			l.stride = walking ? l.stride + dt : 0.2;
			if (l.stride > 0.35) {
				l.stride = 0;
				step(underfoot);
			}
			if (!l.seen) l.yaw = yaw;
			const turn = Math.atan2(Math.sin(yaw - l.yaw), Math.cos(yaw - l.yaw));
			if (Math.abs(turn) > 0.01) moving = true;
			l.yaw += turn * (reduced ? 1 : Math.min(1, dt * 10));
			const lying = b.lying && !l.held && !l.route.length;
			g.rotation.set(0, l.yaw, 0);
			if (lying) g.rotateX(-Math.PI / 2 + 0.12);
			moving = shape(l, g, dt, reduced) || moving;
			g.position.copy(l.pos);
			if (l.poked < 1) g.position.y += Math.sin(Math.PI * l.poked) * 0.18;
			moving = sway(l, g, camera, a.who.kind === "pet" ? 0.6 : 1.7, dt) || moving;
			g.visible = l.seen = true;
			g.updateMatrixWorld();
			const pet = a.who.kind === "pet";
			if (l.held) {
				const f = s.land;
				if (f) disc(f.at.x, f.at.y, f.at.z, pet ? 0.28 : 0.36);
			} else if (!seat) disc(l.pos.x, 0, l.pos.z, (pet ? 0.3 : 0.4) * (1 - Math.min(0.6, l.pos.y)));
		}

		// ── Things ──
		for (const th of state.things) {
			const l = liveOf(s, th.uid);
			const g = l.group;
			if (!g) continue;
			let key: string;
			let size = 1;
			spin.identity();
			if ("held" in th.at) {
				const who = s.live.get(th.at.held);
				const hand = who?.sockets?.hands[th.at.hand === "right" ? 0 : 1];
				key = `h:${th.at.held}:${th.at.hand}`;
				if (!hand || !who) continue;
				hand.updateWorldMatrix(true, false);
				hand.localToWorld(goal.set(PALM[0], PALM[1] - 0.02, PALM[2] + 0.02));
				goal.y -= 0.02;
				size = 0.92;
				spin.setFromAxisAngle(UP, who.yaw);
			} else if ("worn" in th.at) {
				const who = s.live.get(th.at.worn);
				const head = who?.sockets?.head;
				key = `w:${th.at.worn}`;
				if (!head) continue;
				const hat = HATS[th.kind] ?? { y: 0.5, s: 1.4 };
				head.updateWorldMatrix(true, false);
				head.localToWorld(goal.set(0, hat.y, 0));
				head.getWorldQuaternion(spin);
				size = hat.s * PERSON * 0.87;
			} else {
				key = `${th.at.x},${th.at.y},${th.at.z}`;
				goal.set(th.at.x, th.at.y, th.at.z);
				// Turned a little, each its own way, so a shelf of them doesn't look stamped.
				spin.setFromAxisAngle(UP, facing + ((th.at.x * 7.3 + th.at.z * 3.1) % 1) * 0.7 - 0.35);
			}
			if (!l.seen) {
				const from = s.from.get(th.uid);
				s.from.delete(th.uid);
				l.key = key;
				l.k = 1;
				if (from && !l.held) {
					l.off.set(from.x - goal.x, from.y - goal.y, from.z - goal.z);
					l.k = 0;
				} else if (!from && t < 1.5) l.grow = 1;
			}
			if (l.held) {
				size = 1.15;
				spin.setFromAxisAngle(UP, facing + Math.sin(t * 5) * 0.12);
			} else {
				if (l.key !== key) {
					l.off.subVectors(l.pos, goal);
					l.k = 0;
					l.fall = l.key === "held";
					l.key = key;
				}
				s.dropped.delete(th.uid);
				if (l.k < 1) {
					moving = true;
					const was = l.k;
					l.k = reduced ? 1 : Math.min(1, l.k + dt / 0.24);
					if (l.k >= 1 && was < 1) {
						l.squash = 0;
						if ("x" in th.at && !reduced) fx.current?.burst("land", th.at);
					}
				}
				const e = l.fall ? l.k * l.k : l.k * l.k * (3 - 2 * l.k);
				l.pos.copy(goal).addScaledVector(l.off, 1 - e);
				if (!l.fall) l.pos.y += Math.sin(Math.PI * l.k) * Math.min(0.4, l.off.length() * 0.25);
			}
			g.quaternion.copy(spin);
			moving = shape(l, g, dt, reduced) || moving;
			g.scale.multiplyScalar(size);
			g.position.copy(l.pos);
			moving = sway(l, g, camera, 0.4, dt) || moving;
			if (l.poked < 1) {
				g.position.y += Math.abs(Math.sin(Math.PI * 2 * l.poked)) * 0.35 * (1 - l.poked);
				g.rotateY(l.poked * Math.PI * 2);
			}
			g.visible = l.seen = true;
			if (l.held) {
				if (s.land) disc(s.land.at.x, s.land.at.y, s.land.at.z, 0.2);
			} else if ("x" in th.at) disc(l.pos.x, th.at.y, l.pos.z, 0.17);
		}
		discs.count = n;
		discs.instanceMatrix.needsUpdate = true;

		// ── Where it would land ──
		const m = marker.current;
		if (m) {
			m.visible = !!s.land;
			if (s.land) {
				const f = s.land;
				const person = f.kind === "person";
				m.position.set(f.at.x, f.at.y + 0.03, f.at.z);
				// Flat on what it would stand on; facing the kid round a head or a hand.
				if (person || f.kind === "machine") {
					m.quaternion.copy(camera.quaternion);
					look.copy(camera.position).sub(m.position).normalize();
					m.position.addScaledVector(look, 1.2);
				} else m.quaternion.setFromAxisAngle(SIDE, -Math.PI / 2);
				const big = f.kind === "machine" ? 1.5 : f.kind === "seat" ? 1.1 : person ? 0.95 : 0.62;
				m.scale.setScalar(big * (reduced ? 1 : 1 + Math.sin(t * 7) * 0.05));
				if (fill.current) fill.current.opacity = person || f.kind === "machine" ? 0.12 : 0.38;
				if (ring.current) ring.current.rotation.z = reduced ? 0 : t * 1.2;
			}
		}
		if (moving) wake();
	}, -1);
	return (
		<>
			<primitive object={discs} />
			<group ref={marker} visible={false}>
				<mesh ref={ring} renderOrder={5} userData={{ noShadow: true }}>
					<ringGeometry args={[0.44, 0.53, 6, 1]} />
					<meshBasicMaterial color="#ffffff" transparent opacity={0.95} depthWrite={false} depthTest={false} side={DoubleSide} />
				</mesh>
				<mesh renderOrder={4} userData={{ noShadow: true }}>
					<circleGeometry args={[0.46, 32]} />
					<meshBasicMaterial ref={fill} color="#b9a2ff" transparent opacity={0.38} depthWrite={false} side={DoubleSide} />
				</mesh>
			</group>
		</>
	);
}
const UP = new Vector3(0, 1, 0);
const SIDE = new Vector3(1, 0, 0);

const away = new Vector3();
const tip = new Vector3();
const swing = new Quaternion();
/** Hangs it from `top` above its foot, by as much as it's swinging; let go, it straightens up. True while it hasn't. */
function sway(l: Live, g: Group, camera: PerspectiveCamera, top: number, dt: number) {
	if (!l.held) {
		l.leaning = 0;
		l.lean *= Math.exp(-dt * 16);
	}
	if (Math.abs(l.lean) < 0.002) {
		l.lean = 0;
		return false;
	}
	swing.setFromAxisAngle(camera.getWorldDirection(away), l.lean);
	g.quaternion.premultiply(swing);
	g.position.y += top;
	g.position.sub(tip.set(0, top, 0).applyQuaternion(swing));
	return true;
}

/** Growing in, giving a little on landing, and a wobble when poked. True while any of it is going on. */
function shape(l: Live, g: Group, dt: number, reduced: boolean) {
	if (reduced) {
		l.grow = l.squash = l.poked = 1;
		g.scale.setScalar(1);
		return false;
	}
	const busy = l.grow < 1 || l.squash < 1 || l.poked < 1;
	l.grow = Math.min(1, l.grow + dt / 0.35);
	l.squash = Math.min(1, l.squash + dt / 0.32);
	l.poked = Math.min(1, l.poked + dt / 0.55);
	// Past full size and back.
	const in_ = l.grow - 1;
	const grow = l.grow >= 1 ? 1 : 1 + 2.7 * in_ ** 3 + 1.7 * in_ ** 2;
	const give = Math.sin(l.squash * Math.PI * 2) * (1 - l.squash) * 0.2;
	g.scale.set(grow * (1 + give * 0.6), grow * (1 - give), grow * (1 + give * 0.6));
	return busy;
}

/** The secret door sinks into the floor. */
export function Door({ open, palette }: { open: boolean; palette: Palette }) {
	const g = useRef<Group>(null);
	const at = useRef(open ? 1 : 0);
	const make = useMemo(() => () => doorPieces(palette), [palette]);
	const wake = useWake();
	const reduced = useMemo(prefersReducedMotion, []);
	useFrame((_, dt) => {
		const want = open ? 1 : 0;
		if (Math.abs(want - at.current) > 0.001) {
			at.current = reduced ? want : at.current + Math.sign(want - at.current) * Math.min(Math.abs(want - at.current), dt / 0.7);
			wake();
		}
		const k = at.current * at.current * (3 - 2 * at.current);
		if (!g.current) return;
		g.current.visible = k < 0.99;
		g.current.scale.y = Math.max(0.01, 1 - k);
	});
	return (
		<group ref={g} position={[-0.02, 0, DOOR.at]} userData={{ noCast: true }}>
			<Built make={make} cast={false} />
		</group>
	);
}

/** Light breathing under the engines: bright at the nozzle, gone by the tip. */
export function Engines() {
	const reduced = useMemo(prefersReducedMotion, []);
	const flame = useMemo(() => {
		const m = new ShaderMaterial({
			transparent: true,
			depthWrite: false,
			blending: AdditiveBlending,
			side: DoubleSide,
			vertexShader:
				"varying float up; varying vec3 n; varying vec3 v; void main() { up = uv.y; n = normalMatrix * mat3( instanceMatrix ) * normal; vec4 p = modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); v = -p.xyz; gl_Position = projectionMatrix * p; }",
			fragmentShader:
				"varying float up; varying vec3 n; varying vec3 v; void main() { float core = abs( dot( normalize( n + 1e-5 ), normalize( v ) ) ); float a = up * up * core * core * 0.55; gl_FragColor = vec4( mix( vec3( 0.25, 0.8, 0.9 ), vec3( 0.85, 1.0, 0.98 ), up ) * a, a ); }",
		});
		const i = new InstancedMesh(new CylinderGeometry(0.42, 0.16, 1.5, 24, 1, true), m, THRUSTERS.length);
		i.frustumCulled = false;
		i.userData.noShadow = true;
		return i;
	}, []);
	useEffect(
		() => () => {
			flame.geometry.dispose();
			(flame.material as ShaderMaterial).dispose();
			flame.dispose();
		},
		[flame],
	);
	useFrame(({ clock }) => {
		const t = clock.elapsedTime;
		THRUSTERS.forEach(([x, z], n) => {
			const k = reduced ? 1 : 1 + Math.sin(t * 3 + n * 2) * 0.14;
			o3.position.set(x, -2.42 - 0.75 * k, z);
			o3.scale.set(1, k, 1);
			o3.updateMatrix();
			flame.setMatrixAt(n, o3.matrix);
		});
		flame.instanceMatrix.needsUpdate = true;
	});
	return <primitive object={flame} />;
}
