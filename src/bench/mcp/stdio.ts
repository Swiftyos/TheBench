// Carries messages over a program's own input and output, which is how most clients talk to a tool on the same machine. One JSON message a line, and nothing else ever goes out on that side.
import type { Readable, Writable } from "node:stream";
import { line, refuse, type Carry, type Message, type Server, type Taste } from "./wire";

/** Answers until the input ends, finishes what it was asked, and returns. `most` is the longest line it will read, `patience` how long it waits for calls that are still running at the end. */
export async function stdio(s: Server, input: Readable, output: Writable, taste: Taste = {}, { most = 4e6, patience = 10000 } = {}): Promise<void> {
  const l = line(), doing = new Set<Promise<void>>(), quit = new AbortController(), end = () => { quit.abort(new Error("Nobody is listening any more.")); input.destroy(); }, send = (m: Message | Message[]) => { if (!quit.signal.aborted) output.write(JSON.stringify(m) + "\n"); };
  output.on("error", end); // The client has gone, so there's nobody to answer.
  const long = () => send(refuse(-32600, `That line is over ${most} characters, so it wasn't read.`)), hear = (text: string) => { if (text.length > most) return long(); if (!text.trim()) return; let m: unknown; try { m = JSON.parse(text); } catch { return send(refuse(-32700, "That line isn't JSON.")); } const c: Carry = { ...taste, line: l, send, signal: quit.signal }, job: Promise<void> = s.take(m, c).then((a) => { if (a) send(a); }).finally(() => doing.delete(job)); doing.add(job); };
  let held = "", skip = false; input.setEncoding("utf8");
  try { for await (const some of input as AsyncIterable<string>) { let from = 0; for (let at = some.indexOf("\n"); at >= 0; at = some.indexOf("\n", from)) { if (!skip) hear(held + some.slice(from, at)); held = ""; skip = false; from = at + 1; } if (!skip) held += some.slice(from); if (held.length > most) { held = ""; skip = true; long(); } if (doing.size > 100) await Promise.race(doing); } if (!skip) hear(held); }
  catch { /* The pipe broke. What's left below still tidies up. */ }
  let timer: ReturnType<typeof setTimeout> | undefined; await Promise.race([Promise.all(doing), new Promise((r) => { timer = setTimeout(r, quit.signal.aborted ? 0 : patience); })]); clearTimeout(timer); output.off("error", end); output.on("error", () => {}); quit.abort();
}
