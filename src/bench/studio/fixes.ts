// When a check fails, code tries every nearby change and keeps the ones that really help. The model, or the person, only has to choose.
import { exactly, type Fault } from "../draw/build";
import { drawnOf, isDrawn } from "../draw/idea";
import type { Kernel } from "../geometry";
import { said, type Extra } from "../machine/blocks/interview";
import type { Value } from "../machine/family";
import type { Built } from "../machine/model";
import type { Engine } from "../sim/engine";
import { chosen } from "../things/any/family";
import { misfit, off, quick, strong, trial, wired, type Check } from "./checks";
import { toTry } from "./cures";
import { firmed } from "./prints";
import { alters, drawn, may } from "./style";
import { wholes } from "./talk";
import { build, familyOf, fromScratch, knobs, measures, partName, say, setOf, trimOf, turn, type Knob, type Made, type Measure, type Plan } from "./plan";

export type Fix = { key: string; from: Value; to: Value; /** "Hip height 150 to 120 mm" */ says: string; /** What it does to the problem and to everything else, in plain words. */ gives: string; cures: boolean; left: number; plan: Plan; costs: { label: string; by: string }[]; /** What it does to the look of it, when nothing gentler would do: "shape from box to drum". */ looks?: string };
const SKIP = /^(look|color)|(^|\.)limit$/ /* a limit is what somebody asked for, and moving it mends nothing */;
/** How long to watch it for. Something with nothing in it that moves has fallen over by then, or it won't. */
export const watch = (made: Built) => (made.m.links.length > 1 || made.m.wheels.length || made.m.rotors.length || made.m.legs ? 10 : 3);
/** What's still wrong with a drawing itself. The other checks only see what could be built of it, so a piece that touches nothing would go missing without a word. */
export function unfinished(kernel: Kernel, p: Plan): Check[] {
  if (!p.made || !isDrawn(p.made)) return []; const now = chosen(p.made, setOf(p)); if (!isDrawn(now)) return []; let l: Fault[]; try { l = exactly(kernel, drawnOf(now)).exact.faults; } catch { return []; }
  return l.map((f, i): Check => ({ id: `drawn-${i}`, group: "strength", name: "Put together as drawn", state: "stop", says: f.says, over: 0.5 }));
}
/** Time limits are for a Mac with nothing else to do. A busy one may get a tenth as much done in them, so a search has at least `least` goes, and four times as long for those. */
export const spent = (t0: number, wall: number, goes: number, least = 12) => { const t = Date.now() - t0; return t > wall * 4 || (t > wall && goes >= least); };
/** How far a search got before its time was up. "Nothing helps" is only true if it tried everything. */
export type Tally = { tried: number; of: number };
/** Values worth trying for one knob: a couple of steps each way, or every other choice. */
export function near(k: Knob): Value[] {
  if ("yes" in k) return []; if ("pick" in k) return Object.keys(k.pick).filter((x) => x !== k.now).slice(0, 5);
  const now = Number(k.now), notch = Math.max(k.step, Math.min((k.max - k.min) * 0.08, Math.max(Math.abs(now) * 0.16, k.step))), snap = (v: number) => Math.round((Math.min(k.max, Math.max(k.min, v)) - k.min) / k.step) * k.step + k.min; return [...new Set([-2, -1, 1, 2, 4].map((n) => Math.round(snap(now + n * notch) * 1e6) / 1e6))].filter((v) => Math.abs(v - now) > 1e-9);
}
export const changeSays = (k: Knob, to: Value) => { const show = (v: Value) => ("pick" in k ? k.pick[String(v)] ?? String(v) : typeof v === "number" ? say(v, (k as { unit?: string }).unit ?? "") : v ? "yes" : "no"); return `${k.name}: ${show(k.now)} to ${show(to)}`; };
/** More walls and filling for the printed parts that aren't strong enough: the gentlest cure there is. */
const solidly = (e: Engine, p: Plan, was: Made): Try[] => { const f = firmed(e, p, was); return f ? [{ key: "print", from: 0, to: 1, says: f.did.map((d) => `${d.what}: ${d.pick}`).join(", and "), plan: f.plan }] : []; };
type Try = { key: string; from: Value; to: Value; says: string; plan: Plan; looks?: string };
/** The parts the person asked for: in the words it began with, or added since, which the log remembers. Nobody else may take those off. */
export const wanted = (p: Plan): Extra[] => { const first = said(p.ask).extras, since = p.log.filter((l) => l.what === "Added").map((l) => l.pick); return p.extras.filter((x) => first.includes(x) || since.some((s) => s.includes(partName(p, x)))); };
/** Everything worth trying, one step of each before a second step of any, so a short search still sees every knob. `bold` gives only the changes that alter how it looks. */
function tries(p: Plan, bold = false): Try[] {
  const ks = knobs(p), own = drawn(p, ks), last = (k: Knob) => k.key.split(".").pop(), /* A drone big enough to fly out of sight is flown by its camera, and it mustn't be blind to what's round it. */ sees = p.sort === "aircraft" && ["tube-arms", "big-arms"].includes(String(ks.find((k) => last(k) === "frame")?.now));
  const rows = ks.filter((k) => !k.locked && !SKIP.test(k.key)).map((k) => near(k).filter((v) => may(k, v, own) === (bold ? "last" : "yes") && !(sees && last(k) === "sense" && v === "nothing-extra")).sort((a, b) => Math.abs(Number(a) - Number(k.now)) - Math.abs(Number(b) - Number(k.now)) || 0).map((to): Try => ({ key: k.key, from: k.now, to, says: changeSays(k, to), plan: turn(p, { [k.key]: to }), ...(bold ? { looks: alters(k, to) } : {}) }))), all = bold ? [] : wholes(ks).map((w): Try => ({ key: "whole", from: 1, to: w.by, says: w.says, plan: turn(p, w.set) }));
  // Parts the person asked for stay, whether in their first words or since. Ones that came from the model can go.
  const asked = wanted(p), spare = bold ? [] : p.extras.filter((x) => !asked.includes(x) && !(sees && x === "camera")).map((x): Try => ({ key: `no-${x}`, from: true, to: false, says: `Take off the ${x}`, plan: { ...p, extras: p.extras.filter((y) => y !== x) } }));
  const out: Try[] = [], deep = Math.max(all.length, spare.length, ...rows.map((r) => r.length)); for (let i = 0; i < deep; i++) for (const r of [all, spare, ...rows]) if (r[i]) out.push(r[i]); return out;
}
/** `run` also puts each promising one through the simulator, for faults only running it shows. */
export function fixes(kernel: Kernel, e: Engine, p: Plan, was: { made: Made; checks: Check[] }, o: { most?: number; run?: boolean; solid?: boolean; wall?: number; not?: Set<string>; /** False leaves out changes that alter how it looks, even when nothing else helps. */ bold?: boolean; /** Filled in as it goes. */ tally?: Tally; /** Where an earlier search had to stop. */ from?: number } = {}): Fix[] {
  /* What was worked out from its jobs has nothing to turn. It gets worked out again. And where a whole piece is still missing, no change of size brings it. */ if (p.core || familyOf(p)?.holds || (was.checks.some((c) => c.open) && !was.checks.some((c) => !c.open && (c.state === "stop" || (c.state === "warn" && c.over > 0))))) { if (o.tally) Object.assign(o.tally, { tried: 0, of: 0 }); return []; }
  const t0 = Date.now(), before = measures(was.made), bad = was.checks.filter((c) => !c.open && (c.state === "stop" || (c.state === "warn" && c.over > 0))), start = off(was.checks), best = new Map<string, Fix>(), late = bad.find((c) => c.group === "works")?.at, needRun = o.run ?? late !== undefined, solid = o.solid ?? bad.some((c) => c.group === "strength" && !misfit(c)), /* an overlap or a loose part needs no stress study to look at again */ misfits = bad.some(misfit);
  const time = o.wall ?? (needRun ? 16000 : 9000), trim = trimOf(kernel, e, p, was.made), cures = () => [...best.values()].filter((f) => f.cures).length;
  const judge = (plan: Plan, made: Made, ms: Measure[]): Check[] => [...quick(plan, made, ms), ...unfinished(kernel, plan), ...(solid ? strong(e, made) : misfits ? strong(e, made, "fit") : [...was.checks.filter((c) => c.group === "strength"), ...wired(made)])];
  const tell = (t: Try, list: Check[], ms: Measure[], left: number): Fix => { const cured = bad.filter((c) => { const n = list.find((x) => x.id === c.id); return !n || n.state === "ok"; }), helps = bad.map((c) => list.find((x) => x.id === c.id && x.over < c.over - 0.01)).filter((x) => x !== undefined); return { key: t.key, from: t.from, to: t.to, says: t.says, cures: !list.some((c) => !c.open && (c.state === "stop" || (c.state === "warn" && c.over > 0))), left, plan: t.plan, ...(t.looks ? { looks: t.looks } : {}), costs: sideEffects(before, ms), gives: (t.looks ? `Changes how it looks: ${t.looks}. ` : "") + (cured.length ? `Fixes ${cured.map((c) => c.name.charAt(0).toLowerCase() + c.name.slice(1)).join(" and ")}` : helps.length ? helps.map((x) => x!.says.replace(/\.$/, "")).join(". ") : "Helps a little") }; };
  /** Builds one, checks it, and keeps it if it's better than `from` was. */
  const attempt = (t: Try, from: number) => { const had = best.get(t.key); if (o.not?.has(`${t.key}=${t.to}`) || (needRun && had?.cures)) return; try {
    const made = build(kernel, e, t.plan, trim), ms = measures(made), list = judge(t.plan, made, ms); let left = off(list); if (!needRun && left >= from - 1e-6) return;
    // Run it for longer than the old one lasted, or a fall that comes late looks cured.
    if (needRun) { if (list.some((c) => c.state === "stop" && !bad.some((y) => y.id === c.id))) return; list.push(trial(e, made, { seconds: fromScratch(p) ? watch(made) : Math.max(20, (late ?? 0) + 6), wall: 6000 }).check); left = off(list); if (left >= from - 1e-6) return; }
    const f = tell(t, list, ms, left); if (!had || f.left < had.left - 1e-6) best.set(t.key, f);
  } catch { /* couldn't be built, so not a fix */ } };
  const from = o.from ?? 0, close = [...(solid ? solidly(e, p, was.made) : []), /* What the finding itself says would put it right comes first. */ ...(fromScratch(p) ? bad.flatMap((c) => [...toTry(p, c, kernel)]) : []), ...tries(p)].slice(from); let goes = 0; for (const t of close) { if (spent(t0, time, goes)) break; goes++; attempt(t, start); if (needRun && cures() >= (o.most ?? 4)) break; } if (o.tally) Object.assign(o.tally, { tried: from + goes, of: from + close.length });
  // No single change is enough? Then the two that got nearest are each tried with one more.
  if (!cures()) { const half = [...best.values()].filter((f) => f.left < start * 0.8).sort((a, b) => a.left - b.left).slice(0, 2); for (const [i, h] of half.entries()) for (const t of tries(h.plan)) { if (spent(t0, time * (1.5 + i * 0.5), goes, 18 + i * 6) || cures() >= 3) break; goes++; if (t.key !== h.key) attempt({ key: `${h.key}+${t.key}`, from: h.from, to: `${h.to}+${t.to}`, says: `${h.says}, and ${/^.[a-z ]/.test(t.says) ? t.says.charAt(0).toLowerCase() + t.says.slice(1) : t.says}`, plan: t.plan }, h.left); } }
  // Only when nothing else will do is it allowed to look any different, and then it says so.
  if (!cures() && o.bold !== false) { const t1 = Date.now(); let more = 0; for (const t of tries(p, true)) { if (spent(t1, time * 0.7, more, 6)) break; more++; attempt(t, start); } }
  // A full cure beats a half one, so when there are any, only those are offered.
  const all = [...best.values()].sort((a, b) => Number(b.cures) - Number(a.cures) || Number(!!a.looks) - Number(!!b.looks) || a.left - b.left || a.costs.length - b.costs.length), full = all.filter((f) => f.cures); const pick = (full.length ? full : all).slice(0, o.most ?? 4); if (!trim) return pick;
  // They were built without their screws. Each one on offer is built again with them, and judged on that.
  const sure = pick.flatMap((f): Fix[] => { try { const made = build(kernel, e, f.plan), ms = measures(made), list = judge(f.plan, made, ms), left = off(list); return left < start - 1e-6 || needRun ? [{ ...tell(f, list, ms, needRun ? Math.min(left, f.left) : left), ...(needRun && !f.cures ? { cures: false } : {}) }] : []; } catch { return []; } }), whole = sure.filter((f) => f.cures); return whole.length ? whole : sure;
}
/** "Make it faster": tries every nearby change and keeps those that really move that number without breaking anything else. */
export function nudges(kernel: Kernel, e: Engine, p: Plan, was: { made: Made; checks: Check[] }, goal: { id: string; better: "less" | "more" }, o: { most?: number; wall?: number } = {}): Fix[] {
  if (familyOf(p)?.holds) return []; const t0 = Date.now(), trim = trimOf(kernel, e, p, was.made), before = measures(was.made), now = before.find((m) => m.id === goal.id); if (!now) return []; const start = off(was.checks), sign = goal.better === "more" ? 1 : -1, best = new Map<string, Fix & { gain: number }>();
  // What it looks like is only touched when nothing gentler moves the number, and then it says so.
  let goes = 0; for (const bold of [false, true]) if (!best.size) for (const t of tries(p, bold)) { if (spent(t0, o.wall ?? 9000, goes++)) break; try {
    const made = build(kernel, e, t.plan, trim), ms = measures(made), v = ms.find((m) => m.id === goal.id)?.value; if (v === undefined) continue; const gain = (sign * (v - now.value)) / Math.max(1e-9, Math.abs(now.value)); if (gain < 0.03 || gain <= (best.get(t.key)?.gain ?? 0)) continue;
    const left = off([...quick(t.plan, made, ms), ...strong(e, made, false), ...wired(made)]); if (left > start + 0.02) continue;
    best.set(t.key, { ...t, cures: true, left, gain, gives: `${t.looks ? `Changes how it looks: ${t.looks}. ` : ""}${now.label} ${say(v, now.unit)}, was ${say(now.value, now.unit)}`, costs: sideEffects(before, ms, goal.id) });
  } catch { /* couldn't be built */ } }
  // The biggest gains first, and only those that still do their job when they're run.
  const out: Fix[] = [], t1 = Date.now(); for (const [i, f] of [...best.values()].sort((a, b) => b.gain - a.gain).entries()) { if (out.length >= (o.most ?? 4) || spent(t1, 7000, i, 3)) break; try { if (trial(e, build(kernel, e, f.plan), { seconds: 20, wall: 5000, starts: 2 }).check.state !== "stop") out.push(f); } catch { /* not one to offer */ } }
  return out;
}
/** What else moves when something changes. */
export const sideEffects = (a: Measure[], b: Measure[], not = "") => ["kg", "price", "minutes", "speed", "cruise", "range"].filter((id) => id !== not).flatMap((id) => { const x = a.find((m) => m.id === id), y = b.find((m) => m.id === id); if (!x || !y || Math.abs(y.value - x.value) < Math.abs(x.value) * 0.02) return []; const d = y.value - x.value; return [{ label: x.label, by: `${d > 0 ? "+" : "−"}${say(Math.abs(d), x.unit)}` }]; }).slice(0, 3);
