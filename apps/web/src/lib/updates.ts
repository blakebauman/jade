import { isUpdateHeld, unlessHeld } from "./updateHold.ts";

/** Longer than a version needs to take over once it's all on the device. */
const TAKES_OVER_MS = 10_000;

/**
 * Finds new versions of the app, and changes to one only when this tab is told to. It follows the browser's own
 * registration: workbox-window stops listening after the first version it didn't ask for, even one that failed.
 */
export class Updates {
	readonly #workers: ServiceWorkerContainer;
	readonly #reload: () => void;
	readonly #listeners = new Set<() => void>();
	#registration: ServiceWorkerRegistration | undefined;
	#ready = false;

	constructor(workers: ServiceWorkerContainer, reload: () => void) {
		this.#workers = workers;
		this.#reload = reload;
	}

	/** Whether a newer version than this page's is on the device, all of it. */
	readonly isReady = () => this.#ready;

	readonly onChange = (cb: () => void) => {
		this.#listeners.add(cb);
		return () => {
			this.#listeners.delete(cb);
		};
	};

	/** Keeps the app on the device, and starts looking for newer versions. */
	async start() {
		let kept = !!this.#workers.controller;
		this.#workers.addEventListener("controllerchange", () => {
			// On the first visit it's this page's own version that took over; after that, one another tab changed to.
			if (kept) this.#offer();
			kept = true;
		});
		await this.#register();
	}

	/** Looks for a newer version now. */
	async look() {
		if (!this.#registration) return this.#register();
		try {
			await this.#registration.update();
		} catch {
			// Offline, most likely. The next look will do.
		}
	}

	/**
	 * Changes to the new version and reloads this tab. False when a tab is busy, even one that became so meanwhile: the
	 * version may have taken over by then, but the page stays as it is and the offer stands.
	 */
	async apply(): Promise<boolean> {
		let reloaded = false;
		await unlessHeld(async () => {
			const waiting = this.#registration?.waiting;
			if (waiting) await this.#takeOver(waiting);
			if (await isUpdateHeld()) return;
			reloaded = true;
			this.#reload();
		});
		return reloaded;
	}

	async #register() {
		try {
			const registration = await this.#workers.register("/sw.js", { scope: "/", updateViaCache: "none" });
			this.#registration = registration;
			registration.addEventListener("updatefound", () => this.#follow(registration.installing));
			if (registration.waiting && this.#workers.controller) this.#offer();
			this.#follow(registration.installing);
		} catch {
			// Offline, or a browser that keeps nothing: the app runs from the network, and the next look tries again.
		}
	}

	#follow(worker: ServiceWorker | null) {
		worker?.addEventListener("statechange", () => {
			if (worker.state === "installed" && this.#workers.controller) this.#offer();
		});
	}

	#takeOver(waiting: ServiceWorker) {
		return new Promise<void>((resolve) => {
			const late = setTimeout(resolve, TAKES_OVER_MS);
			this.#workers.addEventListener(
				"controllerchange",
				() => {
					clearTimeout(late);
					resolve();
				},
				{ once: true },
			);
			waiting.postMessage({ type: "SKIP_WAITING" });
		});
	}

	#offer() {
		this.#ready = true;
		for (const cb of this.#listeners) cb();
	}
}

/** None in dev, which has no service worker, or in a browser that keeps nothing, as in some private windows. */
export const updates =
	import.meta.env.PROD && "serviceWorker" in navigator ? new Updates(navigator.serviceWorker, () => window.location.reload()) : null;
