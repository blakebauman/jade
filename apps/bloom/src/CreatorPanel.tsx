import { ImagePlus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { type CreatorAccess, mock, photo, worker } from "./creator.ts";
import { maps, type Part } from "./pages.ts";
import { samples } from "./samples.ts";
import { trace } from "./trace.ts";

function Drawing({ parts }: { parts: Part[] }) {
	return (
		<svg aria-hidden="true" viewBox="0 0 1000 1000">
			{parts.map((part) => (
				<path key={part.d} d={part.d} fill="white" stroke="#473952" strokeWidth="6" strokeLinejoin="round" />
			))}
		</svg>
	);
}
export function CreatorPanel({ creator, onCreate }: { creator: CreatorAccess | undefined; onCreate: (parts: Part[]) => void }) {
	const [prompt, describe] = useState(""),
		[selected, attach] = useState<Awaited<ReturnType<typeof photo>>>(),
		[working, work] = useState(false),
		[fine, detail] = useState(false),
		[error, message] = useState("");
	const [generated, preview] = useState<Part[]>();
	const [includePhoto, setIncludePhoto] = useState(false);
	const [online, setOnline] = useState(navigator.onLine);
	useEffect(() => {
		const sync = () => {
			setOnline(navigator.onLine);
			if (!navigator.onLine) setIncludePhoto(false);
		};
		window.addEventListener("online", sync);
		window.addEventListener("offline", sync);
		return () => {
			window.removeEventListener("online", sync);
			window.removeEventListener("offline", sync);
		};
	}, []);
	const image = selected?.jpeg;
	const allowPhoto = creator?.allowPhoto;
	const sendPhoto = Boolean(allowPhoto && image && includePhoto);
	useEffect(() => {
		if (!allowPhoto) setIncludePhoto(false);
	}, [allowPhoto]);
	const outline = useMemo(() => {
		if (!selected) return;
		try {
			const parts = trace(selected.pixels, fine);
			maps(parts);
			return parts;
		} catch {
			return;
		}
	}, [selected, fine]);
	const creation = useRef<AbortController>(null);
	const preparing = useRef(0);
	const [reading, readPhoto] = useState(false);
	function clearPhoto() {
		preparing.current++;
		setIncludePhoto(false);
		attach(undefined);
		message("");
		readPhoto(false);
	}
	async function prepare(file?: File) {
		clearPhoto();
		if (!file) return;
		const task = preparing.current;
		readPhoto(true);
		try {
			const prepared = await photo(file);
			if (task === preparing.current) attach(prepared);
		} catch {
			if (task === preparing.current) message("Try another photo.");
		} finally {
			if (task === preparing.current) readPhoto(false);
		}
	}
	useEffect(
		() => () => {
			creation.current?.abort();
			preparing.current++;
		},
		[],
	);
	async function generate(live: boolean) {
		const upload = live && sendPhoto ? image : undefined;
		setIncludePhoto(false);
		const job = new AbortController();
		creation.current = job;
		message("");
		work(true);
		try {
			if (live) {
				if (!creator) return;
				try {
					const mode = await creator.check(AbortSignal.any([job.signal, AbortSignal.timeout(6000)]));
					if (job.signal.aborted) return;
					if (mode === "local" || (upload && mode !== "photo")) {
						message(
							mode === "local"
								? "Online generation is off. You can still trace a photo or try a demo."
								: "Photos stay on this device. Use the outline or generate from a description.",
						);
						return;
					}
				} catch {
					if (!job.signal.aborted) message("Couldn’t check family settings. Your idea and photo stayed here.");
					return;
				}
			}
			const parts = await (live && creator ? worker(creator.url, job.signal) : mock).create(prompt, upload);
			if (job.signal.aborted) return;
			if (live) preview(parts);
			else onCreate(parts);
		} catch {
			if (!job.signal.aborted)
				message(
					outline
						? "Couldn't generate a page. Choose Use outline to color the tracing instead."
						: "Couldn't make a page. Try a simpler idea.",
				);
		} finally {
			if (creation.current === job) work(false);
		}
	}
	if (generated) {
		return (
			<>
				<p>Choose a page to color. Only the page you pick is saved.</p>
				<div className="pb-choices">
					{[generated, outline].map(
						(parts, i) =>
							parts && (
								<button
									type="button"
									key={i === 0 ? "generated" : "traced"}
									onClick={() => onCreate(parts)}
									aria-label={i === 0 ? "Use generated page" : "Use outline"}
								>
									<Drawing parts={parts} />
									<strong>{i === 0 ? "Use generated page" : "Use outline"}</strong>
									<small>{parts.length} pieces</small>
								</button>
							),
					)}
				</div>
				<button type="button" onClick={() => preview(undefined)}>
					Back to my idea
				</button>
			</>
		);
	}
	return (
		<>
			{creator && <p>Leave out names, faces and school details.</p>}
			<input
				type="text"
				autoCorrect="off"
				autoCapitalize="none"
				spellCheck={false}
				maxLength={300}
				placeholder="A cat in the garden"
				aria-label="Describe a page"
				disabled={working}
				value={prompt}
				onChange={(e) => describe(e.target.value)}
			/>
			<label className="pb-photo">
				<ImagePlus />
				{image ? "Change photo" : "Choose a photo"}
				<input
					type="file"
					accept="image/*"
					disabled={working}
					onChange={(e) => {
						void prepare(e.target.files?.[0]);
						e.target.value = "";
					}}
				/>
			</label>
			{reading && <p>Preparing photo…</p>}
			{image && (
				<div className="pb-trace">
					<img alt="Selected for this page" width="88" height="88" style={{ objectFit: "contain" }} src={image} />
					{outline && (
						<svg aria-label="Outline preview" role="img" viewBox="0 0 1000 1000">
							{outline.map((p) => (
								<path key={p.d} d={p.d} fill="white" stroke="#473952" strokeWidth="6" strokeLinejoin="round" />
							))}
						</svg>
					)}
					<button type="button" disabled={working} onClick={clearPhoto}>
						Remove photo
					</button>
				</div>
			)}
			{image && (
				<>
					<div className="pb-row pb-detail">
						{["Simple", "Detailed"].map((label, i) => (
							<button key={label} type="button" disabled={working} aria-pressed={fine === !!i} onClick={() => detail(!!i)}>
								{label}
							</button>
						))}
					</div>
					{outline ? (
						<>
							<p>{outline.length} pieces · Traced on this device. Only the outline is saved.</p>
							<button type="button" className="pb-go" disabled={working} onClick={() => onCreate(outline)}>
								Use outline
							</button>
						</>
					) : (
						<p>Try a photo with more contrast or change the detail level.</p>
					)}
				</>
			)}
			{error && <p role="alert">{error}</p>}
			{creator && (
				<>
					{online ? (
						<>
							{image && allowPhoto && (
								<label>
									Include this photo in Generate
									<input
										type="checkbox"
										checked={includePhoto}
										disabled={working}
										onChange={(event) => setIncludePhoto(event.target.checked)}
									/>
								</label>
							)}
							{!working && (
								<p>
									{sendPhoto
										? "Generate sends this photo and any description to Cloudflare Workers AI."
										: image
											? "Generate sends only your description to Cloudflare Workers AI. Your photo stays here."
											: "Generate sends your idea to Cloudflare Workers AI."}
								</p>
							)}
						</>
					) : (
						<p role="status">You’re offline. You can still trace a photo or try a demo page.</p>
					)}
					<button
						type="button"
						className={image ? "" : "pb-go"}
						disabled={!online || reading || working || (!prompt.trim() && !sendPhoto)}
						onClick={() => generate(true)}
					>
						{working ? "Making a page…" : "Generate"}
					</button>
					{working && (
						<button
							type="button"
							onClick={() => {
								creation.current?.abort();
								work(false);
							}}
						>
							Cancel generation
						</button>
					)}
				</>
			)}
			{!image && (
				<>
					<p>Try a demo page based on your idea.</p>
					<button type="button" disabled={reading || working || (!prompt.trim() && !image)} onClick={() => generate(false)}>
						Try demo
					</button>
				</>
			)}
			{!reading && !image && !prompt.trim() && (
				<>
					<p>Or pick a page to color offline.</p>
					<div className="pb-choices pb-samples">
						{samples.map(({ title, parts }) => (
							<button key={title} type="button" onClick={() => onCreate(parts)}>
								<Drawing parts={parts} />
								{title}
							</button>
						))}
					</div>
				</>
			)}
		</>
	);
}
