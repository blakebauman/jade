import type { Look } from "@jade/core/roxy";
import { useId } from "react";
import { RoxyFigure } from "#/components/roxy/RoxyFigure.tsx";
import type { TileId } from "#/lib/wall.ts";
import { letteringLines } from "./lettering.ts";

/** Tiles whose lettering is a picture (`public/tiles/{id}-logo.webp`). Roxy's two are live text: kids rename her. */
const PICTURED = new Set<TileId>(["havoc", "gobble", "jelly", "woods", "phoenix", "spelling", "math", "code"]);

/** A tile's picture, edge to edge. Roxy's is the kid's own character on her stage. */
export function TileArt({ id, look, sizes = "20vw" }: { id: TileId; look?: Look; sizes?: string }) {
	return (
		<>
			<img
				src={`/tiles/${id}-512.webp`}
				srcSet={`/tiles/${id}-512.webp 512w, /tiles/${id}.webp ${id === "havoc" ? 720 : 1024}w`}
				sizes={sizes}
				alt=""
				decoding="async"
				className="absolute inset-0 size-full object-cover"
				draggable={false}
			/>
			{id === "roxy" && look && (
				<RoxyFigure look={look} viewBox="10 14 380 380" omit={["background"]} className="absolute inset-0 size-full" />
			)}
		</>
	);
}

/** The game's name as its logo, along the tile's foot. The button carries the name for a reader, so this is hidden. */
export function TileLogo({ id, name }: { id: TileId; name: string }) {
	if (PICTURED.has(id)) return <img src={`/tiles/${id}-logo.webp`} alt="" decoding="async" className="tile-logo" draggable={false} />;
	return <LiveLogo text={id === "town" ? `${name}’s town` : name} />;
}

/** Glossy pink lettering in the family of the pictured logos, for a name that can change. */
function LiveLogo({ text }: { text: string }) {
	const id = `logo-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
	// Set from the foot up.
	let y = 372;
	const set = letteringLines(text)
		.toReversed()
		.map((l) => {
			const line = { ...l, y };
			y -= l.size * 0.82;
			return line;
		});
	const words = set.map((l) => (
		<text key={l.text} x="200" y={l.y} fontSize={l.size} textAnchor="middle">
			{l.text}
		</text>
	));
	return (
		<svg className="tile-lettering" viewBox="0 0 400 400" aria-hidden="true">
			<defs>
				<linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0.1" stopColor="#ffd9ec" />
					<stop offset="0.5" stopColor="#ff6fb1" />
					<stop offset="1" stopColor="#f0428f" />
				</linearGradient>
			</defs>
			<g transform="rotate(-3 200 340)" strokeLinejoin="round">
				<g fill="#4d0a32" stroke="#4d0a32" strokeWidth="24">
					<g transform="translate(0 6)">{words}</g>
					{words}
				</g>
				<g fill="#b91d66" transform="translate(0 4)">
					{words}
				</g>
				<g fill={`url(#${id})`}>{words}</g>
			</g>
		</svg>
	);
}
