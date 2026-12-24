// One piece of a design made from scratch: what it's for, four ways to change it, and what it is now. The buttons come before the numbers, because a phone only shows the top of a card.
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Finding } from "../lab/finding";
import { isMaterial } from "../materials";
import { othersFor, piecesOf, unlike } from "../studio/pieces";
import type { Studio } from "../studio/client";
import { isMixed, type Plan } from "../studio/plan";
import type { Check } from "../studio/checks";
import type { Reins } from "../studio/redraw";
import type { Cure, Stuffed } from "../studio/work";
import { are, dims, named, sizeSays, type Dim, type Seen, type Size } from "../things/any/edit";
import { FILL, OF, type Of } from "../things/pieces";
import { about, cap, Card, Fold, low } from "./bits";

const Swatch = lazy(() => import("./Materials").then((m) => ({ default: m.Swatch })));
const tidy = (v: number) => (v >= 20 ? Math.round(v) : Math.round(v * 10) / 10);

/** A size that can be typed over. It goes in when they press Enter or move on, never half typed. */
function Exact({ d, set, busy }: { d: Dim; set: (to: Size) => void; busy?: boolean }) {
  const now = String(tidy(d.mm)), [v, setV] = useState<string | null>(null), done = () => { if (v === null) return; const n = Number(v.replace(",", ".")); setV(null); if (n > 0 && String(n) !== now) set(Object.fromEntries(d.sets.map((k) => [k, n]))); };
  return <div><dt>{d.name}</dt><dd><label className="u-exact"><input inputMode="decimal" aria-label={`${d.name}, in millimetres`} title="Type another size" value={v ?? now} disabled={busy} style={{ width: `${Math.max(2, (v ?? now).length) + 0.6}ch` }} onFocus={(e) => e.target.select()} onChange={(e) => setV(e.target.value.replace(/[^\d.,]/g, "").slice(0, 6))} onBlur={done} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { e.stopPropagation(); setV(null); } }} />mm</label></dd></div>;
}
export type Act = "bigger" | "smaller" | "other" | "out" | Size;
/** `wrong` is what a check found in it, with the one thing that would put it right. One that was drawn has the drawing's own numbers for its size, which are the `rows`. */
export function Piece({ s, act, kg, price, fix, busy, wrong, care, others, close, rows, can, counted, children }: { s: Seen; act: (a: Act) => void; rows?: ReactNode; /** Whether that size can be typed over. */ can?: (d: Dim) => boolean; /** How many there are is said already. */ counted?: boolean; /** Of one of them. */ kg?: number; price?: number; fix?: string; busy?: boolean; wrong?: { says: string; /** Something is being tried. */ looking?: boolean; cure?: [string, () => void] }; /** What to mind about it. */ care?: Finding[]; /** It could be made of something else. */ others: boolean; close: () => void; children?: ReactNode }) {
  const each = s.n > 1 ? " each" : "", made = s.shape !== "bought" && !s.own;
  return <Card title={cap(s.name)} line={s.does ? cap(s.does).replace(/([^.!?])$/, "$1.") : s.own ? "Yours already" : made ? cap(s.of) : "Bought"} close={close} label="One piece" tone={wrong ? "bad" : undefined}>
    {wrong && <p className="u-bad">{wrong.says}</p>}{wrong?.looking && <Looking />}{wrong?.cure && <button className="u-go" disabled={busy} onClick={wrong.cure[1]}>{wrong.cure[0]}</button>}
    <div className="u-four">{!s.drawn && <><button className="b-alt" disabled={busy} onClick={() => act("bigger")}>Bigger</button><button className="b-alt" disabled={busy} onClick={() => act("smaller")}>Smaller</button></>}{others && <button className="b-alt" disabled={busy} onClick={() => act("other")}>Other material</button>}<button className="b-alt" disabled={busy} onClick={() => act("out")}>Take it out</button></div>
    {rows}
    <dl className="u-nums">{dims(s.shape, s.size).map((d) => (can && !can(d) ? <div key={d.name}><dt>{d.name}</dt><dd>{tidy(d.mm)} mm</dd></div> : <Exact key={d.name} d={d} set={act} busy={busy} />))}{s.drawn && s.n > 1 && !counted && <div><dt>How many</dt><dd>{s.n}</dd></div>}{kg !== undefined && kg > 0 && <div><dt>Weighs</dt><dd>{about(kg, "kg")}{each}</dd></div>}{price !== undefined && !(price <= 0) && <div><dt>{made ? "Material" : "About"}</dt><dd>{Number.isNaN(price) ? "…" : <>{about(price, "$")}{each}</>}</dd></div>}</dl>
    {s.mixed && <p className="u-dim">They aren't all one size. These are the biggest one's.</p>}
    {fix && <dl className="u-nums one"><div><dt>How it goes on</dt><dd className="says">{cap(fix)}</dd></div></dl>}
    {care && care.length > 0 && <Care l={care} />}
    {children}</Card>;
}
/** What to take care of while it's made or used. The first is always in sight. */
type Mind = Pick<Finding, "id" | "name" | "says">;
export const Care = ({ l }: { l: Mind[] }) => { const row = (f: Mind) => <p className="u-care" key={f.id}><strong>{f.name}</strong>{f.says}</p>; return <>{row(l[0])}{l.length > 1 && <Fold title={`${l.length - 1} more to mind`}>{l.slice(1).map(row)}</Fold>}</>; };
export const Looking = () => <p className="u-run"><i />Looking for a way to put it right…</p>;
/** One change that puts a fault right, built and checked by a worker while the card is being read. Undefined while it's looking, null when nothing small does it. */
export function useCure(studio: Studio, plan: Plan | null, checks: Check[], id?: string): Cure | null | undefined {
  const had = useRef(new WeakMap<Plan, Map<string, Cure | null>>()), [, again] = useState(0);
  useEffect(() => { if (!plan || !id || had.current.get(plan)?.has(id)) return; const c = new AbortController(), keep = (x: Cure | null) => { if (c.signal.aborted) return; const m = had.current.get(plan) ?? new Map<string, Cure | null>(); m.set(id, x); had.current.set(plan, m); again((n) => n + 1); }; void studio.run<{ cures: Cure[] }, { do: "cure"; plan: Plan; checks: Check[]; id: string }>({ do: "cure", plan, checks, id }, { signal: c.signal }).then((r) => keep(r.cures[0] ?? null), () => keep(null)); return () => c.abort(); }, [plan, id, studio]); // eslint-disable-line
  return plan && id ? had.current.get(plan)?.get(id) : undefined;
}
/** Which numbers in the drawing change which of its pieces. A worker finds out, and what was known about the last version stands in until it has. */
export function useReins(studio: Studio, plan: Plan | null): Reins | undefined {
  const key = useMemo(() => (plan?.made?.draw ? JSON.stringify([plan.made.draw.prog, plan.made.draw.set, plan.tune]) : ""), [plan?.made, plan?.tune]), had = useRef<{ key: string; r: Reins } | null>(null), [, again] = useState(0); // eslint-disable-line
  useEffect(() => { if (!plan || !key || had.current?.key === key) return; const c = new AbortController(); void studio.run<{ reins: Reins | null }, { do: "reins"; plan: Plan }>({ do: "reins", plan }, { signal: c.signal }).then(({ reins }) => { if (c.signal.aborted || !reins) return; had.current = { key, r: reins }; again((n) => n + 1); }, () => undefined); return () => c.abort(); }, [key, studio]); // eslint-disable-line
  return key ? had.current?.r : undefined;
}
/** What's wrong with a drawing comes with the name of the piece it's about and nothing else, so here it's tied to the piece itself. The general check says the same about a loose one in other words, and once is enough. */
export function tied(l: Check[], plan: Plan | null): Check[] {
  /* A dough or a paint isn't a part, isn't put together and doesn't run, so checks about those say nothing about it. */ if (plan && isMixed(plan)) return l.filter((c) => !/^(?:same|bits|works)(?:-|$)/.test(c.id));
  if (!plan || !l.some((c) => /^drawn-/.test(c.id) && !c.finding)) return l; const all = [...piecesOf(plan).values()].sort((a, b) => b.name.length - a.name.length), lost = new Set<string>();
  const out = l.map((c): Check => { const t = c.says.toLowerCase(), s = /^drawn-/.test(c.id) && !c.finding ? all.find((x) => t.startsWith(`the ${x.name.toLowerCase()} `)) : undefined, far = Number(/\babout ([\d.]+) mm from/.exec(t)?.[1] ?? 1); if (!s) return c; lost.add(s.id); return { ...c, finding: { id: c.id, name: "In the drawing", piece: s.id, value: far, limit: 0.5, unit: "mm", better: "less", ok: false, margin: 0.5 / far, says: c.says, how: "Where each piece is in the drawing, and what it touches there" } }; });
  return out.filter((c) => !(/^hold-/.test(c.id) && c.finding?.piece && lost.has(c.finding.piece)));
}
/** The one thing found wrong with this piece that matters most, if anything was. */
export const wrongWith = (l: Finding[], id: string): Finding | undefined => l.filter((f) => !f.ok && !f.advice && f.piece === id).sort((a, b) => a.margin - b.margin)[0];

