import "./sky.css";
import {
	type Actor,
	addActor,
	carryAlong,
	characterName,
	giveThing,
	ITEMS,
	type Look,
	moveActor,
	openSecret,
	PLACE_KIT,
	type Pose,
	petsFor,
	RECIPES,
	removeActor,
	runMachine,
	SKY_INFO,
	type SkyPlaceId,
	THING,
	TOWNSFOLK,
	takeFromShelf,
	tidyPlace,
	townsfolkLook,
	type Vec,
	type Who,
	type World,
} from "@jade/core/roxy";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Cherry, Sparkles, UsersRound } from "lucide-react";
import { Component, lazy, type ReactNode, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GameLogo } from "#/components/home/GameLogo.tsx";
import { useOnline } from "#/lib/hooks.ts";
import { useGamesFree } from "#/lib/play.ts";
import { newsOf, played } from "#/lib/records.ts";
import { orReload } from "#/lib/recover.ts";
import { type Studio, shownLook } from "#/lib/roxy.ts";
import { useWorld } from "#/lib/world.ts";
import { Destinations } from "../Destinations.tsx";
import { GameLoading } from "../GameLoading.tsx";
import { GameScreen, Hint } from "../GameScreen.tsx";
import { SoundOrb } from "../SoundOrb.tsx";
import * as sound from "../sound.ts";
import type { Landing } from "./drag.ts";
import { type Action, HereList } from "./HereList.tsx";
import { dropActor, dropThing, freeHand, type Happening, openSpot } from "./play.ts";
import type { SkyHandle, Tap } from "./SkyScene.tsx";
import { type Finger, type Guest, Tray } from "./Tray.tsx";

// three.js only loads on game screens.
const SkyScene = lazy(() => orReload(import("./SkyScene.tsx")).then((m) => ({ default: m.SkyScene })));

/** If this device can't draw 3D, say so: "What's here" can still do everything. */
class NoWebGL extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
	override state = { failed: false };
	static getDerivedStateFromError() {
		return { failed: true };
	}
	override componentDidCatch() {
		this.props.onFail();
	}
	override render() {
		if (this.state.failed)
			return (
				<p className="grid size-full place-items-center p-6 text-center text-page-muted">
					This device can’t show the 3D city, but “What’s here” still works.
				</p>
			);
		return this.props.children;
	}
}

/** How long a machine takes. */
const MAKING_MS = 1700;
let count = 0;
const newId = (what: string) => `${what.slice(0, 8)}-${Date.now().toString(36)}${(count++ % 1296).toString(36)}`;
/** Where each kid was last, so what they carry comes along. */
const lastPlace = new Map<string, SkyPlaceId>();
const GREETINGS: Pose[] = ["wave", "cheer", "twirl"];

