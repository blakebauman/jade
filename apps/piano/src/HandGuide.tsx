import { pitch } from "./lessons.ts";
import "./guide.css";

const tips = [
	[14, 56],
	[34, 21],
	[55, 12],
	[76, 19],
	[97, 35],
] as const;
const names = ["thumb", "index", "middle", "ring", "pinky"];

export function HandGuide({ sides, keys, labels, collected }: { sides: string[]; keys: number[]; labels: string[]; collected: number[] }) {
	return (
		<div className="pd-hands" data-pair={sides.length === 2}>
			{sides.map((side) => {
				const left = side === "L";
				const hand = left ? "Left" : "Right";
				const instructions = labels.flatMap((label, i) =>
					label.startsWith(side) ? [names[Number(label[1]) - 1] + " on " + pitch(keys[i]!)] : [],
				);
				return (
					<svg key={side} viewBox="0 0 112 112" role="img" aria-label={[hand + " hand", ...instructions].join(", ")}>
						<path
							transform={left ? "translate(112 0) scale(-1 1)" : undefined}
							d="M40 104 Q38 96 29 89 L7 62 Q2 50 16 48 L26 56 L26 22 Q26 11 36 13 Q43 13 43 23 V44 H46 V12 Q46 2 55 2 Q64 2 64 12 V44 H67 V19 Q67 10 76 10 Q85 10 85 19 V48 H89 V35 Q89 26 97 26 Q106 26 105 37 L103 73 Q102 85 92 96 L91 104 Q65 110 40 104Z"
							fill="#464067"
							stroke="#a299c8"
							strokeWidth="1.4"
						/>
						{tips.map(([x, y], i) => {
							const label = side + (i + 1);
							const at = labels.indexOf(label);
							return (
								<g key={label} transform={`translate(${left ? 112 - x : x} ${y})`}>
									<g className="pd-tip" data-finger={label} data-on={at >= 0} data-played={at >= 0 && collected.includes(keys[at]!)}>
										<circle r="10" />
										<text y="5">{i + 1}</text>
									</g>
								</g>
							);
						})}
						<text x={left ? 47 : 65} y="86">
							{hand}
						</text>
					</svg>
				);
			})}
		</div>
	);
}
