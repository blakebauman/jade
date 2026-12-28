// Compose at the chamber ratio so the moon and planets stay round on rotation.
export function landscape(scene: string, ratio: number, photo?: HTMLImageElement) {
	const c = document.createElement("canvas");

	c.width = Math.round(1600 * Math.min(1, ratio));
	c.height = Math.round(1600 * Math.min(1, 1 / ratio));
	const g = c.getContext("2d")!;
	const w = c.width,
		h = c.height;
	if (photo) {
		const scale = Math.max(w / photo.width, h / photo.height);
		g.drawImage(photo, (w - photo.width * scale) / 2, (h - photo.height * scale) / 2, photo.width * scale, photo.height * scale);
		g.fillStyle = "#06112555";
		g.fillRect(0, 0, w, h);
		return c;
	}
	const forest = scene === "forest";
	const sky = g.createLinearGradient(0, 0, 0, h);
	sky.addColorStop(0, forest ? "#08182d" : "#0e0829");
	sky.addColorStop(0.62, forest ? "#298980" : "#693ba7");
	sky.addColorStop(1, forest ? "#bce0aa" : "#ff945f");
	g.fillStyle = sky;
	g.fillRect(0, 0, w, h);
	function disc(x: number, y: number, r: number, color: string) {
		g.fillStyle = color;
		g.beginPath();
		g.arc(x, y, r, 0, Math.PI * 2);
		g.fill();
	}
	for (let i = 0; i < 280; i++) disc(w * ((i * 0.618034) % 1), h * 0.75 * (0.5 + 0.5 * Math.sin(i * 61)), i % 11 ? 1 : 2, "#ffffff9a");
	const r = Math.min(w, h) * 0.13;
	g.save();
	g.translate(0.71 * w, 0.32 * h);
	g.shadowColor = forest ? "#a8ffdf" : "#ffa8e0";
	g.shadowBlur = r * 0.6;
	disc(0, 0, r, forest ? "#e7ffda" : "#ee8db4");
	g.shadowBlur = 0;
	if (!forest) {
		g.rotate(-0.36);
		g.strokeStyle = "#ffd7b3";
		g.lineWidth = r * 0.13;
		g.beginPath();
		g.ellipse(0, 0, 1.75 * r, 0.3 * r, 0, -0.7, Math.PI + 0.7);
		g.stroke();
		disc(-r * 2, -r * 1.1, r * 0.26, "#aa8afb");
	} else {
		disc(-0.33 * r, 0.26 * r, 0.21 * r, "#cfe8c4");
		disc(-0.52 * r, -0.17 * r, 0.12 * r, "#cfe8c4");
	}
	g.restore();
	for (let layer = 0; layer < 4; layer++) {
		g.fillStyle = (forest ? ["#366579", "#1c4859", "#123445", "#081e30"] : ["#67478b", "#493267", "#2b214d", "#151432"])[layer]!;
		const count = Math.ceil(w / 35);
		for (let i = 0; i <= count; i++) {
			const x = i * 35,
				y = h * (0.53 + layer * 0.11 + 0.06 * Math.sin(i * 0.27 + layer * 2) + 0.036 * Math.cos(i * 0.76));
			g.fillRect(x - 20, y, 41, h);
			if (forest && layer > 0) {
				const height = (0.45 + 0.24 * Math.sin(i * 16) + layer * 0.18) * r;
				for (let j = 0; j < 3; j++) {
					const base = y + 8 - j * height * 0.22;
					g.beginPath();
					g.moveTo(x - height * 0.25, base);
					g.lineTo(x, base - height * 0.6);
					g.lineTo(x + height * 0.25, base);
					g.fill();
				}
			} else {
				g.beginPath();
				g.moveTo(x - 90, y + 90);
				g.lineTo(x, y - 45);
				g.lineTo(x + 90, y + 90);
				g.fill();
			}
		}
	}
	return c;
}
