// Analyse: one way of looking at a time, over the whole design. The strip at the bottom switches between them, the card says what it shows, and the pointer reads the number off any spot.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import type { Finding } from "../lab/finding";
import { LENSES, looksFor, type Ask, type Lens, type Looks } from "../lab/all";
import type { Engine } from "../sim/engine";
import { valueAt, type Whole } from "../lab/all/shown";
import { fieldColour } from "../look/field";
import type { MachineView } from "../machine/view";
import type { Studio } from "../studio/client";
import { say, type Made, type Plan } from "../studio/plan";
import type { Study } from "../studio/study";
import { partsIn, StudyRow, type useStudies } from "./Analyse";
import { cap, Card, exact, Fold, low, spare } from "./bits";
import { hands, type Pilot } from "./pilot";
import "./shell.css";
import { short } from "../machine/short";

type Group = "life" | "making" | "power" | "control" | "risk" | "space" | "cost";
/** Everything at once, one of the engine's own, or one kind of check. */
export type LensId = "all" | Lens | Group;
const OWN = new Set<string>(LENSES.map((l) => l.id)), isLens = (x: LensId): x is Lens => OWN.has(x), KINDS: [Group, string][] = [["life", "Wear"], ["making", "Making"], ["power", "Electrics"], ["control", "Control"], ["risk", "Risk"], ["space", "Space"], ["cost", "Cost"]];
/** The checks that look closer at the same thing. */ const CLOSER: Record<Lens, Study["group"][]> = { stress: ["strength"], air: ["air"], heat: ["heat"], radio: [] };
/** How near its limit a part is, in four steps. Orange is only ever for trouble. */
export const STEPS: { under: number; c: string; name: string }[] = [{ under: 1, c: "#ff6b3d", name: "Falls short" }, { under: 1.25, c: "#f2bd3f", name: "Only just" }, { under: 2.5, c: "#46a99a", name: "Some to spare" }, { under: Infinity, c: "#3f6f96", name: "Plenty to spare" }];
export const stepOf = (f: Pick<Finding, "margin" | "ok" | "value" | "limit">) => /* Met to the letter, like 33 parts of 33, isn't a close thing. */ (f.ok && f.value === f.limit ? STEPS[3] : STEPS.find((s) => f.margin < s.under)!);
type Got = { state: "run" | "done" | "failed"; says?: string; share?: number; whole?: Whole };
type Least = { f: Finding; study: Study };

const round = (v: number) => { const a = Math.abs(v); return Number(a >= 100 ? v.toPrecision(3) : a >= 10 ? v.toFixed(0) : v.toFixed(1)); };
/** A number from one of these, as somebody would say it. */
/** Keeps a number and what it's a number of on one line. */ const unbroken = (t: string) => t.replace(/(\d) (?=°C|N\b|km\/h|V\/m|Pa\b|mm\b)/g, "$1\u00a0");
export const reads = (w: Pick<Whole, "lens" | "unit" | "log">, v: number): string => (w.lens === "stress" ? (v > 0 && v < 0.01 ? "under 1%" : `${Math.round(v * 100)}%`) : w.log ? say(round(10 ** v), w.unit) : say(round(v), w.unit));

