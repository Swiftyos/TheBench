// What you'd really pay for all of it: whole boards and lengths as a shop sells them, cloth off the roll, and everything bought. These are the papers' own sums, so the card, the plan and the shopping list say one number.
// The workers and the tool server load this. The page doesn't, because it brings most of the papers with it: it's told the answer by them.
import type { Kernel } from "../geometry";
import type { Built } from "../machine/model";
import { priceOf, spent, type Facts } from "../machine/papers/brief";
import { lettered } from "../machine/papers/harness";
import { plan } from "../machine/papers/nest";
import { jobOf } from "../machine/papers/part";
import { patternOf } from "../machine/papers/pattern";
import { sceneOf } from "../machine/papers/scene";
import { tidied } from "../machine/papers/tidy";
import type { Engine } from "../sim/engine";
import { till } from "./plan";

/** In dollars, all of it and then what each built part answers for, by its place in the list. */
type Till = { sum: number; each: number[] };
const known = new WeakMap<Built, Till>();
/** Dollars for one of these. Prints go by weight, which is how filament is bought, so nothing has to be laid out on a print bed to know it. Paint isn't in it: that's said beside it, as in the build guide. */
export const shopPrice = (kernel: Kernel, e: Engine, built: Built): number => ringUp(kernel, e, built).sum;
/** A part cut from a board answers for its share of the whole board, so all of them and the extras together come to the price above. */
export const shopShares = (kernel: Kernel, e: Engine, built: Built): number[] => ringUp(kernel, e, built).each;
function ringUp(kernel: Kernel, e: Engine, built: Built): Till {
  const had = known.get(built); if (had !== undefined) return had; const { b } = lettered(tidied(built)), { flats } = b.m, s = sceneOf(kernel, b), cutFrom = new Set((flats ?? []).flatMap((f) => (f.type ? [f.type] : []))), jobs = s.parts.filter((q) => q.row && !/^(buy|knit|print)$/.test(q.row.how) && !cutFrom.has(q.type)).map((q) => jobOf(s, q, e)), p = flats?.length ? patternOf(b, s.parts) : null;
  const f = { s, cutting: plan(jobs), prints: { rolls: [] }, coats: [], ...(p ? { pattern: { p, on: () => "" } } : {}) } as unknown as Facts, of = priceOf(f), each = built.m.items.map(() => 0); for (const q of s.parts) if (q.row) for (const n of q.items) each[n] = Math.round((of(q) / q.items.length) * 1000) / 1000;
  const all = { sum: spent(f), each }; known.set(built, all); return all;
}
till.price = shopPrice;
