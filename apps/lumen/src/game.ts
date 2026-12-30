import { type Goal, goalFor, type Tool } from "./advice.ts";
import { type City, type CityEvent, day, load, newCity, save, sectorOf, stormy } from "./sim/city.ts";
import { CIVIC, type CivicId, KIND, SPEEDS, STEP_HZ, type ZoneId } from "./sim/data.ts";
import { type Ask, borrow, type Done, type Plan, perform, plan, type Spot, sendDrones, spot, undo, whole } from "./sim/plan.ts";
import { refresh, step } from "./sim/rules.ts";
import { Sound } from "./sound.ts";
import { drop, read, readSettings, type Settings, type Shelf, SLOTS, type Slot, write, writeSettings } from "./store.ts";
import type { Pose } from "./view/camera.ts";
import type { Quality } from "./view/quality.ts";
import { CityView, type Lens } from "./view/view.ts";

export type Sheet = "money" | "spire" | "lens" | "menu" | "saves" | "sound" | "picture" | "how" | null;
export type Note = { id: number; text: string; kind: "good" | "bad" | "news"; at?: number; do?: "drones" | "loan" };
export type Report = { type: "rank"; city: string; rank: number; people: number } | { type: "people"; people: number } | { type: "fire" };
export type Tip = { x: number; y: number; text: string; bad: boolean };

const UNDO = 40;
const isCivic = (t: Tool): t is CivicId => t in CIVIC;
const dragged = (t: Tool) => t !== "look" && !isCivic(t);
const say: Partial<Record<CityEvent["t"], [string, Note["kind"]]>> = {
	burnt: ["A building burned down. You can build there again", "bad"],
	powercut: ["Lights are going out. Build more power", "bad"],
	powerback: ["The lights are back on", "good"],
	stormwarn: ["An ion storm is coming in 14 days. Build extra power and Drone hubs", "bad"],
	storm: ["The ion storm is here. Power plants are weak until it passes", "bad"],
	stormover: ["The storm has passed", "good"],
	loanpaid: ["The loan is paid off", "good"],
};

/** Everything between the city and the screen: time, tools, undo, saving and what the player is told. */
export class Game {
	city: City;
	view: CityView | null = null;
	readonly sound = new Sound();
	settings: Settings = readSettings();
	speed = 1;
	tool: Tool = "look";
	turn = 0;
	lens: Lens | null = null;
	sheet: Sheet = null;
	/** The tile a player is looking into, or -1. */
	picked = -1;
	/** A square of land the player tapped that isn't theirs yet, or -1. */
	plot = -1;
	notes: Note[] = [];
	tip: Tip | null = null;
	goal: Goal;
	/** The ring that was just lit, while it's being shown. */
	party = 0;
	ready = false;
	broken = false;
	blocked = false;
	done: Done[] = [];
	stroke: { from: Spot; to: Spot } | null = null;
	hover: Spot | null = null;
	private left = 0;
	private last = 0;
	private raf = 0;
	private told = 0;
	private saved = 0;
	private noteId = 1;
	private listeners = new Set<() => void>();
	private stamp = 0;
	private stop: (() => void)[] = [];
	private partyEnds = 0;
	private reported = 0;
	private wasGoal = "";

	constructor(
		readonly key: string,
		private onReport: (r: Report) => void = () => {},
		seed?: number,
	) {
		const found = load(read(key));
		this.city = found ?? this.fresh(seed);
		this.goal = goalFor(this.city);
		this.sound.setVolumes(this.settings.volumes);
		this.sound.setMuted(this.settings.muted);
		this.nudge();
	}

	private fresh(seed = Math.floor(Math.random() * 1e6)) {
		const c = newCity(seed, crypto.randomUUID());
		refresh(c);
		return c;
	}

	subscribe = (f: () => void) => {
		this.listeners.add(f);
		return () => this.listeners.delete(f);
	};
	snapshot = () => this.stamp;
	tell() {
		this.stamp++;
		for (const f of this.listeners) f();
	}

	// --- Running ------------------------------------------------------------------------------------------------------