const by = (v: number, unit: "kg" | "$", more: string, less: string) => (Math.abs(v) < (unit === "kg" ? 0.0005 : 0.005) ? "" : `${about(Math.abs(v), unit)} ${v > 0 ? more : less}`);
/** What else a piece could be made of. Each one is really built, with everything round it sized to suit, to see what the whole thing comes to. */
export function Stuffs({ plan, id, s, studio, pick, close, library }: { plan: Plan; id: string; s: Seen; studio: Studio; pick: (of: Of) => void; close: () => void; library?: (id: string) => void }) {
  const [l, setL] = useState<Partial<Record<Of, Stuffed>>>({}), [done, setDone] = useState(false), all = othersFor(plan, id), mat = OF[s.of as keyof typeof OF];
  useEffect(() => { const c = new AbortController(); setL({}); setDone(false); void studio.run<{ stuffs: Stuffed[] }, { do: "stuffs"; plan: Plan; piece: string }>({ do: "stuffs", plan, piece: id }, { signal: c.signal, on: (x) => setL((had) => ({ ...had, [x.it.of]: x.it })) }).then(() => setDone(true), () => !c.signal.aborted && setDone(true)); return () => c.abort(); }, [plan, id, studio]);
  // Once every one has been tried, those that can't be built are left off. What would do the same job comes first, and the rest wait under a fold, each with what's different about it.
  const left = all.filter((o) => !done || l[o]), odd = (o: Of) => (o === all[0] ? undefined : unlike(s.of, o)), near = left.filter((o) => !odd(o)), far = left.filter((o) => odd(o));
  const list = (some: Of[]) => <div className="u-stuffs">{some.map((o) => { const x = l[o], m = OF[o as keyof typeof OF], says = x && [by(x.kg, "kg", "heavier", "lighter"), by(x.price, "$", "more", "less")].filter(Boolean); return <button key={o} onClick={() => pick(o)}><span className="pic">{m && isMaterial(m) ? <Suspense fallback={null}><Swatch id={m} w={56} h={56} /></Suspense> : <i style={{ background: FILL[o]?.color ?? "#8a8a84" }} />}</span><span><strong>{cap(o)}</strong><small>{says ? says.join(", ") || "Comes to the same" : "Working it out…"}</small>{x?.size && <small>{x.size}</small>}{odd(o) && <small>{odd(o)}</small>}</span></button>; })}</div>;
  return <Card title={`What should ${are(s) === "are" ? "they" : "it"} be made of?`} line={`${cap(named(s))} ${are(s)} ${s.of} now, ${sizeSays(s.shape, s.size)}${s.n > 1 ? " each" : ""}. What it would come to instead:`} close={close} label="Other material">{list(near)}{far.length > 0 && <Fold title={`${far.length} that would behave quite differently`} open={!near.length}>{list(far)}</Fold>}{done && !all.some((o) => l[o]) && <p className="u-dim">Nothing else holds together there.</p>}{library && mat && isMaterial(mat) && <button className="u-quiet" onClick={() => library(mat)}>Read about {s.of}</button>}</Card>;
}
/** Every piece of it, biggest first, each with a way in. The ones left out of a drawing come last, and pressing one puts it back. */
export const Pieces = ({ all, color, pick, left = [], back }: { all: Seen[]; color: (id: string) => string | undefined; pick: (id: string) => void; left?: { id: string; name: string }[]; back?: (id: string) => void }) => <div className="u-through u-all">{all.map((s) => <button key={s.id} onClick={() => pick(s.id)}><i style={{ background: color(s.id) ?? "transparent" }} /><strong>{cap(s.name)}{s.n > 1 ? `, ${s.n} of them` : ""}</strong><span>{sizeSays(s.shape, s.size)}</span></button>)}{left.map((s) => <button key={s.id} className="left" onClick={() => back?.(s.id)}><i /><strong>{cap(s.name)}</strong><span>Left out. Put it back</span></button>)}</div>;

