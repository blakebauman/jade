import {
	Banknote,
	BatteryCharging,
	Building2,
	Camera,
	Check,
	ChevronDown,
	ChevronRight,
	CircleHelp,
	CloudLightning,
	Coins,
	Compass,
	Factory,
	Flame,
	Flower2,
	Frown,
	GraduationCap,
	Hand,
	HeartPulse,
	House,
	Landmark,
	Layers,
	Lock,
	type LucideIcon,
	Map as MapIcon,
	Maximize,
	Meh,
	Menu,
	Minus,
	Moon,
	Pause,
	Play,
	Plus,
	Radio,
	Redo2,
	RotateCcw,
	RotateCw,
	Route,
	Save,
	Shield,
	Shovel,
	SlidersHorizontal,
	Smile,
	Store,
	Sun,
	TrainFront,
	TreePine,
	Undo2,
	Users,
	Vibrate,
	Volume2,
	VolumeX,
	Waypoints,
	Wind,
	X,
	Zap,
} from "lucide-react";
import { type CSSProperties, type ReactNode, type RefObject, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import type { Tool } from "./advice.ts";
import type { Heard } from "./cues.ts";
import { Game, type Report } from "./game.ts";
import { listen } from "./input.ts";
import { MiniMap } from "./MiniMap.tsx";
import { day, stormy } from "./sim/city.ts";
import {
	CIVIC,
	type CivicId,
	DEBT_DAYS,
	KIND,
	LAND_RANK,
	LOAN,
	landPrice,
	RANKS,
	ROAD,
	SKYWAY_RANK,
	SPEEDS,
	TAX,
	ZONE,
	ZONES,
	type ZoneId,
} from "./sim/data.ts";
import { holds, needs, output } from "./sim/rules.ts";
import { SLOTS } from "./store.ts";
import { QUALITIES } from "./view/quality.ts";
import type { Lens } from "./view/view.ts";
import "@fontsource-variable/fredoka";
import "@fontsource-variable/lexend";
import "./lumen.css";

export type { Cue, Heard } from "./cues.ts";
export type { Report } from "./game.ts";

const ICON: Record<Exclude<Tool, "look"> | "power" | "services" | "parks" | "roads", LucideIcon> = {
	road: Route,
	skyway: Waypoints,
	homes: House,
	shops: Store,
	works: Factory,
	clear: Shovel,
	wind: Wind,
	bio: Flame,
	solar: Sun,
	fusion: Radio,
	hub: Shield,
	school: GraduationCap,
	clinic: HeartPulse,
	station: TrainFront,
	park: TreePine,
	grove: Flower2,
	power: Zap,
	services: Landmark,
	parks: TreePine,
	roads: Route,
};
const GROUPS = {
	roads: ["road", "skyway"],
	power: ["wind", "bio", "solar", "fusion"],
	services: ["hub", "school", "station", "clinic"],
	parks: ["park", "grove"],
} as const satisfies Record<string, readonly Tool[]>;
type Group = keyof typeof GROUPS;
const NAME: Record<ZoneId, string> = { homes: "Homes", shops: "Shops", works: "Works" };
const money = (n: number) => `${n < 0 ? "−" : ""}$${Math.abs(Math.round(n)).toLocaleString()}`;
const short = (n: number) =>
	Math.abs(n) >= 1e6
		? `${n < 0 ? "−" : ""}$${(Math.abs(n) / 1e6).toFixed(2)}M`
		: Math.abs(n) >= 1e5
			? `${n < 0 ? "−" : ""}$${Math.round(Math.abs(n) / 1e3)}K`
			: money(n);

/** Short enough for a phone: 9,420 stays whole, 15,786 is 15.8K. */
const brief = (n: number) => (Math.abs(n) >= 1e4 ? `${(Math.abs(n) / 1e3).toFixed(1)}K` : Math.abs(Math.round(n)).toLocaleString());

export type LumenProps = {
	/** Where this player's city is kept on the device. */
	storageKey: string;
	/** Set by a host with its own sound switch. Left out, the game keeps its own. */
	muted?: boolean;
	onMute?: () => void;
	/** Stops the city and its sound: the player's time is up. */
	blocked?: boolean;
	onReport?: (r: Report) => void;
	/** Hears about every sound as it plays, with where it came from: see `cues.ts` for the list. */
	onSound?: (h: Heard) => void;
	/** The host draws the way back, the logo and Full screen along the top. */
	hosted?: boolean;
	logo?: ReactNode;
	loading?: ReactNode;
	/** Tests pick their own bay. */
	seed?: number;
	onGame?: (g: Game | null) => void;
};

export function LumenBay({
	storageKey,
	muted,
	onMute,
	blocked = false,
	onReport,
	onSound,
	hosted = false,
	logo,
	loading,
	seed,
	onGame,
}: LumenProps) {
	const report = useRef(onReport);
	report.current = onReport;
	const hear = useRef(onSound);
	hear.current = onSound;
	const [game, setGame] = useState<Game | null>(null);
	const host = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const g = new Game(storageKey, (r) => report.current?.(r), seed);
		const unmount = g.mount(host.current!);
		const deaf = listen(host.current!, g);
		const hush = g.sound.on((h) => hear.current?.(h));
		setGame(g);
		onGame?.(g);
		return () => {
			deaf();
			hush();
			unmount();
			setGame(null);
			onGame?.(null);
		};
	}, [storageKey, seed, onGame]);
	useEffect(() => {
		if (game && muted !== undefined) game.sound.setMuted(muted);
	}, [game, muted]);
	useEffect(() => game?.block(blocked), [game, blocked]);
	return (
		<div className="lb" data-hosted={hosted || undefined}>
			<div ref={host} className="lb-host" />
			{game && <Hud game={game} logo={logo} hosted={hosted} muted={muted} onMute={onMute} />}
			{(!game || !(game.ready || game.broken)) && <Wait game={game}>{loading}</Wait>}
		</div>
	);
}

