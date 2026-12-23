// Puts a design together on the page without the page standing still. What can't be cut in a moment is cut by a worker, which hands the shapes over.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Kernel, Shape } from "../geometry";
import { cost, rows } from "../machine/model";
import { repaint } from "../machine/paint";
import { heard, patience } from "../machine/solid";
import type { Engine } from "../sim/engine";
import type { Studio } from "../studio/client";
import { dressed, type Dressed } from "../studio/grown";
import { sameBuild, samePlan } from "../studio/keep";
import { build, fromStock, type Made, type Measure, type Plan } from "../studio/plan";

export type Built = { plan: Plan; b: Made; d: Dressed };
/** What the workers have said designs cost in the shop. The page can't work that out itself, since every piece has to be laid out on a board first. */
const PAID: { plan: Plan; price: number }[] = [], paid = (p: Plan) => PAID.find((x) => sameBuild(x.plan, p))?.price;
/** Takes the price out of numbers a worker has sent. Says whether it's news. */
export function hearPrice(plan: Plan, ms: Measure[]): boolean { const price = ms.find((m) => m.id === "price")?.value; if (price === undefined || paid(plan) === price) return false; const i = PAID.findIndex((x) => sameBuild(x.plan, plan)); if (i >= 0) PAID.splice(i, 1); PAID.unshift({ plan, price }); PAID.length = Math.min(PAID.length, 24); return true; }
/** Everything but what's cut from boards and lengths, which can be counted as it stands. */
const rest = (b: Made) => cost(b) - rows(b).reduce((a, r) => a + (/^(buy|knit|print|cook)$/.test(r.how) ? 0 : r.price), 0);
/** What it costs in the shop, or nothing until that's known. After a change its boards cost what they did before, and the rest is counted afresh, until a worker has looked. */
export function usePrice(made: Built | null, checked: { ms: Measure[] } | null, plan: Plan | null): { price?: number; hear: (p: Plan, ms: Measure[]) => void } {
  const [, tick] = useState(0), boards = useRef<number | undefined>(undefined), hear = useCallback((p: Plan, ms: Measure[]) => { if (hearPrice(p, ms)) tick((n) => n + 1); }, []); if (checked && plan) hearPrice(plan, checked.ms);
  const sure = made ? (fromStock(made.b) ? paid(made.plan) : cost(made.b)) : undefined, others = useMemo(() => (made ? rest(made.b) : 0), [made]); if (made && sure !== undefined) boards.current = fromStock(made.b) ? sure - others : undefined;
  return { price: sure ?? (made && boards.current !== undefined ? others + boards.current : undefined), hear };
}
/** As long as a page can stand still without anybody noticing, in milliseconds. */
const MOMENT = 50;
/** Builds it here, unless that means cutting something new after `ms` have gone. Then nothing comes back. Everything it was made of goes into `by`. */
export function tryBuild(kernel: Kernel, e: Engine, plan: Plan, ms: number, by: Map<string, Shape> = new Map()): Dressed | null {
  heard.by = by; patience.out = false; patience.until = performance.now() + ms;
  try { const d = dressed(build(kernel, e, plan), e, plan); return patience.out ? null : d; } catch (x) { if (patience.out) return null; throw x; } finally { patience.until = Infinity; heard.by = null; }
}
/** The design as it's shown, a little behind `plan` when there's a lot to cut. `cutting` says a worker is at it, and `bad` why it can't be built. */
export function useBuilt(plan: Plan | null, kernel: Kernel | null, e: Engine | null, studio: Studio) {
  const [made, setMade] = useState<Built | null>(null), [bad, setBad] = useState(""), [cutting, setCutting] = useState(false), /** It has been too much for the page once, so only what's known already is tried again. */ heavy = useRef(false);
  useEffect(() => {
    if (!kernel || !e || !plan) return; if (made && samePlan(made.plan, plan)) { setCutting(false); return setBad(""); }
    // Only the colours are different, so it's the same machine painted again.
    if (made && sameBuild(made.plan, plan)) { const { d } = made, paints = plan.look.parts, plain = repaint(d.plain, paints), b = d.b === d.plain ? plain : repaint(d.b, paints); setMade({ plan, b, d: { ...d, b, plain } }); setCutting(false); return setBad(""); }
    const c = new AbortController(), put = (ms: number) => { const by = new Map<string, Shape>(), d = tryBuild(kernel, e, plan, ms, by); if (d) { /* By weight would be another number than the one in the plan. */ d.b.pay = d.plain.pay = (x) => (fromStock(x) ? paid(plan) : cost(x)); studio.knows(plan, by); setMade({ plan, b: d.b, d }); setBad(""); } return !!d; };
    const go = async () => {
      if (put(heavy.current ? 0 : MOMENT)) return; heavy.current = true; setCutting(true); setBad("");
      // The second time it asks for everything, in case the page has let go of something it was given earlier. If there's no worker to be had, it does the cutting itself after all.
      try { for (const all of [false, true]) { await studio.cut(plan, c.signal, all); if (c.signal.aborted || put(MOMENT)) return; } } catch (x) { if (!(x instanceof Error && x.name === "Lost")) throw x; }
      if (!c.signal.aborted) put(Infinity);
    }, t = setTimeout(() => void go().catch((x) => { if (!c.signal.aborted) setBad(x instanceof Error && x.message ? x.message : "This one can't be built."); }).finally(() => { if (!c.signal.aborted) setCutting(false); }), 0);
    return () => { c.abort(); clearTimeout(t); };
  }, [plan, kernel, e]); // eslint-disable-line
  return { made, setMade, bad, setBad, cutting };
}
