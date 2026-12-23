// A gadget on the bench: a box that senses things and does things. Same frame as a machine, with its own rooms.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Concept } from "../concepts";
import { bom, check, decide, memory, total, type Outputs, type Readings } from "../engine";
import { signalsOf } from "../firmware";
import { build, type Build, type Kernel } from "../geometry";
import { save } from "../kit";
import { client } from "../../lib/modelClient";
import { compare, effects, fresh, refine, type Refined } from "../refine";
import { BuildIt, ByHand, Fold, Head, Pages, Plan, TryIt, type Page } from "../rooms";
import { describeRule, logged, sanitize, slug, type Spec } from "../spec";
import { keepPast, past as pastOf } from "../past";
import { isReady, renamed } from "../projects";
import { Stage } from "../stage";
import { Card, cap, Fold as More, Prompt, Title, UndoBar, useLater, type Mode } from "./bits";
import { handOver, unpacked } from "./hand";
import { Papers } from "./MakeIt";
import { useUndoKeys } from "./versions";

type Trial = Refined & { spec: Spec; ask: string };
type Room = "concepts" | "blueprints" | "circuit" | "plan" | "build";
const ROOMS: [Room, string, string][] = [["build", "Build it", "Files, parts, wiring and code, a step at a time"], ["blueprints", "Drawings", "Sheets for whoever makes it"], ["circuit", "Circuit", "What connects to what"], ["plan", "Plan", "Who it's for, what it must do, how to test it"], ["concepts", "Concepts", "Four ways to do the same job"]];
export function GadgetSpace({ id, spec, note: first, change: put, kernel, trouble, ready, mode, go, keepPic, setup, link }: { id: string | null; spec: Spec; note?: string; change: (s: Spec) => void; kernel: Kernel | null; trouble?: string; ready: boolean; mode: Mode; go: (m: Mode) => void; keepPic: (pic: string) => void; setup: () => void; link: (s: Spec) => string }) {
  const [old] = useState(() => pastOf(localStorage, id, spec, sanitize)), [past, setPast] = useState<Spec[]>(old?.l.slice(0, old.n) ?? []), [ahead, setAhead] = useState<Spec[]>(old?.l.slice(old.n + 1).reverse() ?? []), [trial, setTrial] = useState<Trial | null>(null), [busy, setBusy] = useState<AbortController | null>(null), [note, setNote] = useState(first ?? ""), [panel, setPanel] = useState<"" | "adjust">(""), [room, setRoom] = useState<Room>("build"), [page, setPage] = useState(0), [code, setCode] = useState<typeof import("../pack") | null>(null), [stageError, setStageError] = useState("");
  const host = useRef<HTMLDivElement>(null), stage = useRef<Stage | null>(null), shown = trial?.spec ?? spec, change = useCallback((next: Spec) => { setPast((p) => [...p.slice(-40), spec]); setAhead([]); put(next); }, [spec, put]);
  const undo = past.length && !trial && !busy ? () => { setPast(past.slice(0, -1)); setAhead([...ahead, spec]); put(past.at(-1)!); setNote(""); } : undefined, redo = ahead.length && !trial && !busy ? () => { setAhead(ahead.slice(0, -1)); setPast([...past, spec]); put(ahead.at(-1)!); setNote(""); } : undefined; useUndoKeys(undo, redo);
  useEffect(() => { if (!id || isReady(id)) return; const p = { l: [...past, spec, ...[...ahead].reverse()], n: past.length }; let done = false; const save = () => { if (!done) { done = true; keepPast(localStorage, id, p); } }, t = setTimeout(save, 500); addEventListener("pagehide", save); return () => { clearTimeout(t); removeEventListener("pagehide", save); save(); }; }, [past, spec, ahead, id]);
  useEffect(() => { try { stage.current = new Stage(host.current!, { dark: true }); } catch { setStageError("3D needs WebGL, which this browser has turned off. Everything else still works."); } return () => { stage.current?.dispose(); stage.current = null; }; }, []);
  const solid = useCallback((s: Spec): Build | null => { if (!kernel) return null; try { return build(kernel, s); } catch { return null; } }, [kernel]), made = useMemo(() => solid(spec), [solid, spec]), next = useMemo(() => (trial ? solid(trial.spec) : null), [solid, trial]), on = trial ? next : made;
  useEffect(() => { if (!on || !stage.current) return; const wide = innerWidth > 900; stage.current.keep(0, wide ? 380 : 0, wide ? 40 : 60, wide ? 90 : innerHeight * 0.42); stage.current.show(on, shown); if (!trial) { const t = setTimeout(() => { const pic = stage.current?.picture(720, 510, "image/webp"); if (pic) keepPic(pic); }, 300); return () => clearTimeout(t); } }, [on, shown]); // eslint-disable-line
  // Changing by hand is many small moves. They go down as one revision, on the way out.
  const before = useRef(spec), latest = useRef(spec); latest.current = spec; useEffect(() => { if (panel === "adjust") before.current = latest.current; }, [panel, spec.log]); useEffect(() => { if (panel !== "adjust") return; return () => { const now = latest.current, moved = compare(before.current, now); if (moved.length) put(logged(now, "By hand: " + moved.map((c) => c.now ?? `no ${c.was}`).join("; ").toLowerCase())); }; }, [panel]); // eslint-disable-line

  // ---- simulator ----
  const signals = useMemo(() => signalsOf(shown), [shown]), [world, setWorld] = useState<Readings>({}), [outputs, setOutputs] = useState<Outputs>({}), readings = useMemo<Readings>(() => Object.fromEntries(signals.map((s) => [s.id, world[s.id] ?? s.rest])), [signals, world]), mind = useRef(memory());
  useEffect(() => { mind.current = memory(); }, [shown.rules]);
  useEffect(() => { const run = () => { const out = decide(shown.rules, readings, mind.current, performance.now()); setOutputs((old) => (JSON.stringify(old) === JSON.stringify(out) ? old : out)); stage.current?.setState(readings, out); }; run(); const t = setInterval(run, 100); return () => clearInterval(t); }, [shown, readings, on]);

  const send = async (words: string) => { if (!ready) return setup(); const stop = new AbortController(); setBusy(stop); setNote(""); setPanel(""); try { const r = await refine(client, words, spec, stop.signal, () => {}); if (stop.signal.aborted) return; if (!r.spec) setNote(r.note ?? "Nothing changed."); else setTrial({ ...r, spec: r.spec, ask: words }); } catch (x) { if (!stop.signal.aborted) setNote(x instanceof Error ? x.message : "That didn't work. Try again."); } finally { setBusy(null); } };
  const checks = useMemo(() => check(spec, made ? { w: made.layout.w, h: made.layout.h, d: made.layout.d + made.layout.panel } : undefined, made?.watertight), [spec, made]), stop = checks.find((c) => c.level === "stop"), warn = checks.filter((c) => c.level === "warn"), fine = checks.filter((c) => c.level === "ok");

  // ---- papers ----
  useEffect(() => { if (mode === "make" && !code) import("../pack").then(setCode, () => setNote("The drawing tools couldn't load. Reload the page.")); }, [mode, code]);
  const pack = useMemo(() => (code && kernel && made ? code.makePack(kernel, spec, made) : null), [code, kernel, spec, made]), on2 = mode === "make";
  const sheets = useLater(useMemo(() => (pack && on2 && (room === "blueprints" || room === "circuit") ? () => (room === "blueprints" ? pack.drawings() : pack.circuits()) : null), [pack, on2, room])), ideas = useLater(useMemo(() => (pack && on2 && room === "concepts" ? () => ({ list: pack.ideas(), best: pack.best()?.id }) : null), [pack, on2, room])), papers = useLater(useMemo(() => (pack && on2 && room === "plan" ? () => pack.papers() : null), [pack, on2, room]));
  const getKit = useCallback(async () => { if (!code || !pack) return null; try { return await handOver(spec.name, new Uint8Array(await (await code.kit(pack, stage.current?.picture() ?? "", link(spec))).arrayBuffer()), "START-HERE.html"); } catch (x) { return unpacked(x); } }, [code, pack, spec, link]);
  const paper = () => { const wait = <p className="r-line" role="status">Drawing it…</p>; if (room === "build") return <BuildIt spec={spec} grams={made?.grams ?? 0} blocked={stop?.title ?? (made ? undefined : "The shape isn't ready.")} getKit={getKit} />;
    if (room === "concepts") return ideas ? <Pages at={page} go={setPage} wrapFile={(svg) => svg} pages={ideas.list.map((c): Page => ({ id: c.id, title: c.name, about: c.bet, svg: c.svg, file: `${slug(spec.name)}-${c.id}.svg`, extra: <><p className="r-line">{c.id === ideas.best ? "Best score of the four." : ""} {c.id === "C1" ? "This is the one on your bench." : c.risk}</p>{c.id !== "C1" && <button className="u-go" disabled={c.stops.length > 0} onClick={() => { change(logged(c.spec, `Switched to concept: ${c.name}`)); go("design"); }}>{c.stops.length ? c.stops[0] : "Use this one"}</button>}<Fold title="Compare all four"><Scores list={ideas.list} /></Fold></> }))} /> : wait;
    if (room === "plan") return papers ? <Plan spec={spec} change={change} decision={papers.decision}><Fold title="Read the whole plan"><div className="r-doc" dangerouslySetInnerHTML={{ __html: code!.html(papers.prd) }} /></Fold><button className="r-quiet" onClick={() => save(new Blob([papers.prd], { type: "text/markdown" }), slug(spec.name) + "-prd.md")}>Save the plan</button></Plan> : wait;
    return sheets ? <><style>{code!.FONT_CSS}</style><Pages at={Math.min(page, sheets.length - 1)} go={setPage} wrapFile={code!.standalone} pages={sheets.map((d): Page => ({ id: d.id, title: d.title, about: d.about, svg: d.svg, file: `${d.number}-${d.id}.svg` }))} /></> : wait; };

  const card = () => {
    if (trial) { const worse = fresh(spec, trial.spec), moved = made && next ? effects({ spec, build: made }, { spec: trial.spec, build: next }) : [], bad = worse.find((c) => c.level === "stop");
      return <Card title="Keep this?" line={`You asked: "${trial.ask}"`} tone={bad ? "bad" : undefined} label="A change to look over"><ul className="r-diff">{trial.changes.map((c, i) => <li key={i}>{c.was && <del>{c.was}</del>}{c.now ? <ins>{c.now}</ins> : <em>gone</em>}</li>)}</ul>{trial.note && <p className="u-note">{trial.note}</p>}{worse.map((c) => <p key={c.title} className="u-note">{c.title}. {c.detail}</p>)}
        <button className="u-go" disabled={!next || !!bad} onClick={() => { change(logged(trial.spec, trial.ask)); setTrial(null); setNote(""); }}>Keep it</button><button className="u-quiet" onClick={() => setTrial(null)}>No, put it back</button>{moved.length > 0 && <Fold title="What that does to the build"><table className="u-table"><tbody>{moved.map((m) => <tr key={m.label}><td>{m.label}</td><td>{m.was}</td><td>{m.now}</td></tr>)}</tbody></table></Fold>}</Card>; }
    if (mode === "test") return <section className="u-card u-try" aria-label="Test"><TryIt spec={spec} readings={readings} outputs={outputs} set={(id, v) => setWorld((w) => ({ ...w, [id]: v }))} /></section>;
    if (mode === "design" && panel === "adjust") return <Card title="By hand" line="Every drawing, wire and line of code moves with it." close={() => setPanel("")} label="Settings"><ByHand spec={spec} change={change} /></Card>;
    const top = stop ?? warn[0], list = <ul className="u-checks">{[...(stop ? [stop] : []), ...warn, ...fine].map((c) => <li key={c.title} className={c.level}><strong>{c.title}</strong><p>{c.detail}</p></li>)}</ul>;
    if (mode === "analyse") return <Card tone={stop ? "bad" : "good"} title={top ? top.title : "Nothing to worry about"} line={top ? top.detail : "Every check passed."} label="Checks">{list}</Card>;
    return <Card tone={stop ? "bad" : spec.gap ? undefined : "good"} title={stop ? stop.title : spec.gap ? "One thing is missing" : "It checks out"} line={stop ? stop.detail : spec.gap ? `It doesn't have ${spec.gap.replace(/[.\s]+$/, "")}.` : spec.rules.length ? `${cap(describeRule(spec.rules[0])).replace(/\.?$/, ".")}${spec.rules.length > 1 ? ` And ${spec.rules.length - 1} more like that.` : ""}` : "Every check passed."} label="Where it stands"><button className="u-go" onClick={() => go(stop ? "analyse" : "test")}>{stop ? "See what's wrong" : "Try it"}</button>
      {made && <dl className="u-nums"><div><dt>Size</dt><dd>{Math.round(made.layout.w)} × {Math.round(made.layout.h)} × {Math.round(made.layout.d + made.layout.panel)} mm</dd></div><div><dt>Weighs</dt><dd>{Math.round(made.grams)} g</dd></div><div><dt>Parts cost</dt><dd>${total(bom(spec, made.grams)).toFixed(0)}</dd></div></dl>}
      <More title={warn.length ? `${warn.length} to know, ${fine.length} passed` : `${fine.length} checks passed`}>{list}</More><div className="u-row"><button className="u-quiet" onClick={() => setPanel("adjust")}>Adjust by hand</button></div></Card>;
  };
  return <div className={`u-work at-${mode}`}><UndoBar undo={undo} redo={redo} />
    <div className="u-view" ref={host} />{(trouble || stageError || !on) && <div className="u-wait" role="status"><p>{trouble || stageError || (kernel ? "This shape can't be made. Undo the last change." : "Warming up…")}</p>{trouble && <button className="b-alt" onClick={() => location.reload()}>Reload the page</button>}</div>}
    <Title name={spec.name} rename={(n) => change(renamed(spec, n))}>{mode !== "test" && <p>{spec.blurb}</p>}</Title><aside className="u-side">{card()}</aside>
    <footer className="u-foot">{note && <p className="u-note" role="status">{note}<button onClick={() => setNote("")} aria-label="Close">×</button></p>}{mode === "design" && !trial && <Prompt label="What should be different?" hint={hint(spec)} busy={busy ? "Working it out" : undefined} stop={() => busy?.abort()} send={(w) => void send(w)} />}</footer>
    {mode === "make" && <Papers list={ROOMS} at={room} go={(r) => { setRoom(r as Room); setPage(0); }}>{paper()}</Papers>}
  </div>;
}
function hint(spec: Spec): string { return spec.parts.includes("wheels") ? "Drive slower and turn away earlier" : spec.parts.includes("lights") ? "Make the light blue instead" : spec.parts.includes("pump") ? "Water it a bit longer" : spec.parts.includes("buzzer") ? "Make the beep lower" : "Make the case green"; }
function Scores({ list }: { list: Concept[] }) { return <table className="u-table"><thead><tr><th>Concept</th><th>Score</th><th>Cost</th><th>Wires</th><th>Size</th></tr></thead><tbody>{list.map((c) => <tr key={c.id}><td>{c.name}</td><td>{Math.round(c.total * 100)}</td><td>${c.cost.toFixed(0)}</td><td>{c.wires}</td><td>{c.litres.toFixed(2)} L</td></tr>)}</tbody></table>; }
export { Head };
