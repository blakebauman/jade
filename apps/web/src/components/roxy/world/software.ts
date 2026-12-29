/**
 * Whether WebGL is running without a real graphics chip (SwiftShader, llvmpipe: a machine with no GPU, like a test
 * runner, or a browser that's given up on its GPU). Then there's no sun shadow, no high-density drawing and a plainer
 * Roxy: all of it would leave the town at a frame a second. Asked once, on a scratch canvas.
 *
 * Most browsers name what they draw with. Safari's engine says "Apple GPU" everywhere, even on Linux with no GPU at
 * all, so there it's timed instead, once for each tab.
 */
let software: boolean | undefined;
export function softwareGl() {
	if (software !== undefined) return software;
	software = false;
	try {
		const gl = document.createElement("canvas").getContext("webgl2");
		const info = gl?.getExtension("WEBGL_debug_renderer_info");
		const name = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
		software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name) || (!!gl && /^apple gpu$/i.test(name) && timed(gl));
		gl?.getExtension("WEBGL_lose_context")?.loseContext();
	} catch {}
	return software;
}

/** The timing can take half a second on a slow machine, so its answer is kept while the tab is open. */
const KEPT = "jade.slow-gl";
function timed(gl: WebGL2RenderingContext) {
	try {
		const kept = sessionStorage.getItem(KEPT);
		if (kept) return kept === "yes";
	} catch {}
	const slow = drawsSlowly(gl);
	try {
		sessionStorage.setItem(KEPT, slow ? "yes" : "no");
	} catch {}
	return slow;
}

const PROBE_SIZE = 512;
/** A desktop graphics chip takes about 3ms over the probe, and four fast processor cores 110. */
const PROBE_SLOW_MS = 60;
const PROBE_VERTEX = `#version 300 es
void main() {
	gl_Position = vec4( gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0 );
}`;
const PROBE_FRAGMENT = `#version 300 es
precision highp float;
out vec4 colour;
void main() {
	vec3 v = gl_FragCoord.xyx * 0.01;
	for ( int i = 0; i < 256; i ++ ) v = sin( v.yzx * 1.7 + v ) + cos( v.zxy );
	colour = vec4( v, 1.0 );
}`;

/** Times a small picture that's a lot of work for each pixel. Slow means slow three times running, so a hiccup isn't mistaken for it. */
function drawsSlowly(gl: WebGL2RenderingContext) {
	gl.canvas.width = gl.canvas.height = PROBE_SIZE;
	const program = gl.createProgram();
	for (const [type, source] of [
		[gl.VERTEX_SHADER, PROBE_VERTEX],
		[gl.FRAGMENT_SHADER, PROBE_FRAGMENT],
	] as const) {
		const shader = gl.createShader(type);
		if (!shader) return false;
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
	gl.useProgram(program);
	const pixel = new Uint8Array(4);
	const draw = (size: number) => {
		const from = performance.now();
		gl.viewport(0, 0, size, size);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		// Reading a pixel back waits for the drawing to finish.
		gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
		return performance.now() - from;
	};
	// One pixel first, so compiling isn't counted.
	draw(1);
	for (let i = 0; i < 3; i++) if (draw(PROBE_SIZE) < PROBE_SLOW_MS) return false;
	return true;
}
