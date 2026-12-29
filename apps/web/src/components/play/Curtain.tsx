import { characterName } from "@jade/core/roxy";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { type CSSProperties, useEffect, useLayoutEffect, useRef } from "react";
import { TileLogo } from "#/components/home/GameLogo.tsx";
import { artWidth, smallArt, TileArt } from "#/components/home/TileArt.tsx";
import { type Box, drop, type Curtain as Up, useCurtain } from "#/lib/curtain.ts";
import { prefersReducedMotion } from "#/lib/hooks.ts";
import { roxyQuery, shownLook } from "#/lib/roxy.ts";

const GROW = { duration: 520, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" } as const;

/** The transform that puts an element, centred as it's laid out, over `box`. Only ever scaled evenly. */
function over(el: HTMLElement, box: Box) {
	const { left, top, width, height } = el.getBoundingClientRect();
	const x = box.left + box.width / 2 - (left + width / 2);
	const y = box.top + box.height / 2 - (top + height / 2);
	return `translate(${x}px, ${y}px) scale(${box.width / width})`;
}

/**
 * A game's loading screen (`lib/curtain.ts`): its tile's picture grown to fill the screen (on a wide one, as big as it stays
 * sharp, over a soft wash of itself), with its logo and what's happening. It fades away when the game is ready. With reduced motion it only fades. Hidden from a reader, who hears
 * `GameLoading` instead.
 */
export function Curtain({ childId }: { childId: string }) {
	const up = useCurtain();
	const path = useLocation({ select: (l) => l.pathname });
	// Back while a game was loading, or sent home by a parent's limit: no game is opening.
	useEffect(() => {
		if (!path.includes("/games/")) drop();
	}, [path]);
	return up && <Raised key={up.id} up={up} childId={childId} />;
}

function Raised({ up, childId }: { up: Up; childId: string }) {
	const { data } = useQuery(roxyQuery(childId));
	const look = data && shownLook(childId, data);
	const all = useRef<HTMLDivElement>(null);
	const art = useRef<HTMLDivElement>(null);
	const logo = useRef<HTMLDivElement>(null);
	const back = useRef<HTMLDivElement>(null);
	const words = useRef<HTMLDivElement>(null);
	const { from } = up;

	useLayoutEffect(() => {
		const [a, p, l] = [all.current, art.current, logo.current];
		if (!from || !a || !p || !l) return;
		const playing: Animation[] = [];
		if (prefersReducedMotion()) playing.push(a.animate({ opacity: [0, 1] }, { duration: 180, fill: "backwards" }));
		else {
			// The page under it changes while the picture grows, so that's covered first.
			for (const [el, duration] of [
				[back.current, 160],
				[words.current, GROW.duration],
			] as const)
				if (el) playing.push(el.animate({ opacity: [0, 1] }, { duration, fill: "backwards" }));
			const radius = `${(24 * p.offsetWidth) / from.tile.width}px`;
			playing.push(p.animate({ transform: [over(p, from.tile), "none"], borderRadius: [radius, "0px"] }, GROW));
			playing.push(l.animate(from.logo ? { transform: [over(l, from.logo), "none"] } : { opacity: [0, 1] }, GROW));
		}
		// Run again (React does, in development), it must measure where things are laid out, not where they've got to.
		return () => {
			for (const x of playing) x.cancel();
		};
	}, [from]);

	useLayoutEffect(() => {
		const el = all.current;
		if (!up.lifting || !el) return;
		const fade = el.animate({ opacity: [1, 0] }, { duration: 320, easing: "ease-out", fill: "forwards" });
		fade.onfinish = drop;
		return () => {
			fade.onfinish = null;
			fade.cancel();
		};
	}, [up.lifting]);

	return (
		<div ref={all} className="curtain" data-lifting={up.lifting || undefined} aria-hidden>
			<div ref={back} className="curtain-back">
				<div className="curtain-wash" style={{ backgroundImage: `url("${smallArt(up.id)}")` }} />
			</div>
			{/* What was pressed is already drawn, so it stands in while the bigger picture loads. */}
			<div
				ref={art}
				className="curtain-art"
				style={{ "--art-px": artWidth(up.id), backgroundImage: from?.src && `url("${from.src}")` } as CSSProperties}
			>
				<TileArt id={up.id} look={look} sizes="100vmax" />
			</div>
			<div ref={words} className="curtain-foot">
				<p className="curtain-label">{up.label ?? "Getting ready…"}</p>
			</div>
			<div ref={logo} className="curtain-logo" data-live={up.id === "roxy" || up.id === "town" || undefined}>
				<TileLogo id={up.id} name={characterName(look)} />
			</div>
		</div>
	);
}
