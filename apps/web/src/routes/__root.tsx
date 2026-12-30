import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Link, Outlet } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { RouteAnnouncer } from "#/components/RouteAnnouncer.tsx";
import { isLoadError, reloadNow } from "#/lib/recover.ts";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
	component: () => (
		<>
			<Outlet />
			<RouteAnnouncer />
		</>
	),
	notFoundComponent: () => (
		<main className="grid min-h-dvh place-items-center p-safe-6 text-center">
			<div className="space-y-5">
				<h1 className="text-4xl font-semibold">That square is empty</h1>
				<p className="text-page-muted">We couldn’t find that page.</p>
				<Link to="/" className="key">
					Back to the board
				</Link>
			</div>
		</main>
	),
	errorComponent: ({ error, reset }) =>
		isLoadError(error) ? (
			<NotLoaded error={error} />
		) : error instanceof DOMException && error.name === "TimeoutError" ? (
			<main className="grid min-h-dvh place-items-center p-safe-6 text-center">
				<div className="max-w-md space-y-5">
					<h1 className="text-3xl font-semibold">This is taking too long</h1>
					<p className="text-page-muted">Check your connection and try again.</p>
					<div className="flex flex-wrap justify-center gap-3">
						<button type="button" className="key" data-variant="go" onClick={() => window.location.reload()}>
							Try again
						</button>
						{import.meta.env.DEV && (
							<a href="/?preview=true" className="key">
								View homepage
							</a>
						)}
					</div>
				</div>
			</main>
		) : (
			<main className="grid min-h-dvh place-items-center p-safe-6 text-center">
				<div className="max-w-md space-y-5">
					<h1 className="text-4xl font-semibold">Something slipped off the board</h1>
					{/* A raw error (a validation dump, a stack) means nothing to a kid and can run off a phone's edge; keep it for the console. */}
					<p className="text-page-muted">Try again, or head back to the start.</p>
					<div className="flex flex-wrap justify-center gap-3">
						<button type="button" className="key" data-variant="go" onClick={reset}>
							Try again
						</button>
						<a
							href="/"
							className="key"
							onClick={(e) => {
								if (!window.jadeFresh || e.metaKey || e.ctrlKey || e.shiftKey) return;
								e.preventDefault();
								window.jadeFresh("/");
							}}
						>
							Back to the start
						</a>
					</div>
					<ErrorLog error={error} />
				</div>
			</main>
		),
});

/** A screen's code didn't arrive: the page loads itself again a few times, then leaves it to whoever's there. */
function NotLoaded({ error }: { error: unknown }) {
	const [trying, setTrying] = useState(true);
	useEffect(() => setTrying(window.jadeReload?.() ?? false), []);
	return (
		<main className="grid min-h-dvh place-items-center p-safe-6 text-center">
			<div className="max-w-md space-y-5" role="status">
				<h1 className="text-4xl font-semibold">{trying ? "One moment" : "This page didn’t load"}</h1>
				<p className="text-page-muted">{trying ? "Getting this page ready…" : "Check the internet, then try again."}</p>
				{!trying && (
					<button type="button" className="key" data-variant="go" onClick={reloadNow}>
						Try again
					</button>
				)}
				<ErrorLog error={error} />
			</div>
		</main>
	);
}

function ErrorLog({ error }: { error: unknown }) {
	useEffect(() => console.error(error), [error]);
	return null;
}
