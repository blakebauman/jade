/// <reference path="./vite-env.d.ts" />
import {
	ArrowLeft,
	Blend,
	BookOpen,
	Boxes,
	Brush,
	Check,
	ChevronLeft,
	ChevronRight,
	ChevronsUp,
	Download,
	Eraser,
	File,
	Flower2,
	Hand,
	Highlighter,
	Images,
	Layers,
	Lock,
	LockOpen,
	Minus,
	Moon,
	Mountain,
	PaintBucket,
	Palette,
	Pencil,
	Pipette,
	Play,
	Plus,
	Redo2,
	Save,
	Settings2,
	Share2,
	Shuffle,
	Sparkles,
	SprayCan,
	Sun,
	Undo2,
	Video,
	Waves,
	X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { hooks } from "./hooks.ts";
import "@fontsource-variable/lexend";
import "./style.css";
import { BlockPicker } from "./BlockPicker.tsx";
import { type BlockLevel, heights } from "./blocks.ts";
import { CreatorPanel } from "./CreatorPanel.tsx";
import type { CreatorAccess } from "./creator.ts";
import { Engine, type Pose } from "./engine.ts";
import { canSharePicture, download, Playback, replay, sharePicture, thumbnail, videoType } from "./export.ts";
import { GalleryPanel } from "./GalleryPanel.tsx";
import { type Artwork, type GalleryCover, galleryFor } from "./gallery.ts";
import { bind } from "./input.ts";
import { PagePicker } from "./PagePicker.tsx";
import { Guides, PatternPicker } from "./Patterns.tsx";
import { type Part, pages } from "./pages.ts";
import { type Stroke, tools } from "./paint.ts";
import { name, palettes } from "./palettes.ts";
import { recolor, swatches } from "./remix.ts";
import { type Backdrop, scenery, setting } from "./scenery.ts";
import { StudioSound } from "./sound.ts";
import { patterns, type Symmetry } from "./symmetry.ts";

const icons = [PaintBucket, Pencil, Highlighter, Brush, SprayCan, Sparkles, Eraser];

type Props = {
	storageKey: string;
	logo?: string;
	muted?: boolean;
	onComplete?: (id: string) => void;
	onCreatorOpen?: () => void;
	creator?: CreatorAccess | undefined;
};
function load<T>(key: string, fallback: T): T {
	try {
		return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
	} catch {
		return fallback;
	}
}
export function Paperbloom({ storageKey: key, logo, muted, onComplete, creator, onCreatorOpen }: Props) {
	const ref = useRef<HTMLDivElement>(null),
		engine = useRef<Engine>(null),
		audio = useRef<StudioSound>(null),
		input = useRef<ReturnType<typeof bind>>(null);
	const [tool, setTool] = useState(() => (load<string>(`${key}.last`, "butterfly") === "blank" ? "Pencil" : "Fill")),
		[color, setColor] = useState("#ee527e"),
		[end, setEnd] = useState(""),
		[lock, setLock] = useState(true),
		[size, setSize] = useState(26);
	const [palette, setPalette] = useState("Flower market"),
		[custom, setCustom] = useState(() => load<Record<string, string[]>>(`${key}.palettes`, {})),
		[draft, setDraft] = useState<string[]>([]);
	const [sheet, open] = useState(""),
		[warn, message] = useState("");
	const [vol, volume] = useState(() => load(`${key}.vol`, [0.5, 0.65, 0.2])),
		[reduce, motion] = useState(() => load(`${key}.motion`, matchMedia("(prefers-reduced-motion: reduce)").matches));
	const [, update] = useState(0);
	const all = { ...palettes, ...custom };
	const [remix, mix] = useState<{ original: Stroke[]; palette: string; shift: number; compare: boolean; changed: boolean }>();
	const [viewing, preview] = useState<number>();
	const [created, add] = useState(() => load<typeof pages>(`${key}.created`, []));
	const [id, select] = useState(() => load<string>(`${key}.last`, "butterfly"));
	const list = [...pages, ...created];
	const { parts, title } = list.find((item) => item.id === id) ?? pages[0]!,
		pageKey = `${key}.${id}`;
	const [symmetries, setSymmetries] = useState(() => load<Record<string, Symmetry>>(`${key}.patterns`, {}));
	const [guide, setGuide] = useState(() => load(`${key}.guide`, true));
	const pattern = symmetries[id] ?? "off";
	const [level, setLevel] = useState(() => load<BlockLevel>(`${key}.blocks`, "Auto"));
	const [eraseBlocks, setEraseBlocks] = useState(() => load(`${key}.eraseBlocks`, true));
	const blocks = id === "pixel" && (tool === "Fill" || (tool === "Eraser" && eraseBlocks));
	const blockHeight = blocks ? heights[level] : undefined;
	const drawing = !blocks && tool !== "Fill" && tool !== "Pan" && tool !== "Dropper";
	const symmetry = drawing && pattern !== "off" ? pattern : undefined;
	const options = useRef({ tool, lock, color, size, end, symmetry, blockHeight });
	options.current = { tool, lock, color, size, end, symmetry, blockHeight };
	const blank = id === "blank",
		free = blank || id === "pixel";
	const pending = useRef<Artwork | null>(null);
	const [gallery, collect] = useState<GalleryCover[]>([]);
	const [ready, setReady] = useState(false),
		[saving, setSaving] = useState(false);
	const library = useRef<ReturnType<typeof galleryFor>>(null);
	useEffect(() => {
		const db = galleryFor(key);
		library.current = db;
		db.list()
			.then((items) => {
				if (library.current === db) {
					collect(items);
					setReady(true);
				}
			})
			.catch(() => {
				if (library.current === db) message("Gallery unavailable. You can still download a PNG.");
			});
		return () => {
			library.current = null;
			db.close();
		};
	}, [key]);
	async function changeCover(item: GalleryCover, changes: Partial<Pick<GalleryCover, "title" | "favorite">>) {
		const db = library.current;
		if (!db || saving) return false;
		setSaving(true);
		try {
			await db.change(item.serial, changes);
			if (db !== library.current) return false;
			collect((items) => items.map((c) => (c.serial === item.serial ? { ...c, ...changes } : c)));
			return true;
		} catch {
			message("Couldn't update this picture. Try again.");
			return false;
		} finally {
			setSaving(false);
		}
	}
	async function openArt(cover: GalleryCover) {
		const db = library.current;
		if (!db || saving) return;
		setSaving(true);
		try {
			const work = await db.open(cover);
			if (library.current === db) choose(cover.id, work);
		} catch {
			message("Couldn't load this drawing. Try again.");
		} finally {
			setSaving(false);
		}
	}

	function choose(next: string, art?: Artwork & { serial: number }) {
		const log = art?.log;
		if (art?.pose) shine(art.pose.light);
		preview(art?.serial);
		pending.current = art ?? null;
		if (next === id) {
			if (log && g) {
				g.play(log.slice());
				g.redo = [];
				pending.current = null;
			}
			if (!log && viewing && g) {
				const data = load(pageKey, { log: [] as Stroke[], redo: [] as Stroke[] });
				g.play(data.log);
				g.redo = data.redo;
				update((n) => n + 1);
			}
			view(!!log, art?.pose ?? null);
		} else {
			reveal(!!log);
			select(next);
			store(`${key}.last`, next);
		}
		setTool(next === "blank" ? "Pencil" : "Fill");
		open("");
	}
	function dismiss() {
		open("");
	}
	function createPage(parts: Part[]) {
		const item = { id: `art${Date.now()}`, title: `My design ${created.length + 1}`, parts };
		if (store(`${key}.created`, [...created, item])) {
			add([...created, item]);
			choose(item.id);
		}
	}
	const [show, reveal] = useState(false),
		[light, shine] = useState(0.72),
		[busy, playing] = useState(false);
	const controller = useRef<Playback>(null);
	const [speed, setSpeed] = useState(1);
	const [paused, setPaused] = useState(false);
	const [videoFailed, setVideoFailed] = useState(false);
	const progress = useRef<HTMLProgressElement>(null);
	const g = engine.current;
	const done = g?.raised.size ?? 0,
		last = g?.log.at(-1);
	const canReveal = free ? !!last && (!last.cells || last.tool !== "Eraser" || done > 0) : done === parts.length;
	function store(k: string, data: unknown) {
		try {
			localStorage.setItem(k, JSON.stringify(data));
			return true;
		} catch {
			message("Storage full. Export your art before leaving.");
			return false;
		}
	}
	function save(draft?: Stroke) {
		const e = engine.current!;
		if (draft) {
			store(`${pageKey}.draft`, draft);
			return;
		}
		if (store(pageKey, { version: 1, log: e.log, redo: e.redo })) localStorage.removeItem(`${pageKey}.draft`);
		update((n) => n + 1);
	}
	useEffect(() => {
		const e = new Engine(ref.current!, parts, setting(id));
		engine.current = e;
		const sound = new StudioSound();
		audio.current = sound;
		const data = load<{ version: number; log: Stroke[]; redo: Stroke[]; draft?: Stroke }>(pageKey, { version: 1, log: [], redo: [] });
		if (data.version === 1) {
			e.play(data.log);
			e.redo = data.redo ?? [];
			const draft = load<Stroke | undefined>(`${pageKey}.draft`, data.draft);
			if (draft) {
				e.paint(draft);
				e.commit(draft);
				e.sync();
			}
		}
		e.light.value = light;
		if (pending.current) {
			e.play(pending.current.log.slice());
			e.redo = [];
			e.view(!blank, pending.current.pose ?? null);
			pending.current = null;
		}
		hooks(e, (v) => {
			reveal(v);
			update((n) => n + 1);
		});
		input.current = bind(
			e,
			sound,
			() => options.current,
			save,
			(c) => {
				setColor(c);
				setTool("Fill");
			},
		);
		if (!viewing) save();
		else update((n) => n + 1);
		return () => {
			controller.current?.stop();
			input.current?.dispose();
			sound.dispose();
			e.dispose();
			delete window.__THREE_GAME_DIAGNOSTICS__;
			delete window.__THREE_GAME_TEST_HOOKS__;
		};
	}, [pageKey, parts]);
	useEffect(() => {
		if (muted !== undefined) audio.current?.mute(muted);
		audio.current?.volumes(vol[0]!, vol[1]!, vol[2]!);
		engine.current!.reduced = reduce;
		if (reduce) engine.current!.finishUnfold();
		store(`${key}.vol`, vol);
		store(`${key}.motion`, reduce);
	}, [vol, reduce, muted, pageKey]);
	function history(back: boolean) {
		g!.history(back);
		save();
	}
	function pop() {
		if (!last?.id || !g) return;
		g.commit({ ...last, points: [], tool: "Pop", down: [] });
		g.sync();
		g.pop(last.id);
		audio.current?.pop();
		save();
	}
	function view(v: boolean, pose?: Pose | null) {
		input.current?.transform(0.01);
		const animate = v && !free && pose === undefined;
		g!.view(v && !blank, pose, animate);
		if (animate) audio.current?.pop();
		reveal(v);
	}
	function clear() {
		if (!g) return;
		g.play([]);
		g.redo = [];
		preview(undefined);
		view(false);
		save();
		open("");
	}
	function tryMix(next: string, shift = 0, compare = false) {
		if (!g) return;
		const original = remix?.original ?? g.log;
		let result = compare ? original : recolor(original, all[next]!, shift);
		const different = () => result.some((s, i) => s.color !== original[i]!.color || s.end !== original[i]!.end);
		if (!remix && !different()) {
			shift = 1;
			result = recolor(original, all[next]!, shift);
		}
		const changed = different();
		g.play(result);
		mix({ original, palette: next, shift, compare, changed });
	}
	function cycle(step: number) {
		const names = Object.keys(all);
		const i = names.indexOf(remix?.palette ?? palette);
		tryMix(names[(i + names.length + step) % names.length]!);
	}
	function cancelMix() {
		if (!remix || !g) return;
		g.play(remix.original);
		mix(undefined);
	}
	async function archive() {
		const db = library.current;
		if (!db || !g || saving || !ready) return;
		setSaving(true);
		try {
			g.finishUnfold();
			const { cover, fresh } = await db.add({
				id,
				title: remix ? `${title} · ${remix.palette}` : title,
				image: thumbnail(g),
				log: g.log.slice(),
				pose: g.pose(),
				version: 1,
			});
			if (db !== library.current) return;
			collect((items) => [cover, ...items.filter((c) => c.serial !== cover.serial)]);
			if (fresh) onComplete?.(id);
			cancelMix();
			open("Gallery");
		} catch {
			message("Couldn't save to the gallery. Download a PNG to keep your picture.");
		} finally {
			setSaving(false);
		}
	}
	async function movie(record: boolean) {
		if (!g) return;
		open("");
		playing(true);
		setPaused(false);
		const playback = new Playback(record, speed);
		controller.current = playback;
		try {
			await replay(g, playback, (fraction) => {
				if (progress.current) progress.current.value = fraction;
			});
		} catch {
			if (record) setVideoFailed(true);
			else message("Couldn't play this timelapse.");
			open("Share");
		} finally {
			controller.current = null;
			playing(false);
		}
	}
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.defaultPrevented || ref.current?.closest(".pb")?.closest("[inert]")) return;
			if (e.key === "Escape" && busy) {
				e.preventDefault();
				controller.current?.stop();
				return;
			}
			if (e.key === "Escape" && remix && !saving) {
				e.preventDefault();
				cancelMix();
				return;
			}
			if (e.key === "Escape" && sheet) {
				e.preventDefault();
				dismiss();
				return;
			}
			if (
				!sheet &&
				!show &&
				!busy &&
				!saving &&
				g &&
				!ref.current?.closest("[inert]") &&
				(e.ctrlKey || e.metaKey) &&
				!e.altKey &&
				!(e.target instanceof HTMLInputElement)
			) {
				const key = e.key.toLowerCase();
				if (key === "z" || key === "y") {
					e.preventDefault();
					history(key === "z" && !e.shiftKey);
				}
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	});
	const colors = all[palette]!;
	return (
		<div className="pb" data-playing={busy || undefined} onPointerDown={() => audio.current?.unlock()}>
			<div className="pb-head" inert={!!sheet || busy || saving || !!remix}>
				{logo && <img className="pb-logo" alt="Paperbloom" src={logo} />}
				<div className="pb-progress">
					<b>{gallery.find((item) => item.serial === viewing)?.title ?? title}</b>
					{busy && <small>Timelapse · {speed}×</small>}
					{!blank && !busy && (
						<>
							<progress max={parts.length} value={done} />
							<small>
								{done} / {parts.length}
							</small>
						</>
					)}
				</div>
				<div className="pb-row">
					<button type="button" title="Pages" onClick={() => open("Pages")}>
						<BookOpen />
					</button>
					<button type="button" title="Gallery" onClick={() => open("Gallery")}>
						<Images />
					</button>
					<button type="button" title="Studio settings" onClick={() => open("Studio settings")}>
						<Settings2 />
					</button>
				</div>
			</div>
			<div inert={!!sheet || busy || saving} className={`pb-work${show ? " pb-reveal" : ""}`}>
				{!show && (
					<div className="pb-tools pb-card">
						{icons.map((Icon, i) => (
							<button type="button" title={tools[i]} key={tools[i]} aria-pressed={tool === tools[i]} onClick={() => setTool(tools[i]!)}>
								<Icon />
								<span>{tools[i]}</span>
							</button>
						))}
					</div>
				)}
				<div className="pb-center">
					{show ? (
						remix ? (
							<div className="pb-row pb-card pb-remix">
								<button type="button" onClick={cancelMix}>
									Cancel
								</button>
								<button type="button" aria-pressed={remix.compare} onClick={() => tryMix(remix.palette, remix.shift, !remix.compare)}>
									{remix.compare ? "Show remix" : "Show original"}
								</button>
								<button type="button" className="pb-go" disabled={!remix.changed || !ready || saving} onClick={archive}>
									Save copy
								</button>
							</div>
						) : (
							<div className="pb-row pb-card pb-remix">
								<button type="button" onClick={() => (viewing ? choose(id) : view(false))}>
									<ArrowLeft />
									{viewing ? "Back" : "Edit"}
								</button>
								{!blank && (
									<label>
										<Sun />
										<input
											aria-label="Light"
											type="range"
											min="0"
											max="1"
											step=".01"
											value={light}
											onChange={(e) => {
												shine(+e.target.value);
												g!.light.value = +e.target.value;
												g!.sync();
											}}
										/>
									</label>
								)}
								<button type="button" onClick={() => cycle(1)}>
									<Palette />
									Remix
								</button>
							</div>
						)
					) : (
						<div className="pb-actions pb-row pb-card">
							<button type="button" title="Undo" disabled={!last} onClick={() => history(true)}>
								<Undo2 />
							</button>
							<button type="button" title="Redo" disabled={!g?.redo.length} onClick={() => history(false)}>
								<Redo2 />
							</button>
							<button type="button" title="Zoom out" onClick={() => input.current?.transform(0.8)}>
								<Minus />
							</button>
							<button type="button" title="Zoom in" onClick={() => input.current?.transform(1.25)}>
								<Plus />
							</button>
							<button type="button" title="Pan" aria-pressed={tool === "Pan"} onClick={() => setTool("Pan")}>
								<Hand />
							</button>
							<button type="button" title="Dropper" aria-pressed={tool === "Dropper"} onClick={() => setTool("Dropper")}>
								<Pipette />
							</button>
							<button type="button" title="Lock Lines" aria-pressed={lock} onClick={() => setLock(!lock)}>
								{lock ? <Lock /> : <LockOpen />}
								<span>Lock Lines</span>
							</button>
						</div>
					)}
					<div className="pb-area" data-orbit={show && !blank && !busy} inert={show && blank}>
						<div className="pb-paper">
							<div ref={ref} />
							{!show && guide && symmetry && (
								<div className="pb-guide-clip">
									<Guides pattern={symmetry} />
								</div>
							)}
						</div>
					</div>
					<div className="pb-row pb-foot">
						{!show && (tool === "Pan" || tool === "Dropper") && done !== parts.length && (
							<small className="pb-hint">{tool === "Pan" ? "Zoom in, then drag to move the paper" : "Tap the paper to pick a color"}</small>
						)}
						{!show && tool === "Fill" && done !== parts.length && !free && (
							<small className="pb-hint">
								<i style={{ background: color }} />
								{name(color)} · {end ? "Gradient" : "Fill"} · {last ? "Finish the shapes to reveal" : "Tap a shape to pop it"}
							</small>
						)}
						{remix ? (
							<div className="pb-row pb-card pb-mixbar">
								<button type="button" title="Previous palette" onClick={() => cycle(-1)}>
									<ChevronLeft />
								</button>
								<div className="pb-mixselect">
									<span aria-live="polite">{remix.compare ? "Original colors" : remix.palette}</span>
									<div className="pb-strip">
										{!remix.compare && swatches(all[remix.palette]!, remix.shift).map((c) => <i key={c} style={{ background: c }} />)}
									</div>
									<select aria-label="Remix palette" value={remix.palette} onChange={(e) => tryMix(e.target.value)}>
										{Object.keys(all).map((n) => (
											<option key={n}>{n}</option>
										))}
									</select>
								</div>
								<button type="button" title="Next palette" onClick={() => cycle(1)}>
									<ChevronRight />
								</button>
								<button type="button" title="Rotate colors" onClick={() => tryMix(remix.palette, remix.shift + 1)}>
									<Shuffle />
								</button>
							</div>
						) : show ? (
							<>
								{!free && (
									<button type="button" className="pb-card pb-scene" title="Scenery" aria-label="Scenery" onClick={() => open("Scenery")}>
										<Mountain />
										<span>Scenery</span>
									</button>
								)}
								<button
									type="button"
									className="pb-card"
									onClick={() => {
										g!.finishUnfold();
										open("Share");
									}}
								>
									<Share2 />
									Share
								</button>
								<button
									type="button"
									className="pb-go"
									disabled={!viewing && (!ready || saving)}
									onClick={() => (viewing ? open("Pages") : archive())}
								>
									{viewing ? (
										<>
											<BookOpen />
											Pages
										</>
									) : (
										<>
											<Save />
											Save to gallery
										</>
									)}
								</button>
							</>
						) : (
							<>
								{blocks && tool === "Fill" && (
									<button type="button" className="pb-card" title="Block height" onClick={() => open("Block height")}>
										<Boxes />
										Height · {level}
									</button>
								)}
								{blocks && tool === "Eraser" && <small className="pb-hint">Drag to erase blocks</small>}
								{canReveal ? (
									<button type="button" className="pb-go" onClick={() => view(true)}>
										<Layers />
										{blank ? "Finish" : "Reveal"}
									</button>
								) : null}
								{drawing && (
									<>
										<button
											type="button"
											className="pb-card pb-symmetry"
											title="Symmetry"
											aria-label="Symmetry"
											aria-pressed={!!symmetry}
											onClick={() => open("Symmetry")}
										>
											<Flower2 />
											<span>{symmetry ? patterns[symmetry].name : "Symmetry"}</span>
										</button>
										<label className="pb-brush-size">
											<span>{tool === "Eraser" ? "Eraser" : name(color)}</span>
											<input aria-label="Size" type="range" min="4" max="95" value={size} onChange={(e) => setSize(+e.target.value)} />
										</label>
									</>
								)}
								{!blank && last?.id && !g?.raised.has(last.id) && last.tool !== "Eraser" ? (
									<button type="button" className="pb-go" onClick={pop}>
										<ChevronsUp />
										Pop it
									</button>
								) : null}
							</>
						)}
					</div>
				</div>
				{!show && (
					<div className="pb-colors pb-card">
						<button type="button" title="Choose palette" onClick={() => open("Palettes")}>
							<Palette />
							<span>{palette}</span>
						</button>
						<div className="pb-swatches">
							{colors.map((c) => (
								<button type="button" key={c} title={name(c)} aria-pressed={color === c} onClick={() => setColor(c)}>
									<i style={{ background: c }}>{color === c && <Check />}</i>
								</button>
							))}
						</div>
						<label className="pb-current" title="Custom color">
							<i style={{ background: color }}>
								<Plus />
							</i>
							<span>{name(color)}</span>
							<input aria-label="Custom color" type="color" value={color} onChange={(e) => setColor(e.target.value)} />
						</label>
						<button
							type="button"
							title="Gradient fill"
							aria-pressed={!!end}
							onClick={() => {
								setEnd(end ? "" : "#ffce59");
								setTool("Fill");
							}}
						>
							<Blend />
							<span>Gradient</span>
						</button>
						{end && (
							<label className="pb-current" title="Second color">
								<i style={{ background: end }} />
								<input aria-label="Second color" type="color" value={end} onChange={(e) => setEnd(e.target.value)} />
							</label>
						)}
					</div>
				)}
			</div>
			{busy && (
				<div className="pb-playing">
					<div className="pb-card pb-transport">
						<progress aria-label="Timelapse progress" max={1} ref={progress} />
						<div className="pb-row">
							{controller.current?.video ? (
								<span role="status">Recording…</span>
							) : (
								<button
									type="button"
									onClick={() => {
										controller.current?.toggle();
										setPaused(!!controller.current?.paused);
									}}
								>
									{paused ? "Resume" : "Pause"}
								</button>
							)}
							<button type="button" onClick={() => controller.current?.stop()}>
								Stop timelapse
							</button>
						</div>
					</div>
				</div>
			)}
			{warn && (
				<button type="button" className="pb-warn" onClick={() => message("")}>
					{warn}
				</button>
			)}
			{sheet && (
				<div className="pb-overlay">
					<section className="pb-card" role="dialog" aria-modal="true" aria-label={sheet}>
						<div className="pb-row">
							<h2>{sheet}</h2>
							<button type="button" title="Close" onClick={dismiss}>
								<X />
							</button>
						</div>
						{sheet === "Pages" && (
							<PagePicker
								current={id}
								created={created}
								gallery={gallery}
								colors={colors}
								choose={choose}
								create={() => {
									onCreatorOpen?.();
									open("AI Creator");
								}}
								started={(page) => !!load<{ log?: Stroke[] }>(`${key}.${page}`, {}).log?.length}
							/>
						)}
						{sheet === "AI Creator" && <CreatorPanel creator={creator} onCreate={createPage} />}
						{sheet === "Scenery" && (
							<div className="pb-grid">
								{(Object.keys(scenery) as Backdrop[]).map((key) => {
									const Icon = { meadow: Flower2, night: Moon, lagoon: Waves, paper: File }[key];
									return (
										<button
											type="button"
											key={key}
											aria-pressed={g?.backdrop === key}
											onClick={() => {
												g!.finishUnfold();
												g!.changeBackdrop(key);
												g!.draw();
												open("");
											}}
										>
											<Icon />
											{scenery[key]}
										</button>
									);
								})}
							</div>
						)}
						{sheet === "Share" && (
							<>
								{canSharePicture() && (
									<button
										type="button"
										onClick={async () => {
											try {
												await sharePicture(g!.r.domElement, title);
											} catch (error) {
												if (!(error instanceof DOMException && error.name === "AbortError"))
													message("Sharing unavailable. Download the PNG instead.");
											}
										}}
									>
										<Share2 />
										Share PNG
									</button>
								)}
								<button type="button" onClick={() => download(g!.r.domElement.toDataURL(), "png")}>
									<Download />
									Download PNG
								</button>
								<fieldset className="pb-row pb-detail" aria-label="Timelapse speed">
									<span>Speed</span>
									{[0.5, 1, 2].map((rate) => (
										<button type="button" key={rate} aria-pressed={speed === rate} onClick={() => setSpeed(rate)}>
											{rate}×
										</button>
									))}
								</fieldset>
								<button type="button" onClick={() => movie(false)}>
									<Play />
									Watch timelapse
								</button>
								{!videoFailed && videoType() ? (
									<button type="button" onClick={() => movie(true)}>
										<Video />
										Export video
									</button>
								) : (
									<p>This browser can save a PNG. Video export is unavailable.</p>
								)}
							</>
						)}
						{sheet === "Gallery" && <GalleryPanel items={gallery} ready={ready} saving={saving} onOpen={openArt} onChange={changeCover} />}
						{sheet === "Start again?" && (
							<>
								<p>This clears the current sheet. Pictures saved in your gallery stay there.</p>
								<button type="button" onClick={() => open("")}>
									Keep drawing
								</button>
								<button type="button" className="pb-go" onClick={clear}>
									Clear sheet
								</button>
							</>
						)}
						{sheet === "Block height" && (
							<BlockPicker
								color={color}
								level={level}
								eraseBlocks={eraseBlocks}
								select={(next) => {
									setLevel(next);
									store(`${key}.blocks`, next);
									open("");
								}}
							/>
						)}
						{sheet === "Symmetry" && (
							<PatternPicker
								current={pattern}
								restricted={!blank && lock}
								guide={guide}
								toggle={() => {
									store(`${key}.guide`, !guide);
									setGuide(!guide);
								}}
								select={(next) => {
									const choices = { ...symmetries, [id]: next };
									setSymmetries(choices);
									store(`${key}.patterns`, choices);
									open("");
								}}
							/>
						)}
						{sheet === "Studio settings" && (
							<>
								<p>Pinch or scroll to zoom. Pan with two fingers or the hand. Drag a finished scene to turn it.</p>
								{id === "pixel" && (
									<label>
										Erase whole blocks
										<input
											type="checkbox"
											checked={eraseBlocks}
											onChange={() => {
												setEraseBlocks(!eraseBlocks);
												store(`${key}.eraseBlocks`, !eraseBlocks);
											}}
										/>
									</label>
								)}
								<button type="button" disabled={!last || !!viewing} onClick={() => open("Start again?")}>
									Start again
								</button>
								{["Brush", "Chime", "Ambience"].map((n, i) => (
									<label key={n}>
										{n}
										<input
											type="range"
											min="0"
											max="1"
											step=".01"
											value={vol[i]}
											onChange={(e) => volume(vol.map((v, j) => (i === j ? +e.target.value : v)))}
										/>
									</label>
								))}
								<label>
									Reduced motion
									<input type="checkbox" checked={reduce} onChange={() => motion(!reduce)} />
								</label>
							</>
						)}
						{sheet === "Palettes" && (
							<>
								{Object.entries(all).map(([n, cs]) => (
									<button
										type="button"
										key={n}
										onClick={() => {
											setPalette(n);
											setColor(cs[0]!);
											open("");
										}}
									>
										{n}
										<div className="pb-row">
											{cs.map((c) => (
												<i key={c} style={{ background: c }} />
											))}
										</div>
									</button>
								))}
								<label>
									Mix a palette
									<input aria-label="Custom color" type="color" value={color} onChange={(e) => setColor(e.target.value)} />
								</label>
								<div className="pb-row">
									{draft.map((c) => (
										<i key={c} style={{ background: c }} />
									))}
									<button type="button" disabled={draft.includes(color) || draft.length >= 10} onClick={() => setDraft([...draft, color])}>
										<Plus />
										Add color
									</button>
								</div>
								<button
									type="button"
									className="pb-go"
									disabled={draft.length < 2}
									onClick={() => {
										const n = `Mix ${1 + Object.keys(custom).length}`,
											next = { ...custom, [n]: draft };
										setCustom(next);
										store(`${key}.palettes`, next);
										setPalette(n);
										setDraft([]);
										open("");
									}}
								>
									Save palette
								</button>
							</>
						)}
					</section>
				</div>
			)}
		</div>
	);
}
