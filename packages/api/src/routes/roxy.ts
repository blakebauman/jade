import { zValidator } from "@hono/zod-validator";
import { childSettingsSchema, FIND_TICKETS, type PlayerGender } from "@jade/core";
import {
	activeHolidays,
	daysBetween,
	FIND_BY_ID,
	FURNITURE_BY_ID,
	fingerprint,
	HOLIDAY_LABEL,
	HOLIDAY_NOTE,
	HOLIDAYS,
	type HolidayId,
	type Home,
	homeWithoutHolidays,
	ITEM,
	ITEMS,
	LOOK_NAME_MAX,
	type Look,
	lockedFurnitureIn,
	lockedItemsIn,
	MAX_SAVED_LOOKS,
	normalizeHome,
	normalizeLook,
	normalizeWorld,
	starterHome,
	starterLook,
	starterWorld,
	withoutHolidays,
} from "@jade/core/roxy";
import { type Db, schema } from "@jade/db";
import { and, asc, count, eq } from "drizzle-orm";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import type { AppEnv } from "../env.ts";
import { newId } from "../lib/ids.ts";
import { ownedChild } from "../lib/owned.ts";
import { charge, earnTickets, playRow, SOLD, wallets } from "../lib/play.ts";

const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const today = () => new Date().toISOString().slice(0, 10);

async function holidaysOff(db: Db, parentId: string): Promise<Set<HolidayId>> {
	const row = await db.query.parentSettings.findFirst({ where: eq(schema.parentSettings.userId, parentId) });
	return new Set(JSON.parse(row?.roxyHolidaysOff ?? "[]"));
}

/** What a kid may use: what they've unlocked, and everything sold while their games are free. */
async function unlockedItems(db: Db, childId: string): Promise<Set<string>> {
	const [rows, play] = await Promise.all([
		db.select({ itemId: schema.roxyUnlocks.itemId }).from(schema.roxyUnlocks).where(eq(schema.roxyUnlocks.childId, childId)),
		playRow(db, childId),
	]);
	const ids = rows.map((r) => r.itemId);
	return new Set(play.free ? [...ids, ...SOLD] : ids);
}

/** What the studio shows for paying: tickets always, stars only while a parent lets them be spent here. */
async function walletFor(db: Db, childId: string) {
	const [play, w] = await Promise.all([playRow(db, childId), wallets(db, childId)]);
	return { free: play.free, tickets: w.tickets, stars: play.stars ? w.stars : null };
}

/**
 * A look the child may wear: valid, with nothing still locked. Anything from a holiday the family turned off is taken
 * off rather than refused: the studio hides those items, so a look already wearing one could never be saved again.
 */
function wearable(input: unknown, unlocked: Set<string>, off: Set<HolidayId>): Look {
	const parsed = normalizeLook(input);
	if (!parsed) throw new HTTPException(400, { message: "That look doesn’t fit together" });
	const look = withoutHolidays(parsed, off);
	if (lockedItemsIn(look, unlocked).length > 0) throw new HTTPException(403, { message: "Some of those are still locked" });
	return look;
}

