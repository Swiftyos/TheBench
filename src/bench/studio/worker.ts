// Designing, checking and searching, away from the page so the screen never freezes. Whenever it needs the model it asks the page.
import wasmUrl from "manifold-3d/manifold.wasm?url";
import engineUrl from "../sim/engine.wasm?url";
import { loadKernel, type Kernel, type Shape } from "../geometry";
import type { Question } from "../machine/blocks/interview";
import { heard, learn } from "../machine/solid";
import { Engine } from "../sim/engine";
import type { ChipEvent } from "./chips";
import { helpFrom, type Draws } from "./drawers";
import type { RadioEvent } from "./radios";
import { stock, type Grew } from "./grown";
import type { Odds, Pick } from "./odds";
import { build, type Plan } from "./plan";
import type { Quiz, Reply } from "./quiz";
import { answerChip, answerJob, answerRadio, isChipWork, isRadioWork, type Answer, type Bare, type Early, type Paper, type Tried, type Work } from "./work";

/** Shapes that have been cut, by what describes them. */
export type Cut = [string, Shape][];
export type ToWorker = { id: number; work: Work; by: string; /** Somebody is there to be asked something. */ person?: true; /** A bigger model that can draw, or could if it were loaded, and where it is. */ draws?: Draws; /** Parts shaped to their loads that this machine uses. */ grown?: Grew[]; /** What the page's own designs are made of. */ cut?: Cut } | { id: number; n: number; answer?: Record<string, unknown>; error?: string } | { id: number; /** Something for a job that's already going: which sheet to do next, or "stop". */ word: string };
export type FromWorker = { id: number; /** What the page needs to put this design together without cutting anything. */ cut?: Cut } & ({ event: Bare | Paper | Early | Tried | ChipEvent | RadioEvent } | { tell: [number, string] } | { n: number; question: Question } | { n: number; /** A question with a few answers, and how likely the model is to give each. */ odds: Pick } | { n: number; /** Something only the person can say. */ quiz: Quiz } | { done: Answer } | { failed: string });
const engine = Engine.load(engineUrl), tools = Promise.all([loadKernel(wasmUrl), engine]), waiting = new Map<string, { ok: (a: Record<string, unknown>) => void; no: (x: Error) => void }>(), words = new Map<number, string>();
const post = (m: FromWorker) => (postMessage as (m: unknown) => void)(m);
/** Shapes the page has already. */
const theirs = new Set<string>(); let missed = false;
/** Everything a design was cut from that the page hasn't got. A search goes through hundreds of shapes nobody will ever see, so after one of those the design is put together once more, to hear which ones count. */
const cutFor = (kernel: Kernel, e: Engine, plan?: Plan): { cut?: Cut } => { if (plan && ((missed ||= (heard.by?.size ?? 0) > 400))) { heard.by = new Map(); try { build(kernel, e, plan); } catch { /* the page finds out for itself */ } } const cut = [...(heard.by ?? [])].filter(([k]) => !theirs.has(k)); for (const [k] of cut) theirs.add(k); heard.by = new Map(); return cut.length ? { cut } : {}; };
addEventListener("message", async (m: MessageEvent<ToWorker>) => {
  const d = m.data; if ("n" in d) { const w = waiting.get(`${d.id}.${d.n}`); waiting.delete(`${d.id}.${d.n}`); if (d.error) w?.no(new Error(d.error)); else w?.ok(d.answer ?? {}); return; }
  if ("word" in d) { if (words.get(d.id) !== "stop") words.set(d.id, d.word); return; }
  const { id } = d; let n = 0; stock(d.grown);
  try {
    const put = <T>(what: { question: Question } | { odds: Pick } | { quiz: Quiz }) => new Promise<T>((ok, no) => { const q = ++n; waiting.set(`${id}.${q}`, { ok: ok as (a: Record<string, unknown>) => void, no }); post({ id, n: q, ...what }); }), odds: Odds = (q) => put({ odds: q }), mind = { name: d.by, ask: (question: Question) => put<Record<string, unknown>>({ question }), odds };
    if (isChipWork(d.work)) return post({ id, done: await answerChip({ mind }, d.work, (event) => post({ id, event })) });
    /* An antenna needs the engine and no solids. */ if (isRadioWork(d.work)) return post({ id, done: await answerRadio({ mind, e: await engine }, d.work, (event) => post({ id, event })) });
    const [kernel, e] = await tools, { work } = d; if (d.cut) { learn(d.cut); for (const [k] of d.cut) theirs.add(k); } missed = false; heard.by = /^(design|change|settle|shapes)$/.test(work.do) ? new Map() : null;
    if (work.do === "shapes" && work.all) theirs.clear();
    const done = await answerJob({ kernel, e, mind, ...(d.person ? { person: async (quiz: Quiz) => (await put<{ reply: Reply }>({ quiz })).reply } : {}), ...helpFrom(d.draws) }, work, (event) => post({ id, event, ...(event.kind === "draft" || event.kind === "done" ? cutFor(kernel, e, event.plan) : {}) }), (share, says) => post({ id, tell: [share, says] }), () => { const w = words.get(id); if (w !== "stop") words.delete(id); return w; }); post({ id, done, ...(work.do === "shapes" ? cutFor(kernel, e) : {}) });
  } catch (x) { post({ id, failed: x instanceof Error ? x.message : String(x) }); } finally { words.delete(id); heard.by = null; }
});
