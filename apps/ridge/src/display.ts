// The canvas fills the game via CSS. Budget its backing buffer in physical pixels.
export function drawingSize(width: number, height: number, dpr: number, coarse: boolean, limit: number, software = false) {
	const budget = software ? 360000 : coarse ? 3200000 : 4096 * 2304;
	const scale = Math.min(dpr, Math.sqrt(budget / (width * height)), limit / width, limit / height);
	return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
