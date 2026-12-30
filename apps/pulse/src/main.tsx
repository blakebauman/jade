import { createRoot } from "react-dom/client";
import { Pulse } from "./Pulse.tsx";

createRoot(document.getElementById("app")!).render(<Pulse logoSrc="/tiles/pulse-logo.webp" storageKey="pulse.standalone.v1" />);
