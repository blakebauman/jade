import { z } from "zod";
import { pick, type Rng, seeded } from "../math/rng.ts";
import type { PlayerGender } from "../schemas.ts";
import { ALWAYS_WORN, EXCLUSIVE, ITEM, ITEMS, type Item, NEEDS, REQUIRED_SLOTS, SLOTS, type Slot } from "./catalog.ts";
import { PALETTES, SKIN, type SkinId } from "./palettes.ts";

const PET_NAME_MAX_ = 16;
const NAME_MAX_ = 16;
const colorKey = z.string().max(4).optional();
export const WornSchema = z.object({ item: z.string().max(40), c1: colorKey, c2: colorKey });
export type Worn = z.infer<typeof WornSchema>;

/** How Roxy stands in 3D. Saved with the look but not part of its fingerprint, like the pet's name. */
export const POSES = ["stand", "wave", "hips", "cheer", "twirl"] as const;
export type Pose = (typeof POSES)[number];
export const POSE_LABEL: Record<Pose, string> = { stand: "Stand", wave: "Wave", hips: "Hands on hips", cheer: "Cheer", twirl: "Twirl" };

export const LookSchema = z.object({
	v: z.literal(1),
	skin: z.enum(Object.keys(SKIN) as [SkinId, ...SkinId[]]),
	slots: z.partialRecord(z.enum(SLOTS), WornSchema),
	/**
	 * What the kid calls their character (unset: "Jade", `characterName`). Like the pet's name it isn't part of the
	 * fingerprint, and it stays with the kid when they put on a saved look.
	 */
	name: z.string().trim().max(NAME_MAX_).optional(),
	/** The pet's name. It isn't part of the fingerprint: renaming a pet doesn't make a new look. */
	petName: z.string().trim().max(PET_NAME_MAX_).optional(),
	pose: z.enum(POSES).optional(),
});
export type Look = z.infer<typeof LookSchema>;

export const LOOK_NAME_MAX = 24;
export const PET_NAME_MAX = PET_NAME_MAX_;
export const NAME_MAX = NAME_MAX_;
/** The character's name until the kid picks one. */
export const DEFAULT_NAME = "Jade";
/** What the kid calls their character. */
export const characterName = (look: Pick<Look, "name"> | undefined) => look?.name?.trim() || DEFAULT_NAME;
/** `text` (written about Jade) with the kid's own name for their character in it, say for a quest. */
export const withName = (text: string, name: string) => text.replace(/\bJade\b(?!’s World)/g, name);
export const MAX_SAVED_LOOKS = 12;

/** Items that are free, or that this child has unlocked. Holiday gifts are never free: they're claimed, never bought. */
export const isOwned = (item: Item, unlocked: ReadonlySet<string>) => item.cost === 0 || unlocked.has(item.id);

/**
 * Checks a look against the catalog and returns it in canonical form: every item in its own slot, colours from
 * the item's palettes (missing ones filled with the item's defaults, extra ones dropped), and no dress worn with a
 * top or bottom. Returns null when it can't be fixed.
 */
export function normalizeLook(input: unknown): Look | null {
	const parsed = LookSchema.safeParse(input);
	if (!parsed.success) return null;
	const slots: Look["slots"] = {};
	for (const slot of SLOTS) {
		const worn = parsed.data.slots[slot];
		if (!worn) continue;
		const item = ITEM.get(worn.item);
		if (!item || item.slot !== slot) return null;
		const out: Worn = { item: item.id };
		item.colors?.forEach((palette, i) => {
			const key = i === 0 ? worn.c1 : worn.c2;
			const valid = key && key in PALETTES[palette];
			const value = valid ? key : item.defaults?.[i];
			if (value) out[i === 0 ? "c1" : "c2"] = value;
		});
		slots[slot] = out;
	}
	if (slots.dress && (slots.top || slots.bottom)) return null;
	for (const slot of REQUIRED_SLOTS) if (!slots[slot]) return null;
	for (const [slot, needs] of Object.entries(NEEDS) as [Slot, Slot][]) if (!slots[needs]) delete slots[slot];
	const petName = slots.pet ? parsed.data.petName?.trim() : undefined;
	const pose = parsed.data.pose && parsed.data.pose !== "stand" ? parsed.data.pose : undefined;
	const name = parsed.data.name?.trim();
	return { v: 1, skin: parsed.data.skin, slots, ...(name && { name }), ...(petName && { petName }), ...(pose && { pose }) };
}

