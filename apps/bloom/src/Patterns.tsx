import { Check } from "lucide-react";
import { patternKeys, patterns, type Symmetry } from "./symmetry.ts";

export function PatternPicker({
	current,
	select,
	guide,
	toggle,
	restricted,
}: {
	current: Symmetry;
	select: (value: Symmetry) => void;
	guide: boolean;
	toggle: () => void;
	restricted: boolean;
}) {
	return (
		<>
			<p>Draw once to repeat each brush or eraser stroke. Undo removes the whole stroke.</p>
			<div className="pb-patterns">
				{patternKeys.map((key) => (
					<button key={key} type="button" aria-pressed={key === current} onClick={() => select(key)}>
						<svg viewBox="-52 -52 104 104" aria-hidden="true">
							{patterns[key].bases.map(([a, b, c, d]) => (
								<path
									key={[a, b, c, d].join()}
									transform={`matrix(${a} ${c} ${b} ${d} 0 0)`}
									fill={d < 0 ? "#41b6a8" : "#9659cd"}
									d="M2 -7 Q1 -36 15 -44 Q20 -23 2 -7Z"
								/>
							))}
						</svg>
						{patterns[key].name}
						{current === key && <Check />}
					</button>
				))}
			</div>
			<label>
				Show guides
				<input type="checkbox" checked={guide} onChange={toggle} />
			</label>
			{restricted && <p>Lock Lines keeps every mark in the shape you start in. Turn it off to draw across the page.</p>}
		</>
	);
}
export function Guides({ pattern }: { pattern: Symmetry }) {
	const { axes } = patterns[pattern];
	if (!axes) return null;
	return (
		<svg className="pb-guides" viewBox="0 0 1000 1000" aria-hidden="true">
			{Array.from({ length: axes }, (_, i) => (i * 180) / axes + (pattern === "flip" ? 90 : 0)).map((angle) => (
				<path key={angle} d="M500 -210V1210" transform={`rotate(${angle} 500 500)`} vectorEffect="non-scaling-stroke" />
			))}
			<circle cx="500" cy="500" r="7" fill="#745790" />
		</svg>
	);
}
