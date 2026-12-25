// How strongly the printed parts are made. More walls and filling cost a few grams, and nobody can see them, so that's the first thing to change when a printed part isn't strong enough.
import { sturdier, tested } from "../lab/strength";
import type { Finding } from "../lab/finding";
import { insideOf, madeWith, LINE } from "../machine/inside";
import type { Engine } from "../sim/engine";
import type { Fix } from "./fixes";
import type { Made, Plan } from "./plan";

/** The same design with one kind of part printed with this many walls, this full. */
export const printed = (p: Plan, kind: string, walls: number, fill: number): Plan => ({ ...p, prints: { ...p.prints, [kind]: [walls, fill] } });
const how = (walls: number, fill: number) => madeWith({ walls, skin: walls * LINE, fill }), first = (s: string) => s.split(",")[0];
/** The change a finding asks for, when all it takes is printing the part more solidly. */
export function firmer(p: Plan, f: Finding): Fix | null {
  const x = f.fixes?.find((y) => typeof y.change.walls === "number"); if (!x) return null; const { print, walls, fill, part, was, grams } = x.change as Record<string, number & string>;
  return { key: `print.${print}`, from: was, to: how(walls, fill), says: `Print the ${part} ${/^solid/.test(how(walls, fill)) ? "" : "with "}${how(walls, fill)}`, gives: `It's ${was} now. ${x.margin >= 1.05 ? `That makes it ${x.margin.toFixed(1)} times stronger than it has to be` : "That's just strong enough"}, adds ${grams} g to each, and looks the same.`, cures: true, left: 0, plan: printed(p, print, walls, fill), costs: [] };
}
/** Every printed part that isn't strong enough, printed so that it is. Null when there's none, or when plastic alone won't do it. */
export function firmed(e: Engine, p: Plan, b: Made): { plan: Plan; did: { what: string; pick: string; because: string }[]; margin: number } | null {
  /* Worked out from its jobs, walls and all, so it isn't for this to change. */ if (p.core) return null; let plan = p, margin = 1e9; const did: { what: string; pick: string; because: string }[] = [];
  for (const g of tested(e, b)) { if (g.margin >= 1) continue; const s = sturdier(e, g.item, g.shape, g.ways, g.margin); if (!s) continue; const { walls, fill } = s; margin = Math.min(margin, s.margin); plan = printed(plan, g.kind, walls, fill); did.push({ what: `${first(g.item.name)} print`, pick: how(walls, fill), because: `With ${madeWith(insideOf(g.item))} it could carry only ${Math.max(1, Math.round(g.margin * 100))}% of what it has to. This adds ${s.grams} g to each` }); }
  return did.length ? { plan, did, margin } : null;
}