/** Up until the first models are in. */
function Wait({ game, children }: { game: Game | null; children?: ReactNode }) {
	useSyncExternalStore(game?.subscribe ?? none, game?.snapshot ?? zero);
	if (game?.ready || game?.broken) return null;
	return (
		children ?? (
			<div className="lb-wait" role="status">
				<i />
				<i />
				<i />
				<span>Raising the bay…</span>
			</div>
		)
	);
}
const none = () => () => {};
const zero = () => 0;

/** How much room there is: a phone held up (`tall`), one on its side (`flat`), or something bigger. */
type Room = "wide" | "tall" | "flat";
function useRoom(el: RefObject<HTMLElement | null>): Room {
	const [room, setRoom] = useState<Room>("wide");
	useEffect(() => {
		// There's nothing to measure when the bay can't be drawn at all.
		const lb = el.current?.closest(".lb");
		if (!lb) return;
		const look = new ResizeObserver(([e]) => {
			const { width, height } = e!.contentRect;
			setRoom(height <= 500 ? "flat" : width <= 700 ? "tall" : "wide");
		});
		look.observe(lb);
		return () => look.disconnect();
	}, [el]);
	return room;
}

function Hud({
	game,
	logo,
	hosted,
	muted,
	onMute,
}: {
	game: Game;
	logo?: ReactNode;
	hosted: boolean;
	muted?: boolean;
	onMute?: () => void;
}) {
	useSyncExternalStore(game.subscribe, game.snapshot);
	const c = game.city;
	const [group, setGroup] = useState<Group | null>(null);
	const hud = useRef<HTMLDivElement>(null);
	const room = useRoom(hud);
	const small = room !== "wide";
	/** On a phone, fingers turn and zoom, so the keys for it stay folded away. */
	const [turning, setTurning] = useState(false);
	const quiet = muted ?? game.settings.muted;
	const hush = onMute ?? (() => game.set({ muted: !game.settings.muted }));
	const t = c.totals;
	// Picking anything else puts an open tray away.
	const tray = group && (game.tool === "look" || (GROUPS[group] as readonly Tool[]).includes(game.tool)) && !game.sheet ? group : null;
	if (game.broken)
		return (
			<div className="lb-over">
				<section className="lb-card">
					<h2>This browser can’t show the bay</h2>
					<p>Lumen Bay needs 3D graphics. Try another browser, or turn on hardware acceleration in this one.</p>
				</section>
			</div>
		);
	const choose = (tool: Tool) => {
		game.sound.unlock();
		game.sound.play("click");
		game.use(game.tool === tool ? "look" : tool);
	};
	const look = (
		<ToolKey
			label="Look"
			keyName="Esc"
			icon={Hand}
			on={game.tool === "look" && !tray}
			onClick={() => (setGroup(null), choose("look"), game.use("look"))}
		/>
	);
	const back = <ToolKey label="Undo" keyName="Z" icon={Undo2} off={!game.done.length} onClick={() => game.undo()} />;
	const turns = (
		<>
			<Orb label="Turn left" icon={RotateCcw} onClick={() => game.view?.rig.rotate(-Math.PI / 4)} />
			<Orb label="Turn right" icon={RotateCw} onClick={() => game.view?.rig.rotate(Math.PI / 4)} />
			<Orb label="Zoom in" icon={Plus} onClick={() => game.view?.rig.zoom(0.72)} />
			<Orb label="Zoom out" icon={Minus} onClick={() => game.view?.rig.zoom(1.38)} />
		</>
	);
	const Sky = stormy(c) ? CloudLightning : (game.view?.nightness ?? 0) > 0.5 ? Moon : Sun;
	const showSheet = game.sheet && game.sheet !== "menu" ? game.sheet : null;
	return (
		<>
			{game.photo && <PhotoBar game={game} />}
			<div ref={hud} className="lb-hud" data-room={room} hidden={game.photo} inert={game.sheet === "menu" || c.over || undefined}>
				{!hosted && (
					<header className="lb-top">
						<h1 className="lb-logo">{logo ?? "Lumen Bay"}</h1>
						<div className="lb-orbs">
							<Orb
								label={quiet ? "Sound on" : "Sound off"}
								icon={quiet ? VolumeX : Volume2}
								onClick={() => (game.sound.unlock(), hush())}
							/>
							{document.fullscreenEnabled && (
								<Orb
									label="Full screen"
									icon={Maximize}
									onClick={() =>
										void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())
									}
								/>
							)}
						</div>
					</header>
				)}

				<div className="lb-stack">
					<Status game={game} />
					<GoalLine game={game} />
					{game.lens && game.sheet !== "lens" && <Legend game={game} />}
					<div className="lb-notes" role="status">
						{game.party > 0 && (
							<div className="lb-party" key={`p${game.party}`}>
								<Rings lit={game.party} big />
								<div>
									<strong>{RANKS[game.party]!.name}</strong>
									<span>{RANKS[game.party]!.news}</span>
									<em>+{money(RANKS[game.party]!.gift)}</em>
								</div>
							</div>
						)}
						{game.notes.map((n) => (
							<div key={n.id} className="lb-note" data-kind={n.kind}>
								{n.at !== undefined ? (
									<button type="button" onClick={() => game.goTo(n.at!)}>
										{n.text}
									</button>
								) : (
									<span>{n.text}</span>
								)}
								{n.do === "drones" && n.at !== undefined && (
									<button type="button" className="lb-do" onClick={() => game.drones(n.at!)}>
										Send drones $150
									</button>
								)}
								{n.do === "loan" && (
									<button type="button" className="lb-do" onClick={() => game.loan()}>
										Borrow {money(LOAN.gives)}
									</button>
								)}
								<button type="button" className="lb-x" aria-label="Dismiss" onClick={() => game.dismiss(n.id)}>
									<X />
								</button>
							</div>
						))}
					</div>
				</div>

				<div className="lb-foot">
					{!small && game.settings.map && <MiniMap game={game} />}
					<section className="lb-speed" aria-label="City speed">
						<Orb label="Menu" icon={Menu} onClick={() => game.open("menu")} />
						<span className="lb-run">
							{SPEEDS.map((_, s) => (
								<button
									key={s}
									type="button"
									aria-pressed={game.speed === s}
									aria-label={["Pause", "Normal speed", "Fast", "Fastest"][s]}
									title={["Pause (Space)", "Normal speed", "Fast", "Fastest"][s]}
									onClick={() => game.setSpeed(s)}
								>
									{s === 0 ? (
										<Pause />
									) : (
										<span className="lb-arrows">
											{Array.from({ length: s }, (_, k) => (
												<Play key={k} />
											))}
										</span>
									)}
								</button>
							))}
						</span>
						<span className="lb-day">
							<Sky aria-hidden />
							Day {(day(c) + 1).toLocaleString()}
						</span>
					</section>

					<section className="lb-cam" aria-label="View">
						{small && turning ? (
							turns
						) : (
							<>
								<Orb label="City maps" icon={Layers} on={!!game.lens || game.sheet === "lens"} onClick={() => game.open("lens")} />
								<Orb label="Fly to the spire" icon={Compass} onClick={() => game.home()} />
								<Orb label="Photo" icon={Camera} onClick={() => game.pose(true)} />
								{!small && turns}
							</>
						)}
						{small && (
							<Orb
								label={turning ? "Hide view keys" : "View keys"}
								icon={turning ? ChevronDown : RotateCw}
								onClick={() => setTurning(!turning)}
							/>
						)}
					</section>
					{room === "tall" && (
						<section className="lb-hand" aria-label="In hand">
							{look}
							{back}
						</section>
					)}

					<nav className="lb-dock" aria-label="Build">
						{tray && (
							<div className="lb-tray">
								{GROUPS[tray].map((id) => (
									<Choice key={id} game={game} id={id} onPick={() => choose(id)} />
								))}
								{game.tool in CIVIC && CIVIC[game.tool as CivicId].size > 1 && (
									<Orb label="Turn building (R)" icon={Redo2} onClick={() => game.turnIt()} />
								)}
							</div>
						)}
						<div className="lb-tools">
							{room !== "tall" && look}
							<GroupKey label="Roads" id="roads" {...{ game, tray, setGroup, choose }} />
							{ZONES.map((z) => (
								<ToolKey
									key={z}
									label={NAME[z]}
									keyName={`${ZONES.indexOf(z) + 2}`}
									icon={ICON[z]}
									zone={z}
									on={game.tool === z}
									want={c.demand[z]}
									nudge={game.goal.tool === z && game.tool !== z}
									onClick={() => (setGroup(null), choose(z))}
								/>
							))}
							<GroupKey label="Power" id="power" {...{ game, tray, setGroup, choose }} warn={t.used > t.made && t.dark > 0} />
							<GroupKey label="Services" id="services" {...{ game, tray, setGroup, choose }} locked={c.rank < 1} />
							<GroupKey label="Parks" id="parks" {...{ game, tray, setGroup, choose }} />
							<ToolKey
								label="Clear"
								keyName="X"
								icon={Shovel}
								on={game.tool === "clear"}
								onClick={() => (setGroup(null), choose("clear"))}
							/>
							{room !== "tall" && back}
						</div>
					</nav>
				</div>

				{showSheet && <Sheets game={game} kind={showSheet} quiet={quiet} hush={hush} small={small} />}
				{game.picked >= 0 && (
					<Late>
						<Inspector game={game} />
					</Late>
				)}
				{game.plot >= 0 && <Plot game={game} />}
				{game.tip && (
					<output
						className="lb-tip"
						data-bad={game.tip.bad || undefined}
						style={{ "--x": `${game.tip.x}px`, "--y": `${game.tip.y}px` } as CSSProperties}
					>
						{game.tip.text}
					</output>
				)}
				{game.about && !game.tip && (
					<div className="lb-tip lb-about" style={{ "--x": `${game.about.x}px`, "--y": `${game.about.y}px` } as CSSProperties}>
						{game.about.text}
					</div>
				)}
				{game.pad && !game.sheet && !c.over && (
					<div className="lb-aim" aria-hidden>
						<i />
						<span>{toolName(game.tool)}</span>
					</div>
				)}
			</div>
			{game.sheet === "menu" && <MenuCard game={game} />}
			{c.over && <Over game={game} />}
		</>
	);
}

