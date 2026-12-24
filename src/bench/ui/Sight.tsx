// What it sees: a small live picture from whichever camera or distance sensor it has, beside the big one. It can fill the window instead, and a camera on a gimbal can be aimed from here.
import { useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import type { Deck } from "../control/deck";
import { eyeOf } from "../machine/brains/pilot";
import type { Sim } from "../machine/play";
import type { MachineView } from "../machine/view";
import { cap } from "./bits";
import { Pick } from "./Pick";
import { useShots } from "./shots";

const RAD = Math.PI / 360, angle = (n: number, more: string, less: string) => (Math.abs(n) < 0.5 ? "" : `${Math.abs(Math.round(n))}° ${n > 0 ? more : less}`);
export function Sight({ sim, view, eye, deck }: { sim: Sim; /** What it's flown with, when that has buttons for photos and film. */ deck?: Deck | null; view: RefObject<MachineView | null>; eye: RefObject<{ n: number; push: number[] }> }) {
  const [n, setN] = useState(() => Math.min(eye.current.n, sim.eyes.length - 1)), [open, setOpen] = useState(true), [full, setFull] = useState(false), [aim, setAim] = useState(""), [note, setNote] = useState(""), [warm, setWarm] = useState(true), pic = useRef<HTMLCanvasElement>(null), hand = useRef<[number, number] | null>(null), [film, setFilm] = useState(false), [close, setClose] = useState(1);
  const shots = useShots({ deck, view, canvas: () => (inside ? view.current?.canvas : pic.current) ?? null, eye: () => Math.max(0, sim.eyes.indexOf(eyeOf(sim)!)), ready: (on, at) => { setFilm(on); if (on) { setOpen(true); if (!inside) setN(at); } } });
  const x = sim.eyes[n] ?? sim.eyes[0], { kind, wide, tall } = x.sees, W = film ? 960 : 480, H = kind === "camera" ? Math.round((W * Math.tan(tall * RAD)) / Math.tan(wide * RAD)) : 360, g = x.gimbal, inside = full && kind === "camera";
  useEffect(() => { const v = view.current; eye.current.n = n; eye.current.push = [0, 0]; if (!v) return; v.through = inside && open ? n : -1; v.peek = open && pic.current ? { eye: n, canvas: pic.current } : undefined; v.wake(); return () => { v.peek = undefined; v.through = -1; }; }, [sim, n, open, inside, view, eye]);
  useEffect(() => { if (kind !== "camera" || !open) return; const t = setInterval(() => { setClose(x.zoom); if (g) setAim([angle(x.now.tilt, "up", "down"), angle(x.now.pan, "left", "right")].filter(Boolean).join(", ") || "Straight ahead"); }, 120); return () => clearInterval(t); }, [x, g, open, kind]);
  useEffect(() => { setWarm(x.heat); if (!open) return; const say = () => setNote(kind === "camera" ? "" : sim.senses.says(x)); say(); const t = setInterval(say, 1000); return () => clearInterval(t); }, [x, sim, kind, open]);
  if (!open) return <button className="u-eye shut" onClick={() => setOpen(true)}>Show what it sees</button>;
  const push = (l: number, u: number) => ({ onPointerDown: (e: PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); eye.current.push = [l, u]; }, onPointerUp: () => { eye.current.push = [0, 0]; }, onPointerCancel: () => { eye.current.push = [0, 0]; }, onKeyDown: (e: { key: string; repeat: boolean }) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) x.aim(l * 5, u * 5); } });
  // The picture follows the finger, so dragging it down looks up.
  const drag = g ? { onPointerDown: (e: PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); hand.current = [e.clientX, e.clientY]; }, onPointerMove: (e: PointerEvent) => { const was = hand.current, box = e.currentTarget.getBoundingClientRect(); if (!was) return; x.aim(((e.clientX - was[0]) / box.width) * wide, ((e.clientY - was[1]) / box.height) * tall); hand.current = [e.clientX, e.clientY]; }, onPointerUp: () => { hand.current = null; }, onPointerCancel: () => { hand.current = null; } } : {};
  return <section className="u-eye" aria-label="What it sees">
    <header>{sim.eyes.length > 1 ? <Pick bare label="Which one" value={n} list={(film ? [sim.eyes[n]] : sim.eyes).map((q, i): [number, string] => [film ? n : i, cap(q.name)])} go={setN} /> : <strong>{cap(x.name)}</strong>}<button className="u-quiet" onClick={() => setOpen(false)}>Hide</button></header>
    <canvas ref={pic} width={W} height={H} className={g && !inside ? "aims" : ""} role="img" aria-label={inside ? "Seen from outside" : `What the ${x.name} sees`} {...(inside ? {} : drag)} />
    {g && <div className="u-aim"><div>{g.pan[1] > 0 && <button {...push(1, 0)} aria-label="Turn the camera left">◀</button>}<button {...push(0, 1)} aria-label="Tilt the camera up">▲</button><button {...push(0, -1)} aria-label="Tilt the camera down">▼</button>{g.pan[1] > 0 && <button {...push(-1, 0)} aria-label="Turn the camera right">▶</button>}</div><output>{aim}{close > 1.04 ? `, ${close.toFixed(1)}× zoom` : ""}</output></div>}
    {film && <p className="h-on" role="status">● Filming, {shots.long}</p>}
    {shots.last}
    {note && <p className="u-said">{note}</p>}
    <div className="u-row">{x.item.type === "cam-heat" && !inside && <button className="u-quiet" aria-pressed={warm} onClick={() => { x.heat = !warm; setWarm(!warm); }}>{warm ? "Ordinary picture" : "Heat picture"}</button>}{kind === "camera" && <button className="u-quiet" aria-pressed={inside} disabled={film} title={film ? "Stop filming first" : undefined} onClick={() => setFull(!full)}>{inside ? "Back outside" : "Look through it"}</button>}{g && <><button className="u-quiet" onClick={() => x.point(0, 0)}>Straight ahead</button><button className="u-quiet" onClick={() => x.point(0, -90)}>Straight down</button></>}</div>
  </section>;
}
