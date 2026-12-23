// Solid things for the house, with no electronics in them. Most common first.
import type { Recipe } from "../thing";
import { bottle } from "./bottle";
import { box } from "./box";
import { frame } from "./frame";
import { rack } from "./rack";
import { stand } from "./stand";
import { tray } from "./tray";
import { vessel } from "./vessel";

export const HOME: Recipe[] = [bottle, box, stand, rack, tray, vessel, frame];
