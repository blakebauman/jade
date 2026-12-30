import { createRoot } from "react-dom/client";
import logo from "./assets/logo.webp";
import type { Game } from "./game.ts";
import { LumenBay } from "./LumenBay.tsx";

const q = new URLSearchParams(location.search);
const qa = q.has("qa");
const seed = q.has("seed") ? Number(q.get("seed")) : undefined;
// Tests and measurements drive the game from here. Without ?qa none of it is loaded.
const onGame = qa ? (g: Game | null) => void import("./qa.ts").then((m) => m.expose(g)) : undefined;
createRoot(document.getElementById("app")!).render(
	<LumenBay storageKey="lumen.standalone.v1" logo={<img src={logo} alt="Lumen Bay" />} seed={seed} onGame={onGame} />,
);
