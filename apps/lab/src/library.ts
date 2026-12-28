import { parseBuild, type snapshot } from "./build";
import { drawPlan } from "./plan";

type Design = ReturnType<typeof snapshot> & { name?: string };

// Slot one deliberately uses the original key and on-disk format.
export function library(root: HTMLElement, buildKey: string, inspecting: boolean, onPick: () => void) {
	const slots = Array.from({ length: 4 }, (_, index) => {
		const number = index + 1;
		const key = index === 0 ? `${buildKey}.blueprint` : `${buildKey}.blueprint.${number}`;
		const card = document.createElement("button");
		card.id = `slot-${number}`;
		card.type = "button";
		card.className = "plan-card";
		const caption = document.createElement("span");
		const preview = document.createElement("canvas");
		preview.width = 360;
		preview.height = 144;
		preview.setAttribute("aria-hidden", "true");
		card.appendChild(preview);
		card.appendChild(caption);
		root.appendChild(card);
		card.onclick = () => {
			selected = index;
			onPick();
		};
		let design: Design | undefined;
		return {
			read() {
				if (!inspecting) {
					try {
						design = parseBuild(localStorage.getItem(key) ?? "null");
					} catch {
						design = undefined;
					}
				}
				const name = typeof design?.name === "string" ? design.name.trim().slice(0, 24) : "";
				caption.textContent = `${number} · ${design ? name || "Blueprint" : "Empty"}`;
				card.setAttribute("aria-label", `Slot ${number}, ${design ? name || "Blueprint" : "empty"}`);
				card.setAttribute("aria-pressed", String(selected === index));
				preview.hidden = !design;
				if (design) drawPlan(preview, design);
				return design;
			},
			write(data?: Design) {
				if (!inspecting) {
					if (data) localStorage.setItem(key, JSON.stringify(data));
					else localStorage.removeItem(key);
				}
				design = data;
			},
		};
	});
	let selected = 0;
	return {
		read() {
			return slots.map((slot) => slot.read())[selected];
		},
		write(data?: Design) {
			slots[selected]!.write(data);
		},
		get number() {
			return selected + 1;
		},
	};
}
