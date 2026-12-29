import { finish, type Ride, step } from "./ride.ts";

// One pose per metre. Store time in simulation ticks, positions in centimetres,
// and angles in centiradians so the same samples support both kinds of lookup.
type Pose = [number, number, number, number, number, number?];
export type Run = { seed: number; poses: Pose[] };
export const duration = (run: Run) => run.poses[finish]![0] * step;

export function sample(run: Run, r: Ride) {
	if (r.d < run.poses.length || (r.d >= finish && r.phase !== "finished")) return;
	const pose: Pose = [
		Math.round(r.time / step),
		Math.round(r.offset * 100),
		Math.round((r.air + r.ramp) * 100),
		Math.round(r.lean * 100),
		Math.round((r.spin * Math.PI * 2 + r.whip + r.heading + Math.atan(r.trail.slope(r.d))) * 100),
	];
	// Older runs and ordinary riding both omit front-wheel lift.
	if (r.manual) pose.push(Math.round(r.manual * 100));
	run.poses.push(pose);
}

export function split(run: Run, d: number) {
	d = Math.max(0, Math.min(d, finish));
	const i = Math.min(finish - 1, Math.floor(d));
	const a = run.poses[i]![0],
		b = run.poses[i + 1]![0];
	// The stored tick count includes any crash penalty on this stretch.
	return (a + (b - a) * (d - i)) * step;
}

export function atTime(run: Run, time: number) {
	const tick = time / step;
	let i = 0,
		end = finish;
	while (end - i > 1) {
		const mid = (end + i) >> 1;
		if (run.poses[mid]![0] <= tick) i = mid;
		else end = mid;
	}
	const a = run.poses[i]!,
		b = run.poses[end]!;
	const u = Math.min(1, Math.max(0, (tick - a[0]) / (b[0] - a[0])));
	const mix = (j: 1 | 2 | 3) => (a[j] + (b[j] - a[j]) * u) / 100;
	const turn = (b[4] - a[4]) / 100;
	const yaw = a[4] / 100 + Math.atan2(Math.sin(turn), Math.cos(turn)) * u;
	const manual = ((a[5] ?? 0) * (1 - u) + (b[5] ?? 0) * u) / 100;
	return { manual, d: i + u, offset: mix(1), height: mix(2), lean: mix(3), yaw };
}

function valid(run: Run) {
	return (
		run &&
		Number.isSafeInteger(run.seed) &&
		run.seed > 0 &&
		Array.isArray(run.poses) &&
		run.poses.length === finish + 1 &&
		run.poses.every(
			(p, i) =>
				Array.isArray(p) &&
				(p.length === 5 || (p.length === 6 && p[5] !== undefined && p[5] >= 0 && p[5] <= 100)) &&
				p.every(Number.isSafeInteger) &&
				(i === 0 ? p[0] === 0 : p[0] > run.poses[i - 1]![0]) &&
				Math.abs(p[1]) <= 500 &&
				p[2] >= 0 &&
				p[2] < 2000 &&
				Math.abs(p[3]) <= 100 &&
				Math.abs(p[4]) < 800,
		)
	);
}

// Keep the fastest complete ride on each of the last eight courses.
export class RaceBook {
	runs: Run[] = [];
	private key: string;
	constructor(bestKey: string) {
		this.key = `${bestKey}.pace.v1`;
		try {
			const stored = JSON.parse(localStorage.getItem(this.key) ?? "[]");
			if (Array.isArray(stored)) this.runs = stored.slice(0, 8).filter(valid);
		} catch {}
	}
	find(seed: number) {
		return this.runs.find((r) => r.seed === seed);
	}
	save(run: Run) {
		if (!valid(run)) return;
		const previous = this.find(run.seed);
		const best = previous && duration(previous) <= duration(run) ? previous : run;
		this.runs = [best, ...this.runs.filter((r) => r.seed !== run.seed)].slice(0, 8);
		try {
			localStorage.setItem(this.key, JSON.stringify(this.runs));
		} catch {}
	}
}