/** Lets the second tap of a double tap through to the city, since the first one opens this over it. */
function Late({ children }: { children: ReactNode }) {
	const [early, setEarly] = useState(true);
	useEffect(() => {
		const t = setTimeout(() => setEarly(false), 330);
		return () => clearTimeout(t);
	}, []);
	return (
		<div className="lb-late" data-early={early || undefined}>
			{children}
		</div>
	);
}

function Orb({ label, icon: I, on, onClick }: { label: string; icon: LucideIcon; on?: boolean; onClick: () => void }) {
	return (
		<button type="button" className="lb-orb" aria-label={label} title={label} aria-pressed={on} onClick={onClick}>
			<I aria-hidden />
		</button>
	);
}

const toolName = (t: Tool) =>
	t === "look"
		? "Look"
		: t === "road"
			? "Street"
			: t === "skyway"
				? "Skyway"
				: t === "clear"
					? "Clear"
					: t in CIVIC
						? CIVIC[t as CivicId].name
						: NAME[t as ZoneId];

/** The city with nothing over it, at whatever time of day looks best. */
function PhotoBar({ game }: { game: Game }) {
	useSyncExternalStore(game.subscribe, game.snapshot);
	const first = useRef<HTMLButtonElement>(null);
	useEffect(() => first.current?.focus({ preventScroll: true }), []);
	const clock = game.view?.clock ?? 0;
	const at = Math.round((((clock % 1) + 1) % 1) * 24 * 60 + 6 * 60) % (24 * 60);
	return (
		<>
			{game.shots > 0 && <div key={game.shots} className="lb-flash" />}
			<section className="lb-photo" aria-label="Photo">
				<Slide
					label="Time of day"
					value={((clock % 1) + 1) % 1}
					max={0.99}
					step={0.01}
					show={`${Math.floor(at / 60) % 12 || 12}:${`${Math.floor((at % 60) / 15) * 15}`.padStart(2, "0")} ${at < 720 ? "am" : "pm"}`}
					onChange={(n) => {
						if (game.view) game.view.clock = n;
						game.tell();
					}}
				/>
				<button ref={first} type="button" className="lb-shoot" aria-label="Take the photo" onClick={() => void game.snap()}>
					<Camera aria-hidden />
				</button>
				<button type="button" className="lb-x" aria-label="Put the controls back" onClick={() => game.pose(false)}>
					<X />
				</button>
			</section>
		</>
	);
}

