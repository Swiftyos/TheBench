// Two rings that hang in each other, a link in an eye, are at right angles, and the lower one hangs as far down as it goes. This finds that place.
import { close, dots, inside, meshOf, spotOf, touching, under } from "../lab/stack/shapes";
import { add, euler, flip, mul, sub, times, turned, type Vec } from "../sim/engine";
import { eulerOf } from "./limbs";
import type { Built } from "./model";

const STEP = 0.5,
  FAR = 60;
/** Where part `i` hangs from part `n`, as its own spot and turn, or nothing if it would only fall off. */
export function hung(b: Built, i: number, n: number): { at: Vec; turn: Vec } | undefined {
  const it = b.m.items[i],
    A = meshOf(b, i),
    C = meshOf(b, n),
    here = spotOf(b, it),
    link = b.rest[it.link],
    { lo, hi } = b.bulk[i],
    // Only what's near the other one can touch it, on the way down too.
    room = { lo: add(C.lo, [-2, -2, -2]), hi: add(C.hi, [2, 2, FAR + 2]) },
    mid = add(here.t, turned(here.R, mul(add(lo, hi), 0.5)));
  if (!touching(A, C, 0)) return;
  const mine = [...dots(A, close(A, A, 0), 1.5)].map((q) => q.p),
    his = [...dots(C, close(C, A, 30), 1.5)].map((q) => q.p);
  for (const quarter of [
    [0, 0, 90],
    [90, 0, 0],
    [0, 90, 0],
  ] as Vec[]) {
    // Its turn, and the same thing seen from where it was.
    const own = times(here.R, times(euler(quarter), flip(here.R))),
      back = flip(own),
      now = mine.map((p) => add(mid, turned(own, sub(p, mid)))).filter((p) => [0, 1, 2].every((k) => p[k] > room.lo[k] && p[k] < room.hi[k])),
      hits = (d: number) => {
        const down: Vec = [0, 0, -d];
        return (
          now.some((p) => {
            const q = add(p, down);
            return inside(C, q) && under(C, q, 1) > 0.15;
          }) ||
          his.some((p) => {
            const q = add(mid, turned(back, sub(sub(p, down), mid)));
            return inside(A, q) && under(A, q, 1) > 0.15;
          })
        );
      };
    let from = -1;
    for (let d = 0; d <= FAR; d += STEP) {
      const hit = hits(d);
      if (from < 0 && !hit) from = d;
      if (from >= 0 && hit) {
        // It's come to rest on the other one: that's how it hangs.
        const t = add(add(mid, turned(own, sub(here.t, mid))), [0, 0, STEP - d]),
          home = flip(link.turn);
        return { at: turned(home, sub(t, link.at)), turn: eulerOf(times(home, times(own, here.R))) };
      }
    }
  }
}
