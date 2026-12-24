// The bar over the picture: which side it's seen from, taking it apart, sawing it open, how it's drawn, its parts and where they're made.
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import * as THREE from "three";
import { STUFF } from "../machine/stuff";
import { joints, span } from "../machine/hand";
import { across, type Way } from "../machine/saw";
import { PLAIN, tintOf, type MachineView, type Seat, type Style } from "../machine/view";
import type { Made } from "../studio/plan";
import { ViewCube } from "./ViewCube";
import "./viewbar.css";

export type Tool = "" | "views" | "move" | "apart" | "cut" | "show" | "parts";
type Saved = { name: string; seat: Seat; picture?: string };
/** What a saved view is looking at: one face, an edge or a corner. */
const sort = ({ eye, at }: Seat) => { const d = eye.map((x, i) => x - at[i]), far = Math.hypot(...d) || 1, big = d.map((x) => Math.abs(x) / far > 0.3); if (big.filter(Boolean).length !== 1) return big.filter(Boolean).length === 2 ? "Edge" : "Corner"; const i = big.indexOf(true); return [["Front", "Back"], ["Left", "Right"], ["Top", "Bottom"]][i][d[i] > 0 ? 0 : 1]; };
const same = (a: Seat, b: Seat) => Math.hypot(...a.eye.map((x, i) => x - b.eye[i]), ...a.at.map((x, i) => x - b.at[i])) < 0.01 * Math.hypot(...a.eye.map((x, i) => x - a.at[i]));
const AXES = [["Front to back", "X"], ["Side to side", "Y"], ["Top to bottom", "Z"]] as const;

