import { createFileRoute, redirect } from "@tanstack/react-router";

/** The game back buttons and play gate still use this address. Home opens on Games. */
export const Route = createFileRoute("/_authed/play/$childId/games/")({
	beforeLoad: ({ params }) => {
		throw redirect({ to: "/play/$childId", params, replace: true });
	},
});
