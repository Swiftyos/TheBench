// What somebody wants more of before the Bench goes looking for better versions: what should improve, what mustn't get worse, and, for whoever sets every number, which settings may move and how far.
import { useMemo, useState } from "react";
import { ranges, type Hold, type Search, type Vary } from "../studio/improve";
import { say, type Measure, type Plan } from "../studio/plan";
import { Card, cap, Fold, low } from "./bits";
import { hands, type Pilot } from "./pilot";

export type Wants = Pick<Search, "vary" | "goals" | "keep">;
/** The usual ones in everyday words. Any other is called what it's called on the card. */
const WORDS: Record<string, string> = { kg: "Lighter", price: "Cheaper", minutes: "Runs longer", speed: "Faster", top: "Faster flat out", cruise: "Cruises faster", range: "Goes further", long: "Shorter", wide: "Narrower", tall: "Lower", lift: "Lifts more", thrust: "Pushes harder", load: "Carries more", payload: "Carries more", stall: "Flies slower safely", watts: "Uses less power", parts: "Fewer parts" };
const LIMITS = ["price", "kg", "long", "wide", "tall"], MOST = 3;
type Ends = { low?: number; high?: number };

export function Better({ plan, ms, who, busy, go, close }: { plan: Plan; ms: Measure[]; who: Pilot; busy: boolean; go: (w: Wants) => void; close: () => void }) {
  const can = useMemo(() => (hands(who, "me") ? ranges(plan) : []), [plan, who]), aims = ms.filter((m) => m.better && m.id !== "motor" && Number.isFinite(m.value));
  const [goals, setGoals] = useState<string[]>([]), [keep, setKeep] = useState<string[]>([]), [vary, setVary] = useState<Record<string, Ends>>({});
  const flip = (l: string[], id: string) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]);
  const limits = ms.filter((m) => LIMITS.includes(m.id) && !goals.includes(m.id) && Number.isFinite(m.value) && m.value > 0), held = limits.filter((m) => keep.includes(m.id)), picked = Object.keys(vary);
  const odd = picked.find((k) => { const { low, high } = vary[k]; return low !== undefined && high !== undefined && !(high > low); });
  const start = () => go({
    ...(goals.length ? { goals: goals.flatMap((id) => { const m = aims.find((x) => x.id === id); return m?.better ? [{ id, better: m.better }] : []; }) } : {}),
    ...(held.length ? { keep: held.map((m): Hold => ({ id: m.id, op: "<=", value: m.value })) } : {}),
    ...(picked.length ? { vary: picked.map((key): Vary => ({ key, ...vary[key] })) } : {}),
  });
  const end = (key: string, at: keyof Ends, t: string) => { const v = t.trim() === "" ? undefined : Number(t); if (v === undefined || Number.isFinite(v)) setVary({ ...vary, [key]: { ...vary[key], [at]: v } }); };
  const tick = (key: string, on: boolean, ends: Ends) => setVary(on ? { ...vary, [key]: ends } : Object.fromEntries(Object.entries(vary).filter(([k]) => k !== key)));
  return <Card title="Better versions" line="The Bench builds up to a few hundred, checks each one, and shows you the best. What it's for stays the same." close={close} label="Better versions">
    <div className="s-want"><h3>What should get better?</h3>
      <div className="s-picks">{aims.map((m) => <button key={m.id} aria-pressed={goals.includes(m.id)} disabled={!goals.includes(m.id) && goals.length >= MOST} onClick={() => setGoals(flip(goals, m.id))}>{WORDS[m.id] ?? `${m.better === "less" ? "Smaller" : "More"} ${low(m.label)}`}</button>)}</div>
      {goals.length === 0 && <p className="u-dim">Pick up to three. With none picked, the Bench picks.</p>}</div>
    {limits.length > 0 && <div className="s-want"><h3>What mustn't go up?</h3>
      <div className="s-picks">{limits.map((m) => <button key={m.id} aria-pressed={keep.includes(m.id)} onClick={() => setKeep(flip(keep, m.id))}>{cap(m.label)}: {say(m.value, m.unit)}</button>)}</div></div>}
    {can.length > 0 && <Fold title={picked.length ? `${picked.length} ${picked.length > 1 ? "settings" : "setting"} may change` : "Which settings may change?"}>
      <p className="u-dim">{picked.length ? "Only these move." : "Tick some to let only those move. With none ticked, the Bench picks."}</p>
      <ul className="s-vary">{can.map((r) => { const on = Object.hasOwn(vary, r.key); return <li key={r.key}>
        <label><input type="checkbox" checked={on} onChange={(x) => tick(r.key, x.target.checked, r.among ? {} : { low: r.low, high: r.high })} /><span>{r.name}</span></label>
        {on && !r.among && <span className="s-ends"><input inputMode="decimal" aria-label={`${r.name}, smallest`} defaultValue={r.low} onChange={(x) => end(r.key, "low", x.target.value)} />to<input inputMode="decimal" aria-label={`${r.name}, biggest`} defaultValue={r.high} onChange={(x) => end(r.key, "high", x.target.value)} />{r.unit}</span>}
      </li>; })}</ul></Fold>}
    {odd && <p className="u-note">{can.find((r) => r.key === odd)?.name}: the first number has to be the smaller one.</p>}
    <button className="u-go" disabled={busy || !!odd} onClick={start}>Look for them</button>
  </Card>;
}
