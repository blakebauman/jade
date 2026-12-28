import { FIND_TICKETS } from "@jade/core";
import { characterName, FIND_BY_ID, FINDS, PLACE_INFO, PLACES, type PlaceId } from "@jade/core/roxy";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, Calculator, Gift, PawPrint, Search } from "lucide-react";
import { Component, lazy, type ReactNode, Suspense, useEffect, useId, useRef, useState } from "react";
import { z } from "zod";
import { GameLogo } from "#/components/home/GameLogo.tsx";
import { Destinations } from "#/components/roxy/Destinations.tsx";
import { GameLoading } from "#/components/roxy/GameLoading.tsx";
import { GameScreen, GameStatus, Hint } from "#/components/roxy/GameScreen.tsx";
import { SoundOrb } from "#/components/roxy/SoundOrb.tsx";
import * as sound from "#/components/roxy/sound.ts";
import { TouchControls } from "#/components/roxy/TouchControls.tsx";
import { nearest, type Target } from "#/components/roxy/world/near.ts";
import type { Hotspot } from "#/components/roxy/world/PlaceScene.tsx";
import { useDrive } from "#/components/roxy/world/useDrive.ts";
import { useChild } from "#/lib/child.ts";
import { useOnline } from "#/lib/hooks.ts";
import { useGamesFree } from "#/lib/play.ts";
import { newsOf, played } from "#/lib/records.ts";
import { orReload } from "#/lib/recover.ts";
import { pendingFinds, recordFind, roxyQuery, type Studio, shownLook, useSendFinds } from "#/lib/roxy.ts";
import { speaker } from "#/lib/speaker.ts";

const scene = () => import("#/components/roxy/world/PlaceScene.tsx");
// three.js only loads on game screens.
const PlaceScene = lazy(() => orReload(scene()).then((m) => ({ default: m.PlaceScene })));

export const Route = createFileRoute("/_authed/play/$childId/games/roxy/place/$placeId")({
	params: {
		parse: (p) => ({ placeId: z.enum(PLACES).parse(p.placeId) }),
		stringify: (p) => ({ placeId: p.placeId }),
	},
	loader: ({ context, params }) => context.queryClient.ensureQueryData(roxyQuery(params.childId)),
	component: PlaceScreen,
});

/** If this device can't draw 3D, say so; the finds and buttons below still work. */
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
					This device can’t show the 3D town, but the buttons below still work.
				</p>
			);
		return this.props.children;
	}
}

function PlaceScreen() {
	const child = useChild();
	const { placeId } = Route.useParams();
	const { data } = useSuspenseQuery(roxyQuery(child.id));
	return <Place key={`${child.id}-${placeId}`} childId={child.id} place={placeId} data={data} />;
}

