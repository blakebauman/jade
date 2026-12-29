import { type GradeResult, gradeAttempt } from "@jade/core";
import { checkAnswer, divFact, mulFact } from "@jade/core/math";
import { ArrowRight, BookOpen, Calculator, Check, Delete, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Keypad } from "./math/Keypad.tsx";
import { ProblemRow } from "./math/ProblemRow.tsx";
import { AnswerRow } from "./round/AnswerRow.tsx";
import { buildBank, TileBank } from "./round/TileBank.tsx";

const puzzles = [
	{ word: "trail", clue: "A path through the woods for hiking or biking." },
	{ word: "robot", clue: "A machine that can follow instructions, like the little helper in Havoc Lab." },
	{ word: "flame", clue: "The bright, dancing part of a campfire." },
];
const problems = [mulFact(6, 7), divFact(4, 8), mulFact(9, 3)];

function SpellingPreview() {
	const [index, setIndex] = useState(0);
	const { word, clue } = puzzles[index]!;
	const bank = buildBank(word, index + 1);
	const [used, setUsed] = useState<number[]>([]);
	const [grade, setGrade] = useState<GradeResult | null>(null);
	const typed = used.map((i) => bank[i]).join("");
	function edit(next: number[]) {
		setUsed(next);
		setGrade(null);
	}
	return (
		<>
			<p className="text-center text-pretty" aria-live="polite">
				{clue}
			</p>
			<AnswerRow
				typed={typed}
				target={word}
				phase={grade?.correct ? "correct" : grade ? "retry" : "spelling"}
				grade={grade}
				showLength
				checkNonce={index}
				onTileClick={grade?.correct ? undefined : (i) => edit(used.filter((_, position) => position !== i))}
			/>
			<p role="status" className="text-center text-sm">
				{grade?.correct ? "Spot on!" : grade ? "Try again. Tap a letter to remove it." : "Tap the letters in order."}
			</p>
			{grade?.correct ? (
				<button
					className="key"
					data-variant="go"
					type="button"
					onClick={() => {
						edit([]);
						setIndex((index + 1) % puzzles.length);
					}}
				>
					Next word <ArrowRight size={18} aria-hidden />
				</button>
			) : (
				<>
					<TileBank bank={bank} used={used} disabled={typed.length === word.length} onPick={(i) => edit([...used, i])} />
					<div className="flex w-full flex-wrap justify-center gap-2">
						<button className="key" type="button" aria-label="Clear" disabled={!used.length} onClick={() => edit([])}>
							<RotateCcw size={19} aria-hidden />
						</button>
						<button className="key" type="button" aria-label="Delete" disabled={!used.length} onClick={() => edit(used.slice(0, -1))}>
							<Delete size={21} aria-hidden />
						</button>
						<button
							className="key grow"
							data-variant="check"
							type="button"
							disabled={typed.length !== word.length || !!grade}
							onClick={() => setGrade(gradeAttempt(word, typed))}
						>
							<Check size={19} aria-hidden />
							Check
						</button>
					</div>
				</>
			)}
		</>
	);
}

function MathPreview() {
	const [index, setIndex] = useState(0);
	const [typed, setTyped] = useState("");
	const [result, setResult] = useState<"right" | "wrong" | undefined>();
	const problem = problems[index]!;
	return (
		<>
			<ProblemRow problem={problem} typed={typed} law={result} />
			<p className="text-center text-sm" role="status">
				{result === "right" ? "Spot on!" : result === "wrong" ? problem.explain : "Use the keypad to solve it."}
			</p>
			{result === "right" ? (
				<button
					type="button"
					className="key"
					data-variant="go"
					onClick={() => {
						setTyped("");
						setResult(undefined);
						setIndex((index + 1) % problems.length);
					}}
				>
					Next problem <ArrowRight size={18} aria-hidden />
				</button>
			) : (
				<Keypad
					compact
					extra={[]}
					canCheck={!!typed && !result}
					onKey={(key) => {
						setTyped(result ? key : (typed + key).slice(0, 3));
						setResult(undefined);
					}}
					onBackspace={() => {
						setTyped(typed.slice(0, -1));
						setResult(undefined);
					}}
					onCheck={() => setResult(checkAnswer(problem.answer, typed).correct ? "right" : "wrong")}
				/>
			)}
		</>
	);
}

/** Standalone samples. Never start or save a child's round on the public page. */
export function LearnPreview() {
	const [math, setMath] = useState(false);
	return (
		<>
			<div>
				<h2>Try a practice round</h2>
				<p className="max-w-[40ch] text-pretty text-page-muted">
					Use a clue to spell a word from the games, or try a times table. No sign-in needed.
				</p>
				<fieldset className="mt-6 flex flex-wrap gap-2" aria-label="Choose a subject">
					<button type="button" className="key" aria-pressed={!math} onClick={() => setMath(false)}>
						<BookOpen aria-hidden size={19} /> Spelling
					</button>
					<button type="button" className="key" aria-pressed={math} onClick={() => setMath(true)}>
						<Calculator aria-hidden size={19} /> Math
					</button>
				</fieldset>
			</div>
			<fieldset className="sample-board" aria-label={math ? "Math preview" : "Spelling preview"}>
				{math ? <MathPreview /> : <SpellingPreview />}
			</fieldset>
		</>
	);
}
