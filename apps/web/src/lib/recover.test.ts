import { afterEach, describe, expect, it, vi } from "vitest";
import { isLoadError, orReload, reloadNow } from "./recover.ts";

afterEach(() => {
	delete window.jadeReload;
	delete window.jadeFresh;
	sessionStorage.clear();
});

describe("isLoadError", () => {
	it.each([
		"Failed to fetch dynamically imported module: https://x/assets/a.js",
		"error loading dynamically imported module: https://x/assets/a.js",
		"Importing a module script failed.",
		"'text/html' is not a valid JavaScript MIME type.",
		"Unable to preload CSS for /assets/a.css",
	])("knows %s", (message) => expect(isLoadError(new TypeError(message))).toBe(true));

	it("leaves the app's own errors, and lost connections to the API, alone", () => {
		expect(isLoadError(new TypeError("Failed to fetch"))).toBe(false);
		expect(isLoadError(new Error("x is not a function"))).toBe(false);
		expect(isLoadError(undefined)).toBe(false);
	});
});

describe("orReload", () => {
	const missing = () => Promise.reject(new TypeError("Importing a module script failed."));

	it("passes code through", async () => expect(await orReload(Promise.resolve(3))).toBe(3));

	it("keeps waiting while the page is about to load again", async () => {
		window.jadeReload = vi.fn(() => true);
		const settled = vi.fn();
		void orReload(missing()).then(settled, settled);
		await new Promise((r) => setTimeout(r, 20));
		expect(window.jadeReload).toHaveBeenCalledOnce();
		expect(settled).not.toHaveBeenCalled();
	});

	it("fails once there are no tries left", async () => {
		window.jadeReload = () => false;
		await expect(orReload(missing())).rejects.toThrow("module script failed");
	});

	it("never reloads for an error in the code itself", async () => {
		window.jadeReload = vi.fn(() => true);
		await expect(orReload(Promise.reject(new Error("no WebGL")))).rejects.toThrow("no WebGL");
		expect(window.jadeReload).not.toHaveBeenCalled();
	});
});

describe("reloadNow", () => {
	it("starts the count over and loads the page afresh, in a waiting version if there is one", () => {
		sessionStorage.setItem("jade.reloads", "{}");
		window.jadeFresh = vi.fn();
		reloadNow();
		expect(sessionStorage.getItem("jade.reloads")).toBeNull();
		expect(window.jadeFresh).toHaveBeenCalledOnce();
	});
});
