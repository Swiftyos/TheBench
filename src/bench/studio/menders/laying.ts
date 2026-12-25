// A cure can change a printed part by a millimetre and tip the balance of which way up it prints best. Nobody would thank us for a mended part that takes eight times the supports, so it goes on lying the way it did.
import { asked, pairOf } from "../../machine/inside";
import { printed } from "../../machine/papers/bed";
import { canLay, LIES, type Lie } from "../../machine/reshape";
import { withShapes } from "./parts";
import type { Case } from "./kinds";
import type { Plan } from "../plan";

/** Supports that nobody would mind, mm³, and how many times as many are too many. */
const SOME = 5000,
  TIMES = 1.5;
/** The same plan, with what now needs far more supports told to lie as it did before. Nothing if there's no such part. */
export function asItLay(was: Case, now: Case): Plan | undefined {
  const { items } = now.made.m,
    cut = new Set((now.plan.reshape ?? []).filter((x) => !(was.plan.reshape ?? []).some((y) => JSON.stringify(y) === JSON.stringify(x))).map((x) => x.on)),
    more: { do: "lay"; on: string; lay: Lie; why: "supports" }[] = [];
  for (const [n, x] of items.entries()) {
    const on = pairOf(x.type),
      o = was.made.m.items.findIndex((y) => y.type === x.type),
      [a, b] = [was.made.shapes[o]?.[0], now.made.shapes[n]?.[0]];
    if (!a || !b || ![x.type, on].some((t) => cut.has(t)) || more.some((y) => y.on === on) || !canLay(x, on)) continue;
    const then = printed(was.e, a, asked(was.made.m.items[o].note)),
      free = printed(now.e, b);
    if (free.big || free.prop < then.prop * TIMES + SOME) continue;
    const best = (Object.keys(LIES) as Lie[])
      .map((lay) => ({ lay, w: printed(now.e, b, { lay }) }))
      .filter(({ w }) => w.kept && !w.big && (!w.slim || then.slim || free.slim) && w.prop < then.prop * TIMES + SOME)
      .sort((p, q) => p.w.prop - q.w.prop)[0];
    if (best) more.push({ do: "lay", on, lay: best.lay, why: "supports" });
  }
  return more.length ? withShapes(now, ...more) : undefined;
}
