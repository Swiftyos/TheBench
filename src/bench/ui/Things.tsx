// Everything the Bench has a drawing of. Find one, open it, and change it like any other design.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Studio } from "../studio/client";
import type { Plan } from "../studio/plan";
import type { Listed } from "../studio/work";
import { find, kindName } from "./find";
import "./things.css";

/** Pictures drawn on this page, for the ones that came without. An empty one can't be drawn. */
const drawn = new Map<string, string>(), line: (() => void)[] = []; let on = 0;
/** Two at a time, so the page stays quick while they come. */
const inTurn = async <T,>(job: () => Promise<T>, signal: AbortSignal): Promise<T> => { if (on > 1) await new Promise<void>((go) => line.push(go)); else on++; try { signal.throwIfAborted(); return await job(); } finally { const next = line.shift(); if (next) next(); else on--; } };
const draw = (studio: Studio, id: string, signal: AbortSignal) => inTurn(async () => { try { const { plan } = await studio.run<{ plan: Plan | null }>({ do: "thing", id }, { signal }), { picture } = await studio.run<{ picture: string }>({ do: "picture", plan: plan!, square: true }, { signal }); drawn.set(id, picture); return picture; } catch (x) { if (!signal.aborted) drawn.set(id, ""); throw x; } }, signal);
/** Its picture, made when the page was built. One that's missing gets drawn when it comes into view. */
function Pic({ studio, id }: { studio: Studio; id: string }) {
  const [src, setSrc] = useState(() => drawn.get(id) ?? `./things/${id}.webp`), box = useRef<HTMLSpanElement>(null), none = !src && drawn.get(id) === "";
  useEffect(() => { const c = box.current; if (src || none || !c) return; let stop = () => {}; const see = new IntersectionObserver((l) => { stop(); if (!l.at(-1)!.isIntersecting) return; const quit = new AbortController(); stop = () => quit.abort(); draw(studio, id, quit.signal).then(setSrc, () => undefined); }); see.observe(c); return () => { see.disconnect(); stop(); }; }, [src, none, id, studio]);
  return <span ref={box} className={none ? "none" : undefined}>{src && <img src={src} alt="" loading="lazy" decoding="async" onError={() => setSrc("")} />}</span>;
}

let all: Listed[] | null = null; /** Where they were, so coming back finds the same place. */ const was = { q: "", kind: "", top: 0 };
export function Things({ studio, open, make }: { studio: Studio; /** Opens one as a design. */ open: (id: string) => Promise<void>; /** Has it designed, when nothing here is called that. */ make: (ask: string) => void }) {
  const [list, setList] = useState(all), [q, setQ] = useState(was.q), [kind, setKind] = useState(was.kind), [busy, setBusy] = useState(""), [bad, setBad] = useState(""), wall = useRef<HTMLDivElement>(null);
  useEffect(() => { if (list) return; let here = true; studio.run<{ things: Listed[] }>({ do: "things" }).then(({ things }) => { all = things; if (here) setList(things); }, () => here && setBad("The list couldn't be loaded. It's usually the connection.")); return () => { here = false; }; }, [list, studio]);
  useEffect(() => { if (list && wall.current) wall.current.scrollTop = was.top; }, [list]);
  const kinds = useMemo(() => { const n = new Map<string, number>(); for (const k of list ?? []) n.set(k.kind, (n.get(k.kind) ?? 0) + 1); return [...n].sort((a, b) => kindName(a[0]).localeCompare(kindName(b[0]))); }, [list]), found = useMemo(() => find(list ?? [], q), [list, q]), shown = kind ? found.filter((k) => k.kind === kind) : found, words = q.trim();
  const look = (to: { q?: string; kind?: string }) => { Object.assign(was, to, { top: 0 }); if (to.q !== undefined) setQ(to.q); if (to.kind !== undefined) setKind(to.kind); if (wall.current) wall.current.scrollTop = 0; };
  const pick = (k: Listed) => { if (busy) return; setBusy(k.id); setBad(""); open(k.id).catch(() => { setBusy(""); setBad(`${k.name} couldn't be opened. Try it again.`); }); };
  const tiles = (l: Listed[]) => <ul>{l.map((k) => <li key={k.id}><button className={busy === k.id ? "t-one busy" : "t-one"} title={k.works} onClick={() => pick(k)}><Pic studio={studio} id={k.id} /><strong>{k.name}</strong></button></li>)}</ul>;
  return <main className="t-all">
    <nav aria-label="Kinds"><h1>Things people make</h1><p>{list ? `${list.length} to start from. ` : ""}Open one and change anything. Then it's yours.</p>
      <input type="search" aria-label="Find one" placeholder="Find one: lamp, tent, kite" value={q} autoFocus={matchMedia("(hover:hover)").matches} onChange={(e) => look({ q: e.target.value, kind: "" })} onKeyDown={(e) => { if (e.key !== "Enter" && e.key !== "ArrowDown") return; e.preventDefault(); wall.current?.querySelector<HTMLButtonElement>(".t-one")?.focus(); }} />
      {list && <><label className="t-pick">Kind<select value={kind} onChange={(e) => look({ kind: e.target.value, q: "" })}><option value="">Everything</option>{kinds.map(([k, n]) => <option key={k} value={k}>{kindName(k)} ({n})</option>)}</select></label>
        <ul>{[["", list.length] as [string, number], ...kinds].map(([k, n]) => <li key={k}><button aria-current={(!words && kind === k) || undefined} onClick={() => look({ kind: k, q: "" })}>{k ? kindName(k) : "Everything"}<small>{n}</small></button></li>)}</ul></>}</nav>
    <div className="t-wall" ref={wall} onScroll={(e) => { was.top = e.currentTarget.scrollTop; }}>
      {bad && <p className="u-note" role="status"><span>{bad}</span></p>}
      {!list ? !bad && <p className="u-wait">Getting the list…</p> : words ? shown.length ? <section><h2>{shown.length === 1 ? "One" : shown.length} for “{words}”</h2>{tiles(shown)}</section>
        : <section className="t-none"><h2>Nothing here is called “{words}”</h2><p>The Bench can design one from your words instead.</p><button className="b-go" onClick={() => make(words)}>Design it</button></section>
        : (kind ? kinds.filter(([k]) => k === kind) : kinds).map(([k]) => <section key={k}><h2>{kindName(k)}</h2>{tiles(shown.filter((x) => x.kind === k))}</section>)}
    </div>
  </main>;
}
