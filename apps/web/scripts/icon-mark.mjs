// Embed a resolution-appropriate transparent cutout so each SVG stands alone.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [out, variant = "rounded"] = process.argv.slice(2);
const source = fileURLToPath(new URL("./brand/robot-j.webp", import.meta.url));
const small = variant === "small";
const maskable = variant === "maskable";
const size = maskable ? 360 : small ? 512 : 460;
const offset = (512 - size) / 2;
const png = execFileSync("magick", [source, "-resize", small ? "64x64" : "512x512", "-strip", "PNG32:-"]);

writeFileSync(
	out,
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <title>Jade's World</title>
  <rect width="512" height="512" rx="${maskable || variant === "bleed" ? 0 : 112}" fill="#102c35"/>
  <image x="${offset}" y="${offset}" width="${size}" height="${size}" href="data:image/png;base64,${png.toString("base64")}"/>
</svg>\n`,
);