/** What the decision is called in the log, which is how anybody can tell it's been made. */
export const LOAD = "The most it has to hold";
/** What people put, hang or load things on, by the last word of what it is. A lamp or a sign holds nothing but itself. */
const TAKES = /(?:\b|[a-z])(?:stand|rack|hook|hanger|rail|peg|shel(?:f|ves|ving)|bookcase|tray|basket|crate|chest|trunk|trolley|cart|wagon|barrow|bracket|mount|platform|pallet|dolly|organi[sz]er|caddy|planter|easel|tripod|carrier|sling|bridge|ramp|swing|hammock|hoist|crane|winch|holder|table|desk|bench|stool|chair|seat|bed|ladder|steps|frame|trestle|raft|sled)e?s?$/;
/** Nobody has said what weighs on it, or the Bench had to guess. What stands on a desk holds next to nothing, so that isn't worth a question; what hangs on a wall is, however small. */
export const asksLoad = (p: Plan) => { const i = p.made; if (!i || p.log.some((x) => x.who === "you" && x.what === LOAD)) return false; if (i.bears) return !!i.bears.guess && p.tune.load === undefined; return TAKES.test(i.thing.toLowerCase().split(/\b(?:with|for|in|of|on|made|that|which|to|from)\b/)[0].trim()) && (Math.max(...i.W) >= 300 || i.where === "wall" || i.where === "hung"); };
const LOADS: [string, number][] = [["a few small things", 2], ["books or tools", 20], ["a child", 50], ["a person", 120]];
/** One question, with the usual answer filled in. */
export function Load({ bears, set, close }: { bears?: { kg: number; says: string }; set: (kg: number, says: string) => void; close: () => void }) {
  const usual: [string, number] = bears ? [bears.says, bears.kg] : LOADS[0], [says, setSays] = useState(usual[0]), [v, setV] = useState(String(usual[1])), n = Number(v.replace(",", ".")), list = [usual, ...LOADS.filter(([t, kg]) => t !== usual[0] && kg !== usual[1])];
  return <Card title="What's the most it has to hold?" line={bears ? `The Bench took ${bears.kg} kg: ${bears.says}. Everything that carries weight is sized for this.` : "Everything that carries weight is sized for this."} close={close} label="What it has to hold">
    <div className="u-loads">{list.map(([t, kg]) => <button key={t} className="b-alt" aria-pressed={says === t} onClick={() => { setSays(t); setV(String(kg)); }}>{cap(t)}<small>{kg} kg</small></button>)}<button className="b-alt" onClick={() => set(0, "")}>Nothing<small>nobody leans on it either</small></button></div>
    <label className="u-kilos">Or say how much<span><input inputMode="decimal" value={v} aria-label="Kilograms" onFocus={(e) => e.target.select()} onChange={(e) => { setV(e.target.value.replace(/[^\d.,]/g, "").slice(0, 6)); setSays("what you said it holds"); }} onKeyDown={(e) => { if (e.key === "Enter" && n > 0) set(n, says); }} />kg</span></label>
    <button className="u-go" disabled={!(n > 0)} onClick={() => set(n, says)}>{`Make it hold ${n > 0 ? `${v.replace(",", ".")} kg` : "that"}`}</button></Card>;
}
