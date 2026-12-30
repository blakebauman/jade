import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
	testDir: "./e2e",
	workers: 1,
	timeout: 60000,
	use: { baseURL: "http://127.0.0.1:4196", screenshot: "only-on-failure" },
	webServer: { command: "pnpm preview", url: "http://127.0.0.1:4196", reuseExistingServer: !process.env.CI },
	projects: [
		{ name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chromium" } },
		{ name: "phone", use: devices["iPhone 13"] },
	],
});
