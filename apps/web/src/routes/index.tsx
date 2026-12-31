import { DEFAULT_NAME } from "@jade/core/roxy";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { ArrowRight, ChevronDown, Gamepad2, LogIn, X } from "lucide-react";
import { type FormEvent, lazy, Suspense, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Brand } from "#/components/Brand.tsx";
import { TileLogo } from "#/components/home/GameLogo.tsx";
import { authClient, signIn, signUp } from "#/lib/auth.ts";
import { rememberedUser } from "#/lib/device.ts";
import { flushPending } from "#/lib/offline.ts";

import "#/components/landing.css";

export const Route = createFileRoute("/")({
	validateSearch: z.object({ next: z.string().optional(), preview: z.literal(true).optional().catch(undefined) }),
	beforeLoad: async ({ search }) => {
		// Let a developer inspect the public screen without signing out of a test family.
		if (import.meta.env.DEV && search.preview) return;
		const to = search.next ?? "/profiles";
		// The installed app opens here; with no connection, a family already signed in on this device goes straight in.
		if (!navigator.onLine && rememberedUser()) throw redirect({ to });
		// A stalled session lookup must not strand visitors on the loading screen.
		const signal = AbortSignal.timeout(3000);
		let data: unknown;
		try {
			({ data } = await authClient.getSession({ fetchOptions: { signal } }));
		} catch {
			if (!signal.aborted && rememberedUser()) throw redirect({ to });
			return;
		}
		if (data) throw redirect({ to });
	},
	component: Landing,
});

const games = [
	["havoc", "Havoc Lab", "Build a wild machine, launch a robot and set off a chain reaction."],
	["pulse", "Pulse Foundry", "Keep the beat to build a stage, then record a beat of your own."],
	["piano", "Piano Drift", "Listen to a tune and play it back one note at a time, or make up your own."],
	["lumen", "Lumen Bay", "Grow a city by the sea and light up its great tower, ring by ring."],
	["ridge", "Ridgeline", "Race down a mountain trail, hop over logs and land a 360."],
	["bloom", "Paperbloom", "Color a picture and watch each piece lift off the page. Turn it around to see your pop-up world."],
	["squishy", "Squishy Studio", "Make a squishy, dress it up and take care of it."],
	["woods", "Campfire Woods", "Build an island with family and friends. Keep the fire going and bring lost animals home."],
	["gobble", "Gobble Town", "Start as a tiny hole. Gobble up flowers, cars and eventually whole houses."],
	["roxy", "Jade’s studio", "Mix outfits, hairstyles and accessories to create a look for Jade."],
	["town", "Jade’s Sky City", "Decorate a home and hunt for hidden treasures around town."],
	["phoenix", "Phoenix DJ Party", "Mix your own beats and light up the dance floor."],
	["jelly", "Jelly Blocks", "Turn and drop wobbly blocks to fill a row and watch it pop."],
] as const;

type Mode = "signin" | "signup";

const StudioArt = lazy(() => import("#/components/home/StudioPreview.tsx").catch(() => ({ default: () => <></> })));

function GameShelf({ join }: { join: () => void }) {
	const [section, ready] = useNearViewport(0);
	const [selected, setSelected] = useState<(typeof games)[number]>(games[0]);
	return (
		<section ref={section} id="games" aria-labelledby="games-title" className="landing-content">
			<h2 id="games-title">Explore the games</h2>
			<div className="game-selection">
				{games.map((game) => {
					const [id, name] = game;
					return (
						<button
							key={id}
							className="game-tile"
							type="button"
							aria-pressed={selected === game}
							aria-label={name}
							onClick={() => setSelected(game)}
						>
							<img
								src={`/tiles/${id === "ridge" || id === "havoc" ? id : `${id}-512`}.webp`}
								className="absolute inset-0 size-full object-cover"
								loading="lazy"
								decoding="async"
								alt=""
							/>
							{ready && id === "roxy" && (
								<Suspense fallback={null}>
									<StudioArt />
								</Suspense>
							)}
							<TileLogo id={id} name={DEFAULT_NAME} lazy />
						</button>
					);
				})}
			</div>
			<div className="flex flex-wrap items-center justify-between gap-4">
				<div aria-live="polite" aria-atomic="true" className="max-w-[56ch]">
					<h3 className="mb-1 text-2xl font-semibold">{selected[1]}</h3>
					<p className="text-page-muted">{selected[2]}</p>
				</div>
				<button type="button" className="key" data-variant="go" aria-haspopup="dialog" onClick={join}>
					Join to play <ArrowRight aria-hidden size={20} />
				</button>
			</div>
		</section>
	);
}