/** The last few weeks of one number, with where it stands now marked. */
function Trend({ label, list, show }: { label: string; list: number[]; show: (n: number) => string }) {
	if (list.length < 4) return null;
	const [lo, hi] = [Math.min(...list), Math.max(...list)];
	const at = (n: number, k: number) => [(k / (list.length - 1)) * 116 + 2, 26 - ((n - lo) / (hi - lo || 1)) * 22] as const;
	const line = list
		.map((n, k) =>
			at(n, k)
				.map((v) => v.toFixed(1))
				.join(","),
		)
		.join(" ");
	const [x, y] = at(list.at(-1)!, list.length - 1);
	return (
		<figure className="lb-trend">
			<figcaption>
				{label}, last {list.length} days
			</figcaption>
			<svg viewBox="0 0 120 30" role="img" aria-label={`From ${show(list[0]!)} to ${show(list.at(-1)!)}`}>
				<polygon points={`2,30 ${line} 118,30`} />
				<polyline points={line} />
				<circle cx={x} cy={y} r="2.4" />
			</svg>
			<span>{show(list[0]!)}</span>
			<b>{show(list.at(-1)!)}</b>
		</figure>
	);
}

/** The spire's five rings, lit from the bottom up. */
function Rings({ lit, big }: { lit: number; big?: boolean }) {
	return (
		<svg className={big ? "lb-rings lb-rings-big" : "lb-rings"} viewBox="0 0 24 40" aria-hidden>
			<path d="M12 1 L15 9 L16.5 37 L7.5 37 L9 9Z" className="lb-mast" />
			{[34, 28, 22, 16, 10].map((y, k) => (
				<ellipse key={y} cx="12" cy={y} rx={10.5 - k * 1.1} ry={2.5} data-lit={k < lit || undefined} />
			))}
		</svg>
	);
}

function Status({ game }: { game: Game }) {
	const c = game.city;
	const t = c.totals;
	const next = RANKS[c.rank + 1];
	const was = RANKS[c.rank]!.people;
	const Face = t.happy >= 60 ? Smile : t.happy >= 42 ? Meh : Frown;
	const full = t.made ? Math.min(1, t.used / t.made) : 0;
	return (
		<div className="lb-status">
			<button
				type="button"
				className="lb-money"
				data-bad={c.money < 0 || undefined}
				aria-label={`Money ${money(c.money)}, ${money(c.ledger.net)} a day. Open the budget`}
				onClick={() => game.open("money")}
			>
				<Coins aria-hidden />
				<b>{short(c.money)}</b>
				<small data-down={c.ledger.net < 0 || undefined}>
					{c.ledger.net >= 0 ? "+" : "−"}
					{brief(c.ledger.net)}/day
				</small>
			</button>
			<button
				type="button"
				className="lb-people"
				aria-label={`${t.people.toLocaleString()} people. ${RANKS[c.rank]!.name}. Open the spire`}
				onClick={() => game.open("spire")}
			>
				<Rings lit={c.rank} />
				<b>{t.people.toLocaleString()}</b>
				<small>{RANKS[c.rank]!.name}</small>
				<i
					className="lb-fill"
					style={{ "--fill": next ? Math.max(0, Math.min(1, (t.people - was) / (next.people - was))) : 1 } as CSSProperties}
				/>
			</button>
			<button
				type="button"
				className="lb-mood"
				data-low={t.happy < 42 || undefined}
				aria-label={`Happiness ${t.happy} out of 100. Show it on the map`}
				onClick={() => game.setLens(game.lens === "happy" ? null : "happy")}
			>
				<Face aria-hidden />
				<b>{t.happy}</b>
			</button>
			<button
				type="button"
				className="lb-watt"
				data-bad={t.used > t.made || undefined}
				aria-label={`Power: ${t.used} used of ${t.made}. Show it on the map`}
				onClick={() => game.setLens(game.lens === "power" ? null : "power")}
			>
				<Zap aria-hidden />
				<i style={{ "--fill": full } as CSSProperties} />
				<small>
					{brief(t.used)}/{brief(t.made)}
				</small>
			</button>
		</div>
	);
}

function GoalLine({ game }: { game: Game }) {
	const g = game.goal;
	return (
		<button type="button" className="lb-goal" data-urgent={g.urgent || undefined} onClick={() => game.followGoal()}>
			<span key={g.id}>{g.text}</span>
			{g.need ? <i style={{ "--fill": Math.min(1, (g.have ?? 0) / g.need) } as CSSProperties} /> : null}
			{(g.tool || g.lens) && <ChevronRight aria-hidden />}
		</button>
	);
}

