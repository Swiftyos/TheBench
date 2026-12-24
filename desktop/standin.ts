// Puts the checks in tests/benchMcp.test.ts to the Mac app's own listener. `http` starts that instead of Node's, with the test still running the tools and keeping the clock, and `links` remembers who wanted to hear about codes. Everything else in those checks is untouched. It needs the copy of the app made with PROBE=1; BENCH_APP says where.
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { work } from "../src/bench/mcp/crew";
import { PORT, type Web } from "../src/bench/mcp/http";
import { links as real, type Links } from "../src/bench/mcp/links";
import type { Server, Taste } from "../src/bench/mcp/wire";
export * from "../src/bench/mcp/http";
export { mayAsk } from "../src/bench/mcp/links";

type Ears = NonNullable<Parameters<typeof real>[1]>; const ears = new WeakMap<object, Ears>();
export const links = (dir?: string, o: Ears = {}) => { const l = real(dir, o); ears.set(l, o); return l; };
export async function http(s: Server, who: Links, { port = PORT, log = () => {}, ...limits }: Taste & { port?: number; log?: (words: string) => void } & Record<string, unknown> = {}): Promise<Web> {
  const o = ears.get(who) ?? {}, p = spawn(process.env.BENCH_APP!, ["--door"], { env: { ...process.env, BENCH_HOME: who.dir }, stdio: ["pipe", "pipe", "inherit"] }), say = (what: string, rest = "") => void p.stdin.write(`${what} ${rest}\n`), stops = new Set<number>(), gone = new Promise<void>((r) => p.on("exit", () => r())); p.stdin.on("error", () => {});
  let hand = "1", hear: (m: any) => void = () => {}, ready: (x: { port: number | null; trouble: string }) => void, shut = () => {}; const up = new Promise<{ port: number | null; trouble: string }>((r) => (ready = r)), done = new Promise<void>((r) => (shut = r));
  work(s.tools.filter((t) => t.name !== "more"), { on: (_, f) => (hear = f), postMessage: (b) => say("back", `${hand} ${JSON.stringify(b, (_, v) => (ArrayBuffer.isView(v) ? Array.from(v as Float64Array) : v))}`) });
  const does: Record<string, (rest: string) => void> = { log: (t) => log(JSON.parse(t)), show: (t) => o.show?.(JSON.parse(t)), clock: () => say("clock", String((o.now ?? Date.now)())), ready: (t) => ready(JSON.parse(t)), answer: () => shut(), job: (t) => { const i = t.indexOf(" "), m = JSON.parse(t.slice(i + 1)); hand = t.slice(0, i); if ("stop" in m) stops.add(m.stop); hear("stop" in m ? m : { ...m, flag: { get up() { return stops.has(m.n); } } }); } };
  createInterface({ input: p.stdout }).on("line", (l) => { const i = l.indexOf(" "); does[l.slice(0, i)]?.(l.slice(i + 1)); });
  say("begin", JSON.stringify({ port, app: "/Applications/Bench.app/Contents/MacOS/Bench", tools: s.tools.filter((t) => t.name !== "more").map(({ run: _, ...t }) => t), info: { name: "test", title: "Test", version: "1.2.3", says: "Be kind." }, limits }));
  const { port: at, trouble } = await up; if (at === null) { p.stdin.end(); await gone; throw new Error(trouble); }
  return { port: at, url: `http://127.0.0.1:${at}/mcp`, close: async () => { say("panel", "shut"); await Promise.race([done, gone]); p.stdin.end(); await gone; } };
}
