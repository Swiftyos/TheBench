// Ways it could go, side by side: a picture of each, what its numbers come to against today's, and what was changed to get there.
import { useEffect, useState } from "react";
import type { Studio } from "../studio/client";
import type { Measure, Plan } from "../studio/plan";
import { about } from "./bits";

export type Option = { id: string; name: string; says: string; plan: Plan; /** Its own numbers, if they were worked out. */ ms?: Measure[]; changed?: string[] };
/** Pictures drawn already, so going back to a list doesn't draw them again. */
const drawn = new Map<string, string>(), keyOf = ({ log: _, ...p }: Plan) => JSON.stringify(p);
/** A small picture of each, drawn in the background one after another. */
export function usePictures(list: Option[], studio: Studio, on: boolean): Record<string, string> {
  const [, more] = useState(0), all = list.map((o) => keyOf(o.plan)), want = on ? all.join() : "";
  useEffect(() => { if (!want) return; const c = new AbortController(); void (async () => { for (const [i, o] of list.entries()) { if (drawn.has(all[i])) continue; try { const { picture } = await studio.run<{ picture: string }>({ do: "picture", plan: o.plan }, { signal: c.signal }); if (drawn.size > 40) drawn.clear(); drawn.set(all[i], picture); more((n) => n + 1); } catch { if (c.signal.aborted) return; /* No picture. The words still say what it is. */ } } })(); return () => c.abort(); }, [want, studio]); // eslint-disable-line
  return Object.fromEntries(list.flatMap((o, i) => (drawn.has(all[i]) ? [[o.id, drawn.get(all[i])!]] : [])));
}
/** One number, and how far it is from what it was. */
const Shift = ({ m, was }: { m: Measure; was?: Measure }) => { const d = was ? m.value - was.value : 0, by = was && Math.abs(was.value) > 1e-9 ? (100 * d) / Math.abs(was.value) : 0; return <span className="u-shift">{m.label} <b>{about(m.value, m.unit)}</b>{Math.abs(by) >= 1 && <i className={!m.better ? "" : (d > 0) === (m.better === "more") ? "up" : "down"}>{d > 0 ? "+" : "−"}{Math.abs(by) < 10 ? Math.abs(by).toFixed(0) || 1 : Math.round(Math.abs(by))}%</i>}</span>; };
/** `show` picks the few numbers worth reading. `was` is what the design comes to now. */
export function Options({ list, picked, was, show, pick, studio }: { list: Option[]; picked: number; was: Measure[]; show: (ms: Measure[]) => Measure[]; pick: (i: number) => void; studio: Studio }) {
  const pics = usePictures(list, studio, true);
  return <div className="u-opts">{list.map((o, i) => o.id === "as" ? <button key={o.id} className="u-opt as" aria-pressed={i === picked} onClick={() => i !== picked && pick(i)}><strong>{o.name}</strong><span>{show(o.ms ?? []).map((m) => about(m.value, m.unit)).join(", ") || o.says}</span></button> : <button key={o.id} className="u-opt" aria-pressed={i === picked} onClick={() => i !== picked && pick(i)}>
    <span className="pic">{pics[o.id] && <img src={pics[o.id]} alt="" />}</span>
    <span className="told"><strong>{o.name}</strong>{o.ms ? show(o.ms).map((m) => <Shift key={m.id} m={m} was={was.find((x) => x.id === m.id)} />) : <span>{o.says}</span>}{o.changed && o.changed.length > 0 && <small>{o.changed.map((c) => <span key={c}>{c}</span>)}</small>}</span>
  </button>)}</div>;
}
/** The same in small, for a card that's about something else. */
export function Also({ list, open, studio }: { list: Option[]; open: () => void; studio: Studio }) {
  const few = list.slice(0, 3), pics = usePictures(few, studio, true);
  return <div className="u-also"><small>Other versions that work</small><div>{few.map((o) => <button key={o.id} onClick={open}><span>{pics[o.id] && <img src={pics[o.id]} alt="" />}</span>{o.name}</button>)}</div></div>;
}
