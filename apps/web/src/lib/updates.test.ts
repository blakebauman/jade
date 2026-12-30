import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { holdUpdate } from "./updateHold.ts";
import { Updates } from "./updates.ts";

/** The browser's side, as far as `Updates` uses it. */
class FakeWorker extends EventTarget {
	postMessage = vi.fn();
	state = "installing";
	become(state: string) {
		this.state = state;
		this.dispatchEvent(new Event("statechange"));
	}
}
class FakeRegistration extends EventTarget {
	installing: FakeWorker | null = null;
	waiting: FakeWorker | null = null;
	update = vi.fn(async () => {});
	/** A version is found and starts to download. */
	find() {
		const worker = new FakeWorker();
		this.installing = worker;
		this.dispatchEvent(new Event("updatefound"));
		return worker;
	}
	install(worker: FakeWorker) {
		this.installing = null;
		this.waiting = worker;
		worker.become("installed");
	}
}
class FakeContainer extends EventTarget {
	controller: FakeWorker | null = new FakeWorker();
	registration = new FakeRegistration();
	register = vi.fn(async () => this.registration);
	takeOver(worker: FakeWorker) {
		this.registration.waiting = null;
		this.controller = worker;
		this.dispatchEvent(new Event("controllerchange"));
	}
}

type Held = { name: string; mode: "shared" | "exclusive" };
/** Web Locks for one name: shared ones wait for an exclusive one, and `ifAvailable` never waits. */
class FakeLocks {
	held: Held[] = [];
	pending: Held[] = [];
	#waiting: (() => void)[] = [];
	async request(
		name: string,
		options: { mode?: "shared" | "exclusive"; ifAvailable?: boolean },
		run: (lock: Held | null) => Promise<unknown>,
	) {
		const lock: Held = { name, mode: options.mode ?? "exclusive" };
		const free = () => (lock.mode === "shared" ? this.held.every((h) => h.mode === "shared") : this.held.length === 0);
		if (!free()) {
			if (options.ifAvailable) return run(null);
			this.pending.push(lock);
			await new Promise<void>((resolve) => this.#waiting.push(resolve));
			this.pending.splice(this.pending.indexOf(lock), 1);
		}
		this.held.push(lock);
		try {
			return await run(lock);
		} finally {
			this.held.splice(this.held.indexOf(lock), 1);
			for (const next of this.#waiting.splice(0)) next();
		}
	}
	query = async () => ({ held: [...this.held], pending: [...this.pending] });
}

const releases: (() => void)[] = [];
const hold = () => {
	const release = holdUpdate();
	releases.push(release);
	return release;
};
const setLocks = (locks: FakeLocks | undefined) => Object.defineProperty(navigator, "locks", { value: locks, configurable: true });
/** Lets promises already under way settle. */
const settle = async () => {
	for (let i = 0; i < 20; i++) await Promise.resolve();
};

let locks: FakeLocks;
beforeEach(() => {
	locks = new FakeLocks();
	setLocks(locks);
});
afterEach(async () => {
	for (const release of releases.splice(0)) release();
	await settle();
	vi.useRealTimers();
});

async function open(setUp?: (container: FakeContainer) => void) {
	const container = new FakeContainer();
	setUp?.(container);
	const reload = vi.fn();
	const updates = new Updates(container as unknown as ServiceWorkerContainer, reload);
	const changed = vi.fn();
	updates.onChange(changed);
	await updates.start();
	return { container, registration: container.registration, reload, updates, changed };
}

async function openWithUpdate() {
	const app = await open();
	const worker = app.registration.find();
	app.registration.install(worker);
	return { ...app, worker };
}

describe("finding a version", () => {
	it("asks for the service worker past the browser's cache", async () => {
		const { container } = await open();
		expect(container.register).toHaveBeenCalledWith("/sw.js", { scope: "/", updateViaCache: "none" });
	});

	it("offers nothing on the first visit", async () => {
		const { container, registration, updates, reload } = await open((c) => {
			c.controller = null;
		});
		const worker = registration.find();
		registration.install(worker);
		container.takeOver(worker);
		expect(updates.isReady()).toBe(false);
		expect(reload).not.toHaveBeenCalled();
	});

	it("offers a version once it has installed", async () => {
		const { registration, updates, changed } = await open();
		const worker = registration.find();
		expect(updates.isReady()).toBe(false);
		registration.install(worker);
		expect(updates.isReady()).toBe(true);
		expect(changed).toHaveBeenCalled();
	});

	it("offers a version that was already waiting", async () => {
		const { updates, changed } = await open((c) => {
			c.registration.waiting = new FakeWorker();
		});
		expect(updates.isReady()).toBe(true);
		expect(changed).toHaveBeenCalled();
	});

	it("follows a version that was already downloading", async () => {
		const worker = new FakeWorker();
		const { registration, updates } = await open((c) => {
			c.registration.installing = worker;
		});
		registration.install(worker);
		expect(updates.isReady()).toBe(true);
	});

	it("offers the version another tab changed to, without reloading", async () => {
		const { container, updates, reload } = await open();
		container.takeOver(new FakeWorker());
		expect(updates.isReady()).toBe(true);
		expect(reload).not.toHaveBeenCalled();
	});

	it("offers a good version after one that failed to install", async () => {
		const { registration, updates } = await open();
		registration.find().become("redundant");
		expect(updates.isReady()).toBe(false);
		registration.install(registration.find());
		expect(updates.isReady()).toBe(true);
	});

	it("looks again when asked, and offline is no trouble", async () => {
		const { registration, updates } = await open();
		registration.update.mockRejectedValueOnce(new TypeError("offline"));
		await expect(updates.look()).resolves.toBeUndefined();
		expect(registration.update).toHaveBeenCalledOnce();
	});

	it("registers at the next look if it couldn't at first", async () => {
		const { container, updates } = await open((c) => {
			c.register.mockRejectedValueOnce(new TypeError("offline"));
		});
		await updates.look();
		expect(container.register).toHaveBeenCalledTimes(2);
	});
});

describe("changing to it", () => {
	it("reloads once the new version has taken over", async () => {
		const { container, worker, updates, reload } = await openWithUpdate();
		const applied = updates.apply();
		await settle();
		expect(worker.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
		expect(reload).not.toHaveBeenCalled();
		container.takeOver(worker);
		expect(await applied).toBe(true);
		expect(reload).toHaveBeenCalledOnce();
	});

	it("just reloads when another tab already changed to it", async () => {
		const { container, updates, reload } = await open();
		container.takeOver(new FakeWorker());
		expect(await updates.apply()).toBe(true);
		expect(reload).toHaveBeenCalledOnce();
	});

	it("reloads after 10 seconds if the version never takes over", async () => {
		const { updates, reload } = await openWithUpdate();
		vi.useFakeTimers();
		const applied = updates.apply();
		await vi.advanceTimersByTimeAsync(9_900);
		expect(reload).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(200);
		expect(await applied).toBe(true);
		expect(reload).toHaveBeenCalledOnce();
	});
});

describe("holding it back", () => {
	it("doesn't change while this tab is busy, and does after", async () => {
		const { container, worker, updates, reload } = await openWithUpdate();
		const release = hold();
		expect(await updates.apply()).toBe(false);
		expect(worker.postMessage).not.toHaveBeenCalled();
		expect(reload).not.toHaveBeenCalled();
		release();
		await settle();
		const applied = updates.apply();
		await settle();
		container.takeOver(worker);
		expect(await applied).toBe(true);
	});

	it("doesn't change while another tab is busy", async () => {
		const { worker, updates, reload } = await openWithUpdate();
		locks.held.push({ name: "jade-busy", mode: "shared" });
		expect(await updates.apply()).toBe(false);
		expect(worker.postMessage).not.toHaveBeenCalled();
		expect(reload).not.toHaveBeenCalled();
	});

	it("doesn't reload when play starts in this tab as the version takes over", async () => {
		const { container, worker, updates, reload } = await openWithUpdate();
		const applied = updates.apply();
		await settle();
		hold();
		container.takeOver(worker);
		expect(await applied).toBe(false);
		expect(reload).not.toHaveBeenCalled();
		expect(updates.isReady()).toBe(true);
	});

	it("doesn't reload when play starts in another tab as the version takes over", async () => {
		const { container, worker, updates, reload } = await openWithUpdate();
		const applied = updates.apply();
		await settle();
		locks.pending.push({ name: "jade-busy", mode: "shared" });
		container.takeOver(worker);
		expect(await applied).toBe(false);
		expect(reload).not.toHaveBeenCalled();
	});

	it("still holds in this tab without Web Locks", async () => {
		setLocks(undefined);
		const { updates, reload } = await open();
		const release = hold();
		expect(await updates.apply()).toBe(false);
		release();
		expect(await updates.apply()).toBe(true);
		expect(reload).toHaveBeenCalledOnce();
	});
});
