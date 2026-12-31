import "@fontsource-variable/lexend";
import {
	AudioLines,
	CheckSquare,
	ChevronDown,
	ChevronRight,
	Headphones,
	ListMusic,
	Mic,
	Music2,
	Piano,
	RotateCcw,
	Route,
	Settings2,
	Square,
	Volume2,
	VolumeX,
	X,
} from "lucide-react";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { Instrument } from "./audio.ts";
import { type Bookmark, loadBookmarks, type Mode } from "./bookmarks.ts";
import { CourseMap } from "./CourseMap.tsx";
import { drill, type Exercise, nextDrill, noteHint, placement, recommend } from "./coaching.ts";
import { fingering } from "./fingering.ts";
import { HandGuide } from "./HandGuide.tsx";
import { accuracy, handLabel, initial, lessons, letters, notes, type Part, pitch, play, readScores } from "./lessons.ts";
import { listenToPiano } from "./mic.ts";
import { PathPanel } from "./PathPanel.tsx";
import { nextPassage, type Passage, selectPassage } from "./passage.ts";
import { assess, creditFavorite, levels, loadPath, type Profile, plan, remaining, rollDay, stages, today } from "./path.ts";
import { usePedal } from "./pedal.ts";
import { type Quality, qualityModes } from "./quality.ts";
import { RecitalReport } from "./RecitalReport.tsx";
import { loadRecitals, recitalScore } from "./recital.ts";
import { beatMap, grade, holdTime, type Outcome, rhythmScore, tempoAdvice, tempos } from "./rhythm.ts";
import { SongShelf } from "./SongShelf.tsx";
import { Staff } from "./Staff.tsx";
import { bassAt, catalog, loadPerformances, openSongs, sectionAt, songs } from "./songbook.ts";
import { mountStage, slots } from "./stage.ts";
import { harmony, touchVelocity } from "./studio.ts";
import { TimingReview } from "./TimingReview.tsx";
import "./piano.css";
import "./studio.css";

