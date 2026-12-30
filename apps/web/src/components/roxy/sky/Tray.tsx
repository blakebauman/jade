import { type Look, THING, type Who } from "@jade/core/roxy";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { PET_VIEW, RoxyFigure } from "../RoxyFigure.tsx";

/** The drawer along the bottom: what the place hands out, or who can come. Pull one into the room, or tap it. */

export type Guest = { id: string; who: Who; name: string; look: Look; pet?: true };
export type Finger = { pointerId: number; clientX: number; clientY: number; pointerType: string };

/** How far a pull goes before it's in the room rather than a tap or a scroll. */
const PULL = 9;

function Chip({
	label,
	pressed,
	drags,
	onTap,
	onPull,
	children,
}: {
	label: string;
	pressed?: boolean;
	drags: boolean;
	onTap: () => void;
	onPull: (e: Finger) => void;
	children: ReactNode;
}) {
	const from = useRef<{ id: number; x: number; y: number } | null>(null);
	const pulled = useRef(false);
	return (
		<button
			type="button"
			className="sky-chip"
			aria-pressed={pressed}
			onPointerDown={(e) => {
				pulled.current = false;
				if (drags && !pressed && (e.pointerType !== "mouse" || e.button === 0)) {
					from.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
					// The mouse too: it leaves the button long before it's let go.
					e.currentTarget.setPointerCapture(e.pointerId);
				}
			}}
			onPointerMove={(e) => {
				const f = from.current;
				if (!f || f.id !== e.pointerId) return;
				const dx = Math.abs(e.clientX - f.x);
				const up = f.y - e.clientY;
				// A finger going sideways is scrolling the drawer.
				if (e.pointerType === "mouse" ? Math.hypot(dx, up) < PULL : up < PULL || up < dx * 0.6) return;
				from.current = null;
				pulled.current = true;
				onPull({ pointerId: e.pointerId, clientX: e.clientX, clientY: e.clientY, pointerType: e.pointerType });
			}}
			onPointerUp={() => {
				from.current = null;
			}}
			onPointerCancel={() => {
				from.current = null;
			}}
			onClick={() => {
				if (!pulled.current) onTap();
				pulled.current = false;
			}}
		>
			<span className="sky-port" aria-hidden>
				{children}
			</span>
			<span className="sky-chip-name">{label}</span>
		</button>
	);
}

const FACE = "112 40 176 176";
const PET = `${PET_VIEW.x} ${PET_VIEW.y} ${PET_VIEW.w} ${PET_VIEW.h}`;

export function Tray({
	tab,
	things,
	guests,
	inRoom,
	onTake,
	onInvite,
	drags,
}: {
	tab: "things" | "people";
	things: readonly string[];
	guests: readonly Guest[];
	inRoom: (g: Guest) => boolean;
	onTake: (kind: string, held?: Finger) => void;
	onInvite: (g: Guest, held?: Finger) => void;
	drags: boolean;
}) {
	const [icons, setIcons] = useState<ReadonlyMap<string, string>>(new Map());
	useEffect(() => {
		let on = true;
		if (tab === "things" && drags)
			void import("./icons.ts")
				.then((m) => on && setIcons(new Map(m.thingIcons(things))))
				.catch(() => {
					// No pictures: the names are there.
				});
		return () => {
			on = false;
		};
	}, [tab, things, drags]);
	return (
		<ul className="sky-strip" aria-label={tab === "things" ? "Things to take" : "Who can come"}>
			{tab === "things"
				? things.map((kind) => {
						const src = icons.get(kind);
						return (
							<li key={kind}>
								<Chip label={THING.get(kind)!.label} drags={drags} onTap={() => onTake(kind)} onPull={(e) => onTake(kind, e)}>
									{src && <img src={src} alt="" draggable={false} />}
								</Chip>
							</li>
						);
					})
				: guests.map((g) => (
						<li key={g.id}>
							<Chip label={g.name} pressed={inRoom(g)} drags={drags} onTap={() => onInvite(g)} onPull={(e) => onInvite(g, e)}>
								<RoxyFigure look={g.look} viewBox={g.pet ? PET : FACE} />
							</Chip>
						</li>
					))}
		</ul>
	);
}
