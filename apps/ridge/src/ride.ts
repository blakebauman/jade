import { across, deckLength, dropHalfWidth, dropOffset, groundAt, groundPitch, profile } from "./surface.ts";

export { deckLength };
export function random(seed: number) {
	return () => {
		seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
		return seed / 4294967296;
	};
}
export const biomes = ["Alpine", "Snowline", "Autumn", "Sedona"] as const;
export function biomeFor(seed: number) {
	return biomes[(seed + 2) % biomes.length]!;
}

// Keep the four biome choices in the same group, including the partial
// groups at either end of the four-digit range.
export function biomeSeed(seed: number, biome: (typeof biomes)[number]) {
	const id = seed - biomes.indexOf(biomeFor(seed)) + biomes.indexOf(biome);
	return id < 1 ? id + 4 : id > 9999 ? id - 4 : id;
}

export const deckHeight = (left: number) => 0.03 + 1.06 * clamp(1 - left / deckLength) ** 2;
export const finish = 780;
export const manualTarget = 12;
export const dropBonus = 150;
export const halfWheelbase = 0.605;
export const manualAngle = 0.42;
const steeringResponse = 14;
const steeringForceMax = 34;
const rollingResistance = 5.5;
export const step = 1 / 120;
export type EventName = "gate" | "crash" | "jump" | "land" | "trick" | "finish";
export type Phase = "ready" | "riding" | "paused" | "finished";
export type Control = "left" | "right" | "brake" | "pedal" | "jump" | "trick" | "manual";
export const sections = [
	{ start: 0, name: "Forest flow" },
	{ start: 192, name: "Rock garden" },
	{ start: 390, name: "Jump line" },
	{ start: 630, name: "Final sprint" },
] as const;
export function sectionAt(d: number) {
	return sections.findLast((section) => d >= section.start) ?? sections[0];
}
const clamp = (x: number, min = 0, max = 1) => Math.max(min, Math.min(max, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
export function course(seed: number) {
	const rng = random(seed);
	const biome = biomeFor(seed);
	const name =
		["Eagle", "Ghost", "Timber", "Wolf", "Copper", "Falcon"][seed % 6] +
		" " +
		["Crest", "Falls", "Pass", "Peak", "Valley", "Basin"][Math.floor(seed / 6) % 6];
	const bends = 16 + rng() * 6,
		phase = rng() * 6,
		grade = 0.21 + rng() * 0.07;
	// Linked banked turns carved into the rock garden. Ease the bend in
	// and out over a full approach so the chase camera keeps a clear view.
	const traverse = (d: number) => smooth((d - 186) / 40) * (1 - smooth((d - 315) / 42));
	const x = (d: number) =>
		traverse(d) * 4.7 * Math.sin(d / 11.8 + phase) +
		(Math.sin(d / bends + phase) * 6 + Math.sin(d / 13 + seed) * 3) * (1 - 0.56 * smooth((d - 330) / 100)) +
		2.8 * Math.sin(d / 33 + phase);
	const slope = (d: number) => (x(d + 1) - x(d - 1)) / 2;
	const curve = (d: number) => (slope(d + 2) - slope(d - 2)) / 4;
	const bank = (d: number) => clamp(curve(d) * 29, -1, 1) * smooth(d / 24) * (1 - smooth((d - 354) / 60));
	// Keep the log far enough uphill to land before the first fork.
	const features = (
		[
			[38, "ramp"],
			[94, "log"],
			[180, "rock"],
			[244, "rock"],
			[302, "rock"],
			[369, "ramp"],
			[442, "ramp"],
			[516, "ramp"],
			[586, "ramp"],
			[665, "clear"],
			[730, "clear"],
		] as const
	).map(([at, obstacle], i) => ({
		d: at + Math.floor(7 * rng()),
		x: (rng() > 0.5 ? 1 : -1) * (i >= 9 ? 0.45 : 1 + rng() * 0.95),
		obstacle,
		side: (i >= 2 && i <= 4 ? (i % 2 ? 1 : -1) : rng() > 0.5 ? 1 : -1) * (i >= 5 && i <= 8 ? 0.68 : 1),
	}));
	const base = (d: number) => -d * grade + 1.25 * Math.sin(d / 18 + phase);
	const rollers = [25, 52, 95, 164, 302, 355, 652, 690, 713].map((c) => c + Math.floor(rng() * 4));
	const roller = (d: number) => {
		for (const crest of rollers) {
			const delta = d - crest;
			if (Math.abs(delta) < 9) return 0.41 * (1 + Math.cos((delta * Math.PI) / 9));
		}
		return 0;
	};
	const y = (d: number) => base(d) + roller(d);
	// The first drop lands on the side of the next gate. The sprint mirrors it.
	const side = Math.sign(features[2]!.x);
	const drops = [
		{ d: rollers[3]! - 2, side },
		{ d: rollers[7]! - 2, side: -side },
	];
	return { seed, biome, name, grade, drops, features, rollers, base, x, y, slope, curve, bank };
}
export class Ride {
	trail: ReturnType<typeof course>;
	phase: Phase = "ready";
	keys = new Set<Control>();
	d = 0;
	offset = 0;
	lateral = 0;
	speed = 0;
	time = 0;
	air = 0;
	vy = 0;
	lean = 0;
	squash = 0;
	steering = 0;
	slip = 0;
	drift = 0;
	load = 0;
	pump = 0;
	impact = 0;
	wheelTravel = 0;
	rearTravel = 0;
	private deckLip = 0;
	private queuedSpin = 0;
	private get onDeck() {
		return this.deckLip > this.d && !this.air;
	}
	get jumpNow() {
		const obstacle = this.next;
		if (!obstacle || this.air || obstacle.obstacle === "ramp" || !this.speed) return false;
		const seconds = (obstacle.d + 30 - this.d) / this.speed;
		if (seconds > 0.51) return false;
		// Warn before the tires actually drift into the obstacle. Allow some
		// room for the next bend, but keep the clear passing line quiet.
		const gap = this.offset - obstacle.side * 1.35;
		const drift = this.lateral * Math.min(seconds, 0.3);
		return Math.abs(gap) < 1.9 || Math.abs(gap + drift) < 1.9 + seconds * 1.05;
	}
	get pumpReady() {
		return (
			!this.air && !this.pump && this.trail.rollers.some((c) => c !== this.pumpedAt && this.d >= c - this.speed * 0.43 && this.d < c + 4)
		);
	}
	get rampPitch() {
		return this.onDeck ? ((deckLength - (this.deckLip - this.d)) * 2.12) / deckLength ** 2 : 0;
	}

	crashSide = 1;
	private suspensionRate = 0;
	private liftOff = 0;
	private pumpWindow = 0;
	private pumpedAt = -1;
	get section() {
		return sectionAt(this.d);
	}
	get sectionName() {
		return this.trail.biome === "Sedona" && this.d < 192 ? "Canyon flow" : this.section.name;
	}
	get driving() {
		return this.keys.has("pedal") && !this.keys.has("brake") && !this.air && this.manual < 0.1 && this.load < 0.52;
	}
	get rearRoll() {
		return 1 - (this.keys.has("brake") && !this.air ? this.slip * 0.85 : 0);
	}
	get loose() {
		return this.section.name === "Rock garden";
	}
	get next() {
		return this.trail.features.find(
			(f) => f.obstacle !== "clear" && f.d + 30 > this.d && f.d + 30 - this.d < Math.max(23, this.speed * 1.55),
		);
	}
	get dropApproach() {
		const drop = this.trail.drops.find((f) => f.d > this.d && f.d - this.d < Math.max(19, this.speed * 1.3));
		if (!drop || this.air || this.recovery > 0 || this.next) return undefined;
		const side = drop.side > 0 ? "right" : "left";
		const distance = Math.ceil(drop.d - this.d);
		// Estimate the sideways travel left as steering and momentum decay.
		// Cue only a rider already steering onto the optional line.
		const drift = across((this.lateral + (this.steering * steeringForceMax) / steeringResponse) / rollingResistance);
		const x = across(this.offset) * drop.side;
		// A landing curving away from this side carries the rear tire farther
		// outside. Aim toward the inside of the lip while there's room to coast.
		const bend = drop.side * (this.trail.slope(drop.d) - this.trail.slope(drop.d + this.speed * 0.7));
		const margin = clamp(bend * 2, 0, 0.38) * smooth((drop.d - this.d) / 9);
		const release = this.keys.has(side) && x + drop.side * drift >= dropOffset - 0.25 - margin;
		const aligned = Math.abs(x - dropOffset) <= dropHalfWidth;
		return { side, distance, release, aligned } as const;
	}
	get crest() {
		return this.trail.rollers.find((d) => this.d >= d - 3 && this.d < d + 5);
	}
	get heading() {
		return this.drift - Math.atan(this.trail.slope(this.d) + across(this.lateral) / Math.max(5, this.speed));
	}
	get rearContact() {
		const yaw = this.heading;
		const d = this.d - halfWheelbase * Math.cos(yaw);
		const x = this.trail.x(this.d) + across(this.offset) + halfWheelbase * Math.sin(yaw);
		return { d, x, offset: x - this.trail.x(d) };
	}
	get flightPitch() {
		return Math.atan2(this.liftOff + this.vy * 0.72, Math.max(this.speed, 12));
	}
	get tilt() {
		return groundPitch(this.trail, this.d, across(this.offset));
	}

	score = 0;
	gates = 0;
	tricks = 0;
	private freestylePaid = false;
	manual = 0;
	manualDistance = 0;
	manualPaid = false;
	whip = 0;
	whipReady = false;
	whips = 0;
	manuals = 0;
	falls = 0;
	recovery = 0;
	notice = "";
	showLanding = false;
	ttl = 0;
	spin = 0;
	tricking = false;
	pending = 0;
	emit: (name: EventName) => void;
	constructor(seed: number, emit: (name: EventName) => void) {
		this.trail = course(seed);
		this.emit = emit;
	}
	get total() {
		return this.score + Math.max(0, Math.round((85 - this.time) * 10));
	}
	say(text: string, showLanding = false) {
		this.showLanding = showLanding;
		this.notice = text;
		this.ttl = 1.1;
	}
	clearInput() {
		this.keys.clear();
		this.pumpWindow = this.queuedSpin = 0;
	}
	press(key: Control) {
		if (this.phase !== "riding" || this.recovery > 0 || this.keys.has(key)) return;
		this.keys.add(key);
		if (key === "jump" && !this.air) {
			const boost = this.ramp;
			this.launch(6 + clamp((this.speed - 12) / 11) * 1.2 + boost * 2);
			if (boost > 0.18) this.pending += 75;
		}
		if (key === "pedal" && !this.air) this.pumpWindow = 0.45;
		if (key === "trick" && this.onDeck) this.queuedSpin = 0.2;
		if (key === "trick" && this.air > 0 && !this.tricking) {
			this.tricking = true;
			this.emit("trick");
		}
	}
	get ramp() {
		return this.onDeck ? deckHeight(this.deckLip - this.d) : 0;
	}
	launch(v: number, drop = false) {
		this.speed = Math.max(5, this.speed);
		this.manualDistance = 0;
		this.air = 0.01 + this.ramp;
		this.deckLip = 0;
		// Carry the grade of the approach through takeoff. A single rut or
		// stone under one tire should not pitch the entire flight downhill.
		const x = across(this.offset);
		// A drop ends abruptly. Sample only the approach to its edge.
		const end = drop ? this.d : this.d + 2.5;
		this.liftOff = ((groundAt(this.trail, end, x) - groundAt(this.trail, this.d - 2.5, x)) * this.speed) / (drop ? 2.5 : 5);
		this.vy = v;
		this.emit("jump");
		if (this.queuedSpin > 0) {
			this.tricking = true;
			this.queuedSpin = 0;
			this.emit("trick");
		}
	}
	crash(cause: string) {
		this.falls++;
		this.deckLip = this.queuedSpin = this.pumpWindow = 0;
		this.manual = this.manualDistance = this.whip = 0;
		this.whipReady = false;
		this.crashSide = Math.sign(this.lateral || this.offset || 1);
		this.impact = 1;
		this.slip = this.drift = this.steering = this.load = this.suspensionRate = this.pump = 0;
		this.speed = 0;
		this.air = this.vy = this.spin = this.pending = this.lateral = 0;
		this.tricking = false;
		this.recovery = 1;
		this.time += 2;
		this.say(`${cause} +2s`);
		this.emit("crash");
	}
	tick() {
		if (this.phase !== "riding") return;
		this.ttl -= step;
		this.squash *= 0.95;
		if (this.recovery > 0) {
			this.recovery -= step;
			if (this.recovery < 0.57) this.offset *= 0.91;
			this.lean *= 0.96;
			if (this.recovery <= 0) this.speed = 6;
			return;
		}
		this.time += step;
		const t = this.trail,
			k = this.keys,
			prev = this.d;
		const steer = Number(k.has("right")) - Number(k.has("left"));
		const brake = k.has("brake");
		this.steering += (steer - this.steering) * step * steeringResponse;
		this.pumpWindow -= step;
		this.queuedSpin -= step;
		const prevRamp = this.ramp;
		// Both pedals stay level in a manual. Braking and takeoff settle the front.
		const balancing = k.has("manual") && !this.air && !this.onDeck && !brake && this.speed >= 7;
		this.manual += ((balancing ? 1 : 0) - this.manual) * step * (balancing ? 9 : 16);
		if (this.manual < 0.01) this.manual = 0;
		if (this.manualDistance && !balancing && this.manual < 0.15) {
			if (!this.manualPaid && this.manualDistance >= manualTarget && !this.onDeck && !this.air) {
				this.manualPaid = true;
				this.manuals++;
				this.score += 50;
				this.say("Manual +50", true);
				this.suspensionRate += 3;
			}
			this.manualDistance = 0;
		}
		// Whipping turns the bike under the rider without turning the chase camera.
		const whipping = this.air > 0 && !this.tricking && this.speed >= 7;
		const targetYaw = whipping ? steer * 0.92 : 0;
		this.whip += (targetYaw - this.whip) * step * (targetYaw ? 8 : 16);
		if (Math.abs(this.whip) < 0.005) this.whip = 0;
		if (whipping && Math.abs(this.whip) > 0.68) this.whipReady = true;
		this.pump = Math.max(0, this.pump - step * 2);
		const bed = profile(t, prev);
		const x = across(this.offset);
		const oldHeight = bed.ground(x);
		const onBranch = bed.split > 0.38 && Math.abs(x - bed.alternate) < Math.abs(x - bed.line) && Math.abs(x - bed.alternate) < 0.86;
		const delta = x - (onBranch ? bed.alternate : bed.line);
		const width = onBranch ? bed.half : delta < 0 ? bed.left : bed.right;
		const shoulder = smooth((Math.abs(delta) - width + 0.08) / 0.65);
		const grade = this.tilt;
		const curve = t.curve(prev);
		const berm = t.bank(prev);
		const corner = curve * this.speed ** 2;
		const outside = Math.max(0, -this.offset * berm);
		const grip = (t.biome === "Snowline" ? 0.83 : t.biome === "Autumn" ? 0.92 : 1) * (this.loose ? 0.8 : 1) * (brake ? 0.74 : 1);
		const demand = Math.abs(corner) * 0.056 + Math.abs(this.steering) * 0.42 + (brake ? 0.32 : 0);
		// Braking into a turn breaks rear traction at speed, even on a straight.
		const skid = brake && !this.air ? this.steering * smooth((this.speed - 8) / 11) : 0;
		const slide = Math.max(Math.abs(skid) * 0.7, clamp((demand - grip - 0.08 * outside) * 1.65));
		this.slip += ((this.air ? 0 : slide) - this.slip) * step * 9;
		this.drift += (-skid * this.slip * 0.53 - this.drift) * step * (skid ? 9 : 13);
		if (!this.air) {
			const crest = this.crest;
			if (crest !== undefined && prev >= crest && this.pumpWindow > 0 && this.pumpedAt !== crest && !brake) {
				this.pumpedAt = crest;
				// Reward loading right at the crest. A buffered or late tap still helps.
				const error = 0.45 - this.pumpWindow + (prev - crest) / this.speed;
				const timing = 1 - smooth((error - 0.08) / 0.34);
				this.pump = 0.65 + 0.35 * timing;
				this.speed += 1.8 + 1.4 * timing;
				this.say(timing > 0.95 ? "Perfect pump" : "Pump · Speed up");
			}
			const drive = 3.25 - grade * 11 + Number(k.has("pedal") && !balancing) * 4 + (this.d >= 630 ? 2 : 0);
			const drag =
				Number(brake) * 16 +
				this.speed ** 2 * 0.016 +
				this.slip * 4 +
				shoulder * 4 +
				(Math.abs(this.offset) > 3.5 ? 6 : 0) +
				(this.loose ? 1.2 : 0);
			this.speed = clamp(this.speed + step * (drive - drag), 5, 28);
		}
		this.d += step * this.speed;
		if (balancing && this.manual >= 0.75) this.manualDistance += this.d - prev;
		// Look into the bend before the wheels reach it, then settle under load.
		const entry = this.air ? corner : t.curve(prev + this.speed * 0.18) * this.speed ** 2;
		const leanTarget = clamp((corner * 0.58 + entry * 0.42) * 0.027 + this.steering * 0.46 + berm * 0.14, -0.77, 0.77);
		this.lean += (leanTarget - this.lean) * step * (this.air ? 3 : 8);
		// On a bank the surface redirects the rider. Overloaded tires drift out.
		const steeringForce = this.steering * (this.air ? 9 : (1 - 0.26 * this.manual) * steeringForceMax * (1 - this.slip * 0.38));
		const resistance = this.air ? 2.9 : rollingResistance - this.slip * 2.1;
		const outward = (corner * (0.52 + 0.29 * this.slip)) / (1 + outside * 0.65);
		// A light return toward the packed tread only near its edges. Never
		// steer against the player or redirect a jump in midair.
		const assist =
			this.air || steer || this.onDeck
				? 0
				: -Math.sign(delta) * 12 * smooth((Math.abs(delta) / width - 0.5) / 0.8) * (1 - Math.abs(this.steering));
		this.lateral += step * (steeringForce + assist - this.lateral * resistance - outward);
		this.offset += step * this.lateral;
		if (Math.abs(this.offset) > 4.45) return this.crash("Off trail");
		const nextX = across(this.offset);
		const height = groundAt(t, this.d, nextX);
		if (this.air) {
			// Integrate against gravity in world space, independent of the ground underneath.
			this.vy -= step * 17;
			this.air += step * (this.vy + this.liftOff) + oldHeight - height;
			if (this.tricking) this.spin = Math.min(1, this.spin + step / 0.58);
			if (this.air <= 0) {
				this.air = 0;
				const closingSpeed = this.tilt * this.speed - this.vy - this.liftOff;
				this.impact = clamp(closingSpeed / 10, 0.2, 1);
				this.vy = 0;
				this.suspensionRate = 25 * this.impact;
				this.squash = 1;
				this.speed *= 1 - Math.max(0, this.impact - 0.72) * 0.23;
				if (this.tricking && this.spin < 0.96) return this.crash("Late spin");
				const cleanWhip = this.whipReady && !this.tricking && Math.abs(this.whip) < 0.2;
				if (this.whipReady && !this.tricking && !cleanWhip) {
					this.speed *= 1 - 0.14 * Math.abs(this.whip);
					this.slip = Math.max(this.slip, Math.abs(this.whip) * 0.8);
					if (!this.pending) this.say("Sideways landing", true);
				}
				this.whipReady = false;
				const name = this.tricking ? "360" : cleanWhip ? "Whip" : this.pending === dropBonus ? "Rock drop" : "Clean air";
				if (this.tricking || cleanWhip) {
					// One freestyle bonus per section. Tricks over features always count.
					if (this.pending || !this.freestylePaid) {
						if (!this.pending) this.freestylePaid = true;
						this.pending += this.tricking ? 250 : 100;
					} else this.say(`${name} · Next bonus after gate`);
					if (this.tricking) this.tricks++;
					else this.whips++;
				}
				if (this.pending) {
					this.score += this.pending;
					this.say(`${name} +${this.pending}`, this.pending === dropBonus || cleanWhip);
				}
				this.tricking = false;
				this.spin = this.pending = 0;
				this.emit("land");
			}
		}
		const curvature = (groundPitch(t, this.d + 1, nextX) - groundPitch(t, this.d - 1, nextX)) * 0.5;
		const compression = this.air
			? 0
			: clamp(0.085 + Math.abs(this.lean) * 0.18 + curvature * this.speed ** 2 * 0.021 + this.pump * 0.45 + (brake ? 0.12 : 0), 0, 0.85);
		this.suspensionRate += step * ((compression - this.load) * 370 - this.suspensionRate * 27);
		this.load = clamp(this.load + step * this.suspensionRate);
		const roll = Math.hypot(
			this.d - prev,
			t.x(this.d) - t.x(prev) + nextX - x,
			this.air ? 0 : height - oldHeight + Math.max(0, this.ramp - prevRamp),
		);
		this.wheelTravel += roll;
		this.rearTravel += roll * this.rearRoll;
		for (const f of t.features) {
			if (prev < f.d && this.d >= f.d) {
				this.freestylePaid = this.manualPaid = false;
				if (Math.abs(this.offset - f.x) < 1.65) {
					this.score += 100;
					this.gates++;
					this.say("Gate +100");
					this.emit("gate");
				} else this.say("Gate missed");
			}
			const lip = f.d + 30;
			const aligned = Math.abs(this.offset - f.side * 1.35) < 1.9;
			if (f.obstacle === "ramp") {
				// Enter through the leading edge. Riding off the side continues in flight.
				if (!this.air && aligned && prev < lip - deckLength && this.d >= lip - deckLength) this.deckLip = lip;
				if (this.deckLip === lip) {
					if (this.d >= lip) {
						this.launch(4.2 + this.speed * 0.24);
						this.air = deckHeight(0);
						this.pending += 75;
					} else if (!aligned) this.launch(this.rampPitch * this.speed);
				}
			} else if (f.obstacle !== "clear" && prev < lip && this.d >= lip && aligned) {
				if (this.air < (f.obstacle === "rock" ? 0.67 : 0.55)) return this.crash(f.obstacle === "rock" ? "Rock hit" : "Log hit");
				this.pending += 100;
			}
		}
		const drop = bed.drop;
		if (drop && prev < drop.d && this.d >= drop.d && !this.air && Math.abs(nextX - bed.alternate) <= bed.half) {
			this.launch(2.8, true);
			this.pending += dropBonus;
		}
		if (this.d >= finish) {
			this.d = finish;
			this.phase = "finished";
			this.emit("finish");
		}
	}
}
