import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { UserConfig } from "@commitlint/types";

// Commit format: type(scope): summary. The scope is required and must name a workspace package, taken from its
// package.json name without the `@jade/` prefix, so the list follows the workspace without edits here.
const GROUPS = ["apps", "packages"];

// Changes that belong to no single package.
const EXTRA_SCOPES = ["repo", "ci", "deps", "release", "claude"];

function workspaceScopes(): string[] {
	const scopes: string[] = [];
	for (const group of GROUPS) {
		for (const dir of readdirSync(group, { withFileTypes: true })) {
			if (!dir.isDirectory()) continue;
			try {
				const { name } = JSON.parse(readFileSync(join(group, dir.name, "package.json"), "utf8"));
				if (typeof name === "string") scopes.push(name.replace(/^@jade\//, ""));
			} catch {
				// Not a package (no package.json), such as a folder left behind by another branch.
			}
		}
	}
	return scopes;
}

const config: UserConfig = {
	extends: ["@commitlint/config-conventional"],
	rules: {
		"scope-empty": [2, "never"],
		"scope-enum": [2, "always", [...workspaceScopes(), ...EXTRA_SCOPES].sort()],
	},
};

export default config;
