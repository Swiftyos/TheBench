// Finds the smallest change of settings that puts an issue right. It turns one setting at a time towards wherever the issue gets smaller, and when no single one is enough it carries on from the best so far with another.
import type { Finding } from "../../lab/finding";
import type { Value } from "../../machine/family";
import { spent } from "../fixes";
import { knobs, turn, type Knob, type Measure, type Plan } from "../plan";
import { badness, type Gauge, type Seen } from "./gauge";
import type { Issue } from "./kinds";
import { tooLate } from "./tries";

export type Num = Knob & { min: number; max: number; step: number; unit?: string };
export const isNum = (k: Knob): k is Num => "min" in k;
/** Which settings may be turned, and to what. */
export type Pass = { knob: (k: Knob) => boolean; pick?: (k: Knob, to: string) => boolean };
/** How long to look for. It counts what it has built, so a busy Mac gets as far as an idle one. */
export type Purse = { t0: number; wall: number; goes: number; least: number };
export const purse = (wall: number, least: number): Purse => ({ t0: Date.now(), wall, goes: 0, least });
export const empty = (p: Purse) => tooLate() || spent(p.t0, p.wall, p.goes, p.least);

export const snap = (k: Num, v: number) => Math.round(Math.min(k.max, Math.max(k.min, Math.round((v - k.min) / k.step) * k.step + k.min)) * 1e6) / 1e6;
/** A first step worth taking: about a sixth of what it is now. */
const notch = (k: Num) => Math.max(k.step, Math.min((k.max - k.min) * 0.08, Math.max(Math.abs(Number(k.now)) * 0.16, k.step)));

/** Settings the issue itself talks about go first: "a thicker wall" means the wall. */
export function told(i: Pick<Issue, "name" | "says">, f: Finding | undefined, k: Knob): number {
  const words = new Set(`${i.name} ${i.says} ${(f?.fixes ?? []).map((x) => x.says).join(" ")}`.toLowerCase().match(/[a-z]{4,}/g));
  return (`${k.of} ${k.name} ${k.kind ?? ""}`.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => words.has(w)).length;
}

/** Turns one setting both ways, further each time it helps, then comes back to the smallest turn that's enough. Without one it hands back the best there was. */
export function* along(g: Gauge, at: Seen, k: Num, p: Purse, put = (q: Plan, v: number) => turn(q, { [k.key]: v })): Generator<null, Seen | undefined> {
  const now = Number(k.now),
    from = badness(at),
    look = (v: number) => {
      p.goes++;
      return g(put(at.plan, v));
    };
  let best: Seen | undefined;
  for (const way of [1, -1]) {
    const room = way > 0 ? k.max - now : now - k.min;
    let off = notch(k),
      last = now,
      was = from,
      flat = 0;
    for (;;) {
      const v = snap(k, now + way * Math.min(off, room));
      if (v === last || empty(p)) break;
      const s = look(v),
        b = s ? badness(s) : 1e9;
      yield null;
      if (s && b <= 1e-9) {
        // Enough. Now the smallest turn that still is.
        let [no, yes, hit] = [last, v, s];
        while (Math.abs(yes - no) > Math.max(k.step * 1.01, Math.abs(yes - now) * 0.06) && !empty(p)) {
          const mid = snap(k, (no + yes) / 2);
          if (mid === no || mid === yes) break;
          const t = look(mid);
          yield null;
          if (t && badness(t) <= 1e-9) {
            yes = mid;
            hit = t;
          } else no = mid;
        }
        return hit;
      }
      if (s && b < (best ? badness(best) : from) - 1e-6) best = s;
      if (b > was + 1e-6) break;
      // Some checks only say yes or no, or don't stir until it's turned a long way. Then it looks half-way along and at the end before it gives up on that direction.
      flat = b > was - Math.max(1e-6, was * 0.004) ? flat + 1 : 0;
      if (flat > 3) break;
      off = flat ? room * [0.2, 0.5, 1][flat - 1] : off * 2;
      if (off <= Math.abs(v - now)) off = Math.abs(v - now) * 2;
      was = b;
      last = v;
    }
  }
  return best;
}
/** The same change taken a bit further, for when the smallest that's enough turned out to upset something only the full checks see. */
export function further(g: Gauge, from: Plan, s: Seen, by: number, and = (p: Plan) => p): Seen | undefined {
  const l = turned(from, s.plan).filter((x): x is { k: Num; to: Value } => isNum(x.k));
  if (!l.length) return undefined;
  const set = Object.fromEntries(l.map(({ k, to }) => [k.key, snap(k, Number(to) + Math.sign(Number(to) - Number(k.now)) * Math.max(k.step, Math.abs(Number(to) - Number(k.now)) * by, Math.abs(Number(to)) * by * 0.2))])),
    t = g(and(turn(s.plan, set)));
  return t && badness(t) <= 1e-9 && l.some(({ k, to }) => set[k.key] !== to) ? t : undefined;
}

