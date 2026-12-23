// Food, drink, soap, candles, mixtures, science you can hold, and growing things.
import type { Recipe } from "../thing";
import { bread } from "./bread";
import { cake } from "./cake";
import { colour } from "./colour";
import { dairy } from "./dairy";
import { dinner } from "./dinner";
import { drinks } from "./drinks";
import { frozen } from "./frozen";
import { goo } from "./goo";
import { grow } from "./grow";
import { jars } from "./jars";
import { meat } from "./meat";
import { sauce } from "./sauce";
import { soap } from "./soap";
import { sweets } from "./sweets";
import { wax } from "./wax";
export const KITCHEN: Recipe[] = [bread, cake, sweets, dinner, meat, sauce, jars, dairy, drinks, frozen, soap, wax, goo, colour, grow];
