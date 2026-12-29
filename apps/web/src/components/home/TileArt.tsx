import type { Look } from "@jade/core/roxy";
import { RoxyFigure } from "#/components/roxy/RoxyFigure.tsx";
import type { TileId } from "#/lib/wall.ts";

/** A tile's picture, edge to edge. Roxy's is the kid's own character on her stage. */
export function TileArt({ id, look, sizes = "20vw" }: { id: TileId; look?: Look; sizes?: string }) {
	return (
		<>
			<img
				src={id === "ridge" ? "/tiles/ridge.webp" : `/tiles/${id}-512.webp`}
				srcSet={
					id === "ridge" ? undefined : `/tiles/${id}-512.webp 512w, /tiles/${id}.webp ${id === "havoc" || id === "squishy" ? 720 : 1024}w`
				}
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
