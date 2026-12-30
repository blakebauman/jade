#!/bin/sh
# Generates src/assets/audio from scripts/audio.tsv with ElevenLabs. Run from apps/lumen. Needs ELEVENLABS_API_KEY.
A=~/.claude/skills/threejs-audio-generator/scripts/threejs_audio_asset.py
while IFS="$(printf '\t')" read -r n d kind p; do
	[ -s "art/audio/$n.mp3" ] && continue
	loop=""; [ "$kind" = loop ] && loop="--loop"
	python3 $A sfx --prompt "$p" --duration "$d" $loop --prompt-influence 0.6 --out "art/audio/$n.mp3" </dev/null || echo "FAIL $n"
done < scripts/audio.tsv
[ -s art/audio/music.mp3 ] || python3 $A music --instrumental --duration 80 --out art/audio/music.mp3 --prompt "warm optimistic downtempo electronica for a futuristic city builder game, 92 BPM, soft mallets, mellow rhodes chords, airy pads, light brushed beat, round bass, curious and calm, constant energy with no intro, outro or fade, designed to loop, instrumental"
