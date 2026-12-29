import "@fontsource-variable/lexend";
import { createRoot } from "react-dom/client";
import { useRidgeline } from "./useRidgeline.tsx";
import "./standalone.css";

function Standalone() {
	const { title, orbs, scene } = useRidgeline();
	return (
		<main className="ridge-app">
			{scene}
			<header>
				<h1>{title}</h1>
				{orbs}
			</header>
		</main>
	);
}
createRoot(document.getElementById("root")!).render(<Standalone />);
