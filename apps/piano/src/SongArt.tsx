import { useId } from "react";

function Sailboat() {
	return (
		<>
			<path fill="#ffc893" d="M0 29l43 7 42-3 26 8-53 1zm189 5 43-13 88 1v6zM74 52l38-3 31 4z" />
			<circle cx="133" cy="66" r="23" fill="#fff4c3" />
			<path fill="#b75d82" d="M0 46l72 7 58 30 42-7 65-30 83-8v49H0z" />
			<path fill="#613b70" d="M0 39l57 22 25 2 45 22H0zm320-4-42 24-42 6-44 20h128z" />
			<path fill="#342958" d="M0 53l36 18 38 3 35 14H0zm320 4-54 13-45 17h99z" />
			<path
				fill="#fff2bf"
				d="M111 86h48l-35 2zm18 4h22l-9 2h-27zm-10 5h26l-14 3h-22zm15 6h15l-39 3zm-17 8h25l-14 2h-23zm13 7h24l-42 3zm-23 9h34l-12 2H94z"
			/>
			<path fill="#ffe4af" d="M182 30q-4 28-33 61l32-5z" />
			<path fill="#fff8de" d="M185 41v46l26 3q-15-18-26-49" />
			<path fill="#312046" d="M182 26h2v70h-2zM146 93l65 1-11 8h-44zm6 14 49-2-16 4zm17 6h27l-33 2zm11 6h21l-44 2z" />
			<path fill="#b83e6a" d="M181 27l-17 4 17 3z" />
			<path fill="#2b2147" d="M0 104l62 16 51 20H0zm320 5-75 13-42 18h117z" />
			<path fill="none" stroke="#4c305b" strokeWidth="2" d="M89 29q6-1 9 4 2-6 9-7m-25 16q4 0 6 3 1-4 5-4" />
		</>
	);
}

function Train() {
	return (
		<>
			<circle cx="116" cy="34" r="17" fill="#fff5df" />
			<path fill="#7953a9" d="M0 46l36 20 51-27 40 25 34-18 27 18 51-42 81 40v78H0z" />
			<path fill="#bd96dc" d="M198 56l41-34 32 16-24-5 5 9-16-10-3 8-5-4zM61 53l26-14 21 13-19-7-5 6 1-7z" />
			<path fill="#49357d" d="M0 34l95 39 39-15 55 28 55-32 22 8 54-26v104H0z" />
			<path fill="#20194b" d="M0 78H320v62H0z" />
			{[-8, 34, 76, 118, 160, 202, 244, 286].map((x) => (
				<path key={x} fill="#8258a4" d={`M${x} 140v-33a17 17 0 0 1 34 0v33z`} />
			))}
			<path fill="#181339" d="M0 107l63-12 76 45H0zm320-19-63 14-56 38h119z" />
			<path fill="#decafa" opacity=".82" d="M188 58q-19-4-29-18c-19-1-16-17-34-17 16-10 30 1 38 9q15 3 16 15z" />
			<path fill="#17112d" d="M0 76h320v3H0zm36-19h47v19H36zm50 0h47v19H86zm50 0h27v19h-27zm30-3h17v7h5v-5h-2v-4h10v4h-2v5h6v9l6 6h-40z" />
			<path fill="#ffdc94" d="M200 63v5l71 6-11-17z" opacity=".48" />
			{[43, 53, 63, 73, 93, 103, 113, 123, 141, 151, 171, 196].map((x) => (
				<rect key={x} x={x} y={x === 196 ? 63 : 60} width="5" height="7" rx="1" fill="#ffe2a8" />
			))}
			<path stroke="#d78cb7" strokeWidth="2" d="M36 71h158" />
		</>
	);
}

