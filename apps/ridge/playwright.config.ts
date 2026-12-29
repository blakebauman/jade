import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:4192";
export default defineConfig({
	testDir: "e2e",
	timeout: 90000,
	expect: { timeout: 15000 },
	workers: 1,
	use: { baseURL },
	webServer: { command: "pnpm preview", url: baseURL },
	projects: [
		{ name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chromium", viewport: { width: 1366, height: 820 } } },
		{ name: "tablet", use: devices["iPad Pro 11"] },
		{ name: "phone", use: devices["iPhone 15"] },
	],
});
