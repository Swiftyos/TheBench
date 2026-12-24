// Where you land: one line to start something new, and everything you've made under it.
import { lazy, Suspense, useEffect, useState } from "react";
import { ago, nameOf, READY, type Project } from "../projects";
import { sanitize, type Spec } from "../spec";
import type { RadioPlan } from "../radio/plan";
import type { ChipPlan } from "../studio/chips";
import { sanitizeChip, sanitizePlan, sanitizeRadio } from "../studio/keep";
import { isProgram } from "../studio/scad";
import type { Plan } from "../studio/plan";
import { Naming, Notice, Prompt, type Note } from "./bits";

const Shelf = lazy(() => import("./Shelf").then((m) => ({ default: m.Shelf })));
export type ReadyPlan = { id: string; plan: Plan | ChipPlan; pic?: string };
/** What they look like, taken from this page, so the front page has them at once. One that's missing gets drawn when there's a moment. */
const PICS = import.meta.glob<string>("./ready/*.webp", { eager: true, query: "?url", import: "default" });
/** The picture that came with a ready-made one, if it has one. */
export const baked = (id: string): string | undefined => PICS[`./ready/${id.replace(/^ready:/, "")}.webp`];
/** The machines and chips that come with the Bench, fetched once the front page is up. */
export async function readyMade(): Promise<ReadyPlan[]> { const files = import.meta.glob<{ READY?: ReadyPlan[]; READY_PLANS?: ReadyPlan[] }>("../ready.ts"), get = files["../ready.ts"], got = get && (await get()); /* A name of its own, so it's never taken for one of the person's. */ return (got?.READY ?? got?.READY_PLANS ?? []).map((r) => { const id = r.id.replace(/^(ready:)?/, "ready:"), pic = r.pic ?? baked(id); return { ...r, id, ...(pic ? { pic } : {}) }; }); }
const TRY = ["A robot duck that waddles about and looks at people", "A flask that keeps tea hot until the evening", "A lamp that turns red when my room gets too stuffy"];
type Props = { projects: Project[]; ready: ReadyPlan[]; pics: Record<string, string>; note: Note | null; say: (n: Note | null) => void; busy: { says: string; stop: () => void } | null; /** Typed before, and came to nothing. */ words: string; open: (id: string) => void; make: (ask: string) => void; create: (p: Spec | Plan | ChipPlan | RadioPlan) => void; /** A program that draws something, from a file or pasted. */ drawing: (text: string, file?: string) => void; remove: (id: string) => void; rename: (id: string, to: string) => void; copy: (id: string) => void; /** The material library. */ stuff: (id: string | null) => void; /** The library of things people make. */ things: () => void };
export function Home({ projects, ready, pics, note, say, busy, words, open, make, create, drawing, remove, rename, copy, stuff, things }: Props) {
  const [menu, setMenu] = useState<string | null>(null), [naming, setNaming] = useState<string | null>(null), /** The library is a lot of numbers, so it waits until the page itself is up. */ [late, setLate] = useState(false); useEffect(() => { const t = setTimeout(() => setLate(true), 700); return () => clearTimeout(t); }, []);
  useEffect(() => { if (!menu) return; const shut = (x: Event) => { if (x instanceof KeyboardEvent ? x.key === "Escape" : !(x.target as HTMLElement).closest?.(".u-more")) setMenu(null); }; addEventListener("pointerdown", shut); addEventListener("keydown", shut); return () => { removeEventListener("pointerdown", shut); removeEventListener("keydown", shut); }; }, [menu]);
  const card = (id: string, name: string, pic: string | undefined, line: string) => <button className="u-tile" onClick={() => open(id)}><span>{pic && <img src={pic} alt="" loading="lazy" />}</span>{naming !== id && <strong>{name}</strong>}<small>{line}</small></button>;
  /** Something for each project that isn't opening it, out of the way until it's wanted. */
  const more = (p: Project) => { const pick = (name: string, act: () => void) => <button role="menuitem" onClick={() => { setMenu(null); act(); }}>{name}</button>; return <div className="u-more"><button aria-label={`More for ${nameOf(p)}`} aria-haspopup="menu" aria-expanded={menu === p.id} onClick={() => setMenu(menu === p.id ? null : p.id)}>⋯</button>{menu === p.id && <div role="menu">{pick("Rename", () => setNaming(p.id))}{pick("Duplicate", () => copy(p.id))}{pick("Delete", () => remove(p.id))}</div>}</div>; };
  return <main className="u-home">
    <section className="u-ask"><h1>What do you want to make?</h1><Prompt key={words} start={words} label="What do you want to make?" hint="Say it in your own words" busy={busy?.says} stop={busy?.stop} send={make} paste={(t) => isProgram(t) && (drawing(t), true)} chips={projects.length ? undefined : TRY.map((t): [string, () => void] => [t, () => make(t)])} />{!busy && <button className="u-quiet u-or" onClick={things}>or start from something people make</button>}{note && !note.toast && <Notice note={note} close={() => say(null)} />}</section>
    {projects.length > 0 && <section><h2>Your projects</h2><ul className="u-tiles">{projects.map((p) => <li key={p.id}>{card(p.id, nameOf(p), p.pic, `Changed ${ago(p.at) || "a while ago"}`)}{naming === p.id && <Naming name={nameOf(p)} done={(to) => { setNaming(null); if (to.trim()) rename(p.id, to); }} />}{more(p)}</li>)}</ul></section>}
    <section><h2>Designs to start from</h2><p>Open one and change anything. Then it's yours.</p>
      <ul className="u-tiles">{ready.map((r) => <li key={r.id}>{card(r.id, r.plan.name, r.pic ?? pics[r.id], r.plan.blurb)}</li>)}{READY.map((r) => <li key={r.id}>{card(r.id, r.spec.name, pics[r.id] ?? baked(r.id), r.spec.blurb)}</li>)}</ul></section>
    {late && <Suspense fallback={null}><Shelf open={stuff} /></Suspense>}
    <OpenFile onOpen={create} drawing={drawing} />
    {note?.toast && <div className="u-toast"><Notice note={note} close={() => say(null)} /></div>}
  </main>;
}
function OpenFile({ onOpen, drawing }: { onOpen: (s: Spec | Plan | ChipPlan | RadioPlan) => void; drawing: (text: string, file?: string) => void }) {
  const [bad, setBad] = useState(false);
  return <p className="u-file"><label className="u-quiet">Open a project file<input type="file" accept=".json" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { const raw = f.size < 300_000 ? JSON.parse(await f.text()) : null, plan = raw?.radio ? sanitizeRadio(raw) : raw?.chip ? sanitizeChip(raw) : raw?.sort ? sanitizePlan(raw, { theirs: true }) : null; if (!plan && (raw?.v !== 1 || raw.sort || raw.chip || raw.radio)) throw 0; setBad(false); onOpen(plan ?? sanitize(raw)); } catch { setBad(true); } }} /></label><label className="u-quiet" title="An OpenSCAD file. Whatever it draws becomes a design.">Open a drawing<input type="file" accept=".scad,.txt,text/plain" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; setBad(false); if (f) drawing(await f.slice(0, 60_000).text(), f.name); }} /></label>{bad && <span role="status">That isn't a project file from the Bench.</span>}</p>;
}
