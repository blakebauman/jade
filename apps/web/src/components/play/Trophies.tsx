import { type PlayRecords, type Trophy, trophyEarned, trophyHave } from "@jade/core";
import {
	Bird,
	Bomb,
	Building2,
	Castle,
	Cookie,
	Crown,
	Droplet,
	Eye,
	FlameKindling,
	FlaskConical,
	Flower2,
	Footprints,
	Frame,
	GalleryHorizontalEnd,
	Hammer,
	Hand,
	HeartHandshake,
	Layers,
	Lightbulb,
	Link2,
	type LucideIcon,
	Map as MapIcon,
	Moon,
	Music,
	Palette,
	PartyPopper,
	PawPrint,
	Piano,
	Radiation,
	Ribbon,
	Rows4,
	Search,
	Shirt,
	ShoppingBag,
	Siren,
	Sparkles,
	Target,
	TowerControl,
	Trophy as TrophyMark,
	Utensils,
	WandSparkles,
	Wrench,
	Zap,
} from "lucide-react";
import type { GameId } from "#/lib/wall.ts";

const ICONS: Record<string, LucideIcon> = {
	"bloom-first": Flower2,
	"bloom-three": GalleryHorizontalEnd,
	"bloom-six": Palette,
	"bloom-dozen": Frame,
	"pulse-first": Music,
	"pulse-streak": Zap,
	"pulse-five": Layers,
	"pulse-three": Sparkles,
	"piano-first": Piano,
	"piano-clean": Target,
	"piano-five": Music,
	"piano-six": Crown,
	"lumen-first": TowerControl,
	"lumen-fires": Siren,
	"lumen-city": Building2,
	"lumen-beacon": Lightbulb,
	"havoc-first": Bomb,
	"havoc-chain": Link2,
	"havoc-build": Wrench,
	"havoc-million": Radiation,
	"roxy-first": Shirt,
	"roxy-tries": WandSparkles,
	"roxy-items": ShoppingBag,
	"roxy-star": Sparkles,
	"gobble-first": Utensils,
	"gobble-holes": Target,
	"gobble-big": Cookie,
	"gobble-town": Castle,
	"jelly-first": Layers,
	"jelly-rows": Rows4,
	"jelly-tower": Hand,
	"jelly-legend": Crown,
	"town-first": Eye,
	"town-visits": Footprints,
	"town-finds": Search,
	"town-all": MapIcon,
	"woods-night": Moon,
	"woods-build": Hammer,
	"woods-rescue": PawPrint,
	"woods-keeper": FlameKindling,
	"phoenix-first": Music,
	"phoenix-rise": Bird,
	"phoenix-streak": Zap,
	"phoenix-legend": PartyPopper,
	"squishy-first": Droplet,
	"squishy-dress": Ribbon,
	"squishy-care": HeartHandshake,
	"squishy-maker": FlaskConical,
};

export function TrophyIcon({ id, className }: { id: string; className?: string }) {
	const I = ICONS[id] ?? TrophyMark;
	return <I className={className} aria-hidden strokeWidth={2.2} />;
}

/** Each game's printed face for its trophies. The last of a game's four is foil. */
const FACE: Record<GameId, "spell" | "math" | "roxy" | "code"> = {
	bloom: "spell",
	pulse: "math",
	lumen: "spell",
	piano: "code",
	ridge: "code",
	havoc: "code",
	roxy: "roxy",
	gobble: "roxy",
	jelly: "math",
	town: "spell",
	woods: "spell",
	phoenix: "math",
	squishy: "roxy",
};

/** A game's four trophies: earned ones are stickers, the rest say how to get them and how far along they are. */
export function TrophyRow({
	trophies,
	records,
	fresh,
	earnedOnly,
}: {
	earnedOnly: boolean;
	trophies: readonly Trophy[];
	records: PlayRecords;
	fresh: ReadonlySet<string>;
}) {
	return (
		<ul className="trophies">
			{trophies.map((t, i) => {
				const earned = trophyEarned(t, records);
				if (earnedOnly && !earned) return null;
				const foil = i === trophies.length - 1;
				const have = trophyHave(t, records);
				return (
					<li key={t.id}>
						{earned ? (
							<span className={`trophy sticker ${foil ? "foil" : ""}`} data-place={foil ? undefined : FACE[t.game]}>
								<TrophyIcon id={t.id} className="size-7" />
							</span>
						) : (
							<span className="trophy" data-empty>
								<TrophyIcon id={t.id} className="size-6" />
							</span>
						)}
						<span className={`text-sm leading-tight ${earned ? "font-semibold" : "font-medium text-page-muted"}`}>
							{t.label}
							{!earned && <span className="sr-only"> (not yet)</span>}
						</span>
						{fresh.has(t.id) ? (
							<span className="foil px-2 py-0.5 text-xs font-semibold">New</span>
						) : (
							<span className="text-xs leading-snug text-balance text-page-muted">
								{t.hint}
								{!earned && have > 0 && t.need > 1 && (
									<span className="block tabular-nums">
										{have.toLocaleString()} of {t.need.toLocaleString()}
									</span>
								)}
							</span>
						)}
					</li>
				);
			})}
		</ul>
	);
}
