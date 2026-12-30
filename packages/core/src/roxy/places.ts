import type { SkyPlaceId } from "./things.ts";

/**
 * Things hidden round the sky city to find. Finding them is for fun, a collection to fill; it never earns stars
 * (stars come only from practice).
 */

export type Find = { id: string; place: SkyPlaceId; label: string };

/** Five each in the park, the pet shop and the school. Where each one hides is the scene's business. */
export const FINDS: readonly Find[] = [
	{ id: "park-acorn", place: "park", label: "Golden acorn" },
	{ id: "park-shell", place: "park", label: "Pearl shell" },
	{ id: "park-kite", place: "park", label: "Lost kite" },
	{ id: "park-ladybug", place: "park", label: "Ladybug" },
	{ id: "park-feather", place: "park", label: "Blue feather" },
	{ id: "petshop-bone", place: "petshop", label: "Squeaky bone" },
	{ id: "petshop-yarn", place: "petshop", label: "Ball of yarn" },
	{ id: "petshop-carrot", place: "petshop", label: "Bunny carrot" },
	{ id: "petshop-fishfood", place: "petshop", label: "Fish flakes" },
	{ id: "petshop-collar", place: "petshop", label: "Sparkly collar" },
	{ id: "school-pencil", place: "school", label: "Lucky pencil" },
	{ id: "school-star", place: "school", label: "Gold star sticker" },
	{ id: "school-apple", place: "school", label: "Shiny apple" },
	{ id: "school-book", place: "school", label: "Secret book" },
	{ id: "school-globe", place: "school", label: "Tiny globe" },
];
export const FIND_BY_ID: ReadonlyMap<string, Find> = new Map(FINDS.map((f) => [f.id, f]));
