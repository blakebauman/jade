// Width and height in chamber units. Keep the palette, save format and
// collision shapes in step as new toys are added.
export const toys = {
	wall: ["Wall", 0.46, 3, "Fixed in place. Use Turn to make a shelf."],
	chair: ["Chair", 1.2, 1.8, "Stack chairs or launch them off a pad."],
	table: ["Table", 2.8, 1.4, "Build a platform for your inventions."],
	sofa: ["Sofa", 3, 1.4, "A soft landing with extra bounce."],
	boombox: ["Boombox", 1.9, 1.18, "Bass blasts bounce nearby things."],
	uranium: ["Uranium", 1, 1.25, "Radioactive green pulses push things away."],
	radium: ["Radium", 1, 1.25, "Radioactive purple pulses pull things in."],
	sword: ["Ice sword", 0.42, 2.4, "Hit a linked part to cut its links."],
	saber: ["Sun sword", 0.42, 2.4, "Hit a linked part to cut its links."],
	builder: ["Brick", 1.2, 2.1, "A block builder. Link a tool to Brick."],
	windigo: ["Windigo", 1.7, 2.8, "An antlered forest monster that leaps."],
	blob: ["Slime", 1.5, 1.15, "A bouncy little monster."],
	rabbit: ["Bunny", 1, 1.45, "Hops around the lab."],
	cat: ["Cat", 1.18, 1.3, "A curious cat that pounces."],
} as const;
export function toy(kind: string) {
	return Object.hasOwn(toys, kind) ? toys[kind as keyof typeof toys] : undefined;
}
export const actions = {
	copy: ["Copy", "Tap a part, then tap to place copies."],
	turn: ["Turn", "Tap an unlinked part to turn it 45°."],
	hammer: ["Hammer", "Tap a loose part to knock it up and away."],
	snip: ["Snip", "Tap a part to cut its links."],
} as const;
