// The Model Context Protocol by hand: what to answer to each message. No sockets or files in here, so it runs in Node, a worker or a page. stdio.ts and http.ts carry the messages.
// From modelcontextprotocol.io/specification/2026-07-28 and /2025-11-25. In the new revision every request says all that's needed to answer it. The old ones begin with a handshake, and the line remembers it.
import type { Said, Schema, Tool } from "../tools/tool";
import { check, near, plain, takes, vet } from "./check";

export const NEW = "2026-07-28", OLD = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"], ALL = [NEW, ...OLD], KEY = "io.modelcontextprotocol/", ROOM = 16000;
const has = Object.hasOwn;
export type Id = string | number;
export type Message = { jsonrpc: "2.0"; id?: Id; method?: string; params?: Record<string, any>; result?: Record<string, any>; error?: { code: number; message: string; data?: unknown } };
export type Info = { name: string; title?: string; version: string; /** Read by the model before it picks a tool. Some clients stop at 2,000 characters. */ says?: string; /** Said as well to a model that can write scripts. */ scripts?: string };
/** One client's conversation: the revision it agreed to and what it's still waiting for. */
export type Line = { version?: string; busy: Map<Id, AbortController> };
export const line = (version?: string): Line => ({ version, busy: new Map() });
/** How a client likes its answers. */
export type Taste = { /** Most characters in one answer. 0 for no limit. */ room?: number; pictures?: boolean; /** Just these tools, because a long list confuses a small model. */ only?: string[]; /** `words` puts what was said in with the numbers, because many clients show the model only one or the other. `plain` leaves them exactly as the tool made them. */ data?: "words" | "plain" | "off"; /** Tells the model it can write a Python script, which only a very capable one does well. */ scripts?: boolean };
export type Carry = Taste & { line: Line; /** Whose messages these are, so nobody reads on in somebody else's answer. */ who?: string; /** Takes the messages that go out while a tool is still working. */ send?: (m: Message) => void; signal?: AbortSignal; /** Set to the status HTTP should answer with. */ status?: number };

