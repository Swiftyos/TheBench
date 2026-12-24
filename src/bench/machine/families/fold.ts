// Arms that swing flat against the body: where each one ends up, and how big the whole thing is then.
import type { Item } from "../model";

/** A small drone's body and pivots, millimetres. `af` and `ar` are the front and back arms' lengths, pivot to motor. */
export type Folds = { front: number; back: number; nose: number; pf: number; pr: number; af: number; ar: number; pyF: number; pyR: number; rm: number };
/** Length and width with its arms in and its propellers folded along them. */
export const swept = (f: Folds, _: { top: number }): [number, number] => [Math.max(f.nose + 20, f.pr + f.ar + f.rm) - Math.min(f.back, f.pf - f.af - f.rm), 2 * (f.pyR + f.rm + 1.2)];
/** Which way an arm points when it's folded: the front pair back along the body, the back pair forward. */
export const tucked = (i: Pick<Item, "type" | "turn">): [number, number, number] => [0, 0, i.type === "arm-front" ? 180 : 0];