	mount(host: HTMLElement) {
		const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
		try {
			this.view = new CityView(
				host,
				this.city,
				() => {
					this.ready = true;
					this.tell();
				},
				calm,
			);
		} catch {
			this.broken = true;
			this.tell();
			return () => {};
		}
		this.view.setQuality(this.settings.quality);
		const pose = this.readPose();
		if (pose) {
			this.view.rig.set(pose.pose);
			this.view.clock = pose.clock;
		} else {
			const upright = host.clientWidth < host.clientHeight;
			// Opens wide on the spire and the bay, then comes in to where the first street starts.
			this.view.rig.set({ x: -7, z: 9, far: upright ? 52 : 40, turn: 3.3, tilt: -0.42 });
			Object.assign(this.view.rig.goal, {
				x: -1.5,
				z: upright ? -4.5 : -2.6,
				far: upright ? 27 : 24,
				turn: upright ? 2.6 : 2.12,
				tilt: -0.24,
			});
		}
		const size = new ResizeObserver(() => this.view?.resize());
		size.observe(host);
		const hide = () => {
			const away = document.visibilityState === "hidden";
			if (away) this.keep();
			this.sound.hush(away || this.blocked);
			this.last = performance.now();
		};
		const bye = () => this.keep();
		document.addEventListener("visibilitychange", hide);
		addEventListener("pagehide", bye);
		this.stop.push(
			() => size.disconnect(),
			() => document.removeEventListener("visibilitychange", hide),
			() => removeEventListener("pagehide", bye),
		);
		this.last = performance.now();
		const loop = (now: number) => {
			this.raf = requestAnimationFrame(loop);
			this.frame(now);
		};
		this.raf = requestAnimationFrame(loop);
		this.syncView();
		return () => {
			cancelAnimationFrame(this.raf);
			for (const f of this.stop.splice(0)) f();
			this.keep();
			this.view?.dispose();
			this.view = null;
			this.sound.dispose();
		};
	}

	get paused() {
		return this.speed === 0 || this.blocked || this.city.over || this.sheet === "menu" || this.sheet === "saves" || this.sheet === "how";
	}

	/** A fixed number of steps for the time that's gone by, so a slow screen plays the same city as a fast one. */
	private frame(now: number) {
		const dt = Math.min(0.5, (now - this.last) / 1000);
		this.last = now;
		const v = this.view;
		if (!v) return;
		if (!this.paused) {
			this.left += dt * STEP_HZ * SPEEDS[this.speed]!;
			let n = Math.min(24, Math.floor(this.left));
			this.left = Math.min(this.left - n, 1);
			while (n-- > 0) step(this.city);
		}
		if (this.city.events.length) this.hear(this.city.events.splice(0));
		v.draw(dt, !this.paused);
		if (this.party && now > this.partyEnds) this.party = 0;
		if (now - this.told > 160) {
			this.told = now;
			this.refreshGoal();
			this.sound.mood({
				night: v.nightness,
				people: this.city.totals.people,
				storm: stormy(this.city),
				fire: this.city.fire.some((f) => f > 0),
			});
			if (this.picked >= 0 && this.city.kind[this.picked] === KIND.empty) this.pick(-1);
			if (this.hover) this.showPlan();
			const best = this.city.totals.people;
			if (best > this.reported * 1.05 + 20) {
				this.reported = best;
				this.onReport({ type: "people", people: best });
			}
			this.tell();
		}
		if (now - this.saved > 15_000) {
			if (this.saved) this.keep();
			this.saved = now;
		}
	}

	private refreshGoal() {
		this.goal = goalFor(this.city);
		if (this.goal.id !== this.wasGoal) this.nudge();
		this.view?.setHints(this.goal.hint ?? []);
	}
	/** The first few steps put the right tool in the player's hand. */
	private nudge() {
		const was = this.wasGoal;
		this.wasGoal = this.goal.id;
		if (this.goal.first && this.goal.tool) this.use(this.goal.tool);
		else if (was && this.tool !== "look" && ["homes", "wind", "works", "shops"].includes(was)) this.use("look");
	}

