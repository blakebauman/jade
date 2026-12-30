import "./sky.css";
import { FIND_TICKETS } from "@jade/core";
import {
	type Actor,
	addActor,
	carryAlong,
	characterName,
	FIND_BY_ID,
	FINDS,
	giveThing,
	ITEMS,
	type Look,
	loftKit,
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
	settle,
	THING,
	TOWNSFOLK,
	takeFromShelf,
	tidyPlace,
	townsfolkLook,
	type Vec,
	type Who,
	type World,
} from "@jade/core/roxy";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, Calculator, Cherry, Paintbrush, PawPrint, Search, Sparkles, UsersRound } from "lucide-react";
import { Component, lazy, type ReactNode, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GameLogo } from "#/components/home/GameLogo.tsx";
import { useOnline } from "#/lib/hooks.ts";
import { useGamesFree } from "#/lib/play.ts";
import { newsOf, played } from "#/lib/records.ts";
import { orReload } from "#/lib/recover.ts";
import { pendingFinds, recordFind, roxyQuery, type Studio, shownLook, useHomeDraft, useSendFinds } from "#/lib/roxy.ts";
import { speaker } from "#/lib/speaker.ts";
import { useWorld } from "#/lib/world.ts";
import { Destinations } from "../Destinations.tsx";
import { GameLoading } from "../GameLoading.tsx";
import { GameScreen, Hint } from "../GameScreen.tsx";
import { SoundOrb } from "../SoundOrb.tsx";
import * as sound from "../sound.ts";
import { FindMark, TownFinds } from "../TownFinds.tsx";
import { clearOf, type Landing } from "./drag.ts";
import { type Action, HereList } from "./HereList.tsx";
import { dropActor, dropThing, freeHand, type Happening, heel, OWN_PET, openSpot } from "./play.ts";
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
/** What the friend who lives in each place says. */
const FRIEND_LINES: Partial<Record<SkyPlaceId, string>> = {
	cafe: "Beep boop! Fresh smoothies!",
	park: "The gardener bot waters a daisy.",
	school: "The teacher bot flashes a smile.",
	tram: "All aboard! Beep beep!",
};
const GREETINGS: Pose[] = ["wave", "cheer", "twirl"];

