import type { SkyPlaceId } from "@jade/core/roxy";
import { cafe } from "./cafe.tsx";
import type { SkyPlace } from "./types.ts";

export const SKY: Partial<Record<SkyPlaceId, SkyPlace>> = { cafe };
