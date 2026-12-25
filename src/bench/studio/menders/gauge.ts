// How bad one issue is in another version of the design, worked out as cheaply as it can be. A search asks this a hundred times over. What it finds is built in full and put through every check by the loop, so nothing rests on this.
import { part } from "../../lab/strength";
import { quick, strong, trial, type Check } from "../checks";
import { unfinished } from "../fixes";
import { loadStudy } from "../grown";
import { build, type Made, type Measure, measures, type Plan, trimOf } from "../plan";
import { study } from "../study";
import type { Case, Issue } from "./kinds";

/** One version, looked at. */
export type Seen = {
  plan: Plan;
  ms: Measure[];
  /** How far over its limit the issue is there, as a share of it. 0 or less, and it's gone. */ over: number;
  /** What's wrong with it that wasn't before, or is worse, all added up. */ rest: number;
  /** The same check on this version, when it's a cheap one. */ check?: Check;
};
/** Both in one number: 0 is a cure that breaks nothing. */
export const badness = (s: Seen) => Math.max(0, s.over) + 2 * s.rest;
export type Gauge = (p: Plan) => Seen | null;

const wrong = (c: Check) => !c.open && (c.state === "stop" || (c.state === "warn" && (c.over > 0 || c.id.startsWith("note-"))));
const gist = (id: string) => (id.startsWith("note-") ? id.replace(/\d[\d.,]*/g, "#") : id);
/** "About 12 minutes, not 45" says itself how far short it is. Whether it's safe and stands up counts the same on the card however bad it is, but there's a number under it. */
const short = (c: Check): number => {
  if (/^(safe|stand)-/.test(c.id) && c.finding && wrong(c)) return Math.max(0.02, 1 / Math.max(0.05, c.finding.margin) - 1);
  if (!c.id.startsWith("note-")) return c.over;
  const [a, b] = [...c.name.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, "")));
  return a && b ? Math.max(0.05, Math.abs(a - b) / Math.max(a, b)) : 0.5;
};
/** The checks that cost little: what was asked for and the rules, then the design's own sums, its frames and whether it stands. */
const asks = (plan: Plan, made: Made, ms: Measure[]) => quick(plan, made, ms),
  holds = (c: Case, made: Made) => strong(c.e, made, false);
/** The one check the issue came from, when it isn't among the cheap ones. How far over it is, or nothing if it no longer comes up. */
function closer(c: Case, i: Issue, plan: Plan, made: Made): number | undefined {
  if (i.on === "card") {
    const t = made.m.tests.find((x) => x.kind === "block" && `strength-${x.id}` === i.id);
    if (t?.kind === "block") return 1 / Math.max(1e-6, part(c.e, made, t, true).margin) - 1;
    // Faults in a drawing are only a list, so it goes by how many there are.
    if (/^drawn-/.test(i.id)) return unfinished(c.k, plan).length * 0.5 || undefined;
    if (i.id === "works") return Math.max(0, trial(c.e, made).check.over) || undefined;
    const mine = strong(c.e, made, "fit").find((x) => x.id === i.id);
    return mine && wrong(mine) ? Math.max(0.05, short(mine)) : undefined;
  }
  const l = i.on.startsWith("load-") ? loadStudy(c.e, made, made, i.on).findings : study(c.e, made, i.on, () => {}, c.k).findings,
    f = l.find((x) => (i.id.startsWith("fit-") ? x.name === i.name : x.id === i.id));
  return f && !f.ok ? 1 / Math.max(0.02, f.margin) - 1 : undefined;
}
/** A way to look at other versions of this design for this issue. Its screws are left out and counted at what they come to, except when it's a price or a weight that's missed. */
export function gauge(c: Case, i: Issue): Gauge {
  const exact = /^ask-(?:price|kg)$/.test(i.id),
    trim = exact ? undefined : trimOf(c.k, c.e, c.plan, c.made),
    had = new Map<string, number>(),
    seen = new Map<string, Seen | null>(),
    name = gist(i.id);
  const rules = /^(ask|note|cannot)-/.test(i.id);
  let from = 0;
  for (const x of [...asks(c.plan, c.made, measures(c.made)), ...holds(c, c.made)]) if (wrong(x)) had.set(gist(x.id), Math.max(had.get(gist(x.id)) ?? 0, short(x)));
  return (plan) => {
    const key = JSON.stringify([plan.tune, plan.brief.musts, plan.prints, plan.reshape, plan.made, plan.extras]),
      was = seen.get(key);
    if (was !== undefined) return was;
    let out: Seen | null = null;
    try {
      const made = build(c.k, c.e, plan, trim),
        ms = measures(made),
        cheap = had.has(name),
        // The check it came from goes first. Only a version that does better there is worth looking at any further.
        first = cheap ? (rules ? asks(plan, made, ms) : holds(c, made)) : [],
        mine = first.find((x) => gist(x.id) === name),
        /* A check the design was failing and passes now has its own number for by how much. */ over = cheap ? (mine ? (wrong(mine) ? Math.max(1e-3, short(mine)) : Math.min(0, mine.over)) : 0) : (closer(c, i, plan, made) ?? 0),
        better = over < (from || (had.get(name) ?? i.bad)) - 1e-6,
        all = better ? [...first, ...(cheap && rules ? holds(c, made) : asks(plan, made, ms)), ...(cheap ? [] : holds(c, made))] : first,
        rest = all.reduce((a, x) => a + (gist(x.id) !== name && wrong(x) ? Math.max(0, short(x) - (had.get(gist(x.id)) ?? 0) * 1.02 - 0.005) : 0), 0);
      from ||= over;
      out = { plan, ms, over, rest, ...(mine ? { check: mine } : {}) };
    } catch {
      /* It can't be built like that. */
    }
    if (seen.size > 60) seen.delete(seen.keys().next().value!);
    seen.set(key, out);
    return out;
  };
}
