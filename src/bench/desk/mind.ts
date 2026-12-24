// A small model for somebody who hasn't started one by hand. It sees who's already answering on this Mac, offers to start one when the program and a file for it are here, and says plainly what's missing when they aren't. Nothing is downloaded, and the only server it can stop is the one it started. The app's door runs this, and desktop/src/mind.rs does the looking and the starting.
import { shortName } from "../localServer";
import type { Mind } from "./news";

export const PAGE = "https://huggingface.co/Nanbeige/Nanbeige4.3-3B", FILE = "Nanbeige4.3-3B-Q4_K_M.gguf", /** What the app's own page calls itself when it asks. */ ORIGIN = "app://localhost";
/** The ports the page looks at (src/bench/localServer.ts), in the same order. A server is only ever started on one of the first two. */
export const PORTS: [number, string][] = [[9931, "llama.cpp"], [8080, "llama.cpp"], [1234, "LM Studio"], [11434, "Ollama"]];
/** What the Mac does for it. */
export type Mac = {
  /** The memory, the programs, the apps and the files that were found, one a line. */ look(): Promise<string>; help(program: string): Promise<string>;
  /** Asks a port on this Mac. With an origin it asks the way that page would, and `lets` says whether the page would be let in. Status 0 is nobody there. */ dial(port: number, path: string, origin: string): Promise<{ status: number; lets: boolean; body: string }>;
  /** `over` is told when it has ended, with the last things it said. */ start(program: string, args: string[], over: (last: string) => void): void; stop(): void;
};
type Ours = { file: File; port: number; from: number; up: boolean };
export type File = { id: string; path: string; name: string; size: number; kind: string };

