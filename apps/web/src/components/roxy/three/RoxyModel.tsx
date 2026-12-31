import { hex, ITEM, type Look, type Pose } from "@jade/core/roxy";
import { useFrame } from "@react-three/fiber";
import { type MutableRefObject, memo, useEffect, useMemo, useRef } from "react";
import type { Group } from "three";
import { prefersReducedMotion } from "#/lib/hooks.ts";
import { useWake } from "../world/pace.tsx";
import { Bag, bagPlace, Earrings, Glasses, HAIR_OUT, Hat, HIDES_HAIR_3D, HipBag, hatPress, Necklace } from "./accessories.tsx";
import { AnimalHead, Ears, fur3, Pet3D, Tail } from "./animals.tsx";
import {
	ARM_LEN,
	armBend,
	DIMS3,
	Face,
	Hand,
	HEAD_DROP,
	HEAD_R,
	HEAD_SHADE,
	HEAD_SIZE,
	Head,
	Hide,
	Limb,
	type Mood,
	type Shape3,
	Torso,
	Y,
} from "./body.tsx";
import {
	Dress,
	Hips,
	hidesWaist,
	isCape,
	LegWear,
	Outer,
	Sleeve,
	Sock,
	skirtReach,
	sleeveFor,
	Top,
	topFixed,
	tucksIn,
} from "./clothes.tsx";
import { Hair3D, hairSwing } from "./hair.tsx";
import { Part, type Shade } from "./part.tsx";
import { colours } from "./shapes.tsx";
import { Foot } from "./shoes.tsx";
import { Sparkle } from "./sparkle.tsx";

/**
 * Roxy as a 3D toy, built from the same look the studio saves. Arms, legs and the head hang from pivots so she can
 * walk, breathe, wave and twirl. `walking` (0 standing, 1 walking) is set from outside, every frame, by the world.
 */

const LEG_LEN = Y.hip - Y.ankle;

/** Where the head's middle is, drawn at its size. */
const HEAD_Y = Y.head - HEAD_DROP;

/** What stands over each part and keeps the light off it, in the part's own coordinates. */
const SHADE: { body: Shade[]; arm: (s: number) => Shade[]; leg: (s: number) => Shade[] } = {
	body: [{ p: [0, Y.head, 0.02], r: HEAD_R * 0.86, k: 0.72 }],
	arm: (s) => [
		{ p: [-s * 0.42, Y.head - Y.shoulder, 0], r: HEAD_R * 0.8, k: 0.6 },
		{ p: [-s * 0.38, -0.28, 0], r: 0.3, k: 0.55 },
	],
	leg: (s) => [
		{ p: [-s * 0.13, 0.1, 0], r: 0.34, k: 0.75 },
		{ p: [-s * 0.26, -0.45, 0], r: 0.13, k: 0.45 },
	],
};

/** What someone in the sky city is doing, read every frame: things in each hand (their right first), sitting, being carried. */
export type Act = {
	hold: [boolean, boolean];
	sit: boolean;
	carried: boolean;
	/** When they last took a bite (ms). */
	bite: number;
	mood: Mood;
};
/** Where things are held and worn: each hand (their right first) and the head. */
export type Sockets = { hands: [Group, Group]; head: Group };
/** How far forward an arm reaches when it's holding something. */
export const REACH = 1.15;
/** The palm, down from the shoulder. */
export const PALM: [number, number, number] = [0, -ARM_LEN - 0.05, armBend(-ARM_LEN)];

type Props = {
	look: Look;
	pose?: Pose;
	sparkleColor?: string;
	walking?: MutableRefObject<number>;
	act?: MutableRefObject<Act>;
	onSockets?: (s: Sockets) => void;
};

