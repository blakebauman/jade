import type { SkyPlaceId } from "@jade/core/roxy";
import { cafe } from "./cafe.tsx";
import { loft } from "./loft.tsx";
import { park } from "./park.tsx";
import { petshop } from "./petshop.tsx";
import { school } from "./school.tsx";
import { tram } from "./tram.tsx";
import type { SkyPlace } from "./types.ts";

export const SKY: Record<SkyPlaceId, SkyPlace> = { loft, park, petshop, school, cafe, tram };
