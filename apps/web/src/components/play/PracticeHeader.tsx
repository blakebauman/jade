import "./practice.css";
import { KidTile } from "@jade/ui/components/kid-tile";
import { Pips } from "@jade/ui/components/tile";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Lock, type LucideIcon, Play } from "lucide-react";
import type { ReactNode } from "react";
import { Brand } from "#/components/Brand.tsx";
import { GameLogo } from "#/components/home/GameLogo.tsx";
import { useChild } from "#/lib/child.ts";

const subjects = { Spelling: "spelling", Math: "math", Code: "code" } as const;

export function PracticeHeader({ subject, children }: { subject: keyof typeof subjects; children?: ReactNode }) {
	const child = useChild();
	return (
		<header>
			<div className="practice-bar">
				<Link to="/play/$childId" params={{ childId: child.id }} className="key" data-variant="felt">
					<ArrowLeft className="size-5" aria-hidden /> Home
				</Link>
				<Brand width={172} />
				<div className="flex min-w-0 items-center gap-3 justify-self-end">
					<span aria-hidden>
						<KidTile name={child.name} avatar={child.avatar} frame={child.frame} size={44} />
					</span>
					<span className="truncate font-display text-xl font-semibold">{child.name}</span>
				</div>
			</div>
			<div className="practice-scene" data-subject={subjects[subject]}>
				<h1>
					<span className="sr-only">{subject}</span>
					<GameLogo id={subjects[subject]} />
				</h1>
				{children}
			</div>
		</header>
	);
}

type TopicProps = { id: string; icon: LucideIcon; label: string; hint: string; level?: number };

export function TopicContent({ id, icon: Icon, label, hint, level }: TopicProps) {
	return (
		<>
			<span className="topic-icon" aria-hidden>
				<Icon strokeWidth={2.5} />
			</span>
			<div className="topic-info min-w-0">
				<h3 className="font-display text-xl font-semibold">{label}</h3>
				<div id={id} className="topic-details text-sm text-page-muted">
					<p>{hint}</p>
					{level !== undefined && (
						<div className="topic-level">
							<span aria-hidden className="inline-flex">
								<Pips box={level} />
							</span>
							Level {level}
							<span className="sr-only"> of 5</span>
						</div>
					)}
				</div>
			</div>
			{level === undefined ? (
				<Lock className="mx-auto size-5 text-page-muted" aria-hidden />
			) : (
				<span className="topic-play" aria-hidden>
					<Play className="size-4 fill-current" /> <span>Play</span>
				</span>
			)}
		</>
	);
}