/** How much one version asks of somebody, next to the one they have: its size, its price, its weight and how many things changed. */
export function pain(was: Measure[], s: Seen, turns: number): number {
  const of = (l: Measure[], id: string) => l.find((m) => m.id === id)?.value,
    share = (id: string) => {
      const a = of(was, id),
        b = of(s.ms, id);
      return a && b ? b / a - 1 : 0;
    };
  const size = Math.max(...["long", "wide", "tall"].map((id) => Math.abs(share(id)))),
    worse = was.reduce((a, m) => a + (m.better === "more" ? Math.max(0, -share(m.id)) : 0), 0);
  return 2 * size + Math.max(0, share("price")) + 0.5 * Math.max(0, share("kg")) + worse + 0.04 * turns;
}
/** The settings that differ between two plans. */
export const turned = (from: Plan, to: Plan): { k: Knob; to: Value }[] => {
  const then = new Map(knobs(to).map((k) => [k.key, k.now]));
  return knobs(from).flatMap((k) => (to.tune[k.key] !== from.tune[k.key] && then.has(k.key) && then.get(k.key) !== k.now ? [{ k, to: then.get(k.key)! }] : []));
};

/** Every cure it finds, the least painful first, or the version that got nearest. */
export function* hunt(g: Gauge, start: Seen, i: Issue, pass: Pass, was: Measure[], p: Purse, deep = 3): Generator<null, { cures: Seen[]; best: Seen }> {
  let at = start;
  for (let depth = 0; depth < deep && !empty(p); depth++) {
    const cures: Seen[] = [],
      row = knobs(at.plan)
        .filter((k) => pass.knob(k))
        .sort((a, b) => told(i, i.finding, b) - told(i, i.finding, a));
    let best = at;
    for (const k of row) {
      if (empty(p)) break;
      if (isNum(k)) {
        const s = yield* along(g, at, k, p);
        if (s && badness(s) <= 1e-9) cures.push(s);
        else if (s && badness(s) < badness(best) - 1e-6) best = s;
      } else if ("pick" in k)
        for (const to of Object.keys(k.pick)) {
          if (to === String(k.now) || !pass.pick?.(k, to) || empty(p)) continue;
          p.goes++;
          const s = g(turn(at.plan, { [k.key]: to }));
          yield null;
          if (s && badness(s) <= 1e-9) cures.push(s);
          else if (s && badness(s) < badness(best) - 1e-6) best = s;
        }
    }
    if (cures.length) {
      // What turned out not to be needed goes back to how it was.
      const out: Seen[] = [];
      for (const c of cures) {
        let s = c;
        for (const { k } of depth ? turned(start.plan, c.plan) : []) {
          const { [k.key]: _, ...tune } = s.plan.tune,
            back = start.plan.tune[k.key],
            t = g({ ...s.plan, tune: back === undefined ? tune : { ...tune, [k.key]: back } });
          p.goes++;
          yield null;
          if (t && badness(t) <= 1e-9) s = t;
        }
        out.push(s);
      }
      const cost = new Map(out.map((s) => [s, pain(was, s, turned(start.plan, s.plan).length)]));
      return { cures: out.sort((a, b) => cost.get(a)! - cost.get(b)!), best };
    }
    if (badness(best) >= badness(at) * 0.985) return { cures: [], best };
    at = best;
  }
  return { cures: [], best: at };
}
