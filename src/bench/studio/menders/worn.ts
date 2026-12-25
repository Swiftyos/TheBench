// Parts that crack after years of the same job. More plastic inside means less stress each time, and a part lasts much longer for a little less stress.
import { sturdier } from "../../lab/strength";
import { pairOf } from "../../machine/inside";
import { printed } from "../prints";
import type { Mender } from "./kinds";
import { called, differs, numbersOf, takenBack, turned } from "./tries";

/** What a part has to bear less of to last longer. */
const LOADS = /(^|\.)(load|payload|carries|speed|reach)$/;
export const worn: Mender = {
  id: "worn",
  knows: (i) => i.id.startsWith("wear-"),
  *tries(i, c) {
    const { tests, items } = c.made.m,
      t = tests.find((x) => i.id === `wear-${x.id}`);
    if (t?.kind === "block" && !c.plan.core) {
      const n = items.findIndex((x) => x.key === t.item),
        ways = [{ held: t.held, push: t.push, sag: t.sag, rare: t.rare }];
      // Ten per cent less stress, then thirty, then half.
      const seen = new Set<string>();
      for (const over of [1.1, 1.3, 2]) {
        const s = items[n]?.how === "print" ? sturdier(c.e, items[n], c.made.shapes[n][0], ways, 1, over) : null;
        if (!s || seen.has(`${s.walls} ${s.fill}`)) continue;
        seen.add(`${s.walls} ${s.fill}`);
        yield { key: `worn-${t.id}-${over}`, says: `Print the ${called(items[n])} ${s.fill === 1 ? "solid" : `with ${s.walls} walls and ${Math.round(s.fill * 100)}% filling`}, so it lasts`, plan: printed(c.plan, pairOf(items[n].type), s.walls, s.fill) };
      }
    }
    for (const u of takenBack(c.plan, () => true)) yield { key: `back-${u.key}`, says: u.says, plan: u.plan, less: u.less };
    for (const k of numbersOf(c.plan, LOADS)) {
      if (k.key in c.plan.tune) continue;
      for (const x of [0.75, 0.5]) {
        const g = turned(c.plan, k, Number(k.now) * x);
        if (g) yield { key: `easier-${k.key}`, says: `${g.says}, so it lasts`, plan: g.plan, less: differs(g) };
      }
    }
  },
};
