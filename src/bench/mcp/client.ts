// Lets a web page use the tools of a Bench running on the same machine. The page asks, the Bench shows a code to whoever is sitting there, they type it into the page, and the page gets a token of its own.
// It speaks the 2026-07-28 revision, where every call stands alone, so there's nothing to keep open in between. What browsers allow is in docs/mcp.md.
import type { Ctx, Piece, Said, Schema, Tool } from "../tools/tool";
import { KEY, NEW, type Message } from "./wire";

export const HERE = "http://127.0.0.1:23624";
type Kept = { url: string; token: string; name: string };
const SLOT = "bench-link", root = (url: string) => new URL(url).origin;
/** The messages in an event stream, one by one. */
async function* events(body: ReadableStream<Uint8Array>): AsyncGenerator<Message> {
  const from = body.getReader(), text = new TextDecoder(); let held = "";
  try { for (;;) { const { done, value } = await from.read(); held += text.decode(value, { stream: !done }); for (let m; (m = /\r?\n\r?\n/.exec(held)); ) { const data = held.slice(0, m.index).split(/\r?\n/).filter((l) => l.startsWith("data:")).map((l) => l.slice(5)).join("\n"); held = held.slice(m.index + m[0].length); if (data) yield JSON.parse(data) as Message; } if (done) return; } } finally { from.cancel().catch(() => {}); }
}

/** One page's link. `store` and `get` are only there for tests: a page uses its own storage and fetch. */
export function client({ store, get = (url: string, o: RequestInit) => fetch(url, o) }: { store?: Pick<Storage, "getItem" | "setItem" | "removeItem">; get?: (url: string, o: RequestInit) => Promise<Response> } = {}) {
  let asked: { url: string; id: string } | undefined, now: Kept | null | undefined, count = 0; const box = () => store ?? localStorage;
  const kept = (): Kept | null => { if (now === undefined) try { now = JSON.parse(box().getItem(SLOT) ?? "null") as Kept | null; } catch { now = null; } return now!; };
  const keep = (k: Kept | null) => { now = k; try { if (k) box().setItem(SLOT, JSON.stringify(k)); else box().removeItem(SLOT); } catch { /* This browser keeps nothing, so the link lasts as long as the page is open. */ } };
  const post = async (url: string, body: unknown, { token, head, signal }: { token?: string; head?: Record<string, string>; signal?: AbortSignal } = {}) => {
    try { return await get(url, { method: "POST", credentials: "omit", signal, headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...head }, body: JSON.stringify(body) }); }
    catch (e) { if (signal?.aborted) throw signal.reason; throw new Error("Couldn't reach the Bench. Check that it's running on this machine, and that the browser lets this page talk to it. If this page was unlinked, link it again.", { cause: e }); }
  };
  async function rpc(method: string, params: Record<string, unknown>, { signal, progress }: Ctx = {}): Promise<Record<string, any>> {
    const k = kept(), id = ++count; if (!k) throw new Error("This page isn't linked to a Bench yet."); const said = { [KEY + "protocolVersion"]: NEW, [KEY + "clientCapabilities"]: {}, ...(progress ? { progressToken: id } : {}) };
    const r = await post(`${k.url}/mcp?room=0&data=plain`, { jsonrpc: "2.0", id, method, params: { ...params, _meta: said } }, { token: k.token, signal, head: { "MCP-Protocol-Version": NEW, "Mcp-Method": method, ...(typeof params.name === "string" ? { "Mcp-Name": params.name } : {}) } });
    if (r.status === 401 || r.status === 403) { keep(null); throw new Error("This page isn't linked any more. Link it again."); } if (r.status === 429) throw new Error("The Bench is busy. Try again in a moment.");
    let m: Message | undefined; try { if (/text\/event-stream/.test(r.headers.get("content-type") ?? "")) { for await (const e of events(r.body!)) { if (e.id === id) { m = e; break; } if (e.method === "notifications/progress") progress?.(e.params!.progress / (e.params!.total ?? 1), e.params!.message ?? ""); } } else m = (await r.json()) as Message; } catch (e) { if (signal?.aborted) throw signal.reason; throw new Error("The Bench hung up before it had finished.", { cause: e }); }
    if (m?.error) throw new Error(m.error.message); if (!m?.result) throw new Error("The Bench hung up before it had finished."); return m.result;
  }
  /** Runs a tool. The answer has the same shape as a tool on the page gives. Aborting the signal stops the work over there too. */
  async function call(name: string, args: Record<string, unknown> = {}, ctx: Ctx = {}): Promise<Said> {
    const r = await rpc("tools/call", { name, arguments: args }, ctx), [first, ...rest] = r.content as any[], pieces = rest.map((p): Piece => (p.type === "resource_link" ? { type: "link", uri: p.uri, name: p.name, ...(p.mimeType ? { mimeType: p.mimeType } : {}) } : p));
    return { say: first?.text ?? "", ...(r.structuredContent === undefined ? {} : { data: r.structuredContent }), ...(pieces.length ? { pieces } : {}), ...(r.isError ? { failed: true } : {}) };
  }
  return {
    /** Asks the Bench to show its person a code. */
    async ask(url = HERE, name = document.title): Promise<{ seconds: number }> { const r = await post(`${root(url)}/link/ask`, { name }), m = await r.json(); if (!r.ok) throw new Error(m.error); asked = { url: root(url), id: m.ask }; return { seconds: m.seconds }; },
    /** Swaps the code they typed for a token, and keeps that in the page's storage. */
    async link(url: string, code: string): Promise<void> { if (asked?.url !== root(url)) throw new Error("Ask the Bench for a code first."); const r = await post(`${asked.url}/link/code`, { ask: asked.id, code }), m = await r.json(); if (!r.ok) throw Object.assign(new Error(m.error), { left: m.left as number }); keep({ url: asked.url, token: m.token, name: m.name }); asked = undefined; },
    /** Which Bench this page is linked to, as far as the page knows. */
    linked: () => { const k = kept(); return k && { url: k.url, name: k.name }; },
    /** The tools over there, ready to use like the page's own. */
    async tools(): Promise<Tool[]> { const { tools } = await rpc("tools/list", {}); return tools.map((t: any): Tool => ({ name: t.name, title: t.title, description: t.description, input: t.inputSchema as Schema, reads: t.annotations?.readOnlyHint, writes: t.annotations?.destructiveHint, run: (args, ctx) => call(t.name, args, ctx) })); },
    call,
    /** Gives the token back. The page forgets it even if the Bench isn't there to hear. */
    async unlink(): Promise<void> { const k = kept(); keep(null); if (k) await post(`${k.url}/link/end`, {}, { token: k.token }); },
  };
}
export const { ask, link, linked, tools, call, unlink } = client();
