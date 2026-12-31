import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
	testDir: "./e2e",
	workers: 1,
	timeout: 60000,
	use: { baseURL: "http://localhost:4198", screenshot: "only-on-failure" },
	webServer: { command: "pnpm preview", url: "http://localhost:4198", reuseExistingServer: !process.env.CI },
	projects: [
		{ name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chromium" } },
		{ name: "phone", use: devices["iPhone 13"] },
	],
});
