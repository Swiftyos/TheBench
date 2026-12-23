// Designing, checking and searching, away from the page so the screen never freezes. Whenever it needs the model it asks the page.
import wasmUrl from "manifold-3d/manifold.wasm?url";
import engineUrl from "../sim/engine.wasm?url";
import { loadKernel } from "../geometry";
import type { Question } from "../machine/blocks/interview";
import { Engine } from "../sim/engine";
import type { ChipEvent } from "./chips";
import { stock, type Grew } from "./grown";
import { answerChip, answerJob, isChipWork, type Answer, type Bare, type Paper, type Work } from "./work";

export type ToWorker = { id: number; work: Work; by: string; /** Parts shaped to their loads that this machine uses. */ grown?: Grew[] } | { id: number; n: number; answer?: Record<string, unknown>; error?: string } | { id: number; /** Something for a job that's already going: which sheet to do next, or "stop". */ word: string };
export type FromWorker = { id: number } & ({ event: Bare | Paper | ChipEvent } | { tell: [number, string] } | { n: number; question: Question } | { done: Answer } | { failed: string });
const tools = Promise.all([loadKernel(wasmUrl), Engine.load(engineUrl)]), waiting = new Map<string, { ok: (a: Record<string, unknown>) => void; no: (x: Error) => void }>(), words = new Map<number, string>();
const post = (m: FromWorker) => (postMessage as (m: unknown) => void)(m);
addEventListener("message", async (m: MessageEvent<ToWorker>) => {
  const d = m.data; if ("n" in d) { const w = waiting.get(`${d.id}.${d.n}`); waiting.delete(`${d.id}.${d.n}`); if (d.error) w?.no(new Error(d.error)); else w?.ok(d.answer ?? {}); return; }
  if ("word" in d) { if (words.get(d.id) !== "stop") words.set(d.id, d.word); return; }
  const { id } = d; let n = 0; stock(d.grown);
  try {
    const mind = { name: d.by, ask: (question: Question) => new Promise<Record<string, unknown>>((ok, no) => { const q = ++n; waiting.set(`${id}.${q}`, { ok, no }); post({ id, n: q, question }); }) };
    if (isChipWork(d.work)) return post({ id, done: await answerChip({ mind }, d.work, (event) => post({ id, event })) });
    const [kernel, e] = await tools; post({ id, done: await answerJob({ kernel, e, mind }, d.work, (event) => post({ id, event }), (share, says) => post({ id, tell: [share, says] }), () => { const w = words.get(id); if (w !== "stop") words.delete(id); return w; }) });
  } catch (x) { post({ id, failed: x instanceof Error ? x.message : String(x) }); } finally { words.delete(id); }
});