export function SkyScreen({ childId, place, data }: { childId: string; place: SkyPlaceId; data: Studio }) {
	const online = useOnline();
	const info = SKY_INFO[place];
	const look = shownLook(childId, data);
	const name = characterName(look);
	const { world, set, now } = useWorld(childId, data.world);
	const here = world.places[place];
	const looks = useMemo<ReadonlyMap<string, Look>>(() => new Map(data.looks.map((l) => [l.id, l.look])), [data.looks]);
	const [noScene, setNoScene] = useState(false);
	const [tray, setTray] = useState<"things" | "people" | null>("things");
	const [note, setNote] = useState<{ text: string; show: boolean; n: number }>({ text: "", show: false, n: 0 });
	const [poses, setPoses] = useState<Record<string, Pose>>({});
	const [busy, setBusy] = useState(false);
	const handle = useRef<SkyHandle | null>(null);
	const trayBox = useRef<HTMLDivElement>(null);
	const [pad, setPad] = useState({ top: 58, bottom: 130 });
	// The room is framed above the drawer, however tall it is.
	useEffect(() => {
		const el = trayBox.current;
		if (!el || typeof ResizeObserver === "undefined") return;
		const watch = new ResizeObserver(() => {
			const low = window.innerHeight < 480;
			setPad({ top: low ? 8 : 58, bottom: el.getBoundingClientRect().height + (low ? 22 : 34) });
		});
		watch.observe(el);
		return () => watch.disconnect();
	}, []);
	const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
	useEffect(() => {
		const all = timers.current;
		return () => {
			for (const t of all) clearTimeout(t);
		};
	}, []);
	const later = useCallback((ms: number, f: () => void) => {
		const t = setTimeout(() => {
			timers.current.delete(t);
			f();
		}, ms);
		timers.current.add(t);
	}, []);

	/** Said out loud to a reader every time; shown only when it's news. */
	const say = useCallback(
		(text: string, show = false) => {
			setNote((o) => ({ text, show, n: o.n + 1 }));
			if (show) later(4200, () => setNote((o) => (o.text === text ? { ...o, show: false } : o)));
		},
		[later],
	);

	// Being here counts toward today's city quests (visiting twice counts once).
	const free = useGamesFree(childId);
	useEffect(() => {
		const news = newsOf(played(childId, { game: "town", place }, free.current));
		if (news) say(news, true);
	}, [childId, place, free, say]);

	// What they carry comes along.
	useEffect(() => {
		const from = lastPlace.get(childId);
		if (from && from !== place) set(carryAlong(now(), from, place));
		lastPlace.set(childId, place);
	}, [childId, place, set, now]);

	const nameOf = useCallback(
		(a: Pick<Actor, "who"> | undefined) => {
			const who = a?.who;
			if (who?.kind === "look") return data.looks.find((l) => l.id === who.id)?.name ?? name;
			if (who?.kind === "town") return TOWNSFOLK.find((t) => t.id === who.id)?.name ?? "Someone";
			if (who?.kind === "pet") return `the ${ITEMS.find((i) => i.id === who.id)?.label.toLowerCase() ?? "pet"}`;
			return name;
		},
		[data.looks, name],
	);
	const label = (kind: string) => `the ${THING.get(kind)?.label.toLowerCase() ?? "thing"}`;
	const actorOf = (w: World, uid: string | undefined) => w.places[place].actors.find((a) => a.uid === uid);

	/** Shows and says what just happened. */
	function happen(what: Happening) {
		if (what.did === "nothing") return sound.nope();
		const who = nameOf(actorOf(now(), what.who));
		const Who = who[0]!.toUpperCase() + who.slice(1);
		const it = what.thing ? label(what.thing) : "";
		const h = handle.current;
		switch (what.did) {
			case "bite":
			case "eaten":
				if (what.did === "eaten") sound.allGone();
				else sound.bite();
				h?.burst("crumbs", what.at);
				if (what.who) h?.chew(what.who);
				return say(what.did === "eaten" ? `${Who} finished ${it}.` : `${Who} took a bite of ${it}.`);
			case "sip":
				sound.sip();
				h?.burst("fizz", what.at);
				if (what.who) h?.chew(what.who);
				return say(`${Who} had a sip of ${it}.`);
			case "wear":
				sound.tryOn();
				h?.burst("wear", { ...what.at, y: what.at.y + 0.3 });
				return say(`${Who} put on ${it}.`);
			case "give":
				sound.setDown();
				return say(`${Who} is holding ${it}.`);
			case "feed":
				sound.plop();
				h?.burst("fizz", what.at);
				return say(`${it[0]!.toUpperCase()}${it.slice(1)} went in the ${RECIPES[place].label.toLowerCase()}.`);
			case "sit":
				sound.setDown();
				return say(`${Who} sat down.`);
			case "put":
				sound.setDown();
				return say(`You put down ${it}.`);
			case "stand":
				sound.setDown();
				return say(`${Who} moved.`);
		}
	}
	function drop(kind: "thing" | "actor", uid: string, l: Landing) {
		const { world: next, what } = kind === "thing" ? dropThing(now(), place, uid, l) : dropActor(now(), place, uid, l);
		set(next);
		happen(what);
	}

	// ── The machine: two things in, and it makes something ──
	const ready = here.machine.length >= 2;
	const full = here.things.length >= 60;
	useEffect(() => {
		if (!ready) return;
		if (full) {
			say("It’s too full in here to make anything. Tidy up first!", true);
			return;
		}
		setBusy(true);
		sound.blend();
		const t = setTimeout(() => {
			setBusy(false);
			const id = newId("made");
			const { in: from, out } = PLACE_KIT[place].machine;
			handle.current?.from(id, { ...from, y: from.y - 0.5 });
			const next = runMachine(now(), place, id);
			if (!next) return;
			set(next);
			sound.made();
			handle.current?.burst("made", { ...out, y: out.y + 0.4 });
			const kind = next.places[place].things.find((o) => o.uid === id)!.kind;
			say(`You made ${/^[aeiou]/i.test(THING.get(kind)!.label) ? "an" : "a"} ${THING.get(kind)!.label.toLowerCase()}!`, true);
		}, MAKING_MS);
		return () => {
			clearTimeout(t);
			setBusy(false);
		};
	}, [ready, full, place, now, set, say]);

	// ── Taps ──
	function pose(uid: string, p: Pose, ms = 1700) {
		setPoses((o) => ({ ...o, [uid]: p }));
		later(ms, () => setPoses(({ [uid]: _, ...o }) => o));
	}
	function greet(a: Actor) {
		const n = [...a.uid].reduce((s, c) => s + c.charCodeAt(0), 0);
		sound.hello(n);
		if (a.who.kind !== "pet") pose(a.uid, GREETINGS[Math.floor(Math.random() * GREETINGS.length)]!);
		const at = "x" in a.at ? a.at : PLACE_KIT[place].seats.find((s) => s.id === (a.at as { seat: string }).seat);
		if (at) handle.current?.burst("hello", { x: at.x, y: a.who.kind === "pet" ? 0.8 : 2, z: at.z });
		say(`${nameOf(a)[0]!.toUpperCase()}${nameOf(a).slice(1)} says hello.`);
	}
	function toggleDoor() {
		const open = !now().places[place].open;
		set(openSecret(now(), place, open));
		sound.secretDoor(open);
		if (open) handle.current?.burst("secret", { x: -0.6, y: 1, z: 4.1 });
		say(open ? "You found the secret room!" : "The secret room is shut.", open);
	}
	function tapMachine() {
		if (busy) return;
		const n = now().places[place].machine.length;
		sound.tap();
		const m = PLACE_KIT[place].machine.in;
		handle.current?.burst("fizz", m);
		say(n === 1 ? "One more thing and it’ll make something!" : `Drop two things in the ${RECIPES[place].label.toLowerCase()}.`, true);
	}
	function onTap(t: Tap) {
		if (t.on === "thing") {
			const kind = now().places[place].things.find((o) => o.uid === t.id)?.kind;
			sound.hop();
			if (kind) say(`${THING.get(kind)?.label}. Drag it to someone, or onto a table.`);
		} else if (t.on === "actor") {
			const a = actorOf(now(), t.id);
			if (a) greet(a);
		} else if (t.on === "spot") {
			if (t.id === "machine") tapMachine();
			else if (t.id === "door") toggleDoor();
			else {
				sound.beep();
				say("Beep boop!", true);
			}
		} else if (t.on === "floor") walkMe(t.at);
	}
	function walkMe(at: { x: number; z: number }) {
		const me = now().places[place].actors.find((a) => a.who.kind === "me");
		if (me) set(moveActor(now(), place, me.uid, at));
	}
	const walk = useRef(walkMe);
	walk.current = walkMe;
	// The arrow keys and WASD walk the kid's own character; it's the same walk a tap on the floor makes.
	useEffect(() => {
		const go: Record<string, [number, number]> = {
			ArrowUp: [0, -1],
			KeyW: [0, -1],
			ArrowDown: [0, 1],
			KeyS: [0, 1],
			ArrowLeft: [-1, 0],
			KeyA: [-1, 0],
			ArrowRight: [1, 0],
			KeyD: [1, 0],
		};
		const onKey = (e: KeyboardEvent) => {
			const d = go[e.code];
			const t = e.target;
			if (!d || e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]")) return;
			if (t instanceof HTMLElement && t.closest("input, textarea, select, [data-tray], section")) return;
			e.preventDefault();
			const me = now().places[place].actors.find((a) => a.who.kind === "me");
			if (!me) return;
			const at = "x" in me.at ? me.at : PLACE_KIT[place].start;
			// Across and up the screen, as the camera sees the floor.
			const [x, y] = d;
			walk.current({ x: at.x + (x * 0.81 + y * 0.59) * 0.7, z: at.z + (x * -0.59 + y * 0.81) * 0.7 });
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [now, place]);

	// ── The tray ──
	const guests = useMemo<Guest[]>(
		() => [
			{ id: "me", who: { kind: "me" }, name, look },
			...data.looks.map((l): Guest => ({ id: `look-${l.id}`, who: { kind: "look", id: l.id }, name: l.name, look: l.look })),
			...TOWNSFOLK.map((t): Guest => ({ id: `town-${t.id}`, who: { kind: "town", id: t.id }, name: t.name, look: townsfolkLook(t.id) })),
			...petsFor(ITEMS, new Set(data.unlocked)).map(
				(i): Guest => ({
					id: `pet-${i.id}`,
					who: { kind: "pet", id: i.id },
					name: i.label,
					pet: true,
					look: { ...look, slots: { pet: { item: i.id } } } as Look,
				}),
			),
		],
		[data.looks, data.unlocked, look, name],
	);
	const same = (a: Who, b: Who) => a.kind === b.kind && (a as { id?: string }).id === (b as { id?: string }).id;
	const inRoom = (g: Guest) => here.actors.find((a) => same(a.who, g.who));

	/** A new thing. Pulled off the tray it's in the finger; tapped, it goes to the kid's character. */
	function take(kind: string, held?: Finger) {
		const id = newId(kind);
		const w = now();
		const spot = openSpot(w, place);
		const next = takeFromShelf(w, place, kind, id, { ...spot, y: 0 });
		if (!next) {
			sound.nope();
			return say("There’s no room for any more things. Tidy up first!", true);
		}
		sound.lift();
		if (held) {
			handle.current?.hold(id, "thing", held);
			return set(next);
		}
		const me = next.places[place].actors.find((a) => a.who.kind === "me");
		const hand = me && freeHand(next, place, me.uid, id);
		const empty = me && !next.places[place].things.some((t) => "held" in t.at && t.at.held === me.uid && t.at.hand === hand);
		set(empty ? giveThing(next, place, id, me.uid, hand!) : next);
		say(empty ? `${name} is holding ${label(kind)}.` : `${label(kind)} is on the floor.`);
	}
	function invite(g: Guest, held?: Finger) {
		const there = inRoom(g);
		if (there) return sendHome(there.uid);
		const id = newId(g.who.kind);
		const at = openSpot(now(), place);
		const next = addActor(now(), place, g.who, id, at);
		if (!next) {
			sound.nope();
			return say("It’s full in here! Send someone home first.", true);
		}
		if (held) handle.current?.hold(id, "actor", held);
		else {
			handle.current?.beam({ x: at.x, y: 0, z: at.z });
			if (!g.pet) pose(id, "wave");
		}
		sound.beam(true);
		set(next);
		say(`${g.name} is here.`);
	}
	function sendHome(uid: string) {
		const a = actorOf(now(), uid);
		if (!a) return;
		const at = "x" in a.at ? a.at : PLACE_KIT[place].seats.find((s) => s.id === (a.at as { seat: string }).seat);
		if (at) handle.current?.beam({ x: at.x, y: 0, z: at.z });
		sound.beam(false);
		set(removeActor(now(), place, uid));
		say(`${nameOf(a)} went home.`);
	}
	function putAway(kind: "thing" | "actor", uid: string) {
		if (kind === "actor") return sendHome(uid);
		const w = now();
		const t = w.places[place].things.find((o) => o.uid === uid);
		if (!t) return;
		sound.putAway();
		set({ ...w, places: { ...w.places, [place]: { ...w.places[place], things: w.places[place].things.filter((o) => o.uid !== uid) } } });
		say(`You put ${label(t.kind)} away.`);
	}
	function tidy() {
		const before = now();
		set(tidyPlace(before, place));
		sound.decorated();
		say("All tidy!", true);
	}

	/** What a button in "What's here" does: the same landings a drag makes. */
	function act(a: Action) {
		if (a.do === "home") return sendHome(a.uid);
		if (a.do === "away") return putAway("thing", a.uid);
		if (a.do === "hello") {
			const who = actorOf(now(), a.uid);
			return who && greet(who);
		}
		if (a.do === "sit") return drop("actor", a.uid, { kind: "seat", seat: a.seat, at: a.at });
		if (a.do === "stand") return drop("actor", a.uid, { kind: "floor", at: { ...openSpot(now(), place), y: 0 } });
		if (a.do === "machine") return drop("thing", a.uid, { kind: "machine", at: PLACE_KIT[place].machine.in });
		if (a.do === "put") return drop("thing", a.uid, { kind: "surface", at: a.at });
		if (!("to" in a)) return;
		const who = actorOf(now(), a.to);
		if (!who) return;
		const seat = "seat" in who.at && PLACE_KIT[place].seats.find((s) => s.id === (who.at as { seat: string }).seat);
		const at: Vec = "x" in who.at ? { ...who.at, y: 1.6 } : { x: seat ? seat.x : 5, y: 1.4, z: seat ? seat.z : 5 };
		drop("thing", a.uid, { kind: "person", uid: a.to, do: a.do, at });
	}

	const things = PLACE_KIT[place].shelf;
	return (
		<GameScreen
			panelLabel="What’s here"
			panelKey="sky"
			panelOpen={false}
			scene={
				<div className="sky-air">
					<NoWebGL onFail={() => setNoScene(true)}>
						<Suspense fallback={<GameLoading game="town" label="On the way…" />}>
							<SkyScene
								place={place}
								state={here}
								look={look}
								looks={looks}
								machine={{ inside: here.machine, busy }}
								poses={poses}
								label={`${info.label}. ${here.actors.length} ${here.actors.length === 1 ? "person" : "people"} and ${here.things.length} things. Open “What’s here” to use them with buttons.`}
								onDrop={drop}
								onTap={onTap}
								onPick={() => sound.lift()}
								overTray={(x, y) => {
									const r = trayBox.current?.getBoundingClientRect();
									return !!r && x > r.left && x < r.right && y > r.top;
								}}
								onTray={putAway}
								pad={pad}
								handle={handle}
							/>
						</Suspense>
					</NoWebGL>
				</div>
			}
			back={
				<Link to="/play/$childId/games/roxy/town" params={{ childId }} className="orb glass" aria-label="Back to Town" title="Back to Town">
					<ArrowLeft aria-hidden />
				</Link>
			}
			eyebrow={`${name}’s Sky City`}
			title={info.label}
			logo={<GameLogo text={info.label} />}
			orbs={
				<>
					<SoundOrb scene={place} />
					<Destinations childId={childId} here={place} />
				</>
			}
			hints={
				<>
					<Hint keys={["Drag"]}>move anything</Hint>
					<Hint keys={["Scroll"]}>zoom</Hint>
				</>
			}
			prompt={
				<div className="flex flex-col items-center gap-2">
					{!online && <p className="glass glass-pill text-sm text-page-muted">You’re offline. Everything is kept on this device.</p>}
					<p role="status" className={note.show ? "sky-note" : "sr-only"} key={note.show ? note.n : 0}>
						{note.text}
					</p>
				</div>
			}
			actions={
				<div ref={trayBox} data-tray className="sky-dock">
					{tray && (
						<Tray
							key={tray}
							tab={tray}
							things={things}
							guests={guests}
							inRoom={(g) => !!inRoom(g)}
							onTake={take}
							onInvite={invite}
							drags={!noScene}
						/>
					)}
					<div className="sky-tabs">
						<button
							type="button"
							aria-expanded={tray === "things"}
							onClick={() => (sound.tap(), setTray(tray === "things" ? null : "things"))}
						>
							<Cherry aria-hidden /> Things
						</button>
						<button
							type="button"
							aria-expanded={tray === "people"}
							onClick={() => (sound.tap(), setTray(tray === "people" ? null : "people"))}
						>
							<UsersRound aria-hidden /> Friends
						</button>
						<button type="button" onClick={tidy}>
							<Sparkles aria-hidden /> Tidy up
						</button>
					</div>
				</div>
			}
			panel={<HereList place={place} state={here} nameOf={nameOf} onAct={act} onDoor={toggleDoor} />}
		/>
	);
}
