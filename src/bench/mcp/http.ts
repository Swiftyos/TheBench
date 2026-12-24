// Carries messages over HTTP, on this machine only. One address, POST only. Programs show the main token. Web pages have to be linked first, and then show their own.
import { randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { isLevel, LEVELS, levelOf } from "../studio/levels";
import { plain } from "./check";
import { mayAsk, type Links } from "./links";
import { ALL, idOf, KEY, line, NEW, OLD, refuse, trace, type Carry, type Line, type Message, type Server, type Taste } from "./wire";

/** BENCH on a telephone's keys. */
export const PORT = 23624;
export type Web = { port: number; url: string; close(): Promise<void> };
type Limits = { /** Longest message, in bytes. */ most?: number; /** Requests a second for each client, and how many it may send in one go. */ rate?: number; burst?: number; /** Requests each client may have running at once. */ busy?: number; /** Milliseconds of silence before a stream says it's still there. */ quiet?: number };
/** Names this machine goes by. A page that points its own name at 127.0.0.1 sends that name, and gets nothing. The last is what a container calls the machine it runs on. */
const HOSTS = new Set(["127.0.0.1", "localhost", "[::1]", "host.docker.internal"]), HEAD = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
type Oops = Error & { status: number; head: Record<string, string>; body: unknown };
/** Something the client did wrong, with the status to answer it with. */
const oops = (status: number, words: string, head: Record<string, string> = {}, body: unknown = { error: words }): Oops => Object.assign(new Error(words), { status, head, body });

/** Reads how a client wants its answers from the address it was given: /mcp?level=tuned or /mcp?room=3000&pictures=off&data=off&only=make,look. A level sets several of them at once, and whatever is said as well wins over it. */
export function taste(q: URLSearchParams): Taste {
  const out: Taste = {}, level = q.get("level"); if (level !== null) { if (!isLevel(level)) throw new Error(`level must be one of ${LEVELS.map((l) => l.id).join(", ")}.`); const l = levelOf(level); out.room = l.room; if (!l.data) out.data = "off"; if (l.tools) out.only = [...l.tools]; if (l.scripts) out.scripts = true; }
  const room = q.get("room"), off = (k: string) => /^(0|off|no|false)$/i.test(q.get(k) ?? ""), data = q.get("data"), only = q.get("only"); if (room !== null) { if (!/^\d{1,7}$/.test(room) || (+room && +room < 400)) throw new Error("room must be a whole number of characters, 400 or more, or 0 for no limit."); out.room = +room; }
  if (off("pictures")) out.pictures = false; if (data !== null) { if (!off("data") && data !== "words" && data !== "plain") throw new Error("data must be words, plain or off."); out.data = off("data") ? "off" : (data as Taste["data"]); } if (only) out.only = only.split(",").map((x) => x.trim()).filter(Boolean); return out;
}
/** Header values can only be plain letters, so a name with others in it comes wrapped up. */
const unwrap = (v: string) => { const b = /^=\?base64\?([\w+/=-]*)\?=$/.exec(v)?.[1]; return b === undefined ? v : Buffer.from(b, "base64").toString("utf8"); };

export async function http(s: Server, who: Links, { port = PORT, log = () => {}, most = 1e6, rate = 20, burst = 100, busy = 16, quiet = 15000, ...base }: Taste & Limits & { port?: number; log?: (words: string) => void } = {}): Promise<Web> {
  const lines = new Map<string, Line>(), pots = new Map<string, { left: number; at: number }>(), running = new Map<string, number>(), quits = new Set<AbortController>(); let at = port;
  /** Everybody gets a bucket that fills up again: a burst is fine, a flood isn't. */
  const spend = (name: string, per = rate, full = burst) => { const t = performance.now(), p = pots.get(name) ?? { left: full, at: t }; p.left = Math.min(full, p.left + ((t - p.at) / 1000) * per); p.at = t; if (pots.size > 500) pots.delete(pots.keys().next().value!); pots.set(name, p); if (p.left < 1) throw oops(429, "That's too many requests. Wait a moment.", { "Retry-After": String(Math.max(1, Math.ceil((1 - p.left) / per))) }); p.left--; };
  const send = (r: ServerResponse, status: number, body?: unknown, head: Record<string, string> = {}) => { if (r.headersSent || r.destroyed) return; const text = body === undefined ? "" : JSON.stringify(body); r.writeHead(status, { ...HEAD, ...(text ? { "Content-Type": "application/json" } : {}), "Content-Length": String(Buffer.byteLength(text)), ...head }).end(text); };
  const read = (q: IncomingMessage) => new Promise<string>((ok, no) => { const big = oops(413, `A message can be at most ${most} bytes.`, { Connection: "close" }), parts: Buffer[] = []; let n = 0; if (Number(q.headers["content-length"]) > most) return no(big); q.on("data", (c: Buffer) => { n += c.length; if (n <= most) return void parts.push(c); parts.length = 0; no(big); }).on("end", () => ok(Buffer.concat(parts).toString("utf8"))).on("error", no); });
  const parse = async (q: IncomingMessage) => { if (!/^application\/json\s*(;|$)/i.test(q.headers["content-type"] ?? "")) throw oops(415, "Send application/json."); const text = await read(q); try { return JSON.parse(text) as unknown; } catch { throw oops(400, "", {}, refuse(-32700, "That isn't JSON.")); } };
  /** The old revisions keep a conversation going under an id. This one carries its own revision and proof, so it still works after a restart and nothing has to be remembered. */
  const mint = (v: string, name: string, mark = randomBytes(8).toString("hex")) => `${v}.${mark}.${who.sign(`${v} ${mark} ${name}`)}`, open = (id: string, name: string) => { const [v, mark] = id.split("."); return OLD.includes(v) && mint(v, name, mark) === id ? v : undefined; };

  async function link(path: string, origin: string | undefined, q: IncomingMessage, r: ServerResponse) {
    if (!origin) throw oops(403, "Only a web page can be linked. Programs use the main token."); spend(`link ${origin}`, 1, 20); const m = await parse(q); if (!plain(m)) throw oops(400, "Send an object.");
    if (path === "/link/ask") { const a = who.ask(origin, m.name); if ("wait" in a) throw oops(429, "Too many codes have been asked for. Try again later.", { "Retry-After": String(a.wait) }, { error: `Too many codes have been asked for. Try again in ${a.wait > 90 ? `${Math.ceil(a.wait / 60)} minutes` : `${a.wait} seconds`}.`, wait: a.wait }); return send(r, 200, a); }
    if (path === "/link/code") { const a = who.code(origin, m.ask, m.code); return "token" in a ? send(r, 200, a) : send(r, a.left ? 403 : 410, { error: a.left ? `That isn't the code. You have ${a.left} more ${a.left > 1 ? "tries" : "try"}.` : "That code has run out. Ask for a new one.", left: a.left }); }
    const l = who.page(origin, /^Bearer +(\S+)$/i.exec(q.headers.authorization ?? "")?.[1] ?? ""); if (!l) throw oops(401, "This page isn't linked.", { "WWW-Authenticate": "Bearer" }); who.drop(l); send(r, 200, {});
  }

  /** `from` is the page, and `origin` is left out when that page came from here: ours may use the main token, or be linked like any other. */
  async function mcp(from: string | undefined, origin: string | undefined, url: URL, q: IncomingMessage, r: ServerResponse) {
    const bearer = /^Bearer +(\S+)$/i.exec(q.headers.authorization ?? "")?.[1] ?? "", page = from ? who.page(from, bearer) : undefined; if (!page && (origin || !who.main(bearer))) { spend("strangers", 5, 40); log(`Turned away ${origin ?? "a program"}: ${bearer ? "the token is wrong" : "it sent no token"}`); throw oops(401, bearer ? "That token isn't right." : "Send the token as Authorization: Bearer.", { "WWW-Authenticate": "Bearer" }); }
    const name = page ? page.hash.slice(0, 16) : "main", accept = q.headers.accept ?? "*/*", streams = /text\/event-stream/i.test(accept); spend(name); if (!streams && !/application\/(json|\*)|\*\/\*/i.test(accept)) throw oops(406, "The answer is application/json or text/event-stream.");
    let like: Taste; try { like = taste(url.searchParams); } catch (e) { throw oops(400, (e as Error).message); }
    const m = (await parse(q)) as any, id = idOf(m), many = Array.isArray(m), head = (k: string) => { const v = q.headers[k]; return typeof v === "string" ? v.trim() : undefined; }, told = head("mcp-protocol-version"), inside = plain(m?.params?._meta) ? m.params._meta[KEY + "protocolVersion"] : undefined, bad = (code: number, words: string, data?: unknown) => oops(400, words, {}, refuse(code, words, id, data));
    // The header is there so that things in between can route a message without opening it. It has to agree with what's inside.
    if (told === undefined && typeof inside === "string" && !OLD.includes(inside)) throw bad(-32020, "The MCP-Protocol-Version header is missing."); if (told !== undefined && typeof inside === "string" && told !== inside) throw bad(-32020, `MCP-Protocol-Version says ${told} but the message says ${inside}.`); if (told !== undefined && !ALL.includes(told)) throw bad(-32022, "Unsupported protocol version", { supported: ALL, requested: told });
    const now = told === NEW, first = !many && m?.method === "initialize", session = now || first ? undefined : head("mcp-session-id"), kind = head("mcp-method"), called = head("mcp-name");
    if (now && !many && id !== undefined && typeof m.method === "string") { if (kind !== m.method) throw bad(-32020, kind === undefined ? "The Mcp-Method header is missing." : `Mcp-Method says ${kind} but the message says ${m.method}.`); if (m.method === "tools/call" && typeof m.params?.name === "string" && (called === undefined || unwrap(called) !== m.params.name)) throw bad(-32020, called === undefined ? "The Mcp-Name header is missing." : `Mcp-Name says ${unwrap(called)} but the message says ${m.params.name}.`); }
    const agreed = session === undefined ? undefined : open(session, name); if (session !== undefined && !agreed) throw oops(404, "", {}, refuse(-32600, "That session isn't known here. Begin again with `initialize`.", id));
    const l = (session && lines.get(session)) || line(); l.version = told ?? agreed ?? (first ? undefined : "2025-03-26"); if (session) lines.set(session, l);
    const n = running.get(name) ?? 0; if (n >= busy) throw oops(429, `At most ${busy} calls can run at once.`, { "Retry-After": "1" }); running.set(name, n + 1);
    // Hanging up means stop in the new revision. In the old ones it only means the line dropped.
    const quit = new AbortController(), start = () => { if (!r.headersSent) r.writeHead(200, { ...HEAD, "Content-Type": "text/event-stream", "X-Accel-Buffering": "no" }); }, event = (x: unknown) => { if (r.destroyed || r.writableEnded) return; start(); r.write(`event: message\ndata: ${JSON.stringify(x)}\n\n`); }; quits.add(quit); r.on("close", () => { if (now && !r.writableFinished) quit.abort(new Error("The client hung up.")); });
    const beat = streams && (id !== undefined || many) ? setInterval(() => { if (!r.destroyed) { start(); r.write(": still working\n\n"); } }, quiet) : undefined, c: Carry = { ...base, ...like, line: l, who: name, signal: quit.signal, ...(streams ? { send: event } : {}) };
    let answer: Message | Message[] | null; try { answer = await s.take(m, c); } finally { clearInterval(beat); quits.delete(quit); const left = running.get(name)! - 1; if (left) running.set(name, left); else running.delete(name); if (session && !l.busy.size) lines.delete(session); }
    if (r.headersSent) { if (answer) event(answer); r.end(); } else if (answer) send(r, c.status ?? 200, answer, first && !many && (answer as Message).result ? { "Mcp-Session-Id": mint(l.version!, name) } : {}); else if (id !== undefined && streams) { start(); r.end(); } else send(r, 202);
  }

  const web = createServer({ requestTimeout: 30000, headersTimeout: 10000, keepAliveTimeout: 65000 }, (q, r) => {
    const from = q.headers.origin, origin = from === `http://127.0.0.1:${at}` || from === `http://localhost:${at}` ? undefined : from, go = async () => {
      if (!HOSTS.has((q.headers.host ?? "").toLowerCase().replace(/:\d+$/, ""))) throw oops(403, "Ask for 127.0.0.1 by that name."); const url = URL.parse(q.url ?? "/", "http://127.0.0.1") ?? new URL("http://127.0.0.1/"), path = url.pathname.replace(/\/+$/, ""), pairs = /^\/link\/(ask|code|end)$/.test(path); if (from !== undefined) r.setHeader("Vary", "Origin");
      if (origin !== undefined) { if (pairs ? !mayAsk(origin) : !who.has(origin)) { spend("strangers", 5, 40); log(`Turned away ${origin.replace(/[^\x21-\x7e]/g, "").slice(0, 100)}: it isn't linked`); throw oops(403, "This page isn't linked."); } r.setHeader("Access-Control-Allow-Origin", origin); r.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id, Retry-After"); }
      if (path !== "/mcp" && !pairs) throw oops(404, "There's nothing here. The tools are at /mcp.");
      if (q.method === "OPTIONS" && origin !== undefined) { if (q.headers["access-control-request-private-network"]) r.setHeader("Access-Control-Allow-Private-Network", "true"); return void r.writeHead(204, { ...HEAD, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "authorization, content-type, mcp-protocol-version, mcp-method, mcp-name, mcp-session-id, last-event-id", "Access-Control-Max-Age": "600" }).end(); }
      if (q.method !== "POST") throw oops(405, "This address is for programs, and takes POST only.", { Allow: "POST" }); await (pairs ? link(path, from, q, r) : mcp(from, origin, url, q, r));
    };
    go().catch((e) => { if ((e as Oops).status) return send(r, (e as Oops).status, (e as Oops).body, (e as Oops).head); if (q.destroyed && !q.complete) return; log(`Something broke: ${trace(e)}`); if (r.headersSent) r.end(); else send(r, 500, refuse(-32603, "Something broke in the server.")); });
  });
  web.maxConnections = 200; web.on("clientError", (_, socket) => { if (socket.writable) socket.end("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n"); });
  await new Promise<void>((ok, no) => { web.once("error", (e: NodeJS.ErrnoException) => no(e.code === "EADDRINUSE" ? new Error(`Port ${port} is taken, perhaps by another copy of this. Stop that one or pick another port.`) : e)); web.listen({ port, host: "127.0.0.1", exclusive: true }, ok); }); at = (web.address() as AddressInfo).port;
  /** Stops listening, tells running calls to stop, and closes what's left after half a second. */
  const close = () => new Promise<void>((done) => { web.close(() => done()); quits.forEach((q) => q.abort(new Error("The server is closing."))); web.closeIdleConnections(); setTimeout(() => web.closeAllConnections(), 500).unref(); });
  return { port: at, url: `http://127.0.0.1:${at}/mcp`, close };
}
