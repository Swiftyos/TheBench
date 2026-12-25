// Everything needed to make it: the plan, what to buy, what to print and cut, drawings, circuit, steps and files. A list on the left, one sheet at a time.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Row } from "../docs";
import type { Finding } from "../lab/finding";
import { save } from "../kit";
import { rows, type Flat } from "../machine/model";
import { STUFF } from "../machine/stuff";
import { Fold, Pages, type Page } from "../rooms";
import { FONT_CSS, standalone } from "../sheet";
import { slug } from "../spec";
import type { Studio } from "../studio/client";
import { isMixed, say, type Made, type Measure, type Plan } from "../studio/plan";
import type { Paper, PaperInfo, PaperWork, Part, SheetOf } from "../studio/work";
import { inShort } from "./Analyse";
import { cap, headline, low, Numbers, type Mode } from "./bits";
import { angles, dashed, FOLD, piece, plain } from "./flat";
import { folderOf, grounded } from "../machine/xplane/can";
import { handCraft, handOver, Said, taking, unpacked, type Handed } from "./hand";
import { listed, months, shopping, type Line, type List } from "./shop";
import { asBuilt } from "./versions";

export function Papers({ list, at, go, children, top, under }: { list: [string, string, string][]; at: string; go: (id: string) => void; children: ReactNode; top?: ReactNode; /** What's inside the one that's open, listed under it. */ under?: { list: string[]; at: number; go: (n: number) => void } }) {
  const nav = useRef<HTMLElement>(null), page = useRef<HTMLElement>(null); useEffect(() => { nav.current?.querySelector(".u-under [aria-current]")?.scrollIntoView({ block: "nearest" }); page.current?.scrollTo(0, 0); }, [at, under?.at]);
  return <div className="u-make"><nav ref={nav} aria-label="Papers">{top}{list.map(([id, name, says]) => <div key={id}><button aria-current={id === at ? "page" : undefined} onClick={() => go(id)}><strong>{name}</strong><small>{says}</small></button>
    {id === at && under && under.list.length > 1 && <ol className="u-under">{under.list.map((t, i) => <li key={i}><button aria-current={i === under.at ? "step" : undefined} onClick={() => under.go(i)}>{t}</button></li>)}</ol>}</div>)}</nav><section className="u-paper" ref={page} key={at} tabIndex={-1}>{children}</section></div>;
}

/** The Make tab: the design's own parts going on, one at a time, in 3D. The view fills the room; the steps run along the bottom. */
export function BuildTab({ plan, b, s, go }: { plan: Plan; b: Made; s: ReturnType<typeof usePapers>; go: (m: Mode) => void }) {
  const { got } = s, [n, setN] = useState(0), steps = got.fittings?.steps ?? got.guide?.steps ?? [], at = Math.min(n, Math.max(0, steps.length - 1)), fail = got.failed.fittings ?? got.bad;
  useEffect(() => setN(0), [plan]);
  useEffect(() => { if (!got.list || got.fittings || got.guide || got.failed.fittings) return; s.want("fittings"); }, [got.list, got.fittings, got.guide, got.failed.fittings, s]); // eslint-disable-line
  if (!steps.length) return <div className="u-make u-none"><section className="u-paper"><Head title="See it go together" line={fail ?? (got.list ? "Working out how it goes together…" : "Getting it ready…")} />{fail && <button className="b-alt" onClick={() => go("docs")}>Read the build guide</button>}</section></div>;
  return <div className="u-make u-buildtab"><section className="u-b3d-wrap" tabIndex={-1}><Suspense fallback={<p className="u-run"><i />Getting the parts ready…</p>}><Build3D b={b} steps={steps} at={at} go={setN} /></Suspense></section></div>;
}

