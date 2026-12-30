import { zValidator } from "@hono/zod-validator";
import {
	BADGES,
	buildReviewRound,
	childInputSchema,
	childPatchSchema,
	childSettingsSchema,
	DEFAULT_SETTINGS,
	normalizeWord,
} from "@jade/core";
import { CODE_SKILLS } from "@jade/core/code";
import { MATH_SKILLS } from "@jade/core/math";
import { type Db, schema } from "@jade/db";
import { and, asc, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../env.ts";
import { newId } from "../lib/ids.ts";
import { getSkillLevels } from "../lib/math.ts";
import { ownedChild } from "../lib/owned.ts";
import { keepWhatsUsed, playRow } from "../lib/play.ts";

function present(row: typeof schema.children.$inferSelect) {
	const parsed = childSettingsSchema.safeParse(JSON.parse(row.settingsJson || "{}"));
	return {
		id: row.id,
		name: row.name,
		role: row.role,
		avatar: row.avatar,
		frame: row.frame,
		title: row.title,
		grade: row.grade,
		settings: parsed.success ? parsed.data : DEFAULT_SETTINGS,
	};
}

/**
 * The latest distinct wrong first tries at each word, at most three a word. Words come from `troubleOf`, at most 15,
 * inside D1's 100.
 */
async function misspellings(db: Db, childId: string, words: string[]) {
	const out = new Map<string, string[]>();
	if (words.length === 0) return out;
	const rows = await db
		.select({ word: schema.attempts.word, typed: schema.attempts.typed })
		.from(schema.attempts)
		.innerJoin(schema.practiceSessions, eq(schema.attempts.sessionId, schema.practiceSessions.id))
		.where(and(eq(schema.practiceSessions.childId, childId), inArray(schema.attempts.word, words)))
		.orderBy(desc(schema.practiceSessions.startedAt))
		.limit(500);
	for (const r of rows) {
		const typed = normalizeWord(r.typed);
		const seen = out.get(r.word) ?? [];
		if (!typed || typed === r.word || seen.includes(typed) || seen.length >= 3) continue;
		out.set(r.word, [...seen, typed]);
	}
	return out;
}

/** The latest distinct first-run programs that didn't solve each puzzle kind, at most three a kind. */
async function firstRuns(db: Db, childId: string, keys: string[]) {
	const out = new Map<string, string[]>();
	if (keys.length === 0) return out;
	const rows = await db
		.select({ word: schema.attempts.word, typed: schema.attempts.typed })
		.from(schema.attempts)
		.innerJoin(schema.practiceSessions, eq(schema.attempts.sessionId, schema.practiceSessions.id))
		.where(
			and(
				eq(schema.practiceSessions.childId, childId),
				inArray(schema.attempts.word, keys),
				sql`(${schema.attempts.correct} = 0 or ${schema.attempts.tries} > 1)`,
			),
		)
		.orderBy(desc(schema.practiceSessions.startedAt))
		.limit(200);
	for (const r of rows) {
		const seen = out.get(r.word) ?? [];
		if (!r.typed.trim() || seen.includes(r.typed) || seen.length >= 3) continue;
		out.set(r.word, [...seen, r.typed]);
	}
	return out;
}

export const childrenRoutes = new Hono<AppEnv>()
	.get("/", async (c) => {
		const rows = await c.var.db.query.children.findMany({
			where: eq(schema.children.parentId, c.var.userId),
			// Kids, then parents ("kid" sorts before "parent"), each in the order they were added.
			orderBy: [asc(schema.children.role), asc(schema.children.createdAt)],
		});
		return c.json(rows.map(present));
	})
	.post("/", zValidator("json", childInputSchema), async (c) => {
		const input = c.req.valid("json");
		const id = newId();
		const settings = childSettingsSchema.parse({ ...input.settings });
		await c.var.db.batch([
			c.var.db.insert(schema.children).values({
				id,
				parentId: c.var.userId,
				name: input.name,
				role: input.role,
				avatar: input.avatar,
				grade: input.grade,
				settingsJson: JSON.stringify(settings),
			}),
			c.var.db.insert(schema.childStats).values({ childId: id }),
			// A family's first kid takes the lists made before there was anyone to give them to. Later kids start with none:
			// a list is only ever for the kids it was given to. A parent never takes them.
			c.var.db.insert(schema.listChildren).select(
				sql`select ${schema.wordLists.id}, ${id} from ${schema.wordLists}
					where ${schema.wordLists.ownerId} = ${c.var.userId} and ${input.role} = 'kid'
						and not exists (select 1 from ${schema.listChildren} where ${schema.listChildren.listId} = ${schema.wordLists.id})
						and (select count(*) from ${schema.children} where ${schema.children.parentId} = ${c.var.userId} and ${schema.children.role} = 'kid') = 1`,
			),
		]);
		return c.json(present((await ownedChild(c.var.db, c.var.userId, id))!), 201);
	})
	.patch("/:id", zValidator("json", childPatchSchema), async (c) => {
		const child = await ownedChild(c.var.db, c.var.userId, c.req.param("id"));
		const input = c.req.valid("json");
		const settings = input.settings ? childSettingsSchema.parse({ ...present(child).settings, ...input.settings }) : undefined;
		await c.var.db
			.update(schema.children)
			.set({
				name: input.name,
				role: input.role,
				avatar: input.avatar,
				frame: input.frame,
				title: input.title,
				grade: input.grade,
				settingsJson: settings ? JSON.stringify(settings) : undefined,
			})
			.where(eq(schema.children.id, child.id));
		// A parent's games are free. As a kid again they aren't, so what they're using becomes theirs, as when Free is turned off.
		if (child.role === "parent" && input.role === "kid" && !(await playRow(c.var.db, child.id)).free)
			await keepWhatsUsed(c.var.db, child.id);
		return c.json(present(await ownedChild(c.var.db, c.var.userId, child.id)));
	})
	.delete("/:id", async (c) => {
		const child = await ownedChild(c.var.db, c.var.userId, c.req.param("id"));
		await c.var.db.delete(schema.children).where(eq(schema.children.id, child.id));
		return c.body(null, 204);
	})
	/**
	 * Parent override for a math or code skill's adaptive level (e.g. start a confident kid at level 3). Setting a code
	 * unit's level also opens it, whatever the unit before it is at.
	 */
	.put(
		"/:id/math-level",
		zValidator("json", z.object({ skill: z.enum([...MATH_SKILLS, ...CODE_SKILLS]), level: z.number().int().min(1).max(5) })),
		async (c) => {
			const child = await ownedChild(c.var.db, c.var.userId, c.req.param("id"));
			const { skill, level } = c.req.valid("json");
			await c.var.db
				.insert(schema.skillLevels)
				.values({ childId: child.id, skill, level })
				.onConflictDoUpdate({ target: [schema.skillLevels.childId, schema.skillLevels.skill], set: { level, updatedAt: new Date() } });
			return c.json(await getSkillLevels(c.var.db, child.id));
		},
	)
	.get("/:id/progress", async (c) => {
		const child = await ownedChild(c.var.db, c.var.userId, c.req.param("id"));
		const now = Date.now();
		const [stats, allProgress, recent, levels] = await Promise.all([
			c.var.db.query.childStats.findFirst({ where: eq(schema.childStats.childId, child.id) }),
			c.var.db.query.wordProgress.findMany({ where: eq(schema.wordProgress.childId, child.id) }),
			c.var.db.query.practiceSessions.findMany({
				where: and(eq(schema.practiceSessions.childId, child.id), gt(schema.practiceSessions.total, 0)),
				orderBy: desc(schema.practiceSessions.startedAt),
				limit: 20,
			}),
			getSkillLevels(c.var.db, child.id),
		]);
		// Progress rows hold spelling words, math facts (`m:` keys) and code puzzles (`c:` keys); keep the subjects apart.
		const progress = allProgress.filter((p) => !p.word.startsWith("m:") && !p.word.startsWith("c:"));
		const facts = allProgress.filter((p) => p.word.startsWith("m:"));
		const puzzles = allProgress.filter((p) => p.word.startsWith("c:"));
		const codeSet = new Set<string>(CODE_SKILLS);
		const troubleOf = (rows: typeof allProgress) =>
			rows
				.filter((p) => p.misses > 0)
				.sort((a, b) => b.misses - a.misses || a.box - b.box)
				.slice(0, 15)
				.map((p) => ({ word: p.word, misses: p.misses, box: p.box }));
		const trouble = troubleOf(progress);
		const codeTrouble = troubleOf(puzzles);
		const [misspelt, programs] = await Promise.all([
			misspellings(
				c.var.db,
				child.id,
				trouble.map((t) => t.word),
			),
			firstRuns(
				c.var.db,
				child.id,
				codeTrouble.map((t) => t.word),
			),
		]);
		const earned = new Set<string>(JSON.parse(stats?.badgesJson ?? "[]"));
		return c.json({
			child: present(child),
			stats: {
				currentStreak: stats?.currentStreak ?? 0,
				bestStreak: stats?.bestStreak ?? 0,
				lastDay: stats?.lastDay ?? null,
				totalStars: stats?.totalStars ?? 0,
				starsSpent: stats?.starsSpent ?? 0,
				wordsSpelled: stats?.wordsSpelled ?? 0,
			},
			badges: BADGES.map(({ id, label, icon }) => ({ id, label, icon, earned: earned.has(id) })),
			// Spelling (top-level for compatibility with the spelling screens).
			reviewDue: buildReviewRound(progress, now, 20),
			mastered: progress.filter((p) => p.box >= 4).length,
			/** Leitner box per practiced word, for the five-pip mastery ramp. */
			boxes: Object.fromEntries(progress.map((p) => [p.word, p.box])),
			/** With up to three ways each was spelled wrong, most recent first, so a parent can see what trips them up. */
			trouble: trouble.map((t) => ({ ...t, misspelt: misspelt.get(t.word) ?? [] })),
			math: {
				/** Adaptive level (1–5) per skill; skills never practiced are absent (level 1). */
				levels,
				factsDue: buildReviewRound(facts, now, 20),
				factsMastered: facts.filter((p) => p.box >= 4).length,
				/** Leitner box per fact key (`m:mul:7x8`), for the times-table grid. */
				factBoxes: Object.fromEntries(facts.map((p) => [p.word, p.box])),
				trouble: troubleOf(facts),
			},
			code: {
				/** Adaptive level (1–5) per unit; units never played are absent (level 1). */
				levels: Object.fromEntries(Object.entries(levels).filter(([k]) => codeSet.has(k))),
				due: buildReviewRound(puzzles, now, 20),
				/** Puzzle kinds (`c:loops:square.3`) at Leitner box 4 or more. */
				mastered: puzzles.filter((p) => p.box >= 4).length,
				/** With the kid's last three programs that didn't work on the first run, newest first. */
				trouble: codeTrouble.map((t) => ({ ...t, programs: programs.get(t.word) ?? [] })),
			},
			recent,
		});
	});
