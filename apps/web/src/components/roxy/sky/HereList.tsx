import {
	type Actor,
	type PlacedThing,
	type PlaceKit,
	type PlaceState,
	RECIPES,
	type SkyPlaceId,
	type Surface,
	THING,
	type Vec,
} from "@jade/core/roxy";
import { DoorClosed, DoorOpen } from "lucide-react";
import { useState } from "react";

/** Everything a drag can do, as buttons: for the keyboard, a switch, a screen reader, or a device without 3D. */

export type Action =
	| { do: "hold" | "eat" | "wear"; uid: string; to: string }
	| { do: "machine" | "away" | "home" | "hello" | "stand" | "floor"; uid: string }
	| { do: "put"; uid: string; at: Vec }
	| { do: "sit"; uid: string; seat: string; at: Vec };

const TOPS: Record<string, string> = {
	counter: "the counter",
	case: "the cake case",
	"case-low": "the shelf inside the cake case",
	"shelf-low": "the lower shelf",
	"shelf-high": "the upper shelf",
	"fridge-low": "the bottom of the fridge",
	"fridge-mid": "the middle of the fridge",
	"fridge-high": "the top of the fridge",
	"toys-low": "the bottom toy shelf",
	"toys-high": "the top toy shelf",
	"table-a": "the front table",
	"table-b": "the booth table",
	rim: "the fountain’s edge",
	books: "the bookcase",
	bench: "the workbench",
	teacher: "the big desk",
	"desk-a": "the desk by the door",
	"desk-b": "the desk by the lab",
	dresser: "the dresser",
	table: "the table",
	kiosk: "the kiosk",
	"books-low": "the bottom of the bookcase",
	"stand-low": "the flower stand’s lower step",
	"stand-high": "the flower stand’s upper step",
	"tram-floor": "the tram’s floor",
	"tram-roof": "the tram’s roof",
	"rack-low": "the bottom luggage shelf",
	"rack-high": "the top luggage shelf",
	trolley: "the luggage trolley",
};

/** Somewhere on a top with nothing on it already (or its middle, when it's covered). */
export function clearSpot(s: Surface, things: readonly PlacedThing[]): Vec {
	const mid = { x: (s.x0 + s.x1) / 2, z: (s.z0 + s.z1) / 2 };
	// Along whichever way it's longer: a side wall's shelf runs front to back.
	const [w, d] = [s.x1 - s.x0, s.z1 - s.z0];
	const n = Math.max(1, Math.floor(Math.max(w, d) / 0.42));
	for (let i = 0; i < n; i++) {
		const k = (i + 0.5) / n;
		const { x, z } = w >= d ? { x: s.x0 + k * w, z: mid.z } : { x: mid.x, z: s.z0 + k * d };
		if (things.every((t) => !("x" in t.at) || Math.abs(t.at.y - s.y) > 0.2 || Math.hypot(t.at.x - x, t.at.z - z) > 0.35))
			return { x, y: s.y, z };
	}
	return { ...mid, y: s.y };
}

/** Two chairs, or two people with the same name, get a number each. */
function numbered<T extends { label: string }>(list: T[]): T[] {
	const seen = new Map<string, number>();
	return list.map((a) => {
		const n = (seen.get(a.label) ?? 0) + 1;
		seen.set(a.label, n);
		return n === 1 ? a : { ...a, label: `${a.label} ${n}` };
	});
}

