import { moveActor, starterHome, starterLook, starterWorld, type World } from "@jade/core/roxy";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { roxyQuery, type Studio } from "./roxy.ts";
import { useWorld } from "./world.ts";

const CHILD = "kid-1";
const KEY = `jade.roxyworld.${CHILD}`;
const base = starterWorld();
const moved = moveActor(base, "cafe", "cafe-me", { x: 2, z: 7 });
const kept = () => JSON.parse(localStorage.getItem(KEY) ?? "null") as { world: World; dirty: boolean } | null;

let online = true;
let sent: World[] = [];
function server(reply: (w: World) => Response) {
	sent = [];
	vi.spyOn(globalThis, "fetch").mockImplementation(async (_, init) => {
		const { world } = JSON.parse(String(init?.body)) as { world: World };
		sent.push(world);
		return reply(world);
	});
}
const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function mount(from?: World) {
	const qc = new QueryClient();
	qc.setQueryData(roxyQuery(CHILD).queryKey, { current: starterLook(CHILD), home: starterHome() } as Studio);
	const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: qc }, children);
	return { qc, ...renderHook(() => useWorld(CHILD, from), { wrapper }) };
}
const goOnline = () =>
	act(() => {
		online = true;
		window.dispatchEvent(new Event("online"));
	});

beforeEach(() => {
	const store = new Map<string, string>();
	vi.stubGlobal("localStorage", {
		getItem: (k: string) => store.get(k) ?? null,
		setItem: (k: string, v: string) => void store.set(k, v),
		removeItem: (k: string) => void store.delete(k),
	});
	online = true;
	Object.defineProperty(navigator, "onLine", { configurable: true, get: () => online });
});
afterEach(async () => {
	cleanup();
	await new Promise((r) => setTimeout(r, 0));
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe("the sky city on this device", () => {
	it("keeps a change made offline and sends it when the connection is back", async () => {
		online = false;
		server((w) => json(w));
		const { result, qc } = mount(base);
		act(() => result.current.set(moved));
		expect(kept()).toEqual({ world: moved, dirty: true });
		expect(sent).toHaveLength(0);
		goOnline();
		await waitFor(() => expect(kept()?.dirty).toBe(false));
		expect(sent).toEqual([moved]);
		expect(qc.getQueryData<Studio>(roxyQuery(CHILD).queryKey)?.world).toEqual(moved);
	});

	it("opens on what this device last saved when it's offline, not an older cached copy", () => {
		online = false;
		localStorage.setItem(KEY, JSON.stringify({ world: moved, dirty: false }));
		expect(mount(base).result.current.world).toEqual(moved);
	});

	it("opens on the server's copy when online with nothing unsent", () => {
		localStorage.setItem(KEY, JSON.stringify({ world: base, dirty: false }));
		expect(mount(moved).result.current.world).toEqual(moved);
	});

	it("doesn't send a refused save again, and leaves the room as the kid had it", async () => {
		localStorage.setItem(KEY, JSON.stringify({ world: moved, dirty: true }));
		server(() => json({ error: "no" }, 413));
		const { result } = mount(base);
		await waitFor(() => expect(kept()?.dirty).toBe(false));
		goOnline();
		await new Promise((r) => setTimeout(r, 5));
		expect(sent).toHaveLength(1);
		expect(result.current.world).toEqual(moved);
	});

	it("keeps trying after a hiccup", async () => {
		localStorage.setItem(KEY, JSON.stringify({ world: moved, dirty: true }));
		server(() => (sent.length === 1 ? json({ error: "busy" }, 500) : json(moved)));
		mount(base);
		await waitFor(() => expect(sent).toHaveLength(1));
		expect(kept()?.dirty).toBe(true);
		goOnline();
		await waitFor(() => expect(kept()?.dirty).toBe(false));
	});

	it("starts fresh from damaged storage", () => {
		localStorage.setItem(KEY, "{oops");
		expect(mount().result.current.world).toEqual(base);
	});
});
