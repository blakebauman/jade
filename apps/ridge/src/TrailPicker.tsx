import { Delete, Pencil, X } from "lucide-react";
import { useRef, useState } from "react";
import { duration, type RaceBook } from "./pace.ts";
import { course } from "./ride.ts";

export function TrailPicker({ seed, book, choose }: { seed: number; book: RaceBook; choose: (id: number) => void }) {
	const dialog = useRef<HTMLDialogElement>(null);
	const input = useRef<HTMLInputElement>(null);
	const [digits, setDigits] = useState("");
	const id = Number(digits);
	const trail = id ? course(id) : null;
	const best = book.find(id);
	function enter(value: string) {
		if (/^\d{0,4}$/.test(value)) setDigits(value);
	}
	return (
		<>
			<button
				type="button"
				className="ridge-number"
				aria-haspopup="dialog"
				onClick={() => {
					setDigits("");
					dialog.current?.showModal();
					input.current?.focus();
				}}
			>
				Trail {seed}
				<Pencil size={14} aria-hidden="true" />
			</button>
			<dialog
				ref={dialog}
				className="ridge-picker"
				aria-label="Find a trail"
				onKeyDown={(e) => {
					e.stopPropagation();
					if (e.target === input.current || e.ctrlKey || e.metaKey || e.altKey) return;
					if (/^\d$/.test(e.key) || e.key === "Backspace") {
						e.preventDefault();
						enter(e.key === "Backspace" ? digits.slice(0, -1) : digits + e.key);
						input.current?.focus();
					}
				}}
			>
				<form
					onSubmit={(e) => {
						e.preventDefault();
						if (!trail) return;
						dialog.current?.close();
						choose(id);
					}}
				>
					<div className="ridge-ticket">
						<strong>Find a trail</strong>
						<button className="ridge-close" type="button" aria-label="Close" onClick={() => dialog.current?.close()}>
							<X size={20} />
						</button>
						<label>
							Trail number
							<input
								ref={input}
								value={digits}
								placeholder="1–9999"
								inputMode="none"
								autoComplete="off"
								autoCorrect="off"
								autoCapitalize="none"
								spellCheck={false}
								onChange={(e) => enter(e.target.value)}
							/>
						</label>
						<div className="ridge-preview" role="status">
							{trail ? (
								<>
									{trail.name} · {trail.biome}
									{best && <span>Best {duration(best).toFixed(2)} s</span>}
								</>
							) : (
								"Enter 1 to 9999"
							)}
						</div>
					</div>
					<div className="ridge-digits">
						{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
							<button key={n} type="button" onClick={() => enter(digits + n)}>
								{n}
							</button>
						))}
						<button type="button" onClick={() => setDigits("")}>
							Clear
						</button>
						<button type="button" onClick={() => enter(`${digits}0`)}>
							0
						</button>
						<button type="button" aria-label="Delete digit" onClick={() => enter(digits.slice(0, -1))}>
							<Delete size={21} />
						</button>
					</div>
					<button className="ridge-load" type="submit" disabled={!trail}>
						Load trail
					</button>
				</form>
			</dialog>
		</>
	);
}
