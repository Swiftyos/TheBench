// The door of the Mac app. It's the Node program's own rules and protocol (src/bench/mcp), with three things around them: what the panel shows, what the panel's buttons do, and lines from copies of the app started with --mcp.
import { native, on } from "./world";
import "./node";
import { strToU8, zipSync } from "fflate";
import type { Tool } from "../tools/tool";
import { crew } from "../mcp/crew";
import { http, taste, type Web } from "../mcp/http";
import { HOW, INFO } from "../mcp/info";
import { links, type Asking, type Link } from "../mcp/links";
import { stdio } from "../mcp/stdio";
import { KEY, server, type Carry, type Info, type Line } from "../mcp/wire";
import { bundle, clients, offers, unsettled } from "./clients";
import { mind, ORIGIN, type Mac } from "./mind";
import type { Now } from "./news";

type Begin = { port: number; app: string; tools: Omit<Tool, "run">[]; /** Where a person can put a model's file. */ models?: string; /** Ports to use in place of the usual ones, for tests. */ ports?: number[]; /** Tests hand in their own. */ info?: Info; limits?: object; /** Milliseconds without a job after which the tools' program is ended, to give its memory back. */ rest?: number };
/** What some apps call themselves when they connect, and what people call them. */
const KNOWN: Record<string, string> = { "claude-ai": "Claude Desktop", "claude-code": "Claude Code", "cursor-vscode": "Cursor", "Visual Studio Code": "VS Code" };
type Job = Now["running"][number] & { since: number; end(): void };
const log = (words: string) => void native("log", words), clean = (t: unknown) => String(t ?? "").replace(/[^\p{L}\p{N} .,'&()_-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40);

/** The app's side of src/bench/desk/mind.ts. Each question gets a number, and its answer comes back with that. */
const mac = (): Mac => { let n = 0, over: ((last: string) => void) | undefined; const waits = new Map<number, (...said: any[]) => void>(), ask = <T>(what: string, rest: unknown[], as: (...said: any[]) => T) => new Promise<T>((ok, no) => { const id = ++n; waits.set(id, (...said) => ok(as(...said))); try { native(`mind.${what}`, id, ...rest); } catch (e) { waits.delete(id); no(e); } }); on("mind.said", (id: number, ...said) => { waits.get(id)?.(...said); waits.delete(id); }); let mine = 0; on("mind.over", (id: number, last: string) => { if (id === mine) over?.(last); });
  return { look: () => ask("look", [], String), help: (p) => ask("help", [p], String), dial: (port, path, origin) => ask("dial", [port, path, origin], (status, lets, body) => ({ status, lets, body })), start: (p, args, f) => { over = f; mine = ++n; native("mind.start", mine, p, args.join("\n")); }, stop: () => { over = undefined; native("mind.stop"); } }; };

on("begin", async (how: string) => {
  const o = JSON.parse(how) as Begin, jobs = new Map<number, Job>(), asks = new Map<string, Asking & { until: number }>(), pipes = new Map<number, { line?: Line; hear(t: string): void; end(): void; gone(): void }>(), names = new WeakMap<Line, string>(), callers = new WeakMap<AbortSignal, string>(); let web: Web | undefined, trouble = "", count = 0, rest: ReturnType<typeof setTimeout> | undefined, told: ReturnType<typeof setTimeout> | undefined;
  /** Says that something the panel shows has changed, at most ten times a second. */
  const news = () => { told ??= setTimeout(() => { told = undefined; native("news", jobs.size, pipes.size); }, 100); };
  const book = links(undefined, { log, now: () => native("clock") ?? Date.now(), show: (a) => { asks.set(a.origin, { ...a, until: Date.now() + a.seconds * 1000 }); setTimeout(news, a.seconds * 1000 + 50); native("show", JSON.stringify(a)); news(); } });
  const who = { ...book, code: (origin: string, id: unknown, code: unknown) => { const r = book.code(origin, id, code); if ("token" in r || !r.left) asks.delete(origin); news(); return r; }, drop: (which: string | Link) => { const r = book.drop(which); news(); return r; } };
  const own = mind(mac(), { folder: o.models ?? "", ports: o.ports, tell: () => { native("mind"); news(); }, pages: () => [...new Set([ORIGIN, `http://127.0.0.1:${web?.port ?? o.port}`, `http://localhost:${web?.port ?? o.port}`, ...who.list().map((l) => l.origin)])] });
  const team = crew(o.tools.map((t) => ({ ...t, run: () => ({ say: "" }) })), new URL("bench://hands"), log);
  /** Runs a tool where the panel can see it, and stop it. */
  const seen = (t: Tool): Tool["run"] => async (args, ctx) => {
    const id = ++count, stop = new AbortController(), quit = () => stop.abort(ctx.signal?.reason); let ended = false; ctx.signal?.addEventListener("abort", quit, { once: true }); const job: Job = { id, title: t.title, who: (ctx.signal && callers.get(ctx.signal)) || "An AI app", since: Date.now(), seconds: 0, share: 0, words: "", end: () => { ended = true; stop.abort(new Error("Stopped at the Bench.")); } }; jobs.set(id, job); clearTimeout(rest); news();
    try { const said = await t.run(args, { signal: stop.signal, progress: (share, words) => { job.share = share; job.words = words; news(); ctx.progress?.(share, words); } }); if (ended) throw new Error("stopped"); return said; }
    catch (e) { throw ended ? new Error("the person at this Mac stopped it") : e; } finally { ctx.signal?.removeEventListener("abort", quit); jobs.delete(id); if (!jobs.size) rest = setTimeout(() => team.close(), o.rest ?? 300000); news(); }
  };
  const core = server(team.tools.map((t) => ({ ...t, run: seen(t) })), o.info ?? { ...INFO, says: `${INFO.says} ${HOW}` }, log);
  /** What a client calls itself, or which page it is. By the time `take` gives back its promise, the call it's about has a signal, which is how the tool finds out whose it is. */
  const take = (m: any, c: Carry) => { const info = m?.params?._meta?.[KEY + "clientInfo"] ?? (m?.method === "initialize" ? m.params?.clientInfo : undefined), name = KNOWN[info?.name] || clean(info?.title || info?.name) || names.get(c.line) || clean(who.list().find((l) => l.hash.startsWith(c.who ?? "-"))?.name); if (name && names.get(c.line) !== name) { names.set(c.line, name); news(); } const p = core.take(m, c), a = c.line.busy.get(m?.id); if (a && name) callers.set(a.signal, name); return p; };
  const s = { ...core, take };

  // ---- copies of the app started with --mcp ----
  on("pipe", (id: number, query: string) => {
    if (query === "show") { native("open"); return native("bye", id); } // The app was started twice. The second one asks for the window and goes.
    let like; try { like = taste(new URLSearchParams(query)); const odd = like.only?.find((n) => !o.tools.some((t) => t.name === n)); if (odd) throw new Error(`There's no tool called ${clean(odd)}.`); } catch (e) { native("more", id, `2${(e as Error).message}\n`); return native("bye", id); }
    const held: string[] = [], broke = new Set<() => void>(); let wake = () => {}, over = false; const end = () => { over = true; wake(); };
    const input = { setEncoding() {}, destroy: end, async *[Symbol.asyncIterator]() { for (;;) { while (held.length) yield held.shift()!; if (over) return; native("want", id); await new Promise<void>((r) => (wake = r)); } } }, output = { on: (_: string, f: () => void) => broke.add(f), off: (_: string, f: () => void) => broke.delete(f), write: (t: string) => native("more", id, "1" + t) };
    pipes.set(id, { hear: (t) => { held.push(t); wake(); }, end, gone: () => { broke.forEach((f) => f()); end(); } }); news();
    void stdio({ ...s, take: (m, c) => { const p = pipes.get(id); if (p) p.line = c.line; return take(m, c); } }, input as never, output as never, like).finally(() => { pipes.delete(id); native("bye", id); news(); });
  });
  on("words", (id: number, t: string) => pipes.get(id)?.hear(t)); on("over", (id: number) => pipes.get(id)?.end()); on("lost", (id: number) => pipes.get(id)?.gone());

  // ---- the panel ----
  const open = async (port: number) => { try { web = await http(s, who, { log, ...o.limits, port }); trouble = ""; log(`The tools are at ${web.url}`); } catch (e) { const words = (e as Error).message; trouble = /\btaken\b/.test(words) ? `Port ${port} is taken, perhaps by another copy of the Bench. Stop that one first.` : words; log(words); } news(); };
  const site = () => `http://127.0.0.1:${web?.port ?? o.port}/bench.html`, text = (token: string) => clients(o.app, web?.port ?? o.port, token), hidden = () => `••••••••${who.tail()}`, id = (l: Link) => l.hash.slice(0, 16);
  const verbs: Record<string, (x: any) => unknown> = {
    now: ({ can = [], login = "off" }: { can?: string[]; login?: Now["login"] } = {}): Now => { const t = Date.now(); for (const [k, a] of asks) if (a.until <= t) asks.delete(k); return { port: web?.port ?? null, trouble, running: [...jobs.values()].map(({ end: _, since, ...j }) => ({ ...j, seconds: Math.round((t - since) / 1000) })), asks: [...asks.values()].map(({ until, ...a }) => ({ ...a, seconds: Math.ceil((until - t) / 1000) })), links: who.list().map((l) => ({ id: id(l), origin: l.origin, name: l.name, made: l.made })), apps: [...pipes.values()].map((p) => (p.line && names.get(p.line)) || "An AI app"), tools: o.tools.map((t) => ({ name: t.name, title: t.title, says: t.description })), clients: text(hidden()).map((c) => ({ ...c, add: can.includes(c.id) })), first: unsettled(o.app), mind: own.now(), login, page: site() }; },
    /** Has the app itself offer to add the Bench. The person says yes there. Claude does that for a file, and the others for an address. */
    add: ({ id }) => { const to = offers(o.app)[id]; if (to) return native("visit", to); if (id !== "claude-desktop") throw new Error("That app can't be asked."); const file = `${who.dir}/Bench.mcpb`, f = bundle(o.app, INFO.version, "Designs things to make on this Mac, works out whether they hold up, and draws them."); native("write", file, zipSync({ "manifest.json": strToU8(f["manifest.json"]), "bench.sh": [strToU8(f["bench.sh"]), { os: 3, attrs: 0o755 << 16 }] }), 0o600, false); native("visit", file); },
    browse: () => native("visit", site()),
    /** The app lets its own page ask these four as well. */
    "mind/now": () => own.now(), "mind/look": () => own.look(), "mind/start": ({ id }) => own.start(id), "mind/stop": () => own.stop(),
    stop: ({ id }) => jobs.get(id)?.end(), no: ({ origin }) => { book.deny(origin); asks.delete(origin); news(); }, unlink: (x) => { const l = who.list().find((l) => id(l) === x.id); if (l) who.drop(l); },
    /** The words on screen have dots where the token is. What's copied has the token itself, and it never goes through the page. */
    copy: (x) => { const token = (native("text", native("read", who.path)) as string).trim(), c = text(token).find((c) => c.id === x.id); if (c) native("copy", c.text, c.text.includes(token)); }, retry: async () => { if (!web) await open(o.port); }, shut: async () => { await web?.close(); team.close(); web = undefined; },
  };
  on("panel", async (n: number, verb: string, body: string) => { let said: unknown; try { if (!Object.hasOwn(verbs, verb)) throw new Error(`There's no ${verb}.`); said = (await verbs[verb](body ? JSON.parse(body) : {})) ?? {}; } catch (e) { said = { error: (e as Error).message }; } native("answer", n, JSON.stringify(said)); });
  await open(o.port); native("answer", 0, JSON.stringify({ port: web?.port ?? null, trouble }));
});
