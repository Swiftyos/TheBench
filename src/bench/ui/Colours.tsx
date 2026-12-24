// Colours: every part that can have its own, by the name you'd call it, with ready ones to press and a picker for any other.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import type { Built } from "../machine/model";
import { dyed, getting, grained, nameOf, repaint, SETS, STAINS, SWATCHES, told, wear, type Paints, type Row } from "../machine/paint";
import type { MachineView } from "../machine/view";
import { Card, Fold } from "./bits";

type Hsv = [hue: number, strong: number, light: number];
const toHsv = (c: string): Hsv => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); return [d ? (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 : 0, hi ? d / hi : 0, hi]; };
const toHex = ([h, s, v]: Hsv) => "#" + [5, 3, 1].map((n) => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, "0"); }).join("");
/** A number or a name, typed by hand. */
const typedIn = (t: string, loose = false): string | null => { const x = t.trim().toLowerCase(), m = x.match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/)?.[1]; if (m && (m.length === 6 || loose)) return "#" + (m.length === 6 ? m : [...m].map((c) => c + c).join("")); return [...SWATCHES, ...STAINS].find(([n]) => n.toLowerCase() === x)?.[1] ?? null; };
const within = (v: number) => Math.min(1, Math.max(0, v));

/** Any colour at all: how strong and how light on the square, which one on the strip, or its number typed in. `live` follows the hand and `done` is when it lets go. */
export function Any({ c, live, done }: { c: string; live: (c: string) => void; done: (c: string) => void }) {
  const [hsv, set] = useState(() => toHsv(c)), [typed, setTyped] = useState<string | null>(null), box = useRef<HTMLDivElement>(null), now = toHex(hsv), [h, s, v] = hsv;
  useEffect(() => { if (toHex(hsv) !== c) set(toHsv(c)); }, [c]); // eslint-disable-line
  const to = (x: Hsv, end = false) => { set(x); setTyped(null); (end ? done : live)(toHex(x)); }, drag = (e: PointerEvent, end = false) => { const r = box.current!.getBoundingClientRect(); to([h, within((e.clientX - r.left) / r.width), 1 - within((e.clientY - r.top) / r.height)], end); };
  const keys = (e: KeyboardEvent) => { const d = e.shiftKey ? 0.1 : 0.02, m = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, d], ArrowDown: [0, -d] }[e.key]; if (m) { e.preventDefault(); to([h, within(s + m[0]), within(v + m[1])]); } };
  const read = (t: string, end: boolean) => { const x = typedIn(t, end); if (x) { set(toHsv(x)); (end ? done : live)(x); } if (end) setTyped(null); };
  return <div className="u-any">
    <div ref={box} className="u-shade" style={{ background: `linear-gradient(#0000,#000),linear-gradient(90deg,#fff,hsl(${h} 100% 50%))` }} role="slider" tabIndex={0} aria-label="How strong and how light" aria-valuenow={Math.round(v * 100)} aria-valuetext={`${Math.round(s * 100)}% strong, ${Math.round(v * 100)}% light`}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag(e); }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e); }} onPointerUp={(e) => drag(e, true)} onPointerCancel={() => done(now)} onKeyDown={keys} onKeyUp={(e) => { if (e.key.startsWith("Arrow")) done(now); }}><i style={{ left: `${s * 100}%`, top: `${(1 - v) * 100}%`, background: now }} /></div>
    {/* Moving along the strip does nothing to a grey, so it's made a real colour first. */}
    <input className="u-hue" type="range" min={0} max={359} step={1} value={Math.round(h) % 360} aria-label="Which colour" onChange={(e) => { const n = Number(e.target.value); to(s < 0.06 || v < 0.12 ? [n, 0.72, 0.86] : [n, s, v]); }} onPointerUp={() => done(now)} onKeyUp={() => done(now)} />
    <label><i style={{ background: now }} /><input value={typed ?? now} spellCheck={false} autoComplete="off" maxLength={12} aria-label="Its number or its name" onFocus={(e) => e.target.select()} onChange={(e) => { setTyped(e.target.value); read(e.target.value, false); }} onBlur={(e) => typed !== null && read(e.target.value, true)} onKeyDown={(e) => { if (e.key === "Enter") read(e.currentTarget.value, true); }} /></label>
  </div>;
}

export const Dots = ({ name, of, now, pick, children }: { name: string; of: [string, string][]; now: string; pick: (c: string) => void; children?: React.ReactNode }) => <div className="u-dots" role="group" aria-label={name}>{of.map(([n, c]) => <button key={c} title={n} aria-label={n} aria-pressed={c === now} style={{ background: c }} onClick={() => pick(c)} />)}{children}</div>;

