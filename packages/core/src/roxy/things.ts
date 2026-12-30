/**
 * What a kid can pick up in the sky city, what the machines make of it, and who lives there. Only names and rules: how
 * a thing looks and sounds is the web app's (`components/roxy/sky`).
 */

/** What can be done with a thing besides carrying it. */
export type ThingUse = "eat" | "drink" | "wear" | "play";
export type Thing = {
	id: string;
	label: string;
	use: ThingUse;
	/** Bites or sips before it's gone (food and drink). */
	bites?: number;
	/** What a machine sees in it: two of these make something new. */
	taste?: Taste;
	/** Made by a machine or hidden somewhere, so no shelf hands it out. */
	made?: true;
};
export type Taste = "berry" | "sunny" | "leafy" | "sweet" | "milky" | "spark" | "soft" | "metal";

const eat = (id: string, label: string, bites: number, taste?: Taste, made?: true): Thing => ({
	id,
	label,
	use: "eat",
	bites,
	...(taste && { taste }),
	...(made && { made }),
});
const drink = (id: string, label: string, made?: true): Thing => ({ id, label, use: "drink", bites: 3, ...(made && { made }) });
const toy = (id: string, label: string, taste?: Taste, made?: true): Thing => ({
	id,
	label,
	use: "play",
	...(taste && { taste }),
	...(made && { made }),
});
const hat = (id: string, label: string, taste?: Taste, made?: true): Thing => ({
	id,
	label,
	use: "wear",
	...(taste && { taste }),
	...(made && { made }),
});

export const THINGS: readonly Thing[] = [
	// Café
	eat("strawberry", "Strawberry", 2, "berry"),
	eat("blueberry", "Moonberry", 2, "berry"),
	eat("banana", "Banana", 3, "sunny"),
	eat("orange", "Orange", 3, "sunny"),
	eat("kiwi", "Kiwi", 2, "leafy"),
	eat("donut", "Ring donut", 3, "sweet"),
	eat("cupcake", "Cupcake", 3, "sweet"),
	eat("cookie", "Star cookie", 2, "sweet"),
	eat("icecream", "Cloud scoop", 3, "milky"),
	drink("milk", "Cloud milk"),
	drink("smoothie-berry", "Glow-berry smoothie", true),
	drink("smoothie-sun", "Sunrise smoothie", true),
	drink("smoothie-leaf", "Jungle smoothie", true),
	drink("smoothie-galaxy", "Galaxy smoothie", true),
	drink("shake", "Cloud shake", true),
	eat("sundae", "Rocket sundae", 4, undefined, true),
	eat("cake", "Rainbow cake", 5, undefined, true),
	// Park
	toy("ball", "Bouncy ball", "soft"),
	toy("kite", "Ribbon kite", "soft"),
	toy("flower", "Glow flower", "leafy"),
	hat("flowercrown", "Flower crown", undefined, true),
	toy("bubble", "Forever bubble", undefined, true),
	// Pet shop
	toy("bone", "Squeaky bone", "soft"),
	toy("yarn", "Ball of yarn", "soft"),
	toy("gear", "Shiny gear", "metal"),
	toy("bolt", "Spark bolt", "spark"),
	toy("robopup", "Robo pup", undefined, true),
	toy("robochick", "Robo chick", undefined, true),
	// School
	toy("book", "Star atlas"),
	toy("crayon", "Fat crayon", "sunny"),
	toy("flask", "Fizz flask", "spark"),
	toy("rocket", "Toy rocket", "metal"),
	toy("planet", "Pocket planet", undefined, true),
	hat("helmet", "Space helmet", undefined, true),
	// Loft
	toy("teddy", "Teddy", "soft"),
	toy("lantern", "Night lantern", "spark"),
	hat("crown", "Paper crown", "sunny"),
	toy("cushion", "Star cushion", "soft"),
	toy("moonlamp", "Moon lamp", undefined, true),
	// Tram station
	toy("suitcase", "Suitcase", "metal"),
	toy("parcel", "Parcel", "soft"),
	hat("cap", "Driver’s cap", "metal"),
	toy("snowglobe", "City globe", undefined, true),
	toy("trophycup", "Golden cup", undefined, true),
];
export const THING: ReadonlyMap<string, Thing> = new Map(THINGS.map((t) => [t.id, t]));

