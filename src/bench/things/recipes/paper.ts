// Paper and card, optics and cameras, and instruments without electronics.
import type { Recipe } from "../thing";
import { book } from "./book";
import { camrig } from "./camrig";
import { card } from "./card";
import { cardboard } from "./cardboard";
import { decor } from "./decor";
import { giftbox } from "./giftbox";
import { mache } from "./mache";
import { origami } from "./origami";
import { papertoy } from "./papertoy";
import { percussion } from "./percussion";
import { photokit } from "./photokit";
import { printmaking } from "./printmaking";
import { scope } from "./scope";
import { show } from "./show";
import { strings } from "./strings";
import { wind } from "./wind";
export const PAPER: Recipe[] = [printmaking, cardboard, decor, origami, scope, show, photokit, camrig, giftbox, papertoy, book, card, mache, percussion, wind, strings];
