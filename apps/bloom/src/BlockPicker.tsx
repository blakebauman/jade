import { Check } from "lucide-react";
import { type BlockLevel, heights } from "./blocks.ts";

// A miniature of the three lit faces in the reveal, using the selected ink.
export function BlockPicker({
	level,
	select,
	color,
	eraseBlocks,
}: {
	eraseBlocks: boolean;
	level: BlockLevel;
	select: (level: BlockLevel) => void;
	color: string;
}) {
	return (
		<>
			<p>Tap or drag with Fill to build blocks at this height. Turn your picture in Reveal to see the sides.</p>
			<div className="pb-levels">
				{(Object.keys(heights) as BlockLevel[]).map((key) => (
					<button key={key} type="button" aria-pressed={key === level} onClick={() => select(key)}>
						<svg viewBox="0 0 110 94" aria-hidden="true">
							{(key === "Auto" ? [18, 54, 32] : [10 + heights[key] * 0.29]).map((height, i) => {
								const x = key === "Auto" ? 23 + 32 * i : 55,
									w = key === "Auto" ? 15 : 28,
									h = w / 2,
									y = 70 - height;
								return (
									<g key={height} fill={color}>
										<path d={`M${x - w} ${y} l${w} ${h} ${w} -${h} v${height} l-${w} ${h} -${w} -${h}Z`} />
										<path fill="#241743" opacity=".3" d={`M${x} ${y + h} l${w} -${h} v${height} l-${w} ${h}Z`} />
										<path d={`M${x - w} ${y} l${w} -${h} ${w} ${h} -${w} ${h}Z`} />
										<path fill="white" opacity=".25" d={`M${x - w} ${y} l${w} -${h} ${w} ${h} -${w} ${h}Z`} />
									</g>
								);
							})}
						</svg>
						{key}
						{key === level && <Check />}
					</button>
				))}
			</div>
			<p>
				Auto gives each square its own height. {eraseBlocks ? "Drag the eraser to remove blocks." : "The eraser is set to brush mode."}{" "}
				Change the eraser in Studio settings.
			</p>
		</>
	);
}