/** Every place in the city. The loft is the kid's own home. */
export const SKY_PLACES = ["loft", "park", "petshop", "school", "cafe", "tram"] as const;
export type SkyPlaceId = (typeof SKY_PLACES)[number];
export const SKY_INFO: Record<SkyPlaceId, { label: string; note: string }> = {
	loft: { label: "Cloud loft", note: "Your own home, with a dream maker in it" },
	park: { label: "Sky park", note: "A hover swing, a cloud bed and a bubble fountain" },
	petshop: { label: "Pet shop", note: "Meet the animals and build a robot one" },
	school: { label: "Star school", note: "Desks, the star lab and the big board" },
	cafe: { label: "Cloud café", note: "Mix a smoothie and find the pantry" },
	tram: { label: "Sky station", note: "Hop on the tram and drop off parcels" },
};

/** What two tastes make in each place's machine, in either order. The same one twice counts too. */
type Recipe = readonly [Taste, Taste, string];
export const RECIPES: Record<SkyPlaceId, { label: string; recipes: readonly Recipe[]; otherwise: string }> = {
	cafe: {
		label: "Smoothie machine",
		recipes: [
			["berry", "berry", "smoothie-berry"],
			["sunny", "sunny", "smoothie-sun"],
			["leafy", "leafy", "smoothie-leaf"],
			["leafy", "sunny", "smoothie-leaf"],
			["berry", "sunny", "smoothie-sun"],
			["berry", "leafy", "smoothie-galaxy"],
			["milky", "berry", "shake"],
			["milky", "sunny", "shake"],
			["milky", "sweet", "sundae"],
			["sweet", "sweet", "cake"],
		],
		otherwise: "smoothie-galaxy",
	},
	park: { label: "Bubble fountain", recipes: [["leafy", "leafy", "flowercrown"]], otherwise: "bubble" },
	petshop: {
		label: "Pet builder",
		recipes: [
			["metal", "soft", "robopup"],
			["metal", "metal", "robopup"],
		],
		otherwise: "robochick",
	},
	school: { label: "Star lab", recipes: [["metal", "spark", "helmet"]], otherwise: "planet" },
	loft: { label: "Dream maker", recipes: [["soft", "soft", "teddy"]], otherwise: "moonlamp" },
	tram: { label: "Parcel drop", recipes: [["metal", "metal", "trophycup"]], otherwise: "snowglobe" },
};

/** What `a` and `b` make in a place's machine. Anything goes in: a pair with no recipe makes the place's surprise. */
export function mix(place: SkyPlaceId, a: string, b: string): string {
	const { recipes, otherwise } = RECIPES[place];
	const ta = THING.get(a)?.taste;
	const tb = THING.get(b)?.taste;
	return recipes.find(([x, y]) => (x === ta && y === tb) || (x === tb && y === ta))?.[2] ?? otherwise;
}

/** People who live in the city. Each one's look is seeded from their id, from free clothes, so they never change. */
export const TOWNSFOLK = [
	{ id: "nova", name: "Nova" },
	{ id: "otto", name: "Otto" },
	{ id: "pixel", name: "Pixel" },
	{ id: "bea", name: "Bea" },
	{ id: "rafi", name: "Rafi" },
	{ id: "suki", name: "Suki" },
	{ id: "gus", name: "Gus" },
	{ id: "wren", name: "Wren" },
] as const;
export type TownsfolkId = (typeof TOWNSFOLK)[number]["id"];