/**
 * The look without anything from a holiday the family turned off: those items are hidden in the studio, so they can't
 * be taken off there. A hidden stage gives way to the first free everyday one (every look needs a stage).
 */
export function withoutHolidays(look: Look, off: ReadonlySet<string>): Look {
	let out = look;
	for (const [slot, worn] of Object.entries(look.slots) as [Slot, Worn][]) {
		const holiday = ITEM.get(worn.item)?.holiday;
		if (!holiday || !off.has(holiday)) continue;
		if (!(REQUIRED_SLOTS as readonly Slot[]).includes(slot)) {
			out = wear(out, slot, null);
			continue;
		}
		const item = ITEMS.find((i) => i.slot === slot && !i.holiday && i.cost === 0)!;
		const swap: Worn = { item: item.id };
		item.defaults?.forEach((key, i) => {
			swap[i === 0 ? "c1" : "c2"] = key;
		});
		out = wear(out, slot, swap);
	}
	return out;
}

/** Every item in the look that the child doesn't own yet. */
export function lockedItemsIn(look: Look, unlocked: ReadonlySet<string>): Item[] {
	return Object.values(look.slots)
		.map((w) => ITEM.get(w.item))
		.filter((item): item is Item => !!item && !isOwned(item, unlocked));
}

/** Whether a slot can be left empty. Clothes can't (`ALWAYS_WORN`), nor can the parts every look has. */
export const canTakeOff = (slot: Slot) => !(REQUIRED_SLOTS as readonly Slot[]).includes(slot) && !(slot in ALWAYS_WORN);

/** The look with whatever clothes it's missing put on: a top and bottom unless there's a dress, and shoes. */
export function dressed(look: Look): Look {
	const missing = (look.slots.dress ? (["shoes"] as const) : (["top", "bottom", "shoes"] as const)).filter((s) => !look.slots[s]);
	if (missing.length === 0) return look;
	const slots = { ...look.slots };
	for (const slot of missing) slots[slot] = { ...ALWAYS_WORN[slot] };
	return { ...look, slots };
}

/**
 * Put an item on (or take a slot off with `null`), keeping dresses and separates apart. She always ends up dressed:
 * a top put on over a dress brings a bottom with it, and clothes taken off give way to plain ones.
 */
export function wear(look: Look, slot: Slot, worn: Worn | null): Look {
	const slots = { ...look.slots };
	if (worn) {
		slots[slot] = worn;
		for (const other of EXCLUSIVE[slot] ?? []) delete slots[other];
	} else if (!(REQUIRED_SLOTS as readonly Slot[]).includes(slot)) {
		delete slots[slot];
		for (const [other, needs] of Object.entries(NEEDS) as [Slot, Slot][]) if (needs === slot) delete slots[other];
		if (slot === "pet") {
			const { petName: _, ...rest } = look;
			return dressed({ ...rest, slots });
		}
	}
	return dressed({ ...look, slots });
}

/** The same look always gives the same string, whatever order its keys were written in. */
export function canonicalLook(look: Look): string {
	const slots = SLOTS.filter((s) => look.slots[s]).map((s) => {
		const w = look.slots[s]!;
		return [s, w.item, w.c1 ?? "", w.c2 ?? ""].join(":");
	});
	return `v${look.v}|${look.skin}|${slots.join("|")}`;
}

