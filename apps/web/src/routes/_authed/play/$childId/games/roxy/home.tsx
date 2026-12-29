import "#/components/roxy/room.css";
import {
	characterName,
	FLOORS,
	FURNITURE,
	FURNITURE_BY_ID,
	type Furniture,
	fits,
	footprint,
	type Home,
	MAX_FURNITURE,
	PALETTES,
	type Placed,
	ROOM,
	WALLPAPERS,
} from "@jade/core/roxy";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Footprints, Lock, Paintbrush, RotateCw, Trash2 } from "lucide-react";
import { Component, lazy, type ReactNode, Suspense, useId, useState } from "react";
import { GameLogo } from "#/components/home/GameLogo.tsx";
import { BuyChoice, CornerWallet } from "#/components/play/BuyChoice.tsx";
import { Destinations } from "#/components/roxy/Destinations.tsx";
import { GameLoading } from "#/components/roxy/GameLoading.tsx";
import { GameScreen, GameStatus, Hint } from "#/components/roxy/GameScreen.tsx";
import { SoundOrb } from "#/components/roxy/SoundOrb.tsx";
import * as sound from "#/components/roxy/sound.ts";
import { TouchControls } from "#/components/roxy/TouchControls.tsx";
import { useDrive } from "#/components/roxy/world/useDrive.ts";
import { ApiError } from "#/lib/api.ts";
import { useChild } from "#/lib/child.ts";
import { useOnline } from "#/lib/hooks.ts";
import { orReload } from "#/lib/recover.ts";
import { type Pay, roxyApi, roxyQuery, type Studio, shownLook, useHomeDraft, useRevealed, useSendFinds } from "#/lib/roxy.ts";

// three.js only loads here, never on the practice screens.
const HomeScene = lazy(() => orReload(import("#/components/roxy/world/HomeScene.tsx")).then((m) => ({ default: m.HomeScene })));

/** If this device can't draw 3D, say so and keep the rest of the screen (decorating still saves). */
class NoWebGL extends Component<{ children: ReactNode }, { failed: boolean }> {
	override state = { failed: false };
	static getDerivedStateFromError() {
		return { failed: true };
	}
	override render() {
		if (this.state.failed)
			return (
				<p className="grid size-full place-items-center p-6 text-center text-page-muted">
					This device can’t show the 3D room, but you can still decorate it below.
				</p>
			);
		return this.props.children;
	}
}

export const Route = createFileRoute("/_authed/play/$childId/games/roxy/home")({
	loader: ({ context, params }) => context.queryClient.ensureQueryData(roxyQuery(params.childId)),
	component: RoxyHome,
});

function RoxyHome() {
	const child = useChild();
	const { data } = useSuspenseQuery(roxyQuery(child.id));
	return <HomeScreen key={child.id} childId={child.id} data={data} />;
}

const ROOM_LABEL: Record<Furniture["room"], string> = {
	bedroom: "Bedroom",
	living: "Living room",
	music: "Music room",
	gym: "Gym",
	art: "Art and science",
	pets: "For pets",
	holiday: "Holidays",
};
const PATTERN_LABEL: Record<Home["wall"]["pattern"], string> = {
	plain: "Plain",
	stripes: "Stripes",
	dots: "Dots",
	stars: "Stars",
	hearts: "Hearts",
};
const FLOOR_LABEL: Record<Home["floor"]["style"], string> = {
	wood: "Light wood",
	darkwood: "Dark wood",
	checker: "Checks",
	carpet: "Carpet",
};

const newUid = () => Math.random().toString(36).slice(2, 10);

/** The first spot in the room where this piece fits, scanning from the back-left corner. */
function freeSpot(home: Home, item: Furniture): Pick<Placed, "x" | "z" | "rot" | "wall"> | null {
	if (item.kind === "wall") {
		for (const wall of ["back", "left"] as const)
			for (let at = 0; at < (wall === "back" ? ROOM.w : ROOM.d); at++) {
				const p = { x: wall === "back" ? at : 0, z: wall === "left" ? at : 0, rot: 0, wall };
				if (fits(home, p, item)) return p;
			}
		return null;
	}
	for (let z = 0; z < ROOM.d; z++)
		for (let x = 0; x < ROOM.w; x++)
			for (const rot of [0, 1]) {
				if (fits(home, { x, z, rot }, item)) return { x, z, rot };
			}
	return null;
}

