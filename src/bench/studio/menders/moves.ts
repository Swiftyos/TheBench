// Two bought parts drawn in the same place. One of them gets a hole or a hollow for the other, if that's how they go together. If it isn't, one of them moves until it's clear.
import { boltsIn } from "../../machine/bolts";
import { inside, meshOf, rodsOf, spotOf, threadOf } from "../../lab/stack/shapes";
import { SCREW } from "../../lab/stack/sizes";
import type { Item } from "../../machine/model";
import { clearOf, wayOut } from "../../machine/reshape";
import { add, cross, mul, unit } from "../../sim/engine";
import type { Case, Issue, Mender, Remedy } from "./kinds";
import { called, drills, fitOf, holeFor, isMade, itemsOf, mm, solidAlong, withShapes } from "./parts";

/** How deep they're drawn into each other, mm. */
const deepOf = (i: Issue) => fitOf(i)?.chain.sizes[1]?.mm ?? 0;
const long = (c: Case, x: Item) => Math.max(0, ...x.bits.flatMap((q) => rodsOf(q.s, spotOf(c.made, x))).map((r) => r.len / Math.max(0.1, r.r)));
/** Something you can put a drill through and it's still what it was. Nobody drills a battery. */
const DRILLS = /\b(tube|pipe|cap|bar|angle|channel|handle|rail|strip|plate|board|pallet|block|collar)\b/i,
  SOFT = /^(cushion|pad|foam|mattress)\b/,
  /** These hold by being through each other, so moving one away takes it apart. */ LINKED = /\b(quick link|hook|eye|shackle|hanger|swivel|carabiner|chain|link)\b/i;

/** The part a bolt's head sits on, and how far the head has to go in to be clear of what it's drawn into. */
function flushIn(c: Case, bolt: Item, by: Item): { on: Item; mm: number } | undefined {
  const { items } = c.made.m,
    { d } = threadOf(bolt),
    other = items.flatMap((x, n) => (x.type === by.type ? [meshOf(c.made, n)] : []));
  let deep = 0,
    on: Item | undefined;
  for (const one of items.filter((x) => x.type === bolt.type))
    for (const b of one.bits.flatMap((q) => boltsIn(q.s, d, spotOf(c.made, one)))) {
      const u = unit(cross(b.way, Math.abs(b.way[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])),
        v = cross(b.way, u),
        // Spots on rings round its middle, `z` out from the face it pulls on.
        ring = (r: number, z: number) => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => add(add(b.from, mul(b.way, -z)), add(mul(u, r * Math.cos(k * 0.785)), mul(v, r * Math.sin(k * 0.785)))));
      let far = 0;
      for (let z = 0.25; z < b.head.tall; z += 0.5) if ([0.2, 0.5, 0.9].some((r) => ring(b.head.r * r, z).some((p) => other.some((m) => inside(m, p))))) far = b.head.tall;
      if (!far) continue;
      deep = Math.max(deep, far);
      on ??= items.find((x, n) => isMade(x) && ring(b.head.r * 0.9, -1).some((p) => inside(meshOf(c.made, n), p)));
    }
  return on && deep ? { on, mm: Math.ceil(deep + 1) } : undefined;
}
export const moves: Mender = {
  id: "moves",
  knows: (i) => /^fit-(same-place-as|too-many-parts)/.test(i.id) && deepOf(i) > 0,
  *tries(i, c): Iterable<Remedy> {
    const parts = itemsOf(i, c).filter((x) => x.how === "buy" && !x.own),
      { items } = c.made.m,
      deep = deepOf(i);
    // Two alike count as well: two screws from opposite sides that meet in the middle.
    if (parts.length < 2 && fitOf(i)!.items.length < 2) return;
    for (const by of parts.filter((x) => threadOf(x).d > 0 && !threadOf(x).wood))
      for (const on of parts.filter((x) => x !== by && !threadOf(x).d)) {
        const { d } = threadOf(by);
        // A cushion is foam: it's quickest to cut a hollow in the back of it.
        if (SOFT.test(on.type)) yield { key: `hollow-${on.type}-${by.type}`, says: `Cut a hollow in the back of the ${called(on)} for the ${called(by)}`, plan: withShapes(c, { do: "room", on: on.type, by: by.type, mm: 2 }) };
        const runs = items.filter((x) => x.type === by.type).flatMap((one) => one.bits.flatMap((q) => rodsOf(q.s, spotOf(c.made, one))).filter((r) => Math.abs(r.r * 2 - d) < 0.6)),
          wide = holeFor(d, SCREW[d]?.normal, [on]);
        if (DRILLS.test(on.name) && runs.some((r) => items.some((x, n) => x.type === on.type && solidAlong(c, n, r) >= 1)))
          yield { key: `through-${on.type}-${by.type}`, says: `${drills([on])} ${mm(wide)} mm holes through the ${called(on)} for the ${called(by)}`, plan: withShapes(c, { do: "hole", on: on.type, by: by.type, mm: wide }) };
        const f = flushIn(c, by, on);
        if (f) yield { key: `flush-${f.on.type}-${by.type}`, says: `Sink the ${called(by)}'s head into the ${called(f.on)}, clear of the ${called(on)}`, plan: withShapes(c, { do: "flush", on: f.on.type, by: by.type, mm: f.mm }) };
      }
    // The small loose one moves: a screw can go in anywhere along a board, and what it's in the way of can't.
    const order = [...parts].sort((p, q) => Number(threadOf(q).d > 0) - Number(threadOf(p).d > 0) || long(c, q) - long(c, p) || c.made.bulk[items.indexOf(p)].volume - c.made.bulk[items.indexOf(q)].volume);
    // A ring drawn in another ring: one hangs from the other.
    for (const on of order.filter((x) => !threadOf(x).d && LINKED.test(x.name))) for (const by of parts) if (by !== on) yield { key: `hang-${on.type}-${by.type}`, says: `Hang the ${called(on)} from the ${called(by)}, at right angles to it`, plan: withShapes(c, { do: "hang", on: on.type, by: by.type }) };
    // Only a screw that runs into another screw: moving one out of a hook or an eye would take it apart.
    for (const more of [1, 3, 8])
      for (const on of order.filter((x) => threadOf(x).d > 0))
        for (const by of parts)
          if (items.some((x, n) => x.type === on.type && clearOf(c.made, n, { by: by.type }))) {
            if (on === by && parts.length > 1 && more > 1) continue;
            const by_ = Math.ceil((deep + more) * 2) / 2;
            yield { key: `away-${on.type}-${by.type}-${more}`, says: `Move the ${called(on)} ${mm(by_)} mm, clear of the ${called(by)}`, plan: withShapes(c, { do: "away", on: on.type, by: by.type, mm: by_ }) };
          }
    // Something that only lies there, or is tied on, can lie a bit further over.
    for (const on of order.filter((x) => !threadOf(x).d && !LINKED.test(x.name) && !/\b(screw|bolt|nail|rivet)/i.test(x.fix ?? "screw")))
      for (const by of parts) {
        if (by === on) continue;
        const far = Math.max(0, ...items.flatMap((x, n) => (x.type === on.type ? [wayOut(c.made, n, by.type)?.far ?? 0] : [])));
        if (far) yield { key: `over-${on.type}-${by.type}`, says: `Move the ${called(on)} ${mm(Math.ceil(far + 0.5))} mm over, clear of the ${called(by)}`, plan: withShapes(c, { do: "away", on: on.type, by: by.type, mm: Math.ceil(far + 0.5) }) };
      }
  },
};