/** A short hash of the canonical look. No two saved looks anywhere share one. */
export async function fingerprint(look: Look): Promise<string> {
	const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonicalLook(look))));
	return [...bytes.slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** FNV-1a, to turn a child id into a seed. */
export function seedFrom(text: string): number {
	let h = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return h >>> 0;
}

/** Suggested colours only. Explicit choices and saved looks always keep their keys. */
const COOL: Record<string, string> = { f12: "f9", f13: "f14", h12: "h14", h16: "h8", m1: "m4", m2: "m5", p12: "p13" };

export function defaultColor(key: string | undefined, gender: PlayerGender = "neutral") {
	return key && gender === "boy" ? (COOL[key] ?? key) : key;
}

const SHORT_HAIR = new Set(["hair-buzz", "hair-pixie", "hair-coily", "hair-mohawk"]);
const LEGS = new Set(["bottom-jeans", "bottom-cargo", "bottom-shorts"]);
const SPORT = new Set(["top-tee", "top-stripes", "top-tank", "top-long", "top-polo", "top-star", "top-hoodie", "top-sweater"]);
type Outfit = "any" | "sport" | "separates" | "dress";

/** Pick directly from the matching items so we always get four distinct hairstyles without retrying. */
function makeLook(rng: Rng, unlocked: ReadonlySet<string>, gender: PlayerGender, outfit: Outfit, previous: Look[] = []): Look {
	const slots: Look["slots"] = {};
	const sport = outfit === "sport";
	const plain = sport || outfit === "separates";
	const matches = (item: Item) => {
		if (item.slot === "hair" && previous.some((l) => l.slots.hair?.item === item.id)) return false;
		if (!sport) return true;
		switch (item.slot) {
			case "hair":
				// Shoulder-length curls are an alternative after the close-cut starter.
				return SHORT_HAIR.has(item.id) || (previous.length > 0 && item.id === "hair-curly");
			case "bottom":
				return LEGS.has(item.id);
			case "top":
				return SPORT.has(item.id);
			case "shoes":
				return ["shoes-sneakers", "shoes-hightops", "shoes-boots", "shoes-sandals"].includes(item.id);
			case "hat":
				return item.id === "hat-cap" || item.id === "hat-beanie";
			case "background":
				return ["stage-felt", "stage-beach", "stage-night"].includes(item.id);
			default:
				return true;
		}
	};
	const put = (slot: Slot) => {
		const choices = ITEMS.filter((i) => i.slot === slot && !i.holiday && isOwned(i, unlocked) && matches(i));
		if (!choices.length) return;
		const item = pick(rng, choices);
		const worn: Worn = { item: item.id };
		item.colors?.forEach((palette, i) => {
			const key = pick(rng, Object.keys(PALETTES[palette]));
			worn[i === 0 ? "c1" : "c2"] = defaultColor(key, gender);
		});
		slots[slot] = worn;
	};
	for (const slot of REQUIRED_SLOTS) put(slot);
	// Brows match the hair.
	put("hair");
	if (slots.hair?.c1 && slots.brows) slots.brows.c1 = slots.hair.c1;
	if (outfit === "dress" || (outfit === "any" && rng() < 0.35)) put("dress");
	else {
		put("top");
		put("bottom");
	}
	put("shoes");
	for (const [slot, chance] of [
		["socks", 0.5],
		["outer", 0.2],
		["hat", 0.25],
		["glasses", 0.2],
		["earrings", 0.3],
		["necklace", 0.2],
		["marks", 0.3],
		["blush", 0.4],
		["pet", 0.4],
	] as const) {
		if (plain && (slot === "earrings" || slot === "necklace" || slot === "blush")) continue;
		if (rng() < chance) put(slot);
	}
	if (slots.pet && rng() < 0.5) put("petwear");
	const main = slots.outer ?? slots.dress ?? slots.top;
	if (gender === "girl" && main) main.c1 = pick(rng, ["f12", "f13"]);
	return { v: 1, skin: pick(rng, Object.keys(SKIN) as SkinId[]), slots };
}

/** Surprise me draws from owned items. The town's other characters use the whole palette. */
export function randomLook(rng: Rng, unlocked: ReadonlySet<string> = new Set(), gender: PlayerGender = "neutral"): Look {
	return makeLook(rng, unlocked, gender, gender === "boy" ? "sport" : "any");
}

/** A repeatable free look until the player makes their own. */
export function starterLook(childId: string, gender: PlayerGender = "neutral"): Look {
	const look = randomLook(seeded(seedFrom(childId)), new Set(), gender);
	// A change of outfit can consume a different number of random draws. Keep the starting skin independent.
	look.skin = pick(seeded(seedFrom(`${childId}|skin`)), Object.keys(SKIN) as SkinId[]);
	if (gender === "neutral") {
		for (const worn of Object.values(look.slots)) {
			if (worn.c1) worn.c1 = COOL[worn.c1] ?? worn.c1;
			if (worn.c2) worn.c2 = COOL[worn.c2] ?? worn.c2;
		}
	}
	return look;
}

/** Four free suggestions. The wardrobe stays open to every player. */
export function starterChoices(childId: string, gender: PlayerGender = "neutral"): Look[] {
	const rng = seeded(seedFrom(`${childId}|choices`));
	const picked = [starterLook(childId, gender)];
	const outfits: Outfit[] = gender === "boy" ? ["sport", "sport", "sport"] : ["sport", "separates", "dress"];
	for (const outfit of outfits) picked.push(makeLook(rng, new Set(), gender, outfit, picked));
	return picked;
}
