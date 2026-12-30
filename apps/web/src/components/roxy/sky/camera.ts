import { type PerspectiveCamera, Vector3 } from "three";

/**
 * A long lens from the room's open corner, so it reads like a model on a table. The whole room is framed; a pinch or
 * the wheel comes closer, and a drag on nothing slides the view.
 */
export type View = { zoom: number; x: number; y: number };
export const ZOOM = { min: 1, max: 3.2 } as const;
const FROM = new Vector3(8, 7.6, 11).normalize();
const FAR = 46;
const right = new Vector3();
const up = new Vector3();
const p = new Vector3();
const look = new Vector3();
/** The room's outermost points: its platform, its walls and the alcove. */
const CORNERS = [
	[-2.1, -1.3, 4.1],
	[-2.1, 3.3, 4.1],
	[-0.7, 4.5, -0.6],
	[10.5, 4.5, -0.6],
	[10.6, -1.5, -0.6],
	[-0.7, 4.5, 8.4],
	[-0.7, -1.4, 8.6],
	[10.6, -1.4, 8.6],
].map((c) => new Vector3(...(c as [number, number, number])));

/** How far the view can slide at this zoom before the room leaves the middle of the screen (world units). */
const slack = (zoom: number) => ({ x: 7.2 * (1 - 1 / zoom), y: 5.4 * (1 - 1 / zoom) });

export function hold(v: View): View {
	const zoom = Math.min(ZOOM.max, Math.max(ZOOM.min, v.zoom));
	const s = slack(zoom);
	return { zoom, x: Math.min(s.x, Math.max(-s.x, v.x)), y: Math.min(s.y, Math.max(-s.y, v.y)) };
}

/** Points the camera, and says how many world units a pixel is worth (for sliding). */
export function aim(camera: PerspectiveCamera, size: { width: number; height: number }, v: View, pad: { top: number; bottom: number }) {
	const usable = Math.max(80, size.height - pad.top - pad.bottom);
	right.set(FROM.z, 0, -FROM.x).normalize();
	up.crossVectors(FROM, right).normalize();
	let x0 = 1e9;
	let x1 = -1e9;
	let y0 = 1e9;
	let y1 = -1e9;
	for (const c of CORNERS) {
		const x = c.dot(right);
		const y = c.dot(up);
		x0 = Math.min(x0, x);
		x1 = Math.max(x1, x);
		y0 = Math.min(y0, y);
		y1 = Math.max(y1, y);
	}
	// World units across the screen's height so the room fits both ways, then closer by the zoom.
	const unit = Math.max(((x1 - x0) * 1.05) / size.width, ((y1 - y0) * 1.02) / usable) / v.zoom;
	const cx = (x0 + x1) / 2 + v.x;
	const cy = (y0 + y1) / 2 + v.y + ((pad.top - pad.bottom) / 2) * unit;
	look.copy(right).multiplyScalar(cx).addScaledVector(up, cy);
	camera.fov = (2 * Math.atan((unit * size.height) / 2 / FAR) * 180) / Math.PI;
	camera.aspect = size.width / size.height;
	camera.near = 5;
	camera.far = 90;
	camera.position.copy(p.copy(look).addScaledVector(FROM, FAR));
	camera.up.set(0, 1, 0);
	camera.lookAt(look);
	camera.updateProjectionMatrix();
	camera.updateMatrixWorld();
	return unit;
}
