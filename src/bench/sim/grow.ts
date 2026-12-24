// Grows the lightest shape that carries what it has to, for a printer: the page's side of engine/src/field/grow.rs.
// It's told where the part may be, where it has to be, what pushes on it and how far it may give. z is up from the printer's bed. mm, N, N·m, MPa and GPa, as in feel.ts.
import type { Case } from "../core/types";
import type { Engine, Vec } from "./engine";
import { asCase, asPad, asStuff, type FeelHold, type FeelStuff } from "./feel";

/** A closed skin, mm. */
export type Skin = { at: ArrayLike<number>; tri: ArrayLike<number> };
export type GrowAsk = { /** Where it may be. */ room: Skin; /** Where it has to be, whatever else happens. */ must: Skin; /** How big its cubes are, about, mm. Nothing comes out thinner than two. */ cell: number; stuff: FeelStuff; holds: readonly FeelHold[]; cases: readonly Case[];
  /** How far a place that rides on hold `b` may move, as somebody standing on hold `a` sees it. */ still?: readonly { a: number; b: number; at: Vec; mm: number }[]; /** How far from straight up a side may lean with nothing under it, degrees. */ lean: number; /** The same on both sides of this plane. */ mirror?: { at: Vec; out: Vec } };
/** How it stands. `most` is how much of its limits it uses, as the cubes count it: `stress` and `sag` say the same for each. */
export type Grown = { kg: number; /** How much of the room is full. */ share: number; most: number; stress: number; sag: number; rounds: number; solves: number; steps: number; /** Moments that counted in the last rounds. */ cases: number };
export type Growing = { /** The size of its cubes, mm, how many may be filled, the few pushes that all its moments are mixes of, and how much of what has to be there hangs where nothing could ever hold it up. A round takes about as long as `cubes` times `ways`. */ is(): { cell: number; cubes: number; ways: number; floats: number }; go(rounds: number): Grown; /** How much of each limit it may use from now on. Under 1 when a finer look said that it was let off too lightly, over 1 when it has more left than the cubes think. */ tight(share: number): void; /** Goes on with smaller cubes from where it is, near what's there already. They're bigger than asked if there'd be more than `most` of them, each counted once for every push that had to be solved in a round so far. */ finer(cell: number, most?: number): void; /** Its skin, which runs on past the room and stays a hair inside what has to be there: add that and cut it to the room, or ask for it `cut`. `slim` takes so many mm off all round, or puts some on if it's under nought, except where it has to be. */ skin(o?: { slim?: number; fine?: number; cut?: boolean }): { at: Float64Array; tri: Uint32Array }; free(): void };
type Calls = { grow_new(p: number, n: number, v: number, nv: number, t: number, nt: number, mv: number, mnv: number, mt: number, mnt: number): number; grow_free(g: number): void; grow_go(g: number, rounds: number): number; grow_is(g: number): number; grow_tight(g: number, v: number): void; grow_finer(g: number, cell: number, most: number): number; grow_skin(g: number, slim: number, fine: number, cut: number): number; shape_hangs(v: number, nv: number, t: number, nt: number, cell: number, lean: number, span: number): number };

/** Gets ready to grow. Throws, in plain words, if it can't: there's no way through from one hold to another, or no room at all. Call `free` when you've done with it. */
export function grow(e: Engine, q: GrowAsk): Growing {
  if (q.stuff.grain) throw new Error("Only something without a grain can be grown.");
  const x = e.x as unknown as Calls, write = asCase(q.holds), still = q.still ?? [], m = q.mirror, t = Float64Array.from([q.cell, q.lean, 2, 10, m ? 1 : 0, ...(m ? [...m.at, ...m.out] : [0, 0, 0, 0, 0, 0]), ...asStuff(q.stuff), q.holds.length, ...q.holds.flatMap(asPad), q.cases.length, ...q.cases.flatMap(write), still.length, ...still.flatMap((s) => [s.a, s.b, ...s.at, s.mm])]);
  let g = e.lend([t, Float64Array.from(q.room.at), Uint32Array.from(q.room.tri), Float64Array.from(q.must.at), Uint32Array.from(q.must.tri)], (p, v, i, mv, mi) => x.grow_new(p, t.length, v, q.room.at.length / 3, i, q.room.tri.length / 3, mv, q.must.at.length / 3, mi, q.must.tri.length / 3)); if (!g) throw new Error(e.why());
  const mine = () => { if (!g) throw new Error("This has been put away already."); return g; };
  return {
    is: () => { const [ways, cubes, cell, floats] = e.out(x.grow_is(mine())); return { cell, cubes, ways, floats }; },
    go: (rounds) => { const [kg, share, most, stress, sag, n, solves, steps, cases] = e.guard(() => e.out(x.grow_go(mine(), rounds))); return { kg, share, most, stress, sag, rounds: n, solves, steps, cases }; },
    tight: (v) => x.grow_tight(mine(), v), finer: (cell, most = 1e6) => { if (!e.guard(() => x.grow_finer(mine(), cell, most))) throw new Error(e.why()); },
    skin: (o = {}) => { const l = e.guard(() => e.out(x.grow_skin(mine(), o.slim ?? 0, o.fine ?? 2, o.cut ? 1 : 0))), n = l[0] * 3; return { at: l.slice(2, 2 + n), tri: Uint32Array.from(l.subarray(2 + n, 2 + n + l[1] * 3)) }; }, free: () => { if (g) x.grow_free(g); g = 0; } };
}
/** What of a finished shape hangs over nothing, standing on the bed as it's given, z up: how much underside, mm², the biggest patch of it, and where that is. A side may lean out by `lean` degrees, and a gap up to `span` mm wide is bridged. */
export function hangs(e: Engine, s: Skin, o: { cell: number; lean: number; span: number }): { mm2: number; most: number; at: Vec } { const x = e.x as unknown as Calls, [mm2, most, a, b, c] = e.lend([Float64Array.from(s.at), Uint32Array.from(s.tri)], (v, t) => e.out(x.shape_hangs(v, s.at.length / 3, t, s.tri.length / 3, o.cell, o.lean, o.span))); return { mm2, most, at: [a, b, c] }; }
