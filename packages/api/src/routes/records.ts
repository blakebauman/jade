import { zValidator } from "@hono/zod-validator";
import { addRecords, type PlayRecords, RECORD_KEYS, type RecordKey } from "@jade/core";
import { schema } from "@jade/db";
import { count, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../env.ts";
import { ownedChild } from "../lib/owned.ts";

/** D1 takes 100 bound values a statement, and a row is 4. */
const ROWS = 20;

const syncSchema = z.object({
	device: z.uuid(),
	records: z.partialRecord(z.enum(RECORD_KEYS), z.number().int().min(0).max(1e12)),
});

/**
 * A kid's numbers from the games, for their profile and trophies. Mounted at /api/children/:id/records. A device sends
 * its own running totals and gets back what the account holds for it (`mine`, should its storage have been cleared) and
 * everything else (`others`): other devices' numbers, and what the server counts itself.
 */
export const recordRoutes = new Hono<AppEnv>().post("/", zValidator("json", syncSchema), async (c) => {
	const db = c.var.db;
	const child = await ownedChild(db, c.var.userId, c.req.param("id")!);
	const { device, records } = c.req.valid("json");
	const t = schema.playRecords;
	const rows = (Object.entries(records) as [RecordKey, number][])
		.filter(([, value]) => value > 0)
		.map(([key, value]) => ({ childId: child.id, device, key, value }));
	for (let i = 0; i < rows.length; i += ROWS)
		await db
			.insert(t)
			.values(rows.slice(i, i + ROWS))
			.onConflictDoUpdate({ target: [t.childId, t.device, t.key], set: { value: sql`max(${t.value}, excluded.value)` } });

	const [all, [finds], [items]] = await Promise.all([
		db.select().from(t).where(eq(t.childId, child.id)),
		db.select({ n: count() }).from(schema.roxyFinds).where(eq(schema.roxyFinds.childId, child.id)),
		db.select({ n: count() }).from(schema.roxyUnlocks).where(eq(schema.roxyUnlocks.childId, child.id)),
	]);
	let mine: PlayRecords = {};
	let others: PlayRecords = { "town.finds": finds?.n ?? 0, "roxy.items": items?.n ?? 0 };
	for (const r of all) {
		const one = { [r.key]: r.value } as PlayRecords;
		if (r.device === device) mine = addRecords(mine, one);
		else others = addRecords(others, one);
	}
	return c.json({ mine, others });
});
