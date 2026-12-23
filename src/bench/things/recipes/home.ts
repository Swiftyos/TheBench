// Solid things for the house, with no electronics in them. Most common first.
import type { Recipe } from "../thing";
import { bottle } from "./bottle";
import { box } from "./box";
import { candlestick } from "./candlestick";
import { cutout } from "./cutout";
import { timepiece } from "./timepiece";
import { diorama } from "./diorama";
import { figure } from "./figure";
import { frame } from "./frame";
import { hook } from "./hook";
import { rack } from "./rack";
import { riser } from "./riser";
import { shade } from "./shade";
import { sign } from "./sign";
import { stand } from "./stand";
import { tray } from "./tray";
import { utensil } from "./utensil";
import { vessel } from "./vessel";

export const HOME: Recipe[] = [bottle, box, stand, rack, tray, vessel, frame, cutout, candlestick, shade, hook, riser, timepiece, sign, diorama, figure, utensil];
