// The Bench: say what you want, a small model on this Mac designs it, code builds and tests it. One frame round everything:
// what it's called and four ways to look at it at the top, the thing itself in the middle, one line to type in at the bottom.
import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import QRCode from "qrcode";
import wasmUrl from "manifold-3d/manifold.wasm?url";
import { Wordmark } from "../Wordmark";
import { ModelSetup } from "../components/ModelSetup";
import { useLocalModel } from "../hooks/useLocalModel";
import { client } from "../lib/modelClient";
import { useOffline } from "../lib/offline";
import { design, extractJson } from "./design";
import { desk } from "./desk/desk";
import { MacModel } from "./desk/model";
import { OpenInApp } from "./desk/send";
import { build, loadKernel, type Kernel } from "./geometry";
import { save } from "./kit";
import { findLocalModels, shortName, type Found } from "./localServer";
import { said, type Question } from "./machine/blocks/interview";
import { chip, copy, isReady, KEY, load, machine, nameOf, project, radio, READY, rechip, rename, reradio, same, store, update, type Project } from "./projects";
import { go as reload, leaving, newer, renew, steady, typed } from "./newer";
import { Engine } from "./sim/engine";
import engineUrl from "./sim/engine.wasm?url";
import { decodeSpec, encodeSpec, slug, type Spec } from "./spec";
import { Stage } from "./stage";
import { Studio } from "./studio/client";
import { isChip, saidChip, type ChipPlan } from "./studio/chips";
import { decodeChip, decodePlan, decodeRadio, encodeChip, encodePlan, encodeRadio, sameChip, samePlan, sameRadio } from "./studio/keep";
import { isRadio, type RadioPlan } from "./radio/plan";
import { saidRadio } from "./radio/words";
import { known as heardOf, type Plan } from "./studio/plan";
import { oddsFrom, oddsOf, type Odds } from "./studio/odds";
import { plainly, route } from "./studio/route";
import type { Mind } from "./studio/studio";
import { MODES, UndoSpot, Version, type Mode, type Note } from "./ui/bits";
import { GadgetSpace } from "./ui/Gadget";
import { baked, Home, readyMade, type ReadyPlan } from "./ui/Home";
import { Tools } from "./ui/Tools";

