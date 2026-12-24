// The bar over the picture: which side it's seen from, taking it apart, sawing it open, how it's drawn, its parts and where they're made.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { STUFF } from "../machine/stuff";
import { across, type Way } from "../machine/saw";
import { PLAIN, tintOf, type MachineView, type Seat, type Style } from "../machine/view";
import type { Made } from "../studio/plan";
import { ViewCube } from "./ViewCube";
import "./viewbar.css";

export type Tool = "" | "views" | "apart" | "cut" | "show" | "parts";
type Saved = { name: string; seat: Seat; picture?: string };
/** What a saved view is looking at: one face, an edge or a corner. */
const sort = ({ eye, at }: Seat) => { const d = eye.map((x, i) => x - at[i]), far = Math.hypot(...d) || 1, big = d.map((x) => Math.abs(x) / far > 0.3); if (big.filter(Boolean).length !== 1) return big.filter(Boolean).length === 2 ? "Edge" : "Corner"; const i = big.indexOf(true); return [["Front", "Back"], ["Left", "Right"], ["Top", "Bottom"]][i][d[i] > 0 ? 0 : 1]; };
const same = (a: Seat, b: Seat) => Math.hypot(...a.eye.map((x, i) => x - b.eye[i]), ...a.at.map((x, i) => x - b.at[i])) < 0.01 * Math.hypot(...a.eye.map((x, i) => x - a.at[i]));
const AXES = [["Front to back", "X"], ["Side to side", "Y"], ["Top to bottom", "Z"]] as const;
const svg = (d: ReactNode) => <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
const ICON = {
  views: svg(<path d="M10 2.5 17 6.2v7.6l-7 3.7-7-3.7V6.2zM3 6.2 10 10l7-3.800M10 10v7.500" />),
  apart: svg(<path d="M10 2.500 16 5.500 10 8.500 4 5.500zM4 11.500v2.500l5 2.500v-2.500zM16 11.500v2.500l-5 2.500v-2.500z" />),
  cut: svg(<path d="M10 2.500 16.500 6v8L10 17.500 3.500 14V6zM12.800 1.500 7.200 18.500" />),
  show: svg(<><circle cx="10" cy="10" r="7.200" /><path d="M10 2.800a7.200 7.200 0 0 0 0 14.400z" fill="currentColor" stroke="none" /></>),
  eye: svg(<><path d="M1.800 10S4.800 4.800 10 4.800 18.200 10 18.200 10 15.200 15.200 10 15.200 1.800 10 1.800 10z" /><circle cx="10" cy="10" r="2.300" /></>),
  shut: svg(<path d="M3 3l14 14M8 5.100a8 8 0 0 1 2-.3c5.200 0 8.200 5.200 8.200 5.200a14 14 0 0 1-2.300 2.800M12 14.900a8 8 0 0 1-2 .3C4.800 15.200 1.800 10 1.800 10a14 14 0 0 1 3.300-3.600" />),
};

/** One of each kind of part, with every copy's key. In the order the view gives them their colours. */
const kinds = (b: Made) => { const by = new Map<string, { type: string; name: string; keys: string[]; color: string; of: string }>(); for (const i of b.m.items) { const had = by.get(i.type); if (had) had.keys.push(i.key); else by.set(i.type, { type: i.type, name: i.name, keys: [i.key], color: i.bits[0]?.c ?? "#888", of: i.how === "buy" ? "Bought" : i.mat ? STUFF[i.mat].name : "" }); } return [...by.values()]; };

