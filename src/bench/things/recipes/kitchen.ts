// Food, drink, soap, candles, mixtures, science you can hold, and growing things.
import type { Recipe } from "../thing";
import { bread } from "./bread";
import { cake } from "./cake";
import { dinner } from "./dinner";
import { meat } from "./meat";
import { sweets } from "./sweets";
export const KITCHEN: Recipe[] = [bread, cake, sweets, dinner, meat];
