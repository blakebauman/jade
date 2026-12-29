import type { ApiBindings } from "./env.ts";

/** Where each release's built files are kept in the AUDIO bucket: app/assets/{name}. `.github/scripts/keep-files.mjs` puts them there. */
const KEPT = "app";

export type SiteBindings = Pick<ApiBindings, "AUDIO"> & {
	/** This version's own built files. */
	ASSETS: Fetcher;
};

/**
 * What's asked for that isn't one of this version's files (those are served before the Worker runs).
 *
 * A built file (`/assets/…`, its contents' hash in its name) belongs to another release: a newer one, while this
 * version is still running somewhere just after a deploy, or an older one, for a page that has been open since. Both
 * come from where releases are kept. Anything else is a screen in the app, so it gets the app's page.
 */
export async function site(request: Request, env: SiteBindings): Promise<Response> {
	if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
	const { pathname, origin } = new URL(request.url);
	if (!pathname.startsWith("/assets/")) return env.ASSETS.fetch(new Request(`${origin}/`, request));

	const file = /^\/assets\/[\w.-]+$/.test(pathname) ? await env.AUDIO.get(KEPT + pathname) : null;
	// Never the app's page: a browser would take it for the script. And never remembered: it may be about to arrive.
	if (!file) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
	const headers = new Headers({
		"Cache-Control": "public, max-age=31536000, immutable",
		ETag: file.httpEtag,
		"X-Content-Type-Options": "nosniff",
	});
	file.writeHttpMetadata(headers);
	if (request.method === "HEAD") await file.body.cancel();
	return new Response(request.method === "HEAD" ? null : file.body, { headers });
}
