import "./practice.css";
import { KidTile } from "@jade/ui/components/kid-tile";
import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Brand } from "#/components/Brand.tsx";
import { useChild } from "#/lib/child.ts";

export function PracticeHeader({ subject, children }: { subject: "Spelling" | "Math"; children?: ReactNode }) {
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
			<div className="practice-scene">
				<h1>{subject}</h1>
				{children}
			</div>
		</header>
	);
}
