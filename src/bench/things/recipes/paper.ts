// Paper and card, optics and cameras, and instruments without electronics.
import type { Recipe } from "../thing";
import { book } from "./book";
import { camrig } from "./camrig";
import { cardboard } from "./cardboard";
import { decor } from "./decor";
import { giftbox } from "./giftbox";
import { mache } from "./mache";
import { origami } from "./origami";
import { papertoy } from "./papertoy";
import { photokit } from "./photokit";
import { card } from "./card";
import { printmaking } from "./printmaking";
import { scope } from "./scope";
export const PAPER: Recipe[] = [cardboard, decor, printmaking, card, papertoy, book, origami, giftbox, mache, photokit, camrig, scope];
