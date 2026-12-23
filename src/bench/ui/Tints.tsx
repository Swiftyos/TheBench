// Colours for something small with only a few to choose, a gadget or a chip's board: what takes each one, ready ones to press, and a picker for any other.
import { useEffect, useRef, useState } from "react";
import { nameOf, SWATCHES } from "../machine/paint";
import { Card } from "./bits";
import { Any, Dots } from "./Colours";

export type Tint<K extends string = string> = { id: K; /** What it's on, by the name you'd call it. */ name: string; c: string; /** How to get it in that colour. */ how: string };
/** `live` follows the hand, and `put` is when it lets go. Closed half way through, the picture goes back with `live(null)`. */
export function Tints<K extends string>({ rows, live, put, close }: { rows: Tint<K>[]; live: (x: { id: K; c: string } | null) => void; put: (id: K, c: string) => void; close: () => void }) {
  const [at, setAt] = useState<K | null>(rows[0]?.id ?? null), [any, setAny] = useState(false), [now, setNow] = useState<{ id: K; c: string } | null>(null), due = useRef(0), going = useRef(false), back = useRef(live); back.current = live;
  const show = (x: { id: K; c: string }) => { going.current = true; setNow(x); cancelAnimationFrame(due.current); due.current = requestAnimationFrame(() => live(x)); }, keep = (r: Tint<K>, c: string) => { cancelAnimationFrame(due.current); going.current = false; setNow(null); if (c.toLowerCase() === r.c.toLowerCase()) live(null); else put(r.id, c.toLowerCase()); };
  useEffect(() => () => { cancelAnimationFrame(due.current); if (going.current) back.current(null); }, []);
  return <Card title="Colours" line="Press a part, then give it a colour." close={close} label="Colours"><ul className="u-coats">{rows.map((r) => { const c = now?.id === r.id ? now.c : r.c, mine = r.id === at; return <li key={r.id} className={mine ? "on" : undefined}>
    <button className="u-coat" aria-expanded={mine} onClick={() => { setAny(false); setAt(mine ? null : r.id); }}><i style={{ background: c }} />{r.name}<span>{nameOf(c)}</span></button>
    {mine && <div className="u-dye"><Dots name={`Colours for the ${r.name.toLowerCase()}`} of={SWATCHES} now={c} pick={(x) => keep(r, x)}><button className="any" title="Any colour" aria-label="Any colour" aria-expanded={any} onClick={() => setAny(!any)} /></Dots>{any && <Any c={r.c} live={(x) => show({ id: r.id, c: x })} done={(x) => keep(r, x)} />}<p>{r.how}</p></div>}</li>; })}</ul></Card>;
}
