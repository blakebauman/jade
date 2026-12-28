import { freshPet, needs, slots } from "./pet";

export const colours = ["#ff79bb", "#ad80ff", "#51caff", "#52e1bb", "#ffdf61", "#ff966f"];
export const initial = { ...freshPet, step: 0, progress: 0, colour: "#fff5ff", glitter: 0, topping: 0, spin: 0 };
export type Recipe = typeof initial;
export function snapshot(s: Recipe): Recipe {
	const { step, progress, colour, glitter, topping, spin, skin, clothes, hat, glasses, arms, legs, feed, wash, sleep, play } = s;
	return {
		step,
		progress,
		colour,
		glitter,
		topping,
		spin,
		skin,
		clothes,
		hat,
		glasses,
		arms,
		legs,
		feed,
		wash,
		sleep,
		play,
		action: s.action === "sleep" ? "sleep" : "idle",
		age: 0,
	};
}
// Recipes saved before pet care have no outfit or needs. Keep their original appearance.
function read(raw: Partial<Recipe> | null): Recipe | undefined {
	if (!raw || typeof raw.step !== "number") return;
	const r = { ...freshPet, ...raw } as Recipe;
	if (
		!Number.isInteger(r.step) ||
		r.step < 0 ||
		r.step > 7 ||
		!Number.isFinite(r.progress) ||
		r.progress < 0 ||
		r.progress >= 1 ||
		!Number.isFinite(r.spin)
	)
		return;
	if (r.step < 3 ? r.colour !== initial.colour : !colours.includes(r.colour)) return;
	if (![r.glitter, r.topping, ...slots.map((k) => r[k])].every((n) => [0, 1, 2, 3].includes(n))) return;
	if (!needs.every((k) => Number.isFinite(r[k]) && r[k] >= 0 && r[k] <= 100)) return;
	return snapshot(r);
}
export function historyFor(key: string | undefined, state: Recipe, notify: (available: boolean) => void) {
	const stack: Recipe[] = [];
	if (key) {
		try {
			const saved = JSON.parse(localStorage.getItem(key) ?? "null");
			const current = read(saved);
			if (current) {
				Object.assign(state, current);
				if (Array.isArray(saved.history))
					for (const item of saved.history.slice(-32)) {
						const recipe = read(item);
						if (recipe) stack.push(recipe);
					}
			}
		} catch {}
	}
	notify(stack.length > 0);
	function remember() {
		stack.push(snapshot(state));
		if (stack.length > 32) stack.shift();
		notify(true);
	}
	function save() {
		if (!key) return;
		try {
			localStorage.setItem(key, JSON.stringify({ ...snapshot(state), history: stack }));
		} catch {}
	}
	function undo() {
		const old = stack.pop();
		if (!old) return false;
		Object.assign(state, old);
		notify(stack.length > 0);
		save();
		return true;
	}
	return { remember, save, undo };
}