// Keep the public sign-in path independent of the practice components.
const Practice = lazy(async () => {
	try {
		const { LearnPreview } = await import("#/components/LearnPreview.tsx");
		return { default: LearnPreview };
	} catch {
		return { default: () => <p role="status">Practice couldn’t load. Reload the page to try again.</p> };
	}
});

function useNearViewport(margin: number) {
	const section = useRef<HTMLElement>(null);
	const [ready, setReady] = useState(false);
	useEffect(() => {
		if (!section.current || !("IntersectionObserver" in window)) {
			setReady(true);
			return;
		}
		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry?.isIntersecting) {
					setReady(true);
					observer.disconnect();
				}
			},
			{ rootMargin: `${margin}px` },
		);
		observer.observe(section.current);
		return () => observer.disconnect();
	}, [margin]);
	return [section, ready] as const;
}

function LearnSection() {
	const [section, ready] = useNearViewport(200);
	return (
		<section ref={section} id="learn" className="landing-content learn-preview" aria-label="Try a practice round">
			<Suspense fallback={<p role="status">Loading practice…</p>}>{ready && <Practice />}</Suspense>
		</section>
	);
}

function ForParents() {
	return (
		<section className="landing-content" id="parents" aria-labelledby="parents-title">
			<h2 id="parents-title">For parents</h2>
			{[
				[
					"How does our family get started?",
					"Create one parent account and add a profile for each kid. Kids pick their sticker to get started, with no email or password of their own. They can switch between Games and Learn on a laptop, iPad or phone. Practice rounds work offline, too.",
				],
				[
					"Where can I see progress?",
					"Open the family overview to see words and math facts mastered and stars earned. Choose Progress for a child to see what needs more practice.",
				],
				[
					"Can I set play limits?",
					"Yes. Choose separately for each kid. Let them play freely, set a daily practice goal before games open or let them spend stars on play time. Games earn tickets of their own. You decide whether practice stars can also pay for things in games.",
				],
				[
					"Can we practice this week’s spelling list?",
					"Paste the list or upload a photo of it. Kids hear each word aloud and spell it tile by tile. Missed words come back for review.",
				],
				[
					"How does math practice work?",
					"Choose times tables, mental math, fractions, decimals or word problems. Kids can hear questions aloud. The level adjusts as they go, and missed problems come with a worked solution.",
				],
			].map(([question, answer]) => (
				<details key={String(question)}>
					<summary>
						{question}
						<ChevronDown size={20} aria-hidden />
					</summary>
					<div className="max-w-[65ch] pb-6 text-page-muted">{answer}</div>
				</details>
			))}
		</section>
	);
}

