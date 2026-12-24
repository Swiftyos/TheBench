// Aircraft worked out from what they have to do. There's no setting to nudge: every one of them is part of the job, and the sums have already picked the best aircraft for it. So nothing is changed without asking, and what's offered is the same job with a bit less asked of it.
import { isCraft, leaner } from "../crafting";
import type { Mender } from "./kinds";

export const craft: Mender = {
  id: "craft",
  knows: (_, c) => isCraft(c.plan),
  *tries(_, c) {
    for (const o of leaner(c.plan, c.made.kg)) if (o.plan) yield { key: `less-${o.id}`, says: o.name, plan: o.plan, less: o.says };
  },
};
