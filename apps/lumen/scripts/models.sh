#!/bin/sh
# Turns art/*.png concepts into raw GLBs with Tripo. Run from apps/lumen. Needs TRIPO_API_KEY.
T=~/.claude/skills/threejs-3d-generator/scripts/threejs_3d_asset.py
for n in "$@"; do
	python3 $T image --image art/$n.png --model v3.5-20261108 --face-limit 24000 --enable-image-autofix \
		--texture-alignment original_image --texture-quality standard --delight \
		--checkpoint artifacts/$n-job.json --wait --download --out-dir art/raw/$n > art/$n-3d.log 2>&1 &
done
wait
