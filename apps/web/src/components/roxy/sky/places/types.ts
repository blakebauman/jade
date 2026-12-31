import type { Home, Vec } from "@jade/core/roxy";
import type { ReactNode } from "react";
import type { Palette } from "../room.ts";

/** Something in a place that opens a part of the panel when it's tapped. */
export type PlaceSpot = { id: "board" | "adopt"; at: Vec; r: number };
/** How a place's machine is doing: what's in it, and whether it's making something. */
export type MachineState = { inside: readonly string[]; busy: boolean };
export type SkyPlace = {
	palette: Palette;
	/** How close the view starts (1 fits the whole island in). */
	near?: number;
	/** Everything in the room that stays put. */
	Room: (p: { machine: MachineState; open: boolean; home: Home }) => ReactNode;
	/** Where the finds are hidden, for the places that have them. */
	finds?: Readonly<Record<string, Vec & { turn?: number }>>;
	spots?: readonly PlaceSpot[];
	/** A friend who lives here: tap them for a hello. */
	friend?: { at: Vec; r: number };
};
