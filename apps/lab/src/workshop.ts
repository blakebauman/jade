// Width and height in chamber units. Keep the palette, save format and
// collision shapes in step as new toys are added.
export const toys = {
	floor: ["Floor", 3, 0.5, "A fixed platform. Line up pieces to build another storey."],
	wall: ["Wall", 0.46, 3, "Fixed in place. Use Turn to make a shelf."],
	chair: ["Chair", 1.2, 1.8, "Stack chairs or launch them off a pad."],
	table: ["Table", 2.8, 1.4, "Build a platform for your inventions."],
	sofa: ["Sofa", 3, 1.4, "A soft landing with extra bounce."],
	boombox: ["Boombox", 1.9, 1.18, "Bass blasts bounce nearby things."],
	uranium: ["Uranium", 1, 1.25, "Green pulses push and give creatures super jumps."],
	radium: ["Radium", 1, 1.25, "Purple pulses pull and give characters floating wings."],
	sword: ["Ice sword", 0.42, 2.4, "Hit a linked part to cut its links."],
	saber: ["Sun sword", 0.42, 2.4, "Hit a linked part to cut its links."],
	builder: ["Brick", 1.2, 2.1, "A block builder. Give Brick a sword or mallet."],
	windigo: ["Windigo", 1.5, 3.6, "Swipes at characters and balls. Grab a dizzy friend to wake them."],
	blob: ["Slime", 1.5, 1.15, "Chases bots and balls. Runs from bombs."],
	rabbit: ["Bunny", 1, 1.45, "Chases balls and naps. Grab to wake."],
	cat: ["Cat", 1.18, 1.3, "Pounces on balls and flees monsters."],
} as const;
export function toy(kind: string) {
	return Object.hasOwn(toys, kind) ? toys[kind as keyof typeof toys] : undefined;
}
export const actions = {
	wear_sword: ["Ice", "Tap Brick, a bot or Windigo to cut links nearby."],
	wear_saber: ["Sun", "Tap Brick, a bot or Windigo to cut links nearby."],
	wear_mallet: ["Mallet", "Tap Brick, a bot or Windigo to launch nearby toys."],
	wear_bare: ["Clear", "Tap a character to remove their gear."],
	copy: ["Copy", "Tap a part, then tap to place copies."],
	turn: ["Turn", "Tap an unlinked part to turn it 45°."],
	hammer: ["Hammer", "Tap a loose part to knock it up and away."],
	snip: ["Snip", "Tap a part to cut its links."],
} as const;
