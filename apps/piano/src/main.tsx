import { createRoot } from "react-dom/client";
import { PianoDrift } from "./Piano.tsx";

const root = document.querySelector("#app");
if (root) createRoot(root).render(<PianoDrift saveKey="piano.preview" paused={false} />);
