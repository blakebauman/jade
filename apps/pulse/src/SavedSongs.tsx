import { Download, Gamepad2, Plus, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";
import type { Entry } from "./BeatLibrary.tsx";

export type SongFiles = {
	song?: Entry[];
	songs?: { name: string; bars: Entry[] }[];
	previousSong?: Entry[];
};

export function SavedSongs({
	perform,
	files,
	save,
	back,
	download,
}: {
	files: SongFiles;
	perform: (name: string, bars: Entry[]) => void;
	save: (patch: SongFiles) => boolean;
	back: () => void;
	download: (bars: Entry[], filename: string) => void;
}) {
	const { song = [], songs = [], previousSong } = files;
	const [name, setName] = useState("");
	const [remove, confirm] = useState<string>();
	const clean = name.trim();
	const taken = songs.some((item) => item.name.toLowerCase() === clean.toLowerCase());
	function open(bars: Entry[]) {
		// The editor replaces arrays on every edit. A named copy never shares mutable editor state.
		if (JSON.stringify(song) === JSON.stringify(bars) || save({ song: bars, previousSong: song.length ? song : previousSong })) back();
	}
	return (
		<div className="pf-files">
			<form
				onSubmit={(e) => {
					e.preventDefault();
					if (!clean || taken || !song.length) return;
					if (save({ songs: [{ name: clean, bars: song }, ...songs] })) setName("");
				}}
			>
				<input
					aria-label="Song name"
					placeholder="Name your song"
					autoComplete="off"
					autoCorrect="off"
					autoCapitalize="none"
					spellCheck={false}
					maxLength={32}
					value={name}
					onChange={(e) => setName(e.target.value)}
				/>
				<button type="submit" className="pf-action" disabled={!clean || taken || !song.length}>
					Save song
				</button>
			</form>
			<p role="status">
				{taken
					? "Choose a different name for this version."
					: song.length
						? `Draft · ${song.length} ${song.length === 1 ? "bar" : "bars"}. Save a copy on this device.`
						: "Add a bar in My song or open a saved song."}
			</p>
			<div className="pf-row">
				<button type="button" disabled={!song.length} onClick={() => open([])}>
					<Plus />
					New song
				</button>
				{previousSong?.length ? (
					<button type="button" onClick={() => open(previousSong)}>
						<Undo2 />
						Restore draft
					</button>
				) : null}
			</div>
			{songs.map((item) => (
				<div key={item.name} className="pf-entry" data-song={remove !== item.name}>
					{remove === item.name ? (
						<>
							<strong>Delete {item.name}?</strong>
							<button type="button" onClick={() => confirm(undefined)}>
								Keep
							</button>
							<button
								type="button"
								onClick={() => {
									if (save({ songs: songs.filter((s) => s !== item) })) confirm(undefined);
								}}
							>
								Delete
							</button>
						</>
					) : (
						<>
							<button type="button" aria-label={`Open song ${item.name}`} onClick={() => open(item.bars)}>
								<span>
									{item.name}
									<small>
										{item.bars.length} {item.bars.length === 1 ? "bar" : "bars"} ·{" "}
										{item.bars.reduce((sum, b) => sum + 240 / b.bpm, 0).toFixed(1)} s
									</small>
									<span className="pf-song-bars" aria-hidden="true">
										{item.bars.map((b, i) => (
											<i key={i} data-alt={item.bars.findIndex((other) => other.name === b.name) % 2 === 1} />
										))}
									</span>
								</span>
							</button>
							<button
								type="button"
								aria-label={`Download ${item.name} WAV`}
								onClick={() => download(item.bars, `pulse-${item.name.replace(/[^\p{L}\p{N}_-]+/gu, "-")}.wav`)}
							>
								<Download />
							</button>
							<button type="button" aria-label={`Delete song ${item.name}`} onClick={() => confirm(item.name)}>
								<Trash2 />
							</button>
							<button
								className="pf-perform"
								type="button"
								aria-label={`Play ${item.name} on pads`}
								onClick={() => perform(item.name, item.bars)}
							>
								<Gamepad2 />
								Play on pads
							</button>
						</>
					)}
				</div>
			))}
		</div>
	);
}
