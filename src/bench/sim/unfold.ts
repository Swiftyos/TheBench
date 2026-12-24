// Cuts the skin of something soft into pieces that lie flat, as a dressmaker would. The sums are in engine/src/unfold.rs.
import type { Engine, Vec } from "./engine";

type V2 = [number, number];
/** `wall` is how thick the sheet is, or 0 for something solid whose whole skin gets covered. `give` is the stretch it takes, as a share. `wide` is the widest sheet. `sharp` is the cosine of the steepest crease that may run across a piece. `most` is how many pieces it may come to. */
export type Skin = { wall: number; give: number; wide: number; sharp: number; most?: number };
/** One flat piece. `sides` says which sides of the thing it covers, in bits: +x, −x, +y, −y, +z, −z. `up` is how far it goes along x, y and z of the thing for each step along the flat piece. A corner's `to` is the piece across the edge that starts there, or −1 for an open edge. A fold is away from you if its angle is more than nothing. */
export type Panel = { sides: number; area: number; flat: number; rms: number; worst: number; n: Vec; c: Vec; up: [V2, V2, V2]; loops: { at: V2; to: number; on: Vec }[][]; folds: { a: V2; b: V2; deg: number }[] };

export function unfolded(e: Engine, s: { positions: ArrayLike<number>; triangles: ArrayLike<number> }, q: Skin): Panel[] {
  if (!e.x.unfold_run) return []; const o = e.lend([Float64Array.from(s.positions), Float64Array.from(s.triangles)], (v, t) => e.out(e.x.unfold_run(v, s.positions.length / 3, t, s.triangles.length / 3, q.wall, q.give, q.wide, q.sharp, q.most ?? 16) as number)); let i = 0; const next = () => o[i++], two = (): V2 => [next(), next()], three = (): Vec => [next(), next(), next()], many = <T>(f: () => T): T[] => Array.from({ length: next() }, f);
  return many(() => ({ sides: next(), area: next(), flat: next(), rms: next(), worst: next(), n: three(), c: three(), up: [two(), two(), two()], loops: many(() => many(() => ({ at: two(), to: next(), on: three() }))), folds: many(() => ({ a: two(), b: two(), deg: (next() * 180) / Math.PI })) }));
}
