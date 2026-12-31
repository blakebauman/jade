import { useCallback, useEffect, useRef, useState } from "react";
import type { Instrument } from "./audio.ts";

export function usePedal(instrument: Instrument) {
	const switches = useRef(new Set<string>());
	const tails = useRef(new Map<number, number>());
	const [active, setActive] = useState(false);
	const [sounding, setSounding] = useState<number[]>([]);
	const forget = useCallback((key: number) => {
		if (!tails.current.has(key)) return;
		window.clearTimeout(tails.current.get(key));
		tails.current.delete(key);
		setSounding([...tails.current.keys()]);
	}, []);
	const reset = useCallback(() => {
		switches.current.clear();
		setActive(false);
		for (const [key, timer] of tails.current) {
			window.clearTimeout(timer);
			instrument.release(key);
		}
		tails.current.clear();
		setSounding([]);
	}, [instrument]);
	useEffect(() => {
		const timers = tails.current;
		return () => {
			for (const id of timers.values()) window.clearTimeout(id);
		};
	}, []);
	function change(source: string, down: boolean) {
		if (down) switches.current.add(source);
		else switches.current.delete(source);
		if (!switches.current.size) reset();
		else setActive(true);
	}
	function lift(key: number) {
		if (!switches.current.size) {
			instrument.release(key);
			return;
		}
		if (tails.current.has(key)) return;
		tails.current.set(
			key,
			window.setTimeout(() => {
				forget(key);
				instrument.release(key);
			}, 5500),
		);
		setSounding([...tails.current.keys()]);
	}
	return { active, sounding, change, lift, forget, reset };
}
