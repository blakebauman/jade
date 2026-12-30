import { Headphones } from "lucide-react";
import { useId } from "react";
import "./reward.css";

export function PackReward({ name, preview }: { name: string; preview: () => void }) {
	const id = useId();
	const metal = `url(#${id}-trim)`;
	return (
		<div className="pf-reward">
			<svg className="pf-flight-case" viewBox="0 0 112 100" aria-hidden="true">
				<defs>
					<linearGradient id={`${id}-trim`} x2="0" y2="1">
						<stop stopColor="#fff" />
						<stop offset=".4" stopColor="#98a0c6" />
						<stop offset=".55" stopColor="#545579" />
						<stop offset=".9" stopColor="#bfc1de" />
						<stop offset="1" stopColor="#525370" />
					</linearGradient>
					<linearGradient id={`${id}-shell`} x2=".7" y2="1">
						<stop stopColor="#635888" />
						<stop offset=".4" stopColor="#343250" />
						<stop offset="1" stopColor="#18152d" />
					</linearGradient>
				</defs>
				<ellipse cx="56" cy="92" rx="45" ry="5" fill="#070613" />
				<g className="pf-case-lid">
					<rect x="15" y="30" width="82" height="33" rx="5" fill={metal} stroke="#100f19" strokeWidth="2" />
					<rect x="19" y="34" width="74" height="27" rx="3" fill="#1a1830" stroke="#090716" strokeWidth="2" />
					<path d="M22 37h68v20H22z" fill="none" stroke="#7972a4" strokeDasharray="2 2" />
				</g>
				<path d="M15 56h82l4 9H11z" fill="#090715" stroke={metal} strokeWidth="3" />
				<g className="pf-case-disc">
					<circle cx="56" cy="37" r="31" fill="#0d0a21" stroke="currentColor" strokeWidth="2" />
					{[16, 19, 22, 25, 28].map((r) => (
						<circle key={r} cx="56" cy="37" r={r} stroke="#453f63" fill="none" />
					))}
					<path d="M56 37 29 23Q35 13 47 8ZM56 37l27 14q-6 10-18 15Z" fill="#eceeff" opacity=".32" />
					<path d="M56 37 32 19 36 15ZM56 37 80 55 76 59Z" fill="#fff" opacity=".44" />
					<circle cx="56" cy="37" r="13" fill="currentColor" />
					<circle cx="56" cy="37" r="10" fill="none" stroke="#080819" opacity=".4" />
					<circle cx="56" cy="37" r="4" fill="#100d27" stroke="#fff" />
				</g>
				<rect x="10" y="63" width="92" height="29" rx="4" stroke={metal} strokeWidth="3" fill={`url(#${id}-shell)`} />
				<path d="M17 62h78" stroke="currentColor" strokeWidth="3" />
				<rect x="43" y="71" width="26" height="13" rx="3" fill="#131127" stroke="#706987" />
				<path d="M48 80v-4m4 6v-9m4 7v-4m4 5v-7m4 6v-4" stroke="currentColor" strokeWidth="2" />
				{[23, 77].map((x) => (
					<g key={x} transform={`translate(${x},61)`}>
						<rect width="12" height="20" rx="2" fill={metal} stroke="#0c0a1e" />
						<rect x="2" y="5" width="8" height="8" rx="1" fill="#211d38" />
						<rect x="3" y="3" width="6" height="7" fill={metal} />
						<circle cx="6" cy="16" r="1.5" fill="#282539" />
					</g>
				))}
				<path
					className="pf-case-glints"
					fill="#fff"
					d="M16 13l2 7 6 2-6 2-2 7-2-7-6-2 6-2ZM91 5l2 8 8 2-8 2-2 8-2-8-8-2 8-2ZM103 33l1 4 5 1-5 1-1 4-1-4-5-1 5-1Z"
				/>
			</svg>
			<div role="status">
				<small>Pack unlocked</small>
				<strong>{name}</strong>
			</div>
			<button type="button" aria-label={`Preview ${name}`} onClick={preview}>
				<Headphones aria-hidden="true" />
				<span>Preview</span>
			</button>
		</div>
	);
}