const gb = (n: number) => (n / 1e9).toFixed(n < 9.95e9 ? 1 : 0), QUANT = /[-_.]((?:UD-)?(?:I?Q\d\w*|BF16|F16|F32))$/i, bare = (name: string) => shortName(name).replace(/-0*1-of-\d+$/, "");
/** A file's name the way a person would say it. Nanbeige4.3-3B-Q4_K_M.gguf is Nanbeige4.3 3B. */
export const pretty = (name: string) => bare(name).replace(QUANT, "").replace(/[-_\s]+/g, " ").trim() || name;
/** The one the Bench was tried with most, then ones that did well, then the rest. */
const rank = (name: string) => (/nanbeige/i.test(name) ? 0 : /qwen|gemma/i.test(name) ? 1 : 2);
/** What was found, and of the files only those that write text and fit in memory, best first. A Mac lets the graphics cores have about two thirds of it, and a model wants room for its own notes on top of the file. */
export function sort(text: string) {
  const programs: string[] = [], apps = new Set<string>(), all: File[] = []; let memory = 0; for (const l of text.split("\n")) { const [what, a, path, name, size, kind] = l.split("\x1f"); if (what === "memory") memory = Number(a); else if (what === "program") programs.push(a); else if (what === "app") apps.add(a); else if (what === "file") all.push({ id: a, path, name, size: Number(size), kind }); }
  // A model that came in parts is started by its first one, which brings in the rest.
  const parts = (f: File) => all.filter((o) => o.name.replace(/-\d+-of-/, "-of-") === f.name.replace(/-\d+-of-/, "-of-") && o.path.replace(/[^/]*$/, "") === f.path.replace(/[^/]*$/, "")), whole = all.filter((f) => !/-\d+-of-\d+\.gguf$/i.test(f.name) || /-0*1-of-\d+\.gguf$/i.test(f.name)).map((f) => (/-of-\d+\.gguf$/i.test(f.name) ? { ...f, size: parts(f).reduce((n, o) => n + o.size, 0) } : f));
  const can = whole.filter((f) => !/embed|rerank|mmproj/i.test(f.name) && !/bert|clip|embed|mmproj|t5enc|whisper|flux|diffusion|^sd/i.test(f.kind)), files = can.filter((f) => f.size * 1.1 + 1.2e9 < memory * 0.67).sort((a, b) => rank(a.name) - rank(b.name) || +(a.size < 1.6e9) - +(b.size < 1.6e9) || a.size - b.size); return { programs, apps, files: files.filter((f, i) => files.findIndex((o) => o.name === f.name) === i), big: can.length - files.length };
}
/** What it goes by once it's running. A comma would make two names of it. */
const called = (f: File) => bare(f.name).replace(/,/g, " ");
/** How to start it: for this Mac only, for the pages that may use it only, and with nothing of what people type on show. Options the program doesn't know are left out. */
export function options(help: string, f: File, port: number, pages: string[]): string[] {
  const has = (o: string) => new RegExp(`(^|[\\s,])${o}(?=[\\s,]|$)`, "m").test(help), if_ = (o: string, ...v: string[]) => (has(o) ? [o, ...v] : []);
  return ["-m", f.path, "--host", "127.0.0.1", "--port", String(port), "-c", "8192", "-np", "1", "-ngl", "99", "-a", called(f), ...if_("--jinja"), ...if_("--offline"), ...(has("--no-ui") ? ["--no-ui"] : if_("--no-webui")), ...if_("--no-slots"), ...if_("--cors-origins", pages.join(",")), ...if_("--sleep-idle-seconds", "1200"), /* Some kinds of model can only go back to where a checkpoint was made. With none in the way, the 3,500 tokens of drawing instructions are read once and not every time: 0.2 s and not 7.4 s. */ ...if_("-cms", "0")];
}
/** Why it ended, from the last things it said. */
export function why(last: string, port: number): string {
  if (/unknown model architecture/i.test(last)) return "This copy of llama.cpp doesn't know that model. A newer one may: brew upgrade llama.cpp."; if (/couldn't bind|address already in use/i.test(last)) return `Something else took port ${port} at the same moment.`;
  if (/not within the file bounds|corrupted or incomplete|failed to read|invalid magic/i.test(last)) return "The file isn't whole. Get it again."; if (/out of memory|insufficient memory|failed to allocate|unable to allocate/i.test(last)) return "There isn't enough free memory for it. Close something big, or use a smaller model.";
  const l = last.split("\n").reverse().find((t) => /error|fail|couldn't|unable|invalid/i.test(t)) ?? ""; const said = l.replace(/^[\d.:\s]+[IWED]\s+/, "").trim().slice(0, 160); return said ? `llama-server said: ${said}` : "llama-server ended without saying why.";
}

export function mind(mac: Mac, o: { /** Where a person can put a file for it. */ folder: string; /** The pages that may use a server started here. */ pages(): string[]; tell(): void; ports?: number[]; /** Milliseconds between looks at one that's loading. */ every?: number; patience?: number }) {
  const ports = PORTS.map(([p, app], i): [number, string] => [o.ports ? (o.ports[i] ?? 0) : p, app]).filter(([p]) => p), BLANK: Mind = { state: "looking", name: "", says: "Looking for a model on this Mac.", at: null, trouble: "", shut: "", files: [], lacks: [], brew: false, folder: o.folder, page: PAGE, file: FILE, seconds: 0 };
  let now = BLANK, trouble = "", found = sort(""), mine: Ours | undefined, looking: Promise<Mind> | undefined;
  const set = (m: Partial<Mind>) => { now = { ...BLANK, trouble, brew: found.apps.has("Homebrew"), files: found.files.map((f) => ({ id: f.id, name: pretty(f.name), says: [`${gb(f.size)} GB`, QUANT.exec(bare(f.name))?.[1]].filter(Boolean).join(", ") })), ...m }; o.tell(); return now; };
  /** Who's there, if it's something that runs models at all. One that turns the page away is asked again as nobody in particular, to be able to say so. */
  const who = async ([port, app]: [number, string]) => { const ids = (body: string): string[] | null => { try { const { data } = JSON.parse(body); return Array.isArray(data) ? data.map((m) => m?.id).filter((x) => typeof x === "string" && !/embed|rerank/i.test(x)) : null; } catch { return null; } }; const r = await mac.dial(port, "/v1/models", ORIGIN); if (!r.status) return null; let l = ids(r.body); if (l && r.lets) return { port, app, ids: l, lets: true, busy: false }; if (r.status === 503 && /loading/i.test(r.body)) return { port, app, ids: [], lets: true, busy: true }; l ??= ids((await mac.dial(port, "/v1/models", "")).body); return l && { port, app, ids: l, lets: false, busy: false }; };
  const look = (): Promise<Mind> => (looking ??= (async () => {
    if (mine) return now; const up = (await Promise.all(ports.map(who))).filter((x) => !!x); if (mine) return now;
    const here = up.filter((x) => x.lets).flatMap((x) => x.ids.map((id) => ({ id, app: x.app, url: `http://127.0.0.1:${x.port}/v1` }))).sort((a, b) => rank(a.id) - rank(b.id))[0]; if (here) { trouble = ""; return set({ state: "here", name: pretty(here.id), at: here, says: `Running in ${here.app}. The Bench didn't start it, so it won't stop it.` }); }
    const busy = up.find((x) => x.busy); if (busy) return set({ state: "loading", name: `A model in ${busy.app}`, says: "Somebody started it just now, and it's still loading." });
    const odd = up[0], shut = !odd ? "" : !odd.ids.length ? `${odd.app} is running, but has no model loaded.` : odd.app === "LM Studio" ? "LM Studio is running, but keeps pages out. Turn on Enable CORS in its server settings, then look again." : odd.app === "Ollama" ? "Ollama is running, but keeps this app out. Set OLLAMA_ORIGINS to app://localhost and start it again." : "A model is running in llama.cpp, but it was started so that it keeps pages out."; found = sort(await mac.look()); if (mine) return now;
    const best = found.files[0], lacks: Mind["lacks"] = [...(found.programs.length ? [] : ["program" as const]), ...(best ? [] : ["file" as const])], other = !shut && !found.programs.length && ["LM Studio", "Ollama"].find((a) => found.apps.has(a));
    if (lacks.length) return set({ state: "lacking", lacks, shut: shut || (other ? `${other} is on this Mac too. A model running in that works just as well.` : ""), says: lacks.length > 1 ? "Two things are missing: the program that runs models, and a model." : best ? "The model is here. The program that runs it isn't." : found.big ? "The program that runs models is here, but the models on this Mac are too big for its memory." : "The program that runs models is here. A model isn't." });
    return set({ state: "able", shut, name: pretty(best.name), says: `It's on this Mac already, ${gb(best.size)} GB. It stops when you quit the Bench.${rank(best.name) ? " The Bench was tried most with Nanbeige 3B, so this one may choose less well." : ""}` });
  })().finally(() => { looking = undefined; }));
  const failed = (says: string) => { mine = undefined; trouble = says; return look(); };
  /** Starts the best file, or the one that was picked, and says so at once. How it goes comes later. */
  const start = async (id?: string): Promise<Mind> => {
    if (mine) return now; const was = await look(); if (mine || was.state !== "able") return now; const file = found.files.find((f) => f.id === id) ?? found.files[0], program = found.programs[0], me: Ours = { file, port: 0, from: Date.now(), up: false }, name = pretty(file.name); mine = me; trouble = ""; const said = set({ state: "starting", name, says: file.size < 5e9 ? "Loading it takes about ten seconds." : "It's a big one, so loading takes a while." });
    void (async () => {
      const free = (await Promise.all(ports.slice(0, 2).map(async ([p]) => ((await mac.dial(p, "/health", "")).status ? 0 : p)))).find(Boolean); if (mine !== me) return; if (!free) return failed(`Ports ${ports.slice(0, 2).map((p) => p[0]).join(" and ")} are both taken by other programs. Quit one of them and try again.`); me.port = free;
      const help = await mac.help(program); if (mine !== me) return; try { mac.start(program, options(help, file, free, o.pages()), (last) => { if (mine === me) void failed(me.up ? `${name} stopped by itself. ${why(last, free)}` : `${name} didn't start. ${why(last, free)}`); }); } catch (e) { return failed((e as Error).message); }
      for (;;) { await new Promise((r) => setTimeout(r, o.every ?? 300)); if (mine !== me) return; const r = await mac.dial(free, "/health", ""); if (mine !== me) return; if (r.status === 200) break; if (Date.now() - me.from > (o.patience ?? 240000)) { mac.stop(); return failed(`${name} was still loading after four minutes, so it was stopped.`); } }
      me.up = true; set({ state: "ready", name, at: { id: called(file), app: "llama.cpp", url: `http://127.0.0.1:${free}/v1` }, says: "Running on this Mac. It stops when you quit the Bench." });
    })(); return said;
  };
  const stop = async () => { if (mine) { mine = undefined; mac.stop(); await looking; } return look(); };
  return { now: (): Mind => ({ ...now, seconds: mine ? Math.round((Date.now() - mine.from) / 1000) : 0 }), look, start, stop };
}
