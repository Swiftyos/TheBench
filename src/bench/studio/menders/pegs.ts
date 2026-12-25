// Something round that's pushed into a part and has no hole there yet: a dowel, a pin, a magnet, a U-bolt, a wire. It gets a hole its own size, as deep as it goes in.
import { col, rodsOf, spotOf, threadOf } from "../../lab/stack/shapes";
import { SCREW } from "../../lab/stack/sizes";
import type { Item } from "../../machine/model";
import { slidesOut } from "../../machine/wayin";
import type { Case, Mender, Remedy } from "./kinds";
import { and, called, drills, handDrilled, holeFor, isMade, mm, pair, solidAlong, withShapes } from "./parts";

/** How thick the bars are that this part is made of, mm, if any of them is in the solid of the other. */
function barsIn(c: Case, by: Item, on: Item): number[] {
  const { items } = c.made.m,
    out = new Set<number>();
  for (const one of items.filter((x) => x.type === by.type)) {
    const all = one.bits.flatMap((x) => rodsOf(x.s, spotOf(c.made, one)));
    // A nut or a ring isn't something you drill for. A round magnet is, however flat.
    for (const r of all.filter((q) => all.length < 2 || q.len > q.r * 2)) if (items.some((x, n) => x.type === on.type && x.link === one.link && solidAlong(c, n, r) >= 1)) out.add(Math.round(r.r * 200) / 100);
  }
  return [...out];
}
/** Whether the whole of it can go in along a hole as wide as its bar. Something that's only a bar always can. */
function goesIn(c: Case, by: Item, on: Item, d: number): boolean {
  const { items } = c.made.m;
  for (const [n, one] of items.entries()) {
    if (one.type !== by.type) continue;
    const all = one.bits.flatMap((x) => rodsOf(x.s, spotOf(c.made, one))),
      bars = all.filter((r) => Math.abs(r.r * 2 - d) < 0.02);
    if (!bars.length || c.made.bulk[n].volume < all.reduce((a, r) => a + Math.PI * r.r ** 2 * r.len, 0) * 1.3) return true;
    const i = items.findIndex((x, q) => x.type === on.type && x.link === one.link && bars.some((r) => solidAlong(c, q, r) >= 1));
    if (i >= 0) return slidesOut(c.k, c.made, i, n, col(bars[0].spot.R, 2));
  }
  return true;
}
export const pegs: Mender = {
  id: "pegs",
  knows: (i) => /^same-.+-x-|^fit-.*(no-pocket-for-it|nowhere-for-it|no-socket-between|no-hole-for-it)/.test(i.id),
  *tries(i, c): Iterable<Remedy> {
    const parts = pair(i, c),
      size = (x: Item) => c.made.bulk[c.made.m.items.indexOf(x)].volume;
    for (const by of [...parts].sort((p, q) => size(p) - size(q))) {
      if (threadOf(by).d) continue;
      // Everything it's pushed into, in one go: a dowel holds two parts together.
      const all = c.made.m.items.filter((x, n, l) => isMade(x) && x.type !== by.type && l.findIndex((y) => y.type === x.type) === n && size(x) > size(by)).flatMap((on) => (barsIn(c, by, on).length ? [{ on, d: Math.max(...barsIn(c, by, on)) }] : []));
      // A servo isn't a peg: its round boss may want a hole, but if the rest of it can't move along that hole it would never get in.
      if (all.some((q) => !goesIn(c, by, q.on, q.d))) continue;
      if (!all.some((q) => parts.some((x) => x.type === q.on.type))) continue;
      const d = Math.max(...all.map((q) => q.d)),
        hand = all.some((q) => handDrilled(q.on)),
        up = Math.ceil(d * 2 - 0.02) / 2,
        sizes = /bolt/i.test(by.name)
          ? [
              holeFor(
                Math.round(d),
                SCREW[Math.round(d)]?.normal,
                all.map((q) => q.on),
              ),
            ]
          : hand
            ? [up, up + 0.5, up + 1]
            : [d, d + 0.1, d + 0.2, d + 0.35, d + 0.5];
      for (const wide of sizes.map((v) => Math.round(v * 100) / 100))
        yield { key: `peg-${by.type}-${wide}`, says: `${drills(all.map((q) => q.on))} ${mm(wide)} mm holes for the ${called(by)} in the ${and([...new Set(all.map((q) => called(q.on)))])}`, plan: withShapes(c, ...all.map((q) => ({ do: "hole", on: q.on.type, by: by.type, mm: wide }) as const)) };
    }
  },
};
