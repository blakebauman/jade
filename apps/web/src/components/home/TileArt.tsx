import type { Look } from "@jade/core/roxy";
import { RoxyFigure } from "#/components/roxy/RoxyFigure.tsx";
import type { TileId } from "#/lib/wall.ts";

/** How wide each game's biggest picture really is, in pixels. */
const ART_WIDTH: Partial<Record<TileId, number>> = { ridge: 600, havoc: 720, squishy: 900 };
export const artWidth = (id: TileId) => ART_WIDTH[id] ?? 1024;
/** The small picture. Ridgeline has only the one. */
export const smallArt = (id: TileId) => (id === "ridge" ? "/tiles/ridge.webp" : `/tiles/${id}-512.webp`);

/** A tile's picture, edge to edge. Roxy's is the kid's own character on her stage. */
export function TileArt({ id, look, sizes = "20vw" }: { id: TileId; look?: Look; sizes?: string }) {
	return (
		<>
			<img
				data-studio-art={id === "roxy" || undefined}
				src={smallArt(id)}
				srcSet={id === "ridge" ? undefined : `${smallArt(id)} 512w, /tiles/${id}.webp ${artWidth(id)}w`}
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
