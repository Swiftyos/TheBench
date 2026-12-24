// Testing it somewhere real: the machine in a place, with keys to drive it and jobs it can do by itself.
import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { honest } from "../machine/honest";
import { Sim, type Skill, type Task } from "../machine/play";
import { placeName } from "../machine/place";
import { SKIES } from "../machine/weather";
import type { MachineView } from "../machine/view";
import type { Engine } from "../sim/engine";
import type { Made } from "../studio/plan";
import { quietFor } from "./away";
import { cap, Card, Fold, low } from "./bits";
import { Pick } from "./Pick";
import { Real } from "./Real";
import { Sight } from "./Sight";

/** Whether anything on it moves, or it's meant to go somewhere. */
export const lively = ({ m }: Made) => m.drives.length + m.rotors.length + m.wheels.length + m.jets.length > 0 || m.links.some((l) => l.parent >= 0 && l.joint !== "fixed" && l.joint !== "free");
const ALONE = "run itself", sentence = (s: string) => s && cap(s).replace(/[.\s]*$/, "").replace(/([^!?”])$/, "$1.");
export type Driving = ReturnType<typeof useDrive>;
export function useDrive(b: Made | null, e: Engine | null, view: RefObject<MachineView | null>, o: { off: () => void }) {
  const [sim, setSim] = useState<Sim | null>(null), [place, setPlace] = useState(""), [sky, setSky] = useState(""), [turn, setTurn] = useState(0), [hud, setHud] = useState<[string, string][]>([]), [doing, setDoing] = useState(""), [broke, setBroke] = useState(""), [down, setDown] = useState(""), [ask, setAsk] = useState<Skill | null>(null), [todo, setTodo] = useState(""), [did, setDid] = useState(""), [slow, setSlow] = useState(false), /** What the job it's on is, how many there are, and how the last one ended. */ [now, setNow] = useState({ says: "", n: 1, of: 1, end: "" }), told = useRef<Task[]>([]), tried = useRef(new Set<string>());
  const keys = useRef(new Set<string>()), job = useRef(""), pad = useRef<Record<string, number>>({}), /** Which of its eyes is being looked through, and which way it's being pushed: left, then up. */ eye = useRef({ n: 0, push: [0, 0] }), pace = useRef(1); pace.current = slow ? 0.25 : b?.m.play.fast ?? 1;
  useEffect(() => { setPlace(""); setAsk(null); tried.current.clear(); }, [b]);
  useEffect(() => {
    const v = view.current; if (!b || !e || !v) return; let s: Sim; try { s = new Sim(e, b, place || undefined, { weather: SKIES[sky] }); } catch (x) { setBroke(x instanceof Error ? x.message : "It couldn't be set down here."); return; }
    v.enter(s); setSim(s); setBroke(""); setDown(""); setTodo(""); setDid(""); job.current = ""; const was: Record<string, boolean> = {};
    v.onFrame = (dt) => {
      // Left alone for three minutes with nothing to do, it waits where it is. The first touch and it carries on.
      const away = quietFor() > 180000 && !s.auto && !keys.current.size && !Object.keys(pad.current).length; v.asleep = away; if (away) return;
      // Any key takes the wheel back from whatever it was doing by itself.
      for (const k of b.m.play.sticks) { const n = (keys.current.has(k.keys[0]) ? 1 : 0) - (keys.current.has(k.keys[1]) ? 1 : 0) || pad.current[k.id] || 0; if (n && job.current) job.current = ""; if (n && s.auto) { s.stop(); setTodo(""); } if (s.auto) continue; const main = k.at === "x" || k.at === "y" || k.at === "z" || k.at === "r"; if (k.stays) { if (n) { const to = Math.min(1, Math.max(-1, (main ? s.want[k.at as "x"] : s.want.extra[k.at] ?? 0) + n * dt * 0.8)); if (main) s.want[k.at as "x"] = to; else s.want.extra[k.at] = to; } } else if (n || was[k.id]) { if (main) s.want[k.at as "x"] = n; else s.want.extra[k.at] = n; } was[k.id] = !!n; }
      { const x = s.eyes[eye.current.n], [p, q] = eye.current.push, on = (k: string) => Number(keys.current.has(k)); if (x?.gimbal) { const l = p + on("j") - on("l"), u = q + on("i") - on("k"); if (l || u) x.aim(l * 55 * dt, u * 55 * dt); } }
      s.go(dt * pace.current);
    };
    const t = setInterval(() => { const words = s.said ? `“${s.said}”` : s.doing; setHud(s.brain.hud?.() ?? []); setDoing(words); setBroke(s.broke); const at = told.current.length - s.left, t = told.current[at]; /* Tidying up afterwards isn't how it came out. */ if (s.auto && t) setNow((was) => ({ says: b.m.play.skills.find((x) => x.id === t.do)?.says ?? "", n: at + 1, of: told.current.length, end: /^Standing it up/.test(words) ? was.end : words })); const d = s.brain.down?.() ?? ""; setDown(d); if (d && s.auto) s.stop(); if (!s.auto && !s.left) { setTodo(""); if (job.current && !d && !s.broke) setDid(job.current); job.current = ""; } }, 150);
    return () => { clearInterval(t); v.onFrame = undefined; v.asleep = false; setSim(null); o.off(); s.free(); };
  }, [b, e, sky, place, turn]); // eslint-disable-line
  useEffect(() => { if (!b) return; const typing = (x: KeyboardEvent) => x.target instanceof HTMLInputElement || x.target instanceof HTMLSelectElement || x.metaKey || x.ctrlKey, map: Record<string, string> = { ArrowUp: "w", ArrowDown: "s", ArrowLeft: "a", ArrowRight: "d" }, down = (x: KeyboardEvent) => { if (typing(x)) return; const k = map[x.key] ?? x.key.toLowerCase(); if (map[x.key]) x.preventDefault(); keys.current.add(k); }, up = (x: KeyboardEvent) => keys.current.delete(map[x.key] ?? x.key.toLowerCase()), none = () => keys.current.clear(); addEventListener("keydown", down); addEventListener("keyup", up); addEventListener("blur", none); return () => { removeEventListener("keydown", down); removeEventListener("keyup", up); removeEventListener("blur", none); none(); }; }, [b]);
  /** False if there was nothing in the list it knows how to do. */
  const run = useCallback((list: Task[], says = "") => { if (!sim) return false; setAsk(null); setDid(""); sim.run(list); if (!sim.left) return false; told.current = list.filter((t) => sim.brain.skills?.[t.do]); for (const t of told.current) tried.current.add(t.do); setNow({ says: b?.m.play.skills.find((x) => x.id === told.current[0]?.do)?.says ?? "", n: 1, of: told.current.length, end: "" }); setTodo((job.current = says || list.map((t) => name(b, t)).join(", then "))); return true; }, [sim, b]);
  const halt = () => { job.current = ""; sim?.stop(); setTodo(""); setDid(""); };
  const start = (s: Skill) => { if (s.needs) setAsk(s); else run([{ do: s.id }]); }, /* Nobody wants to see a dough dropped. */ skills = b?.m.play.skills.filter((s) => !(b.m.mix && s.id === "drop")) ?? [];
  // Something it could really be told, made from what it knows and what's lying about.
  const things = sim?.place.things.filter((t) => t.kg || t.moves) ?? [], spots = Object.values(sim?.place.spots ?? {}), eg = skills.slice(0, 2).map((s) => (s.needs === "thing" ? things[0] && `${s.name} ${things[0].name}` : s.needs === "spot" ? (things[0] ?? spots[0]) && `${s.name} ${(things[0] ?? spots[0]).name}` : s.needs === "number" ? `${s.name} ${s.usual ?? s.max ?? ""} ${s.unit ?? ""}`.trim() : s.name)).filter((x) => x).map((x, i) => (i ? low(x!) : x)).join(", then ");
  return { sim, view, eye, hud, doing, now, broke, down, /** What it hasn't been put through yet. */ next: skills.find((s) => !s.needs && !tried.current.has(s.id)), up: () => { if (!sim?.brain.up) return setTurn((n) => n + 1); sim.brain.up(); setDown(""); }, ask, setAsk, todo, did, halt, place: sim?.place.id ?? "", places: b?.m.play.places ?? [], move: setPlace, /** The weather, for something that flies out of doors. */ sky, setSky, skies: !!b?.m.play.blown && sim?.place.sky !== "indoors", again: () => setTurn((n) => n + 1), run, start, slow, setSlow, pad, where: sim ? sim.place.name : "", hint: eg ? `${eg}` : "Tell it what to do", chips: skills.filter((s) => s.needs || skills.length > 1 || b!.m.play.self[0]?.do !== s.id).slice(0, 5).map((s): [string, () => void] => [s.name, () => start(s)]), self: () => b && run(b.m.play.self, b.m.play.self.length === 1 ? undefined : ALONE) };
}
const name = (b: Made | null, t: Task) => { const s = b?.m.play.skills.find((x) => x.id === t.do); return s ? `${s.name.toLowerCase()}${t.at ? `: ${t.at}` : ""}` : t.do; };
/** One stick goes both ways, so "turn left" is only half of what it does. */
const both = (n: string) => n.replace(/^Turn left$/, "Turn").replace(/^Left$/, "Sideways").replace(/^Up$/, "Up and down");
export function Drive({ d, b }: { d: Driving; b: Made | null }) { return <><Told d={d} b={b} />{b && d.sim && d.sim.eyes.length > 0 && <Sight key={b.m.name} sim={d.sim} view={d.view} eye={d.eye} />}</>; }
function Told({ d, b }: { d: Driving; b: Made | null }) {
  if (!b) return null; const { sim, ask } = d;
  if (d.broke) return <Card tone="bad" title="That broke it" line={d.broke} label="Test"><button className="u-go" onClick={d.again}>Start again</button></Card>;
  if (d.down) return <Card tone="bad" title={d.down} line={d.todo ? `It was ${low(d.doing || d.todo)}.` : "Pushed a bit too hard."} label="Test"><button className="u-go" onClick={d.up}>Stand it up</button></Card>;
  if (ask && sim) { const spots = Object.entries(sim.place.spots), things = sim.place.things.filter((t) => t.kg || t.moves); return <Card title={ask.name} line={ask.says} close={() => d.setAsk(null)} label="Pick where">{ask.needs === "number" ? <Amount ask={ask} go={(n) => d.run([{ do: ask.id, n }])} /> : <div className="u-picks">{(ask.needs === "thing" ? things.map((t): [string, string] => [t.id, t.name]) : spots.map(([id, s]): [string, string] => [id, s.name])).map(([id, n]) => <button key={id} onClick={() => d.run([{ do: ask.id, at: id }])}>{cap(n)}</button>)}</div>}</Card>; }
  const { self, sticks } = b.m.play, touch = matchMedia("(pointer: coarse)").matches, about = b.m.play.hint.replace(/ on the strength page\b/, " in Analyse"), /* A phone has no R key, so it's told which button that is. */ hint = touch ? about.replace(/\bthe keys\b/, "the buttons").replace(/\b[A-Z]\b/g, (k) => { const s = sticks.find((x) => x.keys.includes(k.toLowerCase())); return s ? `${both(s.name)} ${arrow(s, s.keys[0] === k.toLowerCase())}` : k; }) : about;
  // Something with no motor in it isn't told to do anything. It's what happens to it that counts, and how it ends.
  const still = !sticks.length && !lively(b) && !!d.now.says, /** The one thing to press next. Something that does nothing by itself can do the first thing it knows, as often as they like. */ next = (still && d.did) || !self.length ? d.next ?? (self.length ? undefined : b.m.play.skills.find((s) => !s.needs)) : undefined, by = (d.todo || d.did) === ALONE, same = !d.doing || low(d.now.says).startsWith(low(d.doing)); return <Card tone={d.did ? "good" : undefined} title={d.todo ? (still ? cap(d.now.says) : cap(d.doing || d.todo)) : d.did ? (still && d.now.end ? cap(d.now.end) : "Done") : sticks.length ? "Your turn" : "Ready"} line={d.todo ? (still ? (!same ? sentence(d.doing) : d.now.of > 1 ? `${d.now.n} of ${d.now.of}.` : "Watch what it does.") : by ? "By itself." : `Told to: ${d.todo}`) : d.did ? (still ? sentence(d.now.says) : by ? "It did all of that by itself." : sentence(d.did)) : hint} label="Test">
    <Real h={honest(b.m, sim)} />
    {d.todo ? <button className="b-alt" onClick={d.halt}>Stop</button> : next ? <button className="u-go" onClick={() => d.start(next)}>{cap(next.name)}</button> : self.length > 0 && <button className="u-go" onClick={d.self}>{!sticks.length && (self.length === 1 || !lively(b)) ? cap(self.map((t) => name(b, t)).join(", then ")) : "Let it run itself"}</button>}
    {touch && sticks.length > 0 && <Pads d={d} b={b} />}
    <dl className="u-nums">{d.hud.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {!touch && sticks.length > 0 && <Fold title="Keys" open={!d.todo}><ul className="u-keys">{b.m.play.sticks.map((s) => <li key={s.id}><kbd>{s.keys[0].toUpperCase()}</kbd><kbd>{s.keys[1].toUpperCase()}</kbd>{both(s.name)}</li>)}{d.sim?.eyes.some((x) => x.gimbal) && <><li><kbd>I</kbd><kbd>K</kbd>Camera up and down</li>{d.sim.eyes.some((x) => (x.gimbal?.pan[1] ?? 0) > 0) && <li><kbd>J</kbd><kbd>L</kbd>Turn the camera</li>}</>}</ul></Fold>}
    <div className="u-row">{d.places.length > 1 && <Pick label="Where" value={d.place} list={d.places.map((p) => [p, placeName(p)])} go={d.move} />}{d.skies && <Pick label="Weather" value={d.sky} list={[["", "As it usually is there"], ...Object.entries(SKIES).map(([id, w]): [string, string] => [id, w.name])]} go={d.setSky} />}<button className="u-quiet" aria-pressed={d.slow} onClick={() => d.setSlow(!d.slow)}>{d.slow ? "Normal speed" : "Slow motion"}</button><button className="u-quiet" onClick={d.again}>Start again</button></div>
  </Card>;
}
const arrow = (s: { at: string }, first: boolean) => (s.at === "y" || s.at === "r" ? (first ? "◀" : "▶") : first ? "▲" : "▼");
/** Held buttons for a screen without keys. */
function Pads({ d, b }: { d: Driving; b: Made }) {
  const hold = (id: string, v: number) => ({ onPointerDown: (x: PointerEvent) => { x.currentTarget.setPointerCapture(x.pointerId); d.pad.current[id] = v; }, onPointerUp: () => { delete d.pad.current[id]; }, onPointerCancel: () => { delete d.pad.current[id]; } });
  return <ul className={b.m.play.sticks.length === 4 ? "u-pads four" : "u-pads"}>{b.m.play.sticks.map((s) => { return <li key={s.id}><span>{both(s.name)}</span><button {...hold(s.id, 1)} aria-label={`${s.name}, one way`}>{arrow(s, true)}</button><button {...hold(s.id, -1)} aria-label={`${s.name}, the other way`}>{arrow(s, false)}</button></li>; })}</ul>;
}
function Amount({ ask, go }: { ask: Skill; go: (n: number) => void }) { const [n, setN] = useState(ask.usual ?? ask.min ?? 1); return <label className="u-knob"><span>{ask.name}</span><output>{n} {ask.unit}</output><input type="range" min={ask.min ?? 0} max={ask.max ?? 10} step={((ask.max ?? 10) - (ask.min ?? 0)) / 100} value={n} onChange={(e) => setN(Math.round(Number(e.target.value) * 100) / 100)} /><button className="u-go" onClick={() => go(n)}>Go</button></label>; }