function Landing() {
	const { next } = Route.useSearch();
	const navigate = useNavigate();
	const [mode, setMode] = useState<Mode>("signup");
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const dialog = useRef<HTMLDialogElement>(null);
	const fields = useRef<HTMLDivElement>(null);

	function openAccount(nextMode: Mode) {
		setMode(nextMode);
		setError(null);
		dialog.current?.showModal();
		fields.current?.scrollTo(0, 0);
	}

	async function onSubmit(e: FormEvent<HTMLFormElement>) {
		e.preventDefault();
		const f = new FormData(e.currentTarget);
		const email = String(f.get("email"));
		const password = String(f.get("password"));
		setBusy(true);
		setError(null);
		try {
			const res =
				mode === "signup"
					? await signUp.email({ email, password, name: String(f.get("name") || "Parent") })
					: await signIn.email({ email, password });

			if (res.error) return setError(res.error.message ?? "That didn’t work. Check your email and password.");
			// Practice queued while the session had lapsed can upload now.
			void flushPending();
			navigate({ to: next ?? (mode === "signup" ? "/parent" : "/profiles") });
		} catch {
			setError("We couldn’t connect. Check your connection and try again.");
		} finally {
			setBusy(false);
		}
	}

	return (
		<main className="landing">
			<section className="landing-scene px-safe-5" aria-labelledby="welcome">
				<picture>
					<source media="(max-aspect-ratio: 4/5)" srcSet="/landing/valley-portrait.webp" />
					<img src="/landing/valley.webp" fetchPriority="high" alt="" />
				</picture>
				<div className="landing-title">
					<span aria-hidden="true">A</span>
					<Brand width={680} />
					<span aria-hidden="true">7</span>
				</div>
				<div className="landing-menu">
					<h1 id="welcome">
						<span>A world to play in.</span> <span>Room to grow.</span>
					</h1>
					<div className="flex justify-center gap-3 sm:gap-5">
						<button type="button" className="landing-action" aria-haspopup="dialog" onClick={() => openAccount("signup")}>
							<Gamepad2 aria-hidden /> Join
						</button>
						<button type="button" className="landing-action" aria-haspopup="dialog" onClick={() => openAccount("signin")}>
							<LogIn aria-hidden /> Sign in
						</button>
					</div>
					<nav aria-label="Discover">
						<a href="#games">Games</a>
						<a href="#learn">Learn</a>
						<a href="#parents">For parents</a>
					</nav>
				</div>
			</section>
			<div className="mx-auto max-w-6xl px-safe-6 md:px-safe-10">
				<GameShelf join={() => openAccount("signup")} />
				<LearnSection />
				<ForParents />
			</div>
			<dialog
				ref={dialog}
				className="account-dialog"
				aria-labelledby="account-title"
				onCancel={(e) => {
					if (busy) e.preventDefault();
				}}
			>
				<div className="account-heading flex shrink-0 items-center justify-between gap-3">
					<h2 id="account-title" className="text-3xl font-semibold">
						{mode === "signup" ? "Join Jade’s World" : "Welcome back"}
					</h2>
					<button type="button" disabled={busy} className="orb" aria-label="Close" onClick={() => dialog.current?.close()}>
						<X aria-hidden />
					</button>
				</div>
				<div ref={fields} className="account-fields">
					<form className="grid gap-4" onSubmit={onSubmit}>
						{mode === "signup" && (
							<label className="block space-y-1.5">
								<span className="text-sm font-medium">Your name</span>
								<input name="name" className="field" autoComplete="name" placeholder="Parent or guardian" />
							</label>
						)}
						<label className="block space-y-1.5">
							<span className="text-sm font-medium">Email</span>
							<input
								name="email"
								type="email"
								required
								className="field"
								autoComplete="email"
								aria-invalid={!!error || undefined}
								aria-describedby={error ? "account-error" : undefined}
							/>
						</label>
						<label className="block space-y-1.5">
							<span className="text-sm font-medium">Password</span>
							<input
								name="password"
								type="password"
								required
								minLength={8}
								className="field"
								aria-invalid={!!error || undefined}
								aria-describedby={error ? "account-error" : undefined}
								autoComplete={mode === "signup" ? "new-password" : "current-password"}
							/>
						</label>
						{error && (
							<p id="account-error" role="alert" className="rounded-lg bg-page-deep px-3 py-2 text-sm text-page-ink">
								{error}
							</p>
						)}
						<button type="submit" className="key w-full" data-variant="go" disabled={busy}>
							{busy ? "One moment…" : mode === "signup" ? "Create family account" : "Sign in"}
						</button>
						<p className="text-xs text-page-muted">
							The account belongs to a parent. Kids pick their own sticker to play. No child email or password.
						</p>
					</form>
					<button
						type="button"
						disabled={busy}
						className="mt-3 min-h-11 font-semibold underline underline-offset-4"
						onClick={() => {
							setError(null);
							setMode(mode === "signup" ? "signin" : "signup");
							fields.current?.scrollTo(0, 0);
						}}
					>
						{mode === "signup" ? "Already joined? Sign in" : "New family? Join Jade’s World"}
					</button>
				</div>
			</dialog>
		</main>
	);
}
