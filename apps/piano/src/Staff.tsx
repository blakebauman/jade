import { useId, useLayoutEffect, useRef, useState } from "react";
import { degrees } from "./fingering.ts";
import { notes, pitch } from "./lessons.ts";
import type { BeatMap } from "./rhythm.ts";
import "./staff.css";

interface StaffProps {
	line: number[];
	step: number;
	names: boolean;
	fingers: boolean;
	labels: string[][];
	split?: boolean;
	beat?: number;
	score?: BeatMap;
	chords?: number[][];
	symbols?: string[];
	collected?: number[];
	resting?: boolean;
	missed: number[];
	wrong: boolean;
}

function durationName(length = 1) {
	return length === 4 ? "whole note" : length === 2 ? "half note" : "quarter note";
}

function describe(line: number[], score?: BeatMap, chords?: number[][], symbols?: string[]) {
	if (chords)
		return `Treble clef, quarter chords. ${chords.map((tones, i) => [symbols?.[i], tones.map(pitch).join(" and ")].filter(Boolean).join(" ")).join(", ")}`;
	if (!score) return `Treble clef, quarter notes. ${line.map(pitch).join(", ")}`;
	const events: string[] = [];
	line.forEach((note, i) => {
		events[score.starts[i] ?? i] = `${pitch(note)} ${durationName(score.lengths[i])}`;
	});
	for (const rest of score.rests) events[rest] = "quarter rest";
	return `Treble clef. ${events.filter(Boolean).join(", ")}`;
}

function ChordHeads({ tones, collected }: { tones: number[]; collected?: number[] }) {
	const offsets = tones.map((tone) => -0.5 * (degrees[tone] ?? 0));
	const low = Math.max(...offsets);
	const high = Math.min(...offsets);
	// Use a single stem spanning all heads. Leave the top row for the chord symbol.
	return (
		<>
			<path d={`M.585 ${low - 0.15}V${Math.max(-5.35, high - 3.3)}`} stroke="currentColor" strokeWidth=".13" />
			{tones.map((tone, index) => (
				<g key={tone} transform={`translate(0 ${offsets[index]})`} data-pitch={tone} data-collected={collected?.includes(tone)}>
					{degrees[tone] === 0 && <path d="M-1.03 0H1.03" stroke="currentColor" strokeWidth=".12" />}
					{notes[tone]?.includes("♯") && (
						<path d="M-1.44-1v2M-1.04-1.1v2M-1.71-.25l.95-.27M-1.71.5l.95-.27" stroke="currentColor" strokeWidth=".13" />
					)}
					<ellipse rx=".69" ry=".425" transform="rotate(-18)" />
				</g>
			))}
		</>
	);
}

