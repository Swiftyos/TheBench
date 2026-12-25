// Openings that are a hair too small or too big for what goes in them: a socket in a panel, a lid on a box, a shaft in its bore. The sums say what the gap may be and where it's likely to land, so the walls move by just enough.
import { barOf, col, GOES, inside, meshOf, neck, rodsOf, spotOf, threadOf } from "../../lab/stack/shapes";
import type { Item } from "../../machine/model";
import type { Reshape } from "../../machine/reshape";
import type { Axis, Solid } from "../../machine/solid";
import { add, euler, mul } from "../../sim/engine";
import type { Case, Issue, Mender, Remedy } from "./kinds";
import { and, called, drills, fitOf, handDrilled, isMade, itemsOf, mm, withShapes } from "./parts";

const AXIS: Axis[] = ["x", "y", "z"];
const biggest = (v: number[]): Axis => AXIS[v.indexOf(Math.max(...v))];
/** Which way a part goes into its hole, in its own frame. Flat things and lids go in along z. */
function wayIn(i: Item): Axis[] {
  if (i.how === "buy") {
    const g = GOES.find((x) => x.is.test(i.type)),
      s: Solid | undefined = i.bits[g?.bit ?? 0]?.s,
      slim = s && neck(s),
      bar = s && barOf(s, { R: euler([0, 0, 0]), t: [0, 0, 0] });
    if (slim) return [AXIS[slim.k]];
    if (bar) return [biggest([bar.spot.R[2], bar.spot.R[5], bar.spot.R[8]].map(Math.abs))];
  }
  return ["z", "x", "y"];
}
/** How much more room it wants from side to side, mm: less than nothing if it's loose. */
function wanted(i: Issue): number | undefined {
  const f = fitOf(i);
  if (!f) return;
  const { least = 0, most = Infinity } = f.chain,
    [lo, hi] = f.likely,
    far = (hi - lo) / 2,
    // Too tight and too loose at once: the best there is, is halfway.
    to = most - least < 2 * far + 0.02 ? (least + most) / 2 : lo < least ? least + far + 0.01 : hi > most ? most - far - 0.01 : undefined;
  if (to === undefined) return;
  const by = to - (lo + hi) / 2;
  return Math.abs(by) < 0.005 ? undefined : Math.sign(by) * (Math.ceil(Math.abs(by) * 20 - 1e-6) / 20);
}
/** The bolt that goes through both parts, when one is drawn. */
const boltIn = (c: Case, l: Item[], d: number) => c.made.m.items.find((x) => x.how === "buy" && threadOf(x).d === d && l.every((q) => q.link === x.link));

/** Every kind of part that has a hole round a bolt like this. */
function roundIt(c: Case, bolt: Item, d: number): Item[] {
  const { items } = c.made.m,
    out: Item[] = [];
  for (const one of items.filter((x) => x.type === bolt.type))
    for (const r of one.bits.flatMap((q) => rodsOf(q.s, spotOf(c.made, one))).filter((q) => q.r * 2 <= d * 1.15 && q.len > d))
      items.forEach((x, n) => {
        if (!isMade(x) || x.link !== one.link || out.some((y) => y.type === x.type)) return;
        const m = meshOf(c.made, n),
          [u, v, w] = [0, 1, 2].map((k) => col(r.spot.R, k));
        for (let z = 0.5 - r.len / 2; z < r.len / 2; z += 1) {
          const at = add(r.spot.t, mul(w, z)),
            wet = [0, 1, 2, 3, 4, 5, 6, 7].filter((k) => inside(m, add(at, add(mul(u, Math.cos((k * Math.PI) / 4) * (d / 2 + 1.5)), mul(v, Math.sin((k * Math.PI) / 4) * (d / 2 + 1.5))))));
          if (wet.length >= 6) {
            out.push(x);
            return;
          }
        }
      });
  return out;
}

