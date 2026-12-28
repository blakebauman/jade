import { KidTile } from "@jade/ui/components/kid-tile";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Settings2 } from "lucide-react";
import { Brand } from "#/components/Brand.tsx";
import { childrenQuery } from "#/lib/queries.ts";
import { speaker } from "#/lib/speaker.ts";

export const Route = createFileRoute("/_authed/profiles")({
	loader: async ({ context }) => {
		const kids = await context.queryClient.ensureQueryData(childrenQuery);
		// One kid has nobody to choose between, so they go straight to their games (which carry the Parents key instead).
		const only = kids.length === 1 && kids[0];
		if (only) throw redirect({ to: "/play/$childId", params: { childId: only.id }, replace: true });
	},
	component: Profiles,
});

function Profiles() {
	const { data: kids } = useSuspenseQuery(childrenQuery);
	return (
		<main className="mx-auto flex min-h-dvh max-w-5xl flex-col px-safe-5 py-safe-8 md:px-safe-10">
			<header className="flex items-center justify-between">
				<Brand size={26} />
				<Link to="/parent" className="key" data-variant="felt">
					<Settings2 className="size-5" aria-hidden /> Parents
				</Link>
			</header>
			<section className="grid flex-1 content-center gap-10 py-10">
				<h1 className="text-center text-4xl font-semibold md:text-5xl">Who’s playing?</h1>
				{kids.length === 0 ? (
					<div className="mx-auto max-w-sm space-y-5 text-center">
						<p className="text-page-muted">No kids yet. A parent adds each child and their word lists first.</p>
						<Link to="/parent/kids" className="key" data-variant="go">
							Add a child
						</Link>
					</div>
				) : (
					<ul className="flex flex-wrap justify-center gap-8 md:gap-12">
						{kids.map((k) => (
							<li key={k.id}>
								{/* Each kid is their own round sticker, big enough to tap from across the table; the one under the
								    pointer or the keyboard wears the wall's select ring, as a console's user picker does. */}
								<Link
									to="/play/$childId"
									params={{ childId: k.id }}
									onClick={() => speaker.unlock()}
									className="user-pick group flex flex-col items-center gap-4 rounded-3xl p-2"
								>
									<span className="user-pick-ring">
										<KidTile name={k.name} avatar={k.avatar} size={136} />
									</span>
									<span className="font-display text-2xl font-medium text-page-ink">{k.name}</span>
								</Link>
							</li>
						))}
					</ul>
				)}
			</section>
		</main>
	);
}
