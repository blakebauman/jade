// Turns the raw Tripo models (art/raw) into what the game loads (src/assets/models): two levels of detail each, standing on
// the ground, one tile-sized base, colour map only. Needs @gltf-transform/{core,extensions,functions}, meshoptimizer, sharp:
//   NODE_PATH-style: run with TOOLS=<folder that has them installed> node scripts/models.mjs
import { globSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const need = createRequire(`${process.env.TOOLS}/x.js`);
const get = (n) => import(pathToFileURL(need.resolve(n)).href);
const { NodeIO } = await get("@gltf-transform/core");
const { ALL_EXTENSIONS } = await get("@gltf-transform/extensions");
const { weld, simplify, textureCompress, prune, dedup, flatten, join, meshopt, getBounds, transformMesh } =
	await get("@gltf-transform/functions");
const { MeshoptEncoder, MeshoptSimplifier } = await get("meshoptimizer");
const sharp = (await get("sharp")).default;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;

const SIZE = { spire: 4, fusion: 3 };
const TRIS = { spire: [15000, 4000] };
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
for (const file of globSync("art/raw/*/*-model.glb")) {
	const name = file.split("/")[2];
	for (const [k, goal] of (TRIS[name] ?? [6000, 800]).entries()) {
		const doc = await io.read(file);
		await doc.transform(flatten(), join(), weld());
		const root = doc.getRoot();
		for (const m of root.listMaterials())
			m.setNormalTexture(null)
				.setMetallicRoughnessTexture(null)
				.setEmissiveTexture(null)
				.setOcclusionTexture(null)
				.setMetallicFactor(0.1)
				.setRoughnessFactor(0.55);
		const count = () =>
			root
				.listMeshes()
				.flatMap((m) => m.listPrimitives())
				.reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
		await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: goal / count(), error: k ? 0.2 : 0.01 }));
		const { min, max } = getBounds(root.listScenes()[0]);
		const s = ((SIZE[name] ?? 2) * 0.97) / Math.max(max[0] - min[0], max[2] - min[2]);
		const [cx, cz] = [(min[0] + max[0]) / 2, (min[2] + max[2]) / 2];
		for (const node of root.listNodes())
			if (node.getMesh()) {
				const w = node.getWorldMatrix();
				node.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
				transformMesh(node.getMesh(), w);
				transformMesh(node.getMesh(), [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, -cx * s, -min[1] * s, -cz * s, 1]);
			}
		await doc.transform(
			textureCompress({
				encoder: sharp,
				targetFormat: "webp",
				resize: k ? [256, 256] : name === "spire" ? [1024, 1024] : [512, 512],
				quality: 82,
			}),
			prune(),
			dedup(),
			meshopt({ encoder: MeshoptEncoder, level: "medium" }),
		);
		const out = `src/assets/models/${name}${k ? "-far" : ""}.glb`;
		await io.write(out, doc);
		const b = getBounds(root.listScenes()[0]);
		console.log(out, Math.round(count()), "tris", b.max.map((v) => v.toFixed(2)).join(" "));
	}
}