const Library = lazy(() => import("./ui/Materials").then((m) => ({ default: m.Materials })));
const ChipSpace = lazy(() => import("./ui/Chip").then((m) => ({ default: m.ChipSpace })));
const RadioSpace = lazy(() => import("./ui/Radio").then((m) => ({ default: m.RadioSpace })));
const MachineSpace = lazy(() => import("./ui/Machine").then((m) => ({ default: m.MachineSpace })));
/** "1" once a model's been connected here, "0" once it's been disconnected on purpose. */
const AUTO = "palware.bench.local", auto = (v?: string) => { try { if (v !== undefined) localStorage.setItem(AUTO, v); return localStorage.getItem(AUTO); } catch { return null; } };
/** Whether the page itself comes from this computer. A page from anywhere else has to ask the browser's leave to look round here, so it waits until someone wants it to. */
const HERE = /^(localhost|127\.0\.0\.1|\[::1\]|tauri\.localhost)$/.test(location.hostname);
/** A phone, or something like one. */
const SMALL = matchMedia("(pointer: coarse) and (max-width: 900px)").matches;
/** What the model client says when there's nobody at the other end any more. */
const GONE = /Cannot reach|interrupted|HTTP 5|Missing provider/;
const shareBase = () => (import.meta.env.VITE_SHARE_BASE as string | undefined) || location.origin + location.pathname;
type Thing = Spec | Plan | ChipPlan | RadioPlan;
const linkFor = (x: Thing) => (isRadio(x) ? `${shareBase()}#r=${encodeRadio(x)}` : isChip(x) ? `${shareBase()}#c=${encodeChip(x)}` : "sort" in x ? `${shareBase()}#m=${encodePlan(x)}` : `${shareBase()}#b=${encodeSpec(x)}`);
const linked = (): Thing | null => { const h = new URLSearchParams(location.hash.slice(1)); return decodeRadio(h.get("r") ?? "") ?? decodeChip(h.get("c") ?? "") ?? decodePlan(h.get("m") ?? "") ?? decodeSpec(h.get("b") ?? ""); };
const projectOf = (x: Thing): Project => (isRadio(x) ? radio(x) : isChip(x) ? chip(x) : "sort" in x ? machine(x) : project(x)), modeOf = (x: unknown): Mode => MODES.find(([id]) => id === x)?.[0] ?? "design";
/** The project that already has this very design in it. */
const twin = (l: Project[], x: Thing) => l.find((p) => (isRadio(x) ? p.radio && sameRadio(p.radio, x) : isChip(x) ? p.chip && sameChip(p.chip, x) : "sort" in x ? p.plan && samePlan(p.plan, x) : p.spec && same(p.spec, x)));
/** What to start with: your list, a friend's link opened as a project of its own, or whatever was open before a reload. */
function restore(): { projects: Project[]; open: string | null; mode: Mode; lost?: true } {
  const projects = load(localStorage), from = linked(), was = history.state?.open; if (!from) return { projects, open: typeof was === "string" && (isReady(was) || projects.some((p) => p.id === was)) ? was : null, mode: modeOf(history.state?.mode), ...(/^#[bcmr]=/.test(location.hash) ? { lost: true } : {}) };
  const had = twin(projects, from), mine: Project = had ?? projectOf(from); return { projects: had ? projects : [mine, ...projects], open: mine.id, mode: "design" };
}
/** `n` is a new number every time something's opened, so a screen keeps its place while the design on it goes from an idea to a project. */
type Open = { n: number; id: string | null; ask?: string; chip?: boolean; radio?: boolean } | null;

export function Bench() {
  const [first] = useState(restore), [projects, setProjects] = useState(first.projects), [open, setOpen] = useState<Open>(first.open ? { n: 0, id: first.open } : null), [born, setBorn] = useState<{ n: number; id: string } | null>(null), [mode, setMode] = useState<Mode>(first.mode), /** The material library, over whatever was on screen. `null` is the whole list. */ [stuff, setStuff] = useState<string | null | undefined>(() => (linked() ? undefined : history.state?.stuff));
  const [note, setNote] = useState<Note | null>(first.lost ? { says: "That link is damaged or cut short. Ask for it again." } : null), [reading, setReading] = useState<{ says: string; stop: () => void; words: string } | null>(null), [words, setWords] = useState(typed), [pics, setPics] = useState<Record<string, string>>({}), [made, setMade] = useState<ReadyPlan[]>([]);
  const /** The place in the bar for Undo. */ [spot, setSpot] = useState<HTMLElement | null>(null), [kernel, setKernel] = useState<Kernel | null>(null), [e, setE] = useState<Engine | null>(null), [trouble, setTrouble] = useState(""), [found, setFound] = useState<Found[] | null>(null), studio = useMemo(() => new Studio(), []);
  const model = useLocalModel(), offline = useOffline(), ready = model.phase === "ready" && client.ready, setup = useRef<HTMLDialogElement>(null), share = useRef<HTMLDialogElement>(null);
  useEffect(() => { const no = (what: string) => (x: unknown) => { console.error(x); setTrouble(`${what} couldn't load, so nothing can be built or tried. It's usually the connection.`); }; loadKernel(wasmUrl).then(setKernel, no("The solid modeller")); Engine.load(engineUrl).then(setE, no("The simulator")); readyMade().then(setMade, () => undefined); return () => studio.quit(); }, [studio]);

  // A newer Bench has come out while this page was open. The line says which, and goes away if it's not wanted now.
  const [late, setLate] = useState<{ v?: string } | null>(null); useEffect(() => { if (offline.updateReady) void newer().then((x) => x && setLate(x)); }, [offline.updateReady]); useEffect(() => { steady.told = () => setLate({}); if (steady.waiting) setLate({}); return () => { steady.told = () => {}; }; }, []);

  // ---- moving around: the browser's Back button works, and a reload comes back to the same place ----
  const openId = open ? (born?.n === open.n ? born.id : open.id) : null, at = useRef({ open, openId, mode }), visits = useRef(0); at.current = { open, openId, mode }; leaving.words = () => reading?.words ?? (open ? (openId ? "" : open.ask ?? "") : document.querySelector<HTMLInputElement>(".u-home .u-prompt input")?.value ?? "");
  const go = useCallback((to: Omit<NonNullable<Open>, "n"> | null) => { history.pushState({ open: to?.id ?? null, mode: "design" }, ""); setOpen(to && { ...to, n: ++visits.current }); setMode("design"); setNote(null); setStuff(undefined); }, []);
  const look = useCallback((m: Mode) => { if (m === at.current.mode) return; history.pushState({ open: at.current.openId, mode: m }, ""); setMode(m); }, []);
  const materials = useCallback((id: string | null | undefined, over = false) => { const { openId: open, mode } = at.current; history[over ? "replaceState" : "pushState"]({ open, mode, ...(id === undefined ? {} : { stuff: id }) }, ""); setStuff(id); }, []);
  useEffect(() => {
    history.replaceState({ open: first.open, mode: first.mode, ...(stuff === undefined ? {} : { stuff }) }, "", location.pathname + location.search);
    const back = (x: PopStateEvent) => { const id = x.state?.open ?? null; if (id !== at.current.openId) { setOpen(id ? { n: ++visits.current, id } : null); setNote(null); } setMode(modeOf(x.state?.mode)); setStuff(x.state?.stuff); }, hash = () => { if (linked()) location.reload(); };
    addEventListener("popstate", back); addEventListener("hashchange", hash); return () => { removeEventListener("popstate", back); removeEventListener("hashchange", hash); };
  }, []); // eslint-disable-line

  // ---- the list. Everything that changes it goes through `put`, so two changes in a row never miss each other ----
  const all = useRef(projects), put = useCallback((l: Project[]) => { all.current = l; setProjects(l); }, []);
  useEffect(() => { if (!store(projects, localStorage)) setNote({ says: "This browser won't save projects. Download the files to keep one." }); }, [projects]);
  // Another tab has the same list. Whatever it does shows up here, and nothing gets written over.
  useEffect(() => { const heard = (x: StorageEvent) => { if (x.key === KEY && x.newValue) put(load(localStorage)); }; addEventListener("storage", heard); return () => removeEventListener("storage", heard); }, [put]);
  // In the Mac app a connected AI works on the same designs. The list is read again, and if it changed the one that's open, the person says when to look.
  useEffect(() => desk()?.designs.changed((ids) => { const { openId: id } = at.current; put(load(localStorage)); if (!id || !ids.includes(id)) return; if (!all.current.some((p) => p.id === id)) { go(null); setNote({ says: "A connected AI put that design in the Trash.", fine: true }); } else setNote({ says: "A connected AI changed this design.", fine: true, act: ["Show it", () => { setOpen({ n: ++visits.current, id }); setNote(null); }] }); }), [put, go]);
  const now = openId ? projects.find((p) => p.id === openId) ?? null : null, starter = openId && !now ? READY.find((r) => r.id === openId) ?? null : null, given = openId && !now ? made.find((r) => r.id === openId)?.plan ?? null : null, spec = now?.spec ?? starter?.spec, air = now?.radio, silicon = now?.chip ?? (given && isChip(given) ? given : null), plan = now?.plan ?? (given && !isChip(given) ? given : null);
  /** Something new, or a ready-made one that's been changed, gets a place of its own in the list. The screen it's on carries on as it was. */
  const own = useCallback((id: string) => { const { open, openId, mode } = at.current; if (!open || id === openId) return; at.current.openId = id; setBorn({ n: open.n, id }); history.replaceState({ open: id, mode }, ""); }, []), settled = useCallback((u: { projects: Project[]; open: string }) => { if (u.projects !== all.current) put(u.projects); own(u.open); }, [own, put]);
  const start = useCallback((p: Project) => settled({ projects: [p, ...all.current], open: p.id }), [settled]), gone = (id: string | null) => !id || (!isReady(id) && !all.current.some((p) => p.id === id));
  const keep = useCallback((p: Plan, pic?: string) => { const id = at.current.openId; if (!at.current.open) return; if (!id || gone(id)) return start({ ...machine(p), pic }); const r = made.find((x) => x.id === id)?.plan; if (r && !isChip(r) && samePlan(r, p)) return pic ? setPics((m) => ({ ...m, [id]: pic })) : undefined; settled(update(all.current, id, { plan: p, pic })); }, [made, start, settled]);
  const keepRadio = useCallback((r: RadioPlan, pic?: string) => { const id = at.current.openId; if (!at.current.open) return; if (!id || gone(id)) return start({ ...radio(r), pic }); settled(reradio(all.current, id, r, pic)); }, [start, settled]);
  const keepChip = useCallback((c: ChipPlan, pic?: string) => { const id = at.current.openId; if (!at.current.open) return; if (!id || gone(id)) return start({ ...chip(c), pic }); const r = made.find((x) => x.id === id)?.plan; if (r && isChip(r) && sameChip(r, c)) return pic ? setPics((m) => ({ ...m, [id]: pic })) : undefined; settled(rechip(all.current, id, c, pic)); }, [made, start, settled]);
  const change = useCallback((s: Spec) => { const id = at.current.openId; if (id) settled(update(all.current, id, s)); }, [settled]);
  const remove = (id: string) => { const i = all.current.findIndex((p) => p.id === id), p = all.current[i]; if (!p) return; put(all.current.filter((x) => x !== p)); setNote({ says: `Deleted ${nameOf(p)}.`, fine: true, toast: true, act: ["Put it back", () => put([...all.current.slice(0, i), p, ...all.current.slice(i)])] }); };
  const add = (x: Thing) => { const p = projectOf(x); put([p, ...all.current]); go({ id: p.id }); };

  // ---- the model ----
  const later = useRef(""), seeking = useRef<Promise<unknown> | null>(null);
  /** Opens a dialog without putting a ring round its close button. */
  const pop = (d: HTMLDialogElement | null) => { if (d && !d.open) { d.showModal(); d.focus(); } }, ask = useCallback(() => { pop(setup.current); void find(); }, []); // eslint-disable-line
  const find = useCallback(async () => { setFound(null); const list = await findLocalModels(); setFound(list); return list; }, []);
  const connect = useCallback(async (f: Found) => { const { app: _app, ...provider } = f; model.choose("api"); /* choose() settles state first; download() then reads the new choice. */ await new Promise((r) => setTimeout(r, 50)); if (await model.download(provider)) { auto("1"); setup.current?.close(); } }, [model.choose, model.download]);
  /** Looks for one that's running and joins it without being asked, unless it was sent away on purpose. */
  const seek = useCallback(() => (seeking.current ??= (async () => { if (client.ready || auto() === "0" || (!HERE && auto() !== "1")) return; const l = await find(); if (l[0] && !client.ready) await connect(l[0]); })().finally(() => { seeking.current = null; })), [find, connect]);
  useEffect(() => { void seek(); const back = () => { if (!document.hidden) void seek(); }; addEventListener("focus", back); return () => removeEventListener("focus", back); }, []); // eslint-disable-line
  /** Nobody at the other end. Whatever's going on carries on with the usual choices, and the person is told. */
  const missing = useCallback(async () => { setNote({ says: "The model stopped answering, so the usual choices were used for the rest.", act: ["Connect a model", ask], lost: true }); if (!(await findLocalModels()).length) model.cancel(); }, [ask, model.cancel]);
  /** The last thing it said something is. Two places want to know, and once is enough to ask. */
  const known = useRef<{ ask: string; a: Record<string, unknown> } | null>(null), put1 = useCallback(async (q: Question, signal?: AbortSignal) => extractJson(await client.stream("generate", q.messages, { maxNewTokens: 260, schema: q.schema, signal })) as Record<string, unknown>, []);
  /** How likely it is to give each of a few answers. A server that doesn't tell is simply asked. */
  const odds = useCallback<Odds>(async (q, signal) => { const at = client["provider"]; try { return await (at ? oddsFrom(at) : oddsOf({ ask: put1 }))(q, signal); } catch (x) { if (signal?.aborted) throw x; if (at && !/fetch|network|load failed/i.test(String(x)) && !GONE.test(String(x))) return oddsOf({ ask: put1 })(q, signal); void missing(); throw x; } }, [put1, missing]);
  const mind = useMemo<(Mind & { odds: Odds }) | null>(() => (ready ? { odds, name: shortName(client.modelName), ask: async (q: Question, signal) => { if (q.id === "what" && known.current?.ask === q.messages.at(-1)?.content) return known.current!.a; try { return await put1(q, signal); } catch (x) { if (!signal?.aborted && GONE.test(String(x))) void missing(); throw x; } } } : null), [ready, model.phase, missing, odds]);

  // ---- something new ----
  /** Something it won't make, or can't yet. That's an answer and not a fault, so the words go back in the box, and if there's something near enough it's one press away. */
  const declined = (says: string, words: string) => { const near = /nearest it can make is (.+?)\.(?: |$)/.exec(says)?.[1]; setWords(words); setNote({ says: says.replace(/ Ask for that if it would do\.$/, ""), fine: true, act: near ? [`Make ${near}`, () => void make(near)] : undefined }); };
  /** `alone` goes on without a model, when the words themselves say what it is. */
  const make = useCallback(async (words: string, alone = false) => {
    const sure = plainly(words, alone); if (sure?.to === "no") return declined(sure.says, words); const stop = new AbortController(), over = () => setReading(null), wait = (says: string) => setReading({ says, words, stop: () => { stop.abort(); over(); setWords(words); } }); setWords("");
    if (!client.ready && !alone && seeking.current) { wait("Looking for a model"); await seeking.current; over(); if (stop.signal.aborted) return; }
    if (!client.ready && !alone) { later.current = words; return ask(); }
    setNote(null); studio.warm(); if (sure) return go({ id: null, ask: words, ...(sure.to === "chip" ? { chip: true } : sure.to === "radio" ? { radio: true } : {}) });
    wait(`Reading "${words}"`); try { const r = await route(words, { ask: put1, box: (w, signal) => design(client, w, signal), signal: stop.signal }); if (stop.signal.aborted) return; if (r.to === "no") return declined(r.says, words); if (r.to === "box") return add(r.spec); if (r.to === "studio" && r.what) known.current = { ask: words, a: r.what }; go({ id: null, ask: words, ...(r.to === "chip" ? { chip: true } : r.to === "radio" ? { radio: true } : {}) }); }
    catch (x) { if (stop.signal.aborted) return; setWords(words); setNote({ says: GONE.test(String(x)) ? "The model stopped answering." : `That didn't work. ${x instanceof Error ? x.message : ""}`, act: ["Try again", () => void make(words)] }); if (GONE.test(String(x)) && !(await findLocalModels()).length) model.cancel(); } finally { over(); }
  }, [ask, go, studio, model.cancel]); // eslint-disable-line
  useEffect(() => { if (ready && later.current) { const w = later.current; later.current = ""; void make(w); } }, [ready]); // eslint-disable-line
  /** Closing the card without a model gives the words back. */
  const shut = () => { if (client.ready || !later.current) return; setWords(later.current); later.current = ""; }, failed = useCallback((says: string, fine?: true) => { const w = at.current.open?.ask ?? ""; go(null); if (fine) return declined(says, w); setWords(w); if (says) setNote({ says }); }, [go]); // eslint-disable-line

  // The list draws its own pictures of the gadgets, one at a time, on a stage nobody sees.
  useEffect(() => { if (open || !kernel) return; const todo = [...all.current.filter((p) => p.spec && !p.pic).map((p) => ({ id: p.id, spec: p.spec! })), ...READY.filter((r) => !pics[r.id] && !baked(r.id))]; if (!todo.length) return; let quit = false; const box = document.createElement("div"); box.style.cssText = "position:fixed;left:-2000px;width:480px;height:340px"; document.body.append(box); let stage: Stage | null = null; try { stage = new Stage(box, { dark: true }); } catch { box.remove(); return; }
    const next = () => { const it = todo.shift(); if (!it || quit) { stage?.dispose(); stage = null; box.remove(); return; } try { stage!.show(build(kernel, it.spec), it.spec); const pic = stage!.picture(720, 510, "image/webp"); if (isReady(it.id)) setPics((m) => ({ ...m, [it.id]: pic })); else put(all.current.map((p) => (p.id === it.id ? { ...p, pic } : p))); } catch { /* no picture for this one */ } setTimeout(next, 15); }; const t = setTimeout(next, 60); return () => { quit = true; clearTimeout(t); stage?.dispose(); stage = null; box.remove(); }; }, [open, kernel]); // eslint-disable-line

  // Machines that came from a file, a tool or a newer page may have no picture yet. A worker draws those one by one while the list is up.
  useEffect(() => { if (open) return; const quit = new AbortController(), todo = [...all.current.flatMap((p) => (p.plan && !p.pic && heardOf(p.plan) ? [{ id: p.id, plan: p.plan }] : [])), ...made.flatMap((r) => (r.pic || pics[r.id] || isChip(r.plan) ? [] : [{ id: r.id, plan: r.plan }]))]; if (!todo.length) return;
    void (async () => { await new Promise((r) => setTimeout(r, 900)); for (const it of todo) { if (quit.signal.aborted) return; try { const { picture: pic } = await studio.run<{ picture: string }>({ do: "picture", plan: it.plan }, { signal: quit.signal }); if (quit.signal.aborted) return; if (isReady(it.id)) setPics((m) => ({ ...m, [it.id]: pic })); else put(all.current.map((p) => (p.id === it.id && p.plan === it.plan ? { ...p, pic } : p))); } catch { /* no picture for this one */ } } })(); return () => quit.abort(); }, [open, made]); // eslint-disable-line

  const what: Thing | undefined = plan ?? silicon ?? air ?? spec, title = what?.name ?? "", modelName = ready ? shortName(client.modelName) : model.phase === "downloading" || model.phase === "checking" ? "Loading model…" : "Connect a model", showing = open !== null && (openId === null || !!what);
  const same4 = { id: openId, studio, mind, mode, go: look, setup: ask, note, say: setNote, stuff: materials, failed }, warming = <p className="u-wait">Warming up…</p>, plain = later.current && (saidChip(later.current) || saidRadio(later.current) || said(later.current).sort) ? later.current : "";
  return <UndoSpot.Provider value={spot}><div className="bench">
    <header className="u-top">{stuff !== undefined ? <button className="u-back" onClick={() => materials(undefined)} aria-label="Back"><span>‹</span> {showing ? title || "Back" : "Projects"}</button> : showing ? <div className="u-left"><button className="u-back" onClick={() => go(null)} aria-label="All projects"><span>‹</span> Projects</button><span className="u-undo" ref={setSpot} /></div> : <div className="u-left"><a className="wordmark" href="./"><Wordmark name="Protoran Bench" /></a><span className="u-name"><Version /></span></div>}
      {showing && stuff === undefined ? <nav aria-label="Ways to look at it">{MODES.map(([id, name]) => <button key={id} aria-current={mode === id ? "page" : undefined} disabled={!openId && id !== "design"} onClick={() => look(id)}>{name}</button>)}</nav> : stuff !== undefined ? <span className="u-name"><strong>Protoran Bench</strong><Version /></span> : <span />}
      <div><button className="u-model" onClick={ask} title="The model that does the designing"><i className={ready ? "on" : ""} />{modelName}</button>{showing && stuff === undefined && what && openId && <button className="u-share" onClick={() => pop(share.current)} aria-label="Share"><svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 9.5V2M5.2 4.6 8 1.8l2.8 2.8M4.8 7H3.5v6.8h9V7h-1.3" /></svg><span>Share</span></button>}</div></header>
    {stuff !== undefined && <Safe key="stuff"><Suspense fallback={warming}><Library at={stuff} go={(id) => { if (id !== stuff) materials(id, !(stuff === null && id)); }} /></Suspense></Safe>}
    <div className="u-page" hidden={stuff !== undefined}><Safe key={open?.n ?? "home"}>{!showing ? <Home projects={projects} stuff={materials} ready={made} pics={pics} note={note} say={setNote} busy={reading} words={words} open={(id) => go({ id })} make={(w) => void make(w)} create={add} remove={remove} rename={(id, to) => put(all.current.map((p) => (p.id === id ? rename(p, to) : p)))} copy={(id) => { const l = all.current, i = l.findIndex((p) => p.id === id); if (i >= 0) put([...l.slice(0, i), copy(l[i], l), ...l.slice(i)]); }} />
      : spec ? <GadgetSpace key={open!.n} id={openId} spec={spec} change={change} kernel={kernel} trouble={trouble} ready={ready} mode={mode} go={look} keepPic={(pic) => { const id = at.current.openId; if (id && isReady(id)) setPics((m) => ({ ...m, [id]: pic })); else if (all.current.some((p) => p.id === id && p.pic !== pic)) put(all.current.map((p) => (p.id === id ? { ...p, pic } : p))); }} setup={ask} link={linkFor} />
        : <Suspense fallback={warming}>{air || open!.radio ? <RadioSpace key={open!.n} {...same4} ask={open!.ask} plan={air ?? null} keep={keepRadio} link={linkFor} /> : silicon || open!.chip ? <ChipSpace key={open!.n} {...same4} ask={open!.ask} plan={silicon} keep={keepChip} link={linkFor} /> : <MachineSpace key={open!.n} {...same4} ask={open!.ask} plan={plan} pic={now?.pic ?? (openId ? pics[openId] ?? made.find((r) => r.id === openId)?.pic : undefined)} kernel={kernel} e={e} trouble={trouble} keep={keep} link={linkFor} />}</Suspense>}</Safe></div>
    {late && <p className="u-note fine u-update" role="status"><span>{late.v ? `Version ${late.v}` : "A newer Bench"} is ready. Your designs stay as they are.</span><button className="u-act" onClick={() => reload()}>Reload</button><button onClick={() => setLate(null)} aria-label="Not now">×</button></p>}
    <dialog ref={setup} tabIndex={-1} className="u-dialog" aria-label="Model" onClose={shut}><button className="u-x" onClick={() => setup.current?.close()} aria-label="Close">×</button>
      {ready ? <><h2>{shortName(client.modelName)}</h2><p>Connected on {model.device}. It reads your words and makes the choices. Code does the sums.</p><button className="u-quiet" onClick={() => { auto("0"); model.cancel(); void find(); }}>Disconnect</button></> : <>
        <h2>The model that designs</h2><p>It reads your words and makes the choices. {SMALL ? "" : "It runs on this computer, and nothing you type leaves it."}</p>
        {found === null ? <p className="u-run"><i />Looking for one that's running…</p> : model.phase === "downloading" && model.model === "api" ? <p className="u-run"><i />Connecting…</p> : found.length ? found.map((f) => <button key={f.baseUrl + f.model} className="u-opt" onClick={() => void connect(f)}><strong>{shortName(f.model)}</strong><span>Running in {f.app}</span></button>)
          : SMALL ? <><p>They're made for a computer, so a phone can't run one. Open the Bench on a computer, or use an API below.</p><button className="u-go" onClick={() => void find().then((l) => l[0] && connect(l[0]))}>Look again</button></> : desk() ? <MacModel on={(f) => void connect(f)} /> : <><p>None is running yet. With llama.cpp installed, paste one of these into Terminal and wait for it to load. It downloads the model the first time.</p>
            <Copy label="Best results, 2.8 GB" text="llama-server -hf Nanbeige/Nanbeige4.3-3B-GGUF:Q4_K_M --port 9931 -c 8192" /><Copy label="Smallest and fastest, 1.1 GB" text="llama-server -hf LiquidAI/LFM3-1.7B-GGUF:Q4_K_M --port 9931 -c 8192" /><button className="u-go" onClick={() => void find().then((l) => l[0] && connect(l[0]))}>Look again</button></>}
        {model.error && <p className="u-note">{model.error}</p>}
        <div className="u-without"><strong>Without one</strong><p>Open any design and you can still change it by hand, drive it, analyse it and get everything to make it. New ideas and changes in words need a model.</p>{plain && <button className="b-alt" onClick={() => { later.current = ""; setup.current?.close(); void make(plain, true); }}>Design this one with the usual choices</button>}</div>
        <details className="u-fold"><summary>Run one inside the browser, or use an API</summary><ModelSetup model={model.model} phase={model.phase} status={model.status} error="" device={model.device} onChoose={model.choose} onDownload={model.download} onCancel={model.cancel} /></details></>}
      {!SMALL && <details className="u-fold"><summary>Designs from your AI apps</summary><Tools open={(x) => { setup.current?.close(); const had = twin(all.current, x); if (had) go({ id: had.id }); else add(x); }} /></details>}</dialog>
    <dialog ref={share} tabIndex={-1} className="u-dialog" aria-label="Share"><button className="u-x" onClick={() => share.current?.close()} aria-label="Close">×</button>{what && <ShareCard x={what} name={title} />}</dialog>
  </div></UndoSpot.Provider>;
}
/** If a screen breaks, the frame round it stays and says so. Only a class can catch that. A page older than its server can't fetch its screens, so it looks for a newer one first. */
class Safe extends Component<{ children: ReactNode }, { broke?: "looking" | "yes" }> {
  state: { broke?: "looking" | "yes" } = {}; static getDerivedStateFromError() { return { broke: "looking" as const }; }
  componentDidCatch(x: unknown) { console.error(x); void renew().then((going) => !going && this.setState({ broke: "yes" })); }
  render() { const { broke } = this.state; return !broke ? this.props.children : <div className="u-wait" role="status"><p>{broke === "looking" ? "Warming up…" : "This screen stopped working. Everything you've made is still saved."}</p>{broke === "yes" && <button className="b-alt" onClick={() => location.reload()}>Reload the page</button>}</div>; }
}
function Copy({ label, text }: { label: string; text: string }) {
  const [done, setDone] = useState(false);
  return <div className="u-copy"><span>{label}</span><code>{text}</code><button className="u-quiet" onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* select it by hand */ } }}>{done ? "Copied" : "Copy"}</button></div>;
}
function ShareCard({ x, name }: { x: Thing; name: string }) {
  const link = linkFor(x), here = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])/.test(link), [qr, setQr] = useState<{ url: string; wide: boolean } | null>(null), [big, setBig] = useState(false);
  // On this computer alone a code is no use: a phone would look for the page on itself. A long link makes small dots, so it's shown as wide as it goes.
  useEffect(() => { setQr(null); setBig(false); if (here) return; try { const wide = QRCode.create(link, { errorCorrectionLevel: "L" }).modules.size > 90; QRCode.toDataURL(link, { margin: 2, width: wide ? 1120 : 560, errorCorrectionLevel: "L", color: { dark: "#141411", light: "#f3efde" } }).then((url) => setQr({ url, wide }), () => setBig(true)); } catch { setBig(true); } }, [link, here]);
  return <><h2>Share {name}</h2><p>The whole design is inside the link. No account, no upload. Whoever opens it can change it and make their own.</p>
    {here && <p className="u-note fine">This copy runs on your computer, so the link only works here. Put the Bench online first, or send the project file.</p>}
    {qr ? <img className={qr.wide ? "wide" : undefined} src={qr.url} alt="QR code for this design" /> : big && <p>It's too big for a QR code, so send the link or the file.</p>}<Copy label="Link" text={link} /><OpenInApp link={link} /><button className="u-go" onClick={() => save(new Blob([JSON.stringify(x, null, 2)], { type: "application/json" }), slug(name) + ".bench.json")}>Download project file</button></>;
}
