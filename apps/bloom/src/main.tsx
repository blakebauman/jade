import { createRoot } from "react-dom/client";
import { Paperbloom } from "./App.tsx";

const logo = document.querySelector<HTMLImageElement>("#opening img")!.src;
createRoot(document.getElementById("app")!).render(<Paperbloom storageKey="paperbloom" logo={logo} />);
