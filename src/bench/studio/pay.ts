// What you'd really pay for all of it: whole boards and lengths as a shop sells them, cloth off the roll, and everything bought. These are the papers' own sums, so the card, the plan and the shopping list say one number.
// The workers and the tool server load this. The page doesn't, because it brings most of the papers with it: it's told the answer by them.
import type { Kernel } from "../geometry";
import type { Built } from "../machine/model";
import { spent, type Facts } from "../machine/papers/brief";
import { lettered } from "../machine/papers/harness";
import { plan } from "../machine/papers/nest";
import { jobOf } from "../machine/papers/part";
import { patternOf } from "../machine/papers/pattern";
import { sceneOf } from "../machine/papers/scene";
import { tidied } from "../machine/papers/tidy";
import type { Engine } from "../sim/engine";
import { till } from "./plan";

const known = new WeakMap<Built, number>();
/** Dollars for one of these. Prints go by weight, which is how filament is bought, so nothing has to be laid out on a print bed to know it. Paint isn't in it: that's said beside it, as in the build guide. */
export function shopPrice(kernel: Kernel, e: Engine, built: Built): number {
  const had = known.get(built); if (had !== undefined) return had; const { b } = lettered(tidied(built)), { flats } = b.m, s = sceneOf(kernel, b), cutFrom = new Set((flats ?? []).flatMap((f) => (f.type ? [f.type] : []))), jobs = s.parts.filter((q) => q.row && !/^(buy|knit|print)$/.test(q.row.how) && !cutFrom.has(q.type)).map((q) => jobOf(s, q, e)), p = flats?.length ? patternOf(b, s.parts) : null;
  const sum = spent({ s, cutting: plan(jobs), prints: { rolls: [] }, coats: [], ...(p ? { pattern: { p, on: () => "" } } : {}) } as unknown as Facts); known.set(built, sum); return sum;
}
till.price = shopPrice;