export function Staff({
	line,
	step,
	names,
	fingers,
	labels,
	split = false,
	beat,
	missed,
	wrong,
	score,
	resting = false,
	chords,
	symbols,
	collected,
}: StaffProps) {
	const clip = useId();
	const host = useRef<HTMLDivElement>(null);
	const [{ width, height }, setSize] = useState({ width: 640, height: 140 });
	useLayoutEffect(() => {
		if (!host.current) return;
		const observer = new ResizeObserver(([entry]) => {
			if (entry?.contentRect.width && entry.contentRect.height) setSize(entry.contentRect);
		});
		observer.observe(host.current);
		return () => observer.disconnect();
	}, []);
	const space = Math.min(height / 10, width / 28);
	const text = Math.max(10, Math.min(space * 1.25, 26));
	const top = (height - space * 5) / 2 - (height < 70 && names ? 2 : 0);
	const clefWidth = Math.min(width * 0.19, space * 4.1);

	const gap = Math.max(45, Math.min(width * 0.14, space * 6.5));
	const start = Math.round(Math.max(width * 0.28, clefWidth + gap + 1.8 * space));
	const total = score?.total ?? line.length;
	const position = beat ?? score?.starts[step] ?? (step >= line.length ? total : step);
	const labelY = height - Math.max(2, height * (height < 70 ? 0.045 : 0.074));
	const activeRest = resting
		? score?.rests.reduce<number | undefined>(
				(closest, rest) => (closest === undefined || Math.abs(position - rest) < Math.abs(position - closest) ? rest : closest),
				undefined,
			)
		: undefined;
	const fingeringHints = labels.map(([label]) => (split ? label : label?.slice(1)));
	const cursorWidth = Math.min(gap * 0.81, Math.max(space * 3.5, 34));
	const bottom = top + 4 * space;
	const hand = labels[step]?.[0]?.startsWith("L") ? "left" : "right";
	const finger = String(fingeringHints[step]).replace(/^[LR]/, "");
	return (
		<div className="pd-staff" ref={host} data-rhythm={beat !== undefined}>
			<svg
				viewBox={`0 0 ${width} ${height}`}
				role="img"
				aria-describedby={`${clip}-note`}
				aria-label={describe(line, score, chords, symbols)}
			>
				<title id={`${clip}-note`}>
					{resting
						? "Quarter rest"
						: line[step] === undefined
							? "Phrase finished"
							: chords?.[step]
								? `Chord ${step + 1}, ${chords[step].map(pitch).join(" and ")}${collected?.length ? `. Played ${collected.map(pitch).join(", ")}` : ""}`
								: `Note ${step + 1}, ${pitch(line[step])}${score ? `, ${durationName(score.lengths[step])}` : ""}${fingers ? `, ${hand} hand finger ${finger}` : ""}`}
				</title>
				<defs>
					<clipPath id={clip}>
						<rect x={clefWidth} width={width - clefWidth} height={height} />
					</clipPath>
				</defs>
				<rect className="pd-playhead" x={start - cursorWidth / 2} y="2%" width={cursorWidth} height="96%" rx={cursorWidth * 0.28} />
				{[0, 1, 2, 3, 4].map((row) => (
					<path className="pd-rule" key={row} d={`M0 ${top + space * row}H${width}`} />
				))}
				<g transform={`translate(${clefWidth / 2} ${top + space * 3}) scale(${Math.min(space, clefWidth / 3.5)})`} fill="currentColor">
					<path d="M-.31.42C-1.39-.13.06-1.69.91-.57C1.64.38.38 1.7-.88.93C-2.13.15-.99-1.2-.14-2.05C.57-2.75 1.26-3.71.41-4.98C-.53-4.24-.36-3.08-.22-2.21L.5 1.93C.72 3.3-1.22 3.07-.66 2.13L-.41 2.33C-.7 2.86.47 3.06.34 1.95L-.10-2.27C-.3-3.38-.26-4.1.4-4.8C1.13-3.87-.47-2.7-1.18-1.9C-2.96.25-.91 1.85.54 1.23C1.86.66 1.73-1.21.44-1.36C-.9-1.51-1.52.1-.31.42Z" />
					<circle cx="-.48" cy="2.17" r=".36" />
				</g>
				<g clipPath={`url(#${clip})`}>
					<g className="pd-phrase" style={{ transform: `translateX(${start - position * gap}px)` }}>
						{Array.from({ length: Math.ceil(total / 4) }, (_, i) => {
							const end = Math.min(total, (i + 1) * 4);
							const x = (end - 0.5) * gap;
							return (
								<g key={end}>
									<path className="pd-rule" d={`M${x} ${top}v${space * 4}`} />
									{end === total && <path className="pd-end" d={`M${x + 5} ${top}v${space * 4}`} />}
								</g>
							);
						})}
						{score?.rests.map((rest) => {
							const x = rest * gap;
							const active = rest === activeRest;
							return (
								<g key={rest} className="pd-rest" data-now={active} data-past={!active && rest < position}>
									<path
										transform={`translate(${x} ${top + 2 * space}) scale(${space})`}
										fill="currentColor"
										d="M-.36-1.52L.42-.54C.54-.36.16-.2.07.07C.02.24.22.53.46.8C-.26.58-.44 1.02-.04 1.55C-.93.88-.56.32.18.61L-.39-.08C.09-.65.07-.8-.45-1.46Z"
									/>
									{names && (
										<text x={x} y={labelY} fontSize={Math.min(text, gap * 0.3)}>
											Rest
										</text>
									)}
								</g>
							);
						})}
						{line.map((note, i) => {
							const x = (score?.starts[i] ?? i) * gap;
							const length = score?.lengths[i] ?? 1;
							const degree = degrees[note] ?? 0;
							const y = bottom + space * (1 - degree * 0.5);
							const down = degree >= 6;
							const sharp = notes[note]?.includes("♯");
							const miss = missed.includes(i);
							const chord = chords?.[i];
							const symbol = symbols?.[i];
							const noteLabel = chord ? chord.map((n) => notes[n]).join(" ") : note === 12 ? "C5" : notes[note];
							return (
								<g
									key={i}
									data-index={i}
									data-now={!resting && i === step}
									data-length={length}
									data-error={miss || (wrong && !resting && i === step)}
									data-past={i < step}
									className="pd-quarter"
								>
									{chord ? (
										<g transform={`translate(${x} ${bottom + space}) scale(${space})`} fill="currentColor">
											<ChordHeads tones={chord} collected={i === step ? collected : undefined} />
										</g>
									) : (
										<g transform={`translate(${x} ${y}) scale(${space})`} fill="currentColor">
											{degree === 0 && <path d="M-1.03 0H1.03" stroke="currentColor" strokeWidth=".12" />}
											{sharp && (
												<path d="M-1.44-1v2M-1.04-1.1v2M-1.71-.25l.95-.27M-1.71.5l.95-.27" stroke="currentColor" strokeWidth=".13" />
											)}
											{length === 4 ? (
												<ellipse rx=".38" ry=".42" transform="scale(1.7 1)" fill="none" stroke="currentColor" strokeWidth=".22" />
											) : length === 2 ? (
												<ellipse rx=".59" ry=".38" transform="rotate(-22)" fill="none" stroke="currentColor" strokeWidth=".2" />
											) : (
												<ellipse rx=".69" ry=".48" transform="rotate(-22)" />
											)}
											{length !== 4 && <path d={down ? "M-.585 .15V3.3" : "M.585-.15V-3.3"} stroke="currentColor" strokeWidth=".13" />}
										</g>
									)}
									{names && (
										<text x={x} y={labelY} fontSize={chord ? Math.min(text, gap * 0.25) : text}>
											{noteLabel}
										</text>
									)}
									{symbol ? (
										<text x={x} y={Math.max(text, height * 0.165)} fontSize={text}>
											{symbol}
										</text>
									) : (
										!chord &&
										fingers && (
											<text x={x} y={Math.max(text, height * 0.165)} fontSize={text * 0.91}>
												{fingeringHints[i]}
											</text>
										)
									)}
									{miss && <path d={`M${x + space + 5} ${y - 3}l6 6m0 -6l-6 6`} stroke="currentColor" strokeWidth="2" />}
								</g>
							);
						})}
					</g>
				</g>
			</svg>
		</div>
	);
}