	private hear(list: CityEvent[]) {
		this.sound.events(list);
		this.view?.showEvents(list);
		for (const e of list) {
			if (e.t === "rank") {
				this.party = e.rank;
				this.partyEnds = performance.now() + 6500;
				this.onReport({ type: "rank", city: this.city.id, rank: e.rank, people: this.city.totals.people });
				this.keep();
				// Somewhere to come back to if it all goes wrong.
				write(`${this.key}.mark`, save(this.city));
			} else if (e.t === "fire" && this.city.safety[e.i]! >= 40 && this.city.fire.reduce((n, f) => n + (f ? 1 : 0), 0) < 3) continue;
			else if (e.t === "fire")
				this.note({
					text: this.city.safety[e.i]! >= 40 ? "A fire! Drones are on their way" : "A building is on fire!",
					kind: "bad",
					at: e.i,
					...(this.city.safety[e.i]! >= 40 ? {} : { do: "drones" }),
				});
			else if (e.t === "debt")
				this.note({ text: "The city is out of money. Fix it within 45 days", kind: "bad", ...(this.city.loanUsed ? {} : { do: "loan" }) });
			else if (e.t === "over") {
				this.sheet = null;
				this.use("look");
				// A lost city stays lost: the next visit starts from the last good save or a new bay.
				drop(this.key);
			} else if (say[e.t]) this.note({ text: say[e.t]![0], kind: say[e.t]![1], at: "i" in e ? e.i : undefined });
			// Hubs see to most fires by themselves. Only the ones the player answered are news.
			if (e.t === "saved" && this.city.safety[e.i]! < 40) {
				this.note({ text: "Fire’s out. Nice work", kind: "good", at: e.i });
				this.onReport({ type: "fire" });
			}
		}
	}

	note(n: Omit<Note, "id">) {
		const id = this.noteId++;
		this.notes = [...this.notes.filter((x) => x.text !== n.text), { ...n, id }].slice(-2);
		setTimeout(() => this.dismiss(id), n.do ? 14_000 : 6_000);
		this.tell();
	}
	dismiss(id: number) {
		if (!this.notes.some((n) => n.id === id)) return;
		this.notes = this.notes.filter((n) => n.id !== id);
		this.tell();
	}

	// --- Tools --------------------------------------------------------------------------------------------------------

	use(t: Tool) {
		this.tool = t;
		this.stroke = null;
		this.tip = null;
		if (t !== "look") {
			this.picked = -1;
			this.plot = -1;
			if (this.sheet) this.sheet = null;
		}
		this.syncView();
		this.showPlan();
		this.tell();
	}
	turnIt() {
		this.turn = (this.turn + 1) % 4;
		this.showPlan();
	}
	setSpeed(s: number) {
		this.speed = s;
		this.sound.play("click");
		this.tell();
	}
	setLens(l: Lens | null) {
		this.lens = l;
		this.view?.setLens(l);
		this.tell();
	}
	open(s: Sheet) {
		this.sheet = this.sheet === s ? null : s;
		if (this.sheet) {
			this.picked = -1;
			this.plot = -1;
			this.view?.setPicked([]);
			if (this.tool !== "look") this.use("look");
		}
		this.sound.play("click");
		this.tell();
	}
	private syncView() {
		this.view?.setPlacing(this.tool !== "look");
		this.view?.setLens(this.lens);
		this.view?.setPicked(this.picked >= 0 ? whole(this.city, this.picked) : []);
	}

	private ask(): Ask | null {
		const t = this.tool;
		if (t === "look") return null;
		if (isCivic(t)) {
			if (!this.hover) return null;
			// The middle of a big building sits under the finger.
			const back = Math.floor((CIVIC[t].size - 1) / 2);
			return { do: "build", type: t, at: { x: this.hover.x - back, y: this.hover.y - back }, turn: this.turn };
		}
		const from = this.stroke?.from ?? this.hover;
		const to = this.stroke?.to ?? this.hover;
		return from && to ? { do: t as "road" | "skyway" | ZoneId | "clear", from, to } : null;
	}

	/** Keeps the preview and its price in step with the pointer. */
	private showPlan(at?: { x: number; y: number }) {
		const ask = this.ask();
		const p: Plan | null = ask && plan(this.city, ask);
		this.view?.preview(ask, p);
		if (!ask || !p) {
			this.tip = null;
			return;
		}
		const where = at ?? this.tip ?? { x: 0, y: 0 };
		this.tip = { x: where.x, y: where.y, bad: !p.ok, text: p.ok ? `$${p.cost.toLocaleString()}` : p.why };
	}

