import { mountLab } from "./mount";

void mountLab(document.getElementById("lab")!, new AbortController().signal).catch(() => {
	document.body.textContent = "Havoc Lab needs WebGL 2. Check your browser’s graphics settings and reload.";
	document.body.style.color = "white";
});