/** Everything the studio needs. `day` is the family's local day, for which holiday collections are open. */
async function studio(db: Db, parentId: string, childId: string, day: string, gender: PlayerGender) {
	const [current, looks, unlocked, wallet, off, home, finds, world] = await Promise.all([
		db.query.roxyCurrent.findFirst({ where: eq(schema.roxyCurrent.childId, childId) }),
		db.select().from(schema.roxyLooks).where(eq(schema.roxyLooks.childId, childId)).orderBy(asc(schema.roxyLooks.createdAt)),
		unlockedItems(db, childId),
		walletFor(db, childId),
		holidaysOff(db, parentId),
		db.query.roxyHomes.findFirst({ where: eq(schema.roxyHomes.childId, childId) }),
		db.select({ findId: schema.roxyFinds.findId }).from(schema.roxyFinds).where(eq(schema.roxyFinds.childId, childId)),
		db.query.roxyWorlds.findFirst({ where: eq(schema.roxyWorlds.childId, childId) }),
	]);
	return {
		// What was saved before a parent turned a holiday off comes back without it.
		home: home ? homeWithoutHolidays(JSON.parse(home.homeJson) as Home, off) : starterHome(),
		finds: finds.map((f) => f.findId),
		world: (world && normalizeWorld(JSON.parse(world.worldJson))) || starterWorld(),
		/** When it was saved, so a device can tell an older copy from a newer one (0: never). */
		worldAt: world?.updatedAt.getTime() ?? 0,
		current: current ? withoutHolidays(JSON.parse(current.lookJson) as Look, off) : starterLook(childId, gender),
		wornLookId: current?.wornLookId ?? null,
		/** Nothing saved yet: a new kid, who's offered a few looks to start from. */
		fresh: !current,
		looks: looks.map((l) => ({ id: l.id, name: l.name, look: JSON.parse(l.lookJson) as Look, createdAt: l.createdAt.getTime() })),
		unlocked: [...unlocked],
		wallet,
		holidaysOff: [...off],
		holidays: activeHolidays(day)
			.filter((w) => !off.has(w.id))
			.map((w) => {
				const gift = ITEMS.find((i) => i.holiday === w.id && i.gift)!;
				return { ...w, label: HOLIDAY_LABEL[w.id], note: HOLIDAY_NOTE[w.id], gift: gift.id, claimed: unlocked.has(gift.id) };
			}),
	};
}

