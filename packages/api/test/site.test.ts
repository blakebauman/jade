import { env } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";
import { site } from "../src/site.ts";

const asked: string[] = [];
const ASSETS = {
	fetch: async (r: Request) => {
		asked.push(new URL(r.url).pathname);
		return new Response("<!doctype html>", { headers: { "Content-Type": "text/html" } });
	},
} as unknown as Fetcher;
const get = (path: string, init?: RequestInit) => site(new Request(`https://jade.test${path}`, init), { AUDIO: env.AUDIO, ASSETS });

describe("what isn't one of this version's files", () => {
	beforeEach(async () => {
		asked.length = 0;
		await env.AUDIO.put("app/assets/Woods-a1_B-2.js", "export {}", { httpMetadata: { contentType: "text/javascript" } });
		await env.AUDIO.put("tts/luna/word/secret.mp3", "x");
	});

	it("serves another release's file from where it's kept", async () => {
		const res = await get("/assets/Woods-a1_B-2.js");
		expect(res.status).toBe(200);
		expect(res.headers.get("Content-Type")).toBe("text/javascript");
		expect(res.headers.get("Cache-Control")).toContain("immutable");
		expect(await res.text()).toBe("export {}");
		expect(asked).toEqual([]);
	});

	it("says a file no release had is missing, never the app's page", async () => {
		const res = await get("/assets/Gone-123.js");
		expect(res.status).toBe(404);
		expect(res.headers.get("Cache-Control")).toBe("no-store");
		expect(await res.text()).not.toContain("<");
		expect(asked).toEqual([]);
	});

	it("reaches nothing else in the bucket", async () => {
		for (const path of ["/assets/../tts/luna/word/secret.mp3", "/assets/%2e%2e%2ftts%2fluna%2fword%2fsecret.mp3", "/assets/a/b.js"]) {
			const res = await get(path);
			expect(await res.text()).not.toBe("x");
		}
	});

	it("gives a screen the app's page", async () => {
		const res = await get("/play/abc/games?x=1");
		expect(res.status).toBe(200);
		expect(res.headers.get("Content-Type")).toBe("text/html");
		expect(asked).toEqual(["/"]);
	});

	it("answers HEAD without a body, and nothing but GET and HEAD", async () => {
		const head = await get("/assets/Woods-a1_B-2.js", { method: "HEAD" });
		expect(head.status).toBe(200);
		expect(await head.text()).toBe("");
		expect((await get("/play", { method: "POST" })).status).toBe(405);
	});
});
