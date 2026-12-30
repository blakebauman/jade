import { describe, expect, it } from "vitest";
import { call, fakeAi, signUp } from "./helpers.ts";

const textModel = "@cf/zai-org/glm-5.3";
const photoModel = "@cf/qwen/qwen3.8-27b";
const model = "@cf/meta/llama-4-scout-17b-16e-instruct";
const parts = [
	{ d: "M100 600 Q500 100 900 600 L500 950 Z", layer: 1, height: 25 },
	{ d: "M500 500 L200 600 L500 700 Z", layer: 2, height: 50 },
	{ d: "M500 500 C600 550 700 600 500 700 Z", layer: 3, height: 80 },
];
function completion(value: unknown) {
	return { choices: [{ message: { content: JSON.stringify(value) }, finish_reason: "stop" }] };
}
const options = {
	gateway: { id: "jadesworld", collectLog: false, skipCache: true, requestTimeoutMs: 25000 },
	signal: expect.any(AbortSignal),
};
const request = { method: "POST", json: { prompt: "A paper kite" } };

// JPEG frame header is sufficient for the fake vision binding.
function photo(width: number) {
	return (
		"data:image/jpeg;base64," +
		btoa(String.fromCharCode(255, 216, 255, 224, 0, 4, 0, 0, 255, 192, 0, 11, 8, 0, 1, width >> 8, width & 255, 1, 1, 17, 0, 255, 217))
	);
}

