import { books } from "../../bloom/artwork/briefs.mjs";

const briefs = new Map(Object.values(books).flatMap((book) => Object.entries(book)));
const system = `You design premium children's coloring book line art in layered paper. Reply with JSON only like {"parts":[{"d":"M100 600 Q500 100 900 600 L500 950 Z","layer":1,"height":25}]}.
Draw an original beautifully composed iconic illustration filling a square 1000x1000 page with 50 units margin. 10-18 distinct LARGE colorable pieces. Every piece must remain visible and contain a circle of radius 23. No tiny marks, lines or background rectangle. Smooth precise curves and intentional symmetry. Use overlapping shapes, draw back to front with ascending layers. One closed SVG path per region. Absolute uppercase M then explicit L, Q or C for each segment with integer coordinates 0 to 1000 then Z. No implicit commands, no XML, no text. Integer layer 1 to 6 and height 15 to 155, larger for nearer pieces.`;
// Only used by the loopback development server in bloom-art.mjs.
export default {
	async fetch(request, env) {
		const brief = briefs.get(new URL(request.url).pathname.slice(1));
		if (!brief || request.method !== "POST" || !env.NONCE || request.headers.get("x-art-session") !== env.NONCE)
			return new Response(null, { status: 404 });
		const model = "anthropic/claude-sonnet-5.6";
		const result = await env.AI.run(
			model,
			{ system, messages: [{ role: "user", content: brief[1] }], max_tokens: 5200 },
			{ gateway: { id: "jadesworld", collectLog: false, skipCache: true } },
		);
		const text = result.content
			.filter((x) => x.type === "text")
			.map((x) => x.text)
			.join("");
		return Response.json({ model, parts: JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)).parts });
	},
};
