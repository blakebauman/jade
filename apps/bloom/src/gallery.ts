import Dexie from "dexie";
import type { Pose } from "./engine.ts";
import type { Stroke } from "./paint.ts";

export type Artwork = { id: string; title: string; image: string; version: 1; pose?: Pose; log: Stroke[] };
type Cover = Omit<Artwork, "log"> & { serial: number; favorite?: boolean };
type Entry = { serial: number; log: Stroke[] };

// Keep only thumbnails in memory. Opening one picture fetches just its commands.
export function galleryFor(owner: string) {
	const db = new Dexie(`${owner}.artwork`);
	db.version(1).stores({ covers: "++serial,id", commands: "serial" });
	const covers = db.table<Cover, number, Omit<Cover, "serial">>("covers");
	const commands = db.table<Entry, number>("commands");
	async function find(art: Artwork) {
		const matching = await covers.where("id").equals(art.id).reverse().toArray();
		const encoded = JSON.stringify(art.log);
		for (const candidate of matching) {
			const existing = await commands.get(candidate.serial);
			if (existing && JSON.stringify(existing.log) === encoded) return candidate;
		}
	}
	async function insert({ log, ...cover }: Artwork) {
		const serial = await covers.add(cover);
		await commands.add({ serial, log });
		return { ...cover, serial };
	}
	return {
		close: () => db.close(),
		async list() {
			const legacyKey = `${owner}.gallery`;
			const legacy = localStorage.getItem(legacyKey);
			if (legacy) {
				const items = JSON.parse(legacy) as Artwork[];
				await db.transaction("rw", covers, commands, async () => {
					for (const item of items.reverse()) {
						if (!(await find(item))) await insert(item);
					}
				});
				// Keep the old collection if the transaction failed or storage was interrupted.
				if (localStorage.getItem(legacyKey) === legacy) localStorage.removeItem(legacyKey);
			}
			return covers.reverse().toArray();
		},
		async change(serial: number, changes: Partial<Pick<Cover, "title" | "favorite">>) {
			if (!(await covers.update(serial, changes))) throw Error("Missing picture");
		},
		async open(cover: Cover): Promise<Artwork & { serial: number }> {
			const entry = await commands.get(cover.serial);
			if (!entry || cover.version !== 1) throw Error("Cannot read drawing");
			return { ...cover, log: entry.log };
		},
		async add(art: Artwork) {
			return db.transaction("rw", covers, commands, async () => {
				const candidate = await find(art);
				if (candidate) {
					const updated = { ...candidate, image: art.image, pose: art.pose };
					await covers.update(candidate.serial, updated);
					return { cover: updated, fresh: false };
				}
				return { cover: await insert(art), fresh: true };
			});
		},
	};
}
export type GalleryCover = Cover;