function RoxyModelBase({ look, sparkleColor = "#ff8fab", pose, walking, act, onSockets }: Props) {
	const shape = (look.slots.body?.item.replace("body-", "") ?? "mid") as Shape3;
	const d = DIMS3[shape];
	const form = look.slots.form && ITEM.get(look.slots.form.item);
	const animal = form?.animal;
	const formC = colours(look, "form").c1;
	const fur = animal ? fur3(animal, formC) : undefined;
	const patch = animal === "panda" ? (formC === fur ? "#2b2b33" : formC) : "#2b2b33";
	const skin = fur ?? hex("skin", look.skin);
	const hairC = colours(look, "hair").c1;
	const hat = look.slots.hat?.item;
	const hideHair = !!animal || (!!hat && HIDES_HAIR_3D.has(hat));
	const gem = look.slots.gem && ITEM.get(look.slots.gem.item);
	const gemC = colours(look, "gem").c1;
	const top = look.slots.top?.item;
	const dress = look.slots.dress?.item;
	const bottom = look.slots.bottom?.item;
	// Arms hang a little out from her sides, and further over a full skirt.
	const rest = Math.max(0.14, Math.asin(Math.min(0.6, (skirtReach(d, dress, bottom) + 0.05 - d.shoulder - d.arm * 0.3) / 0.58)));
	const outer = look.slots.outer?.item;
	const sleeve = sleeveFor(top, dress, outer);
	const sleeveC = sleeve
		? sleeve.c === "outer"
			? colours(look, "outer")
			: sleeve.c === "dress"
				? colours(look, "dress")
				: (topFixed(top) ?? colours(look, "top"))
		: null;
	const bag = look.slots.bag?.item;
	const bagAt = bagPlace(bag);
	// How far her clothes stand off her chest, for what's worn over them.
	const out = outer ? 0.13 : top === "top-hoodie" || top === "top-sweater" ? 0.085 : 0.062;
	const reduced = useMemo(() => prefersReducedMotion(), []);

	const spin = useRef<Group>(null);
	const body = useRef<Group>(null);
	const head = useRef<Group>(null);
	const arms = [useRef<Group>(null), useRef<Group>(null)];
	const legs = [useRef<Group>(null), useRef<Group>(null)];
	const swings = useRef<(Group | null)[]>([]);
	const p = pose ?? look.pose ?? "stand";
	const wake = useWake();
	const hairItem = !hideHair ? look.slots.hair?.item : undefined;
	const swingHair = hairItem ? hairSwing(hairItem, hairC) : [];

	// Where the arms are heading for this pose, eased there rather than snapped; and how far round a twirl has gone.
	const now = useRef({ arms: [0, 0, 0, 0], primed: false, twirl: 0, tryOn: -1 });
	// Something new on: a little hop of delight. Not for the look she arrives in, only when it changes after that.
	const worn = JSON.stringify(look.slots);
	const lastWorn = useRef<string | null>(null);
	useEffect(() => {
		if (lastWorn.current !== null && worn !== lastWorn.current) now.current.tryOn = performance.now();
		lastWorn.current = worn;
	}, [worn]);

	const told = useRef(onSockets);
	told.current = onSockets;
	useEffect(() => {
		const [r, l] = arms;
		if (r!.current && l!.current && head.current) told.current?.({ hands: [r!.current, l!.current], head: head.current });
	}, []);
	const seated = useRef(0);
	const looking = useRef(0);

	useFrame((state, dt) => {
		const t = state.clock.elapsedTime;
		const k = Math.min(1, dt * 10);
		const doing = act?.current;
		const kick = doing?.carried && !reduced ? Math.sin(t * 11) * 0.35 : 0;
		const n = now.current;
		const walk = walking?.current ?? 0;
		const swing = reduced ? 0 : Math.sin(t * 9) * walk;
		const sway = reduced ? 0 : 1;
		const twirling = p === "twirl" && !walk && !reduced;

		// The hop after trying something on: up and down in under half a second, squashing as she lands.
		const since = n.tryOn < 0 || reduced ? 1 : (performance.now() - n.tryOn) / 450;
		const hop = since < 1 ? Math.sin(Math.PI * since) : 0;
		const squash = since < 1 ? Math.sin(Math.PI * 2 * since) * (1 - since) * 0.07 : 0;

		// Waving, twirling, hopping and settling need every frame; breathing is slow enough for the idle tick.
		let busy = since < 1 || (!reduced && !walk && (p === "twirl" || p === "wave"));

		if (body.current) {
			const b = body.current;
			b.scale.y = 1 + Math.sin(t * 2) * 0.008 * sway - squash;
			b.scale.x = b.scale.z = 1 + squash * 0.6;
			// Each step lifts her a little, and walking leans her into it.
			b.position.y = reduced ? 0 : Math.abs(Math.sin(t * 9)) * 0.05 * walk + hop * 0.16;
			b.rotation.x = reduced ? 0 : 0.07 * walk;
		}
		if (head.current) {
			const h = head.current;
			h.rotation.z = Math.sin(t * 1.3) * 0.03 * sway;
			// Left alone, she glances about now and then.
			h.rotation.y = reduced || walk ? 0 : Math.sin(t * 0.45) * Math.sin(t * 0.23) * 0.22;
			h.rotation.x = reduced ? 0 : -0.05 * walk;
		}
		if (spin.current) {
			if (twirling) n.twirl += dt * 2.2;
			else {
				// Ease back round to face the front, the short way.
				const home = Math.round(n.twirl / (Math.PI * 2)) * Math.PI * 2;
				if (Math.abs(home - n.twirl) > 0.002) busy = true;
				n.twirl += (home - n.twirl) * k * 0.6;
			}
			spin.current.rotation.y = n.twirl;
		}
		const sit = doing?.sit ? 1 : 0;
		if (Math.abs(sit - seated.current) > 0.002) busy = true;
		seated.current = reduced ? sit : seated.current + (sit - seated.current) * k;
		if (kick) busy = true;
		legs.forEach((l, i) => {
			if (!l.current) return;
			l.current.rotation.x = (i ? 1 : -1) * (swing * 0.55 + kick) - seated.current * 1.42;
			l.current.rotation.z = seated.current * (i ? 1 : -1) * 0.12;
		});
		// Whatever they're reacting to, they look up at it (and so at whoever's playing).
		const up = doing && doing.mood !== "own" && doing.mood !== "sleep" ? 0.3 : 0;
		if (Math.abs(up - looking.current) > 0.002) busy = true;
		looking.current = reduced ? up : looking.current + (up - looking.current) * k;
		if (head.current) head.current.rotation.x -= looking.current;
		// A bite: two quick nods.
		const chew = doing && !reduced ? (performance.now() - doing.bite) / 700 : 1;
		if (chew < 1 && head.current) {
			head.current.rotation.x += Math.abs(Math.sin(chew * Math.PI * 3)) * 0.16 * (1 - chew);
			busy = true;
		}
		arms.forEach((a, i) => {
			const g = a.current;
			if (!g) return;
			const s = i ? 1 : -1;
			let z = s * rest;
			let x = 0;
			if (!walk) {
				if (p === "cheer") z = s * 2.6;
				if (p === "hips") {
					z = s * 0.75;
					x = -0.25;
				}
				if (p === "twirl") z = s * 1.25;
				if (p === "wave" && i === 0) z = -2.5 + (reduced ? 0 : Math.sin(t * 6) * 0.3);
			}
			if (doing?.carried) {
				z = s * 2.3;
				x = kick * s;
			} else if (doing?.hold[i]) {
				z = s * 0.1;
				x = -REACH;
			} else if (doing?.sit && p === "stand") {
				z = s * 0.2;
				x = -0.55;
			}
			// A hop throws the arms out a little.
			z += s * hop * 0.35;
			const at = n.arms;
			const from = [at[i * 2]!, at[i * 2 + 1]!];
			if (Math.abs(from[0]! - z) + Math.abs(from[1]! - x) > 0.002) busy = true;
			// The first frame puts them straight where the pose has them: she arrives already posed.
			const snap = reduced || !n.primed;
			at[i * 2] = snap ? z : from[0]! + (z - from[0]!) * k;
			at[i * 2 + 1] = snap ? x : from[1]! + (x - from[1]!) * k;
			g.rotation.z = at[i * 2]!;
			g.rotation.x = at[i * 2 + 1]! + (i ? -1 : 1) * swing * 0.45;
		});
		// Ponytails and pigtails swing with her steps, fly out in a twirl and drift a little at rest.
		swings.current.forEach((g, i) => {
			if (!g) return;
			const side = swingHair.length > 1 ? (i ? 1 : -1) : 0;
			g.rotation.x = reduced ? 0 : 0.3 * walk + Math.sin(t * 1.7 + i) * 0.04 + (twirling ? 0.25 : 0);
			g.rotation.z = reduced ? 0 : Math.sin(t * 9 + i) * 0.16 * walk + side * (twirling ? 0.5 : 0) - hop * side * 0.3;
		});
		n.primed = true;
		if (busy && !reduced) wake();
	});

	// Built once per look: a change of pose alone moves the arms in the frame loop, so it mustn't rebake her parts.
	return useMemo(
		() => (
			<Hide value={fur ? "fur" : "skin"}>
				<Sparkle burst={now} accent={sparkleColor} />
				<group ref={spin}>
					<group ref={body}>
						<Part shade={SHADE.body}>
							<Torso d={d} skin={skin} />
							{top && <Top item={top} d={d} w={colours(look, "top")} under={!!outer && !isCape(outer)} tucked={tucksIn(top, bottom)} />}
							{dress && <Dress item={dress} d={d} w={colours(look, "dress")} />}
							{bottom && (
								<Hips item={bottom} d={d} w={colours(look, "bottom")} covered={hidesWaist(top, bottom)} under={!!outer && !isCape(outer)} />
							)}
							{outer && <Outer item={outer} d={d} w={colours(look, "outer")} dress={dress} bottom={bottom} />}
							{look.slots.necklace && <Necklace item={look.slots.necklace.item} c1={colours(look, "necklace").c1} d={d} out={out} />}
							{bag && bagAt === "back" && <Bag item={bag} c1={colours(look, "bag").c1} d={d} out={out} />}
							{bag && bagAt === "hip" && (
								<HipBag
									item={bag}
									c1={colours(look, "bag").c1}
									d={d}
									out={out}
									wide={Math.max(0, skirtReach(d, dress, bottom) - d.hip) * 0.35}
								/>
							)}
							{gem?.animal && !animal && <Tail animal={gem.animal} fur={gemC} patch="#2b2b33" />}
							{animal && <Tail animal={animal} fur={fur!} patch={patch} />}
						</Part>

						{/* Arms hang from the shoulders: 0 is her right (the viewer's left), 1 her left. */}
						{[-1, 1].map((s, i) => (
							<group key={s} ref={arms[i]} position={[s * (d.shoulder + d.arm * 0.3), Y.shoulder - 0.03, 0]}>
								<Part shade={SHADE.arm(s)}>
									<Limb r={d.arm} len={ARM_LEN} c={skin} arm />
									<Hand r={d.arm} side={s} skin={skin} />
									{sleeve && sleeveC && (
										<Sleeve
											len={sleeve.len}
											armR={d.arm}
											c={sleeveC.c1}
											side={s}
											worn={(sleeve.c === "outer" ? outer : sleeve.c === "dress" ? dress : top)!}
										/>
									)}
									{bag && bagAt === "hand" && i === 1 && (
										<group position={[0, -ARM_LEN - 0.05, armBend(-ARM_LEN)]}>
											<Bag item={bag} c1={colours(look, "bag").c1} d={d} out={out} />
										</group>
									)}
								</Part>
							</group>
						))}

						{/* Legs hang from the hips, with whatever's on them. */}
						{[-1, 1].map((s, i) => (
							<group key={s} ref={legs[i]} position={[s * d.legX, Y.hip, 0]}>
								<Part shade={SHADE.leg(s)}>
									<Limb r={d.leg} len={LEG_LEN} c={skin} />
									{look.slots.socks && <Sock item={look.slots.socks.item} d={d} w={colours(look, "socks")} />}
									<LegWear
										{...(look.slots.bottom && { bottom: look.slots.bottom.item })}
										{...(dress && { dress })}
										d={d}
										side={s}
										w={colours(look, "bottom")}
										dressW={colours(look, "dress")}
									/>
									<Foot
										{...(look.slots.shoes && { item: look.slots.shoes.item })}
										d={d}
										w={colours(look, "shoes")}
										skin={skin}
										sock={look.slots.socks && colours(look, "socks").c1}
									/>
								</Part>
							</group>
						))}

						<group ref={head} position={[0, HEAD_Y, 0]} scale={HEAD_SIZE}>
							<Face look={look} {...(act && { act })} />
							<Part shade={HEAD_SHADE} press={hatPress(hat)}>
								{animal ? (
									<AnimalHead animal={animal} fur={fur!} patch={patch} />
								) : (
									<Head face={look.slots.face?.item ?? "face-oval"} skin={skin} />
								)}
								{hairItem && <Hair3D item={hairItem} c={hairC} face={look.slots.face?.item} />}
								{!animal && gem?.animal && (
									<Ears
										animal={gem.animal}
										fur={gem.animal === "panda" ? "#f4f1ea" : gemC}
										patch={gem.animal === "panda" ? gemC : "#2b2b33"}
										out={Math.max(1, HAIR_OUT[hairItem ?? ""] ?? 1)}
									/>
								)}
								{!animal && look.slots.earrings && <Earrings item={look.slots.earrings.item} />}
								{look.slots.glasses && <Glasses item={look.slots.glasses.item} c={colours(look, "glasses").c1} />}
								{hat && <Hat item={hat} {...colours(look, "hat")} {...(hairItem && { hair: hairItem })} />}
							</Part>
							{swingHair.map((h, i) => (
								<group
									key={i}
									userData={{ soft: true }}
									position={h.at}
									ref={(g) => {
										swings.current[i] = g;
									}}
								>
									<Part press={hatPress(hat, h.at)}>{h.node}</Part>
								</group>
							))}
						</group>
					</group>
				</group>
			</Hide>
		),
		[look.skin, worn, sparkleColor],
	);
}

/** The pet from a look, on its own, so it can walk separately. */
function PetModelBase({ look }: { look: Look }) {
	const pet = look.slots.pet;
	if (!pet) return null;
	const { c1, c2 } = colours(look, "pet");
	return (
		<Pet3D
			item={pet.item}
			c1={c1}
			c2={c2}
			{...(look.slots.petwear && { wear: look.slots.petwear.item })}
			wearC={colours(look, "petwear").c1}
		/>
	);
}

// Memoised: a tap in a place re-renders the scene, and rebuilding her shapes each time is wasted work.
export const RoxyModel = memo(RoxyModelBase);
export const PetModel = memo(PetModelBase);
