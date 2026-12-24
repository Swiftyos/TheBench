// Runs the tools in a thread of their own. Most of them are long sums that never pause, and without this a call would hold up everybody else, keep its progress to itself and never hear that it was cancelled.
// There's one thread, not several, so tools that remember something between calls (the machine on the bench, say) all remember the same thing.
import { parentPort, Worker } from "node:worker_threads";
import type { Said, Tool } from "../tools/tool";
/** `flag` goes up when the call is cancelled. Between threads it's shared memory; the Mac app, whose tools run in a program of their own, has another way to look. */
type Flag = SharedArrayBuffer | { readonly up: boolean };
type Call = { n: number; name: string; args: Record<string, unknown>; flag: Flag };
type Back = { n: number; began?: true; share?: number; words?: string; said?: Said; oops?: string; stack?: string };

export type Port = { on(what: "message", f: (m: Call | { stop: number }) => void): unknown; postMessage(b: Back): void };

/** The thread's side: waits for calls and runs them. */
export function work(tools: Tool[], port: Port = parentPort!) {
  const stops = new Map<number, AbortController>(), say = (b: Back) => port.postMessage(b);
  port.on("message", async (m: Call | { stop: number }) => {
    if ("stop" in m) return stops.get(m.stop)?.abort(); const { n, name, args, flag } = m, up = () => ("up" in flag ? flag.up : Atomics.load(new Int32Array(flag), 0) === 1), stop = new AbortController(), { signal } = stop; if (up()) return say({ n, oops: "It was cancelled before it began." }); stops.set(n, stop); say({ n, began: true });
    // A message can't get through to a tool that's deep in a sum, but the tool can look at the signal, so make the signal look at shared memory.
    Object.defineProperty(signal, "aborted", { get: up }); signal.throwIfAborted = () => { if (signal.aborted) throw new Error("The call was cancelled."); };
    // Saying how far it has got is a good moment to stop, for a tool that never asks.
    try { const said = await tools.find((t) => t.name === name)!.run(args, { signal, progress: (share, words) => { signal.throwIfAborted(); say({ n, share, words }); } }); say({ n, said }); } catch (e) { say(e instanceof Error ? { n, oops: e.message, stack: e.stack } : { n, oops: String(e) }); } finally { stops.delete(n); }
  });
}

/** The same tools, run over there. `file` is the program itself, which starts again in the thread. A tool that takes no notice of a cancel for `grace` milliseconds is stopped by ending the thread, and what it kept in memory goes too. */
export function crew(tools: Tool[], file: URL, log: (words: string) => void = () => {}, grace = 3000): { tools: Tool[]; close(): void } {
  type Job = { call: Call; began: boolean; done(b: Back): void; tell(b: Back): void }; const jobs = new Map<number, Job>(); let hand: Worker | undefined, count = 0;
  const hire = () => {
    const w = new Worker(file, { stdout: true, stderr: true }); w.stdout.pipe(process.stderr, { end: false }); w.stderr.pipe(process.stderr, { end: false }); w.unref();
    w.on("message", (b: Back) => { const j = jobs.get(b.n); if (!j) return; if (b.began) j.began = true; else if (b.share !== undefined) j.tell(b); else { jobs.delete(b.n); j.done(b); } });
    w.on("error", (e) => log(`The tools' thread broke: ${(e as Error)?.message ?? e}`)); w.on("exit", () => { if (hand === w) lost("The tools stopped unexpectedly. Try again."); }); return w;
  };
  /** The thread is gone: calls it had begun can't be saved, the rest go to the next one. */
  const lost = (why: string) => { hand = undefined; const all = [...jobs.values()]; jobs.clear(); for (const j of all) if (j.began) j.done({ n: j.call.n, oops: why }); else give(j); }, give = (j: Job) => { hand ??= hire(); jobs.set(j.call.n, j); hand.postMessage(j.call); };
  const run = (name: string): Tool["run"] => (args, ctx) => new Promise<Said>((ok, no) => {
    const flag = new SharedArrayBuffer(4), call: Call = { n: ++count, name, args, flag }; let timer: ReturnType<typeof setTimeout> | undefined; const quit = () => { Atomics.store(new Int32Array(flag), 0, 1); hand?.postMessage({ stop: call.n }); timer = setTimeout(() => { const w = hand, j = jobs.get(call.n); if (!w || !j?.began) return; jobs.delete(call.n); log(`${name} took no notice of being cancelled, so its thread was ended`); lost("Another call had to be stopped, and this one stopped with it. Try again."); void w.terminate(); no(new Error("cancelled")); }, grace); };
    give({ call, began: false, tell: (b) => ctx.progress?.(b.share!, b.words ?? ""), done: (b) => { clearTimeout(timer); ctx.signal?.removeEventListener("abort", quit); if (b.said) ok(b.said); else no(Object.assign(new Error(b.oops ?? "it gave no answer"), b.stack ? { stack: b.stack } : {})); } }); if (ctx.signal?.aborted) quit(); else ctx.signal?.addEventListener("abort", quit, { once: true });
  });
  return { tools: tools.map((t) => ({ ...t, run: run(t.name) })), close: () => { const w = hand; hand = undefined; jobs.clear(); void w?.terminate(); } };
}
