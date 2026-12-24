// A bolt drawn through solid material gets the hole it needs.
import type { Fit } from "../../lab/stack";
import { col, inside, type Mesh, meshOf, rodsOf, spotOf, threadOf } from "../../lab/stack/shapes";
import { SCREW } from "../../lab/stack/sizes";
import type { Reshape } from "../../machine/reshape";
import { add, mul } from "../../sim/engine";
import type { Mender } from "./kinds";

/** The change added to those the design has already. A newer one for the same two parts takes the place of the old. */
export const withShape = (had: Reshape[] | undefined, x: Reshape): Reshape[] => [...(had ?? []).filter((y) => !(y.do === x.do && y.on === x.on && y.by === x.by)), x];
/** The parts a fit is about, by their keys. */
export const partsOf = (i: { finding?: unknown }): string[] => (i.finding as { fit?: Fit } | undefined)?.fit?.items ?? [];

/** How much solid there is along the middle of a bolt's stem, in mm. */
function solidAlong(m: Mesh, r: ReturnType<typeof rodsOf>[number]): number {
  const way = col(r.spot.R, 2);
  let run = 0,
    most = 0;
  for (let z = 0.25 - r.len / 2; z < r.len / 2; z += 0.5) {
    run = inside(m, add(r.spot.t, mul(way, z))) ? run + 0.5 : 0;
    most = Math.max(most, run);
  }
  return most;
}
export const holes: Mender = {
  id: "holes",
  knows: (i) => /^fit-no-holes?-for-the-m/.test(i.id),
  *tries(i, c) {
    const { items } = c.made.m,
      bolt = items.find((x) => x.how === "buy" && threadOf(x).d > 0 && partsOf(i).includes(x.key));
    if (!bolt) return;
    const { d } = threadOf(bolt),
      mm = SCREW[d]?.normal ?? Math.ceil(d * 1.1 * 2) / 2,
      on = new Map<string, string>();
    // Every part it's drawn through has to have the hole, or the bolt only gets as far as the next one.
    for (const one of items.filter((x) => x.type === bolt.type))
      for (const r of one.bits.flatMap((x) => rodsOf(x.s, spotOf(c.made, one))).filter((q) => q.r * 2 <= mm && q.len > q.r * 2))
        items.forEach((x, n) => {
          if (x.how !== "buy" && !x.own && x.link === one.link && !on.has(x.type) && solidAlong(meshOf(c.made, n), r) >= 1) on.set(x.type, x.name.split(",")[0].toLowerCase());
        });
    if (!on.size) return;
    let reshape = c.plan.reshape;
    for (const type of on.keys()) reshape = withShape(reshape, { do: "hole", on: type, by: bolt.type, mm });
    const l = [...new Set(on.values())];
    yield { key: `hole-${bolt.type}`, says: `Drill ${mm} mm holes for the M${d} bolts in the ${l.length < 2 ? l[0] : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`}`, plan: { ...c.plan, reshape } };
  },
};
