import { Volume2, VolumeX } from "lucide-react";
import { useMuted } from "#/lib/gameSound.ts";

/** The round key that turns sound off and on, for every game at once. Goes in a game screen's `orbs`. */
export function SoundOrb({ disabled }: { disabled?: boolean }) {
	const [muted, toggle] = useMuted();
	const label = muted ? "Sound on" : "Sound off";
	return (
		<button type="button" className="orb glass" onClick={toggle} disabled={disabled} aria-pressed={muted} aria-label={label} title={label}>
			{muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
		</button>
	);
}
