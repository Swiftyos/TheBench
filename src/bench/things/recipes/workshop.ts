// Tools, jigs, toys, games and mechanisms.
import type { Recipe } from "../thing";
import { airrocket } from "./airrocket";
import { benchhelper } from "./benchhelper";
import { desktoy } from "./desktoy";
import { flyer } from "./flyer";
import { game } from "./game";
import { launcher } from "./launcher";
import { mechanism } from "./mechanism";
import { metalpart } from "./metalpart";
import { spinner } from "./spinner";
import { toycar } from "./toycar";
export const WORKSHOP: Recipe[] = [metalpart, mechanism, game, benchhelper, launcher, airrocket, spinner, desktoy, toycar, flyer];