interface Props {
	saveKey: string;
	paused: boolean;
	muted?: boolean;
	onFinish?: (accuracy: number, lesson: number) => void;
}
export function PianoDrift(props: Props) {
	return <Studio key={props.saveKey} {...props} />;
}
function attempt(saved: Bookmark) {
	return { step: saved.step, misses: saved.misses, last: -1 };
}
function Studio({ saveKey, paused, muted = false, onFinish }: Props) {
	const key = saveKey + ".bookmarks";
	const [bookmarks, setBookmarks] = useState(() => loadBookmarks(key));
	const [opening] = useState(() => bookmarks[0]);
	const [resumed, setResumed] = useState(!!opening);
	const [index, setIndex] = useState(opening?.index ?? 0),
		[free, setFree] = useState(false);
	const [scores, setScores] = useState(() => readScores(saveKey));
	const [state, setState] = useState(() => (opening ? attempt(opening) : initial));
	const [demo, setDemo] = useState(-1);
	const [quiet, setQuiet] = useState(false);
	const [panel, setPanel] = useState<"Lessons" | "Songs" | "Settings" | "My path" | "Play mode" | null>(null);
	const [mode, setMode] = useState<Quality>("Auto");
	const [midi, setMidi] = useState<MIDIAccess>(),
		[status, setStatus] = useState("");
	const [instrument] = useState(() => new Instrument());
	const canvas = useRef<HTMLCanvasElement>(null),
		board = useRef<HTMLDivElement>(null);
	const stage = useRef<ReturnType<typeof mountStage>>(undefined);
	const dialog = useRef<HTMLDialogElement>(null);
	const [held, setHeld] = useState<number[]>([]);
	const pathKey = saveKey + ".path";
	const [profile, setProfile] = useState(() => loadPath(pathKey));
	const { guide, names, fingers, left } = profile;
	const [training, setTraining] = useState<Passage>();
	const [offer, setOffer] = useState<Passage>();
	const autoPass = useRef(false);
	const tempo = training?.tempo ?? profile.tempo;
	const schedule = useMemo(() => plan(profile), [profile, panel]);
	const [exercise, setExercise] = useState<Exercise>();
	const checking = exercise?.kind === "check";
	const [stageId, setStageId] = useState(opening?.stageId ?? -1);
	const [style, setStyle] = useState<Mode | "Perform">(opening?.style ?? "Follow");
	const [range, setRange] = useState(opening?.range ?? [0, 0]);
	const [loop, setLoop] = useState(opening?.loop ?? true);
	const [repeats, setRepeats] = useState(opening?.repeats ?? 0);
	const split = profile.split;
	const clickBeat = useRef(-4);
	const countIn = useRef(0);
	const [beat, setBeat] = useState<number>();
	const [feedback, setFeedback] = useState("");
	const [missed, setMissed] = useState<number[]>(opening?.missed ?? []);
	const [mic, setMic] = useState(false);
	const [micError, setMicError] = useState("");
	const stopMic = useRef<(() => void) | undefined>(undefined);
	const micToken = useRef(0);
	const micRelease = useRef<number | undefined>(undefined);
	const started = useRef<number | undefined>(undefined);
	const history = useRef<number[]>(missed);
	const outcomes = useRef<Outcome[]>([...(opening?.outcomes ?? [])]);
	const [review, setReview] = useState<Outcome[]>([]);
	const gaps = useRef<number[]>([]);
	const retries = useRef<number[]>([]);
	const [suggestion, setSuggestion] = useState<ReturnType<typeof nextDrill>>();
	const timing = useRef({ last: 0, seconds: opening?.seconds ?? 0 });
	const lesson = catalog[index] ?? lessons[0]!;
	const songId = index - lessons.length;
	const song = exercise ? undefined : songs[songId];
	const [shelfStart, setShelfStart] = useState(-1);
	const recitalKey = saveKey + ".recitals";
	const [recitals, setRecitals] = useState(() => loadRecitals(recitalKey));
	const performing = style === "Perform" && !!song && !free && !training;
	const songKey = saveKey + ".songs";
	const [unlocked, setUnlocked] = useState<number>();
	const [performances, setPerformances] = useState(() => loadPerformances(songKey));
	const sectionId = !training && song && style === "Practice" ? sectionAt(song, range) : -1;
	const phrase = song?.sections[sectionId];
	const title = exercise?.title ?? lesson.title;
	const tip = lesson.tip;
	const practice = style === "Practice" && !free && !training;
	const offset = training?.from ?? (practice ? range[0]! : 0);
	const rhythm = (performing || !!training || style === "Rhythm") && !free;
	const hands = lesson.hands && !exercise && !free;
	const paired = hands && !!lesson.chords;
	const [part, setPart] = useState<Part>(opening?.part ?? "Both");
	const solo = paired && practice && part !== "Both";
	const stacks = useMemo(
		() => (exercise || free ? undefined : practice ? lesson.chords?.slice(range[0], range[1] || undefined) : lesson.chords),
		[exercise, free, practice, lesson, range],
	);
	const chords = solo ? undefined : stacks;
	const line = useMemo(() => {
		if (training) return lesson.line.slice(training.from, training.to);
		if (solo && stacks) return stacks.map((pair) => pair[part === "Left" ? 0 : 1]!);
		return exercise?.line ?? (practice ? lesson.line.slice(range[0], range[1] || lesson.line.length) : lesson.line);
	}, [exercise, practice, lesson, range, solo, stacks, part, training]);
	const symbols =
		hands && !chords
			? line.map(handLabel)
			: exercise || free
				? undefined
				: practice
					? lesson.symbols?.slice(range[0], range[1] || undefined)
					: lesson.symbols;
	const rolled = profile.roll || mic;
	// MIDI can deliver every note in a chord before React paints the first one.
	const captured = useRef<number[]>([]);
	const down = useRef(new Set<number>());
	const [collected, setCollected] = useState<number[]>([]);
	function collect(keys: number[]) {
		captured.current = keys;
		setCollected(keys);
	}
	const score = useMemo(() => beatMap(line.length, exercise ? undefined : lesson.beats, offset), [line, exercise, lesson, offset]);
	const pending = useRef<
		| { note: number; origin: number; unit: number; length: number; rest: boolean; automatic: boolean; down: boolean; overlap: boolean }
		| undefined
	>(undefined);
	const [pulse, setPulse] = useState<{ elapsed: number; length: number; resting: boolean; released: boolean }>();
	const [durationMessage, setDurationMessage] = useState("");
	const [demoBeat, setDemoBeat] = useState<number>();
	const done = state.step === line.length;
	const blocked = paused || !!panel || done;
	const listening = demo >= 0;
	const silent = quiet || muted;
	const pedal = usePedal(instrument);
	const grand = free ? profile.grand : profile.lessonGrand;
	const [bank, setBank] = useState<"loading" | "ready" | "fallback">("loading");
	useEffect(() => {
		if (!grand || silent || mic || paused) return;
		let stale = false;
		instrument.prepareGrand().then((ok) => {
			if (!stale) setBank(ok ? "ready" : "fallback");
		});
		return () => {
			stale = true;
		};
	}, [grand, silent, mic, paused, instrument]);
	const sounding = free ? [...new Set([...held, ...pedal.sounding])].sort((a, b) => a - b) : [];
	const label = harmony(sounding);
	const target =
		free || pulse?.resting || (listening && demoBeat !== undefined && score.rests.includes(Math.floor(demoBeat)))
			? -1
			: (line[listening ? demo : state.step] ?? -1);
	const chord = chords?.[listening ? demo : state.step];
	const targets = useMemo(() => chord ?? (target < 0 ? [] : [target]), [chord, target]);
	const both = !!lesson.hands || split;
	const showHands = fingers && !checking && !free;
	const labels = useMemo(
		() => line.map((key, i) => fingering(lesson.line, chords?.[i] ?? [key], left, both)),
		[line, chords, left, both, lesson],
	);
	const current = useRef(state);
	const result = rhythm ? rhythmScore(line.length, missed, state.misses) : accuracy(state);
	function change(patch: Partial<Profile>) {
		setProfile((prev) => ({ ...rollDay(prev), ...patch }));
	}
	useEffect(() => {
		try {
			localStorage.setItem(pathKey, JSON.stringify(profile));
		} catch {}
	}, [pathKey, profile]);
	function disconnect() {
		micToken.current++;
		window.clearTimeout(micRelease.current);
		stopMic.current?.();
		stopMic.current = undefined;
		if (mic) setHeld([]);
		setMic(false);
	}
	async function enableMic() {
		const token = ++micToken.current;
		setMicError("");
		try {
			const stop = await listenToPiano(
				(i) => {
					if (token === micToken.current) acoustic(i);
				},
				() => {
					if (token === micToken.current) disconnect();
				},
			);
			if (token !== micToken.current) {
				stop();
				return;
			}
			stopMic.current = stop;
			setMic(true);
			setPanel(null);
		} catch {
			if (token === micToken.current) setMicError("Couldn’t start the microphone. Check permission and use a secure connection.");
		}
	}
	useEffect(
		() => () => {
			micToken.current++;
			window.clearTimeout(micRelease.current);
			stopMic.current?.();
		},
		[],
	);
	useEffect(() => {
		try {
			if (bookmarks.length) localStorage.setItem(key, JSON.stringify(bookmarks));
			else localStorage.removeItem(key);
		} catch {}
	}, [key, bookmarks]);
	function saveProgress(next: typeof initial) {
		if (exercise || free || training || style === "Perform") return;
		const finished = next.step === line.length;
		const wrapped = finished && practice && loop;
		const saved: Bookmark = {
			index,
			title: lesson.title,
			style,
			step: wrapped ? 0 : next.step,
			misses: wrapped ? 0 : next.misses,
			missed: wrapped ? [] : history.current,
			outcomes: rhythm ? outcomes.current.slice(0, next.step) : undefined,
			day: today(),
			seconds: practice && (!phrase || loop) ? 0 : timing.current.seconds,
			stageId,
			range,
			part,
			loop,
			repeats: wrapped ? repeats + 1 : repeats,
		};
		setBookmarks((previous) => {
			const other = previous.filter((b) => b.index !== index);
			return finished && !wrapped ? other : [saved, ...other];
		});
	}
	function resume(saved: Bookmark) {
		restart(saved.index, false, true, saved.stageId);
		setStyle(saved.style);
		setPart(saved.part);
		setRange(saved.range);
		setLoop(saved.loop);
		setRepeats(saved.repeats);
		current.current = attempt(saved);
		setState(current.current);
		history.current = saved.missed;
		outcomes.current = [...(saved.outcomes ?? [])];
		setMissed(saved.missed);
		timing.current.seconds = saved.seconds;
		setResumed(true);
		setBookmarks((previous) => [saved, ...previous.filter((b) => b.index !== saved.index)]);
	}
	function showSongs(selected = -1) {
		setShelfStart(selected);
		setPanel("Songs");
	}
	function perform(id: number) {
		restart(lessons.length + id, false, false, -1, undefined, undefined, true);
		setStyle("Perform");
	}
	function playSong(id: number, section: number) {
		const target = songs[id]!.sections[section];
		restart(lessons.length + id);
		setStyle(target ? "Practice" : "Follow");
		setLoop(!target);
		if (target) setRange([target.from, target.to]);
	}
	function openLesson(id: number) {
		const saved = bookmarks.find((b) => b.index === id);
		if (saved) resume(saved);
		else {
			if (song && id < lessons.length) {
				setStyle("Follow");
				setLoop(true);
			}
			restart(id);
		}
	}
	function toggleFree() {
		resetKeys();
		stopBeat();
		disconnect();
		setDemo(-1);
		setFree(!free);
	}
	function restart(next = index, explore = false, keepRange = false, daily = -1, activity?: Exercise, pass?: Passage, preserve = false) {
		setTraining(pass);
		setOffer(undefined);
		setUnlocked(undefined);
		autoPass.current = false;
		setResumed(false);
		gaps.current = [];
		retries.current = [];
		setSuggestion(undefined);
		outcomes.current = [];
		setReview([]);
		if (!activity && !explore && !pass && !preserve && !(style === "Perform" && keepRange))
			setBookmarks((previous) => previous.filter((b) => b.index !== next));
		setExercise(activity);
		disconnect();
		setPanel(null);
		setDemo(-1);
		setIndex(next);
		setFree(explore);
		current.current = initial;
		setState(initial);
		resetKeys();
		setStageId(daily);
		if (!keepRange) {
			setPart("Both");
			setRange([0, 0]);
		}
		setRepeats(0);
		setBeat(undefined);
		started.current = undefined;
		setFeedback("");
		history.current = [];
		setMissed([]);
		timing.current = { last: 0, seconds: 0 };
	}
	function startDaily(id: number, part: number) {
		change({
			configured: true,
			...(!profile.configured ? { tempo: [50, 65, 80][profile.level]!, fingers: profile.level === 0 } : {}),
			...(profile.goal === 3 ? { fingers: true, split: true } : {}),
		});
		const review = part === 1 && schedule.weak >= 0 ? drill(schedule.weak, id) : undefined;
		const saved = bookmarks.find((b) => b.index === id && b.style === "Follow");
		if (saved && !review) resume({ ...saved, stageId: part });
		else {
			setStyle("Follow");
			restart(id, false, false, part, review);
		}
	}
	function startCheck() {
		setStyle("Follow");
		restart(index, false, false, -1, placement);
	}
	function applyCheck() {
		const level = recommend(missed);
		const measured = assess(profile, -1, 0, line, missed, -1, 0);
		setProfile({
			...measured,
			level,
			configured: true,
			tempo: [50, 65, 80][level]!,
			guide: level < 2,
			names: level < 2,
			fingers: level === 0 || profile.goal === 3,
			split: profile.goal === 3,
		});
		openLesson(index);
		setPanel("My path");
	}
	const heading = performing
		? "Performance complete"
		: training
			? "Passage mastered"
			: checking
				? "Your starting point"
				: exercise
					? "Review complete"
					: practice
						? "Section complete"
						: rhythm && result < 80
							? "Rhythm result"
							: song
								? "Song complete"
								: "Lesson complete";
	const nextPart = stageId >= 0 && schedule.rows[stageId]!.seconds < schedule.rows[stageId]!.budget ? stageId : schedule.next;
	const nextRow = schedule.rows[nextPart];
	const problem = missed[0] === undefined ? undefined : line[missed[0]];
	const lit = checking ? state.last >= 0 : guide || listening;

	function resetKeys() {
		pedal.reset();
		down.current.clear();
		collect([]);
		stopDuration();
		instrument.silence();
		setHeld([]);
	}
	function stopDuration() {
		pending.current = undefined;
		setPulse(undefined);
		setDurationMessage("");
	}
	function checkDuration(now: number) {
		const wait = pending.current;
		if (!wait) return;
		const elapsed = (now - wait.origin) / wait.unit;
		const released = elapsed >= wait.length - 0.24;
		const resting = wait.rest && elapsed >= wait.length;
		if (resting && elapsed >= wait.length + 0.24 && wait.down && !wait.overlap) {
			wait.overlap = true;
			setDurationMessage("Lift for the rest");
		}
		// The preceding key may be released slightly before the beat.
		const end = wait.length + (wait.rest ? 1 : 0) - 0.24;
		if (elapsed < end) {
			setPulse({ elapsed: Math.max(0, elapsed), length: wait.length, resting, released });
			return;
		}
		stopDuration();
		const before = current.current;
		if (wait.overlap) {
			if (song && !rhythm) countRetry(before.step);
			if (rhythm) {
				outcomes.current[before.step] = "Played through rest";
				mark(before.step);
			} else {
				setDurationMessage("Try again. Lift before the rest.");
				advance({ ...before, misses: before.misses + 1 });
				return;
			}
		}
		if (!rhythm && wait.length > 1) {
			timing.current.seconds += Math.max(0, (now - timing.current.last) / 1000);
			timing.current.last = now;
		}
		advance({ ...before, step: before.step + 1, last: -1 });
	}
	function releaseDuration(i: number) {
		const wait = pending.current;
		if (!wait || wait.note !== i || wait.automatic) return;
		const now = performance.now();
		wait.down = false;
		if (wait.length > 1 && now - wait.origin < holdTime(wait.length, tempo)) {
			stopDuration();
			const before = current.current;
			if (rhythm) {
				mark(before.step);
				outcomes.current[before.step] = "Released early";
				setFeedback("Released early");
				advance({ ...before, step: before.step + 1, last: -1 });
			} else {
				if (song) countRetry(before.step);
				setDurationMessage(`Too short. Hold for ${wait.length} beats.`);
				advance({ ...before, misses: before.misses + 1, last: -1 });
			}
		} else checkDuration(now);
	}

	function lift(i: number) {
		if (i < 0 || i >= notes.length) return;
		const pressed = down.current.delete(i);
		if (!rolled && captured.current.includes(i)) collect(captured.current.filter((n) => n !== i));
		releaseDuration(i);
		if (free && pressed && !mic) pedal.lift(i);
		else instrument.release(i);
		setHeld((keys) => keys.filter((k) => k !== i));
	}
	function mark(step: number) {
		if (!history.current.includes(step)) {
			history.current = [...history.current, step];
			setMissed(history.current);
		}
	}
	function showUnlock(scores: number[][], takes: number[]) {
		const previous = openSongs(performances, recitals);
		setUnlocked([...openSongs(scores, takes)].find((id) => !previous.has(id)));
	}
	function finish(next: typeof initial) {
		started.current = undefined;
		if (training) {
			const results = line.map((_, i) => outcomes.current[i] ?? "Missed");
			const nextPass = nextPassage(training, results, next.misses);
			if (nextPass) {
				// Keep the same input connection across passes. Stop counting in if the player stepped away.
				autoPass.current = results.some((mark) => mark !== "Missed");
				setTraining(nextPass);
				current.current = initial;
				setState(initial);
				outcomes.current = [];
				history.current = [];
				setMissed([]);
				stopBeat();
			}
			return;
		}
		if (exercise) {
			if (!checking) setProfile(assess(profile, -1, accuracy(next), line, history.current, 1, timing.current.seconds));
			return;
		}
		if (!song && !practice && !rhythm && !chords) {
			setSuggestion(nextDrill(line, history.current, gaps.current, retries.current, index));
		}
		if (rhythm) setReview(line.map((_, i) => outcomes.current[i] ?? (history.current.includes(i) ? "Missed" : "Unrecorded")));
		if (song && (!practice || !loop)) {
			setOffer(selectPassage(line.length, offset, tempo, history.current, retries.current, outcomes.current));
			if (performing) {
				const score = recitalScore(outcomes.current, next.misses).score;
				const updated = recitals.map((old, i) => (i === songId ? Math.max(old, score) : old));
				showUnlock(performances, updated);
				setRecitals(updated);
				try {
					localStorage.setItem(recitalKey, JSON.stringify(updated));
				} catch {}
				return;
			}
			const rating = rhythm ? rhythmScore(line.length, history.current, next.misses) : accuracy(next);
			if (!practice || phrase) {
				// Only active playing time goes toward Favorite. Keep song results out of lesson scores and pitch review.
				const seconds = timing.current.seconds;
				if (seconds > 0) setProfile((prev) => creditFavorite(prev, seconds));
				const updated = performances.map((row) => [...row]);
				const slot = sectionId + 1;
				updated[songId]![slot] = Math.max(updated[songId]![slot]!, rating);
				showUnlock(updated, recitals);
				setPerformances(updated);
				try {
					localStorage.setItem(songKey, JSON.stringify(updated));
				} catch {}
			}
			return;
		}
		if (practice) {
			if (loop) {
				setRepeats((n) => n + 1);
				history.current = [];
				setMissed([]);
				current.current = initial;
				setState(initial);
			}
			return;
		}
		const rating = rhythm ? rhythmScore(line.length, history.current, next.misses) : accuracy(next);
		if (!rating) return;
		const best = scores.map((s, j) => (index === j ? Math.max(s, rating) : s));
		setScores(best);
		try {
			localStorage.setItem(saveKey, JSON.stringify(best));
		} catch {}
		const daily = stageId >= 0 ? stageId : schedule.rows[schedule.next]?.id === index ? schedule.next : -1;
		setProfile(assess(profile, index, rating, line, history.current, daily, timing.current.seconds));
		if (!rhythm || rating >= 80) onFinish?.(rating, index + 1);
	}
	function advance(next: typeof initial) {
		setResumed(false);
		saveProgress(next);
		if (next.step !== current.current.step && chords) collect([]);
		current.current = next;
		setState(next);
		if (next.step === line.length) finish(next);
	}
	function tick(now: number) {
		checkDuration(now);
		if (started.current === undefined) return;
		const pos = ((now - started.current) * tempo) / 60000;
		setBeat(pos);
		const beatIndex = Math.floor(pos);
		if (beatIndex > clickBeat.current && beatIndex < score.total) {
			if (!silent && !mic) {
				if (!performing || beatIndex < 0) instrument.click(beatIndex % 4 === 0);
				else if (song && profile.backing && beatIndex % 4 === 0) instrument.strike(song.bass[beatIndex / 4]!, 0.41, 90 / tempo);
			}
			clickBeat.current = beatIndex;
		}
		while (
			started.current !== undefined &&
			!pending.current &&
			current.current.step < line.length &&
			grade(pos, score.starts[current.current.step]!) === "Late"
		) {
			const before = current.current;
			mark(before.step);
			outcomes.current[before.step] = "Missed";
			setFeedback("Missed " + (symbols?.[before.step] ?? pitch(line[before.step]!)));
			advance({ ...before, step: before.step + 1, last: -1 });
		}
		return started.current === undefined ? undefined : pos;
	}
	const frame = useEffectEvent(tick);
	const running = beat !== undefined && !done && rhythm && !blocked;
	const animating = running || (!!pulse && !blocked);
	useEffect(() => {
		if (!animating) return;
		let id = 0;
		function animate() {
			frame(performance.now());
			id = requestAnimationFrame(animate);
		}
		id = requestAnimationFrame(animate);
		return () => cancelAnimationFrame(id);
	}, [animating]);
	function stopBeat() {
		if (performing && started.current !== undefined) {
			current.current = initial;
			setState(initial);
			history.current = [];
			setMissed([]);
			outcomes.current = [];
			retries.current = [];
			instrument.silence();
		}
		collect([]);
		stopDuration();
		started.current = undefined;
		setBeat(undefined);
		setFeedback("");
		timing.current.last = 0;
	}
	function startBeat() {
		instrument.unlock();
		const lead = performing ? 4 : training ? 2 : 3;
		const pos = score.starts[current.current.step]! - lead;
		countIn.current = pos + lead;
		clickBeat.current = pos - 1;
		started.current = performance.now() - (pos * 60000) / tempo;
		setBeat(pos);
	}
	const repeatPass = useEffectEvent(startBeat);
	useEffect(() => {
		if (!autoPass.current) return;
		autoPass.current = false;
		if (training && !paused && !panel && !free) repeatPass();
	}, [training, paused, panel, free]);
	function accompany(step: number) {
		if (!song || !profile.backing || mic || silent) return;
		const bass = bassAt(song, step + offset);
		if (bass !== undefined) instrument.strike(bass, 0.41, 90 / tempo);
	}
	const demoBass = useEffectEvent(accompany);
	function countRetry(step: number) {
		retries.current[step] = (retries.current[step] ?? 0) + 1;
	}
	function press(i: number, velocity = 0.8, fromMic = false) {
		if (blocked || listening || i < 0 || i >= notes.length) return;
		const now = performance.now();
		checkDuration(now);
		if (current.current.step >= line.length) return;
		if (pending.current) {
			const wait = pending.current;
			if (wait.rest && (now - wait.origin) / wait.unit >= wait.length - 0.15) {
				wait.overlap = true;
				setDurationMessage("Leave the rest silent");
			} else {
				if (song && !training) countRetry(current.current.step);
				advance({ ...current.current, misses: current.current.misses + 1 });
			}
			return;
		}
		setDurationMessage("");
		if (free && !mic) {
			pedal.forget(i);
			down.current.add(i);
		}
		if (!silent && !fromMic && !mic) instrument.strike(i, velocity, undefined, grand);
		if (fromMic) {
			setHeld([i]);
			window.clearTimeout(micRelease.current);
			micRelease.current = window.setTimeout(() => lift(i), 240);
		} else setHeld((keys) => [...keys.filter((k) => k !== i), i]);
		if (free) {
			stage.current?.hit(i);
			return;
		}
		if (rhythm) {
			const pos = tick(now);
			if (pos === undefined || current.current.step === line.length) return;
			const judgement = grade(pos, score.starts[current.current.step]!);
			if (judgement === "Early") {
				if (pos >= countIn.current) {
					if (song && !training) countRetry(current.current.step);
					advance({ ...current.current, misses: current.current.misses + 1 });
					setFeedback("Too early");
				}
				return;
			}
			// Pending holds and incomplete chords only enter the saved history once their step is complete.
			if (judgement !== "Late") outcomes.current[current.current.step] = judgement;
			setFeedback(judgement);
		}
		const before = current.current;
		if (before.step === line.length) return;
		const clock = timing.current;
		if (song && !training && line[before.step] !== i) countRetry(before.step);
		if (!rhythm && !practice && !exercise && !song && !chords) {
			const step = before.step;
			if (line[step] !== i) countRetry(step);
			else if (step > 0 && clock.last && before.last < 0 && score.starts[step] === score.starts[step - 1]! + 1)
				gaps.current[step] = now - clock.last;
		}
		if (clock.last && now - clock.last < 6000) clock.seconds += (now - clock.last) / 1000;
		clock.last = now;
		const shape = chords?.[before.step];
		if (shape) {
			if (!rolled) down.current.add(i);
			if (!shape.includes(i)) {
				if (!rhythm) mark(before.step);
				advance({ ...before, last: i, misses: before.misses + 1 });
				return;
			}
			if (!rolled && [...down.current].some((key) => !shape.includes(key))) return;
			const keys = [...new Set([...captured.current, i])];
			stage.current?.hit(i);
			if (keys.length < shape.length) {
				if (before.step === 0 && !captured.current.length) saveProgress(before);
				collect(keys);
				if (before.last >= 0) advance({ ...before, last: -1 });
				return;
			}
			advance({ ...before, last: -1, step: before.step + 1 });
			return;
		}
		const next = play(line, before, i);
		if (next.last === -1) {
			if (!performing) accompany(before.step);
			stage.current?.hit(i);
			if (solo && !silent && !mic) {
				const partner = stacks![before.step]![part === "Left" ? 1 : 0]!;
				instrument.strike(partner, 0.48, 30 / tempo, grand);
				stage.current?.hit(partner);
			}
			const length = score.lengths[before.step]!;
			const start = score.starts[before.step]!;
			const rest = score.rests.includes(start + length);
			if (length > 1 || rest) {
				if (before.step === 0) saveProgress(before);
				const unit = 60000 / tempo;
				pending.current = {
					note: i,
					origin: rhythm ? started.current! + start * unit : now,
					unit,
					length,
					rest,
					down: !fromMic,
					automatic: fromMic,
					overlap: false,
				};
				setPulse({ elapsed: 0, length, resting: false, released: false });
				return;
			}
		} else if (!rhythm) mark(before.step);
		else setFeedback("Try " + pitch(line[before.step]!));
		advance(next);
	}
	const acoustic = useEffectEvent((i: number) => press(i, 0.8, true));
	const suspend = useEffectEvent(() => {
		disconnect();
		stopBeat();
	});
	useEffect(() => {
		if (paused || panel || done || listening) suspend();
	}, [paused, panel, done, listening]);
	useEffect(() => {
		if (!canvas.current || !board.current) return;
		const scene = mountStage(canvas.current, board.current, mode);
		stage.current = scene;
		return () => {
			scene?.dispose();
			stage.current = undefined;
		};
	}, [mode]);
	useEffect(() => {
		stage.current?.update(held, lit ? targets : [], paused);
	}, [held, lit, targets, paused, mode]);
	useEffect(() => () => instrument.close(), [instrument]);
	useEffect(() => {
		if (blocked || silent) {
			pedal.reset();
			down.current.clear();
			collect([]);
			setDemo(-1);
			instrument.silence();
			setHeld([]);
		}
		if ((panel || done) && !paused) {
			dialog.current?.showModal();
			dialog.current?.querySelector<HTMLButtonElement>('.pd-timing-keys [aria-pressed="true"]')?.focus({ preventScroll: true });
			dialog.current?.scrollTo(0, 0);
		} else dialog.current?.close();
	}, [panel, done, blocked, paused, silent, instrument, pedal.reset]);
	useEffect(() => {
		const i = line[demo];
		if (i === undefined || blocked || silent) return;
		const keys = chords?.[demo] ?? [i];
		demoBass(demo);
		for (const key of keys) {
			instrument.strike(key, keys.length > 1 ? 0.55 : 0.8, undefined, grand);
			stage.current?.hit(key);
		}
		setHeld(keys);
		const unit = 60000 / tempo;
		const start = score.starts[demo]!;
		const length = score.lengths[demo]!;
		const span = (score.starts[demo + 1] ?? score.total) - start;
		const origin = performance.now();
		setDemoBeat(start);
		const ticker = window.setInterval(() => {
			const elapsed = (performance.now() - origin) / unit;
			setDemoBeat(start + elapsed);
		}, 32);
		const release = window.setTimeout(() => {
			for (const key of keys) instrument.release(key);
			setHeld([]);
		}, length * unit);
		const timer = setTimeout(() => setDemo(demo + 1 === line.length ? -1 : demo + 1), span * unit);
		return () => {
			clearTimeout(timer);
			clearTimeout(release);
			clearInterval(ticker);
			setDemoBeat(undefined);
			for (const key of keys) instrument.release(key);
			setHeld([]);
		};
	}, [demo, line, chords, tempo, instrument, blocked, silent, score, grand]);
	const noteOn = useEffectEvent(press);
	const noteOff = useEffectEvent(lift);
	const clear = useEffectEvent(resetKeys);
	const damper = useEffectEvent((source: string, pressed: boolean) => {
		if (free && !blocked && !mic && !silent) pedal.change(source, pressed);
	});
	useEffect(() => {
		function key(e: KeyboardEvent) {
			if ((e.type === "keydown" && (e.ctrlKey || e.metaKey || e.altKey)) || e.repeat) return;
			if (e.key === "Shift") damper(e.code, e.type === "keydown");
			const i = letters.indexOf(e.key.toUpperCase());
			if (i >= 0 && e.key.length === 1) {
				if (e.type === "keydown") noteOn(i);
				else noteOff(i);
			}
		}
		function message(e: MIDIMessageEvent) {
			if (!e.data) return;
			const [cmd = 0, n = 0, v = 0] = e.data;
			if ((cmd & 240) === 176 && n === 64) damper(`midi-${(e.currentTarget as MIDIInput).id}-${cmd}`, v >= 64);
			else if ((cmd & 240) === 176 && (n === 120 || n === 123)) clear();
			else if ((cmd & 240) === 144 && v) noteOn(n - 60, v / 127);
			else if ((cmd & 240) === 128 || (cmd & 240) === 144) noteOff(n - 60);
		}
		const inputs = new Set<MIDIInput>();
		function connect() {
			if (!midi) return;
			if (inputs.size) clear();
			for (const input of inputs) input.removeEventListener("midimessage", message);
			inputs.clear();
			midi.inputs.forEach((input) => {
				input.addEventListener("midimessage", message);
				inputs.add(input);
			});
			setStatus(inputs.size ? "Connected · C4 to C5" : "Plug in a MIDI keyboard.");
		}
		function hidden() {
			if (document.hidden) blur();
		}
		function blur() {
			setDemo(-1);
			clear();
			suspend();
		}
		connect();
		midi?.addEventListener("statechange", connect);
		window.addEventListener("keydown", key);
		window.addEventListener("keyup", key);
		window.addEventListener("blur", blur);
		document.addEventListener("visibilitychange", hidden);
		return () => {
			midi?.removeEventListener("statechange", connect);
			for (const input of inputs) input.removeEventListener("midimessage", message);
			window.removeEventListener("keydown", key);
			window.removeEventListener("keyup", key);
			window.removeEventListener("blur", blur);
			document.removeEventListener("visibilitychange", hidden);
		};
	}, [midi]);
	async function enableMidi() {
		if (!navigator.requestMIDIAccess) {
			setStatus("MIDI is unavailable in this browser.");
			return;
		}
		instrument.unlock();
		try {
			setMidi(await navigator.requestMIDIAccess());
		} catch {
			setStatus("Allow MIDI access to connect.");
		}
	}

	const speed = training ? (
		<p>
			Practice starts at {training.target - 20} BPM. Play three correct notes with at least two on time to gain 10 BPM. Your song tempo
			stays at {training.target} BPM.
		</p>
	) : (
		<label>
			Tempo
			<select value={tempo} onChange={(e) => change({ tempo: Number(e.target.value) })}>
				{tempos.map((n) => (
					<option key={n} value={n}>
						{n} BPM
					</option>
				))}
			</select>
		</label>
	);
	const hand = (
		<>
			<label>
				Finger hints
				<select
					value={fingers ? (split ? "Both hands" : left ? "Left" : "Right") : "Off"}
					onChange={(e) => {
						const v = e.target.value;
						change({ fingers: v !== "Off", left: v === "Left" });
						change({ split: v === "Both hands" });
					}}
				>
					{["Off", "Left", "Right", "Both hands"].map((n) => (
						<option key={n}>{n}</option>
					))}
				</select>
			</label>
			{fingers && <p>Follow the highlighted fingertips. Thumb is 1, pinky is 5. {split ? "Use L for left and R for right." : ""}</p>}
		</>
	);
	function practicePart(selected: Part) {
		setStyle("Practice");
		restart(index, false, practice);
		setPart(selected);
	}
	const parts = paired && (
		<>
			<h4>Practice hands</h4>
			<p>Play one side at your pace. The piano fills in the other part when sound is on and the microphone is off.</p>
			<div className="pd-parts">
				{(["Left", "Right", "Both"] as const).map((side) => (
					<button type="button" key={side} aria-pressed={practice && part === side} onClick={() => practicePart(side)}>
						{side === "Both" ? "Both hands" : side + " hand"}
					</button>
				))}
			</div>
		</>
	);
	const section = (
		<>
			<h4>Practice section</h4>
			{(paired ? ["First pair", "Last pair"] : chords ? ["First chord", "Last chord"] : ["First note", "Last note"]).map((label, i) => (
				<label key={label}>
					{label}
					<select
						value={i ? range[1] || lesson.line.length : (range[0] ?? 0) + 1}
						onChange={(e) => {
							const n = Number(e.target.value);
							setRange(i ? [Math.min(range[0]!, n - 1), n] : [n - 1, Math.max(n, range[1] || lesson.line.length)]);
							current.current = initial;
							setState(initial);
							history.current = [];
							setMissed([]);
							setRepeats(0);
						}}
					>
						{lesson.line.map((n, j) => (
							<option key={j} value={j + 1}>
								{j + 1} · {lesson.symbols?.[j] ?? pitch(n)}
							</option>
						))}
					</select>
				</label>
			))}
			<label>
				Keep looping
				<input type="checkbox" checked={loop} onChange={() => setLoop(!loop)} />
			</label>
			<button type="button" className="pd-row pd-primary" onClick={() => restart(index, false, true)}>
				Play section
			</button>
		</>
	);
	const countdown = beat !== undefined && beat < countIn.current - 0.38 && feedback === "" ? Math.ceil(countIn.current - beat) : 0;
	const length = score.lengths[state.step] ?? 1;
	const demoRest = listening && demoBeat !== undefined && score.rests.includes(Math.floor(demoBeat));
	const rests = pulse?.resting || demoRest || (beat !== undefined && score.rests.includes(Math.floor(beat)) && beat >= countIn.current);
	const teaching =
		durationMessage ||
		(rests
			? "Rest · hands up"
			: pulse
				? pulse.released
					? "Lift now"
					: pulse.length === 1
						? "Lift, then rest"
						: `Hold · ${Math.floor(pulse.elapsed) + 1} of ${pulse.length}`
				: listening && score.lengths[demo]! > 1
					? `Listen · ${score.lengths[demo]} beats`
					: !listening && !done && length > 1 && state.last < 0 && !countdown
						? `Hold ${guide || names ? pitch(target) : "the note"} for ${length} beats`
						: "");

	const visibleKeys = rests ? [] : targets;
	const visibleLabels = visibleKeys.length ? (labels[listening ? demo : state.step] ?? []) : [];
	const missing = chord?.filter((n) => !collected.includes(n)) ?? [];
	const extra = !rolled && chord ? held.find((key) => !chord.includes(key)) : undefined;
	const chordCue =
		chord && !listening && !countdown
			? extra !== undefined
				? "Lift " + pitch(extra)
				: state.last >= 0
					? pitch(state.last) + " is outside this chord"
					: names || guide
						? (collected.length ? "Add " : rolled ? "Tap " : "Hold ") + missing.map(pitch).join(" · ")
						: (rolled ? "Tap " : "Hold ") + missing.length + " more"
			: "";
	const handCue =
		hands && !chord && target >= 0 && !listening && !countdown && state.last < 0
			? (target < 5 ? "Left" : "Right") + " hand" + (guide || names ? " · " + pitch(target) : "")
			: "";
	const prompt =
		checking && !done
			? state.last >= 0
				? noteHint(target)
				: state.step < 3
					? "Find the named note. Take your time."
					: "Read the next note without its name."
			: free
				? label.hint
				: listening
					? "Listen to the pattern"
					: done
						? "Well played!"
						: rhythm
							? countdown
								? `${training?.message || "Get ready"} · ${countdown}`
								: feedback || "Play on the line"
							: state.last >= 0
								? `That was ${pitch(state.last)}. Try ${pitch(target)}.`
								: !names && !guide
									? "Play the note on the line"
									: `Play ${target === 0 ? "middle C" : target === 12 ? "high C" : notes[target]}${guide ? " on the lit key" : ""}`;
	return (
		<section className="drift" aria-label="Piano Drift">
			<canvas key={mode} ref={canvas} />
			<div className="pd-layout">
				<header>
					{!onFinish && (
						<strong>
							<AudioLines />
							Piano Drift
						</strong>
					)}
					<div className="pd-nav">
						<button type="button" onClick={() => setPanel("Lessons")}>
							<ListMusic />
							Lessons
						</button>
						<button type="button" onClick={() => showSongs()}>
							<Music2 />
							Songs
						</button>
						<button type="button" onClick={() => setPanel("My path")}>
							<Route />
							My path
						</button>
					</div>
					<div className="pd-actions">
						{mic && (
							<button type="button" aria-label="Stop microphone" onClick={disconnect}>
								<Mic />
							</button>
						)}
						{!onFinish && (
							<button type="button" aria-label={quiet ? "Unmute" : "Mute"} onClick={() => setQuiet(!quiet)}>
								{quiet ? <VolumeX /> : <Volume2 />}
							</button>
						)}
						<button type="button" aria-label="Settings" onClick={() => setPanel("Settings")}>
							<Settings2 />
						</button>
					</div>
				</header>
				<div className="pd-focus">
					{training && !free ? (
						<small role="status" className="pd-speeds" aria-label={`Pass ${training.round}, ${tempo} of ${training.target} BPM`}>
							Pass {training.round}
							{[training.target - 20, training.target - 10, training.target].map((bpm) => (
								<b key={bpm} data-past={tempo > bpm} aria-current={tempo === bpm ? "step" : undefined}>
									{bpm}
								</b>
							))}
							BPM
						</small>
					) : performing ? (
						<small>
							{beat === undefined ? (
								"One take · Six bars"
							) : (
								<>
									{beat < 0 ? "Count in" : `Bar ${Math.min(6, Math.floor(beat / 4) + 1)} / 6`}
									<span className="pd-beats" aria-hidden="true">
										{[0, 1, 2, 3].map((slot) => (
											<i key={slot} data-now={slot === Math.floor(beat + 4) % 4} />
										))}
									</span>
									{tempo} BPM
								</>
							)}
						</small>
					) : (
						<small>
							{resumed && !free && "Resumed · "}
							{free
								? "Studio · Free play"
								: checking
									? "Quick check · No timer"
									: exercise && !profile.configured
										? "Review · Six notes"
										: song
											? phrase
												? `Section ${sectionId + 1} / 3 · ${phrase.name}`
												: practice
													? "Song practice"
													: "Full song"
											: stageId >= 0
												? `${stages[stageId]} · ${remaining(schedule.rows[stageId]!.budget - schedule.rows[stageId]!.seconds)}`
												: `Lesson ${String(index + 1).padStart(2, "0")} / ${lessons.length}`}
						</small>
					)}
					<h2>{free ? label.name : title}</h2>
					{free ? (
						<div className="pd-line pd-sounding" aria-live="polite">
							{sounding.length ? (
								sounding.map((n) => (
									<span key={n} data-tail={pedal.sounding.includes(n)}>
										{pitch(n)}
									</span>
								))
							) : (
								<div className="pd-studio-art" aria-hidden="true">
									{Array.from({ length: 41 }, (_, i) => (
										<i key={i} style={{ height: `${10 + Math.sin(i * 0.47) ** 2 * (1 - Math.abs(i - 20) / 22) * 85}%` }} />
									))}
								</div>
							)}
						</div>
					) : (
						<div className={showHands ? "pd-score" : undefined} style={showHands ? undefined : { display: "contents" }}>
							<Staff
								chords={chords}
								symbols={symbols}
								collected={collected}
								line={line}
								step={listening ? demo : state.step}
								score={score}
								beat={listening ? demoBeat : (beat ?? (pulse ? (score.starts[state.step] ?? 0) + pulse.elapsed : undefined))}
								resting={rests}
								missed={listening ? [] : missed}
								wrong={!listening && state.last >= 0}
								names={checking ? state.step < 3 || state.last >= 0 : names}
								fingers={showHands}
								labels={labels}
								split={both}
							/>
							{showHands && (
								<HandGuide sides={both ? ["L", "R"] : [left ? "L" : "R"]} keys={visibleKeys} labels={visibleLabels} collected={collected} />
							)}
						</div>
					)}
					<div className="pd-cue">
						{exercise && (
							<button
								type="button"
								onClick={() => {
									openLesson(index);
									setPanel("My path");
								}}
							>
								Exit
							</button>
						)}
						{training && !free && (
							<button type="button" onClick={() => restart(index, false, true)}>
								Exit · {tempo} BPM
							</button>
						)}
						{!free && !exercise && !training && (
							<button type="button" onClick={() => setPanel("Play mode")}>
								{phrase && !loop ? "Section" : solo ? part : style}
								{rhythm ? ` · ${tempo}` : practice && loop ? ` · ${repeats}` : ""}
								<ChevronDown />
							</button>
						)}
						{chord && !listening && !running && (
							<button
								type="button"
								disabled={mic}
								aria-pressed={rolled}
								onClick={() => {
									resetKeys();
									change({ roll: !rolled });
								}}
							>
								{rolled ? <CheckSquare /> : <Square />} One finger
							</button>
						)}
						{rhythm && !listening && beat === undefined ? (
							<button type="button" className="pd-primary" onClick={startBeat}>
								{performing ? "Start take" : training ? "Start loop" : "Start rhythm"}
							</button>
						) : (
							<p aria-live="polite" className="pd-instruction">
								{free && grand && !silent && !mic && bank !== "ready"
									? bank === "loading"
										? "Loading grand piano…"
										: "Grand unavailable · Using synth"
									: teaching || chordCue || handCue || prompt}
								{pulse && (
									<span
										className="pd-duration"
										aria-hidden="true"
										style={{ transform: `scaleX(${Math.min(1, pulse.elapsed / (pulse.length - 0.24))})` }}
									/>
								)}
							</p>
						)}
						{running && (
							<button type="button" aria-label={performing ? "Stop take" : "Stop rhythm"} onClick={stopBeat}>
								<Square />
							</button>
						)}
					</div>
				</div>
				<div className="pd-deck">
					<div className="pd-tools">
						{free && (
							<button
								type="button"
								disabled={mic || silent}
								aria-pressed={pedal.active}
								className="pd-sustain"
								title="Toggle sustain or hold Shift"
								onClick={() => {
									if (pedal.active) pedal.reset();
									else pedal.change("touch", true);
								}}
							>
								<AudioLines /> Sustain
							</button>
						)}
						{free && !mic && (
							<label className="pd-tone">
								<select
									aria-label="Studio sound"
									value={profile.grand ? "grand" : "synth"}
									onChange={(e) => {
										resetKeys();
										change({ grand: e.target.value === "grand" });
									}}
								>
									<option value="grand">Grand</option>
									<option value="synth">Synth</option>
								</select>
							</label>
						)}

						{!free && (
							<>
								<button
									type="button"
									disabled={silent || running || checking || !!pulse}
									title={checking ? "Listen is off during the check" : silent ? "Turn sound on to listen" : tip}
									onClick={() => {
										instrument.unlock();
										resetKeys();
										setDemo(listening ? -1 : 0);
									}}
								>
									{listening ? <Square /> : <Headphones />}
									{listening ? "Stop" : "Listen"}
								</button>
								<button type="button" aria-label="Restart" onClick={() => restart(index, false, true, stageId, exercise, training)}>
									<RotateCcw />
								</button>
								<div className="pd-progress">
									<progress
										aria-label={paired && !solo ? "Pairs played" : chords ? "Chords played" : "Notes played"}
										value={state.step}
										max={line.length}
									/>
									<span aria-hidden="true">
										{state.step} / {line.length}
									</span>
								</div>
							</>
						)}
						<button type="button" aria-label={free ? "Back to lesson" : undefined} onClick={toggleFree}>
							{free ? <ListMusic /> : <Piano />}
							{free ? (
								<>
									<span className="pd-back-long">Back to lesson</span>
									<span className="pd-back-short">Back</span>
								</>
							) : (
								"Free play"
							)}
						</button>
					</div>
					<div ref={board} className="pd-board">
						{notes.map((name, i) => {
							const sharp = name.includes("♯");
							return (
								<button
									type="button"
									key={pitch(i)}
									aria-label={pitch(i)}
									data-black={sharp}
									data-lit={lit && targets.includes(i)}
									data-held={held.includes(i)}
									data-sustained={pedal.sounding.includes(i)}
									style={{ left: `${(slots[i]! - (sharp ? 0.3 : 0.5)) * 12.5}%` }}
									onPointerDown={(e) => {
										e.currentTarget.setPointerCapture(e.pointerId);
										const box = e.currentTarget.getBoundingClientRect();
										press(i, grand ? touchVelocity(e.clientY - box.top, box.height) : 0.8);
									}}
									onLostPointerCapture={() => lift(i)}
									onBlur={(e) => {
										if (e.currentTarget.dataset.keyboard) {
											delete e.currentTarget.dataset.keyboard;
											lift(i);
										}
									}}
									onKeyDown={(e) => {
										if (e.key === " " || e.key === "Enter") {
											e.preventDefault();
											if (!e.repeat) {
												e.currentTarget.dataset.keyboard = "1";
												press(i);
											}
										}
									}}
									onKeyUp={(e) => {
										if (e.key === " " || e.key === "Enter") {
											e.preventDefault();
											delete e.currentTarget.dataset.keyboard;
											lift(i);
										}
									}}
									onClick={(e) => {
										if (e.detail === 0) {
											press(i);
											lift(i);
										}
									}}
								>
									<span>
										{hands && !sharp ? (
											<b className="pd-finger">{handLabel(i)}</b>
										) : (
											showHands && lit && visibleKeys.includes(i) && <b className="pd-finger">{visibleLabels[visibleKeys.indexOf(i)]}</b>
										)}
										{sharp || (!names && !checking) ? "" : name}
									</span>
									<kbd>{letters[i]}</kbd>
								</button>
							);
						})}
					</div>
				</div>
			</div>
			<dialog
				ref={dialog}
				aria-label={panel ?? heading}
				onCancel={(e) => {
					e.preventDefault();
					if (done && !panel) restart(index, false, true, stageId, exercise);
					else {
						disconnect();
						setPanel(null);
					}
				}}
			>
				{panel && (
					<button
						type="button"
						className="pd-close"
						aria-label="Close"
						onClick={() => {
							disconnect();
							setPanel(null);
						}}
					>
						<X />
					</button>
				)}
				<h3>{panel ?? heading}</h3>
				{panel === "Songs" ? (
					<SongShelf
						initial={shelfStart}
						scores={performances}
						recitals={recitals}
						perform={perform}
						bookmarks={bookmarks}
						resume={resume}
						play={playSong}
						backing={profile.backing}
						toggle={() => change({ backing: !profile.backing })}
					/>
				) : panel === "My path" ? (
					<PathPanel
						bookmarks={bookmarks}
						scores={performances}
						takes={recitals}
						playSong={playSong}
						resume={resume}
						profile={profile}
						change={change}
						check={startCheck}
						start={startDaily}
					/>
				) : panel === "Play mode" ? (
					<>
						{parts}
						{song && (
							<button type="button" className="pd-row" onClick={() => showSongs(songId)}>
								Song sections
								<ChevronRight />
							</button>
						)}
						{song && (
							<button className="pd-row pd-task" type="button" onClick={() => perform(songId)}>
								<span>
									Performance<small>Four beats in, then play all six bars. Stopping resets this take.</small>
								</span>
								<ChevronRight />
							</button>
						)}
						{practice && section}
						{(["Follow", "Rhythm", "Practice"] as const).map((v, i) => (
							<button
								type="button"
								key={v}
								className={`pd-row pd-task ${style === v ? "pd-primary" : ""}`}
								onClick={() => {
									setStyle(v);
									if (v === "Practice") {
										restart(index, false, practice, stageId);
										setPanel("Play mode");
									} else restart(index, false, false, stageId);
								}}
							>
								<span>
									{v}
									<small>{["Wait for each correct note", "Play on the beat after a count-in", "Loop a section at your own pace"][i]}</small>
								</span>
								<ChevronRight />
							</button>
						))}
						{speed}
						{!hands && hand}
						<p>{tip}</p>
						<p>
							{song
								? "Choose Follow or Rhythm for the full song. Practice repeats a section."
								: "Tap a mode to start over. In Rhythm, aim for 80% to earn lesson rewards."}
						</p>
					</>
				) : panel === "Lessons" ? (
					<>
						<CourseMap
							scores={scores}
							bookmarks={bookmarks.filter((b) => b.index < lessons.length)}
							study={profile.configured ? schedule.study : scores.findIndex((best) => best < 80)}
							openLesson={openLesson}
							songs={() => showSongs()}
						/>
					</>
				) : panel === "Settings" ? (
					<>
						<label>
							Light up keys
							<input type="checkbox" checked={guide} onChange={() => change({ guide: !guide })} />
						</label>
						<label>
							Note names
							<input type="checkbox" checked={names} onChange={() => change({ names: !names })} />
						</label>
						{hand}
						{speed}
						<label>
							Grand piano in lessons
							<input type="checkbox" checked={profile.lessonGrand} onChange={() => change({ lessonGrand: !profile.lessonGrand })} />
						</label>
						<p>In Free play, tap Sustain, hold Shift or use a MIDI pedal. Tap near the front of a key for a louder grand piano sound.</p>
						<label>
							Graphics
							<select value={mode} onChange={(e) => setMode(e.target.value as Quality)}>
								{qualityModes.map((m) => (
									<option key={m}>{m}</option>
								))}
							</select>
						</label>
						<button type="button" className="pd-row" onClick={enableMidi}>
							Connect MIDI keyboard
						</button>
						<p>{status}</p>
						<button type="button" className="pd-row" onClick={enableMic}>
							<Mic />
							Use microphone
						</button>
						<p>
							{micError ||
								"Experimental. Play one note at a time from C4 to C5. Sound stays on this device. The microphone checks pitch and starts each hold automatically. Opening a menu or Listen stops the mic."}
						</p>
					</>
				) : done && training ? (
					<>
						<p>
							You played notes {training.from + 1}–{training.to} at {training.target} BPM in {training.round} passes.
						</p>
						<button type="button" className="pd-row pd-primary" onClick={() => restart(index, false, true)}>
							{style === "Practice" ? "Replay section" : "Replay song"}
							<ChevronRight />
						</button>
						<button type="button" className="pd-row" onClick={() => showSongs(songId)}>
							Song sections
							<ChevronRight />
						</button>
					</>
				) : done && checking ? (
					<>
						<p>
							{line.length - missed.length} of {line.length} notes right on the first try
						</p>
						<h4>{levels[recommend(missed)]}</h4>
						<p>{problem === undefined ? "You read every note. Try playing without the key lights." : noteHint(problem)}</p>
						<p>Start at {[50, 65, 80][recommend(missed)]} BPM. You can change the pace and hints in Settings.</p>
						<button type="button" className="pd-row pd-primary" onClick={applyCheck}>
							Use this level
							<ChevronRight />
						</button>
						<button
							type="button"
							className="pd-row"
							onClick={() => {
								openLesson(index);
								setPanel("My path");
							}}
						>
							Keep my settings
						</button>
					</>
				) : done ? (
					<>
						{performing && song ? (
							<>
								<RecitalReport song={song} results={review} best={recitals[songId]!} extra={state.misses} tempo={tempo} />
								<button type="button" className="pd-row pd-primary" onClick={() => perform(songId)}>
									Perform again
									<RotateCcw />
								</button>
							</>
						) : (
							<p>
								{result}% accuracy ·{" "}
								{rhythm
									? `${missed.length} missed ${missed.length === 1 ? "beat" : "beats"} · ${state.misses} extra ${state.misses === 1 ? "tap" : "taps"}`
									: `${state.misses} ${state.misses === 1 ? "retry" : "retries"}`}
							</p>
						)}
						{unlocked !== undefined && (
							<button
								type="button"
								className="pd-row pd-task pd-unlock"
								onClick={() => {
									setUnlocked(undefined);
									showSongs(unlocked);
								}}
							>
								<Music2 />
								<span>
									Unlocked {songs[unlocked]!.title}
									<small>Open the {songs[unlocked]!.level} finale</small>
								</span>
								<ChevronRight />
							</button>
						)}
						{offer && song && (
							<button className="pd-row pd-task pd-train" type="button" onClick={() => restart(index, false, true, -1, undefined, offer)}>
								<AudioLines />
								<span>
									Practice notes {offer.from + 1}–{offer.to}
									<small>
										{song.line.slice(offer.from, offer.to).map(pitch).join(" · ")} · {offer.tempo} → {offer.target} BPM
									</small>
									<small>Play all three with two on time to speed up</small>
								</span>
								<ChevronRight />
							</button>
						)}
						{!performing && rhythm && review.length > 0 && (
							<TimingReview
								labels={line.map((n, i) =>
									chords && !paired ? symbols![i]! : chords ? chords[i]!.map((key) => notes[key]).join("·") : pitch(n),
								)}
								results={review}
								tempo={tempo}
								accuracy={result}
								retry={(speed) => {
									if (speed === null) setStyle("Follow");
									else change({ tempo: speed });
									restart(index, false, false, stageId);
								}}
								practice={(range) => {
									setStyle("Practice");
									restart(index);
									setLoop(true);
									setRange(range);
								}}
							/>
						)}
						{parts}
						{chords && missed.length > 0 && !practice && !rhythm && (
							<button
								type="button"
								className="pd-row"
								onClick={() => {
									const start = missed[0]!;
									setStyle("Practice");
									restart(index, false, true);
									setRange([start, start + 1]);
								}}
							>
								Practice {paired ? "pair " + (missed[0]! + 1) : symbols?.[missed[0]!]}
								<ChevronRight />
							</button>
						)}
						{suggestion && (
							<>
								<p>{suggestion.advice}</p>
								<button
									type="button"
									className="pd-row"
									onClick={() => {
										setStyle("Follow");
										restart(index, false, false, 1, suggestion.exercise);
									}}
								>
									{suggestion.action}
									<ChevronRight />
								</button>
							</>
						)}
						{exercise?.kind === "review" && (
							<button type="button" className="pd-row" onClick={() => openLesson(index)}>
								Back to {lesson.title}
								<ChevronRight />
							</button>
						)}
						{song ? (
							<>
								{phrase && (
									<button type="button" className="pd-row pd-primary" onClick={() => playSong(songId, sectionId + 1)}>
										{song.sections[sectionId + 1] ? "Next section" : "Play whole song"}
										<ChevronRight />
									</button>
								)}
								<button type="button" className="pd-row" onClick={() => showSongs(songId)}>
									Song sections
									<ChevronRight />
								</button>
								<button type="button" className="pd-row" onClick={() => setPanel("My path")}>
									<Route /> See my path <ChevronRight />
								</button>
								<button type="button" className="pd-row" onClick={() => showSongs()}>
									All songs
									<ChevronRight />
								</button>
							</>
						) : (
							<>
								{profile.configured && nextRow && (
									<button type="button" className="pd-row pd-primary pd-task" onClick={() => startDaily(nextRow.id, nextPart)}>
										<span>
											Continue · {stages[nextPart]}
											<small>{remaining(nextRow.budget - nextRow.seconds)}</small>
										</span>
										<ChevronRight />
									</button>
								)}
								{profile.configured && (
									<button type="button" className="pd-row" onClick={() => setPanel("My path")}>
										<Route />
										{schedule.next < 0 ? "Daily goal reached" : `My path · ${stages[schedule.next]}`}
									</button>
								)}
								<button
									type="button"
									className={rhythm || (profile.configured && nextRow) ? "pd-row" : "pd-row pd-primary"}
									onClick={() => (index + 1 === lessons.length ? restart(0, true) : openLesson(index + 1))}
								>
									{index + 1 === lessons.length ? "Free play" : "Next lesson"}
									<ChevronRight />
								</button>
							</>
						)}
						{!performing && (!rhythm || !review.length || tempoAdvice(review, result, tempo).target !== tempo) && (
							<button type="button" className="pd-row" onClick={() => restart(index, false, true, stageId, exercise)}>
								<RotateCcw />
								Try again
							</button>
						)}
					</>
				) : null}
			</dialog>
		</section>
	);
}
