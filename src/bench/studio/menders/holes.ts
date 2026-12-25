// A bolt drawn through solid material gets the hole it needs, right through everything it joins.
import { apart, col, holesIn, inside, meshOf, rodsOf, spotOf, threadOf } from "../../lab/stack/shapes";
import { SCREW } from "../../lab/stack/sizes";
import { boltsIn } from "../../machine/bolts";
import type { Item } from "../../machine/model";
import { barrelsIn, type Reshape, seatsIn } from "../../machine/reshape";
import { add, dot, mul, sub } from "../../sim/engine";
import { isWood } from "../../lab/life";
import { build } from "../plan";
import type { Case, Mender, Remedy } from "./kinds";
import { and, called, drills, holeFor, isMade, itemsOf, mm, partsOf, solidAlong, withShapes } from "./parts";

export { partsOf, withShape } from "./parts";

/** Every part a bolt of this kind runs through the solid of, one of each kind. */
function throughOf(c: Case, bolt: Item, wide: number): Item[] {
  const { items } = c.made.m,
    on = new Map<string, Item>();
  for (const one of items.filter((x) => x.type === bolt.type))
    for (const r of one.bits.flatMap((x) => rodsOf(x.s, spotOf(c.made, one))).filter((q) => q.r * 2 <= wide && (threadOf(bolt).wood || q.len > q.r * 2)))
      items.forEach((x, n) => {
        if (isMade(x) && x.link === one.link && !on.has(x.type) && solidAlong(c, n, r) >= 1) on.set(x.type, x);
      });
  return [...on.values()];
}
/** Every part that already has a hole for a bolt of this kind, one of each kind. */
function boredFor(c: Case, bolt: Item): Item[] {
  const { items } = c.made.m,
    { d } = threadOf(bolt),
    stems = items.filter((x) => x.type === bolt.type).flatMap((one) => one.bits.flatMap((x) => rodsOf(x.s, spotOf(c.made, one))).filter((q) => q.r * 2 <= d + 0.5 && q.len > d * 2)),
    on = new Map<string, Item>();
  items.forEach((x, n) => {
    if (!isMade(x) || on.has(x.type)) return;
    const holes = holesIn(c.made, n, meshOf(c.made, n)).filter((h) => h.r * 2 > d && h.r * 2 < d * 1.3);
    if (holes.some((h) => stems.some((r) => Math.abs(dot(h.axis, col(r.spot.R, 2))) > 0.99 && apart({ at: r.spot.t, axis: col(r.spot.R, 2) }, h.at) < 1 && Math.abs(dot(sub(h.at, r.spot.t), col(r.spot.R, 2))) < r.len / 2))) on.set(x.type, x);
  });
  return [...on.values()];
}
/** How thick a part is across, mm. */
const slim = (c: Case, x: Item) => {
  const { lo, hi } = c.made.bulk[c.made.m.items.indexOf(x)];
  return [0, 1, 2].map((k) => hi[k] - lo[k]).sort((p, q) => p - q)[1];
};
/** How much shorter a bolt has to be, what its nut sinks into, and how deep its head would go in there instead. */
type Up = { by: number; on: Item; head?: number };
/** The end of a bolt runs into a bar no thicker than itself, an axle under a beam. Drilling that would cut it in two, so the bolt has to stop short of it: by how much, and what its nut sinks into. */
function clearOf(c: Case, bolt: Item, bar: Item, d: number): Up | undefined {
  const { items } = c.made.m,
    one = items.filter((x) => x.type === bolt.type),
    bars = items.flatMap((x, n) => (x.type === bar.type ? [meshOf(c.made, n)] : []));
  let by = 0,
    on: Item | undefined;
  for (const x of one)
    for (const r of x.bits.flatMap((q) => rodsOf(q.s, spotOf(c.made, x))).filter((q) => Math.abs(q.r * 2 - d) < 0.6 && q.len > d * 3)) {
      const way = col(r.spot.R, 2),
        at = (z: number) => add(r.spot.t, mul(way, z)),
        hit: number[] = [];
      for (let z = 0.5 - r.len / 2; z < r.len / 2; z += 0.5) if (bars.some((m) => inside(m, at(z)))) hit.push(z);
      if (!hit.length) continue;
      // Which end it's nearer to, and how much has to come off that end.
      const lo = Math.min(...hit),
        hi = Math.max(...hit),
        end = r.len / 2 - hi < lo + r.len / 2 ? 1 : -1,
        cut = end > 0 ? r.len / 2 - lo : hi + r.len / 2;
      by = Math.max(by, Math.ceil((cut + 1) / 10) * 10);
      if (by > r.len * 0.4) return;
      const seat = at(end * (r.len / 2 - by - d));
      on ??= items.find((q, n) => isMade(q) && q.type !== bar.type && inside(meshOf(c.made, n), seat));
    }
  const b = one[0].bits.flatMap((q) => boltsIn(q.s, d, spotOf(c.made, one[0])))[0];
  return by && on ? { by, on, head: b?.head.tall ? Math.ceil(b.head.tall + 1) : undefined } : undefined;
}
type Drill = { bolt: Item; on: Item[]; up?: Up };
/** Every kind of bolt that's drawn through something solid, and what it's drawn through. */
function groups(c: Case): Drill[] {
  const kinds = c.made.m.items.filter((x, n, l) => x.how === "buy" && !x.own && threadOf(x).d > 0 && l.findIndex((y) => y.type === x.type) === n);
  return kinds
    .map((bolt): Drill => {
      const { d, wood } = threadOf(bolt),
        on = throughOf(c, bolt, d * 1.15 + 0.5).filter((q) => !(wood && q.mat && isWood(q.mat))),
        bar = on.find((q) => slim(c, q) < d * 2 + 1),
        up = bar && clearOf(c, bolt, bar, d);
      return { bolt, on: up ? on.filter((q) => q !== bar) : on, up };
    })
    .filter((q) => q.on.length);
}
/** The hole for one of them, mm. */
const wideOf = ({ bolt, on }: Drill) => {
  const { d, wood } = threadOf(bolt);
  return wood ? Math.round(d * 2 + 1) / 2 : holeFor(d, SCREW[d]?.normal, on);
};
/** The flats that the heads and washers of these bolts need, one change for each kind of part. A washer against a sloping board has nothing to sit on. */
const seats = (c: Case, bolts: string[]): Reshape[] => {
  const { items } = c.made.m,
    out = new Map<string, Reshape & { do: "seat" }>();
  for (const by of new Set(bolts))
    items.forEach((x, n) => {
      if (!isMade(x)) return;
      const on = x.kin ?? x.type,
        wide = Math.max(0, ...seatsIn(c.made, n, by).map((s) => s.mm));
      if (wide > (out.get(`${on} ${by}`)?.mm ?? 0)) out.set(`${on} ${by}`, { do: "seat", on, by, mm: wide });
    });
  return [...out.values()];
};
/** The parts a bolt's nut and tail are drawn into, past what it holds together. */
function beyond(c: Case, bolt: Item): Item[] {
  const { items } = c.made.m,
    { d } = threadOf(bolt),
    on = new Map<string, Item>();
  for (const one of items.filter((x) => x.type === bolt.type))
    for (const b of one.bits.flatMap((q) => boltsIn(q.s, d, spotOf(c.made, one))))
      items.forEach((x, n) => {
        if (!isMade(x) || x.link !== one.link || on.has(x.type)) return;
        const at = (z: number) => inside(meshOf(c.made, n), add(b.from, mul(b.way, z)));
        if (at(b.grip + 2) && at(b.grip + d) && !at(b.grip - 2)) on.set(x.type, x);
      });
  return [...on.values()];
}
/** All of these in one go. Where a bolt has to stop short, its head goes into the wood if that's enough: it's thinner than a nut, so it takes less away. */
function* drill(c: Case, l: Drill[], key: string): Generator<Remedy> {
  const sizes = new Map<string, { mm: number; what: string }>();
  for (const q of l) {
    const { d, wood } = threadOf(q.bolt),
      w = wideOf(q);
    if (!sizes.has(`${d}${wood}`)) sizes.set(`${d}${wood}`, { mm: w, what: wood ? called(q.bolt) : `M${d} ${/bolt|rod/i.test(q.bolt.name) ? "bolts" : /hanger/i.test(q.bolt.name) ? "hangers" : "screws"}` });
  }
  const past = new Map(l.map((q) => [q, threadOf(q.bolt).wood ? [] : beyond(c, q.bolt)])),
    what = (skip: (q: Drill, x: Item) => boolean) => `${drills(l.flatMap((q) => q.on.filter((x) => !skip(q, x))))} ${and([...sizes.values()].map((q) => `${mm(q.mm)} mm holes for the ${q.what}`))} in the ${and([...new Set(l.flatMap((q) => q.on.filter((x) => !skip(q, x)).map(called)))])}`,
    cuts = (skip: (q: Drill, x: Item) => boolean): Reshape[] => l.flatMap((q) => q.on.filter((x) => !skip(q, x)).map((x) => ({ do: "hole", on: x.type, by: q.bolt.type, mm: wideOf(q) }) as const)),
    none = () => false,
    // A bolt with a barrel nut needs a second hole, in from the side, or the nut can't get to it.
    barrels = l.flatMap((q) =>
      q.on.flatMap((x) => {
        const mm = Math.max(0, ...c.made.m.items.flatMap((y, n) => (y.type === x.type ? barrelsIn(c.made, n, q.bolt.type).map((r) => r.r * 2) : [])));
        return mm ? [{ do: "cross", on: x.type, by: q.bolt.type, mm: Math.round(mm * 2) / 2 } as const] : [];
      }),
    ),
    nuts = barrels.length ? `, and ${and([...new Set(barrels.map((q) => `${mm(q.mm)} mm`))])} holes from the side for the barrel nuts` : "",
    isPast = (q: Drill, x: Item) => !!past.get(q)?.some((y) => y.type === x.type),
    ways: { key: string; says: string; list: Reshape[] }[] = [];
  // Its nut is drawn inside the next part along. Turned round, it only needs a shallow recess there for its head.
  if (l.some((q) => q.on.some((x) => isPast(q, x)) && q.on.some((x) => !isPast(q, x))))
    ways.push({
      key: "-turned",
      says: `${what(isPast)}, and put the bolts in the other way up with their heads sunk into the ${and([...new Set(l.flatMap((q) => past.get(q)!.map(called)))])}`,
      list: [...cuts(isPast), ...l.flatMap((q) => past.get(q)!.map((x) => ({ do: "sink", on: x.type, by: q.bolt.type, mm: 1, head: true }) as const))],
    });
  const up = l.flatMap((q) => (q.up ? [{ ...q.up, by: q.bolt.type, less: q.up.by }] : []));
  if (up.some((q) => q.head)) ways.push({ key: "-head", says: `${what(none)}, and put the bolts in the other way up with their heads sunk in`, list: [...cuts(none), ...up.map((q) => ({ do: "sink", on: q.on.type, by: q.by, mm: q.head ?? q.less, ...(q.head ? { head: true } : {}) }) as const)] });
  ways.push({ key: "", says: up.length ? `${what(none)}, and use shorter bolts with their nuts sunk in` : `${what(none)}${nuts}`, list: [...cuts(none), ...barrels, ...up.map((q) => ({ do: "sink", on: q.on.type, by: q.by, mm: q.less }) as const)] });
  for (const w of ways) {
    const plan = withShapes(c, ...w.list);
    // Made once to see where the heads and washers end up.
    const flats = seats(
      { ...c, plan, made: build(c.k, c.e, plan) },
      l.filter((q) => !threadOf(q.bolt).wood).map((q) => q.bolt.type),
    );
    if (flats.length) yield { key: `${key}${w.key}-flats`, says: `${w.says}, and cut a flat wherever a washer would sit crooked`, plan: withShapes(c, ...w.list, ...flats) };
    yield { key: `${key}${w.key}`, says: w.says, plan };
  }
  // Holes made one part at a time don't always meet. The size up, in every part the bolt goes through, takes up the difference.
  const wider = l.flatMap((q) => {
    const { d, wood } = threadOf(q.bolt),
      too = wood || q.up ? [] : boredFor(c, q.bolt).filter((x) => !q.on.some((y) => y.type === x.type));
    return too.length && SCREW[d]?.loose > wideOf(q) ? [{ ...q, on: [...q.on, ...too], mm: SCREW[d].loose, d }] : [];
  });
  if (wider.length)
    yield {
      key: `${key}-wider`,
      says: `${drills(wider.flatMap((q) => q.on))} ${and([...new Set(wider.map((q) => `${mm(q.mm)} mm holes for the M${q.d} ${/bolt|rod/i.test(q.bolt.name) ? "bolts" : "screws"}`))])} in the ${and([...new Set(wider.flatMap((q) => q.on.map(called)))])}`,
      plan: withShapes(c, ...wider.flatMap((q) => q.on.map((x) => ({ do: "hole", on: x.type, by: q.bolt.type, mm: q.mm }) as const)), ...cuts((q) => wider.some((w) => w.bolt === q.bolt)), ...barrels),
    };
}
export const holes: Mender = {
  id: "holes",
  knows: (i) => /^fit-(no-holes?-for-the-|m[\d-]+-screw-into-the-|holes-right-through|no-room-for-the-m[\d-]+-(bolt|screw))/.test(i.id),
  *tries(i, c) {
    const bolt = itemsOf(i, c).find((x) => x.how === "buy" && threadOf(x).d > 0);
    if (!bolt) {
      // Nobody drew the screw. One part has the hole for it, and the part behind it has none.
      const [by, on] = partsOf(i).map((k) => c.made.m.items.find((x) => x.key === k)),
        d = Number(/M([\d.]+) screw/.exec(i.name)?.[1] ?? 0);
      if (!by || !on || !isMade(by) || !isMade(on) || !SCREW[d]) return;
      // Where the two don't line up well enough for the usual hole, a bigger one takes up the difference.
      for (const wide of [SCREW[d].normal, SCREW[d].loose, Math.ceil((d * 1.25 + 0.25) * 2) / 2])
        yield { key: `match-${on.type}-${by.type}-${wide}`, says: `${drills([on])} ${mm(wide)} mm holes through the ${called(on)}, behind the ones in the ${called(by)}`, plan: withShapes(c, { do: "match", on: on.type, by: by.type, mm: wide }) };
      return;
    }
    if (/^fit-no-room-for/.test(i.id)) {
      // The hole's there. Only the head has nowhere to sit.
      const on = itemsOf(i, c).filter(isMade),
        flats = seats(c, [bolt.type]);
      if (flats.length) yield { key: `seat-${bolt.type}`, says: `Cut a flat for the ${called(bolt)}'s head in the ${and(on.map(called))}`, plan: withShapes(c, ...flats) };
      return;
    }
    const all = groups(c),
      mine = all.filter((q) => q.bolt.type === bolt.type || (threadOf(q.bolt).d === threadOf(bolt).d && threadOf(q.bolt).wood === threadOf(bolt).wood));
    if (!mine.length) return;
    // Bolts of other sizes that go through the same parts come too: one visit to the drill does all of them.
    const met = [...mine];
    for (let n = 0; n !== met.length; ) {
      n = met.length;
      for (const q of all) if (!met.includes(q) && q.on.some((x) => met.some((y) => y.on.some((z) => z.type === x.type)))) met.push(q);
    }
    if (met.length > mine.length) yield* drill(c, met, `hole-all-${bolt.type}`);
    yield* drill(c, mine, `hole-same-${bolt.type}`);
    if (mine.length > 1)
      yield* drill(
        c,
        mine.filter((q) => q.bolt.type === bolt.type),
        `hole-${bolt.type}`,
      );
  },
};
