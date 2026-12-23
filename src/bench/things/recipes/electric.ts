// The electronics recipes, most common first. Add a new one here once it type-checks: the whole app reads this list.
import type { Recipe } from "../thing";
import { alarm } from "./alarm";
import { clock } from "./clock";
import { lamp } from "./lamp";
import { meter } from "./meter";
import { noise } from "./noise";
import { wearlight } from "./wearlight";

export const ELECTRIC: Recipe[] = [lamp, meter, wearlight, alarm, clock, noise];
