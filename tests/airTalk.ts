// Runs a whole conversation about an aircraft with no real model, for the tests of what it asks, takes for granted and builds.
import type { Check } from "../src/bench/studio/checks";
import { change } from "../src/bench/studio/change";
import type { Odds } from "../src/bench/studio/odds";
import { type Entry, type Made, measures, type Plan } from "../src/bench/studio/plan";
import { type Bench, design, type Event, type Option } from "../src/bench/studio/studio";
import { per } from "../src/bench/studio/brief";
import { NEEDS } from "../src/bench/air/needs";
import { tools } from "./machineKit";

export type Talk = { plan: Plan | null; made?: Made; checks: Check[]; log: Entry[]; no: string; options: Option[] };
/** A Bench with nobody to ask, or with a stand-in that always gives the answer it's told to. */
export async function bench(odds?: Odds): Promise<Bench> {
  const { k, e } = await tools();
  return { kernel: k, e, mind: { name: "nobody", ask: async () => Promise.reject(new Error("Nobody to ask")), ...(odds ? { odds } : {}) } as Bench["mind"] };
}
async function heard(run: AsyncGenerator<Event, Plan | null>): Promise<Talk> {
  const t: Talk = { plan: null, checks: [], log: [], no: "", options: [] };
  for (;;) {
    const r = await run.next();
    if (r.done) return { ...t, plan: r.value };
    const x = r.value;
    if (x.kind === "settled") t.log.push(x.entry);
    else if (x.kind === "refused") t.no = x.says;
    else if (x.kind === "options") t.options = x.list;
    else if (x.kind === "done") {
      t.made = x.made;
      t.checks = x.checks;
    }
  }
}
export const ask = async (words: string, b?: Bench): Promise<Talk> => heard(design(b ?? (await bench()), words));
/** What they say next. Not called "then", because a file with a "then" in it looks like a promise and never finishes loading. */
export const tell = async (plan: Plan, words: string, b?: Bench): Promise<Talk> => heard(change(b ?? (await bench()), plan, words));
/** What it does, in the unit the requirement is given in. */
export function does(t: Talk, slot: string): number {
  const ms = measures(t.made as Made),
    n = NEEDS[slot],
    m = n.of.map((id) => ms.find((x) => x.id === id)).find((x) => x);
  if (!m) throw new Error(`Nothing on it measures ${n.label}`);
  return m.value * per(m.unit, n.unit);
}
/** What fails, in words. */
export const faults = (t: Talk): string[] => t.checks.filter((c) => c.state === "stop").map((c) => `${c.name}: ${c.says}`);