type Of<K extends Paper["kind"]> = Extract<Paper, { kind: K }>;
type Got = { plan: Plan | null; list?: Of<"list">; docs?: Of<"docs">; guide?: Of<"guide">; fittings?: Of<"fittings">; sheets: Record<string, { svg?: string; failed?: string }>; failed: Record<string, string>; bad?: string };
const NONE: Got = { plan: null, sheets: {}, failed: {} };
/** The papers for one machine. They start when somebody first looks, and carry on arriving while they look at something else. */
export function usePapers(plan: Plan | null, studio: Studio, info: () => PaperInfo, on: boolean, first?: string) {
  const [all, setAll] = useState<Got>(NONE), [room, setRoom] = useState(""), [at, setAt] = useState<Record<string, number>>({}), [part, setPart] = useState<string | null>(null), line = useRef<{ say?: (w: string) => void }>({}), stop = useRef<AbortController | null>(null), busy = useRef<{ plan: Plan; end: Promise<void> } | null>(null), ask = useRef(info), firstAsk = useRef(first); ask.current = info; firstAsk.current = first;
  const begin = useCallback((p: Plan) => { stop.current?.abort(); const c = new AbortController(); stop.current = c; setAll({ ...NONE, plan: p }); const put = (f: (g: Got) => Got) => setAll((g) => (g.plan === p && !c.signal.aborted ? f(g) : g));
    const end = studio.run<{ papers: number }, PaperWork>({ do: "papers", plan: p, info: ask.current(), first: firstAsk.current }, { signal: c.signal, line: line.current, on: (e) => put((g) => (e.kind === "sheet" ? { ...g, sheets: { ...g.sheets, [e.number]: e } } : e.kind === "failed" ? { ...g, failed: { ...g.failed, [e.what]: e.says } } : { ...g, [e.kind]: e })) }).then(() => {}, (x) => put((g) => ({ ...g, bad: x instanceof Error ? x.message : "The drawings couldn't be made." }))); busy.current = { plan: p, end }; }, [studio]);
  useEffect(() => { if (on && plan && busy.current?.plan !== plan) begin(plan); }, [on, plan, begin]); useEffect(() => () => { stop.current?.abort(); busy.current = null; }, []);
  // Somebody picked a part and asked for its drawing. The list says which sheet that is.
  const got = all.plan === plan ? all : NONE; useEffect(() => { if (!part || !got.list) return; const i = got.list.sheets.filter((q) => q.set === "drawings").findIndex((q) => q.part === part); setPart(null); if (i >= 0) setAt((a) => ({ ...a, draw: i })); }, [part, got.list]);
  return { got, room, setRoom, at, setAt, show: (type: string) => { setRoom("draw"); setPart(type); }, want: useCallback((w: string) => line.current.say?.(w), []), again: () => plan && begin(plan), /** When every sheet is in. The kit is quickest after that. */ end: () => (busy.current && busy.current.plan === plan ? busy.current.end : Promise.resolve()), info: () => ask.current() };
}