function Lighthouse({ aurora }: { aurora: string }) {
	return (
		<>
			<path fill={aurora} d="M0 4Q74 55 133 22T247 7L320 0V40Q257 18 218 36T95 67L0 79z" />
			<path fill={aurora} opacity=".7" d="M0 12Q104 63 160 29T320 12v47Q245 14 180 49T0 95z" />
			<path fill="#24647b" d="M0 51l38 24 34-7 45 22H0zm320 9-55 13-24-8-34 23h113z" />
			<path fill="#122e50" d="M0 67l41 16 43 7H0zm320 5-42 11-15 5h57zM83 140l16-16 32-10 12-15 21-9 46 5 17 15 28 3 38 27z" />
			<path fill="#1f4960" d="M137 105l23-16 41 1 22 13-24-6-26 8-12-6z" />
			<path fill="#fff1bd" opacity=".57" d="M170 41L0 28v47l170-30zm12 0 138-14v39L182 45z" />
			<path fill="#f9efe0" d="M169 49h14l6 45h-26z" />
			<path fill="#cf4570" d="M168 57h16l1 9h-18zm-3 20h22l1 9h-24z" />
			<path fill="#323665" opacity=".5" d="M178 49h5l6 45h-9z" />
			<path fill="#0f2141" d="M164 36l12-11 12 11zM167 36h18v12h4v4h-26v-4h4zm6 51h6v7h-6z" />
			<path fill="#fff2b3" d="M170 37h12v10h-12zM48 98h65l-28 2zm6 8h72l-53 2zm-39 8h78l-44 3zm211-17h47l-18 2zm19 9h62l-40 2z" />
			<path fill="#101e39" d="M0 108l44 11 18 21H0zm320-6-30 14-16 24h46zM88 140l48-22 21 1 26 21z" />
		</>
	);
}

const skies = [
	["#6a4a9e", "#ffb49e"],
	["#153451", "#70bfa8"],
	["#483077", "#ffaab7"],
	["#934679", "#ffcd9a"],
	["#151639", "#9180da"],
	["#22194e", "#348782"],
];

