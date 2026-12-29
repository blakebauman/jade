import { defineConfig } from "vite";

// Match the shared engine split in Jade's World for the standalone preview.
export default defineConfig({
	build: { rolldownOptions: { output: { codeSplitting: { groups: [{ name: "rapier", test: /@dimforge/ }] } } } },
});