	point(x: number, y: number, touch = false) {
		const t = this.view?.tileAt(x, y) ?? null;
		const same = t && this.hover && t.x === this.hover.x && t.y === this.hover.y;
		this.hover = t;
		if (this.stroke && t) this.stroke.to = t;
		if (same && this.tip) {
			this.tip = { ...this.tip, x, y };
			return this.tell();
		}
		if (this.stroke && dragged(this.tool) && !same) this.sound.play("zone", { rate: 1.15, loud: 0.4 });
		this.showPlan({ x, y: touch ? y - 24 : y });
		this.tell();
	}
	leave() {
		if (this.stroke) return;
		this.hover = null;
		this.showPlan();
		this.tell();
	}
	press(x: number, y: number, touch = false) {
		const t = this.view?.tileAt(x, y);
		if (!t || this.tool === "look" || this.city.over) return;
		this.stroke = { from: t, to: t };
		this.point(x, y, touch);
	}
	/** A second finger landed, or Escape: nothing is built. */
	cancel() {
		this.stroke = null;
		this.hover = null;
		this.showPlan();
		this.tell();
	}
	release(touch = false) {
		const ask = this.stroke && this.ask();
		this.stroke = null;
		if (ask) this.act(ask);
		if (touch) this.hover = null;
		this.showPlan();
		this.tell();
	}

	act(ask: Ask): boolean {
		const { plan: p, done } = perform(this.city, ask);
		if (!done) {
			if (p.why) this.note({ text: p.why, kind: "bad" });
			this.sound.play("error");
			this.view?.rig.jolt(0.12);
			return false;
		}
		this.done.push(done);
		if (this.done.length > UNDO) this.done.shift();
		if (ask.do === "build") {
			this.view?.built(p.good, true);
			this.view?.landed(p.good[0]!, CIVIC[ask.type].size);
			this.sound.play("build");
		} else if (ask.do === "clear") {
			this.view?.cleared(p.good);
			this.sound.play("clear");
		} else if (ask.do === "land") this.sound.play("powerup");
		else {
			if (ask.do === "road" || ask.do === "skyway") this.view?.built(p.good, false);
			this.sound.play(ask.do === "road" || ask.do === "skyway" ? "road" : "zone");
		}
		this.refreshGoal();
		return true;
	}
	undo() {
		const d = this.done.pop();
		if (!d) return;
		undo(this.city, d);
		this.sound.play("undo");
		this.refreshGoal();
		this.pick(-1);
	}

	/** A tap with nothing in hand: look into what's there. */
	tap(x: number, y: number) {
		const v = this.view;
		if (!v) return;
		const i = v.thingAt(x, y);
		const t = v.tileAt(x, y);
		if (i === null || (this.city.kind[i] === KIND.empty && t)) {
			const g = t ? t.y * 64 + t.x : -1;
			if (g >= 0 && this.city.ground[g] && !this.city.land.includes(sectorOf(g))) {
				this.pick(-1);
				this.plot = sectorOf(g);
				this.sheet = null;
				this.sound.play("click");
				return this.tell();
			}
			return this.pick(-1);
		}
		this.pick(i);
	}
	pick(i: number) {
		this.picked = i;
		this.plot = -1;
		if (i >= 0) {
			this.sheet = null;
			this.sound.play("click");
			if (this.city.fire[i] && !this.city.help[i]) this.drones(i);
		}
		this.view?.setPicked(i >= 0 ? whole(this.city, i) : []);
		this.tell();
	}
	buy() {
		if (this.plot >= 0 && this.act({ do: "land", sector: this.plot })) this.plot = -1;
		this.tell();
	}
	drones(i: number) {
		if (sendDrones(this.city, i)) {
			this.sound.play("drone");
			this.notes = this.notes.filter((n) => n.at !== i);
		} else if (this.city.fire[i] && !this.city.help[i]) {
			this.sound.play("error");
			this.note({ text: "Not enough money for drones", kind: "bad" });
		}
		this.tell();
	}
	loan() {
		if (borrow(this.city)) {
			this.sound.play("unlock", { loud: 0.4 });
			this.notes = this.notes.filter((n) => n.do !== "loan");
		}
		this.tell();
	}
	tax(z: ZoneId, n: number) {
		this.city.tax[z] = n;
		this.tell();
	}
	goTo(i: number) {
		const s = spot(i);
		this.view?.rig.look(s.x - 31.5, s.y - 31.5, Math.min(this.view.rig.goal.far, 20));
	}
	followGoal() {
		const g = this.goal;
		this.sound.play("click");
		if (g.lens) this.setLens(g.lens);
		if (g.id === "debt") return this.open("money");
		if (g.tool) this.use(g.tool);
		if (g.hint?.length) this.goTo(g.hint[Math.floor(g.hint.length / 2)]!);
		this.tell();
	}

