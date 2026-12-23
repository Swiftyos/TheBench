// Designs made by the AI apps on this computer. The Bench's tools keep them in a folder, and once this page is linked to them it can open those here.
import { useCallback, useEffect, useState } from "react";
import { desk } from "../desk/desk";
import { ask, call, HERE, link, linked, unlink } from "../mcp/client";
import { decodeChip, decodePlan } from "../studio/keep";
import type { ChipPlan } from "../studio/chips";
import type { Plan } from "../studio/plan";

type Listed = { id: string; name: string; says: string; at?: string };
const why = (x: unknown) => (x instanceof Error && x.message ? x.message : "That didn't work.");
/** Nobody can link to anything that's never been set up, so the way in stays small until somebody wants it. */
export function Tools({ open }: { open: (x: Plan | ChipPlan) => void }) {
  const app = desk(), [on, setOn] = useState(linked), [until, setUntil] = useState(0), [code, setCode] = useState(""), [list, setList] = useState<Listed[] | null>(null), [busy, setBusy] = useState(""), [says, setSays] = useState(""), [left, setLeft] = useState(0);
  const run = async (what: string, f: () => Promise<void>) => { setBusy(what); setSays(""); try { await f(); } catch (x) { setSays(why(x)); if (!linked()) setOn(null); } finally { setBusy(""); } };
  const look = useCallback(() => run("Looking for designs", async () => { const r = await call("list_designs"); if (r.failed) throw new Error(r.say); setList((r.data as { designs: Listed[] }).designs); }), []);
  useEffect(() => { if (on && !app) void look(); }, [on, app, look]);
  useEffect(() => { if (!until) return; const tick = () => { const s = Math.max(0, Math.round((until - Date.now()) / 1000)); setLeft(s); if (!s) { setUntil(0); setSays("That code has run out. Ask for another."); } }; tick(); const t = setInterval(tick, 500); return () => clearInterval(t); }, [until]);
  const start = () => run("Asking", async () => { const { seconds } = await ask(HERE, "The Bench in a browser"); setCode(""); setUntil(Date.now() + seconds * 1000); }), join = () => run("Linking", async () => { await link(HERE, code); setUntil(0); setOn(linked()); });
  const show = (d: Listed) => run(`Opening ${d.name}`, async () => { const r = await call("share_design", { id: d.id }), to = (r.data as { link?: string } | undefined)?.link ?? "", x = decodeChip(/#c=([\w-]+)/.exec(to)?.[1] ?? "") ?? decodePlan(/#m=([\w-]+)/.exec(to)?.[1] ?? ""); if (r.failed || !x) throw new Error(r.failed ? r.say : "That design can't be read."); open(x); });
  if (app) return <div className="u-tools"><p>Claude, Cursor and other AI apps can design with the Bench's tools. What they make turns up in your projects.</p><button className="b-alt" onClick={() => void app.connect()}>Connect an AI app</button></div>;
  return <div className="u-tools">
    {on ? <>{list && (list.length ? <ul>{list.slice(0, 12).map((d) => <li key={d.id}><button disabled={!!busy} onClick={() => void show(d)}><strong>{d.name}</strong><span>{d.says}</span></button></li>)}</ul> : <p>Linked. Your AI apps haven't designed anything yet.</p>)}<div className="u-row"><button className="u-quiet" disabled={!!busy} onClick={() => void look()}>Look again</button><button className="u-quiet" disabled={!!busy} onClick={() => void run("Unlinking", async () => { setOn(null); setList(null); await unlink(); })}>Unlink this page</button></div></>
      : until ? <form onSubmit={(x) => { x.preventDefault(); if (code.length === 6) void join(); }}><label htmlFor="u-six">The Bench is showing six digits. Check that the address with them is this page's, and type them here.</label><div className="u-six"><input id="u-six" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={code} onChange={(x) => setCode(x.target.value.replace(/\D/g, ""))} /><button className="b-go" disabled={code.length < 6 || !!busy}>Link</button><small>{left} s</small></div></form>
        : <><p>Claude, Cursor and other AI apps can design with the Bench's tools on this computer. Link this page to open what they make.</p><button className="b-alt" disabled={!!busy} onClick={() => void start()}>Link this page</button></>}
    {busy && <p className="u-run"><i />{busy}…</p>}{says && <p className="u-note">{says}</p>}
  </div>;
}
