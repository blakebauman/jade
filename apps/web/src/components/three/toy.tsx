import { FINISH, ToyMaterial } from "@jade/gloss";
import { extend } from "@react-three/fiber";
import { createContext } from "react";

/** The games' lit material in JSX (`@jade/gloss`): `<ToyMat color="#d9734a" gloss={FINISH.wet} />`. */
export const ToyMat = extend(ToyMaterial);

/**
 * The finish of everything inside that doesn't have its own: `<Gloss value={FINISH.matte}>` round a rug or a sofa, so
 * cloth doesn't shine like plastic.
 */
export const Gloss = createContext<number | undefined>(undefined);

/** Paints that are always the same stuff, so they always have its finish. */
const PAINTS = new Map<string, number>([
	// Wood: a soft sheen, as if it were waxed.
	...["#c9965f", "#9c6b3f", "#e0b07a", "#7a4e2c", "#c9a07a"].map((c) => [c, FINISH.satin] as const),
	// Leaves and stems.
	...["#5fa04a", "#7dbf52", "#4a8a3a", "#8cc65c", "#2f9e6b"].map((c) => [c, FINISH.matte] as const),
	// Stone, soil and rope.
	...["#d4c9b5", "#e6dccb", "#d4cbbb", "#ddd5c6", "#c2a77f", "#7a5236", "#e8d9b0", "#cbb68c"].map((c) => [c, FINISH.matte] as const),
	// Fired clay.
	["#d9734a", FINISH.satin],
	// Glass and water.
	...["#bfe3f0", "#8cc7ec", "#cfeaf6"].map((c) => [c, FINISH.wet] as const),
]);
export const paintGloss = (colour: string) => PAINTS.get(colour);