describe("Paperbloom Creator", () => {
	it("enforces each family’s Creator mode before calling AI", async () => {
		const cookie = await signUp();
		const { ai, calls } = fakeAi({ [textModel]: () => completion({ parts }) });
		const change = (bloomCreator: string) => call("/api/parent", { method: "PUT", cookie, json: { bloomCreator } });
		const generate = (image?: string) => call("/api/bloom", { ...request, cookie, json: { prompt: "Kite", image } }, ai);
		const access = () => call("/api/bloom/access", { cookie }, ai);
		expect((await call("/api/bloom/access", {}, ai)).status).toBe(401);
		const initial = await access();
		expect(initial.headers.get("Cache-Control")).toContain("no-store");
		expect(await initial.json()).toEqual({ mode: "photo" });
		expect((await change("invalid")).status).toBe(400);
		expect((await change("local")).ok).toBe(true);
		expect(await (await access()).json()).toEqual({ mode: "local" });
		await call("/api/parent", { method: "PUT", cookie, json: { appearance: "day" } });
		expect((await generate()).status).toBe(403);
		expect((await generate(photo(50))).status).toBe(403);
		expect((await change("text")).ok).toBe(true);
		expect(await (await access()).json()).toEqual({ mode: "text" });
		expect((await generate(photo(50))).status).toBe(403);
		expect(calls).toHaveLength(0);
		expect((await generate()).ok).toBe(true);
		expect(await (await call("/api/parent", { cookie })).json()).toMatchObject({ appearance: "day", bloomCreator: "text" });
		expect(await (await call("/api/parent", { cookie: await signUp() })).json()).toMatchObject({ bloomCreator: "photo" });
	});
	it("requires a parent session and validates before spending Workers AI", async () => {
		const { ai, calls } = fakeAi();
		expect((await call("/api/bloom", request, ai)).status).toBe(401);
		const cookie = await signUp();
		for (const json of [
			{ prompt: "  " },
			{ prompt: "x".repeat(301) },
			{ prompt: "", image: "https://example.com/test.jpg" },
			{ prompt: "", image: photo(769) },
		]) {
			expect((await call("/api/bloom", { ...request, cookie, json }, ai)).status).toBe(400);
		}
		expect(calls).toHaveLength(0);
	});
	it("returns only ordered geometry from a text request", async () => {
		const { ai, calls } = fakeAi({
			[textModel]: () => completion({ parts: [parts[2], parts[0], parts[1]], extra: "discard" }),
		});
		const res = await call("/api/bloom", { ...request, cookie: await signUp() }, ai);
		expect(await res.json()).toEqual({ parts });
		expect(calls).toHaveLength(1);
		expect(calls[0]?.options).toEqual(options);
		expect(calls[0]?.input).toMatchObject({
			response_format: { type: "json_schema", json_schema: { strict: true, schema: { required: ["parts"] } } },
			messages: [{ role: "system" }, { role: "user", content: request.json.prompt }],
		});
	});
	it("passes the photo to the vision binding and accepts structured JSON", async () => {
		const { ai, calls } = fakeAi({ [photoModel]: () => completion({ parts }) });
		const image = photo(768);
		const res = await call("/api/bloom", { ...request, cookie: await signUp(), json: { prompt: "", image } }, ai);
		expect(await res.json()).toEqual({ parts });
		expect(calls[0]?.options).toEqual(options);
		expect(calls[0]?.input).toMatchObject({
			chat_template_kwargs: { enable_thinking: false },
			messages: [{ role: "system" }, { role: "user", content: [{ type: "text" }, { type: "image_url", image_url: { url: image } }] }],
		});
	});
	it("keeps the valid four of five pieces when a curve is incomplete, but rejects markup", async () => {
		const cookie = await signUp();
		const good = [...parts, { d: "M700 200 L800 200 L750 250 Z", layer: 4, height: 100 }];
		const invalid = { d: "M0 0 C10 10 20 Z", layer: 3, height: 80 };
		const { ai, calls } = fakeAi({ [textModel]: () => completion({ parts: [...good, invalid] }) });
		expect(await (await call("/api/bloom", { ...request, cookie }, ai)).json()).toEqual({ parts: good });
		expect(calls).toHaveLength(1);
		for (const bad of [
			{ ...invalid, d: "M0 0 <svg/>Z" },
			{ ...invalid, height: 161 },
			{ ...invalid, layer: 0 },
		]) {
			const provider = fakeAi({ [model]: () => ({ response: { parts: [...good, bad] } }) });
			expect((await call("/api/bloom", { ...request, cookie }, provider.ai)).status).toBe(502);
		}
	});
	it("retries unavailable models or invalid outlines once with Scout", async () => {
		const cookie = await signUp();
		for (const primary of [
			() => completion({ parts: [] }),
			() => {
				throw Error("Unavailable");
			},
		]) {
			const { ai, calls } = fakeAi({ [textModel]: primary, [model]: () => ({ response: { parts } }) });
			expect(await (await call("/api/bloom", { ...request, cookie }, ai)).json()).toEqual({ parts });
			expect(calls[1]?.options).toEqual(options);
			expect(calls.map((c) => c.model)).toEqual([textModel, model]);
		}
	});
	it("does not share a photo with Scout if access changed during the primary call", async () => {
		const cookie = await signUp();
		const { ai, calls } = fakeAi({
			[photoModel]: async () => {
				await call("/api/parent", { method: "PUT", cookie, json: { bloomCreator: "text" } });
				return completion({ parts: [] });
			},
			[model]: () => ({ response: { parts } }),
		});
		const res = await call("/api/bloom", { ...request, cookie, json: { image: photo(50), prompt: "kite" } }, ai);
		expect(res.status).toBe(403);
		expect(calls.map((c) => c.model)).toEqual([photoModel]);
	});
	it("forwards cancellation to the running model and skips fallback and late results", async () => {
		const cookie = await signUp();
		for (const valid of [false, true]) {
			const controller = new AbortController();
			const { ai, calls } = fakeAi({
				[textModel]: () => {
					controller.abort();
					return completion({ parts: valid ? parts : [] });
				},
				[model]: () => ({ response: { parts } }),
			});
			const res = await call("/api/bloom", { ...request, cookie, signal: controller.signal }, ai);
			expect(res.ok).toBe(false);
			expect(calls.map((c) => c.model)).toEqual([textModel]);
			expect(calls[0]?.options).toMatchObject({ signal: { aborted: true } });
		}
	});
	it("uses a separate deadline for Scout after a vision timeout", async () => {
		const { ai, calls } = fakeAi({
			[photoModel]: () => {
				throw new DOMException("Timed out", "TimeoutError");
			},
			[model]: () => ({ response: { parts } }),
		});
		const res = await call("/api/bloom", { ...request, cookie: await signUp(), json: { prompt: "", image: photo(500) } }, ai);
		expect(await res.json()).toEqual({ parts });
		expect(calls.map((call) => call.model)).toEqual([photoModel, model]);
		const signals = calls.map((call) => (call.options as { signal: AbortSignal }).signal);
		expect(signals[0]).not.toBe(signals[1]);
		expect(signals[1]?.aborted).toBe(false);
	});
	it("stops on filtered responses", async () => {
		const { ai, calls } = fakeAi({ [photoModel]: () => ({ choices: [{ message: { content: null }, finish_reason: "content_filter" }] }) });
		expect((await call("/api/bloom", { ...request, cookie: await signUp(), json: { prompt: "kite", image: photo(50) } }, ai)).status).toBe(
			502,
		);
		expect(calls).toHaveLength(1);
	});
	it("rejects malformed geometry, unbounded output, markup, and provider errors", async () => {
		const cookie = await signUp();
		for (const patch of [
			{ height: 161 },
			{ layer: 0 },
			{ d: "M1001 2 L0 0 L1 1Z" },
			{ d: "M100 200 C1 2 3 Z" },
			{ d: 'M0 0"/><script>' },
		]) {
			const { ai } = fakeAi({ [model]: () => ({ response: { parts: [...parts, { ...parts[0], ...patch }] } }) });
			expect((await call("/api/bloom", { ...request, cookie }, ai)).status).toBe(502);
		}
		const { ai } = fakeAi({
			[model]: () => {
				throw new Error("Private details");
			},
		});
		const res = await call("/api/bloom", { ...request, cookie }, ai);
		expect(res.status).toBe(502);
		expect(await res.text()).not.toContain("Private details");
	});
});
