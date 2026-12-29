// Keep family content out of Gateway logs and caches even if dashboard defaults change.
// The Workers AI binding authenticates the request. Never attach profile or prompt metadata.
export const AI_OPTIONS = {
	gateway: { id: "jadesworld", collectLog: false, skipCache: true },
} as const;
