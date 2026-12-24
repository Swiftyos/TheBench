// Who decides, as three stops beside the prompt. Moving it says in one sentence what that means, and the page changes at once.
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { hand, PILOTS, usePilot, type Pilot } from "./pilot";
import "./shell.css";

export function Dial() {
  const now = usePilot(), [told, setTold] = useState(false), box = useRef<HTMLDivElement>(null), said = useRef(0), at = PILOTS.findIndex((p) => p.id === now); useEffect(() => () => clearTimeout(said.current), []);
  const to = (p: Pilot) => { hand(p); setTold(true); clearTimeout(said.current); said.current = window.setTimeout(() => setTold(false), 5000); };
  /** The arrow keys go from one to the next, as with any set of choices. */ const key = (x: KeyboardEvent) => { const d = /Right|Up/.test(x.key) ? 1 : /Left|Down/.test(x.key) ? -1 : 0; if (!d || !/^Arrow/.test(x.key)) return; x.preventDefault(); const n = (at + d + PILOTS.length) % PILOTS.length; to(PILOTS[n].id); (box.current?.querySelectorAll("button")[n] as HTMLElement | undefined)?.focus(); };
  return <div className="s-who"><small id="s-who">Who decides</small><div ref={box} className="s-dial" role="radiogroup" aria-labelledby="s-who" onKeyDown={key} style={{ "--at": at } as React.CSSProperties}><i />{PILOTS.map((p) => <button key={p.id} type="button" role="radio" aria-checked={p.id === now} tabIndex={p.id === now ? 0 : -1} title={p.says} onClick={() => to(p.id)}>{p.name}</button>)}</div><p role="status" className={told ? "on" : ""}>{told ? PILOTS[at].says : ""}</p></div>;
}