function Vista({ index }: { index: number }) {
	return (
		<>
			<circle cx={index === 7 ? 160 : 204} cy={index === 7 ? 54 : 47} r={index === 7 ? 37 : 23} fill="#fff4d6" opacity=".88" />
			<path d="M0 42L46 72 80 58 128 96 186 65 219 85 280 44 320 61V140H0Z" fill="#433363" opacity=".54" />
			<path d="M0 82Q78 59 153 98T320 67V140H0Z" fill="#352855" opacity=".8" />
			<path d="M0 86Q62 115 174 106T320 101V140H0Z" fill="#211b42" />
			{index === 3 && (
				<>
					<path d="M159 44Q205 86 163 93T116 144" fill="none" stroke="#fff3eb" strokeWidth="1.5" />
					<path d="M160 12L195 42 152 85 125 30Z" fill="#fff6d6" />
					<path d="M160 12L159 36 125 30ZM159 36L195 42 152 85Z" fill="#cf4878" />
					<path d="M177 75l16-4-6 13-9-16 17 11M148 97l17-8-2 13-14-15 17 7" fill="#e86c94" />
				</>
			)}
			{index === 4 && (
				<>
					{Array.from({ length: 27 }, (_, i) => (
						<path key={i} d={`M${74 + i * 7} ${(i * 31) % 91}l-3 9`} stroke="#cbfff4" opacity=".64" />
					))}
					<path d="M165 34v68q0 14-13 10-6-1-6-9" stroke="#ffe2be" fill="none" strokeWidth="4" />
					<path d="M111 74q14-76 108 0-17-9-29 2-26-11-51 0-14-11-28-2Z" fill="#ef7898" />
					<path d="M139 76Q142 40 165 39Q187 42 190 76Q164 65 139 76" fill="#ffcfb8" />
					{[104, 135, 190, 220].map((x) => (
						<ellipse key={x} cx={x} cy={113 + (x % 17)} rx="17" ry="2" fill="none" stroke="#8ddac8" />
					))}
				</>
			)}
			{index === 5 && (
				<>
					<path d="M0 109q82-30 148 5T320 100V140H0Z" fill="#a58cca" />
					<path d="M146 79L155 98H170L180 79" stroke="#241c48" strokeWidth="2" fill="none" />
					<path d="M153 94h19l-3 13h-13Z" fill="#402447" />
					<path d="M149 83C77 11 233-20 193 65L178 83Z" fill="#ffeed9" />
					<path
						d="M149 83C97 34 145 13 163 16Q126 34 155 83ZM163 16Q211 36 178 83H171Q190 41 163 16M163 16Q148 41 161 83H167Q174 49 163 16"
						fill="#c84374"
					/>
				</>
			)}
			{index === 6 && (
				<>
					<path d="M145 111L153 49h18l9 62Z" fill="#ffeacb" />
					<path d="M142 52L162 31 182 52ZM156 111V96a6 6 0 0 1 12 0V111Z" fill="#45274e" />
					{[22, 112, 202, 292].map((a) => (
						<path key={a} transform={`rotate(${a} 162 53)`} d="M160 53V9H174L165 45V53Z" fill="#32244a" />
					))}
					<circle cx="162" cy="53" r="5" fill="#f0ad96" />
					<path d="M0 120Q182 90 320 122v18H0" fill="#875279" />
				</>
			)}
			{index === 7 && (
				<>
					<path d="M110 9Q158 26 226 6M139 15V48M182 16V61" fill="none" stroke="#261c46" strokeWidth="3" />
					{[139, 182].map((x) => (
						<g key={x} transform={`translate(${x} ${x === 139 ? 40 : 52})`}>
							<circle cy="31" r="6" fill="#ffcf95" />
							<path d="M-22 31Q-14 25-14 14A14 14 0 0 1 14 14Q14 25 22 31Z" fill="#4a336d" />
							<path d="M-16 26H16" stroke="#ffcf95" strokeWidth="3" />
						</g>
					))}
				</>
			)}
			{index === 8 && (
				<>
					{[0, 1, 2].map((i) => (
						<g key={i} transform={`translate(${121 + i * 37} ${58 + (i % 2) * 16})`}>
							<path d="M0 0L85-59 4 3Z" fill="#e1fff2" opacity=".74" />
							<path d="M0-14L3-3 13 0 3 3 0 14-3 3-13 0-3-3Z" fill="#fff9e6" />
						</g>
					))}
					<path d="M105 140L172 87 183 97 209 73 260 140Z" fill="#191d3e" />
					<path d="M189 92L209 73 226 95 209 85 207 91 201 85Z" fill="#9ed7d9" />
				</>
			)}
			<path d="M0 92l90 27 39 21H0zm320-4-78 18-52 34h130z" fill="#171532" />
		</>
	);
}

export function SongArt({ index }: { index: number }) {
	const id = useId();
	const train = index === 1;
	const sunset = index === 0;
	const sky = skies[index - 3] ?? (sunset ? ["#954783", "#ffb172"] : train ? ["#211644", "#dc83ce"] : ["#091b43", "#338e95"]);
	return (
		<svg viewBox="0 0 320 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true" width="100%" height="100%">
			<defs>
				<linearGradient id={id} x2="0" y2="1">
					<stop stopColor={sky[0]} />
					<stop offset=".6" stopColor={sky[1]} />
					<stop offset="1" stopColor={sky[0]} />
				</linearGradient>
				<linearGradient id={`${id}a`} x2=".16" y2="1">
					<stop stopColor="#84ffe2" />
					<stop offset="1" stopColor="#30ffd4" stopOpacity="0" />
				</linearGradient>
			</defs>
			<path fill={`url(#${id})`} d="M0 0h320v140H0z" />
			{!sunset &&
				Array.from({ length: 45 }, (_, n) => n + 1).map((n) => (
					<circle key={n} cx={(n * 93) % 320} cy={(n * n * 23) % 61} r={n % 6 === 0 ? 1.3 : 0.7} fill="#fff" />
				))}
			{index >= 3 ? <Vista index={index} /> : sunset ? <Sailboat /> : train ? <Train /> : <Lighthouse aurora={`url(#${id}a)`} />}
		</svg>
	);
}