function Place({ childId, place, data }: { childId: string; place: PlaceId; data: Studio }) {
	const qc = useQueryClient();
	const online = useOnline();
	const id = useId();
	const info = PLACE_INFO[place];
	const look = shownLook(childId, data);
	const name = characterName(look);
	const finds = FINDS.filter((f) => f.place === place);
	// Finds this device hasn't got onto the server yet count too, so they survive a reload offline.
	const [found, setFound] = useState(() => new Set([...data.finds, ...pendingFinds(childId)]));
	/** No 3D here, so Roxy can't walk over: "Help me look" picks things up straight away. */
	const [noScene, setNoScene] = useState(false);
	const [walkTo, setWalkTo] = useState<{ x: number; z: number } | null>(null);
	const [message, setMessage] = useState<string | null>(null);
	const [panel, setPanel] = useState<Hotspot | null>(null);
	/** The find Roxy is walking over to pick up. */
	const heading = useRef<string | null>(null);
	/** Opens the panel when a hotspot is used (a new value each time). */
	const [reveal, setReveal] = useState<string | null>(null);
	const drive = useDrive(!noScene);
	/** What she's standing beside, for "Press E". */
	const [near, setNear] = useState<Target | null>(null);
	const targets = useRef<Target[]>([]);
	const at = useRef<{ x: number; z: number } | null>(null);
	useEffect(() => {
		// The list comes with the 3D code, so it only loads once the scene has.
		void scene()
			.then((m) => {
				targets.current = m.placeTargets(place, found);
				setNear(at.current && nearest(at.current, targets.current));
			})
			.catch(() => {});
	}, [place, found]);

	useSendFinds(childId);
	const free = useGamesFree(childId);

	// Being here counts toward today's town quests (visiting twice counts once).
	useEffect(() => {
		const news = newsOf(played(childId, { game: "town", place }, free.current));
		if (news) setMessage(news);
	}, [childId, place, free]);

	async function walkToFind(findId: string) {
		if (noScene) {
			pickUp(findId);
			return;
		}
		// The 3D code may not be here yet, and offline it may never come (it isn't cached until a place has been
		// opened online): then she can't walk over, so pick it up now.
		const loaded = await scene().catch(() => null);
		if (!loaded) {
			pickUp(findId);
			return;
		}
		const spot = loaded.findSpot(place, findId);
		if (!spot) return;
		heading.current = findId;
		setWalkTo({ ...spot });
	}

	function pickUp(findId: string) {
		const find = FIND_BY_ID.get(findId);
		if (!find || found.has(findId)) return;
		sound.found();
		setFound((s) => new Set([...s, findId]));
		const left = finds.filter((f) => f.id !== findId && !found.has(f.id)).length;
		// Free games have no tickets to count.
		const paid = data.wallet.free ? "" : ` That’s ${FIND_TICKETS} tickets.`;
		setMessage(`You found the ${find.label.toLowerCase()}!${paid} ${left === 0 ? "That’s everything here!" : `${left} more hiding here.`}`);
		// Kept on this device and sent now, or when the connection is back (finding twice changes nothing).
		void recordFind(childId, findId).then((sent) => {
			if (!sent) return;
			void qc.invalidateQueries({ queryKey: roxyQuery(childId).queryKey });
			void qc.invalidateQueries({ queryKey: ["play", childId] });
		});
	}

	const hidden = finds.filter((f) => !found.has(f.id));

	function openHotspot(spot: Hotspot) {
		sound.tap();
		setPanel(spot);
		setReveal(`${spot}:${Date.now()}`);
	}
	function act(t: Target) {
		if (t.kind === "find") void walkToFind(t.id);
		else openHotspot(t.id as Hotspot);
	}
	const acting = useRef(act);
	acting.current = act;
	// E uses whatever she's beside, the keyboard twin of the prompt's button.
	useEffect(() => {
		if (!near) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.code !== "KeyE" || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
			const t = e.target;
			if (t instanceof HTMLElement && (t.isContentEditable || t.closest("input, textarea, select"))) return;
			e.preventDefault();
			acting.current(near);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [near]);
	const nearLabel =
		near?.kind === "find"
			? { verb: "pick up", what: `the ${FIND_BY_ID.get(near.id)?.label.toLowerCase() ?? "find"}`, key: "Pick up" }
			: near?.id === "chalkboard"
				? { verb: "read", what: "the chalkboard", key: "Read" }
				: near
					? { verb: "look at", what: "the pets", key: "Look" }
					: null;

	return (
		<GameScreen
			panelLabel="What’s here"
			panelKey="place"
			panelOpen={false}
			reveal={reveal}
			scene={
				<NoWebGL onFail={() => setNoScene(true)}>
					<Suspense fallback={<GameLoading game="town" label="On the way…" />}>
						<PlaceScene
							place={place}
							look={look}
							found={found}
							walkTo={walkTo}
							drive={drive}
							label={`${info.label}. ${hidden.length} things still hidden.`}
							onGround={(spot) => {
								heading.current = null;
								setWalkTo(spot);
							}}
							onFind={(findId) => void walkToFind(findId)}
							onHotspot={openHotspot}
							onArrive={() => {
								if (heading.current) {
									const findId = heading.current;
									heading.current = null;
									pickUp(findId);
								}
							}}
							onMove={(spot) => {
								at.current = spot;
								const t = nearest(spot, targets.current);
								setNear((was) => (was?.id === t?.id ? was : t));
							}}
						/>
					</Suspense>
				</NoWebGL>
			}
			back={
				<Link to="/play/$childId/games/roxy/town" params={{ childId }} className="orb glass" aria-label="Back to Town" title="Back to Town">
					<ArrowLeft aria-hidden />
				</Link>
			}
			eyebrow={`${name}’s town`}
			title={info.label}
			logo={<GameLogo text={info.label} />}
			orbs={
				<>
					<SoundOrb scene={place} />
					<Destinations childId={childId} here={place} />
				</>
			}
			status={
				<GameStatus>
					{finds.length - hidden.length} of {finds.length} found
				</GameStatus>
			}
			hints={
				<>
					<Hint keys={["W", "A", "S", "D"]}>walk</Hint>
					<Hint keys={["Space"]}>hop</Hint>
					<Hint keys={["Click"]}>walk there</Hint>
					<Hint keys={["Drag"]}>look round</Hint>
				</>
			}
			touch={!noScene && <TouchControls drive={drive} />}
			prompt={
				<div aria-live="polite" className="flex flex-col items-center gap-2">
					{near && nearLabel && (
						<button type="button" className="glass glass-pill font-display font-semibold" onClick={() => act(near)}>
							<span className="[@media(pointer:fine)]:hidden">
								{nearLabel.key} {nearLabel.what}
							</span>
							<span className="hidden [@media(pointer:fine)]:inline">
								Press <kbd className="kbd">E</kbd> to {nearLabel.verb} {nearLabel.what}
							</span>
						</button>
					)}
					{!online && (
						<p className="glass glass-pill text-sm text-page-muted">
							You’re offline. What you find is kept on this device and saved when you’re back online.
						</p>
					)}
					<p role="status" className={message ? "glass glass-pill text-sm" : "sr-only"}>
						{message ?? "Walk round and look: some things are hidden. Tap one to pick it up."}
					</p>
				</div>
			}
			actions={
				hidden.length > 0 && (
					<button type="button" className="key" onClick={() => void walkToFind(hidden[0]!.id)}>
						<Search className="size-5" aria-hidden /> Help me look
					</button>
				)
			}
			panel={
				<div className="space-y-6">
					{(place === "school" || panel === "chalkboard") && (
						<section aria-labelledby={`${id}-board`} className="patch space-y-3 p-4">
							<h2 id={`${id}-board`} className="font-display text-xl font-semibold">
								The chalkboard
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
					{(place === "petshop" || panel === "adopt") && (
						<section aria-labelledby={`${id}-adopt`} className="patch space-y-3 p-4">
							<h2 id={`${id}-adopt`} className="font-display text-xl font-semibold">
								Adopt a pet
							</h2>
							<p className="text-page-muted">Cats, dogs, bunnies, lizards and more. Pick one to walk with {name}.</p>
							<Link to="/play/$childId/games/roxy" params={{ childId }} search={{ tab: "pets" }} className="key">
								<PawPrint className="size-5" aria-hidden /> Choose a pet
							</Link>
						</section>
					)}

					<section aria-labelledby={`${id}-finds`} className="space-y-3">
						<h2 id={`${id}-finds`} className="font-display text-xl font-semibold">
							Hidden here
						</h2>
						<ul className="flex flex-wrap gap-2">
							{finds.map((f) => (
								<li
									key={f.id}
									className={found.has(f.id) ? "foil gap-1.5 px-3 py-1.5 text-sm" : "slot px-3 py-1.5 text-sm text-page-muted"}
								>
									{found.has(f.id) ? (
										<>
											<Gift className="size-4" aria-hidden /> {f.label}
										</>
									) : (
										<>Still hidden</>
									)}
								</li>
							))}
						</ul>
					</section>
				</div>
			}
		/>
	);
}