export function useLenses({ plan, b, e, studio, study, on, pilot }: { plan: Plan | null; b: Made | null; e: Engine | null; studio: Studio; study: ReturnType<typeof useStudies>; on: boolean; pilot: Pilot }) {
  const [at, setAt] = useState<LensId>("all"), [kase, setKase] = useState<Partial<Record<Lens, string>>>({}), [speed, setSpeed] = useState<number | undefined>(), [near, setNear] = useState(false), [got, setGot] = useState<Record<string, Got>>({}), /** A push of their own: on which part, how hard and which way. */ [push, setPush] = useState<Ask["push"]>(), going = useRef(new Map<string, AbortController>()), last = useRef<Partial<Record<Lens, Whole>>>({});
  // Another design has other answers. What they were looking at stays.
  useEffect(() => { setGot({}); /* The part they pushed on may be another one now, so that goes, and so does looking at it. */ setPush(undefined); setKase((x) => (x.stress === "push" ? { ...x, stress: undefined } : x)); last.current = {}; return () => { for (const c of going.current.values()) c.abort(); going.current.clear(); }; }, [plan]);
  /** Which ways of looking suit it. That takes a few thousandths of a second, so the page does it itself. */ const looks = useMemo<Looks[] | null>(() => { if (!on || !b || !e || b.m.mix) return null; try { return looksFor(e, b); } catch { return []; } }, [on, b?.shapes, e]); // eslint-disable-line
  /* Heat on a design with nothing warm left in it, say: there's nothing more to come, so it's back to all of it. */ const lost = !!looks && at !== "all" && !(isLens(at) ? looks.some((l) => l.lens === at) : study.list.some((s) => s.group === at)); useEffect(() => { if (lost) setAt("all"); }, [lost]);
  const askOf = useCallback((lens: Lens, close = false): Ask | null => { const l = looks?.find((x) => x.lens === lens); if (!l) return null; if (lens === "stress" && kase.stress === "push" && push) return { lens, case: "push", push, ...(close ? { close } : {}) }; const id = l.cases.find((c) => c.id === kase[lens])?.id ?? l.cases[0].id; return { lens, case: id, ...(close ? { close } : {}), ...(lens === "air" ? { speed: speed ?? l.speed } : {}) }; }, [looks, kase, speed, push]);
  const run = useCallback(async (ask: Ask) => {
    if (!plan) return; const key = JSON.stringify(ask); if (going.current.has(key)) return;
    /* Air takes a while. One that nobody's waiting for any more is let go. */ if (ask.lens === "air") for (const [k, c] of going.current) if (k.includes('"air"')) { c.abort(); going.current.delete(k); setGot((g) => { const { [k]: _, ...rest } = g; return rest; }); }
    const mine = new AbortController(); going.current.set(key, mine); const put = (x: Got) => !mine.signal.aborted && setGot((g) => ({ ...g, [key]: x })); put({ state: "run", share: 0.03, says: "Setting it up" });
    try { const { whole } = await studio.run<{ whole: Whole }>({ do: "whole", plan, ask }, { signal: mine.signal, tell: (share, says) => put({ state: "run", share, says }) }); if (!mine.signal.aborted) last.current[ask.lens] = whole; put({ state: "done", whole }); } catch (x) { put({ state: "failed", says: x instanceof Error ? x.message : String(x) }); } finally { if (going.current.get(key) === mine) going.current.delete(key); }
  }, [plan, studio]);
  const ask = isLens(at) ? askOf(at, near) : null, key = ask ? JSON.stringify(ask) : "", now = key ? got[key] : undefined, /** While another is being worked out the one before stays up, so nothing flashes. */ whole = isLens(at) ? now?.whole ?? last.current[at] ?? null : null;
  // What's asked for comes first. After that the others are got ready one at a time, so switching to them is instant.
  const quick = study.due.length > 0; useEffect(() => { if (!on || !looks) return; if (ask && !got[key]) return void run(ask); if (quick || Object.values(got).some((x) => x.state === "run")) return; /* Air takes the longest, so it's last. */ const next = [...looks].sort((p, q) => Number(p.lens === "air") - Number(q.lens === "air")).map((l) => askOf(l.lens)).find((a) => a && !got[JSON.stringify(a)]); if (!next) return; const t = setTimeout(() => void run(next), 500); return () => clearTimeout(t); }, [on, looks, key, got, quick, run, askOf]); // eslint-disable-line

  /** For every part, the check it comes nearest to failing. */
  const least = useMemo(() => { const all = new Map<Group | Study["group"], Map<string, Least>>(); if (!b || !on) return all; const put = (g: string, k: string, x: Least) => { const m = all.get(g as Group) ?? new Map<string, Least>(), had = m.get(k); if (!had || (x.f.margin < had.f.margin && !exact(x.f)) || exact(had.f)) m.set(k, x); all.set(g as Group, m); }; for (const s of study.list) if (!s.advice) for (const f of study.results[s.id]?.result?.findings ?? []) if (!f.advice) { const types = new Set(partsIn(b, f)); if (types.size) for (const i of b.m.items) if (types.has(i.type)) { put(s.group, i.key, { f, study: s }); put("all", i.key, { f, study: s }); } } return all; }, [b, study.list, study.results, on]);
  const mine = isLens(at) ? undefined : least.get(at as Group), coloured = useMemo(() => (mine ? new Map([...mine].map(([k, x]) => [k, stepOf(x.f).c])) : new Map<string, string>()), [mine]);
  const paint = (v: MachineView) => { v.blow(null); v.untint(); v.slice(null); v.look(null); if (isLens(at)) { v.flat(null); v.field(whole); } else { v.field(null); v.flat(coloured.size ? coloured : null); } }, clear = (v: MachineView) => { v.field(null); v.flat(null); };
  const kinds = hands(pilot, "both") ? KINDS.filter(([g]) => least.get(g)?.size) : [], open = (to: LensId) => { study.open(null); setNear(false); setAt(to); };
  /** Pressed on the model: where their own push goes, or else what's known about that part. */
  const tap = (k: string | null) => { if (!b) return; const item = b.m.items.findIndex((i) => i.key === k); if (at === "stress" && kase.stress === "push") { if (item >= 0) setPush((p) => ({ newtons: p?.newtons ?? 20, way: p?.way ?? [0, 0, -1], item })); return; } const x = k ? mine?.get(k) : undefined; if (x) study.open(x.study.id); };
  /** What to say about the spot under the pointer. */
  const tip = (v: MachineView, x: number, y: number): { says: string; v?: number } | null => { const h = v.probe(x, y), it = h && b?.m.items.find((i) => i.key === h.key); if (!h || !it) return null; const name = short(it.name); if (whole) { if (whole.bare.includes(b!.m.items.indexOf(it))) return { says: name }; const n = valueAt(whole, h.at); return Number.isNaN(n) ? { says: name } : { says: `${name}, ${reads(whole, n)}`, v: n }; } const l = mine?.get(h.key); return { says: l ? `${name}: ${exact(l.f) ? "fine" : spare(l.f.margin)} (${low(l.study.name)})` : `${name}: nothing to check` }; };
  return { at, open, looks, kinds, kase, setCase: (l: Lens, id: string) => { setNear(false); setKase((k) => ({ ...k, [l]: id })); if (id === "push" && !push && b) { const big = b.bulk.map((q, i) => ({ i, v: b.m.items[i].how === "buy" || b.m.items[i].own ? 0 : q.volume })).sort((p, q) => q.v - p.v)[0]; setPush({ item: big.i, newtons: 20, way: [0, 0, -1] }); } }, speed: speed ?? looks?.find((l) => l.lens === "air")?.speed, setSpeed, near, closer: () => setNear(true), push, setPush, now, whole, paint, clear, tap, tip, mine, again: () => { setGot((g) => { const { [key]: _, ...rest } = g; return rest; }); } };
}
export type Lensing = ReturnType<typeof useLenses>;

