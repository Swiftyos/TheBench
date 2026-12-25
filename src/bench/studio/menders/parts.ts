// What the menders that cut and move parts share: which parts an issue is about, and adding a change to a design.
import type { Fit } from "../../lab/stack";
import { isWood } from "../../lab/life";
import { col, inside, meshOf, type rodsOf } from "../../lab/stack/shapes";
import type { Item } from "../../machine/model";
import type { Reshape } from "../../machine/reshape";
import { add, mul } from "../../sim/engine";
import type { Case, Issue, Remedy } from "./kinds";

const alike = (x: Reshape, y: Reshape) => x.do === y.do && x.on === y.on && ("by" in x ? x.by : "") === ("by" in y ? y.by : "") && (x.do === "gap" ? x.way : "") === (y.do === "gap" ? y.way : "");
/** The change added to those the design has already. A newer one for the same two parts takes the place of the old, and an opening made wider twice is that much wider in one go. */
export const withShape = (had: Reshape[] | undefined, x: Reshape): Reshape[] => {
  const was = (had ?? []).find((y) => alike(x, y)),
    now = was && (x.do === "gap" || x.do === "thick" || x.do === "away") && "mm" in was ? { ...x, mm: Math.round((x.mm + (was.mm ?? 0)) * 1000) / 1000 } : x;
  return [...(had ?? []).filter((y) => !alike(x, y)), now];
};
/** The design with these changes as well. A part that differs from its kind since an earlier change goes by its kind's own name: that's what it's called when the changes are made. */
export const withShapes = (c: Case, ...l: Reshape[]): Remedy["plan"] => {
  const kin = (t: string) => c.made.m.items.find((x) => x.type === t)?.kin ?? t,
    all = l.map((x): Reshape => ({ ...x, on: kin(x.on), ...("by" in x ? { by: kin(x.by) } : {}) }) as Reshape);
  return { ...c.plan, reshape: all.filter((x, n) => all.findIndex((y) => alike(x, y)) === n).reduce<Reshape[] | undefined>(withShape, c.plan.reshape) };
};
export const fitOf = (i: Issue): Fit | undefined => (i.finding as { fit?: Fit } | undefined)?.fit;
/** The parts a fit is about, by their keys. */
export const partsOf = (i: { finding?: unknown }): string[] => (i.finding as { fit?: Fit } | undefined)?.fit?.items ?? [];
/** The same parts, one of each kind, in the order the check gave them. */
export const itemsOf = (i: Issue, c: Case): Item[] => {
  const l = partsOf(i).flatMap((k) => c.made.m.items.filter((x) => x.key === k));
  return l.filter((x, n) => l.findIndex((y) => y.type === x.type) === n);
};
/** The two kinds of part an issue is about, from the parts it names or from its own name: "same-canopy-x-tray". */
export function pair(i: Issue, c: Case): Item[] {
  const l = i.id.startsWith("same-") ? i.id.slice(5).split("-x-") : [];
  return l.length === 2 ? l.flatMap((t) => c.made.m.items.find((x) => x.type === t) ?? []) : itemsOf(i, c);
}
/** How much of a part's solid there is along the middle of a bar, in mm. */
export function solidAlong(c: Case, n: number, r: ReturnType<typeof rodsOf>[number]): number {
  const m = meshOf(c.made, n),
    way = col(r.spot.R, 2);
  let run = 0,
    most = 0;
  for (let z = 0.25 - r.len / 2; z < r.len / 2; z += 0.5) {
    run = inside(m, add(r.spot.t, mul(way, z))) ? run + 0.5 : 0;
    most = Math.max(most, run);
  }
  return most;
}
export const isMade = (i: Item) => i.how !== "buy" && !i.own;
/** What people call a part, in the middle of a sentence. */
export const called = (i: Item) => i.name.split(",")[0].replace(/^([A-Z])(?=[a-z])/, (c) => c.toLowerCase());
export const and = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
export const mm = (v: number) => String(Math.round(v * 100) / 100);
/** Somebody drills this one by hand, so it wants a size there's a bit for. */
export const handDrilled = (i: Item) => i.how === "saw" || i.how === "weld" || i.how === "turn" || (i.how === "cut" && isWood(i.mat!));
/** A printer or a laser makes the hole along with the part. Anything else is drilled. */
export const drills = (on: Item[]) => (on.some((i) => i.how !== "print" && (i.how !== "cut" || isWood(i.mat!))) ? "Drill" : "Make");
/** The hole for a bolt, mm. Wood shrinks and swells round it, and may have a hole no more than 1 mm bigger than the bolt (EN 1995-1-1, 10.4.3). A usual set of drill bits goes up by half a millimetre, so it's 6.5 for an M6 and not 6.6: ISO 273 allows anything from 6.4. */
export const holeFor = (d: number, normal: number | undefined, on: Item[]) => {
  const wide = Math.min(normal ?? Math.ceil(d * 2.2) / 2, on.some((i) => i.mat && isWood(i.mat)) ? d + 1 : 99);
  return on.some(handDrilled) ? Math.round(wide * 2) / 2 : wide;
};
