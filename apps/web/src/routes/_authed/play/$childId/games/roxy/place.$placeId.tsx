import { SKY_PLACES } from "@jade/core/roxy";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SkyScreen } from "#/components/roxy/sky/SkyScreen.tsx";
import { useChild } from "#/lib/child.ts";
import { roxyQuery } from "#/lib/roxy.ts";

export const Route = createFileRoute("/_authed/play/$childId/games/roxy/place/$placeId")({
	params: {
		parse: (p) => ({ placeId: z.enum(SKY_PLACES).parse(p.placeId) }),
		stringify: (p) => ({ placeId: p.placeId }),
	},
	loader: ({ context, params }) => context.queryClient.ensureQueryData(roxyQuery(params.childId)),
	component: PlaceScreen,
});

function PlaceScreen() {
	const child = useChild();
	const { placeId } = Route.useParams();
	const { data } = useSuspenseQuery(roxyQuery(child.id));
	return <SkyScreen key={`${child.id}-${placeId}`} childId={child.id} place={placeId} data={data} />;
}