export function ViewBar({ b, view, project, tool, setTool, open, setOpen, cut, setCut, way, setWay, style, setStyle, hidden, setHidden, picked, pick, paint, beds, reset }: {
  b: Made; view: { current: MachineView | null }; project: string | null; tool: Tool; setTool: (t: Tool) => void;
  /** How far apart, 0 to 1. Null when it's all one thing. */ open: number | null; setOpen: (v: number) => void;
  /** How far in the saw is, or null when it's closed up. */ cut: number | null; setCut: (v: number | null) => void; way?: Way; setWay: (w?: Way) => void;
  style: Style; setStyle: (s: Style) => void; hidden: ReadonlySet<string>; setHidden: (s: ReadonlySet<string>) => void;
  picked: string | null; pick: (key: string) => void; /** Opens the colours, if it has any to change. */ paint?: () => void; /** Shows the printer beds and boards, if there's anything to make. */ beds?: () => void; reset: () => void }) {
  const box = useRef<HTMLDivElement>(null), store = `bench.views.${project}`, [saved, setSaved] = useState<Saved[]>([]);
  useEffect(() => { try { setSaved(JSON.parse(localStorage.getItem(store) ?? "[]")); } catch { setSaved([]); } }, [store]);
  const keep = (l: Saved[]) => { setSaved(l); try { localStorage.setItem(store, JSON.stringify(l)); } catch { /* It's only lost when the page closes. */ } };
  // The cube can stay out after the panel's shut. And the saved view being looked at gets a tick.
  const [kept, setKept] = useState(() => { try { return localStorage.getItem("bench.cube") === "kept"; } catch { return false; } }), [here, setHere] = useState("");
  const keepCube = (v: boolean) => { setKept(v); try { localStorage.setItem("bench.cube", v ? "kept" : ""); } catch { /* As above. */ } };
  useEffect(() => { if (tool !== "views") return; const look = () => { const seat = view.current?.seat(); setHere((seat && saved.find((s) => same(s.seat, seat))?.name) || ""); }; look(); const timer = setInterval(look, 200); return () => clearInterval(timer); }, [tool, saved, view]);
  const changed = !!open || cut !== null || hidden.size > 0 || JSON.stringify(style) !== JSON.stringify(PLAIN);
  const toggle = (t: Tool) => { setTool(tool === t ? "" : t); if (t === "cut" && tool !== t && cut === null) { setOpen(0); setCut(0.5); } };
  const now = useRef({ toggle, open, setTool, tool }); now.current = { toggle, open, setTool, tool };
  // F fits it in, E takes it apart, X saws it open. Never while somebody is typing.
  useEffect(() => { const down = (x: KeyboardEvent) => { const t = x.target as HTMLElement | null, k = x.key.toLowerCase(); if (x.metaKey || x.ctrlKey || x.altKey || x.defaultPrevented || document.querySelector("dialog[open]") || t?.closest?.("input, textarea, select, [contenteditable]")) return; if (k === "f") view.current?.fit(); else if (k === "h") view.current?.reset(); else if (k === "e" && now.current.open !== null) now.current.toggle("apart"); else if (k === "x") now.current.toggle("cut"); else if (k === "escape" && now.current.tool) now.current.setTool(""); else return; x.preventDefault(); }; addEventListener("keydown", down); return () => removeEventListener("keydown", down); }, [view]);

  const button = (t: Exclude<Tool, "" | "parts">, says: string, key?: string) => <button className="v-icon" aria-label={says} title={key ? `${says} (${key})` : says} aria-expanded={tool === t} onClick={() => toggle(t)}>{ICON[t]}</button>;
  const pair = (says: string, on: boolean, a: string, c: string, set: (v: boolean) => void) => <div className="v-seg" role="group" aria-label={says}>{[a, c].map((word, i) => <button key={word} aria-pressed={on === !!i} onClick={() => set(!!i)}>{word}</button>)}</div>;
  const sw = (word: string, on: boolean, set: (v: boolean) => void) => <label className="v-row"><span>{word}</span><input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} /></label>;
  const panel = () => {
    if (tool === "views") return <>
      <div className="v-head"><div><h3>Views</h3>
        <button className="v-line" onClick={() => view.current?.reset()}>Home<kbd>H</kbd></button><button className="v-line" onClick={() => view.current?.fit()}>Fit<kbd>F</kbd></button>
        <label className="v-row"><span>Keep cube</span><input type="checkbox" role="switch" className="v-switch" checked={kept} onChange={(e) => keepCube(e.target.checked)} /></label></div><ViewCube view={view} /></div>
      <h4>Saved views</h4>{saved.map((s, i) => <div key={s.name} className={here === s.name ? "v-saved on" : "v-saved"}><button aria-current={here === s.name || undefined} onClick={() => view.current?.sit(s.seat)}>{s.picture ? <img src={s.picture} alt="" /> : <i />}<span>{s.name}<small>{sort(s.seat)}</small></span>{here === s.name && svg(<path d="M4 10.500 8.200 14.500 16 5.500" />)}</button><button className="v-forget" aria-label={`Forget ${s.name}`} title="Forget it" onClick={() => keep(saved.filter((_, j) => j !== i))}>×</button></div>)}
      <button className="v-add" onClick={() => { const seat = view.current?.seat(); if (!seat) return; let n = saved.length + 1; while (saved.some((s) => s.name === `View ${n}`)) n++; keep([...saved, { name: `View ${n}`, seat, picture: view.current?.thumb() }]); }}>{svg(<path d="M10 3.500v13M3.500 10h13" />)}Save this view</button></>;
    if (tool === "apart") return <><h3>Take apart<kbd>E</kbd></h3><label className="v-slide"><output>{Math.round((open ?? 0) * 100)}%</output><input type="range" min={0} max={1} step={0.01} value={open ?? 0} aria-label="How far apart its parts are" onChange={(e) => { setCut(null); setOpen(Number(e.target.value)); }} /></label></>;
    if (tool === "cut") { const cutting = across(b, cut ?? 0.5, way), axis = cutting.n.findIndex((v) => v !== 0) as 0 | 1 | 2, flip = cutting.n[axis] < 0, long = b.hi[axis] - b.lo[axis], best = way ?? { axis, flip };
      return <><h3>Saw it open<kbd>X</kbd></h3>{cut === null ? <button className="v-line" onClick={() => { setOpen(0); setCut(0.5); }}>Cut it</button> : <>
        <div className="v-seg" role="group" aria-label="Which way the cut goes">{AXES.map(([says, letter], i) => <button key={letter} aria-pressed={best.axis === i} title={says} onClick={() => setWay({ axis: i as 0 | 1 | 2, flip: false })}>{says}</button>)}</div>
        <label className="v-slide"><output>{Math.round(long * cut)} mm</output><input type="range" min={0.03} max={0.97} step={0.002} value={cut} aria-label="How far in the cut is" onChange={(e) => setCut(Number(e.target.value))} /></label>
        <div className="v-two"><button className="v-line" onClick={() => setWay({ axis: best.axis, flip: !best.flip })}>Keep the other half</button><button className="v-line" onClick={() => setCut(null)}>Close it up</button></div></>}</>; }
    if (tool === "show") return <><h3>How it's drawn</h3>{pair("Solid or see-through", style.clear, "Solid", "See-through", (v) => setStyle({ ...style, clear: v }))}{pair("Its colours", style.tints, "Real colours", "A colour each", (v) => setStyle({ ...style, tints: v }))}
      {sw("Show edges", style.edges, (v) => setStyle({ ...style, edges: v }))}{sw("Floor grid", style.grid, (v) => setStyle({ ...style, grid: v }))}{paint && <button className="v-line" onClick={() => { setTool(""); paint(); }}>Paint its parts…</button>}</>;
    const list = kinds(b); return <><h3>{list.length === 1 ? "1 part" : `${list.length} kinds of part`}</h3>{hidden.size > 0 && <button className="v-line" onClick={() => setHidden(new Set())}>Show everything again</button>}
      <ul className="v-parts">{list.map((p, i) => { const off = p.keys.every((k) => hidden.has(k)); return <li key={p.type} className={off ? "off" : undefined}><button className="v-name" aria-pressed={!!picked && p.keys.includes(picked)} onClick={() => pick(p.keys[0])}><i style={{ background: style.tints ? tintOf(i) : p.color }} /><span>{p.name}{p.keys.length > 1 && <b> ×{p.keys.length}</b>}</span><small>{p.of}</small></button>
        <button className="v-eye" aria-label={off ? `Show ${p.name}` : `Hide ${p.name}`} aria-pressed={off} title={off ? "Show" : "Hide"} onClick={() => { const next = new Set(hidden); for (const k of p.keys) if (off) next.delete(k); else next.add(k); setHidden(next); }}>{off ? ICON.shut : ICON.eye}</button></li>; })}</ul></>;
  };
  return <div className="v-bar" ref={box}>
    <div className="v-tools" role="toolbar" aria-label="How to look at it">{changed && <button className="v-word" onClick={reset}>Reset</button>}{button("views", "Views")}{open !== null && button("apart", "Take apart", "E")}{button("cut", "Saw it open", "X")}{button("show", "How it's drawn")}<hr />
      <button className="v-word" aria-expanded={tool === "parts"} onClick={() => toggle("parts")}>Parts</button>{beds && <button className="v-word" onClick={() => { setTool(""); beds(); }}>Beds</button>}</div>
    {tool && <div className={`v-panel v-${tool}`}>{panel()}</div>}
    {kept && tool !== "views" && <div className="v-kept"><ViewCube view={view} /></div>}
  </div>;
}
