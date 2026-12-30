/**
 * Getting past a file that didn't arrive. For a minute or so after a release, some of Cloudflare's servers don't have
 * the new files yet. The Worker gets them from where releases are kept, but if that fails too, so does an `import()`. Loading the page again shortly
 * after puts it right. `jadeReload` (in index.html, so it works even when the app's own script is what failed) does
 * that a few times, further apart each time, then says no. Each time it changes to a version that waits (`jadeFresh`), so
 * a release that can't start is still put right by the next one, without the "Update now" bar.
 */

declare global {
	interface Window {
		/** Loads the page again in a moment. False when it has tried enough, is offline, or can't keep count. */
		jadeReload?: () => boolean;
		/** Loads the page again, or `to`, in the version that waits if there is one. */
		jadeFresh?: (to?: string) => void;
	}
}

/** Whether an error means a script or stylesheet didn't load, as each browser (and Vite) words it. */
export function isLoadError(error: unknown) {
	const message = error instanceof Error ? error.message : "";
	return /dynamically imported module|importing a module script failed|not a valid javascript mime type|unable to preload css/i.test(
		message,
	);
}

/**
 * A screen's code, or the page again if it didn't load: the promise then never settles, so the screen keeps showing
 * that it's loading. Only for code a screen needs before play starts, since a reload loses whatever isn't saved.
 */
export function orReload<T>(code: Promise<T>): Promise<T> {
	return code.catch((error: unknown) => {
		if (isLoadError(error) && window.jadeReload?.()) return new Promise<T>(() => {});
		throw error;
	});
}

/** Someone asked to try again: start the count over. */
export function reloadNow() {
	try {
		sessionStorage.removeItem("jade.reloads");
	} catch {}
	if (window.jadeFresh) window.jadeFresh();
	else window.location.reload();
}
