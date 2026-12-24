// The material library. Find one, and it says whether it's strong enough, where to get it and what it takes to work it.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import type { Built } from "../machine/model";
import type { Process } from "../machine/stuff";
import { HAZARDS, KINDS, MATERIALS, PROPS, RULES, TOOLS, WAYS, dollars, find, groups, isMaterial, priced, rows, shelf, source, sourcesOf, type GroupId, type HazardId, type Material, type MaterialId, type Num, type Prop, type Size, type SourceId, type ToolId, type Way } from "../materials";
import { holes, inFew, type Table } from "../materials/holes";
import { needsFor, type NeedTool, type Step, type Stock } from "../materials/needs";
import { droop, fits, sample } from "../materials/pick";
import { swatch } from "../materials/swatch";
import { byHand, canMake, flip, loadTools, storeTools, takes, toolCost } from "../materials/workshop";
import { cap, Fold } from "./bits";
import "./materials.css";

// ---- small things ----
/** One queue for every swatch on the page, a few milliseconds a frame, so a long list never stutters. */
const jobs: (() => boolean)[] = []; let going = false;
const turn = () => { const t = performance.now(); while (jobs.length && performance.now() - t < 9) if (jobs[0]()) jobs.shift(); if (jobs.length) requestAnimationFrame(turn); else going = false; };
const queue = (job: () => boolean) => { jobs.push(job); if (!going) { going = true; requestAnimationFrame(turn); } return () => { const i = jobs.indexOf(job); if (i >= 0) jobs.splice(i, 1); }; };
/** What it looks like close up. Painted when it comes into view. */
export function Swatch({ id, w = 64, h = 64, closer = 0.6 }: { id: MaterialId; w?: number; h?: number; closer?: number }) {
  const box = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = box.current, g = c?.getContext("2d"); if (!c || !g) return; let j = 0, stop = () => {}; const see = new IntersectionObserver((l) => { if (!l.some((x) => x.isIntersecting)) return; see.disconnect(); stop = queue(() => { const to = Math.min(h, j + 8); g.putImageData(new ImageData(swatch(id, w, h, closer, j, to), w, to - j), 0, j); j = to; return j >= h; }); }, { rootMargin: "160px" }); see.observe(c); return () => { see.disconnect(); stop(); }; }, [id, w, h, closer]);
  return <canvas ref={box} width={w} height={h} aria-hidden="true" style={{ background: MATERIALS[id].color }} />;
}
/** The tools they own, the same everywhere on the page and kept in this browser. */
let mine: ToolId[] | null = null; const ears = new Set<() => void>(), own = () => (mine ??= loadTools(localStorage)), hear = (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; };
export const useTools = (): [ToolId[], (to: ToolId[]) => void] => [useSyncExternalStore(hear, own), (to) => { mine = to; storeTools(to, localStorage); ears.forEach((f) => f()); }];

const three = (v: number) => { const a = Math.abs(v); return a >= 100 ? Number(v.toPrecision(2)).toLocaleString("en-GB") : a >= 10 ? String(Math.round(v)) : a >= 1 ? String(Math.round(v * 10) / 10) : String(Number(v.toPrecision(2))); };
const kilos = (v: number) => (v >= 1000 ? (v < 1050 ? "1 tonne" : `${three(v / 1000)} tonnes`) : v >= 0.995 ? `${three(v)} kg` : v <= 0 ? "nothing" : `${Math.max(1, Math.round(v * 1000))} g`), usd = (v: number) => (v >= 10 ? `$${Math.round(v).toLocaleString("en-GB")}` : `$${v.toFixed(2)}`), exact = (v: number) => (Math.abs(v) >= 1000 ? v.toLocaleString("en-GB") : String(v)), /** Rubber and cloth are too soft for gigapascals: nobody should have to count noughts. */ gpa = (v: number) => (v >= 0.1 ? `${exact(v)} GPa` : v >= 0.0001 ? `${Number((v * 1e3).toPrecision(4))} MPa` : `${Number((v * 1e6).toPrecision(4))} kPa`);
const stop = (t: string) => t.trim().replace(/([^.!?])$/, "$1."), when = (m?: string) => (m ? new Date(`${m}-15`).toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : ""), YES = { yes: "Yes", treated: "Once it's treated", short: "Not for long", no: "No", care: "With care" } as const;
/** "a strip 50 mm wide" as a label: "50 mm strip". */
const brief = (piece: string) => piece.replace(/^an? /, "").replace(/^strip (\d+ mm) wide$/, "$1 strip").replace(/^(bar|pad) (\d+ mm) square$/, "$2 $1").replace(/^100 mm of it on edge$/, "100 mm on edge"), BAR = "a bar 10 mm square";

/** The pages one entry leans on, numbered in the order they're listed at the bottom. */
type Refs = Map<SourceId, number>;
const Ref = ({ id, refs }: { id: SourceId | ""; refs: Refs }) => { const s = source(id), n = id ? refs.get(id) : undefined; return s && n ? <a className="m-ref" href={s.url} target="_blank" rel="noreferrer" title={s.title}>{n}</a> : null; };
/** Our own text, with each {page} in it turned into a small numbered link. */
const Says = ({ text, refs }: { text: string; refs: Refs }) => <>{text.split(/(\{\w+\})/).map((t, i) => { const id = /^\{(\w+)\}$/.exec(t)?.[1] as SourceId | undefined; return id ? <Ref key={i} id={id} refs={refs} /> : t; })}</>;

