/**
 * Whether WebGL is running without a real graphics chip (SwiftShader, llvmpipe: a machine with no GPU, like a test
 * runner, or a browser that's given up on its GPU). Then there's no sun shadow, no high-density drawing and a plainer
 * Roxy: all of it would leave the town at a frame a second. Asked once, on a scratch canvas.
 */
let software: boolean | undefined;
export function softwareGl() {
	if (software !== undefined) return software;
	software = false;
	try {
		const gl = document.createElement("canvas").getContext("webgl2") ?? document.createElement("canvas").getContext("webgl");
		const info = gl?.getExtension("WEBGL_debug_renderer_info");
		const name = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
		software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
		gl?.getExtension("WEBGL_lose_context")?.loseContext();
	} catch {}
	return software;
}
