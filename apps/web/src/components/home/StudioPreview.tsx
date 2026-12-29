import { starterLook } from "@jade/core/roxy";
import { RoxyFigure } from "#/components/roxy/RoxyFigure.tsx";

const look = starterLook("studio-preview");

export default function StudioPreview() {
	return <RoxyFigure look={look} viewBox="10 14 380 380" omit={["background"]} className="absolute inset-0 size-full" />;
}
