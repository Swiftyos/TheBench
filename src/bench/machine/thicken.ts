// Makes a printed part thicker all round after it was drawn. What was there stays exactly as it is, holes, pockets and all. New plastic only goes where nothing else is, and nothing else goes when the joints turn.
import type { Kernel } from "../geometry";
import { spotOf } from "../lab/stack/shapes";
import { flip, sub, times, turned, type Vec } from "../sim/engine";
import { pairOf } from "./inside";
import { eulerOf } from "./limbs";
import type { Built, Item, Link } from "./model";
import { cut, join, put, type Solid, solidOf, swell, type V2 } from "./solid";

/** Room left beside whatever is next to it, on top of how much thicker it gets, mm. Any less, and a skin of new plastic would close over the outside of a cap or a screw head and shut it in. */
const BESIDE = 0.4;
/** A lump this much thinner than it was meant to be is a sliver. */
const SLIVER = 0.5;
/** How many places along its travel each joint is looked at in. */
const STEPS = 7;
const KINDS = ["box", "rod", "hull", "join", "both", "loft", "ball", "plate"];

/** An outline moved out by `g` all round. */
function wider(kernel: Kernel, line: V2[], g: number): V2[] {
  const area = new kernel.m.CrossSection([line]),
    more = area.offset(g, "Round", 2, 24),
    l = more.toPolygons() as V2[][];
  area.delete();
  more.delete();
  return l.sort((a, b) => b.length - a.length)[0] ?? line;
}
/** The outside of a shape, bigger by `g`, with every hole and pocket in it that much bigger too. So a hole stays open through what's added. */
function around(kernel: Kernel, s: Solid, g: number): Solid {
  if (s.k === "cut") return { ...s, of: [around(kernel, s.of[0], g), ...s.of.slice(1).map((x) => swell(x, g))] };
  if (s.k === "join") return { ...s, of: s.of.map((x) => around(kernel, x, g)) };
  if (s.k !== "plate") return swell(s, g);
  const { at, turn, ...flat } = s;
  return put({ ...flat, line: wider(kernel, s.line, g), ...(s.holes ? { holes: s.holes.map((h) => wider(kernel, h, g)) } : {}), t: s.t + 2 * g, at: [0, 0, -g] }, at ?? [0, 0, 0], turn);
}
/** Whether there's a way to make this shape thicker. One that's turned on a lathe has no "all round" here. */
export const canThicken = (s: Solid): boolean => (s.k === "cut" ? canThicken(s.of[0]) : s.k === "join" ? s.of.every(canThicken) : KINDS.includes(s.k));

type Box = { lo: Vec; hi: Vec };
const meets = (a: Box, b: Box, by: number) => [0, 1, 2].every((k) => a.lo[k] - by <= b.hi[k] && b.lo[k] - by <= a.hi[k]);
const boxIn = (b: Box, R: ReturnType<typeof flip>, t: Vec): Box => {
  const p = Array.from({ length: 8 }, (_, c) => turned(R, [b[c & 1 ? "hi" : "lo"][0], b[c & 2 ? "hi" : "lo"][1], b[c & 4 ? "hi" : "lo"][2]] as Vec).map((v, k) => v + t[k]));
  return { lo: [0, 1, 2].map((k) => Math.min(...p.map((v) => v[k]))) as Vec, hi: [0, 1, 2].map((k) => Math.max(...p.map((v) => v[k]))) as Vec };
};
/** Part `n`, thicker by `mm` all round wherever there's room. `restOf` says where every link is for the angles its joints are at. */
export function thicker(kernel: Kernel, b: Built, n: number, mm: number, restOf: (l: Link[]) => Built["rest"]): Solid {
  const { items, links } = b.m,
    it = items[n],
    s = it.bits[0].s,
    mine = b.bulk[n],
    away: Solid[] = [];
  /** Everything on these links, seen from this part with the joints as they are in `at`. */
  const clear = (at: Built, on: (x: Item) => boolean) => {
    const room = mm + BESIDE,
      here = spotOf(at, it),
      back = flip(here.R);
    items.forEach((x, i) => {
      if (i === n || !on(x)) return;
      const spot = spotOf(at, x),
        R = times(back, spot.R),
        t = turned(back, sub(spot.t, here.t));
      if (!meets(mine, boxIn(b.bulk[i], R, t), mm + room)) return;
      for (const q of x.how === "buy" ? x.bits : x.bits.slice(0, 1)) away.push(put(swell(q.s, room), t, eulerOf(R)));
    });
  };
  clear(b, (x) => x.link === it.link);
  // What's on the other side of a joint is kept clear of all the way round, not only where it's drawn.
  const next = links.flatMap((l, i) => (l.joint !== "fixed" && (l.parent === it.link || i === it.link) ? [{ joint: i, other: i === it.link ? l.parent : i }] : []));
  for (const { joint, other } of next)
    for (let k = 0; k < STEPS; k++) {
      const l = links[joint],
        q = l.lo + ((l.hi - l.lo) * k) / (STEPS - 1),
        rest = restOf(links.map((x, i) => (i === joint ? { ...x, q } : x)));
      clear({ ...b, rest }, (x) => x.link === other);
    }
  clear(b, (x) => x.link !== it.link && !next.some((y) => y.other === x.link));
  // New plastic comes in lumps, one for each side of it that has room. One that's only a sliver, between a hole and whatever is near it, wouldn't print.
  const more = solidOf(kernel, cut(around(kernel, s, mm), s, ...away)),
    lumps = more.decompose() as { volume(): number; surfaceArea(): number; getMesh(): { numProp: number; vertProperties: Float32Array; triVerts: Uint32Array }; delete(): void }[],
    good = lumps.flatMap((x): Solid[] => {
      if ((2 * x.volume()) / x.surfaceArea() < mm * SLIVER) return [];
      const { numProp, vertProperties: v, triVerts } = x.getMesh();
      return [{ k: "mesh", p: Array.from({ length: (v.length / numProp) * 3 }, (_, q) => v[Math.floor(q / 3) * numProp + (q % 3)]), t: [...triVerts] }];
    });
  for (const x of [more, ...lumps]) x.delete();
  return join(s, ...good);
}
export const thickens = (x: Item, on: string) => x.how === "print" && !x.own && pairOf(x.type) === on;
