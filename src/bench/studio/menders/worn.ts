// Parts that crack after years of the same job. They last much longer for a little less to carry, so that's what's offered.
import type { Mender } from "./kinds";
import { differs, numbersOf, takenBack, turned } from "./tries";

/** What a part has to bear less of to last longer. */
const LOADS = /(^|\.)(load|payload|carries|speed|reach)$/;
export const worn: Mender = {
  id: "worn",
  knows: (i) => i.id.startsWith("wear-"),
  *tries(_, c) {
    for (const u of takenBack(c.plan, () => true, [0.5])) yield { key: `back-${u.key}`, says: u.says, plan: u.plan, less: u.less };
    for (const k of numbersOf(c.plan, LOADS)) {
      if (k.key in c.plan.tune) continue;
      for (const x of [0.75, 0.5]) {
        const g = turned(c.plan, k, Number(k.now) * x);
        if (g) yield { key: `easier-${k.key}`, says: `${g.says}, so it lasts`, plan: g.plan, less: differs(g) };
      }
    }
  },
};
