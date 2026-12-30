import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";

type Worklet = {
	port: { onmessage: (message: { data: number[] | number | null }) => void };
	process: (inputs: never[], outputs: Float32Array[][]) => boolean;
};
type Processor = new (options: { processorOptions: Float32Array[] }) => Worklet;

it("continues scheduled tails at the right sample but starts a live tap at its attack", () => {
	let mixer!: Worklet;
	const context = {
		currentFrame: 128,
		AudioWorkletProcessor: class {
			port = {};
		},
		registerProcessor(_name: string, Ctor: Processor) {
			mixer = new Ctor({ processorOptions: [Float32Array.of(0.1, 0.2, 0.3, 0.4)] });
		},
	};
	runInNewContext(readFileSync(new URL("./mixer.js", import.meta.url), "utf8"), context);
	const out = new Float32Array(128);
	const process = (data: number[]) => {
		out.fill(0);
		mixer.port.onmessage({ data });
		mixer.process([], [[out]]);
	};
	process([0, 126, 1, 1]);
	expect(out[0]).toBeCloseTo(Math.tanh(0.3));
	expect(out[1]).toBeCloseTo(Math.tanh(0.4));
	expect(out[2]).toBe(0);
	process([0, 126, 1, 0]);
	expect(out[0]).toBeCloseTo(Math.tanh(0.1));
	mixer.port.onmessage({ data: [0, 256, 1, 1] });
	mixer.port.onmessage({ data: [0, 258, 1, 1] });
	mixer.port.onmessage({ data: 258 });
	context.currentFrame = 256;
	out.fill(0);
	mixer.process([], [[out]]);
	expect(out[2]).toBeCloseTo(Math.tanh(0.3));
	expect(out[4]).toBe(0);
	process([0, 384, 1, 1]);
	mixer.port.onmessage({ data: null });
	context.currentFrame = 384;
	mixer.process([], [[out]]);
	expect(out.every((v) => v === 0)).toBe(true);
});
