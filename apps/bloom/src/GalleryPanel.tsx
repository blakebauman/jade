import { Heart, Pencil } from "lucide-react";
import { useState } from "react";
import type { GalleryCover } from "./gallery.ts";

type Props = {
	items: GalleryCover[];
	ready: boolean;
	saving: boolean;
	onOpen: (item: GalleryCover) => void;
	onChange: (item: GalleryCover, changes: Partial<Pick<GalleryCover, "title" | "favorite">>) => Promise<boolean>;
};
export function GalleryPanel({ items, ready, saving, onOpen, onChange }: Props) {
	const [favorites, filter] = useState(false);
	const [editing, edit] = useState<GalleryCover>();
	const [title, rename] = useState("");
	const visible = favorites ? items.filter((item) => item.favorite) : items;
	if (!items.length) return <p>{ready ? "Finish a page and save it here." : "Waiting for local storage…"}</p>;
	if (editing)
		return (
			<form
				className="pb-name"
				onSubmit={async (e) => {
					e.preventDefault();
					if (!saving && title.trim() && (await onChange(editing, { title: title.trim() }))) edit(undefined);
				}}
			>
				<img alt="" src={editing.image} />
				<label htmlFor="pb-name">Picture name</label>
				<input
					id="pb-name"
					type="text"
					autoCorrect="off"
					autoCapitalize="none"
					spellCheck={false}
					value={title}
					maxLength={40}
					onChange={(e) => rename(e.target.value)}
				/>
				<div className="pb-row">
					<button type="button" disabled={saving} onClick={() => edit(undefined)}>
						Cancel
					</button>
					<button type="submit" className="pb-go" disabled={saving || !title.trim()}>
						Save name
					</button>
				</div>
			</form>
		);
	return (
		<>
			<div className="pb-row pb-detail">
				<button type="button" aria-pressed={!favorites} onClick={() => filter(false)}>
					All pictures
				</button>
				<button type="button" aria-pressed={favorites} onClick={() => filter(true)}>
					<Heart />
					Favorites
				</button>
			</div>
			{!visible.length && <p>Tap the heart below a picture to keep it here.</p>}
			<div className="pb-collection">
				{visible.map((item) => (
					<div key={item.serial} className="pb-print">
						<button type="button" disabled={saving} onClick={() => onOpen(item)}>
							<img src={item.image} alt="" />
							{item.title}
						</button>
						<div className="pb-row">
							<button
								type="button"
								disabled={saving}
								title={`Favorite ${item.title}`}
								aria-pressed={!!item.favorite}
								onClick={() => onChange(item, { favorite: !item.favorite })}
							>
								<Heart fill={item.favorite ? "currentColor" : "none"} />
							</button>
							<button
								type="button"
								disabled={saving}
								title={`Rename ${item.title}`}
								onClick={() => {
									edit(item);
									rename(item.title);
								}}
							>
								<Pencil />
							</button>
						</div>
					</div>
				))}
			</div>
		</>
	);
}