function HomeScreen({ childId, data }: { childId: string; data: Studio }) {
	const qc = useQueryClient();
	const online = useOnline();
	const id = useId();
	const draft = useHomeDraft(childId, data.home);
	useSendFinds(childId);
	const home = draft.home;
	const look = shownLook(childId, data);
	const name = characterName(look);
	const [mode, setMode] = useState<"play" | "decorate">("play");
	const [walkTo, setWalkTo] = useState<{ x: number; z: number } | null>(null);
	const [selected, setSelected] = useState<string | null>(null);
	const [unlocking, setUnlocking] = useState<Furniture | null>(null);
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState<string | null>(null);

	const unlocked = new Set(data.unlocked);
	const off = new Set<string>(data.holidaysOff);
	const owned = (f: Furniture) => f.cost === 0 || unlocked.has(f.id);
	const picked = home.items.find((p) => p.uid === selected);
	const pickedItem = picked && FURNITURE_BY_ID.get(picked.item);

	const update = (items: Placed[]) => draft.set({ ...home, items });
	const others = (uid: string) => ({ ...home, items: home.items.filter((p) => p.uid !== uid) });

	/** Move or turn the picked piece, if it fits there. */
	function shift(change: Partial<Placed>) {
		if (!picked || !pickedItem) return;
		const next = { ...picked, ...change };
		if (!fits(others(picked.uid), next, pickedItem)) {
			sound.nope();
			setMessage("It doesn’t fit there. Try another spot.");
			return;
		}
		if (change.rot !== undefined) sound.turned();
		else sound.nudged();
		setMessage(null);
		update(home.items.map((p) => (p.uid === picked.uid ? next : p)));
	}

	function add(item: Furniture) {
		setMessage(null);
		if (!owned(item)) {
			setUnlocking(item);
			return;
		}
		place(item, home);
	}

	/** Put a piece in the first spot it fits in `room`. Says why not, and returns false, when it can't go in. */
	function place(item: Furniture, room: Home): boolean {
		if (room.items.length >= MAX_FURNITURE) {
			sound.nope();
			setMessage(`The room holds ${MAX_FURNITURE} things. Take one out first.`);
			return false;
		}
		const spot = freeSpot(room, item);
		if (!spot) {
			sound.nope();
			setMessage(`There’s no room for the ${item.label.toLowerCase()}. Move something first.`);
			return false;
		}
		const placed: Placed = { uid: newUid(), item: item.id, ...spot, ...(item.colour && { c1: item.colour }) };
		draft.set({ ...room, items: [...room.items, placed] });
		setSelected(placed.uid);
		sound.placed();
		return true;
	}

	async function unlock(item: Furniture, pay: Pay) {
		setBusy(true);
		try {
			await roxyApi.unlock(childId, item.id, pay);
			sound.bought();
			await qc.invalidateQueries({ queryKey: roxyQuery(childId).queryKey });
			await qc.invalidateQueries({ queryKey: ["progress", childId] });
			setUnlocking(null);
			// Unlocked to be used: it goes straight into the room, like tapping a piece already owned.
			if (place(item, draft.current())) setMessage(`The ${item.label.toLowerCase()} is yours, and it’s in the room!`);
		} catch (err) {
			sound.nope();
			setMessage(
				err instanceof ApiError && err.status === 409
					? "That costs a bit more than you have right now."
					: "Couldn’t unlock that. Check the connection and try again.",
			);
		} finally {
			setBusy(false);
		}
	}

	const palette = FURNITURE.filter((f) => !(f.holiday && off.has(f.holiday)));
	const rooms = [...new Set(palette.map((f) => f.room))];
	// Walking with the keys or the stick is for playing; decorating keeps the keys for the panel.
	const drive = useDrive(mode === "play");

	return (
		<GameScreen
			panelLabel="Decorating panel"
			panelKey="home"
			scene={
				<NoWebGL>
					<Suspense fallback={<GameLoading game="roxy" label="Opening the door…" />}>
						<HomeScene
							home={home}
							look={look}
							walkTo={walkTo}
							drive={drive}
							selected={mode === "decorate" ? selected : null}
							label={`${name}’s home: ${home.items.length} things in the room`}
							onFloor={(spot) => {
								if (mode === "decorate" && picked && pickedItem && pickedItem.kind !== "wall") {
									const turned = picked.rot % 2 === 1;
									const w = turned ? pickedItem.d : pickedItem.w;
									const d = turned ? pickedItem.w : pickedItem.d;
									shift({ x: Math.round(spot.x - w / 2), z: Math.round(spot.z - d / 2) });
								} else setWalkTo(spot);
							}}
							onWall={(wall, at) => {
								if (mode === "decorate" && picked && pickedItem?.kind === "wall") {
									const start = Math.round(at - pickedItem.w / 2);
									shift(wall === "left" ? { wall, x: 0, z: start } : { wall, x: start, z: 0 });
								}
							}}
							onFurniture={(uid) => {
								if (mode === "decorate") return setSelected(uid);
								// Playing: walk over to it (she stops beside it, never on it).
								const p = home.items.find((x) => x.uid === uid);
								const item = p && FURNITURE_BY_ID.get(p.item);
								if (!p || !item) return;
								if (item.kind === "wall") {
									const at = p.wall === "left" ? { x: 0.6, z: p.z + item.w / 2 } : { x: p.x + item.w / 2, z: 0.8 };
									setWalkTo(at);
								} else {
									const f = footprint(p, item);
									setWalkTo({ x: f.x0 + f.w / 2, z: f.z0 + f.d / 2 });
								}
							}}
						/>
					</Suspense>
				</NoWebGL>
			}
			back={
				<Link
					to="/play/$childId/games/roxy"
					params={{ childId }}
					className="orb glass"
					aria-label="Back to the studio"
					title="Back to the studio"
				>
					<ArrowLeft aria-hidden />
				</Link>
			}
			eyebrow={`${name}’s world`}
			title={`${name}’s home`}
			logo={<GameLogo text={`${name}’s home`} />}
			orbs={
				<>
					<SoundOrb scene="home" />
					<div className="room-wallet">
						<CornerWallet wallet={data.wallet} />
					</div>
					<fieldset aria-label="What to do" className="room-mode">
						<button
							type="button"
							className="orb"
							aria-pressed={mode === "play"}
							aria-label="Play"
							title="Play"
							onClick={() => {
								if (mode !== "play") sound.tap();
								setMode("play");
							}}
						>
							<Footprints aria-hidden />
							<span>Play</span>
						</button>
						<button
							type="button"
							className="orb"
							aria-pressed={mode === "decorate"}
							aria-label="Decorate"
							title="Decorate"
							onClick={() => {
								if (mode !== "decorate") sound.tap();
								setMode("decorate");
							}}
						>
							<Paintbrush aria-hidden />
							<span>Decorate</span>
						</button>
					</fieldset>
					<Destinations childId={childId} here="home" />
				</>
			}
			status={<GameStatus>{mode === "play" ? `${home.items.length} things in the room` : "Decorating"}</GameStatus>}
			hints={
				mode === "play" && (
					<>
						<Hint keys={["W", "A", "S", "D"]}>walk</Hint>
						<Hint keys={["Space"]}>hop</Hint>
						<Hint keys={["Click"]}>walk there</Hint>
					</>
				)
			}
			touch={mode === "play" && <TouchControls drive={drive} />}
			prompt={
				<div className="room-tip">
					<p role="status" className="text-sm">
						{message ??
							(mode === "play"
								? `Tap the floor and ${name} walks there.`
								: picked
									? pickedItem?.kind === "wall"
										? "Tap a wall to move it."
										: "Tap the floor or use the arrows to move it."
									: "Pick something to add, or tap a piece in the room to move it.")}
					</p>
					{draft.saving && !online && <p className="text-sm text-page-muted">Saved on this device. It’ll sync when you’re back online.</p>}
				</div>
			}
			{...(mode === "decorate" && {
				panel: (
					<div className="room-panel">
						<div className="room-jump">
							<select
								aria-label="Jump to a section"
								value=""
								onChange={(e) => {
									const heading = document.getElementById(`${id}-${e.currentTarget.value}`);
									heading?.focus({ preventScroll: true });
									heading?.scrollIntoView({ block: "start" });
								}}
							>
								<option value="" disabled>
									Jump to…
								</option>
								{pickedItem && <option value="picked">{pickedItem.label}</option>}
								<option value="walls">Walls and floor</option>
								{rooms.map((room) => (
									<option key={room} value={room}>
										{ROOM_LABEL[room]}
									</option>
								))}
								{home.items.length > 0 && <option value="in-room">In the room</option>}
							</select>
							<div className="room-balance">
								<CornerWallet wallet={data.wallet} />
							</div>
						</div>
						{unlocking && (
							<Revealed key={unlocking.id}>
								<BuyChoice
									name={`the ${unlocking.label.toLowerCase()}`}
									cost={unlocking.cost}
									wallet={data.wallet}
									online={online}
									busy={busy}
									onBuy={(pay) => void unlock(unlocking, pay)}
									onCancel={() => setUnlocking(null)}
								/>
							</Revealed>
						)}

						{/* Keyed by piece, so picking another (or adding one) brings its keys into view. */}
						{picked && pickedItem && (
							<Revealed key={picked.uid}>
								<section aria-labelledby={`${id}-picked`} className="room-picked">
									<div className="room-picked-title">
										<h2 tabIndex={-1} id={`${id}-picked`} className="font-display text-xl font-semibold">
											{pickedItem.label}
										</h2>
										<button
											type="button"
											className="key"
											onClick={() => {
												sound.putAway();
												update(home.items.filter((p) => p.uid !== picked.uid));
												setSelected(null);
											}}
										>
											<Trash2 className="size-5" aria-hidden /> Put away
										</button>
									</div>
									<div className="room-moves">
										{pickedItem.kind !== "wall" && (
											<button type="button" className="key" onClick={() => shift({ rot: (picked.rot + 1) % 4 })}>
												<RotateCw className="size-5" aria-hidden /> <span className="short:sr-only">Turn</span>
											</button>
										)}
										<MoveKeys picked={picked} kind={pickedItem.kind} onMove={shift} />
									</div>
									{pickedItem.colour && (
										<Swatches
											value={picked.c1}
											label={`${pickedItem.label} colour`}
											onPick={(c1) => {
												sound.decorated();
												update(home.items.map((p) => (p.uid === picked.uid ? { ...p, c1 } : p)));
											}}
										/>
									)}
								</section>
							</Revealed>
						)}

						<section aria-labelledby={`${id}-walls`} className="space-y-3">
							<h2 tabIndex={-1} id={`${id}-walls`} className="font-display text-xl font-semibold">
								Walls and floor
							</h2>
							<fieldset aria-label="Wallpaper" className="flex flex-wrap gap-2">
								{WALLPAPERS.map((w) => (
									<button
										key={w}
										type="button"
										className="key !min-h-11"
										data-toggle
										aria-pressed={home.wall.pattern === w}
										data-pressed={home.wall.pattern === w}
										onClick={() => {
											sound.decorated();
											draft.set({ ...home, wall: { ...home.wall, pattern: w } });
										}}
									>
										{PATTERN_LABEL[w]}
									</button>
								))}
							</fieldset>
							<Swatches
								value={home.wall.c1}
								label="Wall colour"
								onPick={(c1) => {
									sound.decorated();
									draft.set({ ...home, wall: { ...home.wall, c1 } });
								}}
							/>
							<fieldset aria-label="Floor" className="flex flex-wrap gap-2">
								{FLOORS.map((fl) => (
									<button
										key={fl}
										type="button"
										className="key !min-h-11"
										data-toggle
										aria-pressed={home.floor.style === fl}
										data-pressed={home.floor.style === fl}
										onClick={() => {
											sound.decorated();
											draft.set({ ...home, floor: fl === "carpet" ? { style: fl, c1: home.floor.c1 ?? "f11" } : { style: fl } });
										}}
									>
										{FLOOR_LABEL[fl]}
									</button>
								))}
							</fieldset>
							{home.floor.style === "carpet" && (
								<Swatches
									value={home.floor.c1}
									label="Carpet colour"
									onPick={(c1) => {
										sound.decorated();
										draft.set({ ...home, floor: { style: "carpet", c1 } });
									}}
								/>
							)}
						</section>

						{rooms.map((room) => (
							<section key={room} aria-labelledby={`${id}-${room}`} className="space-y-3">
								<h2 tabIndex={-1} id={`${id}-${room}`} className="font-display text-xl font-semibold">
									{ROOM_LABEL[room]}
								</h2>
								<ul className="room-palette">
									{palette
										.filter((f) => f.room === room)
										.map((f) => (
											<li key={f.id}>
												<button
													type="button"
													className="key !min-h-11 !px-3"
													onClick={() => add(f)}
													aria-label={`Add ${f.label}${owned(f) ? "" : `, ${f.cost} tickets`}`}
												>
													{f.label}
													{!owned(f) && (
														<span className="inline-flex items-center gap-0.5 text-sm text-page-muted">
															<Lock className="size-3.5" aria-hidden /> {f.cost}
														</span>
													)}
												</button>
											</li>
										))}
								</ul>
							</section>
						))}

						{home.items.length > 0 && (
							<section aria-labelledby={`${id}-in-room`} className="space-y-3">
								<h2 tabIndex={-1} id={`${id}-in-room`} className="font-display text-xl font-semibold">
									In the room
								</h2>
								<ul className="flex flex-wrap gap-2">
									{home.items.map((p) => (
										<li key={p.uid}>
											<button
												type="button"
												className="key !min-h-11 !px-3"
												aria-pressed={p.uid === selected}
												data-pressed={p.uid === selected}
												onClick={() => setSelected(p.uid)}
											>
												{FURNITURE_BY_ID.get(p.item)?.label}
											</button>
										</li>
									))}
								</ul>
							</section>
						)}
					</div>
				),
			})}
		/>
	);
}