/** A number somebody can read or type over, with what it's counted in. */
function Num({ value, unit, label, set }: { value: number; unit: string; label: string; set: (v: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return <label className="v-num"><input type="number" aria-label={label} value={draft ?? value} onChange={(e) => { setDraft(e.target.value); if (e.target.value.trim() && Number.isFinite(Number(e.target.value))) set(Number(e.target.value)); }} onBlur={() => setDraft(null)} /><span>{unit}</span></label>;
}
/** A fat slider, filled up to where it is. */
const Fat = ({ value, min, max, step, label, set }: { value: number; min: number; max: number; step: number; label: string; set: (v: number) => void }) => <input className="v-fat" type="range" min={min} max={max} step={step} value={value} aria-label={label} style={{ "--at": (value - min) / (max - min || 1) } as CSSProperties} onChange={(e) => set(Number(e.target.value))} />;
const svg = (d: ReactNode) => <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
const ICON = {
  views: svg(<path d="M10 2.5 17 6.2v7.6l-7 3.7-7-3.7V6.2zM3 6.2 10 10l7-3.800M10 10v7.500" />),
  move: svg(<path d="M15.800 8A6 6 0 1 0 16 11M16.500 3.500V8H12" />),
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
  // Whatever moves can be dragged in the picture. These do the same for keys, and for parts too small or hidden to catch.
  const movable = joints(b.m, (i) => b.bulk[i].volume), [, setPoses] = useState(0);
  useEffect(() => { const v = view.current; if (!v) return; v.onPose = () => setPoses((n) => n + 1); return () => { v.onPose = undefined; }; }, [view]);
  const changed = !!view.current?.posed || !!open || cut !== null || hidden.size > 0 || JSON.stringify(style) !== JSON.stringify(PLAIN);
  const toggle = (t: Tool) => setTool(tool === t ? "" : t);
  // The take-apart and saw buttons switch it on and off. Each comes back as it was left.
  const last = useRef({ open: 0.75, cut: 0.5 }); if (open) last.current.open = open; if (cut !== null) last.current.cut = cut;
  const apart = (v: number) => { setCut(null); setOpen(v); }, saw = (v: number) => { setOpen(0); setCut(v); };
  const flick = (t: "apart" | "cut", mouse: boolean) => { const on = t === "apart" ? !!open : cut !== null; if (!on) { if (t === "apart") apart(last.current.open); else saw(last.current.cut); setTool(t); return; } if (t === "apart") setOpen(0); else setCut(null); setTool(mouse ? t : ""); };
  // A mouse opens a panel by resting on its button, and it shuts again soon after the mouse has gone.
  const [dragging, setDragging] = useState(false), shutting = useRef(0), pointer = useRef(""), stay = () => clearTimeout(shutting.current);
  const leave = (e: PointerEvent) => { stay(); if (e.pointerType !== "mouse" || e.buttons || dragging || tool === "parts" || box.current?.querySelector("input[type=number]:focus")) return; shutting.current = window.setTimeout(() => setTool(""), 400); };
  useEffect(() => () => clearTimeout(shutting.current), []);
  useEffect(() => { if (cut === null) setDragging(false); }, [cut]);
  const now = useRef({ flick, open, setTool, tool, dragging, setDragging }); now.current = { flick, open, setTool, tool, dragging, setDragging };
  // F fits it in, shift and E takes it apart, X saws it open. Never while somebody is typing.
  useEffect(() => { const down = (x: KeyboardEvent) => { const t = x.target as HTMLElement | null, k = x.key.toLowerCase(); if (x.metaKey || x.ctrlKey || x.altKey || x.defaultPrevented || document.querySelector("dialog[open]") || t?.closest?.("input, textarea, select, [contenteditable]")) return; if (k === "f") view.current?.fit(); else if (k === "h") view.current?.reset(); else if (k === "e" && x.shiftKey && now.current.open !== null) now.current.flick("apart", false); else if (k === "x") now.current.flick("cut", false); else if (k === "escape" && now.current.dragging) now.current.setDragging(false); else if (k === "escape" && now.current.tool) now.current.setTool(""); else return; x.preventDefault(); }; addEventListener("keydown", down); return () => removeEventListener("keydown", down); }, [view]);

  const button = (t: Exclude<Tool, "" | "parts">, says: string, key?: string) => { const switches = t === "apart" || t === "cut";
    return <button className="v-icon" aria-label={says} title={key ? `${says} (${key})` : says} aria-expanded={tool === t} aria-pressed={switches ? (t === "apart" ? !!open : cut !== null) : undefined}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") { stay(); setTool(t); } }} onPointerDown={(e) => { pointer.current = e.pointerType; }}
      onClick={(e) => { const mouse = e.detail > 0 && pointer.current === "mouse"; if (switches) flick(t, mouse); else if (mouse) setTool(t); else toggle(t); }}>{ICON[t]}</button>; };
  const pair = (says: string, on: boolean, a: string, c: string, set: (v: boolean) => void) => <div className="v-seg" role="group" aria-label={says}>{[a, c].map((word, i) => <button key={word} aria-pressed={on === !!i} onClick={() => set(!!i)}>{word}</button>)}</div>;
  const sw = (word: string, on: boolean, set: (v: boolean) => void) => <label className="v-row"><span>{word}</span><input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} /></label>;
  const panel = () => {
    if (tool === "views") return <>
      <div className="v-head"><div><h3>Views</h3>
        <button className="v-line" onClick={() => view.current?.reset()}>Home<kbd>H</kbd></button><button className="v-line" onClick={() => view.current?.fit()}>Fit<kbd>F</kbd></button>
        <label className="v-row"><span>Keep cube</span><input type="checkbox" role="switch" className="v-switch" checked={kept} onChange={(e) => keepCube(e.target.checked)} /></label></div><ViewCube view={view} /></div>
      <h4>Saved views</h4>{saved.map((s, i) => <div key={s.name} className={here === s.name ? "v-saved on" : "v-saved"}><button aria-current={here === s.name || undefined} onClick={() => view.current?.sit(s.seat)}>{s.picture ? <img src={s.picture} alt="" /> : <i />}<span>{s.name}<small>{sort(s.seat)}</small></span>{here === s.name && svg(<path d="M4 10.500 8.200 14.500 16 5.500" />)}</button><button className="v-forget" aria-label={`Forget ${s.name}`} title="Forget it" onClick={() => keep(saved.filter((_, j) => j !== i))}>×</button></div>)}
      <button className="v-add" onClick={() => { const seat = view.current?.seat(); if (!seat) return; let n = saved.length + 1; while (saved.some((s) => s.name === `View ${n}`)) n++; keep([...saved, { name: `View ${n}`, seat, picture: view.current?.thumb() }]); }}>{svg(<path d="M10 3.500v13M3.500 10h13" />)}Save this view</button></>;
    if (tool === "move") return <><h3>Move it</h3><p className="v-hint">Or drag the part itself.</p>{movable.map(({ joint, name }) => { const turns = b.m.links[joint].joint === "hinge", per = turns ? 180 / Math.PI : 1000, [lo, hi] = span(b.m, joint).map((v, i) => (turns && Math.abs(v) > 100 ? (i ? 180 : -180) : v * per)), at = Math.round((view.current?.jointAt(joint) ?? 0) * per);
      return <label key={joint} className="v-slide v-joint"><span>{name}</span><output>{at}{turns ? "°" : " mm"}</output><input type="range" min={lo} max={hi} step={(hi - lo) / 400} value={at} aria-label={`Move ${name}`} onChange={(e) => { setOpen(0); setCut(null); const q = Number(e.target.value) / per; requestAnimationFrame(() => view.current?.setJoint(joint, q)); }} /></label>; })}{view.current?.posed && <button className="v-line" onClick={() => view.current?.unpose()}>Put it back</button>}</>;
    if (tool === "apart") return <><h3>Take apart<kbd>⇧</kbd><kbd>E</kbd></h3>
      <div className="v-amount"><span>Amount</span><Num value={Math.round((open ?? 0) * 100)} unit="%" label="How far apart, out of 100" set={(v) => apart(Math.min(100, Math.max(0, v)) / 100)} /><Fat value={open ?? 0} min={0} max={1} step={0.01} label="How far apart its parts are" set={apart} /></div></>;
    if (tool === "cut") {
      // The position is counted in mm from the middle, so it stays put when the other half is kept.
      const on = cut !== null, share = cut ?? last.current.cut, cutting = across(b, share, way), axis = cutting.n.findIndex((v) => v !== 0) as 0 | 1 | 2, flip = cutting.n[axis] < 0, long = b.hi[axis] - b.lo[axis], best = way ?? { axis, flip }, up = best.flip ? -1 : 1;
      const pos = up * long * (0.5 - share), end = long * 0.47, move = (mm: number) => saw(0.5 - up * Math.min(end, Math.max(-end, mm)) / long);
      return <><h3>Saw it open<kbd>X</kbd></h3><div className="v-cutting"><div>
        <div className="v-field"><span>Position</span>{on ? <Num value={Math.round(pos)} unit="mm" label="Where the cut is, in mm from the middle" set={move} /> : <output>Off</output>}</div>
        <div className="v-field"><span>Axis</span><div className="v-seg" role="group" aria-label="Which way the cut goes">{AXES.map(([says, letter], i) => <button key={letter} aria-pressed={on && best.axis === i} title={says} aria-label={says} onClick={() => { setWay({ axis: i as 0 | 1 | 2, flip: false }); if (!on) saw(last.current.cut); }}>{letter}</button>)}</div></div>
        <div className="v-acts"><button aria-pressed={dragging} disabled={!on} title="Then drag on the picture" onClick={() => setDragging(!dragging)}>Move cut</button><button disabled={!on} title="Keep the other half" onClick={() => { setWay({ axis: best.axis, flip: !best.flip }); saw(1 - share); }}>Flip</button></div>
      </div><div className="v-up"><Fat value={on ? pos : 0} min={-end} max={end} step={long / 500} label="Slide the cut" set={move} /></div></div></>; }
    if (tool === "show") return <><h3>How it's drawn</h3>{pair("Solid or see-through", style.clear, "Solid", "See-through", (v) => setStyle({ ...style, clear: v }))}{pair("Its colours", style.tints, "Real colours", "A colour each", (v) => setStyle({ ...style, tints: v }))}
      {sw("Show edges", style.edges, (v) => setStyle({ ...style, edges: v }))}{sw("Floor grid", style.grid, (v) => setStyle({ ...style, grid: v }))}{paint && <button className="v-line" onClick={() => { setTool(""); paint(); }}>Paint its parts…</button>}</>;
    const list = kinds(b); return <><h3>{list.length === 1 ? "1 part" : `${list.length} kinds of part`}</h3>{hidden.size > 0 && <button className="v-line" onClick={() => setHidden(new Set())}>Show everything again</button>}
      <ul className="v-parts">{list.map((p, i) => { const off = p.keys.every((k) => hidden.has(k)); return <li key={p.type} className={off ? "off" : undefined}><button className="v-name" aria-pressed={!!picked && p.keys.includes(picked)} onClick={() => pick(p.keys[0])}><i style={{ background: style.tints ? tintOf(i) : p.color }} /><span>{p.name}{p.keys.length > 1 && <b> ×{p.keys.length}</b>}</span><small>{p.of}</small></button>
        <button className="v-eye" aria-label={off ? `Show ${p.name}` : `Hide ${p.name}`} aria-pressed={off} title={off ? "Show" : "Hide"} onClick={() => { const next = new Set(hidden); for (const k of p.keys) if (off) next.delete(k); else next.add(k); setHidden(next); }}>{off ? ICON.shut : ICON.eye}</button></li>; })}</ul></>;
  };
  // While the cut is being moved, a drag on the picture slides it the way it points on the screen.
  const slide = (e: PointerEvent) => { const cam = view.current?.camera; if (!e.buttons || !cam || cut === null) return; const n = across(b, cut, way).n, d = new THREE.Vector3(...n).applyQuaternion(cam.quaternion.clone().invert()), flat = Math.hypot(d.x, d.y), by = flat > 0.25 ? (e.movementX * d.x - e.movementY * d.y) / flat : -e.movementY; setCut(Math.min(0.97, Math.max(0.03, cut - by / 400))); };
  return <>
    {dragging && <div className="v-drag" role="presentation" onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={slide} />}
    <div className="v-bar" ref={box} onPointerEnter={stay} onPointerLeave={leave}>
    <div className="v-tools" role="toolbar" aria-label="How to look at it">{changed && <button className="v-word" onClick={reset}>Reset</button>}{button("views", "Views")}{movable.length > 0 && button("move", "Move it")}{open !== null && button("apart", "Take apart", "Shift E")}{button("cut", "Saw it open", "X")}{button("show", "How it's drawn")}<hr />
      <button className="v-word" onPointerEnter={stay} aria-expanded={tool === "parts"} onClick={() => toggle("parts")}>Parts</button>{beds && <button className="v-word" onClick={() => { setTool(""); beds(); }}>Beds</button>}</div>
    {tool && <div className={`v-panel v-${tool}`}>{panel()}</div>}
    </div>
    {kept && <div className="v-kept"><ViewCube view={view} /></div>}
  </>;
}
