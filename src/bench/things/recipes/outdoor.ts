// Garden, yard, camp, fire, water and bike things, and frames big enough to stand under.
import type { Recipe } from "../thing";
import { animalhouse } from "./animalhouse";
import { campstove } from "./campstove";
import { cart } from "./cart";
import { fireplace } from "./fireplace";
import { gardenseat } from "./gardenseat";
import { gardenwater } from "./gardenwater";
import { pipeframe } from "./pipeframe";
import { planter } from "./planter";
import { slotply } from "./slotply";
import { stall } from "./stall";
import { swing } from "./swing";
import { trestle } from "./trestle";
export const OUTDOOR: Recipe[] = [planter, gardenseat, trestle, slotply, pipeframe, stall, animalhouse, gardenwater, cart, campstove, fireplace, swing];