const ICON: Record<LensId, ReactNode> = {
  all: <path d="M10 2.6 16.6 6v8L10 17.4 3.4 14V6zM3.4 6 10 9.6 16.6 6M10 9.6v7.8" />, stress: <path d="M3 13.5c4.5 0 4.5-5 7-5s2.5 5 7 5M10 2.5v4M8 4.8l2 2 2-2M4.5 17h11" />, air: <path d="M2.5 7.5h9a2.3 2.3 0 1 0-2.2-3M2.5 10.5h13a2.2 2.2 0 1 1-2 3.1M2.5 13.5h6a1.9 1.9 0 1 1-1.8 2.5" />, heat: <path d="M8 11.5V4.3a2 2 0 0 1 4 0v7.2a3.7 3.7 0 1 1-4 0zM10 8v6.5" />,
  radio: <path d="M10 10.5V17M6.8 13a4.5 4.5 0 0 1 0-6M13.2 7a4.5 4.5 0 0 1 0 6M4.3 15.3a7.8 7.8 0 0 1 0-10.6M15.7 4.7a7.8 7.8 0 0 1 0 10.6M10 10h.01" />, life: <path d="M10 5.5V10l3 2M10 2.8a7.2 7.2 0 1 0 7.2 7.2" />, making: <path d="M3.5 16.5h13M6 13.5h8M7 10.5h6M10 3v4.5M8 5.5l2 2 2-2" />, power: <path d="M11 2.5 4.5 11.5H10L9 17.5l6.5-9H10z" />, control: <path d="M4 6h7M15 6h1M4 14h1M9 14h7M13 4v4M7 12v4" />, risk: <path d="M10 3 17.5 16.5h-15zM10 8v4M10 14.3h.01" />,
  space: <path d="M3 6.5 10 3l7 3.5v7L10 17l-7-3.5zM3 6.5 10 10l7-3.5M10 10v7" />, cost: <path d="M10 2.5v15M7 5.5h5a2.5 2.5 0 0 1 0 5H8a2.5 2.5 0 0 0 0 5h5" />,
};
const Icon = ({ id }: { id: LensId }) => <svg viewBox="0 0 20 20" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICON[id]}</svg>;

