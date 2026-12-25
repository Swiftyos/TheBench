// Whether a part can be got into the place that was cut for it, and which way it goes in. A pocket the exact shape of a servo is no good if the servo can't get to it.
import type { Kernel } from "../geometry";
import { spotOf } from "../lab/stack/shapes";
import { euler, flip, len, mul, sub, times, turned, unturned, type Vec } from "../sim/engine";
import { eulerOf } from "./limbs";
import type { Built, Item } from "./model";
import { both, cut, hull, join, put, type Solid, solidOf, swell } from "./solid";

/** One of the six ways along the sides of the part it goes into. */
export type Way = `${"x" | "y" | "z"}${"+" | "-"}`;
export const WAYS: Way[] = ["x+", "x-", "y+", "y-", "z+", "z-"];
export const vecOf = (w: Way): Vec => {
  const v: Vec = [0, 0, 0];
  v["xyz".indexOf(w[0])] = w[1] === "+" ? 1 : -1;
  return v;
};
/** All the room a shape takes up on its way along `v`. What's hollow in it counts as full. */
export function swept(s: Solid, v: Vec): Solid {
  const own = unturned(euler(s.turn ?? [0, 0, 0]), v);
  if (s.k === "join" && !s.by) return { ...s, of: s.of.map((x) => swept(x, own)) };
  if (s.k === "cut" && !s.by) return { k: "join", of: [swept(s.of[0], own)], ...(s.at ? { at: s.at } : {}), ...(s.turn ? { turn: s.turn } : {}) };
  return hull(s, put(s, v));
}
/** Another part's shape, `mm` bigger all round, as this part sees it. */
export function seenFrom(b: Built, it: Item, by: Item, mm: number): Solid[] {
  const here = spotOf(b, it),
    back = flip(here.R),
    at = spotOf(b, by),
    neat = (v: Vec) => v.map((q) => Math.round(q * 1e4) / 1e4 + 0) as Vec;
  return (by.how === "buy" ? by.bits : by.bits.slice(0, 1)).map((q) => put(swell(q.s, mm), neat(turned(back, sub(at.t, here.t))), neat(eulerOf(times(back, at.R)))));
}
const SPECK: Solid = { k: "box", size: [0.5, 0.5, 0.5], at: [1e4, 1e4, 1e4] };
/** Room round it that it has once it's cut, mm. */
const ROOM = 0.4,
  /** A film this thin gives way, mm. */ FILM = 0.3;
/** How much of part `i` is in the way as part `n` comes straight out along `d`, in part `i`'s own frame, mm³. The place it sits in is taken as cut. */
function inWay(kernel: Kernel, b: Built, i: number, n: number, d: Vec): number {
  const { items } = b.m,
    long = len(sub(b.bulk[i].hi, b.bulk[i].lo)) + 1,
    path = seenFrom(b, items[i], items[n], 0).map((s) => swept(s, mul(d, long))),
    // Something tiny and far away keeps the shape from coming out empty, which the modeller won't have.
    left = solidOf(kernel, cut(join(both(join(items[i].bits[0].s, SPECK), join(...path, SPECK))), ...seenFrom(b, items[i], items[n], ROOM))),
    lumps = left.decompose() as { volume(): number; surfaceArea(): number; delete(): void }[],
    all = lumps.reduce((a, x) => a + (x.volume() > 1 && (2 * x.volume()) / x.surfaceArea() > FILM ? x.volume() : 0), 0);
  for (const x of [left, ...lumps]) x.delete();
  return all;
}
/** The way part `n` comes out of part `i` once there's room for it there, whether it's free all along, and how much would have to go if it isn't, mm³. */
export function wayIn(kernel: Kernel, b: Built, i: number, n: number): { way: Way; free: boolean; left: number } {
  const all = WAYS.map((way) => ({ way, left: inWay(kernel, b, i, n, vecOf(way)) })).sort((p, q) => p.left - q.left);
  return { way: all[0].way, free: all[0].left === 0, left: all[0].left };
}
/** Whether part `n` comes out of part `i` along this line, given in the world's frame, one way or the other. */
export function slidesOut(kernel: Kernel, b: Built, i: number, n: number, line: Vec): boolean {
  const d = unturned(spotOf(b, b.m.items[i]).R, line);
  return [1, -1].some((s) => inWay(kernel, b, i, n, mul(d, s)) === 0);
}
