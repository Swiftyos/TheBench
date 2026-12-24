// How close two shapes are. Cutting one solid with another is what takes the time, so the engine first finds out whether they touch at all. Only pairs that do go on to be cut.
import { gapOf, sunk, type Hub, type Tree } from "../sim/touch";
import type { Mat, Vec } from "../sim/engine";
export { ever, facing, gapOf, gaps, inside, reach, touching, treeOf, type Hub, type Pair, type Placed, type Seen, type Spot, type Tree } from "../sim/touch";

/** A hair's breadth. Skins this close are as good as touching, and go on to be cut to find out. */
const HAIR = 0.001;
/** Is one of two parts inside the other, or a piece of it? Their skins needn't touch for that. */
export const buried = (A: Tree[], C: Tree[], R: Mat, t: Vec, hub?: Hub): boolean => A.some((a) => C.some((c) => sunk(a, c, R, t, hub)));
/** Could two parts share any space? No is certain. Yes means their skins touch or cross, or one is inside the other. With a hub, given in the second's measurements, only what's outside it counts. */
export function meets(A: Tree[], C: Tree[], R: Mat, t: Vec, hub?: Hub): boolean { for (const a of A) for (const c of C) if (gapOf(a, c, R, t, HAIR, HAIR, hub) < Infinity) return true; return buried(A, C, R, t, hub); }
/** The gap between two parts made of several shapes, no further than `most`. */
export function apart(A: Tree[], C: Tree[], R: Mat, t: Vec, most: number, enough = 0, hub?: Hub): number { let best = Infinity; for (const a of A) for (const c of C) { const g = gapOf(a, c, R, t, Math.min(most, best), enough, hub); if (g < best) { best = g; if (best <= enough) return best; } } return best; }
/** A shape seen from a joint. */
export const seenFrom = (of: Tree, at: Vec, u: Vec, v: Vec, slide: boolean) => ({ of, at, u, v, slide });
