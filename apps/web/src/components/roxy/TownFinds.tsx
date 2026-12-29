import type { Find } from "@jade/core/roxy";
import {
	Apple,
	Bone,
	BookOpen,
	Bug,
	Carrot,
	Earth,
	Feather,
	Fish,
	Gift,
	Heart,
	type LucideIcon,
	Nut,
	Pencil,
	Shell,
	Star,
	Tangent,
} from "lucide-react";
import "./town.css";

const art: Record<string, LucideIcon> = {
	"park-acorn": Nut,
	"park-shell": Shell,
	"park-ladybug": Bug,
	"park-feather": Feather,
	"petshop-bone": Bone,
	"petshop-yarn": Tangent,
	"petshop-carrot": Carrot,
	"petshop-fishfood": Fish,
	"petshop-collar": Heart,
	"school-pencil": Pencil,
	"school-star": Star,
	"school-apple": Apple,
	"school-book": BookOpen,
	"school-globe": Earth,
};

export function FindMark({ find }: { find: Find }) {
	if (find.id === "park-kite")
		return (
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
				<path d="m3 6 9-4 7 7-11 8zM3 6l16 3M12 2 8 17c1 7 8-2 10 5" />
			</svg>
		);
	const Icon = art[find.id] ?? Gift;
	return <Icon aria-hidden />;
}

export function TownFinds({ finds, found }: { finds: readonly Find[]; found: ReadonlySet<string> }) {
	const count = finds.filter((f) => found.has(f.id)).length;
	return (
		<span className="town-finds">
			<span className="find-slots" aria-hidden>
				{finds.map((f) => (
					<span key={f.id} className="find-slot" data-found={found.has(f.id) || undefined}>
						{found.has(f.id) && <FindMark find={f} />}
					</span>
				))}
			</span>
			<span>
				{count} of {finds.length} found
			</span>
		</span>
	);
}
