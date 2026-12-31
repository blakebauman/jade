import "#/components/roxy/palette.css";
import { useId } from "react";
import type { TileId } from "#/lib/wall.ts";
import { letteringLines, textWidth } from "./lettering.ts";

/** Games whose lettering is a picture (`public/tiles/{id}-logo.webp`). Roxy's two are live text: kids rename her. */
type Pictured = Exclude<TileId, "roxy" | "town">;

const Picture = ({ id, className, lazy }: { id: Pictured; className: string; lazy?: boolean }) => (
	<img src={`/tiles/${id}-logo.webp`} alt="" loading={lazy ? "lazy" : undefined} decoding="async" className={className} draggable={false} />
);

/** The game's name as its logo, along the tile's foot. The button carries the name for a reader, so this is hidden. */
export function TileLogo({ id, name, lazy }: { id: TileId; name: string; lazy?: boolean }) {
	if (id === "roxy" || id === "town")
		return <Lettering text={id === "town" ? `${name}’s Sky City` : name} className="tile-lettering" tile />;
	return <Picture id={id} className="tile-logo" lazy={lazy} />;
}

/** The logo in the game itself, for `GameScreen`'s masthead: a game's own, or live lettering for anywhere in Roxy's world. */
export function GameLogo(props: { id: Pictured } | { text: string }) {
	if ("id" in props) return <Picture id={props.id} className="game-logo-art" />;
	return <Lettering text={props.text} className="game-logo-art" />;
}

/** A place's name along the foot of its picture, on the Town map. The link carries the name for a reader. */
export function PlaceLettering({ text }: { text: string }) {
	return <Lettering text={text} className="place-lettering" line />;
}

/** Glossy lettering in the family of the pictured logos, for a name that can change. */
function Lettering({
	text,
	className,
	tile,
	line,
}: {
	text: string;
	className: string /** Set at the foot of a square tile. */;
	tile?: boolean;
	/** Always on one line, centred along the foot. */
	line?: boolean;
}) {
	const id = `logo-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
	const lines = line ? [{ text, size: 120 }] : letteringLines(text);
	// Set from the foot up.
	let y = 372;
	const set = lines.toReversed().map((l) => {
		const line = { ...l, y };
		y -= l.size * 0.82;
		return line;
	});
	// On its own, the drawing is trimmed to the letters, their outline and their tilt.
	const width = Math.max(...lines.map((l) => l.size * textWidth(l.text))) + 48;
	const top = y - 18;
	const box = tile ? "0 0 400 400" : `${200 - width / 2} ${top} ${width} ${418 - top}`;
	const words = set.map((l) => (
		<text key={l.y} x="200" y={l.y} fontSize={l.size} textAnchor="middle">
			{l.text}
		</text>
	));
	return (
		<svg
			className={className}
			viewBox={box}
			preserveAspectRatio={tile ? undefined : line ? "xMidYMax meet" : "xMinYMid meet"}
			aria-hidden="true"
		>
			<defs>
				<linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0.1" stopColor="var(--studio-light)" />
					<stop offset="0.5" stopColor="var(--studio-bright)" />
					<stop offset="1" stopColor="var(--studio-accent)" />
				</linearGradient>
			</defs>
			<g transform="rotate(-3 200 340)" strokeLinejoin="round">
				<g fill="var(--studio-ink)" stroke="var(--studio-ink)" strokeWidth="24">
					<g transform="translate(0 6)">{words}</g>
					{words}
				</g>
				<g fill="var(--studio-edge)" transform="translate(0 4)">
					{words}
				</g>
				<g fill={`url(#${id})`}>{words}</g>
			</g>
		</svg>
	);
}
