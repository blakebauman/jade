import { defineConfig } from "drizzle-kit";

// Generates SQL into ./migrations; cf applies them (`pnpm db:migrate:local` / `db:migrate:remote`).
// The root package.json's scripts pass this folder with `--dir`.
export default defineConfig({
	dialect: "sqlite",
	schema: "./src/schema.ts",
	out: "./migrations",
});