function ToolKey({
	label,
	keyName,
	icon: I,
	on,
	off,
	want,
	nudge,
	zone,
	warn,
	locked,
	more,
	onClick,
}: {
	label: string;
	keyName?: string;
	icon: LucideIcon;
	on?: boolean;
	off?: boolean;
	want?: number;
	nudge?: boolean;
	zone?: ZoneId;
	warn?: boolean;
	locked?: boolean;
	more?: boolean;
	onClick: () => void;
}) {
	return (
		<button
			type="button"
			className="lb-tool"
			data-zone={zone}
			data-nudge={nudge || undefined}
			data-warn={warn || undefined}
			aria-pressed={more ? undefined : on}
			aria-expanded={more ? !!on : undefined}
			disabled={off || locked}
			title={`${label}${keyName ? ` (${keyName})` : ""}`}
			aria-label={want === undefined ? label : `${label}: ${want > 0.45 ? "wanted a lot" : want > 0.08 ? "wanted" : "enough for now"}`}
			onClick={onClick}
		>
			{locked ? <Lock aria-hidden /> : <I aria-hidden />}
			<span>{label}</span>
			{want !== undefined && <i className="lb-want" style={{ "--fill": Math.max(0, want) } as CSSProperties} />}
		</button>
	);
}

function GroupKey({
	label,
	id,
	game,
	tray,
	setGroup,
	choose,
	warn,
	locked,
}: {
	label: string;
	id: Group;
	game: Game;
	tray: Group | null;
	setGroup: (g: Group | null) => void;
	choose: (t: Tool) => void;
	warn?: boolean;
	locked?: boolean;
}) {
	const ids = GROUPS[id] as readonly Tool[];
	const held = ids.includes(game.tool);
	const open = tray === id;
	return (
		<ToolKey
			label={label}
			icon={ICON[held ? (game.tool as Exclude<Tool, "look">) : id]}
			on={open || held}
			more
			warn={warn}
			locked={locked}
			nudge={!!game.goal.tool && ids.includes(game.goal.tool) && !held}
			onClick={() => {
				if (open) {
					setGroup(null);
					if (held) choose("look");
					return;
				}
				setGroup(id);
				// The simplest one is in hand straight away.
				if (!held) choose(ids[0]!);
			}}
		/>
	);
}

function Choice({ game, id, onPick }: { game: Game; id: Exclude<Tool, "look">; onPick: () => void }) {
	const c = game.city;
	const t = id in CIVIC ? CIVIC[id as CivicId] : null;
	const rank = t ? t.rank : id === "skyway" ? SKYWAY_RANK : 0;
	const cost = t ? t.cost : id === "road" ? ROAD.street.cost : ROAD.skyway.cost;
	const name = t ? t.name : id === "road" ? "Street" : "Skyway";
	const locked = c.rank < rank;
	const I = ICON[id];
	return (
		<button
			type="button"
			className="lb-choice"
			aria-pressed={game.tool === id}
			disabled={locked}
			data-poor={c.money < cost || undefined}
			title={t?.about ?? (id === "road" ? "Carries people, goods and power" : "A raised road that carries four times as much")}
			onClick={onPick}
		>
			{locked ? <Lock aria-hidden /> : <I aria-hidden />}
			<span>{name}</span>
			<small>{locked ? RANKS[rank]!.name : `${money(cost)}${t && t.power > 0 ? ` · ${t.power.toLocaleString()} power` : ""}`}</small>
		</button>
	);
}

// --- Sheets -----------------------------------------------------------------------------------------------------------

const LENSES: { id: Lens; name: string; icon: LucideIcon; low: string; high: string; from?: number }[] = [
	{ id: "happy", name: "Happiness", icon: Smile, low: "Unhappy", high: "Happy" },
	{ id: "power", name: "Power", icon: Zap, low: "Dark", high: "Lit" },
	{ id: "traffic", name: "Traffic", icon: Route, low: "Clear", high: "Jammed" },
	{ id: "smoke", name: "Smoke", icon: Factory, low: "Clean", high: "Smoky" },
	{ id: "value", name: "Land value", icon: Banknote, low: "Plain", high: "Prized" },
	{ id: "park", name: "Parks", icon: TreePine, low: "None", high: "Close by" },
	{ id: "safety", name: "Drone hubs", icon: Shield, low: "Out of reach", high: "Covered" },
	{ id: "school", name: "Schools", icon: GraduationCap, low: "Out of reach", high: "Covered" },
	{ id: "clinic", name: "Healing", icon: HeartPulse, low: "Out of reach", high: "Covered" },
	{ id: "transit", name: "Maglev", icon: TrainFront, low: "Out of reach", high: "Covered" },
];

function Legend({ game }: { game: Game }) {
	const l = LENSES.find((x) => x.id === game.lens)!;
	return (
		<div className="lb-legend" data-lens={l.id}>
			<strong>
				<l.icon aria-hidden /> {l.name}
			</strong>
			<span>{l.low}</span>
			<i />
			<span>{l.high}</span>
			<button type="button" className="lb-x" aria-label="Close map" onClick={() => game.setLens(null)}>
				<X />
			</button>
		</div>
	);
}

function Panel({ title, icon: I, onClose, children }: { title: string; icon: LucideIcon; onClose: () => void; children: ReactNode }) {
	const id = useId();
	return (
		<section className="lb-panel" aria-labelledby={id}>
			<header>
				<I aria-hidden />
				<h2 id={id}>{title}</h2>
				<button type="button" className="lb-x" aria-label="Close" onClick={onClose}>
					<X />
				</button>
			</header>
			<div className="lb-body">{children}</div>
		</section>
	);
}

function Slide({
	label,
	value,
	min = 0,
	max = 1,
	step = 0.05,
	show,
	onChange,
}: {
	label: string;
	value: number;
	min?: number;
	max?: number;
	step?: number;
	show: string;
	onChange: (n: number) => void;
}) {
	return (
		<label className="lb-slide">
			<span>{label}</span>
			<output>{show}</output>
			<input
				type="range"
				aria-label={label}
				aria-valuetext={show}
				min={min}
				max={max}
				step={step}
				value={value}
				style={{ "--fill": (value - min) / (max - min) } as CSSProperties}
				onChange={(e) => onChange(Number(e.target.value))}
			/>
		</label>
	);
}

