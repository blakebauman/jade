/** Screens that offer a new version: a player's home, "Who's playing?" and the parent area. */
export const showsUpdate = (path: string) => /^\/(profiles|parent(\/.*)?|play\/[^/]+)\/?$/.test(path);

/** A game or a practice round is open. Every screen under `games/` counts, so a new game is covered already. */
export const isPlaying = (path: string) => /^\/play\/[^/]+\/(games|round|math|code)\/[^/]/.test(path);