export function SkyScreen({ childId, place, data }: { childId: string; place: SkyPlaceId; data: Studio }) {
	const online = useOnline();
	const info = SKY_INFO[place];
	const look = shownLook(childId, data);
	const name = characterName(look);
	const { world, set, now } = useWorld(childId, data.world, data.worldAt);
	const here = world.places[place];
	const { home } = useHomeDraft(childId, data.home);
	const kit = useMemo(() => (place === "loft" ? loftKit(home) : PLACE_KIT[place]), [place, home]);
	// Furniture may have moved since they were last here.
	useEffect(() => {
		if (place === "loft") set(settle(now(), place, kit));
	}, [place, kit, set, now]);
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

	// What they carry comes along, and so does their pet.
	const pet = look.slots.pet?.item;
	useEffect(() => {
		const from = lastPlace.get(childId);
		if (from && from !== place) set(carryAlong(now(), from, place, kit));
		lastPlace.set(childId, place);
		set(heel(now(), place, pet, kit));
	}, [childId, place, pet, kit, set, now]);

	const nameOf = useCallback(
		(a: Actor | undefined) => {
			if (a?.uid === OWN_PET && look.petName) return look.petName;
			const who = a?.who;
			if (who?.kind === "look") return data.looks.find((l) => l.id === who.id)?.name ?? name;
			if (who?.kind === "town") return TOWNSFOLK.find((t) => t.id === who.id)?.name ?? "Someone";
			if (who?.kind === "pet") return `the ${ITEMS.find((i) => i.id === who.id)?.label.toLowerCase() ?? "pet"}`;
			return name;
		},
		[data.looks, name, look.petName],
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
		const { world: next, what } = kind === "thing" ? dropThing(now(), place, uid, l, kit) : dropActor(now(), place, uid, l, kit);
		const mine = kind === "actor" && now().places[place].actors.find((a) => a.uid === uid)?.who.kind === "me";
		set(mine ? heelIfHere(next) : next);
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
			const { in: from, out } = kit.machine;
			handle.current?.from(id, { ...from, y: from.y - 0.5 });
			const next = runMachine(now(), place, id, kit);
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
	}, [ready, full, place, kit, now, set, say]);

	// ── Finds ──
	const qc = useQueryClient();
	useSendFinds(childId);
	const finds = useMemo(() => FINDS.filter((f) => f.place === place), [place]);
	// Finds this device hasn't got onto the server yet count too, so they survive a reload offline.
	const [found, setFound] = useState(() => new Set([...data.finds, ...pendingFinds(childId)]));
	/** Opens the panel when the board or the pets are tapped (a new value each time). */
	const [reveal, setReveal] = useState<string | null>(null);
	const hidden = finds.filter((f) => !found.has(f.id));
	function pickUp(findId: string) {
		const find = FIND_BY_ID.get(findId);
		if (!find || found.has(findId)) return;
		sound.found();
		setFound((s) => new Set([...s, findId]));
		const left = hidden.length - 1;
		// Free games have no tickets to count.
		const paid = data.wallet.free ? "" : ` That’s ${FIND_TICKETS} tickets.`;
		say(`You found the ${find.label.toLowerCase()}!${paid} ${left === 0 ? "That’s everything here!" : `${left} more hiding here.`}`, true);
		handle.current?.find(findId);
		// Kept on this device and sent now, or when the connection is back (finding twice changes nothing).
		void recordFind(childId, findId).then((sent) => {
			if (!sent) return;
			void qc.invalidateQueries({ queryKey: roxyQuery(childId).queryKey });
			void qc.invalidateQueries({ queryKey: ["play", childId] });
		});
	}

	// ── Taps ──
	function pose(uid: string, p: Pose, ms = 1700) {
		setPoses((o) => ({ ...o, [uid]: p }));
		later(ms, () => setPoses(({ [uid]: _, ...o }) => o));
	}
	function greet(a: Actor) {
		const n = [...a.uid].reduce((s, c) => s + c.charCodeAt(0), 0);
		sound.hello(n);
		if (a.who.kind !== "pet") pose(a.uid, GREETINGS[Math.floor(Math.random() * GREETINGS.length)]!);
		const at = "x" in a.at ? a.at : kit.seats.find((s) => s.id === (a.at as { seat: string }).seat);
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
		const m = kit.machine.in;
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
			else if (t.id.startsWith("find:")) pickUp(t.id.slice(5));
			else if (t.id === "board" || t.id === "adopt") {
				sound.tap();
				setReveal(`${t.id}:${Date.now()}`);
			} else {
				sound.beep();
				say(FRIEND_LINES[place] ?? "Beep boop!", true);
			}
		} else if (t.on === "floor") walkMe(t.at);
	}
	/** Sent home, their pet stays there until they go somewhere. */
	const heelIfHere = (w: World) => (w.places[place].actors.some((a) => a.uid === OWN_PET) ? heel(w, place, pet, kit) : w);
	function walkMe(at: { x: number; z: number }) {
		const me = now().places[place].actors.find((a) => a.who.kind === "me");
		if (me) set(heelIfHere(moveActor(now(), place, me.uid, clearOf(kit, { ...at, y: 0 }))));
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
			const at = "x" in me.at ? me.at : kit.start;
			// Across and up the screen, as the camera sees the floor.
			const [x, y] = d;
			walk.current({ x: at.x + (x * 0.81 + y * 0.59) * 0.7, z: at.z + (x * -0.59 + y * 0.81) * 0.7 });
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [now, place, kit]);

	// ── The tray ──
	function openTray(tab: "things" | "people") {
		sound.tap();
		setTray(tray === tab ? null : tab);
	}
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
		const spot = openSpot(w, place, kit);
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
		set(empty ? giveThing(next, place, id, me.uid, hand!, kit) : next);
		say(empty ? `${name} is holding ${label(kind)}.` : `${label(kind)} is on the floor.`);
	}
	function invite(g: Guest, held?: Finger) {
		const there = inRoom(g);
		if (there) return sendHome(there.uid);
		const id = newId(g.who.kind);
		const at = openSpot(now(), place, kit);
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
		const at = "x" in a.at ? a.at : kit.seats.find((s) => s.id === (a.at as { seat: string }).seat);
		if (at) handle.current?.beam({ x: at.x, y: 0, z: at.z });
		sound.beam(false);
		set(removeActor(now(), place, uid, kit));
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
		if (a.do === "stand") return drop("actor", a.uid, { kind: "floor", at: { ...openSpot(now(), place, kit), y: 0 } });
		if (a.do === "machine") return drop("thing", a.uid, { kind: "machine", at: kit.machine.in });
		if (a.do === "floor") return drop("thing", a.uid, { kind: "floor", at: { ...openSpot(now(), place, kit), y: 0 } });
		if (a.do === "put") return drop("thing", a.uid, { kind: "surface", at: a.at });
		if (!("to" in a)) return;
		const who = actorOf(now(), a.to);
		if (!who) return;
		const seat = "seat" in who.at && kit.seats.find((s) => s.id === (who.at as { seat: string }).seat);
		const at: Vec = "x" in who.at ? { ...who.at, y: 1.6 } : { x: seat ? seat.x : 5, y: 1.4, z: seat ? seat.z : 5 };
		drop("thing", a.uid, { kind: "person", uid: a.to, do: a.do, at });
	}

	const things = kit.shelf;
	return (
		<GameScreen
			panelLabel="What’s here"
			panelKey="sky"
			panelOpen={false}
			reveal={reveal}
			scene={
				<div className="sky-air">
					<NoWebGL onFail={() => setNoScene(true)}>
						<Suspense fallback={<GameLoading game="town" label="On the way…" />}>
							<SkyScene
								place={place}
								kit={kit}
								home={home}
								found={found}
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
				<Link
					to="/play/$childId/games/roxy/town"
					params={{ childId }}
					className="orb glass"
					aria-label="Back to the city"
					title="Back to the city"
				>
					<ArrowLeft aria-hidden />
				</Link>
			}
			eyebrow={`${name}’s Sky City`}
			title={info.label}
			logo={<GameLogo text={info.label} />}
			orbs={
				<>
					<SoundOrb scene={place} />
					{place === "loft" && (
						<Link
							to="/play/$childId/games/roxy/home"
							params={{ childId }}
							className="orb glass"
							aria-label="Decorate"
							title="Decorate"
							onClick={() => sound.tap()}
						>
							<Paintbrush aria-hidden />
						</Link>
					)}
					<Destinations childId={childId} here={place} />
				</>
			}
			{...(finds.length > 0 && { status: <TownFinds finds={finds} found={found} /> })}
			hints={
				<>
					<Hint keys={["Drag"]}>move anything</Hint>
					<Hint keys={["Scroll"]}>zoom</Hint>
				</>
			}
			prompt={
				<div className="flex flex-col items-center gap-2">
					{!online && <p className="glass glass-pill text-sm text-page-muted">You’re offline. Everything is kept on this device.</p>}
					{/* Always there, so a reader hears each change; the bubble is the same words for the eye. */}
					<p role="status" className="sr-only">
						{note.text}
					</p>
					{note.show && (
						<p className="sky-note" key={note.n} aria-hidden>
							{note.text}
						</p>
					)}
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
						<button type="button" aria-expanded={tray === "things"} onClick={() => openTray("things")}>
							<Cherry aria-hidden /> Things
						</button>
						<button type="button" aria-expanded={tray === "people"} onClick={() => openTray("people")}>
							<UsersRound aria-hidden /> Friends
						</button>
						<button type="button" onClick={tidy}>
							<Sparkles aria-hidden /> Tidy up
						</button>
					</div>
				</div>
			}
			panel={
				<div className="space-y-6">
					{place === "school" && (
						<section aria-labelledby="sky-board" className="patch space-y-3 p-4">
							<h2 id="sky-board" className="font-display text-xl font-semibold">
								The big board
							</h2>
							<p className="text-page-muted">Practice earns stars for {name}’s wardrobe and home.</p>
							<div className="flex flex-wrap gap-2">
								<Link to="/play/$childId/spelling" params={{ childId }} className="key" onClick={() => speaker.unlock()}>
									<BookOpen className="size-5" aria-hidden /> Spelling
								</Link>
								<Link to="/play/$childId/math" params={{ childId }} className="key" onClick={() => speaker.unlock()}>
									<Calculator className="size-5" aria-hidden /> Math
								</Link>
							</div>
						</section>
					)}
					{place === "petshop" && (
						<section aria-labelledby="sky-adopt" className="patch space-y-3 p-4">
							<h2 id="sky-adopt" className="font-display text-xl font-semibold">
								Adopt a pet
							</h2>
							<p className="text-page-muted">Cats, dogs, bunnies, lizards and more. Pick one to walk with {name}.</p>
							<Link to="/play/$childId/games/roxy" params={{ childId }} search={{ tab: "pets" }} className="key">
								<PawPrint className="size-5" aria-hidden /> Choose a pet
							</Link>
						</section>
					)}
					{finds.length > 0 && (
						<section aria-labelledby="sky-finds" className="space-y-3">
							<h2 id="sky-finds" className="font-display text-xl font-semibold">
								Hidden here
							</h2>
							<ul className="flex flex-wrap gap-2">
								{finds.map((f) => (
									<li key={f.id} className={found.has(f.id) ? "town-prize" : "slot px-3 py-1.5 text-sm text-page-muted"}>
										{found.has(f.id) ? (
											<>
												<FindMark find={f} /> {f.label}
											</>
										) : (
											"Still hidden"
										)}
									</li>
								))}
							</ul>
							{hidden.length > 0 && (
								<button type="button" className="key" onClick={() => pickUp(hidden[0]!.id)}>
									<Search className="size-5" aria-hidden /> Help me look
								</button>
							)}
						</section>
					)}
					<HereList place={place} kit={kit} state={here} nameOf={nameOf} onAct={act} onDoor={toggleDoor} />
				</div>
			}
		/>
	);
}