export function HereList({
	place,
	kit,
	state,
	nameOf,
	onAct,
	onDoor,
}: {
	place: SkyPlaceId;
	kit: PlaceKit;
	state: PlaceState;
	nameOf: (a: Actor) => string;
	onAct: (a: Action) => void;
	onDoor: () => void;
}) {
	const [open, setOpen] = useState<string | null>(null);
	const taken = new Set(state.actors.flatMap((a) => ("seat" in a.at ? [a.at.seat] : [])));
	const where = (t: PlacedThing) => {
		if ("held" in t.at) {
			const { held } = t.at;
			const a = state.actors.find((o) => o.uid === held);
			return a ? `${nameOf(a)} has it` : "";
		}
		if ("worn" in t.at) {
			const { worn } = t.at;
			const a = state.actors.find((o) => o.uid === worn);
			return a ? `on ${nameOf(a)}’s head` : "";
		}
		const { x, y, z } = t.at;
		if (y <= 0.05) return "on the floor";
		const s = kit.surfaces.find((o) => Math.abs(o.y - y) < 0.1 && x >= o.x0 - 0.2 && x <= o.x1 + 0.2 && z >= o.z0 - 0.2 && z <= o.z1 + 0.2);
		return s ? `on ${s.label ?? TOPS[s.id] ?? "a table"}` : "";
	};
	const row = (id: string, name: string, note: string, actions: () => { label: string; act: Action }[]) => (
		<li key={id} className="sky-row">
			<button type="button" aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)}>
				<span className="font-display font-semibold">{name}</span> <span className="text-sm text-page-muted">{note}</span>
			</button>
			{open === id && (
				<div className="sky-acts">
					{numbered(actions()).map((a) => (
						<button key={a.label} type="button" onClick={() => onAct(a.act)}>
							{a.label}
						</button>
					))}
				</div>
			)}
		</li>
	);
	const people = state.actors.filter((a) => a.who.kind !== "pet");
	return (
		<div className="space-y-6">
			<section className="space-y-3">
				<h2 className="font-display text-xl font-semibold">Who’s here</h2>
				<ul className="space-y-2">
					{state.actors.map((a) => {
						const name = nameOf(a);
						const seat = "seat" in a.at ? a.at.seat : null;
						return row(
							a.uid,
							name[0]!.toUpperCase() + name.slice(1),
							seat ? (kit.seats.find((s) => s.id === seat)?.label.toLowerCase() ?? "") : "standing",
							() => [
								{ label: "Say hello", act: { do: "hello", uid: a.uid } },
								...(seat
									? [{ label: "Stand up", act: { do: "stand", uid: a.uid } as Action }]
									: [{ label: "Walk somewhere else", act: { do: "stand", uid: a.uid } as Action }]),
								...kit.seats
									.filter((s) => !taken.has(s.id))
									.map((s) => ({
										label: `Go to: ${s.label.toLowerCase()}`,
										act: { do: "sit", uid: a.uid, seat: s.id, at: { x: s.x, y: s.y, z: s.z } } as Action,
									})),
								{ label: "Send home", act: { do: "home", uid: a.uid } },
							],
						);
					})}
				</ul>
			</section>
			<section className="space-y-3">
				<h2 className="font-display text-xl font-semibold">Things</h2>
				<ul className="space-y-2">
					{state.things.map((t) => {
						const info = THING.get(t.kind)!;
						return row(t.uid, info.label, where(t), () => [
							...(info.use === "eat" || info.use === "drink"
								? state.actors.map((a) => ({
										label: `${info.use === "eat" ? "Bite" : "Sip"} for ${nameOf(a)}`,
										act: { do: "eat", uid: t.uid, to: a.uid } as Action,
									}))
								: []),
							...(info.use === "wear"
								? people.map((a) => ({ label: `Put on ${nameOf(a)}`, act: { do: "wear", uid: t.uid, to: a.uid } as Action }))
								: []),
							...people
								.filter((a) => !("held" in t.at && t.at.held === a.uid))
								.map((a) => ({ label: `Give to ${nameOf(a)}`, act: { do: "hold", uid: t.uid, to: a.uid } as Action })),
							...(state.machine.length < 2
								? [{ label: `Into the ${RECIPES[place].label.toLowerCase()}`, act: { do: "machine", uid: t.uid } as Action }]
								: []),
							...kit.surfaces
								.filter((s) => !s.secret)
								.map((s) => ({
									label: `On ${s.label ?? TOPS[s.id] ?? "a table"}`,
									act: { do: "put", uid: t.uid, at: clearSpot(s, state.things) } as Action,
								})),
							{ label: "On the floor", act: { do: "floor", uid: t.uid } },
							{ label: "Put away", act: { do: "away", uid: t.uid } },
						]);
					})}
				</ul>
			</section>
			<button type="button" className="key" aria-pressed={state.open} onClick={onDoor}>
				{state.open ? <DoorOpen className="size-5" aria-hidden /> : <DoorClosed className="size-5" aria-hidden />}{" "}
				{state.open ? "Shut the secret room" : "Try the starry door"}
			</button>
		</div>
	);
}