/** `put` keeps a choice. Until then the picture just follows the hand. */
export function Colours({ b, rows, parts, view, at, open, put, close }: { b: Built; rows: Row[]; parts?: Paints; view: RefObject<MachineView | null>; at: string | null; open: (id: string | null) => void; put: (parts: Paints, what: string, pick: string) => void; close: () => void }) {
  const [live, setLive] = useState<{ id: string; c: string } | null>(null), [any, setAny] = useState(false), [over, setOver] = useState<string | null>(null), due = useRef(0), last = useRef({ b, live }), on = rows.find((r) => r.id === at); last.current = { b, live };
  const shows = (p: Paints) => { cancelAnimationFrame(due.current); due.current = requestAnimationFrame(() => view.current?.recolour(repaint(b, p))); };
  const follow = (r: Row, c: string) => { setLive({ id: r.id, c }); shows(dyed(parts, r, c)); }, keep = (r: Row, c: string) => { cancelAnimationFrame(due.current); setLive(null); if (c === r.c) view.current?.recolour(b); else put(dyed(parts, r, c), `${r.name} colour`, c === r.was ? "As designed" : nameOf(c)); };
  // Closed half way through a drag, it goes back to what it was.
  useEffect(() => () => { cancelAnimationFrame(due.current); const v = view.current; v?.hint(null); if (last.current.live) v?.recolour(last.current.b); }, [view]);
  // The rest fades while the pointer is on a name, so it's plain which part that is. What's inside stays in sight for as long as its colours are out.
  const shine = rows.find((r) => r.id === over) ?? (on?.inside ? on : undefined); useEffect(() => { view.current?.hint(shine ? shine.keys : null); }, [shine?.id]); // eslint-disable-line
  const flash = useRef(0), press = (r: Row, touch: boolean) => { setAny(false); open(r.id === at ? null : r.id); if (touch && r.id !== at) { setOver(r.id); clearTimeout(flash.current); flash.current = window.setTimeout(() => setOver(null), 700); } }, how = useRef("mouse");
  return <Card title="Colours" line="Press a part, then give it a colour." close={close} label="Colours">
    <ul className="u-coats">{rows.map((r) => { const c = live?.id === r.id ? live.c : r.c, mine = r.id === at, wood = grained(r, b); return <li key={r.id} className={mine ? "on" : undefined}>
      <button className="u-coat" aria-expanded={mine} onPointerDown={(e) => { how.current = e.pointerType; }} onPointerEnter={(e) => e.pointerType !== "touch" && setOver(r.id)} onPointerLeave={(e) => e.pointerType !== "touch" && setOver(null)} onClick={() => press(r, how.current === "touch")}><i style={{ background: c }} />{r.name}<span>{c === r.c ? told(r, b) : nameOf(c)}</span></button>
      {mine && <div className="u-dye">
        {wood && <><small>Stain</small><Dots name={`Stains for the ${r.name}`} of={STAINS} now={c} pick={(x) => keep(r, x)} /><small>Paint</small></>}
        <Dots name={`Colours for the ${r.name}`} of={SWATCHES} now={c} pick={(x) => keep(r, x)}><button className="any" title="Any colour" aria-label="Any colour" aria-expanded={any} onClick={() => setAny(!any)} /></Dots>
        {any && <Any c={r.c} live={(x) => follow(r, x)} done={(x) => keep(r, x)} />}
        <p>{getting({ ...r, c }, b)}.{r.c !== r.was && <button className="u-quiet" onClick={() => keep(r, r.was)}>As designed</button>}</p>
      </div>}</li>; })}</ul>
    {rows.filter((r) => !r.inside).length > 1 && <Fold title="Sets that go together"><div className="u-sets">{SETS.map((s) => <button key={s.name} onPointerEnter={(e) => e.pointerType !== "touch" && shows(wear(rows, s.c))} onPointerLeave={(e) => { if (e.pointerType !== "touch") shows(parts ?? {}); }} onClick={() => put(wear(rows, s.c), "Colours", s.name)}><span>{s.c.map((c, i) => <i key={i} style={{ background: c }} />)}</span>{s.name}</button>)}</div></Fold>}
    {rows.some((r) => r.c !== r.was) && <button className="u-quiet" onClick={() => put({}, "Colours", "As designed")}>Put every colour back</button>}
  </Card>;
}