function Sheets({
	game,
	kind,
	quiet,
	hush,
	small,
}: {
	game: Game;
	kind: Exclude<Game["sheet"], null | "menu">;
	quiet: boolean;
	hush: () => void;
	small: boolean;
}) {
	const c = game.city;
	const close = () => game.open(kind);
	const [sure, setSure] = useState<string>("");
	if (kind === "money") {
		const l = c.ledger;
		const row = (name: string, n: number) =>
			Math.round(n) !== 0 && (
				<li>
					<span>{name}</span>
					<b data-down={n < 0 || undefined}>
						{n > 0 ? "+" : ""}
						{money(n)}
					</b>
				</li>
			);
		return (
			<Panel title="Budget" icon={Coins} onClose={close}>
				{c.debt > 0 && <p className="lb-warn">Out of money. {DEBT_DAYS - c.debt} days left to fix it.</p>}
				<p className="lb-lead">Taxes. High ones bring in more, but people and businesses drift away.</p>
				{ZONES.map((z) => (
					<Slide
						key={z}
						label={NAME[z]}
						value={c.tax[z]}
						min={TAX.min}
						max={TAX.max}
						step={1}
						show={`${c.tax[z]}%`}
						onChange={(n) => game.tax(z, n)}
					/>
				))}
				<Trend label="Money a day" list={game.story.net} show={(n) => `${n > 0 ? "+" : ""}${short(n)}`} />
				<ul className="lb-ledger">
					{row("Homes", l.homes)}
					{row("Shops", l.shops)}
					{row("Works", l.works)}
					{row("Roads", -l.roads)}
					{row("Power", -l.power)}
					{row("Services and parks", -l.services)}
					{row("Looking after people", -l.care)}
					{row("Loan", -l.loan)}
					<li className="lb-net">
						<span>Each day</span>
						<b data-down={l.net < 0 || undefined}>
							{l.net > 0 ? "+" : ""}
							{money(l.net)}
						</b>
					</li>
				</ul>
				{!c.loanUsed && (
					<button type="button" className="lb-key" onClick={() => game.loan()}>
						Borrow {money(LOAN.gives)}
						<small>
							Pay back ${LOAN.perDay} a day for {LOAN.days} days. Once only
						</small>
					</button>
				)}
			</Panel>
		);
	}
	if (kind === "spire")
		return (
			<Panel title="The Aurora Spire" icon={Users} onClose={close}>
				<Trend label="People" list={game.story.people} show={(n) => n.toLocaleString()} />
				<ol className="lb-ranks">
					{RANKS.map((r, k) => (
						<li key={r.name} data-lit={k <= c.rank || undefined} data-next={k === c.rank + 1 || undefined}>
							<Rings lit={k} />
							<div>
								<strong>{r.name}</strong>
								<span>{k === 0 ? "Where every bay begins" : r.news}</span>
							</div>
							<em>{k <= c.rank ? <Check aria-label="Reached" /> : r.people.toLocaleString()}</em>
						</li>
					)).reverse()}
				</ol>
			</Panel>
		);
	if (kind === "lens")
		return (
			<Panel title="City maps" icon={Layers} onClose={close}>
				{(small || !game.settings.map) && <MiniMap game={game} big />}
				<div className="lb-grid">
					{LENSES.map((l) => (
						<button
							key={l.id}
							type="button"
							className="lb-pick"
							aria-pressed={game.lens === l.id}
							onClick={() => (game.setLens(game.lens === l.id ? null : l.id), close())}
						>
							<l.icon aria-hidden />
							{l.name}
						</button>
					))}
				</div>
			</Panel>
		);
	if (kind === "sound")
		return (
			<Panel title="Sound" icon={Volume2} onClose={close}>
				<button type="button" className="lb-key" onClick={hush}>
					{quiet ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
					Turn sound {quiet ? "on" : "off"}
				</button>
				{(["all", "effects", "city", "music"] as const).map((k) => (
					<Slide
						key={k}
						label={{ all: "Everything", effects: "Building sounds", city: "City and weather", music: "Music" }[k]}
						value={game.settings.volumes[k]}
						show={`${Math.round(game.settings.volumes[k] * 100)}`}
						onChange={(n) => game.set({ volumes: { ...game.settings.volumes, [k]: n } })}
					/>
				))}
				{"vibrate" in navigator && matchMedia("(pointer: coarse)").matches && (
					<button
						type="button"
						className="lb-key"
						aria-pressed={game.settings.buzz}
						onClick={() => game.set({ buzz: !game.settings.buzz })}
					>
						<Vibrate aria-hidden />
						Turn buzzing {game.settings.buzz ? "off" : "on"}
					</button>
				)}
			</Panel>
		);
	if (kind === "picture") {
		const d = game.view?.drawn();
		return (
			<Panel title="Picture" icon={SlidersHorizontal} onClose={close}>
				<div className="lb-grid">
					{QUALITIES.map((q) => (
						<button
							key={q}
							type="button"
							className="lb-pick"
							aria-pressed={game.settings.quality === q}
							onClick={() => game.set({ quality: q })}
						>
							{q[0]!.toUpperCase() + q.slice(1)}
						</button>
					))}
				</div>
				<p className="lb-lead">Auto keeps the city smooth on this screen. Ultra is for fast computers and 4K.</p>
				{d && (
					<p className="lb-lead">
						Drawing at {d.width} × {d.height}
					</p>
				)}
			</Panel>
		);
	}
	if (kind === "saves")
		return (
			<Panel title="Saved cities" icon={Save} onClose={close}>
				<p className="lb-lead">This city saves by itself. Keep a copy in a slot to come back to.</p>
				{SLOTS.map((n) => {
					const s = game.shelf(n);
					return (
						<div className="lb-slot" key={n}>
							<Rings lit={s?.rank ?? 0} />
							<div>
								<strong>Slot {n}</strong>
								<span>{s ? `${s.people.toLocaleString()} people, day ${s.day + 1}` : "Empty"}</span>
							</div>
							{sure === `s${n}` || sure === `l${n}` ? (
								<>
									<button
										type="button"
										className="lb-mini"
										data-go
										onClick={() => (sure[0] === "s" ? game.saveTo(n) : game.loadFrom(n), setSure(""))}
									>
										{sure[0] === "s" ? "Replace it" : "Leave this city"}
									</button>
									<button type="button" className="lb-mini" onClick={() => setSure("")}>
										Cancel
									</button>
								</>
							) : (
								<>
									<button
										type="button"
										className="lb-mini"
										aria-label={`Save in slot ${n}`}
										onClick={() => (s ? setSure(`s${n}`) : game.saveTo(n))}
									>
										Save
									</button>
									<button type="button" className="lb-mini" aria-label={`Open slot ${n}`} disabled={!s} onClick={() => setSure(`l${n}`)}>
										Open
									</button>
								</>
							)}
						</div>
					);
				})}
				{sure === "new" ? (
					<div className="lb-pair">
						<button type="button" className="lb-key" onClick={() => game.startOver()}>
							Yes, start again
						</button>
						<button type="button" className="lb-key" data-go onClick={() => setSure("")}>
							Keep this city
						</button>
					</div>
				) : (
					<button type="button" className="lb-key" onClick={() => setSure("new")}>
						<Plus aria-hidden /> New bay
						<small>This city goes unless it’s in a slot</small>
					</button>
				)}
			</Panel>
		);
	return (
		<Panel title="How to play" icon={CircleHelp} onClose={close}>
			<ul className="lb-how">
				<li>
					<House aria-hidden /> Paint homes, shops and works within two squares of a road. They build themselves when they’re wanted.
				</li>
				<li>
					<Zap aria-hidden /> Roads carry power. Plants must touch a road, and every road must reach the highway.
				</li>
				<li>
					<Factory aria-hidden /> Works make jobs and smoke. Keep them away from homes, or plant parks between.
				</li>
				<li>
					<Building2 aria-hidden /> Services and nicer land let small places grow into towers.
				</li>
				<li>
					<Layers aria-hidden /> City maps show what’s wrong, and where.
				</li>
			</ul>
			<h3>Mouse and keys</h3>
			<p className="lb-lead">Drag to build. Right-drag turns the view, the wheel or a double click comes closer.</p>
			<Keys
				list={[
					["1 – 7", "Street, homes, shops, works, wind, park, hub"],
					["X", "Clear"],
					["Z", "Undo"],
					["R", "Turn a building"],
					["W A S D", "Move"],
					["Q E", "Turn the view"],
					["+ −", "Zoom"],
					["F", "Fly to what’s picked, or the spire"],
					["Space", "Pause"],
					[", .", "Slower, faster"],
					["L", "City maps"],
					["M", "Little map"],
					["C", "Photo"],
					["?", "This page"],
				]}
			/>
			<h3>Touch</h3>
			<p className="lb-lead">
				One finger builds, or moves the view with Look picked. Two fingers always move, pinch and twist. Double tap to come closer. Hold
				still on a building to look into it.
			</p>
			<h3>Gamepad</h3>
			<Keys
				list={[
					["Sticks", "Move, and turn or zoom"],
					["L1 R1", "Pick a tool"],
					["A / ✕", "Build in the middle of the screen"],
					["B / ○", "Put it down"],
					["X / □", "Undo"],
					["Y / △", "Turn a building"],
				]}
			/>
		</Panel>
	);
}

function Keys({ list }: { list: [string, string][] }) {
	return (
		<dl className="lb-keys">
			{list.map(([k, what]) => (
				<div key={k}>
					<dt>{k}</dt>
					<dd>{what}</dd>
				</div>
			))}
		</dl>
	);
}

function MenuCard({ game }: { game: Game }) {
	const first = useRef<HTMLButtonElement>(null);
	useEffect(() => first.current?.focus({ preventScroll: true }), []);
	const id = useId();
	return (
		<div className="lb-over">
			<section
				className="lb-card"
				role="dialog"
				aria-modal="true"
				aria-labelledby={id}
				onKeyDown={(e) => e.key === "Escape" && game.open("menu")}
			>
				<Rings lit={game.city.rank} big />
				<h2 id={id}>Paused</h2>
				<p className="lb-lead">Day {(day(game.city) + 1).toLocaleString()}</p>
				<button ref={first} type="button" className="lb-key" data-go onClick={() => game.open("menu")}>
					<Play aria-hidden /> Carry on
				</button>
				<div className="lb-pair">
					<button type="button" className="lb-key" onClick={() => game.open("saves")}>
						<Save aria-hidden /> Saved cities
					</button>
					<button type="button" className="lb-key" onClick={() => game.open("how")}>
						<CircleHelp aria-hidden /> How to play
					</button>
					<button type="button" className="lb-key" onClick={() => game.open("sound")}>
						<Volume2 aria-hidden /> Sound
					</button>
					<button type="button" className="lb-key" onClick={() => game.open("picture")}>
						<SlidersHorizontal aria-hidden /> Picture
					</button>
				</div>
			</section>
		</div>
	);
}

function Over({ game }: { game: Game }) {
	const c = game.city;
	const mark = game.mark;
	const slot = game.newest;
	const id = useId();
	const first = useRef<HTMLButtonElement>(null);
	useEffect(() => first.current?.focus({ preventScroll: true }), []);
	const l = c.ledger;
	const worst = (
		[
			["services", l.services],
			["power plants", l.power],
			["roads", l.roads],
			["looking after people", l.care],
		] as const
	).reduce((a, b) => (b[1] > a[1] ? b : a));
	return (
		<div className="lb-over">
			<section className="lb-card" role="alertdialog" aria-modal="true" aria-labelledby={id}>
				<Rings lit={0} big />
				<h2 id={id}>The council took back the keys</h2>
				<p>
					The city was out of money for {DEBT_DAYS} days. It cost {money(l.net < 0 ? -l.net : 0)} more a day than it earned, and most of
					that went on {worst[0]}.
				</p>
				<p className="lb-lead">Next time, grow homes and shops before adding services, and watch the number under your money.</p>
				{mark && (
					<button ref={first} type="button" className="lb-key" data-go onClick={() => game.begin(mark)}>
						<Undo2 aria-hidden /> Go back to when it became a {RANKS[mark.rank]!.name}
					</button>
				)}
				{slot && (
					<button type="button" className="lb-key" onClick={() => game.loadFrom(slot)}>
						<Save aria-hidden /> Open slot {slot}
					</button>
				)}
				<button
					ref={mark ? undefined : first}
					type="button"
					className="lb-key"
					data-go={!mark || undefined}
					onClick={() => game.startOver()}
				>
					<Plus aria-hidden /> Start a new bay
				</button>
			</section>
		</div>
	);
}

/** What's on a tile, how it's doing and what it needs. */
function Inspector({ game }: { game: Game }) {
	const c = game.city;
	const i = game.picked;
	const k = c.kind[i]!;
	const close = () => game.pick(-1);
	const bar = (name: string, n: number, bad = false) => (
		<li>
			<span>{name}</span>
			<i data-bad={bad || undefined} style={{ "--fill": Math.max(0, Math.min(1, n)) } as CSSProperties} />
		</li>
	);
	if (k === KIND.spire)
		return (
			<Panel title="The Aurora Spire" icon={Radio} onClose={close}>
				<p className="lb-lead">
					It’s been dark for years. Every time the city grows into something bigger, another ring lights up. {c.rank} of 5 are lit.
				</p>
				<button type="button" className="lb-key" onClick={() => game.open("spire")}>
					See all the rings
				</button>
			</Panel>
		);
	if (k === KIND.road) {
		const carries = c.level[i] === 2 ? ROAD.skyway.carries : ROAD.street.carries;
		return (
			<Panel
				title={c.fixed[i] ? "The highway" : c.level[i] === 2 ? "Skyway" : "Street"}
				icon={c.level[i] === 2 ? Waypoints : Route}
				onClose={close}
			>
				<ul className="lb-bars">{bar(`Traffic, ${c.traffic[i]}% full`, c.traffic[i]! / 100, c.traffic[i]! > 95)}</ul>
				<p className="lb-lead">
					{!c.linked[i]
						? "It doesn’t reach the highway yet."
						: c.traffic[i]! > 95
							? c.rank >= SKYWAY_RANK && c.level[i] !== 2
								? "Jammed. Draw a skyway over it, or add a maglev station."
								: "Jammed. Another way through would help."
							: `Room for ${carries} loads at once.`}
				</p>
			</Panel>
		);
	}
	const list = needs(c, i);
	const want = (
		<>
			{list.map((n) => (
				<p key={n} className="lb-need">
					{n}
				</p>
			))}
			{c.fire[i]! > 0 && !c.help[i] && (
				<button type="button" className="lb-key" data-go onClick={() => game.drones(i)}>
					Send drones <small>$150</small>
				</button>
			)}
		</>
	);
	if (k === KIND.civic) {
		const b = c.built.find((x) => x.uid === c.ref[i]);
		if (!b) return null;
		const t = CIVIC[b.type];
		return (
			<Panel title={t.name} icon={ICON[b.type]} onClose={close}>
				<p className="lb-lead">{t.about}.</p>
				{want}
				<ul className="lb-facts">
					{t.power > 0 && (
						<li>
							<BatteryCharging aria-hidden /> Makes {output(c, b.type).toLocaleString()} power
						</li>
					)}
					{t.power < 0 && (
						<li>
							<Zap aria-hidden /> Uses {-t.power} power
						</li>
					)}
					<li>
						<Coins aria-hidden /> Costs {money(t.upkeep)} a day
					</li>
				</ul>
			</Panel>
		);
	}
	const z = ZONES[k - KIND.homes];
	if (!z) return null;
	const level = c.level[i]!;
	// Four plots can stand as one great building, and then it answers for all of them.
	const plots = game.all(i);
	const room = ZONE[z].holds[level]! * plots.length;
	return (
		<Panel title={plots.length > 1 ? `Grand ${z}` : level ? `${NAME[z]}, level ${level}` : `Land for ${z}`} icon={ICON[z]} onClose={close}>
			{level > 0 && (
				<p className="lb-lead">
					{Math.round(plots.reduce((n, q) => n + holds(c, q), 0)).toLocaleString()} of {room.toLocaleString()}{" "}
					{z === "homes" ? "people live" : "jobs filled"} here.
				</p>
			)}
			{want}
			{!list.length && <p className="lb-need lb-fine">{level ? "Doing well" : "Ready. Someone will build here soon"}</p>}
			{level > 0 && (
				<ul className="lb-bars">
					{z === "homes" && bar("Happiness", c.happy[i]! / 100, c.happy[i]! < 42)}
					{bar("Land value", c.value[i]! / 100)}
					{bar("Smoke", c.smoke[i]! / 100, c.smoke[i]! > 25)}
					{level < 5 && bar("Growing", (c.growth[i]! - 100) / 100)}
				</ul>
			)}
		</Panel>
	);
}

function Plot({ game }: { game: Game }) {
	const c = game.city;
	const price = landPrice(c.bought);
	const open = c.rank >= LAND_RANK;
	return (
		<Panel title="Land for the city" icon={MapIcon} onClose={() => game.pick(-1)}>
			<p className="lb-lead">
				{open
					? "A new square of the bay to build on, 16 by 16."
					: `You can buy land once the city is a ${RANKS[LAND_RANK]!.name}, at ${RANKS[LAND_RANK]!.people} people.`}
			</p>
			{open && (
				<button type="button" className="lb-key" data-go disabled={c.money < price} onClick={() => game.buy()}>
					Buy it for {money(price)}
				</button>
			)}
		</Panel>
	);
}