/** Roxy, the dress-up game. Mounted at /api/children/:id/roxy. */
export const roxyRoutes = new Hono<AppEnv>()
	.get("/", zValidator("query", z.object({ day: daySchema.optional() })), async (c) => {
		const child = await ownedChild(c.var.db, c.var.userId, c.req.param("id")!);
		const settings = childSettingsSchema.safeParse(JSON.parse(child.settingsJson || "{}"));
		return c.json(await studio(c.var.db, c.var.userId, child.id, c.req.valid("query").day ?? today(), settings.data?.gender ?? "neutral"));
	})
	/** Autosave of what's on the stage. Replies with the look as saved, which the device adopts. */
	.put("/current", zValidator("json", z.object({ look: z.unknown(), wornLookId: z.string().nullable().optional() })), async (c) => {
		const db = c.var.db;
		const child = await ownedChild(db, c.var.userId, c.req.param("id")!);
		const { look: input, wornLookId } = c.req.valid("json");
		const look = wearable(input, await unlockedItems(db, child.id), await holidaysOff(db, c.var.userId));
		const worn = wornLookId
			? ((await db.query.roxyLooks.findFirst({ where: and(eq(schema.roxyLooks.id, wornLookId), eq(schema.roxyLooks.childId, child.id)) }))
					?.id ?? null)
			: null;
		const lookJson = JSON.stringify(look);
		await db
			.insert(schema.roxyCurrent)
			.values({ childId: child.id, lookJson, wornLookId: worn })
			.onConflictDoUpdate({ target: schema.roxyCurrent.childId, set: { lookJson, wornLookId: worn, updatedAt: new Date() } });
		return c.json({ ok: true, look, wornLookId: worn });
	})
	/**
	 * Buy an item with tickets, or with stars while a parent lets stars be spent in games. Idempotent: an item already
	 * owned costs nothing again. The unlock row goes in first, then the wallet pays only if it covers it; if it doesn't,
	 * the row comes back out. While games are free nothing is charged and nothing is stored: it's all open already.
	 */
	.post(
		"/unlock",
		zValidator("json", z.object({ itemId: z.string().max(40), pay: z.enum(["tickets", "stars"]).default("tickets") })),
		async (c) => {
			const db = c.var.db;
			const child = await ownedChild(db, c.var.userId, c.req.param("id")!);
			const { itemId, pay } = c.req.valid("json");
			// Clothes and furniture share one set of unlocks; their ids never overlap (a core test checks).
			const item = ITEM.get(itemId) ?? FURNITURE_BY_ID.get(itemId);
			if (!item) throw new HTTPException(404, { message: "No such item" });
			// A holiday's gift is only ever claimed, free, while its window is open (see /claim).
			if ("gift" in item && item.gift) return c.json({ error: "gift" }, 403);
			if (item.holiday && (await holidaysOff(db, c.var.userId)).has(item.holiday))
				throw new HTTPException(403, { message: "Not available" });
			const play = await playRow(db, child.id);
			if (play.free) return c.json({ ok: true, wallet: await walletFor(db, child.id) });
			if (pay === "stars" && !play.stars) return c.json({ error: "stars-off" }, 403);
			if (item.cost > 0) {
				const inserted = await db
					.insert(schema.roxyUnlocks)
					.values({ childId: child.id, itemId: item.id, cost: item.cost })
					.onConflictDoNothing()
					.returning({ itemId: schema.roxyUnlocks.itemId });
				if (inserted.length > 0 && !(await charge(db, child.id, pay, item.cost))) {
					await db.delete(schema.roxyUnlocks).where(and(eq(schema.roxyUnlocks.childId, child.id), eq(schema.roxyUnlocks.itemId, item.id)));
					return c.json({ error: pay, wallet: await walletFor(db, child.id) }, 409);
				}
			}
			return c.json({ ok: true, wallet: await walletFor(db, child.id) });
		},
	)
	/** A holiday's free gift, while its window is open on the family's day (which must be close to the real one). */
	.post("/claim", zValidator("json", z.object({ holidayId: z.enum(HOLIDAYS), day: daySchema })), async (c) => {
		const db = c.var.db;
		const child = await ownedChild(db, c.var.userId, c.req.param("id")!);
		const { holidayId, day } = c.req.valid("json");
		if (Math.abs(daysBetween(today(), day)) > 1) throw new HTTPException(400, { message: "Check the date on this device" });
		if ((await holidaysOff(db, c.var.userId)).has(holidayId)) throw new HTTPException(403, { message: "Not available" });
		if (!activeHolidays(day).some((w) => w.id === holidayId)) throw new HTTPException(403, { message: "That gift isn’t open today" });
		const gift = ITEMS.find((i) => i.holiday === holidayId && i.gift)!;
		await db.insert(schema.roxyUnlocks).values({ childId: child.id, itemId: gift.id, cost: 0 }).onConflictDoNothing();
		return c.json({ ok: true, itemId: gift.id });
	})
	/** Something found around town, worth tickets the first time. Finding it again changes nothing. */
	.post("/find", zValidator("json", z.object({ findId: z.string().max(40) })), async (c) => {
		const child = await ownedChild(c.var.db, c.var.userId, c.req.param("id")!);
		const find = FIND_BY_ID.get(c.req.valid("json").findId);
		if (!find) throw new HTTPException(404, { message: "Nothing like that here" });
		const db = c.var.db;
		const fresh = await db
			.insert(schema.roxyFinds)
			.values({ childId: child.id, findId: find.id })
			.onConflictDoNothing()
			.returning({ findId: schema.roxyFinds.findId });
		// Only the first time pays, so a replay from the device's queue never pays twice.
		if (fresh.length > 0) await earnTickets(db, child.id, FIND_TICKETS);
		return c.json({ ok: true, tickets: fresh.length > 0 ? FIND_TICKETS : 0 });
	})
	/**
	 * Save the home. Furniture that doesn't fit, or is from a holiday the family turned off, is dropped; furniture not yet
	 * unlocked is refused. Replies with the home as saved.
	 */
	.put("/home", zValidator("json", z.object({ home: z.unknown() })), async (c) => {
		const db = c.var.db;
		const child = await ownedChild(db, c.var.userId, c.req.param("id")!);
		const parsed = normalizeHome(c.req.valid("json").home);
		if (!parsed) throw new HTTPException(400, { message: "That room doesn’t fit together" });
		const home = homeWithoutHolidays(parsed, await holidaysOff(db, c.var.userId));
		if (lockedFurnitureIn(home, await unlockedItems(db, child.id)).length > 0)
			throw new HTTPException(403, { message: "Some of those are still locked" });
		const homeJson = JSON.stringify(home);
		await db
			.insert(schema.roxyHomes)
			.values({ childId: child.id, homeJson })
			.onConflictDoUpdate({ target: schema.roxyHomes.childId, set: { homeJson, updatedAt: new Date() } });
		return c.json(home);
	})
	/** Save the sky city, whole: the last device to save wins. Replies with it as saved, without anything this version doesn't know. */
	.put("/world", bodyLimit({ maxSize: 128 * 1024 }), zValidator("json", z.object({ world: z.unknown() })), async (c) => {
		const db = c.var.db;
		const child = await ownedChild(db, c.var.userId, c.req.param("id")!);
		const world = normalizeWorld(c.req.valid("json").world);
		if (!world) throw new HTTPException(400, { message: "That isn’t a sky city" });
		const worldJson = JSON.stringify(world);
		const updatedAt = new Date();
		await db
			.insert(schema.roxyWorlds)
			.values({ childId: child.id, worldJson, updatedAt })
			.onConflictDoUpdate({ target: schema.roxyWorlds.childId, set: { worldJson, updatedAt } });
		return c.json({ world, at: updatedAt.getTime() });
	})
	/** Save the look to the gallery. Every saved look in Jade is one of a kind. */
	.post("/looks", zValidator("json", z.object({ name: z.string().trim().min(1).max(LOOK_NAME_MAX), look: z.unknown() })), async (c) => {
		const db = c.var.db;
		const child = await ownedChild(db, c.var.userId, c.req.param("id")!);
		const { name, look: input } = c.req.valid("json");
		const look = wearable(input, await unlockedItems(db, child.id), await holidaysOff(db, c.var.userId));
		const [{ n } = { n: 0 }] = await db.select({ n: count() }).from(schema.roxyLooks).where(eq(schema.roxyLooks.childId, child.id));
		if (n >= MAX_SAVED_LOOKS) return c.json({ error: "full" }, 409);
		const print = await fingerprint(look);
		const id = newId();
		const lookJson = JSON.stringify(look);
		const inserted = await db
			.insert(schema.roxyLooks)
			.values({ id, childId: child.id, name, lookJson, fingerprint: print })
			.onConflictDoNothing()
			.returning({ id: schema.roxyLooks.id });
		if (inserted.length === 0) {
			const twin = await db.query.roxyLooks.findFirst({ where: eq(schema.roxyLooks.fingerprint, print) });
			return c.json({ error: "taken", mine: twin?.childId === child.id }, 409);
		}
		await db
			.insert(schema.roxyCurrent)
			.values({ childId: child.id, lookJson, wornLookId: id })
			.onConflictDoUpdate({ target: schema.roxyCurrent.childId, set: { lookJson, wornLookId: id, updatedAt: new Date() } });
		return c.json({ id, name, look }, 201);
	})
	/** Rename a saved look, or put it back on the stage. */
	.patch(
		"/looks/:lookId",
		zValidator("json", z.object({ name: z.string().trim().min(1).max(LOOK_NAME_MAX).optional(), wear: z.boolean().optional() })),
		async (c) => {
			const db = c.var.db;
			const child = await ownedChild(db, c.var.userId, c.req.param("id")!);
			const where = and(eq(schema.roxyLooks.id, c.req.param("lookId")), eq(schema.roxyLooks.childId, child.id));
			const row = await db.query.roxyLooks.findFirst({ where });
			if (!row) throw new HTTPException(404, { message: "Look not found" });
			const { name, wear } = c.req.valid("json");
			if (name) await db.update(schema.roxyLooks).set({ name }).where(where);
			if (wear) {
				// The character keeps the name the kid calls them now, whatever it was when this look was saved.
				const current = await db.query.roxyCurrent.findFirst({ where: eq(schema.roxyCurrent.childId, child.id) });
				const { name: _, ...saved } = JSON.parse(row.lookJson) as Look;
				const name = current && (JSON.parse(current.lookJson) as Look).name;
				const lookJson = JSON.stringify(name ? { ...saved, name } : saved);
				await db
					.insert(schema.roxyCurrent)
					.values({ childId: child.id, lookJson, wornLookId: row.id })
					.onConflictDoUpdate({
						target: schema.roxyCurrent.childId,
						set: { lookJson, wornLookId: row.id, updatedAt: new Date() },
					});
			}
			return c.json({ ok: true });
		},
	)
	.delete("/looks/:lookId", async (c) => {
		const db = c.var.db;
		const child = await ownedChild(db, c.var.userId, c.req.param("id")!);
		await db.delete(schema.roxyLooks).where(and(eq(schema.roxyLooks.id, c.req.param("lookId")), eq(schema.roxyLooks.childId, child.id)));
		return c.json({ ok: true });
	});