	// --- Keeping ------------------------------------------------------------------------------------------------------

	private poseKey = () => `${this.key}.view`;
	private readPose(): { pose: Pose; clock: number } | null {
		try {
			const p = JSON.parse(read(this.poseKey()) ?? "null") as { city: string; pose: Pose; clock: number } | null;
			return p && p.city === this.city.id && Number.isFinite(p.pose.far) ? p : null;
		} catch {
			return null;
		}
	}
	keep() {
		if (this.city.over) return;
		write(this.key, save(this.city));
		if (this.view) write(this.poseKey(), JSON.stringify({ city: this.city.id, pose: this.view.rig.goal, clock: this.view.clock }));
	}
	shelf(n: Slot): Shelf | null {
		try {
			return JSON.parse(read(`${this.key}.slot.${n}.about`) ?? "null") as Shelf | null;
		} catch {
			return null;
		}
	}
	saveTo(n: Slot) {
		const about: Shelf = { people: this.city.totals.people, day: day(this.city), rank: this.city.rank, when: Date.now() };
		const ok = write(`${this.key}.slot.${n}`, save(this.city)) && write(`${this.key}.slot.${n}.about`, JSON.stringify(about));
		this.sound.play(ok ? "saved" : "error");
		this.note(ok ? { text: `Saved in slot ${n}`, kind: "good" } : { text: "This device has no room left to save", kind: "bad" });
	}
	loadFrom(n: Slot) {
		const c = load(read(`${this.key}.slot.${n}`));
		if (!c) {
			this.sound.play("error");
			return this.note({ text: "That save couldn’t be opened", kind: "bad" });
		}
		this.begin(c);
		this.note({ text: `Opened slot ${n}`, kind: "good" });
	}
	get newest(): Slot | null {
		return SLOTS.map((n) => [n, this.shelf(n)?.when ?? 0] as const).reduce((a, b) => (b[1] > a[1] ? b : a), [null, 0] as readonly [
			Slot | null,
			number,
		])[0];
	}
	/** The last ring's city, for another go after losing. Null before the first ring. */
	get mark() {
		const c = load(read(`${this.key}.mark`));
		return c && c.id === this.city.id ? c : null;
	}
	startOver(seed?: number) {
		this.begin(this.fresh(seed));
		this.view?.rig.look(-1, -5.5, 27);
	}
	begin(c: City) {
		this.city = c;
		this.done = [];
		this.sheet = null;
		this.picked = this.plot = -1;
		this.notes = [];
		this.party = 0;
		this.speed = 1;
		this.left = 0;
		this.reported = 0;
		this.wasGoal = "";
		this.tool = "look";
		this.view?.setCity(c);
		this.refreshGoal();
		this.syncView();
		this.keep();
		this.tell();
	}

	// --- Settings -----------------------------------------------------------------------------------------------------

	set(s: Partial<Settings>) {
		this.settings = { ...this.settings, ...s };
		writeSettings(this.settings);
		this.sound.setVolumes(this.settings.volumes);
		if (s.muted !== undefined) this.sound.setMuted(s.muted);
		if (s.quality) this.view?.setQuality(s.quality as Quality);
		this.tell();
	}
	block(on: boolean) {
		this.blocked = on;
		this.sound.hush(on);
		if (on) this.keep();
	}
}
