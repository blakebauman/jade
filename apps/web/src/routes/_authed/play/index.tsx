import { createFileRoute, redirect } from "@tanstack/react-router";

/** No kid in the address: Who's playing? sends an only kid on to their games, and asks when there are more. */
export const Route = createFileRoute("/_authed/play/")({
	beforeLoad: () => {
		throw redirect({ to: "/profiles", replace: true });
	},
});
