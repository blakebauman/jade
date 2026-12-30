import { Boxes, CalendarDays, Check, Lock, Pencil, Sparkles } from "lucide-react";
import { useState } from "react";
import type { GalleryCover } from "./gallery.ts";
import { oceanPreview } from "./ocean.ts";
import { books, illustrations, type Part, studios } from "./pages.ts";

type Sheet = { id: string; title: string; parts: Part[] };
type Props = {
	current: string;
	created: Sheet[];
	gallery: GalleryCover[];
	colors: string[];
	choose: (id: string) => void;
	create: () => void;
	started: (id: string) => boolean;
};
export function PagePicker({ current, created, gallery, colors, choose, create, started }: Props) {
	const [filter, setFilter] = useState("");
	const now = new Date();
	const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
	const daily = illustrations[day % illustrations.length]!.id;
	const saved = new Set(gallery.map((item) => item.id));
	const groups = books.map((book) => ({ ...book, progressive: true }));
	if (created.length) groups.unshift({ title: "My designs", sheets: created, progressive: false });
	return (
		<>
			<div className="pb-modes">
				{studios.map((p) => (
					<button type="button" key={p.id} onClick={() => choose(p.id)}>
						{p.id === "pixel" ? <Boxes /> : <Pencil />}
						{p.title}
					</button>
				))}
				<button type="button" className="pb-go" onClick={create}>
					<Sparkles />
					AI Creator
				</button>
			</div>
			<div className="pb-shelf">
				<select aria-label="Collection" value={filter} onChange={(e) => setFilter(e.target.value)}>
					<option value="">All collections</option>
					{groups.map(({ title }) => (
						<option value={title} key={title}>
							{title}
						</option>
					))}
				</select>
				<button type="button" onClick={() => choose(daily)}>
					<CalendarDays aria-hidden="true" />
					Today
				</button>
			</div>
			<p>Save a picture to open the next page in its collection.</p>
			{groups
				.filter((group) => !filter || group.title === filter)
				.map(({ title, sheets, progressive }) => (
					<div key={title} className="pb-book">
						<h3>
							{title}
							<small>
								{sheets.filter((p) => saved.has(p.id)).length} / {sheets.length} saved
							</small>
						</h3>
						<div className="pb-grid">
							{sheets.map((p, i) => {
								const previous = sheets[i - 1];
								const pending = progressive && previous && !saved.has(previous.id) && !saved.has(p.id);
								const inProgress = p.id === current || (!!pending && started(p.id));
								const locked = !!pending && p.id !== daily && !inProgress;
								const preview = p.preview ?? oceanPreview[p.id];
								return (
									<button
										type="button"
										key={p.id}
										disabled={locked}
										title={locked ? `Save ${previous!.title} to unlock` : undefined}
										onClick={() => choose(p.id)}
									>
										<svg
											viewBox="0 0 1000 1000"
											className="pb-art"
											aria-hidden="true"
											stroke="#403050"
											strokeLinejoin="round"
											strokeLinecap="round"
										>
											{p.parts.map((part, j) => (
												<g key={part.d} strokeWidth={8}>
													<path d={part.d} fill={colors[(preview?.[j] ?? j * (colors.length % 3 === 0 ? 1 : 3)) % colors.length]} />
													{part.ink && <path d={part.ink} fill="none" strokeWidth={11} />}
												</g>
											))}
										</svg>
										<span>{p.title}</span>
										<small>{p.id === daily ? "Page of the day" : `${p.parts.length} shapes`}</small>
										{locked ? <Lock /> : saved.has(p.id) ? <Check aria-label="Saved" /> : null}
									</button>
								);
							})}
						</div>
					</div>
				))}
		</>
	);
}