const Head = ({ title, line }: { title: ReactNode; line?: ReactNode }) => <header className="r-head"><h1>{title}</h1>{line && <p>{line}</p>}</header>;
const Doc = ({ html }: { html: string }) => <div className="r-doc" dangerouslySetInnerHTML={{ __html: html }} />;
const Wait = ({ bad, again }: { bad?: string; again: () => void }) => (bad ? <div className="b-row"><p className="u-note">This part couldn't be written. {bad}</p><button className="b-alt" onClick={again}>Try again</button></div> : <p className="u-run"><i />Writing it…</p>);
/** "3. What was decided" to "What was decided". */
const bare = (t: string) => t.replace(/^\d+\.\s*/, ""), many = (n: number, one: string, more = one + "s") => `${n} ${n === 1 ? one : more}`, usd = (v: number) => (v >= 10 ? `$${Math.round(v)}` : `$${v.toFixed(2)}`);

/** `snag` is why it isn't ready to build, `bad` is what a study found, and `todo` is what to be careful about. */
type Doubts = { snag?: string; bad: Finding[]; todo: Finding[]; /** Quick checks still to come. */ due: number; show: (f: Finding) => void };
const WhatYouNeed = lazy(() => import("./Materials").then((m) => ({ default: m.WhatYouNeed })));
const Build3D = lazy(() => import("./Build3D").then((m) => ({ default: m.Build3D })));
export function MakeIt({ plan, b, ms, s, studio, go, snag, bad, todo, due, show, stuff, workshop }: { plan: Plan; /** Opens a material in the library. */ stuff: (id: string) => void; /** Opens the workshop. */ workshop?: () => void; b: Made; ms: Measure[]; s: ReturnType<typeof usePapers>; studio: Studio; go: (m: "design" | "test") => void } & Doubts) {
  const { got, setRoom, at, setAt } = s, { mix, flats } = b.m, room = s.room || (mix ? "mix" : "plan"), [file, setFile] = useState(""), [pack, setPack] = useState<{ share?: number; what: string } | null>(null), [said, setSaid] = useState<Handed | null>(null), packing = useRef<AbortController | null>(null);
  const n = at[room] ?? 0, move = useCallback((i: number) => setAt((a) => ({ ...a, [room]: i })), [room, setAt]);
  useEffect(() => () => packing.current?.abort(), []); useEffect(() => setSaid(null), [plan]);
  const part = (t: RegExp) => got.guide?.parts.find((p) => t.test(p.title)), of = (set: SheetOf["set"]) => got.list?.sheets.filter((q) => q.set === set) ?? [], [draw, cut, circuit] = [of("drawings"), of("cutting"), of("circuit")], codes = Object.keys(b.m.code), buy = useMemo(() => rows(b).filter((r) => r.how === "buy"), [b]), made = useMemo(() => rows(b).filter((r) => r.how !== "buy"), [b]);
  const steps = useMemo((): (Part & { say?: string })[] => { const l: Part[] = todo.length ? [{ title: "Before you start", html: todo.map((f) => `<h3>${plain(f.name)}</h3><ul>${(f.fixes?.length ? f.fixes.map((x) => x.says) : [f.says]).map((x) => `<li>${plain(x)}</li>`).join("")}</ul>`).join("") }] : [], add = (t: RegExp, title?: string) => { const p = part(t); /* A step with nothing to do in it isn't one. */ if (p && !/^\s*(<[^>]+>\s*)*Nothing the/.test(p.html)) l.push({ ...p, title: title ?? p.title, html: p.html + (p.parts ?? []).map((q) => `<h3>${q.title.replace(/[&<>]/g, "")}</h3>${q.html}`).join("") }); }; add(/^Check these first/, "Put these right first"); add(/^Tools/, "Get the tools out"); add(/^Wire it up/); l.push(...(part(/^Build it/)?.parts ?? []).map((p) => ({ ...p, title: bare(p.title) }))); add(/^Load the code/); add(/^Good to know/); add(/^Afterwards/); return got.guide ? l : []; }, [got.guide, todo]); // eslint-disable-line
  // Whatever is on screen is drawn next.
  const sheets = room === "draw" ? draw : room === "circuit" ? circuit : room === "cut" ? cut : [], now = sheets[Math.min(n, sheets.length - 1)]; useEffect(() => { const w = room === "build" || room === "cut" ? "guide" : now && !got.sheets[now.number] ? now.number : ""; if (w && !(w === "guide" && got.guide)) s.want(w); }, [room, now?.number, !!got.list]); // eslint-disable-line
  const kit = async () => { const c = new AbortController(); packing.current = c; setSaid(null); setPack({ what: "Finishing the drawings" }); try { await s.end(); if (c.signal.aborted) return; const { zip } = await studio.run<{ zip: Uint8Array }>({ do: "kit", plan, info: s.info() }, { signal: c.signal, tell: (share, what) => setPack({ share, what }) }); setSaid(await handOver(plan.name, zip, "START-HERE.html")); } catch (x) { if (!c.signal.aborted) setSaid(unpacked(x)); } finally { setPack(null); packing.current = null; } };
  if (!mix && isMixed(plan)) return <div className="u-make u-none"><section className="u-paper"><Head title="Not one to make" line={snag ?? "What's in it doesn't belong together."} /><button className="b-go" onClick={() => go("design")}>Change what's in it</button></section></div>;
  /* A big aircraft is only a study, and there's still a drawing of it to look at and a folder to fly. */ const study = !!b.m.only && !!b.m.powered;
  if (!study && (got.list?.only ?? b.m.only)) return <div className="u-make u-none"><section className="u-paper"><Head title="Not one to build" line={got.list?.only ?? b.m.only} /><button className="b-go" onClick={() => go("test")}>Fly it in the simulator</button></section></div>;

  const only = (...how: string[]) => made.every((r) => how.includes(r.how)), list: [string, string, string][] = [], room1 = (id: string, name: string, says: string, on = true) => { if (on) list.push([id, name, says]); };
  const worth = ms.find((m) => m.id === "price")?.value, price = worth === undefined || Number.isNaN(worth) ? undefined : worth;
  // A loaf wants a recipe and no drawings. Everything else has no use for a room with nothing in it.
  room1("mix", "The recipe", "What goes in, and what to do", !!mix); room1("plan", "The plan", "What it has to do, and why it's like this"); room1("shop", "Shopping list", price === undefined ? "What to buy, and what for" : `About ${usd(price)} altogether`);
  if (study) room1("draw", "Three views", "From the front, the side and above");
  else if (!mix) { room1("need", "What you need", "Tools, settings and safety gear", made.length > 0); room1("cut", flats?.length ? "Pattern pieces" : only("print") ? "What to print" : only("cut", "saw") ? "What to cut" : only("print", "cut", "saw") ? "Print and cut" : "What to make", flats?.length ? many(flats.reduce((a, f) => a + f.n, 0), "piece") + " to cut out" : many(made.length, "part") + " to make", !!made.length || !!flats?.length); room1("draw", "Drawings", got.list ? many(draw.length, "sheet") : "Sheets for whoever makes it", !got.list || draw.length > 0); room1("circuit", "Circuit", got.list ? `${many(circuit.length, "sheet")}, every wire on them` : "What connects to what", b.m.comps.length > 0); room1("build", "Put it together", got.guide ? many(steps.length, "step") : "A step at a time, with pictures"); }
  room1("xplane", "Fly it in X-Plane", "A folder for X-Plane 11", !grounded(b.m));
  room1("code", "Code", many(codes.length, "file") + " for its computer", codes.length > 0);
  const page = (q: SheetOf): Page => ({ id: q.number, title: q.title, about: q.about, svg: got.sheets[q.number]?.svg, failed: got.sheets[q.number]?.failed, file: q.path.split("/").at(-1)! }), jump = (l: { title: string }[], name: string) => (l.length > 1 ? <label className="u-jump"><select aria-label={name} value={Math.min(n, l.length - 1)} onChange={(e) => move(Number(e.target.value))}>{l.map((q, i) => <option key={i} value={i}>{i + 1}. {q.title}</option>)}</select></label> : null);
  const wait = <Wait bad={got.bad ?? got.failed[room === "plan" || room === "shop" ? "docs" : "guide"]} again={s.again} />, sheetsOf = (l: SheetOf[]) => <><style>{FONT_CSS}</style><Pages pages={l.map(page)} at={Math.min(n, l.length - 1)} go={move} wrapFile={standalone} top={jump(l, "Sheet")} /></>;
  const body = () => {
    if (room === "mix" && mix) return <Mixing b={b} />;
    if (room === "plan") return <PlanSheet plan={plan} b={b} ms={ms} got={got} wait={wait} photo={s.info} go={go} snag={snag} bad={bad} todo={todo} due={due} show={show} />;
    if (room === "shop") return <Shop price={price} buy={buy} extras={b.m.extras} tables={got.docs?.tables} wait={wait} open={() => setRoom("cut")} kit={slug(plan.name)} />;
    if (room === "need") return <><Head title="What you need" line="Everything it takes to make the parts, and what gets used up on the way." /><Suspense fallback={<p className="u-run"><i />Adding it up…</p>}><WhatYouNeed b={b} open={stuff} workshop={workshop} /></Suspense></>;
    if (room === "cut") { const p = part(/^Make these/), about = /about (\$[\d.,]+)/.exec(p?.title ?? "")?.[1]; return <><Head title={list.find((l) => l[0] === "cut")![1]} line={flats?.length ? "Each one is drawn to fit the screen. Save it to get it full size." : `${many(made.length, "kind")} of part${about ? `, about ${about} of material` : ""}. The files are in the kit, ready for the ${made.some((r) => r.how === "print") ? "slicer" : "cutter"}.`} />{flats?.length ? <Pieces l={flats} /> : null}{p ? <>{p.html && <Doc html={p.html} />}{p.parts?.map((q) => <section key={q.title} className="u-bit"><h2>{q.title}</h2><Doc html={q.html} /></section>)}</> : wait}{cut.length > 0 && <section className="u-bit">{sheetsOf(cut)}</section>}</>; }
    if (room === "draw" || room === "circuit") return sheets.length ? sheetsOf(sheets) : got.list ? <Head title="Nothing to draw" line="Everything in this one is bought." /> : <><Head title={room === "draw" ? "Drawings" : "Circuit"} />{got.bad ? wait : <p className="u-run"><i />Laying it out…</p>}</>;
    if (room === "xplane") return <XPlane key={keyFor(plan)} plan={plan} studio={studio} />;
    if (room === "code") { const f = codes.includes(file) ? file : codes[0]; return <><Head title={f} line="Goes on its computer." />{codes.length > 1 && <div className="r-picks">{codes.map((c) => <button key={c} aria-pressed={c === f} onClick={() => setFile(c)}>{c}</button>)}</div>}<div className="b-row"><button className="b-alt" onClick={() => save(new Blob([b.m.code[f]], { type: "text/plain" }), f.split("/").at(-1)!)}>Save this file</button></div><pre className="u-code" tabIndex={0}>{b.m.code[f]}</pre></>; }
    const q = steps[Math.min(n, steps.length - 1)], i = Math.min(n, steps.length - 1); if (!q) return <><Head title="Put it together" />{wait}</>;
    return <><p className="r-count">Step {i + 1} of {steps.length}</p><Head title={q.title} />{jump(steps, "Step")}<div className={/<figure>/.test(q.html) ? "r-doc u-step" : "r-doc"} dangerouslySetInnerHTML={{ __html: q.html }} /><div className="r-turn"><button disabled={!i} onClick={() => move(i - 1)}>← Back</button>{i < steps.length - 1 && <button className="b-go" onClick={() => move(i + 1)}>Done. Next</button>}</div></>;
  };
  const top = pack ? <div className="u-pack"><p className="u-run" role="status"><i style={pack.share === undefined ? undefined : { width: `${Math.round(pack.share * 100)}%` }} />{pack.share ? `Packing, ${Math.round(pack.share * 100)}%` : "Packing"}<small>{cap(pack.what)}</small></p><button className="u-quiet" onClick={() => packing.current?.abort()}>Stop</button></div> : study ? <button className="u-go" onClick={() => go("test")}>Fly it in the simulator</button> : <><button className="u-go" onClick={() => void kit()}>{taking()}</button><Said it={said} /></>;
  return <Papers list={list} at={room} go={setRoom} top={top} under={room === "draw" || room === "circuit" ? { list: sheets.map((q) => q.title), at: Math.min(n, sheets.length - 1), go: move } : room === "build" ? { list: steps.map((q) => q.title), at: Math.min(n, steps.length - 1), go: move } : undefined}>{body()}</Papers>;
}

const keyFor = (p: Plan) => JSON.stringify([p.name, p.tune, p.look]);
/** The aircraft as a folder X-Plane 11 can fly, and the three things to do with it. */
function XPlane({ plan, studio }: { plan: Plan; studio: Studio }) {
  const [busy, setBusy] = useState(false), [said, setSaid] = useState<Handed | null>(null), stop = useRef<AbortController | null>(null), folder = folderOf(plan.name); useEffect(() => () => stop.current?.abort(), []);
  const make = async () => { const c = new AbortController(); stop.current = c; setSaid(null); setBusy(true); try { const { zip } = await studio.run<{ zip: Uint8Array }>({ do: "xplane", plan }, { signal: c.signal }); if (!c.signal.aborted) setSaid(await handCraft(plan.name, zip)); } catch (x) { if (!c.signal.aborted) setSaid({ ok: false, says: `It couldn't be made for X-Plane. ${x instanceof Error ? x.message : ""}` }); } finally { if (!c.signal.aborted) setBusy(false); } };
  return <><Head title="Fly it in X-Plane" line="The same shape, weight, wings and motors, with a cockpit that has working dials." /><div className="b-row">{busy ? <p className="u-run" role="status"><i />Making the aircraft…</p> : <button className="b-go" onClick={() => void make()}>Save the aircraft</button>}</div><Said it={said} />
    <section className="u-bit"><h2>Then</h2><ol className="u-do"><li><strong>Copy it in</strong><p>Put the "{folder}" folder in X-Plane 11, inside Aircraft.</p></li><li><strong>Pick it</strong><p>Choose New Flight in X-Plane. If it isn't in the list, tick "Show extra aircraft".</p></li><li><strong>Fly it</strong><p>README.txt in the folder says how to take off, and what X-Plane does differently.</p></li></ol></section></>;
}

const spell = (min: number) => (min < 60 ? `${Math.round(min)} minutes` : min < 2880 ? `${say(Math.round((min / 60) * 2) / 2, "")} hours` : `${Math.round(min / 1440)} days`), TIMES: [number, string][] = [[0.5, "Half"], [1, "As written"], [2, "Double"], [3, "Three times"]];
/** What goes in and what to do with it, which is all anybody wants at the stove. */
function Mixing({ b }: { b: Made }) {
  const m = b.m.mix!, [n, setN] = useState(1), share = m.lines.some((l) => l.share !== undefined), measure = m.lines.some((l) => l.measure), g = (v: number) => (v >= 1000 ? say(v / 1000, "kg") : v >= 10 ? `${Math.round(v)} g` : `${Math.round(v * 10) / 10} g`);
  return <><Head title={cap(m.makes)} line={[m.serves && `Serves ${m.serves * n}`, m.work && `${spell(m.work)} of work`, m.wait && `${spell(m.wait)} of waiting`].filter(Boolean).join(", ") + "."} />
    {m.allergens.length > 0 && <p className="u-call">Contains {m.allergens.map(low).join(", ")}.</p>}<div className="r-picks" role="group" aria-label="How much to make">{TIMES.map(([v, name]) => <button key={v} aria-pressed={n === v} onClick={() => setN(v)}>{name}</button>)}</div>
    <table className="b-table u-mix"><thead><tr><th>What goes in</th><th>Weight</th>{measure && <th>Or about</th>}{share && <th>Share</th>}<th>What it's for</th></tr></thead><tbody>{m.lines.map((l) => <tr key={l.name}><td>{cap(l.name)}</td><td>{g(l.g * n)}</td>{measure && <td>{l.measure ? (n === 1 ? l.measure : `${say(n, "")} × ${l.measure}`) : ""}</td>}{share && <td>{l.share === undefined ? "" : `${say(l.share, "")}%`}</td>}<td>{cap(l.role)}</td></tr>)}</tbody></table>
    {!!m.heat?.length && <ul className="u-heat">{m.heat.map((h) => <li key={h.of + h.c}><strong>{h.c} °C</strong>{cap(h.of)}{h.minutes ? `, ${spell(h.minutes)}` : ""}</li>)}</ul>}
    <section className="u-bit"><h2>What to do</h2><ol className="u-do">{b.m.steps.map((x) => <li key={x.title}><strong>{x.title}</strong><p>{x.text}</p></li>)}</ol></section><section className="u-bit"><h2>How long it keeps</h2><p>{cap(m.keeps.replace(/\.?$/, "."))}</p></section></>;
}
/** What's said about a piece, without what the lines mean, which the key shows. */
const unkeyed = (says: string) => says.split(/(?<=\.)\s+/).filter((t) => !/\bdash/i.test(t)).join(" ");
function Pieces({ l }: { l: Flat[] }) {
  return <ul className="u-pieces">{l.map((f) => { const xs = f.line.map((p) => p[0]), ys = f.line.map((p) => p[1]), size = `${Math.round(Math.max(...xs) - Math.min(...xs))} × ${Math.round(Math.max(...ys) - Math.min(...ys))} mm`; return <li key={f.id}><div dangerouslySetInnerHTML={{ __html: piece(f) }} /><strong>{f.name}</strong><p>Cut {f.n}{f.mirror ? ", half of them turned over" : ""}. {STUFF[f.mat].name}{f.t ? `, ${f.t} mm thick` : ""}, {size}.{f.says ? ` ${unkeyed(f.says)}` : ""}{angles(f) && ` ${angles(f)}`}</p>{!!f.folds?.length && <p className="u-key">{(["up", "down"] as const).filter((w) => f.folds!.some((q) => q.way === w)).map((w) => <span key={w}><svg viewBox="0 0 44 6" aria-hidden="true"><line x1="0" y1="3" x2="44" y2="3" stroke="currentColor" strokeWidth="1.6" strokeDasharray={dashed(w, 1.1)} /></svg>{FOLD[w].says}</span>)}</p>}<button className="u-quiet" onClick={() => save(new Blob([piece(f, true)], { type: "image/svg+xml" }), `${slug(f.name)}.svg`)}>Save it full size</button></li>; })}</ul>;
}
/** What was asked for, what it came to, and why. The numbers and the reasons are here at once; the rest is written while you read. */
function PlanSheet({ plan, b, ms, got, wait, photo, go, snag, bad, todo, due, show }: { plan: Plan; b: Made; ms: Measure[]; got: Got; wait: ReactNode; photo: () => PaperInfo; go: (m: "design" | "test") => void } & Doubts) {
  const [pic, setPic] = useState(""); useEffect(() => { const t = setTimeout(() => setPic(photo().picture ?? ""), 30); return () => clearTimeout(t); }, [b]); // eslint-disable-line
  const d = got.docs, log = asBuilt(plan.log, b.kit?.why ?? b.why), only = b.m.only, more = d?.brief.filter((p) => !/^Decision|asked for$|was decided$|^\d+\. Checks$|^\d+\. Changes$/.test(p.title)) ?? [];
  return <><Head title={plan.name} line={plan.ask ? `"${plan.ask}"` : plan.blurb} /><div className="u-sum">{pic ? <img src={pic} alt={`${plan.name}, finished`} /> : <span />}<div><Numbers ms={headline(ms, plan.brief.musts.map((m) => m.id))} />
      {only ? <><p className="u-call">Not one to build.</p><p className="u-dim">{only}</p></> : snag ? <><p className="u-call">Don't build it yet. {snag}</p><button className="b-alt" onClick={() => go("design")}>Put it right</button></> : bad.length ? <><p className="u-call">Look at this before you build it. {inShort(bad[0], 170)}</p><button className="b-alt" onClick={() => show(bad[0])}>{bad.length > 1 ? `Show me, and ${bad.length - 1} more` : "Show me"}</button></> : due ? <><p className="u-call">Hold on before you build it.</p><p className="u-dim">Nothing's wrong so far, and {due === 1 ? "one check is" : `${due} checks are`} still to come.</p></> : <><p className="u-call">{b.m.mix ? "Make some and try it." : "Build one and test it."}</p><p className="u-dim">Nothing in the numbers says it can't work, and {b.m.mix ? "nobody has tasted it yet" : "nothing has been tried for real"}.</p></>}
      {todo.length > 0 && <div className="u-todo"><small>Before you use it</small>{todo.slice(0, 3).map((f) => <button key={f.id} onClick={() => show(f)}><i />{f.name}</button>)}</div>}</div></div>
    {log.length > 0 && <Fold title="What was decided, and why" open><ul className="u-why">{log.map((e, i) => <li key={i} className={`by-${e.who}`}><i /><strong>{e.what}: {e.pick}</strong><p>{e.because}</p></li>)}</ul></Fold>}
    {d ? more.map((p) => <Fold key={p.title} title={bare(p.title)}><Doc html={p.html} /></Fold>) : only ? null : wait}</>;
}
/** Everything to buy, and one price for the lot: the same as on the card and in the plan. */
function Shop({ price, buy, extras, tables, wait, open, kit }: { /** Nothing while it's still being worked out. */ price?: number; buy: ReturnType<typeof rows>; extras: Made["m"]["extras"]; /** The kit's tables, once they're written. */ tables?: Record<string, Row[]>; wait: ReactNode; /** Goes to where the parts are laid out on the boards. */ open: () => void; kit: string }) {
  const [copied, setCopied] = useState(false), full = useMemo(() => (tables ? shopping(tables["parts.csv"] ?? [], tables["materials.csv"] ?? []) : null), [tables]), l = useMemo((): List => full ?? { stuff: [], paint: [], sum: 0, seen: [], buy: [...buy.map((r): Line => ({ no: "", n: String(r.qty), what: r.name, price: r.price, ...(r.varies ? { varies: true } : {}), notes: [r.search && r.search !== r.name ? `Search for ${r.search}` : "", r.note ?? ""].filter(Boolean) })), ...extras.map((x): Line => ({ no: "", n: String(x.qty), what: x.name, price: x.price, notes: [cap(x.why)] }))].sort((p, q) => q.price - p.price) }, [full, buy, extras]);
  const all = price ?? full?.sum, onto = l.stuff.some((r) => /board|sheet|length/.test(r.n)), row = (r: Line, i: number) => <tr key={i}><td>{r.no}</td><td>{r.n}</td><td>{r.what}{r.notes.map((t) => <small key={t}>{t}</small>)}{r.from && (r.from.why ? <details><summary>{r.from.says}</summary><small>{r.from.why}{r.from.page && <> <a href={r.from.page} target="_blank" rel="noreferrer">See it there</a></>}</small></details> : <small>{r.from.says}{r.from.page && <> <a href={r.from.page} target="_blank" rel="noreferrer">See it there</a></>}</small>)}</td><td>{r.varies ? "Varies" : r.price ? usd(r.price) : ""}</td></tr>, head = (t: ReactNode) => <tr className="of"><th colSpan={4}>{t}</th></tr>;
  return <><Head title={all === undefined ? "Shopping list" : `About ${usd(all)} altogether`} line={`${l.seen.length ? `Boards, lengths and cloth are at prices shops asked in ${months(l.seen)}, turned into dollars. The rest is nominal, so check before you buy.` : "Hobby-shop prices, nominal. They're not quotes, so check before you buy."}${[...l.stuff, ...l.buy].some((r) => r.varies) ? " Parts marked Varies depend on the supplier and are left out of the total." : ""}`} />
    <table className="b-table u-shop"><thead><tr><th>No.</th><th>How many</th><th>What</th><th>About</th></tr></thead><tbody>
      {full ? l.stuff.length > 0 && <>{head(<>Material for the parts you make{onto && <button onClick={open}>See how they fit on it</button>}</>)}{l.stuff.map(row)}</> : <>{head("Material for the parts you make")}<tr><td /><td colSpan={3}>{wait}</td></tr></>}
      {l.buy.length > 0 && <>{head("Parts to buy")}{l.buy.map(row)}</>}
      {all !== undefined && <tr className="sum"><td /><td /><td>Altogether, before delivery</td><td>{usd(all)}</td></tr>}
      {l.paint.length > 0 && <>{head("Paint, on top of that")}{l.paint.map(row)}</>}</tbody></table>
    {full && <div className="b-row"><button className="b-alt" onClick={async () => { const whole = listed(l); try { await navigator.clipboard.writeText(whole); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { save(new Blob([whole], { type: "text/plain" }), `${kit}-shopping.txt`); } }}>{copied ? "Copied" : "Copy the list"}</button></div>}</>;
}
