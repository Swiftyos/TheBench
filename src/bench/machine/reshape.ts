// Changes made to a part after it was drawn, so that what goes into it really fits: a hole drilled for a bolt, a pocket opened up. They're kept with the design and cut again every time it's built, so every drawing, file and check sees them.
import { col, rodsOf, spotOf } from "../lab/stack/shapes";
import { add, flip, mul, sub, times, turned, type Vec } from "../sim/engine";
import { eulerOf } from "./limbs";
import type { Built, Item } from "./model";
import { put, rod, type Solid, trimmed } from "./solid";

/** One change, to every part of the kind `on`, for every part of the kind `by` that goes through or into it. `mm` is the size it ends up: how wide the hole is. */
export type Reshape = { do: "hole"; on: string; by: string; mm: number };

const KIND = /^[a-z0-9][a-z0-9_.×-]{0,60}$/i;
/** Only what this Bench knows how to do, from a link or a file that could hold anything. */
export function cleanReshape(raw: unknown): Reshape[] | undefined {
  const l = (Array.isArray(raw) ? raw : []).flatMap((x): Reshape[] => (x && typeof x === "object" && x.do === "hole" && KIND.test(String(x.on)) && KIND.test(String(x.by)) && Number.isFinite(x.mm) && x.mm > 0.5 && x.mm < 80 ? [{ do: "hole", on: String(x.on), by: String(x.by), mm: Number(x.mm) }] : [])).slice(0, 60);
  return l.length ? l : undefined;
}
/** The straight stems of a bolt, without its head or nut: whatever's thinner than the hole, out in the open. */
const stems = (b: Built, by: Item, mm: number) => by.bits.flatMap((x) => rodsOf(x.s, spotOf(b, by))).filter((r) => r.r * 2 <= mm + 1e-6 && r.len > r.r * 2);
/** Cuts what's asked for into the parts, and says which ones changed. */
export function reshape(b: Built, list: Reshape[]): number[] {
  const { items } = b.m,
    done = new Set<number>();
  items.forEach((it, i) => {
    if (it.how === "buy" || it.own) return;
    const mine = list.filter((x) => x.on === it.type);
    if (!mine.length) return;
    const here = spotOf(b, it),
      back = flip(here.R),
      away: Solid[] = mine.flatMap((x) =>
        items
          .filter((by) => by.type === x.by && by.link === it.link)
          .flatMap((by) => stems(b, by, x.mm))
          .map((r) => put(rod(x.mm / 2, r.len + 1, "z", [0, 0, 0], 48), turned(back, sub(r.spot.t, here.t)), eulerOf(times(back, r.spot.R)))),
      );
    if (!away.length) return;
    it.bits[0] = { ...it.bits[0], s: trimmed(it.bits[0].s, ...away) };
    done.add(i);
  });
  return [...done];
}
/** Where a stem starts and ends, for anybody who has to say so. */
export const endsOf = (r: ReturnType<typeof stems>[number]): [Vec, Vec] => {
  const half = mul(col(r.spot.R, 2), r.len / 2);
  return [sub(r.spot.t, half), add(r.spot.t, half)];
};