export const openings: Mender = {
  id: "openings",
  knows: (i) => /^fit-/.test(i.id) && !/clearing-the|bearing-in-its-seat|same-place|too-many|no-(hole|pocket|room|socket)|buried|nowhere|screw-into-the/.test(i.id) && wanted(i) !== undefined,
  *tries(i, c) {
    const f = fitOf(i)!,
      by = wanted(i)!,
      parts = itemsOf(i, c),
      made = parts.filter(isMade),
      more = by > 0;
    const say = (on: Item, for_: string, size?: number): string => (size ? `Make the hole for ${for_} in the ${called(on)} ${mm(size)} mm across` : `Make the opening for ${for_} in the ${called(on)} ${mm(Math.abs(by))} mm ${more ? "wider" : "narrower"}`);
    // A screw through two parts: the same bigger hole in everything along it, so there's one bit to find and the next two aren't too tight instead.
    const screw = /^M([\d.]+) screw through|^([\d.]+) mm wood screw through/.exec(i.name),
      d = Number(screw?.[1] ?? screw?.[2] ?? 0),
      bolt = d ? boltIn(c, made, d) : undefined,
      along = bolt ? roundIt(c, bolt, d) : [];
    if (screw) {
      if (!bolt || !more) return;
      const now = Math.max(...f.chain.sizes.filter((s) => s.way > 0).map((s) => s.mm)),
        drawn = Math.round((now / Math.cos(Math.PI / 16)) * 10) / 10,
        to = along.some(handDrilled) ? Math.ceil((drawn + by) * 2 - 1e-6) / 2 : Math.round((drawn + by) * 100) / 100;
      yield {
        key: `wider-${bolt.type}`,
        says: `${drills(along)} ${mm(to)} mm holes, not ${mm(drawn)}, for the M${d} ${/bolt|rod/i.test(bolt.name) ? called(bolt).replace(/ ?M\d+.*/, "") || "bolt" : "screw"} in the ${and([...new Set(along.map(called))])}`,
        plan: withShapes(c, ...along.map((x): Reshape => ({ do: "gap", on: x.type, by: bolt.type, mm: Math.round((to - drawn) * 100) / 100, way: wayOfStem(bolt) }))),
      };
      return;
    }
    const [a, b] = parts;
    // A loose lid of card is snugged up with tape: see `fillers`.
    if (!a || !b || (!more && [a, b].some((x) => x.how === "fold"))) return;
    // Whatever was made to take the other one changes. Between two made parts, it's the lid or the cap, which is the smaller job.
    const pairs: [on: Item, by: Item][] =
      isMade(a) && isMade(b)
        ? [
            [a, b],
            [b, a],
          ]
        : isMade(b)
          ? [[b, a]]
          : isMade(a)
            ? [[a, b]]
            : [];
    for (const [on, it] of pairs)
      for (const way of on === a && isMade(b) ? (["z"] as Axis[]) : wayIn(it)) {
        // Between two made parts, `on` may be the one that goes in: then more room means a smaller part.
        yield* one(c, on, it, by, way, on === a && isMade(b) ? `Make the ${called(on)} ${mm(Math.abs(by))} mm ${more ? "looser" : "snugger"} in the ${called(it)}` : say(on, `the ${called(it)}`, round(i, on) ? sized(i, by) : undefined));
      }
  },
};
const round = (i: Issue, on: Item) => /hole|bore/.test(fitOf(i)?.chain.sizes[0]?.name ?? "") && !!on;
const sized = (i: Issue, by: number) => {
  const now = fitOf(i)!.chain.sizes[0].mm;
  return Math.round((now + by) * 20) / 20;
};
const wayOfStem = (bolt: Item): Axis => {
  const l = bolt.bits.map((q) => barOf(q.s, { R: euler([0, 0, 0]), t: [0, 0, 0] })).filter((q) => !!q);
  const r = l.sort((p, q) => q!.len - p!.len)[0];
  return r ? biggest([r.spot.R[2], r.spot.R[5], r.spot.R[8]].map(Math.abs)) : "z";
};
function* one(c: Case, on: Item, by: Item, gap: number, way: Axis, says: string): Generator<Remedy> {
  yield { key: `gap-${on.type}-${by.type}-${way}`, says, plan: withShapes(c, { do: "gap", on: on.type, by: by.type, mm: gap, way }) };
}