/** Scrolls into view when it opens (each `key` is a new opening): on a phone the furniture lists may be far below. */
function Revealed({ children }: { children: ReactNode }) {
	const ref = useRevealed<HTMLDivElement>("start");
	return (
		<div ref={ref} className="scroll-mt-20">
			{children}
		</div>
	);
}

/** Arrow keys for moving the picked piece one square, for anyone not tapping the room. */
function MoveKeys({ picked, kind, onMove }: { picked: Placed; kind: Furniture["kind"]; onMove: (c: Partial<Placed>) => void }) {
	if (kind === "wall") {
		const left = picked.wall === "left";
		const at = left ? picked.z : picked.x;
		const set = (n: number) => onMove(left ? { z: n } : { x: n });
		return (
			<>
				<button type="button" className="key" aria-label="Move along the wall, back" onClick={() => set(at - 1)}>
					<ArrowLeft className="size-5" aria-hidden />
				</button>
				<button type="button" className="key" aria-label="Move along the wall, forward" onClick={() => set(at + 1)}>
					<ArrowRight className="size-5" aria-hidden />
				</button>
				<button
					type="button"
					className="key"
					onClick={() => onMove(left ? { wall: "back", x: picked.z, z: 0 } : { wall: "left", z: picked.x, x: 0 })}
				>
					Other wall
				</button>
			</>
		);
	}
	return (
		<>
			<button type="button" className="key" aria-label="Move left" onClick={() => onMove({ x: picked.x - 1 })}>
				<ArrowLeft className="size-5" aria-hidden />
			</button>
			<button type="button" className="key" aria-label="Move right" onClick={() => onMove({ x: picked.x + 1 })}>
				<ArrowRight className="size-5" aria-hidden />
			</button>
			<button type="button" className="key" aria-label="Move back" onClick={() => onMove({ z: picked.z - 1 })}>
				<ArrowUp className="size-5" aria-hidden />
			</button>
			<button type="button" className="key" aria-label="Move forward" onClick={() => onMove({ z: picked.z + 1 })}>
				<ArrowDown className="size-5" aria-hidden />
			</button>
		</>
	);
}

function Swatches({ value, label, onPick }: { value: string | undefined; label: string; onPick: (key: string) => void }) {
	const colours = PALETTES.fabric as Record<string, string>;
	return (
		<fieldset aria-label={label} className="flex flex-wrap gap-2">
			{Object.keys(colours).map((k, i) => (
				<button
					key={k}
					type="button"
					aria-pressed={value === k}
					aria-label={`${label} ${i + 1}`}
					onClick={() => onPick(k)}
					className="room-swatch size-10 rounded-full shadow-[inset_0_-3px_0_rgb(0_0_0/0.2)] transition-transform active:translate-y-px aria-pressed:ring-4 aria-pressed:ring-page-ink aria-pressed:ring-offset-2 aria-pressed:ring-offset-page"
					style={{ background: colours[k] }}
				/>
			))}
		</fieldset>
	);
}
