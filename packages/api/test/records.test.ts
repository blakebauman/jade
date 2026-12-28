import type { PlayRecords } from "@jade/core";
import { describe, expect, it } from "vitest";
import { call, signUp } from "./helpers.ts";

type Synced = { mine: PlayRecords; others: PlayRecords };

async function kid() {
	const cookie = await signUp();
	const { id } = (await (await call("/api/children", { method: "POST", cookie, json: { name: "Jade" } })).json()) as { id: string };
	const send = (device: string, records: Record<string, number>, as = cookie) =>
		call(`/api/children/${id}/records`, { method: "POST", cookie: as, json: { device, records } });
	const sync = async (device: string, records: Record<string, number> = {}) => (await (await send(device, records)).json()) as Synced;
	return { cookie, id, send, sync };
}

describe("play records", () => {
	const [laptop, ipad] = [crypto.randomUUID(), crypto.randomUUID()];

	it("keeps each device's own totals, once however often they're sent, and never lowers one", async () => {
		const { sync } = await kid();
		await sync(laptop, { "jelly.rows": 12, "jelly.best": 2_900 });
		await sync(laptop, { "jelly.rows": 12, "jelly.best": 2_900 });
		expect((await sync(laptop, { "jelly.rows": 5 })).mine).toEqual({ "jelly.rows": 12, "jelly.best": 2_900 });
	});

	it("tells a device what the others have done", async () => {
		const { sync } = await kid();
		await sync(laptop, { "jelly.rows": 12, "jelly.best": 2_900 });
		await sync(crypto.randomUUID(), { "jelly.rows": 3, "jelly.best": 4_000 });
		const { mine, others } = await sync(ipad, { "jelly.rows": 8 });
		expect(mine).toEqual({ "jelly.rows": 8 });
		expect(others).toMatchObject({ "jelly.rows": 15, "jelly.best": 4_000, "town.finds": 0, "roxy.items": 0 });
	});

	it("counts what's found around town itself", async () => {
		const { cookie, id, sync } = await kid();
		const { FINDS } = await import("@jade/core/roxy");
		await call(`/api/children/${id}/roxy/find`, { method: "POST", cookie, json: { findId: FINDS[0]!.id } });
		expect((await sync(laptop)).others["town.finds"]).toBe(1);
	});

	it("takes every number at once, only ones it knows, and only from the kid's own family", async () => {
		const { send, sync } = await kid();
		const { RECORD_KEYS } = await import("@jade/core");
		expect(Object.keys((await sync(laptop, Object.fromEntries(RECORD_KEYS.map((k) => [k, 7])))).mine)).toHaveLength(RECORD_KEYS.length);
		expect((await send(laptop, { "town.finds": 15 })).status).toBe(400);
		expect((await send(laptop, { "jelly.rows": -1 })).status).toBe(400);
		expect((await send(laptop, { "jelly.rows": 1 }, await signUp())).status).toBe(404);
	});

	it("keeps the frame and title a kid picked, apart from everything else about them", async () => {
		const { cookie, id } = await kid();
		const patch = (json: object) => call(`/api/children/${id}`, { method: "PATCH", cookie, json });
		expect(await (await patch({ frame: "ocean", title: "explorer" })).json()).toMatchObject({
			name: "Jade",
			frame: "ocean",
			title: "explorer",
		});
		expect(await (await patch({ name: "Ivy" })).json()).toMatchObject({ name: "Ivy", frame: "ocean", title: "explorer" });
		expect(await (await patch({ frame: null })).json()).toMatchObject({ frame: null, title: "explorer" });
		expect((await patch({ frame: "gold" })).status).toBe(400);
	});
});
