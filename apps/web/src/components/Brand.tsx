/** Keep the title in proportion as the space beside the navigation shrinks. */
export function Brand({ width }: { width: number }) {
	return <img className="brand-sticker" src="/jades-world.webp" alt="Jade's World" width={1080} height={360} style={{ width }} />;
}
