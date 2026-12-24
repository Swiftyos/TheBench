// The fix button. Every issue goes to the menders who know its kind. Whatever they suggest is built and put through the same checks the issue came from, and it only counts as a fix when the issue is gone and nothing else is new or worse.
import { quick, strong, trial, type Check, worst } from "./checks";
import { spent, unfinished } from "./fixes";
import { craft } from "./menders/craft";
import { holes } from "./menders/holes";
import type { Case, Issue, Mender, Remedy } from "./menders/kinds";
import { build, measures, type Made, type Plan } from "./plan";
import { studies, study } from "./study";

export type { Case, Issue, Mender, Remedy } from "./menders/kinds";
/** Who gets asked, in this order. */
export const MENDERS: Mender[] = [holes, craft];
/** What was done, what couldn't be, and for those what would work if they gave something up. */
export type Mended = { plan: Plan; made: Made; did: { issue: Issue; fix: Remedy }[]; left: { issue: Issue; near: Remedy[] /** Why each thing tried was no good. */; why: string[] }[]; tried: number /** How many issues there were, and how many are gone. */; had: number; gone: number };

/** Studies the page runs by itself. The slow ones only when somebody opens them. */
const QUICK = 6;
const wrong = (c: Check) => !c.open && (c.state === "stop" || (c.state === "warn" && c.over > 0));
/** An issue's number goes up and down with how many others there are, so it's known by its name. */
/** The name an issue goes by, whichever version of the design it's in. */
export const keyOf = (on: string, id: string, name: string) => (id.startsWith("fit-") ? `fit|${name}` : /^(same|bits|slack|idle|loose|bare|heat|safe|hold|stand|drawn)-/.test(id) ? id : `${on}|${id}`);
/** Everything the page would show as wrong, once each. `run` also puts it through its job in the simulator. */
export function issuesOf(c: Case, o: { run?: boolean; also?: string[] } = {}): Issue[] {
  const { k, e, plan, made } = c,
    out = new Map<string, Issue>(),
    put = (i: Issue) => {
      const had = out.get(i.key);
      if (!had || i.bad > had.bad) out.set(i.key, { ...had, ...i });
    };
  const list = [...quick(plan, made, measures(made)), ...unfinished(k, plan), ...strong(e, made)];
  if (o.run !== false && worst(list) !== "stop") list.push(trial(e, made).check);
  for (const x of list) if (wrong(x)) put({ key: keyOf("card", x.id, x.name), on: "card", id: x.id, name: x.name, says: x.says, bad: Math.max(0.05, x.over), check: x, finding: x.finding });
  for (const s of studies(made)) {
    if (s.advice || !(s.takes <= QUICK || o.also?.includes(s.id))) continue;
    for (const f of study(e, made, s.id, () => {}, k).findings) if (!f.ok && !f.advice) put({ key: keyOf(s.id, f.id, f.name), on: s.id, id: f.id, name: f.name, says: f.says, bad: 1 / Math.max(0.02, f.margin) - 1, finding: f });
  }
  return [...out.values()].sort((p, q) => q.bad - p.bad);
}
/** Whether an issue is still there, by running only what found it. */
function still(c: Case, i: Issue): boolean {
  if (i.on === "card") {
    const list = /^(ask|note|cannot)-/.test(i.id) ? quick(c.plan, c.made) : /^drawn-/.test(i.id) ? unfinished(c.k, c.plan) : i.id === "works" ? [trial(c.e, c.made).check] : strong(c.e, c.made);
    return list.some((x) => wrong(x) && keyOf("card", x.id, x.name) === i.key);
  }
  return study(c.e, c.made, i.on, () => {}, c.k).findings.some((f) => !f.ok && !f.advice && keyOf(i.on, f.id, f.name) === i.key);
}
/** Nothing new, and nothing that was there already got worse. */
export const noWorse = (was: Issue[], now: Issue[]) => now.every((n) => was.some((w) => w.key === n.key && n.bad <= w.bad * 1.02 + 0.01));

/** Puts right what it can, worst first, and carries on until there's nothing left that anybody knows a cure for. */
export async function autofix(start: Case, o: { /** Only these, by key. */ only?: string[]; tell?: (share: number, says: string) => void; stop?: () => boolean; wall?: number; menders?: Mender[] /** Slower studies somebody has opened. */; also?: string[]; build?: (p: Plan) => Made; /** It has to go on looking the same. */ same?: true } = {}): Promise<Mended> {
  const t0 = Date.now(),
    make = o.build ?? ((p: Plan) => build(start.k, start.e, p)),
    menders = o.menders ?? MENDERS,
    did: Mended["did"] = [],
    left: Mended["left"] = [],
    given = new Set<string>(),
    breath = () => new Promise<void>((go) => setTimeout(go));
  let c = start,
    now = issuesOf(c, { also: o.also }),
    first = now,
    tried = 0;
  for (;;) {
    const i = now.find((x) => !given.has(x.key) && (!o.only || o.only.includes(x.key)));
    if (!i || o.stop?.()) break;
    given.add(i.key);
    const near: Remedy[] = [],
      why: string[] = [];
    let cured = false;
    // What keeps both its looks and what was asked for comes first. What gives something up is only ever offered.
    const all: Remedy[][] = [[], [], []];
    for (const m of menders) if (m.knows(i, c)) for (const r of m.tries(i, c)) if (!(o.same && r.looks)) all[r.less ? 2 : r.looks ? 1 : 0].push(r);
    for (const r of all.flat()) {
      if (o.stop?.() || (cured && !r.less) || (r.less && (cured || near.length >= 3)) || spent(t0, o.wall ?? 60000, tried, 14)) break;
      o.tell?.(0, r.says);
      await breath();
      tried++;
      try {
        const next: Case = { ...c, plan: r.plan, made: make(r.plan) };
        if (still(next, i)) {
          why.push(`${r.says}: it's still there`);
          continue;
        }
        const then = issuesOf(next, { also: [...(o.also ?? []), i.on] });
        const worse = then.find((x) => x.key === i.key || !noWorse(now, [x]));
        if (worse) {
          why.push(`${r.says}: then ${worse.name}: ${worse.says}`);
          continue;
        }
        if (r.less) {
          near.push(r);
          continue;
        }
        did.push({ issue: i, fix: r });
        c = next;
        now = then;
        cured = true;
      } catch (x) {
        why.push(`${r.says}: ${x instanceof Error ? x.message : x}`);
      }
    }
    if (!cured) left.push({ issue: i, near, why });
  }
  const asked = first.filter((x) => !o.only || o.only.includes(x.key));
  return { plan: c.plan, made: c.made, did, left, tried, had: asked.length, gone: asked.filter((x) => !now.some((y) => y.key === x.key)).length };
}
