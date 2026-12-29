import { Play, Trophy } from "lucide-react";
import type { ReactNode } from "react";
import "./game-hud.css";

/** Keep the main action in reach even when a long island list scrolls. */
export function GameIntro({
	game,
	title,
	children,
	start,
	disabled,
	retry,
}: {
	game: "gobble" | "woods" | "jelly" | "phoenix";
	title: string;
	children: ReactNode;
	start: () => void;
	disabled?: boolean;
	retry?: boolean;
}) {
	return (
		<section className="game-intro" data-game={game} aria-label="How to start">
			<div className="intro-copy">
				<h2>{title}</h2>
				{children}
			</div>
			<button type="button" className="key" data-variant="go" onClick={start} disabled={disabled}>
				<Play aria-hidden className="size-5 fill-current" />
				{retry ? "Try again" : game === "phoenix" ? "Start the party" : "Start"}
			</button>
		</section>
	);
}

export function GamePace<T extends string>({
	label,
	options,
	value,
	choose,
	names,
	best,
}: {
	label: string;
	options: readonly T[];
	value: T;
	choose: (choice: T) => void;
	names: Record<T, string>;
	best: number;
}) {
	return (
		<>
			<fieldset className="game-pace">
				<legend className="sr-only">{label}</legend>
				{options.map((option) => (
					<button type="button" key={option} aria-pressed={value === option} onClick={() => choose(option)}>
						{names[option]}
					</button>
				))}
			</fieldset>
			{best > 0 && (
				<div className="intro-stats">
					<Trophy className="size-4" aria-hidden /> Your best: {best.toLocaleString()}
				</div>
			)}
		</>
	);
}