/** What the colours mean, with a mark that follows the pointer. The mark is moved by hand, so pointing never redraws the page. */
function Legend({ l, mark }: { l: Lensing; mark: RefObject<HTMLElement | null> }) {
  const w = l.whole; if (!w) return isLens(l.at) || !l.mine?.size ? null : <figure className="s-legend steps"><figcaption>How near each part is to its limit</figcaption><ul>{STEPS.map((s) => <li key={s.name}><i style={{ background: s.c }} />{s.name}</li>)}<li><i className="none" />Nothing to check</li></ul></figure>;
  const ends = w.log ? Array.from({ length: Math.floor(w.hi) - Math.ceil(w.lo) + 1 }, (_, i) => Math.ceil(w.lo) + i) : [w.lo, w.lo < 0 && w.hi > 0 ? 0 : (w.lo + w.hi) / 2, w.hi], stops = Array.from({ length: 17 }, (_, i) => fieldColour(w, w.lo + ((w.hi - w.lo) * i) / 16)).join(","), put = (v: number) => `${((v - w.lo) / Math.max(1e-9, w.hi - w.lo)) * 100}%`;
  return <figure className="s-legend"><figcaption>{w.name}</figcaption><div style={{ background: `linear-gradient(90deg,${stops})` }}><b ref={mark as RefObject<HTMLElement>} hidden /></div><p>{ends.map((v) => <span key={v} style={{ left: put(v) }}>{reads(w, v)}</span>)}</p></figure>;
}
/** The bar at the bottom in Analyse: what to look at, how it's being used, and what the colours mean. */
export function LensDock({ l, mark, pilot }: { l: Lensing; mark: RefObject<HTMLElement | null>; pilot: Pilot }) {
  const look = isLens(l.at) ? l.looks?.find((x) => x.lens === l.at) : undefined, cases = look ? [...look.cases, ...(look.lens === "stress" && hands(pilot, "both") ? [{ id: "push", name: "Your own push", says: "Press any part and push on it" }] : [])] : [], /* One that this design hasn't got is shown as its first, so that's the one that's marked. */ on = look && ([...look.cases.map((c) => c.id), "push"].find((id) => id === l.kase[look.lens]) ?? look.cases[0].id), [wind, setWind] = useState<number | null>(null), at = wind ?? l.speed ?? 10, blow = () => { if (wind !== null) { l.setSpeed(wind); setWind(null); } };
  return <><Legend l={l} mark={mark} /><div className="s-dock s-lens">
    {look && (cases.length > 1 || look.lens === "air") && <div className="s-cases" role="group" aria-label="How it's being used">{cases.length > 1 && cases.map((c) => <button key={c.id} aria-pressed={c.id === on} title={c.says} onClick={() => l.setCase(look.lens, c.id)}>{c.name}</button>)}{look.lens === "air" && <label>Wind<input type="range" min={2} max={40} step={1} value={at} aria-label="Speed of the wind" onChange={(x) => setWind(Number(x.target.value))} onPointerUp={blow} onKeyUp={blow} onBlur={blow} /><output>{Math.round(at * 3.6)} km/h</output></label>}</div>}
    <nav className="s-strip" aria-label="What to look at">{([["all", "Overview"], ...LENSES.filter((x) => l.looks?.some((y) => y.lens === x.id)).map((x) => [x.id, x.name]), ...l.kinds] as [LensId, string][]).map(([id, name]) => <button key={id} aria-current={id === l.at ? "true" : undefined} title={LENSES.find((x) => x.id === id)?.says} onClick={() => l.open(id)}><Icon id={id} />{name}</button>)}</nav></div></>;
}
const WAYS: [string, [number, number, number]][] = [["Down", [0, 0, -1]], ["Up", [0, 0, 1]], ["Back", [-1, 0, 0]], ["Ahead", [1, 0, 0]], ["Left", [0, 1, 0]], ["Right", [0, -1, 0]]];
/** What the picture says, in words: the answer, the parts it's most about, and the closer checks on the same thing. */
export function LensCard({ l, b, s, pilot, show }: { l: Lensing; b: Made; s: ReturnType<typeof useStudies>; pilot: Pilot; /** Points at one part. */ show: (item: number | null) => void }) {
  const { at, now, whole: w } = l, lens = LENSES.find((x) => x.id === at), [on, setOn] = useState<number | null>(null), pick = (i: number | null) => { setOn(i); show(i); }; useEffect(() => { setOn(null); show(null); }, [w]); // eslint-disable-line
  if (!isLens(at)) { const name = KINDS.find(([g]) => g === at)?.[1] ?? "", rows = s.list.filter((x) => x.group === at); return <Card title={name} line="Each part takes the colour of the check it comes nearest to failing." close={() => l.open("all")} label={name}><div className="u-group">{rows.map((x) => <StudyRow key={x.id} s={s} x={x} />)}</div></Card>; }
  const busy = !now || now.state === "run", rows = s.list.filter((x) => CLOSER[at].includes(x.group)), /* One line for each kind of part: four arms that work alike are one thing to know. */ seen = new Set<string>(), each = (w?.each ?? []).filter((x) => !seen.has(b.m.items[x.item].name) && !!seen.add(b.m.items[x.item].name)).slice(0, hands(pilot, "me") ? 12 : hands(pilot, "both") ? 7 : 4), /* Warmth is counted from the room's, and powers of ten from the bottom of the scale. */ from = w && (w.log || w.lens === "heat") ? w.lo : 0, most = Math.max(1e-9, ...each.map((x) => Math.abs(x.v - from))), own = at === "stress" && l.kase.stress === "push" && l.push;
  return <Card title={lens!.name} line={busy && !w ? lens!.says : now?.state === "failed" ? undefined : w && unbroken(w.says)} close={() => l.open("all")} label={lens!.name}>
    {busy && <p className="u-run" role="status"><i style={{ width: `${Math.round(Math.max(0.03, now?.share ?? 0) * 100)}%` }} />{now?.says ?? "Setting it up"}…</p>}{now?.state === "failed" && <><p className="u-note">{now.says}</p><button className="b-alt" onClick={l.again}>Try again</button></>}
    {own && <div className="s-push"><p>Pushing on the <strong>{low(short(b.m.items[own.item].name))}</strong>. Press another part to push there.</p><Push now={own.newtons} set={(newtons) => l.setPush({ ...own, newtons })} /><div className="s-cases" role="group" aria-label="Which way">{WAYS.map(([name, way]) => <button key={name} aria-pressed={way.every((v, i) => v === own.way[i])} onClick={() => l.setPush({ ...own, way })}>{name}</button>)}</div></div>}
    {w && now?.state !== "failed" && <>{w.does && <p className="s-does">{unbroken(w.does)}</p>}
      {each.length > 0 && <ol className="s-worst" aria-label={w.name}>{each.map((x) => <li key={x.item}><button aria-pressed={on === x.item} onClick={() => pick(on === x.item ? null : x.item)}><span>{cap(short(b.m.items[x.item].name))}</span><b>{reads(w, x.v)}</b><i style={{ width: `${Math.max(2, (Math.abs(x.v - from) / most) * 100)}%`, background: fieldColour(w, x.v) }} /></button></li>)}</ol>}
      {rows.length > 0 && <div className="u-group"><small>Checked one at a time, more carefully</small>{rows.map((x) => <StudyRow key={x.id} s={s} x={x} />)}</div>}
      <Fold title="How it was worked out"><p>{at === "stress" ? "This is a quick look at all of it at once, to show where to look. The checks on each part decide." : "This is a quick look at all of it at once."}</p><p>{w.how}.</p>{w.sums && <table className="u-table"><tbody>{w.sums.map(([k, v], i) => <tr key={i}><td>{k}</td><td>{v}</td></tr>)}</tbody></table>}<p>{w.limits}</p></Fold>
      {hands(pilot, "both") && !l.near && !busy && <button className="u-quiet" onClick={l.closer}>Look closer. It takes longer</button>}</>}
  </Card>;
}
function Push({ now, set }: { now: number; set: (n: number) => void }) { const [live, setLive] = useState<number | null>(null), v = live ?? now, done = () => { if (live !== null) { set(live); setLive(null); } }; return <label className="u-knob"><span>How hard</span><output>{v} N, like {v < 100 ? `${Math.max(0.1, round(v / 9.81))} kg` : `${Math.round(v / 9.81)} kg`} resting on it</output><input type="range" min={1} max={500} step={1} value={v} aria-label="How hard" onChange={(x) => setLive(Number(x.target.value))} onPointerUp={done} onKeyUp={done} onBlur={done} /></label>; }
