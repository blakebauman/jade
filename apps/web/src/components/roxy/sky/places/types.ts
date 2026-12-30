import type { Vec } from "@jade/core/roxy";
import type { ReactNode } from "react";
import type { Palette } from "../room.ts";

/** Something in a place that does a thing when it's tapped, other than what can be picked up. */
export type Spot = { id: string; at: Vec; r: number };
/** How a place's machine is doing: what's in it, and whether it's making something. */
export type MachineState = { inside: readonly string[]; busy: boolean };
export type SkyPlace = {
	palette: Palette;
	/** Everything in the room that stays put. */
	Room: (p: { machine: MachineState; open: boolean }) => ReactNode;
	/** Where the finds are hidden, for the places that have them. */
	finds?: Record<string, Vec>;
	/** A friend who lives here: tap them for a hello. */
	friend?: { at: Vec; r: number; line: string };
};