// ---- the list ----
type Row = { m: Material; line: string };
const LOADS = [10, 50, 200, 1000];
function Line({ r, on, act, mark }: { r: Row; on: boolean; act: () => void; mark?: boolean }) {
  const s = sample(r.m); return <button className="m-row" aria-current={on || undefined} aria-pressed={mark} onClick={act}><Swatch id={r.m.id} /><span><strong>{r.m.name}</strong><small>{r.line}</small></span><b>{s.kg === null ? "" : kilos(s.kg)}{s.piece !== BAR && s.kg !== null && <small>{brief(s.piece)}</small>}</b></button>;
}
/** Up and down go through the list, as they would in any other. */
const arrows = (x: KeyboardEvent<HTMLElement>) => { if (x.key !== "ArrowDown" && x.key !== "ArrowUp") return; const l = [...x.currentTarget.querySelectorAll<HTMLElement>(".m-row,.m-kind>button")], i = l.indexOf(document.activeElement as HTMLElement); if (i < 0) return; x.preventDefault(); l[i + (x.key === "ArrowDown" ? 1 : -1)]?.focus(); };

// ---- one material ----
/** What slowly stretches under a load, so what it may hold for a day and for years are far apart. */
const creeps = (m: Material) => m.in === "print" || m.in === "plastic";
/** The four numbers people need, as things you could try on a bench. */
function Four({ m }: { m: Material }) {
  const s = sample(m), always = sample(m, true).kg, d = droop(m), w = m.num.weight?.[0], cell = (name: string, big: string, small: ReactNode) => <div key={name}><dt>{name}</dt><dd>{big}<small>{small}</small></dd></div>;
  return <dl className="m-four">{[
    s.kg === null ? cell("Holds", "No figure", "Nobody prints its strength, so hang nothing on it") : cell(s.squeezed ? "Carries" : "Holds", kilos(s.kg), <>{s.squeezed ? "standing on" : "hung from"} {s.piece}{m.in === "print" && s.piece === BAR ? ", printed solid" : ""}. {m.across && s.piece === BAR ? `${cap(kilos(s.kg * m.across))} if it was printed standing up. ` : ""}{always === null ? "" : always <= 0 ? "Never leave a load on it" : always < s.kg * 0.97 ? `${cap(kilos(always))} if it never comes off${m.rule === "plaprint" ? " and the room stays cool" : creeps(m) ? ", because plastic slowly stretches" : ""}` : "It may stay there for good"}</>),
    d !== null ? cell("Bends", d > 40 ? "It flops" : `${three(d)} mm`, "at the end of 100 mm of that bar with 1 kg on it") : w ? cell("Cloth weight", `${exact(w[0])} g/m²`, "how shops sell it") : m.cost ? cell("Costs", usd(m.cost[0]), "a kilo, from one shop") : null,
    m.hot ? cell("Good to", `${exact(m.hot[0])} °C`, "while it's doing its job") : cell("Good to", "No figure", "nobody prints a limit"),
    cell("Weighs", kilos(m.rho[0] / 1000), "a litre. Water is 1 kg"),
  ]}</dl>;
}
const NAMES: [keyof Pick<Material, "uk" | "eu" | "us">, string][] = [["uk", "In the UK"], ["eu", "In Europe"], ["us", "In the US"]];
function Shops({ m }: { m: Material }) {
  const list = [...m.sizes].sort((a, b) => Number(b.price !== undefined) - Number(a.price !== undefined)), row = (s: Size, i: number) => { const p = source(s.from); return <li key={i}><strong>{cap(s.form)}</strong><span>{s.size}</span>{s.price !== undefined && <b>{usd(dollars(s.price, s.cur ?? "GBP", s.noTax))}</b>}<small>{s.buys && s.price !== undefined ? `${cap(stop(s.buys))} ` : ""}{p ? <a href={p.url} target="_blank" rel="noreferrer">{s.shop ?? "See the page"}</a> : s.shop}{s.price !== undefined && s.cur !== "USD" ? `, ${priced(s)}` : ""}{s.month ? `, ${when(s.month)}` : ""}</small></li>; };
  return <section className="m-get"><h2>Where to get it</h2><ul className="m-shops">{list.slice(0, 2).map(row)}</ul>{list.some((s) => s.price !== undefined && s.cur !== "USD") && <small className="m-rate">Dollars at the rates of 22 December 2026, with tax.</small>}{list.length > 2 && <Fold title={`${list.length - 2} more ${list.length === 3 ? "size" : "sizes"}`}><ul className="m-shops">{list.slice(2).map(row)}</ul></Fold>}<Fold title="What to ask for"><dl className="m-pairs">{NAMES.map(([k, t]) => m[k] && <div key={k}><dt>{t}</dt><dd>{cap(m[k]!)}</dd></div>)}<div><dt>The grade here</dt><dd>{stop(m.grade)} {m.standard && stop(m.standard)}</dd></div></dl></Fold></section>;
}
const Kit = ({ ids, tools }: { ids: readonly ToolId[]; tools: readonly ToolId[] }) => <ul className="m-kit">{ids.map((t) => <li key={t} className={tools.includes(t) ? "have" : ""}>{TOOLS[t].name}<small>{tools.includes(t) ? "you have one" : usd(toolCost(t))}</small></li>)}</ul>;
/** Their hand tool does it too, so the machine's speeds aren't for them. */
const slow = (hand: string) => `A ${hand.toLowerCase()} does it too, only slower. The speeds are for the machine.`;
const SMALL_WAYS = new Set(["glue", "screw", "rivet", "sand", "paint", "end", "tip", "anneal", "harden", "wash", "iron"]);
function Work({ m, tools, shed, refs }: { m: Material; tools: readonly ToolId[]; shed: () => void; refs: Refs }) {
  /* Few people have a lathe, but anybody can saw a bar to length. */ const best = canMake(m.id, m.how, tools), cut = m.how === "turn" && best.can === "send" ? canMake(m.id, "saw", tools) : null, can = cut?.can === "yes" ? { ...cut, why: `${cut.why} For turning, ${best.why[0].toLowerCase()}${best.why.slice(1)}` } : best, scored = m.ways.map((w) => ({ w, t: takes(w, tools) })), order = (x: { w: Way; t: { cost: number } }) => (x.w === can.way ? -9 : 0) + (SMALL_WAYS.has(x.w.way) ? 4 : 0) + (x.w.way === "tip" ? 4 : 0) + (x.w.away || x.w.way === "order" ? 3 : 0) + (x.t.cost ? 1 : 0), list = scored.sort((a, b) => order(a) - order(b)), kinds = new Map<string, typeof list>();
  for (const x of list) { const name = cap(x.w.name ?? WAYS[x.w.way]); kinds.set(name, [...(kinds.get(name) ?? []), x]); }
  return <section className="m-work"><h2>How to work it</h2><p className="m-can">{can.why} <button className="u-quiet" onClick={shed}>Your tools</button></p>{[...kinds].map(([name, l], i) => <details className="m-way" key={m.id + name} open={i === 0}><summary>{name}<small>{l[0].w.away || l[0].w.way === "order" ? "send it out" : l[0].t.get.length ? `needs ${usd(l[0].t.cost)} of tools` : ""}</small></summary>{l.map(({ w, t }, j) => { const hand = byHand(w, [...t.with, ...t.get]); return <div key={j}>
    <p>{stop(w.with)}{hand && ` ${slow(TOOLS[hand].name)}`} {[w.from, ...(w.also ?? [])].map((s, k) => <Ref key={k} id={s} refs={refs} />)}</p>{[...t.with, ...t.get].length > 0 && (j === 0 || String([...t.with, ...t.get]) !== String([...l[0].t.with, ...l[0].t.get])) && <Kit ids={[...t.with, ...t.get]} tools={tools} />}
    <dl className="m-pairs">{Object.entries(w.set ?? {}).map(([k, v]) => <div key={k}><dt>{cap(k.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase())}</dt><dd>{v}</dd></div>)}{w.exact && <div><dt>How exact</dt><dd>{cap(w.exact)}</dd></div>}{w.small && <div><dt>Smallest</dt><dd>{cap(w.small)}</dd></div>}{w.bend && <div><dt>Tightest bend</dt><dd>{cap(w.bend)}</dd></div>}{w.wrong && <div className="bad"><dt>Goes wrong</dt><dd>{stop(w.wrong)}</dd></div>}</dl></div>; })}</details>)}</section>;
}
const Bullets = ({ list, refs }: { list: readonly string[]; refs: Refs }) => <ul className="u-list">{list.map((t) => <li key={t}><Says text={stop(t)} refs={refs} /></li>)}</ul>;
/** Pilot holes, drills, bolts, rivets: the printed tables that go with it. One row reads better as a short list. */
const Holes = ({ list, refs }: { list: readonly Table[]; refs: Refs }) => <>{list.map((t) => { const links = (l: readonly SourceId[]) => l.map((s) => <Ref key={s} id={s} refs={refs} />); return <div key={t.id} className="m-holes">{list.length > 1 && <h3>{t.name}</h3>}{t.says && <p>{t.says}</p>}
  {t.rows.length === 1 ? <dl className="m-pairs">{t.head.map((h, i) => t.rows[0].cells[i] && <div key={h}><dt>{h}</dt><dd>{t.rows[0].cells[i]} {i === 0 && links(t.rows[0].from)}</dd></div>)}</dl> : <div className="scroll"><table className="b-table"><thead><tr>{t.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{t.rows.map((r) => <tr key={r.cells[0]}>{r.cells.map((c, i) => (i ? <td key={i}>{c}</td> : <th key={i} scope="row">{c} {links(r.from)}</th>))}</tr>)}</tbody></table></div>}
  {(t.tip || t.from.length > 0) && <p className="fine">{t.tip} {links(t.from)}</p>}</div>; })}</>;
function Danger({ m, refs }: { m: Material; refs: Refs }) {
  if (!m.hazards.length && !m.danger.length && !m.never.length) return <section className="m-safe"><h2>Staying safe</h2><p>Nothing special. Mind your fingers.</p></section>;
  return <section className="m-safe"><h2>Staying safe</h2>{m.never.length > 0 && <ul className="m-never">{m.never.map((t) => <li key={t}><Says text={stop(t)} refs={refs} /></li>)}</ul>}{m.danger.length > 0 && <Bullets list={m.danger} refs={refs} />}
    {m.hazards.map((h) => { const z = HAZARDS[h]; return <Fold key={h} title={z.name}><p>{z.harm} {z.from.map((s) => <Ref key={s} id={s} refs={refs} />)}</p><dl className="m-pairs"><div><dt>Do</dt><dd>{z.do}</dd></div><div><dt>Wear</dt><dd>{z.wear}</dd></div><div className="bad"><dt>Never</dt><dd>{z.never}</dd></div></dl></Fold>; })}
    {m.urgent && m.urgent.length > 0 && <Fold title="If it goes wrong"><ul className="u-list">{m.urgent.map(([t, s]) => <li key={t}>{stop(t)} <Ref id={s} refs={refs} /></li>)}</ul></Fold>}</section>;
}
/** A plank on two supports. The one sum people do before they trust a shelf. */
function Hold({ m }: { m: Material }) {
  const thick = m.sizes.flatMap((s) => s.t ?? []), start = [...thick].sort((a, b) => Math.abs(a - 18) - Math.abs(b - 18))[0] ?? 18, [v, set] = useState({ span: 800, deep: 200, thick: start, kg: 20 }), r = shelf(m, { ...v, always: true }), field = (k: keyof typeof v, name: string, unit: string) => <label key={k}>{name}<span><input type="number" inputMode="decimal" min={1} value={v[k] || ""} onChange={(x) => set({ ...v, [k]: Math.max(0, Number(x.target.value)) })} />{unit}</span></label>;
  const ready = v.span > 0 && v.deep > 0 && v.thick > 0, used = r.used ?? Infinity, sag = r.sag ?? 0, seen = v.span / 300;
  return <><p>A plank resting on both ends, with the load spread along it and left there.</p><div className="m-sum">{field("span", "Between the ends", "mm")}{field("deep", "Front to back", "mm")}{field("thick", "Thick", "mm")}{field("kg", "Load", "kg")}</div>
    {ready && <p className={used > 1 ? "u-note" : "m-ans"} role="status">{used > 1 ? <span>No. That's {used === Infinity ? "more than it may ever carry for good" : `${three(used)} times what it may carry for good`}. Make it thicker, or shorten it.</span> : <><strong>Yes.</strong> It uses {Math.max(1, Math.round(used * 100))}% of what it may carry, and sags {three(sag)} mm on the first day{sag > seen ? `. You'd see that: it looks flat up to about ${three(seen)} mm` : ""}.{m.in === "timber" || m.in === "board" || m.in === "plastic" || m.in === "print" ? " It sags more over the months." : ""}</>}</p>}</>;
}
const isBar = (m: Material) => m.limit.day !== null && !!m.e && sample(m).piece === BAR && m.in !== "print" && !["wax", "cloth", "leather"].includes(m.in);
function Numbers({ m, refs }: { m: Material; refs: Refs }) {
  const list = (Object.keys(PROPS) as Prop[]).flatMap((p) => rows(m, p).map((r, i) => ({ p, r, i }))), lim = m.limit, extra = (p: Prop, r: Num) => (r[4] === undefined || r[4] === "far" ? "" : p === "strip" ? `, ${r[4]} mm wide` : p === "breaks" ? `, ${r[4]} mm thick` : p === "tires" ? `, ${Number(r[4]).toLocaleString("en-GB")} times` : `, ${r[4]}`);
  return <>{lim.day !== null && <p>The Bench lets it carry {three(lim.day)} MPa when the load comes and goes{lim.long !== null && `, and ${lim.long <= 0 ? "nothing" : `${three(lim.long)} MPa`} when it never comes off`}. For something that hardly ever happens, such as a jam, it allows a third more. {!(m.day && m.long) && <>{RULES[m.rule].says} {RULES[m.rule].from.map((s) => <Ref key={s} id={s} refs={refs} />)} </>}{([["Comes and goes", m.day], ["Never comes off", m.long]] as const).map(([t, n]) => n && <span key={t}>{t}: {stop(n[3] ?? "")} <Ref id={n[2]} refs={refs} /> </span>)}{m.heated && <span>{three(m.heated[0])} MPa {stop(m.heated[3] ?? "")} <Ref id={m.heated[2]} refs={refs} /></span>}</p>}
    <div className="scroll"><table className="b-table m-num"><tbody>{list.map(({ p, r, i }) => <tr key={`${p}${i}`} className={i ? "" : "first"}><th scope="row" title={PROPS[p][2]}>{i ? "" : PROPS[p][0]}</th><td>{PROPS[p][1] === "GPa" ? gpa(r[0]) : `${exact(r[0])} ${PROPS[p][1]}`}</td><td>{cap(`${r[3] ?? ""}${extra(p, r)}`.replace(/^, /, ""))}{r[4] === "far" && <em> Differs by more than a tenth.</em>}<small>{KINDS[r[1]]} <Ref id={r[2]} refs={refs} /></small></td></tr>)}</tbody></table></div>
    {m.gaps.length > 0 && <p>Nobody we could find prints these: {m.gaps.map((g) => PROPS[g][0].toLowerCase()).join(", ")}.</p>}</>;
}
export function One({ m, tools, shed, versus, back }: { m: Material; tools: readonly ToolId[]; shed: () => void; versus: () => void; back: () => void }) {
  const sizes = useMemo(() => holes(m), [m]), list = useMemo(() => [...new Set([...sourcesOf(m), ...sizes.flatMap((t) => [...t.rows.flatMap((r) => r.from), ...t.from])])], [m, sizes]), refs = useMemo<Refs>(() => new Map(list.map((s, i) => [s, i + 1])), [list]), box = useRef<HTMLElement>(null);
  useEffect(() => { box.current?.scrollTo(0, 0); }, [m]);
  return <article className="m-one" ref={box} tabIndex={-1} aria-label={m.name}><button className="u-quiet m-back" onClick={back}>‹ All materials</button>
    <div className="m-band"><Swatch id={m.id} w={860} h={150} closer={1.35} /></div>
    <header><div><h1>{m.name}</h1><p>{m.what}</p></div><button className="b-alt" onClick={versus}>Compare</button></header>
    <Four m={m} />
    <dl className="m-pairs m-fit"><div><dt>Outdoors</dt><dd><strong>{YES[m.outdoors[0]]}.</strong> <Says text={stop(m.outdoors[1])} refs={refs} /></dd></div><div><dt>With food</dt><dd><strong>{YES[m.food[0]]}.</strong> <Says text={stop(m.food[1])} refs={refs} /></dd></div>{m.frays && <div><dt>Cut edges</dt><dd><strong>{{ yes: "They fray", little: "They hardly fray", no: "They don't fray" }[m.frays[0]]}.</strong> {stop(m.frays[1])} <Ref id={m.frays[2]} refs={refs} /></dd></div>}</dl>
    <div className="m-two"><div><Work m={m} tools={tools} shed={shed} refs={refs} />{(m.joins.length > 0 || m.wont.length > 0) && <section className="m-join"><h2>What holds it together</h2><Bullets list={m.joins} refs={refs} />{sizes.length > 0 && <Fold title={inFew(sizes)}><Holes list={sizes} refs={refs} /></Fold>}{m.wont.length > 0 && <Fold title="What doesn't work"><Bullets list={m.wont} refs={refs} /></Fold>}{m.finish.length > 0 && <Fold title="Finishing it"><Bullets list={m.finish} refs={refs} /></Fold>}</section>}</div>
      <div><Shops m={m} />{isBar(m) && <section className="m-try"><h2>Would it do for a shelf?</h2><Hold key={m.id} m={m} /></section>}<Danger m={m} refs={refs} /></div></div>
    <Fold title="Every number, and where it came from"><Numbers m={m} refs={refs} /></Fold>
    {m.small && <Fold title="Small print"><p><Says text={m.small} refs={refs} /></p></Fold>}
    <Fold title={`${list.length} pages this came from`}><p>The small numbers on this page point here. A line with no small number is workshop practice or our own advice.</p><ol className="m-pages">{list.map((s) => <li key={s}><a href={source(s)!.url} target="_blank" rel="noreferrer">{source(s)!.title}</a></li>)}</ol></Fold>
  </article>;
}

// ---- side by side ----
/** Things near enough to it to be worth weighing up: the same sort of thing first, then what else would do the same job. */
export function rivals(m: Material, tools: readonly ToolId[], most = 4): Material[] { const l = fits({ ...(m.limit.day !== null ? { load: m.limit.day * 0.4 } : {}), ...(m.clear ? { clear: true } : {}), tools }).filter((f) => f.id !== m.id).map((f) => f.m), near = l.filter((x) => x.in === m.in), far = l.filter((x) => x.in !== m.in); return [...near.slice(0, 2), ...far.slice(0, 1), ...near.slice(2), ...far.slice(1)].slice(0, most); }
type Cell = { v: number | null; t: string; note?: string };
function Side({ ids, put, open, tools, done }: { ids: MaterialId[]; put: (l: MaterialId[]) => void; open: (id: MaterialId) => void; tools: readonly ToolId[]; done: () => void }) {
  const l = ids.map((i) => MATERIALS[i]), more = rivals(l[0], tools, 6).filter((x) => !ids.includes(x.id)).slice(0, 4), litre = (m: Material) => (m.cost ? (m.cost[0] * m.rho[0]) / 1000 : null);
  const sheet: [string, "more" | "less" | "", (m: Material) => Cell][] = [
    ["Holds", "more", (m) => { const s = sample(m); return { v: s.piece === sample(l[0]).piece ? s.kg : null, t: s.kg === null ? "No figure" : kilos(s.kg), note: s.piece }; }],
    ["Left there for good", "more", (m) => { const s = sample(m, true); return { v: s.piece === sample(l[0]).piece ? s.kg : null, t: s.kg === null ? "No figure" : kilos(s.kg) }; }],
    ["Bends", "less", (m) => { const d = droop(m); return { v: d, t: d === null ? "Soft" : d > 40 ? "It flops" : `${three(d)} mm`, note: d === null ? undefined : "100 mm out, 1 kg on the end" }; }],
    ["Good to", "more", (m) => ({ v: m.hot?.[0] ?? null, t: m.hot ? `${exact(m.hot[0])} °C` : "No figure" })],
    ["Weighs", "less", (m) => ({ v: m.rho[0], t: kilos(m.rho[0] / 1000), note: "a litre" })],
    ["Costs", "less", (m) => { const c = litre(m); return { v: c, t: c === null ? "No figure" : usd(c), note: "a litre, from one shop" }; }],
    ["Outdoors", "", (m) => ({ v: null, t: YES[m.outdoors[0]] })], ["With food", "", (m) => ({ v: null, t: YES[m.food[0]] })],
    ["Making it", "", (m) => ({ v: null, t: canMake(m.id, m.how, tools).why })],
    ["Watch out for", "", (m) => ({ v: null, t: m.hazards.map((h) => HAZARDS[h].name).join(", ") || "Nothing special" })],
  ];
  return <article className="m-one"><header><div><h1>Side by side</h1><p>{ids.length < 3 ? "Press another in the list to add it." : "Three is the most that fit."}</p></div><button className="b-alt" onClick={done}>Done</button></header>
    <div className="scroll"><table className="m-side"><thead><tr><td />{l.map((m) => <th key={m.id} scope="col"><Swatch id={m.id} w={300} h={110} closer={1} /><button className="m-name" onClick={() => open(m.id)}>{m.name}</button>{ids.length > 1 && <button className="u-x" aria-label={`Take ${m.name} away`} onClick={() => put(ids.filter((i) => i !== m.id))}>×</button>}</th>)}</tr></thead>
      <tbody>{sheet.map(([name, better, f]) => { const c = l.map(f), known = c.map((x) => x.v).filter((v) => v !== null), top = better && known.length > 1 ? (better === "more" ? Math.max(...known) : Math.min(...known)) : null; return <tr key={name}><th scope="row">{name}</th>{c.map((x, i) => <td key={i} className={top !== null && x.v === top ? "best" : ""}>{x.t}{x.note && <small>{x.note}</small>}</td>)}</tr>; })}</tbody></table></div>
    {ids.length < 3 && more.length > 0 && <div className="u-chips m-more"><small>Or one of these</small>{more.map((m) => <button key={m.id} onClick={() => put([...ids, m.id])}>{m.name}</button>)}</div>}
  </article>;
}

// ---- your tools ----
/** Which tool they lack would open up the most materials. */
const nextBuy = (tools: readonly ToolId[]) => { const all = Object.values(MATERIALS), now = all.filter((m) => canMake(m.id, m.how, tools).can === "yes").length; let best: { id: ToolId; more: number; each: number } | null = null; const wanted = new Set(all.flatMap((m) => canMake(m.id, m.how, tools).get)); for (const id of wanted) { const more = all.filter((m) => canMake(m.id, m.how, [...tools, id]).can === "yes").length - now, each = more / Math.sqrt(toolCost(id) + 5); if (more > 0 && (!best || each > best.each)) best = { id, more, each }; } return { now, all: all.length, best }; };
function Shed({ tools, set, done }: { tools: ToolId[]; set: (l: ToolId[]) => void; done: () => void }) {
  const kinds = useMemo(() => { const k = new Map<string, ToolId[]>(); for (const id of Object.keys(TOOLS) as ToolId[]) k.set(TOOLS[id].kind, [...(k.get(TOOLS[id].kind) ?? []), id]); return [...k]; }, []), next = useMemo(() => nextBuy(tools), [tools]);
  return <article className="m-one"><header><div><h1>Your tools</h1><p>Tick what you have or can borrow. It stays in this browser.</p></div><button className="b-alt" onClick={done}>Done</button></header>
    <p className="m-can" role="status">You can work {next.now} of the {next.all} with these.{next.best && ` ${cap(TOOLS[next.best.id].name)}, about ${usd(toolCost(next.best.id))}, would add ${next.best.more} more.`}</p>
    <div className="m-shed">{kinds.map(([kind, l]) => <fieldset key={kind}><legend>{kind}</legend>{l.map((id) => <label key={id}><input type="checkbox" checked={tools.includes(id)} onChange={() => set(flip(tools, id))} /><span>{TOOLS[id].name}<small>{TOOLS[id].does}</small></span><small><a href={source(TOOLS[id].from)!.url} target="_blank" rel="noreferrer" title={`${TOOLS[id].eg}, ${when(TOOLS[id].month)}`}>{usd(toolCost(id))}</a></small></label>)}</fieldset>)}</div></article>;
}

// ---- the page ----
type View = { at: "one" } | { at: "side"; ids: MaterialId[] } | { at: "shed" };
/** The whole library, under the frame's top bar. `at` opens one, `go` tells the frame which one is open, and neither is needed. */
export function Materials({ at, go }: { at?: string | null; go?: (id: MaterialId | null) => void }) {
  const [id, setId] = useState<MaterialId | null>(at && isMaterial(at) ? at : null), [view, setView] = useState<View>({ at: "one" }), [words, setWords] = useState(""), [kg, setKg] = useState(0), [out, setOut] = useState(false), [can, setCan] = useState(false), [tools, setTools] = useTools(), [kind, setKind] = useState<GroupId | null>(id ? MATERIALS[id].in : null);
  useEffect(() => { if (at !== undefined) { const to = at && isMaterial(at) ? at : null; setId(to); if (to) { setKind(MATERIALS[to].in); setView({ at: "one" }); } } }, [at]);
  const open = (to: MaterialId | null) => { setId(to); setView({ at: "one" }); go?.(to); };
  const flat = useMemo((): Row[] | null => { const named = words.trim() ? find(words) : null; if (!kg && !out && !can) return named && named.map((m) => ({ m, line: m.what })); const list = (named ?? Object.values(MATERIALS)).filter((m) => !kg || (sample(m).kg ?? 0) >= kg); return fits({ among: list.map((m) => m.id), ...(out ? { outdoors: true } : {}), ...(can ? { tools } : {}) }).map((f) => ({ m: f.m, line: out ? f.why : f.m.what })); }, [words, kg, out, can, tools]);
  const wide = useWide900(), shown = id ?? (wide ? (flat ? flat[0]?.m.id : kind ? undefined : "ply") ?? null : null), press = (m: Material) => { if (view.at !== "side") return open(m.id); const l = view.ids; setView({ at: "side", ids: l.includes(m.id) ? (l.length > 1 ? l.filter((i) => i !== m.id) : l) : [...l.slice(-2), m.id] }); };
  const line = (r: Row) => <Line key={r.m.id} r={r} on={view.at === "one" && r.m.id === shown} mark={view.at === "side" ? view.ids.includes(r.m.id) : undefined} act={() => press(r.m)} />, off = [kg > 0 && [`${kilos(kg)}`, () => setKg(0)], out && ["outdoors", () => setOut(false)], can && ["your tools", () => setCan(false)]].filter((x) => x !== false) as [string, () => void][];
  const busy = view.at !== "one" || id !== null;
  return <main className={busy ? "m-lib open" : "m-lib"}>
    <nav aria-label="Materials" onKeyDown={arrows}><header><h1>Materials</h1>
      <input type="search" aria-label="Find a material" placeholder="Oak, see-through, bendy…" value={words} onChange={(x) => { setWords(x.target.value); if (wide) setId(null); }} />
      <div className="m-want"><label className={kg ? "on" : ""}><select aria-label="Holds at least" value={kg} onChange={(x) => setKg(Number(x.target.value))}><option value={0}>Holds any weight</option>{LOADS.map((v) => <option key={v} value={v}>Holds {kilos(v).replace("1 tonne", "a tonne")}</option>)}</select></label><button aria-pressed={out} onClick={() => setOut(!out)}>Outdoors</button><button aria-pressed={can} onClick={() => setCan(!can)}>My tools</button></div></header>
      <div className="m-list">{flat ? <><p className="m-count">{flat.length ? `${flat.length} of ${Object.keys(MATERIALS).length}` : "Nothing does all that."}{!flat.length && off.map(([t, f]) => <button key={t} className="u-quiet" onClick={f}>Try without {t}</button>)}{!flat.length && words.trim() !== "" && <button className="u-quiet" onClick={() => setWords("")}>Clear the words</button>}</p>{flat.map(line)}</>
        : groups.map((g) => <div key={g.id} className={kind === g.id ? "m-kind on" : "m-kind"}><button aria-expanded={kind === g.id} onClick={() => setKind(kind === g.id ? null : g.id)}><strong>{g.name}</strong><span>{g.list.slice(0, 4).map((m) => <Swatch key={m.id} id={m.id} w={44} h={44} />)}</span><small>{kind !== g.id ? g.list.length : 2 * g.list.filter((m) => sample(m).piece === BAR).length > g.list.length ? "a 10 mm bar holds" : "holds"}</small></button>{kind === g.id && <div>{g.list.map((m) => line({ m, line: m.what }))}</div>}</div>)}
        <p className="m-count">The weights are what a bar 10 mm square may hold now and then, unless it says another size. Left on for good, some hold far less.</p></div>
      <button className="u-quiet m-mine" onClick={() => setView({ at: "shed" })}>Your tools: {tools.length} ticked</button></nav>
    {view.at === "shed" ? <Shed tools={tools} set={setTools} done={() => setView({ at: "one" })} /> : view.at === "side" ? <Side ids={view.ids} put={(ids) => setView({ at: "side", ids })} open={open} tools={tools} done={() => { const first = view.ids[0]; open(first); }} />
      : shown ? <One m={MATERIALS[shown]} tools={tools} shed={() => setView({ at: "shed" })} versus={() => setView({ at: "side", ids: [shown] })} back={() => open(null)} /> : <p className="m-empty">Pick one on the left.</p>}
  </main>;
}
const useWide900 = () => useSyncExternalStore((f) => { const q = matchMedia("(min-width:901px)"); q.addEventListener("change", f); return () => q.removeEventListener("change", f); }, () => matchMedia("(min-width:901px)").matches);

// ---- for the other screens ----
/** On a part's card: what it's made from, and a way in. Nothing for bought parts and food, which have no entry. */
export function MadeFrom({ mat, how, open }: { mat?: string; how?: Process | "buy"; open?: (id: MaterialId) => void }) {
  const [tools] = useTools(); if (!mat || !isMaterial(mat) || how === "buy" || how === "cook") return null; const m = MATERIALS[mat], can = canMake(mat, how ?? m.how, tools);
  return <button className="m-from" onClick={() => open?.(mat)} disabled={!open}><Swatch id={mat} /><span><strong>{m.name}</strong><small>{m.hot ? `Good to ${exact(m.hot[0])} °C. ` : ""}{can.why}</small></span></button>;
}
const low = (t: string) => (/^[A-Z](?![A-Z\d])/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
/** An earlier step asked for it already, so its price isn't said twice. */
const before = (steps: Step[], i: number, what: string) => steps.slice(0, i).some((s) => [...s.tools, ...s.wear].some((t) => t.id === what) || s.bits.some((x) => x.what === what));
const Tool = ({ t, again }: { t: NeedTool; again?: boolean }) => <li className={t.have || again ? "have" : ""}>{t.name}<small>{t.have ? "you have one" : again ? "as above" : `${usd(t.price)}${t.pack ? ` for ${t.pack}` : ""}${t.instead ? `. Without one: ${low(t.instead)}` : ""}`}</small></li>;
/** What can blind, burn, maim or kill, or leave an allergy or scarred lungs for life. These warnings stand open above the tools; the rest are folded away below. */
const GRAVE: readonly HazardId[] = ["sawblade", "mains", "rotating", "swarf", "springwire", "glasscut", "silica", "lye", "cement", "lime", "epoxy", "uvresin", "isocyanate", "styrene", "mekp", "solvents", "dichloromethane", "laserpvc", "lasersmoke", "chromeleather", "hotwirefoam", "weldarc", "weldfume", "waxfire", "kiln", "oilyrags", "batteries", "ropelifting"];
/** Sold by the bag, the spool or the hide, so one pack is what they'd buy. Sheets and bars come in many sizes, and only the shopping list knows which ones this takes. */
const loose = ({ id, piece: p }: Stock) => p?.price !== undefined && !p.mm && !["metal", "plastic", "foam", "fibre"].includes(MATERIALS[id].in);
/** In Make: every tool, setting, piece of safety gear and thing that gets used up, step by step. */
export function WhatYouNeed({ b, open }: { b: Pick<Built, "m" | "bulk">; open?: (id: MaterialId) => void }) {
  const [tools, setTools] = useTools(), [shed, setShed] = useState(false), n = useMemo(() => needsFor(b, tools), [b, tools]), { cost } = n, bill = [cost.tools && `${usd(cost.tools)} for tools you don't have`, cost.wear && `${usd(cost.wear)} for safety gear`, cost.bits && `${usd(cost.bits)} for things that get used up`].filter(Boolean);
  if (shed) return <Shed tools={tools} set={setTools} done={() => setShed(false)} />;
  return <div className="m-needs"><p>{bill.length ? `About ${bill.length > 1 ? `${bill.slice(0, -1).join(", ")} and ${bill.at(-1)}` : bill[0]}, on top of the shopping list. Rough shop prices, not quotes.` : "You have everything it takes."} <button className="u-quiet" onClick={() => setShed(true)}>Your tools</button></p>
    {n.stock.length > 0 && <section className="u-bit"><h2>What it's made of</h2><ul className="m-stock">{n.stock.map((s) => <li key={s.id}><button onClick={() => open?.(s.id)} disabled={!open}><Swatch id={s.id} /><span><strong>{s.name}</strong><small>{kilos(s.kg)}{!s.piece ? "" : loose(s) ? `${(s.packs ?? 1) > 1 ? `, so buy ${s.packs}` : ""}. Sold as: ${s.piece.buys ?? s.piece.size}, ${usd(dollars(s.piece.price!, s.piece.cur ?? "GBP", s.piece.noTax))}${(s.packs ?? 1) > 1 ? " each" : ""}` : ". The sizes to buy are on the shopping list."}{s.blocks ? ". The blocks come ready made" : ""}</small></span></button></li>)}</ul></section>}
    {n.steps.map((s, i) => { const grave = s.watch.filter((w) => GRAVE.includes(w.id)), rest = s.watch.filter((w) => !GRAVE.includes(w.id)); return <section key={s.id} className="u-bit"><h2>{s.name}</h2>
      {grave.length > 0 && <ul className="m-never">{grave.map((w) => <li key={w.id}><strong>{w.name}.</strong> {n.steps.slice(0, i).some((p) => p.watch.some((x) => x.id === w.id)) ? w.never : `${HAZARDS[w.id].harm} ${w.never} ${w.do}`}</li>)}</ul>}{s.send.map((t) => <p key={t} className="u-note fine">{t}</p>)}{s.tools.length > 0 && <ul className="m-kit">{[...s.tools].sort((a, b) => Number(a.have) - Number(b.have)).map((t) => <Tool key={t.id} t={t} again={before(n.steps, i, t.id)} />)}</ul>}
      {s.bits.length > 0 && <><h3>Gets used up</h3><ul className="m-kit">{s.bits.map((x) => { const again = before(n.steps, i, x.what); return <li key={x.what} className={x.listed || again ? "have" : ""}>{x.what}<small>{x.listed ? "on your shopping list" : again ? "as above" : `${x.buys}, ${usd(x.price)}`}</small></li>; })}</ul></>}
      {s.wear.length > 0 && <><h3>Wear</h3><ul className="m-kit">{s.wear.map((t) => <Tool key={t.id} t={t} again={before(n.steps, i, t.id)} />)}</ul></>}
      {s.settings.length > 0 && <Fold title="Settings">{s.settings.map((x, i) => <div key={i} className="m-set"><strong>{x.mat}: {x.way.toLowerCase()}</strong><p>{stop(x.with)}{x.hand && ` ${slow(x.hand)}`}</p><dl className="m-pairs">{x.set.map(([k, v]) => <div key={k}><dt>{cap(k)}</dt><dd>{v}</dd></div>)}{x.wrong && <div className="bad"><dt>Goes wrong</dt><dd>{stop(x.wrong)}</dd></div>}</dl></div>)}</Fold>}
      {rest.length > 0 && <Fold title={grave.length ? "More on staying safe" : "Staying safe"}><ul className="u-list">{rest.map((w) => <li key={w.id}><strong>{w.name}.</strong> {w.do} {w.never}</li>)}</ul></Fold>}</section>; })}</div>;
}
