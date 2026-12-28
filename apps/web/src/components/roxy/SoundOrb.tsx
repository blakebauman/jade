import { useEffect } from "react";
import { SoundOrb as MuteOrb } from "#/components/play/SoundOrb.tsx";
import * as sound from "./sound.ts";

/** A Roxy screen's sound: which music and background it plays (`scene`), and the round key that mutes games. */
export function SoundOrb({ scene }: { scene: sound.Scene }) {
	useEffect(() => {
		sound.scene(scene);
		return () => sound.leave();
	}, [scene]);
	return <MuteOrb />;
}
