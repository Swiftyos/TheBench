// Too fast for the child it's for. How fast it goes is one setting, so that's turned down to what suits them.
import { agesOf, mostAt, rideOf } from "../young";
import type { Mender } from "./kinds";
import { turned } from "./tries";

export const young: Mender = {
  id: "young",
  alone: true,
  knows: (i) => i.id === "young-fast",
  *tries(_, c) {
    const r = rideOf(c.plan),
      most = mostAt(agesOf(c.plan)[0]);
    if (!r || !most) return;
    const t = turned(c.plan, { ...r.speed, locked: false }, most);
    if (t) yield { key: "young-speed", says: `Hold it to ${t.to} km/h`, plan: t.plan, ...(r.speed.locked ? { less: `it goes ${t.to} km/h, not ${r.speed.now}` } : {}) };
  },
};
