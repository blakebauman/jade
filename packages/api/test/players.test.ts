import { DEFAULT_PLAY } from "@jade/core";
import { describe, expect, it } from "vitest";
import { call, signUp } from "./helpers.ts";

type Player = { id: string; name: string; role: "kid" | "parent"; grade: number | null };

async function family() {
	const cookie = await signUp();
	const json = async <T>(path: string, init: { method?: string; json?: unknown } = {}) =>
		(await (await call(path, { cookie, ...init })).json()) as T;
	const add = (name: string, role?: Player["role"], grade?: number) =>
		json<Player>("/api/children", { method: "POST", json: { name, role, grade } });
	const list = (name: string) =>
		json<{ id: string; childIds: string[] }>("/api/lists", { method: "POST", json: { name, words: [{ word: "cat" }] } });
	return { json, add, list };
}

describe("parents as players", () => {
	it("adds kids unless told otherwise, and lists parents after them", async () => {
		const { json, add } = await family();
		expect(await add("Sam", "parent")).toMatchObject({ role: "parent" });
		expect(await add("Maya")).toMatchObject({ role: "kid" });
		expect((await json<Player[]>("/api/children")).map((p) => p.name)).toEqual(["Maya", "Sam"]);
	});

	it("switches a player without touching the rest of them", async () => {
		const { json, add } = await family();
		const { id } = await add("Sam", "kid", 4);
		const patch = (body: unknown) => json<Player>(`/api/children/${id}`, { method: "PATCH", json: body });
		expect(await patch({ role: "parent" })).toMatchObject({ name: "Sam", role: "parent", grade: 4 });
		// Another change doesn't turn them back into a kid.
		expect(await patch({ name: "Sammy" })).toMatchObject({ name: "Sammy", role: "parent" });
	});

	it("gives a new list to the only kid, never to a parent", async () => {
		const { add, list } = await family();
		await add("Sam", "parent");
		expect((await list("Nobody's yet")).childIds).toEqual([]);
		const maya = await add("Maya");
		expect((await list("Week 1")).childIds).toEqual([maya.id]);
	});

	it("leaves waiting lists for the first kid when a parent is added first", async () => {
		const { json, add, list } = await family();
		const { id } = await list("Week 1");
		const forWho = async () => (await json<{ childIds: string[] }>(`/api/lists/${id}`)).childIds;
		await add("Sam", "parent");
		expect(await forWho()).toEqual([]);
		const maya = await add("Maya");
		expect(await forWho()).toEqual([maya.id]);
	});

	it("keeps games open and free for a parent, and puts the limits back for a kid", async () => {
		const { json, add } = await family();
		const { id } = await add("Sam");
		const play = () => json<{ open: boolean; settings: typeof DEFAULT_PLAY }>(`/api/children/${id}/play`);
		const limits = { ...DEFAULT_PLAY, practiceFirst: true, timeCosts: true };
		await json(`/api/children/${id}/play`, { method: "PUT", json: limits });
		expect(await play()).toMatchObject({ open: false });
		await json(`/api/children/${id}`, { method: "PATCH", json: { role: "parent" } });
		expect(await play()).toMatchObject({ open: true, settings: { free: true, practiceFirst: false, timeCosts: false } });
		await json(`/api/children/${id}`, { method: "PATCH", json: { role: "kid" } });
		expect(await play()).toMatchObject({ open: false, settings: limits });
	});
});
