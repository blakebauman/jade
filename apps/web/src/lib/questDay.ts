import { emptyQuestDay, type QuestDay, questKey, questsFor } from "@jade/core";
import { dayKey } from "./hooks.ts";

const CHANGED = "jade:quests";
export const storeKey = (childId: string) => `jade.quests.${childId}`;

export function read(childId: string, day: string): QuestDay {
	try {
		const saved = JSON.parse(localStorage.getItem(storeKey(childId)) ?? "null") as QuestDay | null;
		if (saved?.day === day) return saved;
	} catch {
		// Unreadable or blocked: today starts fresh.
	}
	return emptyQuestDay(day);
}

export function write(childId: string, state: QuestDay) {
	try {
		localStorage.setItem(storeKey(childId), JSON.stringify(state));
	} catch {
		// Storage blocked: progress lasts as long as the page.
	}
	window.dispatchEvent(new Event(CHANGED));
}

export const subscribe = (cb: () => void) => {
	window.addEventListener(CHANGED, cb);
	window.addEventListener("storage", cb);
	return () => {
		window.removeEventListener(CHANGED, cb);
		window.removeEventListener("storage", cb);
	};
};

/** Only a server response settles a claim. Replayed keys have already been paid unless games are Free. */
export function confirmQuest(childId: string, key: string, free: boolean) {
	if (!key.startsWith("quest:")) return;
	const day = dayKey();
	const quest = questsFor(childId, day).find((q) => questKey(day, q) === key);
	if (!quest) return;
	const state = read(childId, day);
	if (state.collected.includes(quest.id)) return;
	if (free) write(childId, { ...state, unpaid: [...(state.unpaid ?? []), quest.id] });
	else write(childId, { ...state, collected: [...state.collected, quest.id] });
}
