import "#/components/profiles.css";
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
		<main className="profiles">
			<header className="profiles-landscape px-safe-5">
				<Brand width={540} />
				<Link to="/parent" className="profiles-parents">
					<Settings2 className="size-5" aria-hidden /> Parents
				</Link>
			</header>
			<section className="profiles-picker px-safe-5 pb-safe-8">
				<h1>Who’s playing?</h1>
				{kids.length === 0 ? (
					<div className="mx-auto max-w-sm space-y-5 text-center">
						<p className="text-page-muted">Add your first player to start exploring the games.</p>
						<Link to="/parent/kids" className="key" data-variant="go">
							Add a player
						</Link>
					</div>
				) : (
					<ul className="profiles-list">
						{kids.map((k) => (
							<li key={k.id}>
								{/* Each kid is their own round sticker, big enough to tap from across the table; the one under the
								    pointer or the keyboard wears the shelf's select ring, as a console's user picker does. */}
								<Link to="/play/$childId" params={{ childId: k.id }} onClick={() => speaker.unlock()} className="user-pick">
									<span aria-hidden className="user-pick-ring">
										<KidTile name={k.name} avatar={k.avatar} frame={k.frame} size={136} />
									</span>
									<span className="profiles-name">{k.name}</span>
								</Link>
							</li>
						))}
					</ul>
				)}
			</section>
		</main>
	);
}