export const idOf = (m: unknown): Id | undefined => (plain(m) && (typeof m.id === "string" || Number.isInteger(m.id)) ? (m.id as Id) : undefined);
/** An error that isn't about any one request has no id: in this protocol an id is never null. */
export const refuse = (code: number, message: string, id?: Id, data?: unknown): Message => ({ jsonrpc: "2.0", ...(id === undefined ? {} : { id }), error: { code, message, ...(data === undefined ? {} : { data }) } });
/** What broke and where. Safari's engine leaves the words out of the stack, and Node's puts them in. */
export const trace = (e: unknown): string => { const words = e instanceof Error ? e.message : String(e), stack = (e as Error)?.stack ?? ""; return stack.includes(words) ? stack || words : `${words}\n${stack}`; };
/** Where one sentence ends and the next begins, which may be with a tool's name. The number at the start of a row in a list isn't a sentence. */
const ENDS = /(?<=[.!?]["')]*)(?<!^\s*\d+\.)(?=\s+["'(]*(?:[A-Z]|[a-z]+_[a-z]|(?<=")[a-z]))/;
/** What's said, without the sentences that send a model to a tool it isn't offered. Every other word stays as it was. A name that's an ordinary word too, such as catalogue, only counts in quotes or where it says to see it. */
export function without(t: string, tools: string[]): string {
  if (!tools.length) return t; const named = new RegExp(tools.map((n) => (n.includes("_") ? `\\b${n}\\b` : `"${n}"|\\b(?:see|call|use) ${n}\\b`)).join("|"), "i"); if (!named.test(t)) return t;
  return t.split("\n").flatMap((row) => { if (!named.test(row)) return [row]; /* One that's a call to make goes whole. */ const left = /^\s*\w+ \{/.test(row) ? "" : row.split(ENDS).filter((x) => !named.test(x)).join("").trim(); return left ? [/^\s*/.exec(row)![0] + left] : []; }).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
/** Cuts text into pieces no longer than this, at the ends of lines where it can. */
export function cuts(t: string, most: number): string[] { const out: string[] = []; for (let i = 0; i < t.length; ) { let j = Math.min(t.length, i + most); if (j < t.length) { const row = t.lastIndexOf("\n", j - 1), gap = t.lastIndexOf(" ", j - 1), low = i + most / 2; j = row > low ? row + 1 : gap > low ? gap + 1 : j - i > 1 && /[\ud800-\udbff]/.test(t[j - 1]) ? j - 1 : j; } out.push(t.slice(i, j)); i = j; } return out; }
/** Cuts big data down to size: the first few of every long list, the start of every long text. */
function shrink(d: unknown, room: number): { d: unknown; cut: boolean } {
  if (!room || JSON.stringify(d).length <= room) return { d, cut: false };
  for (const n of [100, 50, 20, 10, 5, 3, 1]) { const less = (v: unknown): unknown => (typeof v === "string" ? (v.length > n * 20 ? v.slice(0, n * 20) + "..." : v) : Array.isArray(v) ? (v.length > n ? [...v.slice(0, n).map(less), `and ${v.length - n} more`] : v.map(less)) : plain(v) ? Object.fromEntries([...Object.entries(v).slice(0, n * 4).map(([k, x]) => [k, less(x)]), ...(Object.keys(v).length > n * 4 ? [["...", `and ${Object.keys(v).length - n * 4} more`]] : [])]) : v), out = less(d); if (JSON.stringify(out).length <= room) return { d: out, cut: true }; }
  return { d: {}, cut: true };
}
/** Data as it will be sent. Six figures are plenty to read, and seventeen fill a small model's window. */
const tidy = (d: unknown, exact: boolean): unknown => JSON.parse(JSON.stringify(d, (_, v) => (ArrayBuffer.isView(v) ? Array.from(v as Float64Array) : !exact && typeof v === "number" && !Number.isInteger(v) && Number.isFinite(v) ? Number(v.toPrecision(6)) : v)) ?? "null");

const MORE: Schema = { type: "object", properties: { text: { type: "string", description: "The code given at the end of the long answer.", minLength: 1, maxLength: 20 }, part: { type: "integer", minimum: 1, default: 1, description: "Which part to read." }, find: { type: "string", minLength: 1, maxLength: 100, description: "Gives only the lines with this in them, from every part." } }, required: ["text"], additionalProperties: false };
/** Keeps the rest of long answers for a while, so a small model can read them a bit at a time. */
function shelf() {
  /* No letters or digits that look alike, since a model has to copy them. */ const kept = new Map<string, { who: string; parts: string[]; size: number }>(), LETTERS = "abcdefghjkmnpqrstuvwxyz23456789"; let size = 0;
  const foot = (code: string, n: number, of: number) => `\n\n[Part ${n} of ${of}.${n < of ? ` For the next, call more with text "${code}" and part ${n + 1}.${n === 1 ? " To look for a word in all of it, add find." : ""}` : " That's the end."}]`;
  const keep = (text: string, who: string, room: number) => { const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => LETTERS[b % LETTERS.length]).join(""), parts = cuts(text, Math.max(40, room - 160)); kept.set(code, { who, parts, size: text.length }); size += text.length; for (const [k, v] of kept) { if ((kept.size <= 200 && size <= 2e7) || k === code) break; kept.delete(k); size -= v.size; } return { code, first: parts[0] + foot(code, 1, parts.length) }; };
  const read = ({ text, part, find }: Record<string, any>, who: string, room: number): Said => {
    const code = text.trim().toLowerCase(), it = kept.get(code); if (!it || it.who !== who) return { say: `There's no text "${text}" to read. Only the latest long answers are kept: call the tool that gave it again.`, failed: true }; const { parts } = it;
    if (find) { const all = parts.join("").split("\n"), hits = all.flatMap((l, i) => (l.toLowerCase().includes(find.toLowerCase()) ? [`${i + 1}: ${l.trim().slice(0, 400)}`] : [])), out: string[] = []; let left = (room || ROOM) - 160; for (const h of hits) { if ((left -= h.length + 1) < 0) break; out.push(h); } return { say: hits.length ? `${hits.length} of ${all.length} lines have "${find}" in them${out.length < hits.length ? `. The first ${out.length}` : ""}:\n${out.join("\n")}` : `None of its ${all.length} lines have "${find}" in them.` }; }
    return part > parts.length ? { say: `It has ${parts.length} part${parts.length > 1 ? "s" : ""}, so there's no part ${part}.`, failed: true } : { say: parts[part - 1] + foot(code, part, parts.length) };
  };
  return { keep, read, tool: { name: "more", title: "Read on", description: "Reads the rest of an answer that was too long to send whole. Use it only when an answer ends with a code to read on with.", input: MORE, reads: true, run: () => ({ say: "" }) } satisfies Tool };
}

/** Answers for a set of tools. `take` gets one message, already parsed, and gives back the answer or null when there's nothing to say. */
export function server(tools: Tool[], info: Info, log: (words: string) => void = () => {}) {
  const store = shelf(), all: Tool[] = [...tools, store.tool], me = { name: info.name, ...(info.title ? { title: info.title } : {}), version: info.version }, hidden = (c: Carry) => (c.only ? tools.filter((t) => !c.only!.includes(t.name)).map((t) => t.name) : []), says = (c: Carry) => { const t = without([info.says, c.scripts && info.scripts].filter(Boolean).join(" "), hidden(c)); return t ? { instructions: t } : {}; }, fresh = { ttlMs: 300000, cacheScope: "private" };
  for (const t of all) { if (!/^[\w-]{1,64}$/.test(t.name)) throw new Error(`"${t.name}" can't be a tool's name: use up to 64 letters, digits, _ and -.`); if (all.some((x) => x !== t && x.name === t.name)) throw new Error(`Two tools are called ${t.name}.`); vet(t.input, `The tool ${t.name}`); }
  const shown = (c: Carry) => all.filter((t) => (t === store.tool ? c.room !== 0 : !c.only || c.only.includes(t.name))), about = <T>(v: T, off: string[]): T => (!off.length ? v : Array.isArray(v) ? v.map((x) => about(x, off)) : plain(v) ? Object.fromEntries(Object.entries(v).flatMap(([k, x]) => { const y = k === "description" && typeof x === "string" ? without(x, off) : about(x, off); return y === "" && x !== "" ? [] : [[k, y]]; })) : v) as T, list = (c: Carry) => shown(c).map((t) => ({ name: t.name, title: t.title, description: without(t.description, hidden(c)) || t.title, inputSchema: about(t.input, hidden(c)), annotations: { title: t.title, readOnlyHint: !!t.reads, destructiveHint: !!t.writes, openWorldHint: false } }));

  /** A tool's answer in the shape this revision has for it. */
  function tell(said: Said, c: Carry, v: string): Record<string, unknown> {
    const gone = hidden(c), s = gone.length ? { ...said, say: without(said.say, gone) || said.say } : said, room = c.room ?? ROOM, who = c.who ?? "", pieces = (s.pieces ?? []).flatMap((p) => { if (p.type !== "text" || !gone.length) return [p]; const text = without(p.text, gone); return text || !p.text ? [{ ...p, text }] : []; }), shots = pieces.filter((p) => p.type === "image").length, off = c.pictures === false && shots ? [`(${shots === 1 ? "A picture was" : `${shots} pictures were`} left out: this client asked for none.)`] : [], content: unknown[] = [], write = (text: string) => { if (text) content.push({ type: "text", text }); };
    const words = [s.say, ...pieces.flatMap((p) => (p.type === "text" ? [p.text] : [])), ...off].filter(Boolean), long = room > 0 && words.reduce((n, w) => n + w.length, 0) > room, say = long ? store.keep(words.join("\n\n"), who, room).first : s.say; if (say || c.data === "plain") content.push({ type: "text", text: say });
    for (const p of pieces) { if (p.type === "text") { if (!long) write(p.text); } else if (p.type === "image") { if (c.pictures !== false) content.push(p); } else if (v < "2025-06-18") write(`${p.name}: ${p.uri}`); else content.push({ type: "resource_link", uri: p.uri, name: p.name, ...(p.mimeType ? { mimeType: p.mimeType } : {}) }); } if (!long) off.forEach(write);
    const out: Record<string, unknown> = { content, ...(s.failed ? { isError: true } : {}) }; if (s.data === undefined || c.data === "off" || v < "2025-06-18") return out;
    const whole = tidy(s.data, c.data === "plain"), { d, cut } = shrink(whole, room), rest = cut ? { shortened: `Long lists and texts were cut to fit. Call more with text "${store.keep(JSON.stringify(whole, null, 1), who, room).code}" to read it all.` } : {};
    out.structuredContent = c.data === "plain" && !cut ? (plain(d) || v === NEW ? d : { data: d }) : plain(d) ? { ...(c.data === "plain" ? {} : { say }), ...d, ...rest } : { ...(c.data === "plain" ? {} : { say }), data: d, ...rest }; return out;
  }

  async function call(id: Id, p: Record<string, any>, c: Carry, v: string): Promise<Record<string, unknown> | Message | null> {
    const t = shown(c).find((x) => x.name === p.name), names = shown(c).map((x) => x.name), meant = typeof p.name === "string" ? near(p.name, names) : undefined;
    if (!t) return refuse(-32602, typeof p.name === "string" ? `Unknown tool: ${p.name.slice(0, 80)}.${meant ? ` Did you mean ${meant}?` : ""} The tools here are: ${names.join(", ")}.` : "`name` must be the name of a tool.", id); if (p.arguments !== undefined && !plain(p.arguments)) return refuse(-32602, "`arguments` must be an object with a name for each value.", id); if (c.line.busy.has(id)) return refuse(-32600, `Request ${id} is still being worked on, so that id can't be used again yet.`, id);
    const { args, wrong } = check(t.input, p.arguments ?? {}); if (wrong.length) return tell({ say: `${wrong.slice(0, 8).join("\n")}${wrong.length > 8 ? `\nAnd ${wrong.length - 8} more like that.` : ""}\n${takes(t.input)}\nNothing was done. Put that right and call ${t.name} again.`, failed: true }, c, v);
    const stop = new AbortController(), quit = () => stop.abort(c.signal?.reason), token = p._meta?.progressToken, told = typeof token === "string" || typeof token === "number", from = performance.now(); let last = -1, sent = 0, when = 0, over = false; if (c.signal?.aborted) return null;
    // Progress has to go up every time, so words that come without any are nudged on a hair. Ten may go in a burst, then ten a second.
    const progress = (share: number, words: string) => { const now = performance.now(), next = Math.round(Math.min(1, Math.max(Number(share) || 0, last + 1e-4)) * 1e4) / 1e4; if (over || !told || !c.send || stop.signal.aborted || next <= last || (sent >= 10 && now - when < 100 && next < 1)) return; last = next; when = now; sent++; c.send({ jsonrpc: "2.0", method: "notifications/progress", params: { progressToken: token, progress: next, total: 1, ...(words && v >= "2025-03-26" ? { message: String(words) } : {}) } }); };
    c.signal?.addEventListener("abort", quit, { once: true }); c.line.busy.set(id, stop); let said: Said | null = null;
    try { said = t === store.tool ? store.read(args, c.who ?? "", c.room ?? ROOM) : await Promise.race([Promise.resolve().then(() => t.run(args, { signal: stop.signal, progress })), new Promise<null>((r) => stop.signal.addEventListener("abort", () => r(null), { once: true }))]); if (said && typeof said.say !== "string") throw new Error("it gave no answer"); }
    catch (e) { const why = e instanceof Error ? e.message : String(e); log(`${t.name} broke: ${trace(e)}`); said = { say: `${t.name} didn't work: ${why.replace(/\.$/, "")}.`, failed: true }; }
    finally { over = true; c.line.busy.delete(id); c.signal?.removeEventListener("abort", quit); }
    const ms = Math.round(performance.now() - from); if (!said || stop.signal.aborted) { log(`${t.name} stopped after ${ms} ms, as asked`); return null; } log(`${t.name} ${said.failed ? "failed" : "done"} in ${ms} ms`);
    try { return t === store.tool ? { content: [{ type: "text", text: said.say }], ...(said.failed ? { isError: true } : {}) } : tell(said, c, v); } catch (e) { log(`${t.name}'s answer couldn't be sent: ${e}`); return tell({ say: said.say, failed: said.failed, pieces: said.pieces }, c, v); }
  }

  async function one(m: unknown, c: Carry): Promise<Message | null> {
    const id = idOf(m), no = (code: number, words: string, status = 200, data?: unknown) => { if (status > 200) c.status = status; return refuse(code, words, id, data); };
    if (!plain(m) || m.jsonrpc !== "2.0") return no(-32600, 'A message must be an object with "jsonrpc": "2.0".', 400); if (m.id !== undefined && id === undefined) return no(-32600, "`id` must be text or a whole number.", 400); if (m.method === undefined && (has(m, "result") || has(m, "error"))) return null; // An answer, but nothing here ever asks.
    if (typeof m.method !== "string") return no(-32600, "`method` must be text.", 400); if (m.params !== undefined && !plain(m.params)) return id === undefined ? null : no(-32602, "`params` must be an object.", 400); const p = m.params ?? {}, meta = plain(p._meta) ? p._meta : {}, asked = meta[KEY + "protocolVersion"];
    if (id === undefined) { if (m.method === "notifications/cancelled") c.line.busy.get(p.requestId)?.abort(new Error("The client cancelled it.")); return null; }
    if (asked !== undefined && typeof asked !== "string") return no(-32602, `\`${KEY}protocolVersion\` must be text.`, 400); const v = asked ?? c.line.version, now = v === NEW; if (v !== undefined && !ALL.includes(v)) return no(-32022, "Unsupported protocol version", 400, { supported: ALL, requested: v });
    if (now && (asked === undefined || !plain(meta[KEY + "clientCapabilities"]))) return no(-32602, `\`params._meta\` must have \`${KEY}protocolVersion\` (text) and \`${KEY}clientCapabilities\` (an object) in every request.`, 400);
    const ok = (result: Record<string, unknown>): Message => ({ jsonrpc: "2.0", id, result: now ? { resultType: "complete", ...result, _meta: { [KEY + "serverInfo"]: me } } : result });
    if (!now && m.method === "initialize") { if (typeof p.protocolVersion !== "string") return no(-32602, "`protocolVersion` must be text."); c.line.version = OLD.includes(p.protocolVersion) ? p.protocolVersion : OLD[0]; return ok({ protocolVersion: c.line.version, capabilities: { tools: {} }, serverInfo: me, ...says(c) }); }
    if (!now && m.method === "ping") return ok({}); if (v === undefined) return no(-32602, `Begin with \`initialize\`, or put \`${KEY}protocolVersion\` and \`${KEY}clientCapabilities\` in \`params._meta\`.`, 400);
    if (now && m.method === "server/discover") return ok({ supportedVersions: ALL, capabilities: { tools: {} }, ...says(c), ...fresh });
    if (m.method === "tools/list") return p.cursor === undefined ? ok({ tools: list(c), ...(now ? fresh : {}) }) : no(-32602, "That cursor isn't one of ours: the whole list fits in one answer.");
    if (m.method === "tools/call") { const r = await call(id, p, c, v); return r && (r as Message).jsonrpc ? (r as Message) : r && ok(r as Record<string, unknown>); }
    return no(-32601, `Method not found: ${m.method.slice(0, 80)}`, now ? 404 : 200);
  }
  /** Several messages in one go were only ever part of the oldest two revisions. */
  const take = async (m: unknown, c: Carry): Promise<Message | Message[] | null> => {
    if (!Array.isArray(m)) return one(m, c); const v = c.line.version; if (!v || v >= "2025-06-18" || !m.length || m.length > 50) { c.status = 400; return refuse(-32600, m.length && v && v < "2025-06-18" ? "That's too many messages at once: send at most 50." : "Send one message at a time."); }
    // Each has a copy to put its status on, so one that makes no sense doesn't spoil the answer to the rest.
    const out = (await Promise.all(m.map((x) => (plain(x) && x.method === "initialize" ? refuse(-32600, "`initialize` must be sent by itself.", idOf(x)) : one(x, { ...c }))))).filter((x) => x !== null); return out.length ? out : null;
  };
  return { take, tools: all };
}
export type Server = ReturnType<typeof server>;
