// Every everyday thing the bench can make, and how to find the right one from somebody's words. Each family of recipes keeps its own list, so two people never edit the same one.
import type { Recipe } from "./thing";
import { HOME } from "./recipes/home";
import { WORKSHOP } from "./recipes/workshop";
import { OUTDOOR } from "./recipes/outdoor";
import { SOFT } from "./recipes/soft";
import { KITCHEN } from "./recipes/kitchen";
import { PAPER } from "./recipes/paper";
import { ELECTRIC } from "./recipes/electric";
export const THINGS: Recipe[] = [...HOME, ...WORKSHOP, ...OUTDOOR, ...SOFT, ...KITCHEN, ...PAPER, ...ELECTRIC];
export const thingOf = (id: string) => THINGS.find((t) => t.id === id);
export type { Recipe } from "./thing";
