// Where everything is made: each printer bed and board as the files have it, and what's to be bought.
import { useEffect, useRef, useState } from "react";
import type { Bed } from "../machine/papers/beds";
import type { Studio } from "../studio/client";
import type { Made, Plan } from "../studio/plan";
import { BedView, bought, laid, type Tray } from "./bedScene";
import { Card } from "./bits";
import "./viewbar.css";

/** "Leg ×4", one line for each sort of thing on a bed. */
const on = (b: Bed) => { const n = new Map<string, number>(); for (const p of [...b.prints, ...b.cuts]) n.set(p.name, (n.get(p.name) ?? 0) + 1); return [...n].map(([name, k]) => (k > 1 ? `${name} ×${k}` : name)); };

export function Beds({ plan, b, studio, wide, close, files }: { plan: Plan; b: Made; studio: Studio; wide: boolean; close: () => void; /** Goes to where the files are fetched. */ files: () => void }) {
  const host = useRef<HTMLDivElement>(null), view = useRef<BedView | null>(null), tags = useRef<HTMLDivElement>(null), [beds, setBeds] = useState<Bed[] | null>(null), [trays, setTrays] = useState<Tray[]>([]), [bad, setBad] = useState(""), [again, setAgain] = useState(0);
  useEffect(() => { const c = new AbortController(); setBeds(null); setBad(""); studio.run<{ beds: Bed[] }>({ do: "beds", plan }, { signal: c.signal }).then((r) => !c.signal.aborted && setBeds(r.beds), (x) => !c.signal.aborted && setBad(x instanceof Error ? x.message : "")); return () => c.abort(); }, [plan, studio, again]);
  useEffect(() => { if (!host.current) return; try { view.current = new BedView(host.current, (at) => at.forEach(([x, y], i) => { const t = tags.current?.children[i] as HTMLElement | undefined; if (t) t.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, 2px)`; })); } catch { setBad("3D needs WebGL, which this browser has turned off."); } return () => { view.current?.dispose(); view.current = null; }; }, []);
  useEffect(() => { const v = view.current; if (!v || !beds) return; const l = beds.map((x) => laid(v.gear, x)), buy = bought(v.gear, b); const all = buy ? [...l, buy] : l; setTrays(all); if (all.length) v.show(all); }, [beds, b]);
  useEffect(() => { view.current?.keep(wide ? 380 : 0); }, [wide, trays]);
  const prints = beds?.filter((x) => x.kind === "print").length ?? 0, boards = beds?.filter((x) => x.kind === "cut").length ?? 0, some = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  return <><div className="v-beds" ref={host}><div className="v-tags" ref={tags} aria-hidden="true">{trays.map((t) => <span key={t.name}>{t.name}</span>)}</div></div>
    <aside className="u-side v-side"><Card title="Where it's made" line={!beds ? undefined : [prints && some(prints, "plate to print", "plates to print"), boards && some(boards, "board to cut", "boards to cut")].filter(Boolean).join(", ") || "Nothing here is printed or cut from a flat board."} close={close} label="Where it's made">
      {bad ? <><p className="u-note">The beds couldn't be laid out. {bad}</p><button className="b-alt" onClick={() => setAgain(again + 1)}>Try again</button></> : !beds ? <p className="u-wait-line" role="status">Setting everything out…</p> : <>
        <button className="u-go" onClick={files}>Get the files</button>
        <ul className="v-list">{beds.map((x) => <li key={x.name}><strong>{x.name}</strong><small>{x.of}, {Math.round(x.w)} × {Math.round(x.d)} mm</small><p>{on(x).join(", ")}</p></li>)}</ul>
        <p className="u-dim">Sawn, turned, sewn and moulded parts aren't shown here. Their sheets are under Make.</p></>}
    </Card></aside></>;
}
