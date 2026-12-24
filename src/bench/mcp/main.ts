// The program itself: reads what it was started with, and talks over its own input and output, or listens on this machine, or looks after who's linked.
import { Writable } from "node:stream";
import type { Tool } from "../tools/tool";
import { crew } from "./crew";
import { http, PORT, taste } from "./http";
import { INFO } from "./info";
import { links, type Asking } from "./links";
import { stdio } from "./stdio";
import { server } from "./wire";

export { INFO };
const HELP = `The Bench's tools, for any LLM that speaks the Model Context Protocol.

bench-mcp                 talks over its own input and output, which is how most clients start it
bench-mcp --http          listens on http://127.0.0.1:${PORT}/mcp, for programs with the main token and for linked web pages
bench-mcp tools           lists the tools
bench-mcp links           lists the linked web pages
bench-mcp unlink WHICH    takes a link away: its number in that list, its address, or all
bench-mcp token           says where the main token is kept
bench-mcp new-token       makes a new main token, and the old one stops working

--port 23624              listens somewhere else
--level guided            suits a small model: a few tools and short answers. Or tuned for a middling one, or full for a very capable one, which can also write scripts. The options below win over it
--room 16000              the most characters in one answer, or 0 for no limit. Try 3000 for a small model
--pictures off            leaves pictures out, for models that can't see
--data off                leaves the numbers for programs out, for clients that show the model nothing else
--only make,fly           offers only these tools
`, WANTS = new Set(["port", "room", "pictures", "data", "only", "level"]);
const log = (words: string) => process.stderr.write(`${new Date().toTimeString().slice(0, 8)} ${words}\n`);
/** Puts a page's code in front of whoever is at this machine. A menu-bar panel can take this over later. */
const show = (a: Asking) => process.stderr.write(`\n  A web page wants to use the Bench on this machine.\n  It calls itself:  ${a.name}\n  Its address is:   ${a.origin}\n\n  If that's you, type this into the page:  ${a.code.slice(0, 3)} ${a.code.slice(3)}\n\n  The code lasts ${a.seconds / 60} minutes. If it isn't you, do nothing.\n\n`);

/** `file` is the program's own address, so it can start itself again in the thread that runs the tools. Without it they run right here. */
export async function main(args: string[], tools: Tool[], file?: string, info = INFO): Promise<void> {
  const flags = new URLSearchParams(), words: string[] = [], say = (t: string) => process.stdout.write(t + "\n"), wrong = (t: string) => { process.stderr.write(`${t}\nbench-mcp help lists what it can do.\n`); process.exitCode = 2; };
  for (let i = 0; i < args.length; i++) { const m = /^-{1,2}([a-z-]+)(?:=(.*))?$/.exec(args[i]); if (!m) { words.push(args[i]); continue; } if (["h", "help", "version", "http"].includes(m[1])) flags.set(m[1], "on"); else if (WANTS.has(m[1])) { const v = m[2] ?? args[++i]; if (v === undefined) return wrong(`--${m[1]} needs a value.`); flags.set(m[1], v); } else return wrong(`There's no --${m[1]}.`); }
  const book = (o: Parameters<typeof links>[1]) => { try { return links(undefined, o); } catch (e) { wrong(`The Bench's folder can't be used: ${(e as Error).message}`); } };
  const [what, which] = words; if (flags.has("help") || flags.has("h") || what === "help") return void process.stdout.write(HELP); if (flags.has("version")) return void say(info.version);
  if (what === "tools") return void tools.forEach((t) => say(`${t.name.padEnd(12)} ${t.description}`));
  if (what === "token" || what === "links" || what === "unlink" || what === "new-token") {
    const l = book({ log }); if (!l) return; const row = (x: { origin: string; name: string; made: string }) => `${x.origin}  ${x.name}  linked ${x.made} UTC`; if (what === "token") return void say(`The main token is in ${l.path}\nOnly you can read that file. Anyone who has the token can use these tools, so don't share it.`);
    if (what === "new-token") { l.renew(); return void say(`There's a new main token in ${l.path}\nIt ends in ${l.tail()}. Clients with the old one need changing.`); } if (what === "links") return void say(l.list().length ? l.list().map((x, i) => `${i + 1}  ${row(x)}`).join("\n") : "No web pages are linked.");
    if (!which) return wrong("Say which: its number from bench-mcp links, its address, or all."); if (which === "all" && !l.list().length) return void say("No web pages are linked."); const gone = l.drop(which); return void (gone.length ? gone.forEach((x) => say(`Unlinked ${row(x)}`)) : wrong(`Nothing linked matches ${which}.`));
  }
  if (what) return wrong(`There's no ${what}.`); let like: ReturnType<typeof taste>, port = PORT; try { like = taste(flags); if (flags.has("port")) { port = Number(flags.get("port")); if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error("port must be a whole number from 1 to 65535."); } for (const n of like.only ?? []) if (!tools.some((t) => t.name === n)) throw new Error(`There's no tool called ${n}.`); } catch (e) { return wrong((e as Error).message); }
  const team = file ? crew(tools, new URL(file), log) : undefined, s = server(team?.tools ?? tools, info, log), stop = (then: () => void | Promise<void>) => { for (const name of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(name, async () => { await then(); process.exit(0); }); };
  if (flags.has("http")) {
    const l = book({ show, log }); if (!l) return; let web; try { web = await http(s, l, { ...like, port, log }); } catch (e) { log((e as Error).message); team?.close(); process.exitCode = 1; return; }
    const n = l.list().length; log(`The tools are at ${web.url}`); log(`Programs need the main token, which is in ${l.path} and ends in ${l.tail()}. ${n ? `${n} web page${n > 1 ? "s are" : " is"} linked.` : "No web pages are linked."}`); return stop(async () => { log("Stopping."); await web.close(); team?.close(); });
  }
  // From here on only messages may go out on the output. Anything else that's written there, by any library, goes to the log.
  const out = process.stdout.write.bind(process.stdout) as (t: string, then: (e?: Error | null) => void) => boolean, voice = new Writable({ decodeStrings: false, write: (t: string, _, then) => { out(t, then); } }); process.stdout.on("error", () => {}); process.stdout.write = process.stderr.write.bind(process.stderr) as typeof process.stdout.write; stop(() => {});
  await stdio(s, process.stdin, voice, like); if (!voice.destroyed) await Promise.race([new Promise((r) => voice.end(r)), new Promise((r) => setTimeout(r, 2000))]); team?.close(); process.exit(0);
}
