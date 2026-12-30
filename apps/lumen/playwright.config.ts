import { defineConfig, devices } from "@playwright/test";

const phone = { ...devices["iPhone 13"], defaultBrowserType: undefined, browserName: "chromium", channel: "chromium" } as const;
export default defineConfig({
	testDir: "./e2e",
	workers: 1,
	timeout: 90_000,
	grepInvert: /@safari/,
	use: { baseURL: "http://127.0.0.1:4197", screenshot: "only-on-failure" },
	webServer: { command: "pnpm preview", url: "http://127.0.0.1:4197", reuseExistingServer: !process.env.CI },
	projects: [
		{ name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chromium", viewport: { width: 1440, height: 900 } } },
		// Real finger events need Chromium's own protocol. Safari's engine opens the game and draws it.
		{ name: "phone", use: { ...phone, viewport: { width: 390, height: 780 } } },
		{ name: "phone-side", use: { ...phone, viewport: { width: 844, height: 390 } } },
		{ name: "safari", use: { ...devices["iPhone 13"] }, grep: /@safari/, grepInvert: /^$/ },
	],
});
