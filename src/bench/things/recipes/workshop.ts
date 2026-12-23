// Tools, jigs, toys, games and mechanisms.
import type { Recipe } from "../thing";
import { benchhelper } from "./benchhelper";
import { airrocket } from "./airrocket";
import { desktoy } from "./desktoy";
import { game } from "./game";
import { spinner } from "./spinner";
import { launcher } from "./launcher";
import { mechanism } from "./mechanism";
import { metalpart } from "./metalpart";
import { toycar } from "./toycar";
export const WORKSHOP: Recipe[] = [metalpart, mechanism, game, benchhelper, launcher, airrocket, spinner, desktoy, toycar];
