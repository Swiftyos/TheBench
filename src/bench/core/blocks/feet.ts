// Stands a thing on the floor or a table. Its feet aren't anybody's part: they're only places where whatever holds the rest together has to reach the ground, spread wide enough that it doesn't fall over or walk about.
import type { Answer, Block, Sizes, Stand } from "../types";
import { num } from "./bits";

export const feet: Block = {
  id: "feet", name: "Four feet", says: "stands on four feet", does: ["stands"], after: 2, on: { fixed: "what has to stand up" },
  // Out to where its things are. At least six tenths of its height front and back, which keeps something tall from tipping when a weight swings in it, and a third of it to the sides, so that pulling a string or bumping it doesn't lay it over.
  size(_need, { around }): Sizes { const a = around ?? { lo: [-60, -40, 0], hi: [60, 40, 100] }, top = Math.max(20, a.hi[2]); return { x: Math.round(Math.max(Math.abs(a.lo[0]), Math.abs(a.hi[0]), 0.6 * top)), y: Math.round(Math.max(Math.abs(a.lo[1]), Math.abs(a.hi[1]), 0.35 * top, 25)), roam: Math.round(0.15 * top) }; },
  dials: { x: { says: "How far apart its feet are, front to back", unit: "mm", lo: 40, hi: 600 } },
  lay(as, s, on: Record<string, Stand>): Answer { const x = num(s, "x"), y = num(s, "y"), r = num(s, "roam"), at = on.fixed.at.at; return { things: [], mates: [], members: [{ id: on.fixed.member, name: "Stand", holds: [], own: [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j], k) => ({ id: `${as}.${k + 1}`, kind: "foot" as const, at: [at[0] + i * x, at[1] + j * y, at[2]], may: { x: [-r, r], y: [-r, r] } })) }] }; } };
