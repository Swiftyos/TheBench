// Which model can draw, and how to reach it. The page asks this when a model is connected, so it's kept apart from the drawing itself.
import type { Provider } from "../../lib/openAICompatible";
import { shortName } from "../localServer";
import type { Pen, Writer } from "./drawn";

/** What a server says about one of its models. */
type Listed = { id: string; status?: { value?: string }; meta?: { n_params?: number } | null; architecture?: { input_modalities?: string[] } };
const BIG = 24, sizeIn = (name: string) => Math.max(0, ...[...name.matchAll(/(\d+(?:\.\d+)?)\s?b(?![a-z])/gi)].map((m) => Number(m[1])));
/** Only a big model draws well enough to be worth the wait: a 35B did, a 3B can't. Goes by the size in its name, and by the biggest when there are two ("35b-a3b"). */
export const canDraw = (model: string): boolean => sizeIn(model) >= BIG;
/** Its name the way a person would say it: "Qwen4 35B". */
export const callIt = (id: string): string => { const t = shortName(id.replace(/:[^/:]*$/, "")).replace(/[-_.]((?:UD-)?(?:I?Q\d\w*|BF16|F16|F32))$/i, ""); return (/^(.*?\d+(?:\.\d+)?b)(?![a-z])/i.exec(t)?.[1] ?? t).replace(/[-_\s]+/g, " ").trim(); };
export type Drawer = { model: string; name: string; sees: boolean };
/** Which of a server's models can draw: one that's in memory now, and one that isn't but could be. Nothing is loaded by asking. */
export function drawers(list: Listed[]): { now?: Drawer; could?: Drawer } {
  const l = list.filter((m) => typeof m?.id === "string" && !/embed|rerank/i.test(m.id) && ((m.meta?.n_params ?? 0) >= BIG * 1e9 || canDraw(m.id))).map((m) => ({ model: m.id, name: callIt(m.id), sees: !!m.architecture?.input_modalities?.includes("image"), up: !m.status || m.status.value === "loaded" })).sort((a, b) => Number(b.sees) - Number(a.sees)), of = (up: boolean) => { const m = l.find((x) => x.up === up); return m && { model: m.model, name: m.name, sees: m.sees }; }, now = of(true), could = now ? undefined : of(false); return { ...(now ? { now } : {}), ...(could ? { could } : {}) };
}
const listed = async (baseUrl: string, send: typeof fetch): Promise<Listed[]> => { try { const { data } = await (await send(`${baseUrl.replace(/\/+$/, "")}/models`, { signal: AbortSignal.timeout(3000), credentials: "omit", cache: "no-store" })).json(); return Array.isArray(data) ? data : []; } catch { return []; } };
/** Who can draw on a server of one's own. */
export const whoDraws = async (baseUrl: string, send: typeof fetch = (...a) => fetch(...a)) => drawers(await listed(baseUrl, send));
/** What a design has to know about it: plain facts, so they can go to a worker. */
export type Draws = Pick<Provider, "baseUrl" | "apiKey" | "disableThinking"> & { now?: Drawer; could?: Drawer };
/** Who draws when this model is the one that's connected. On this computer that may be another one that's in memory. Anywhere else it's the connected one or nobody: a service lists hundreds, and using one that nobody chose would spend somebody's money. */
export async function drawsFor(p: Provider, send: typeof fetch = (...a) => fetch(...a)): Promise<Draws> {
  const { baseUrl, apiKey, disableThinking } = p, base = { baseUrl, ...(apiKey ? { apiKey } : {}), ...(disableThinking === undefined ? {} : { disableThinking }) }, all = await listed(baseUrl, send), own = all.find((m) => m?.id === p.model), here = /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::|\/|$)/i.test(baseUrl);
  /* What a service offers under a name with no size in it is nearly always a big one. */ const big = (own?.meta?.n_params ?? 0) >= BIG * 1e9 || (here || sizeIn(p.model) ? canDraw(p.model) : true), up = !own?.status || own.status.value === "loaded", mine: Drawer = { model: p.model, name: callIt(p.model), sees: !!own?.architecture?.input_modalities?.includes("image") };
  return { ...base, ...(big && (up || !here) ? { now: mine } : here ? drawers(all) : {}) };
}
/** The same for the design itself. */
export const helpFrom = (d?: Draws): { pen?: Pen; could?: Drawer } => (d ? { ...(d.now ? { pen: penFrom(d.baseUrl, d.now, d) } : {}), ...(d.could ? { could: d.could } : {}) } : {});
/** A writer on any server that speaks the usual way. */
export const writerFrom = (s: Provider, send: typeof fetch = (...a) => fetch(...a)): Writer => async (messages, { most, signal }) => {
  /** One answer, read as it's written, so that one going round in circles is stopped at once. The server stops too when nobody is listening. */
  const once = async (temperature: number): Promise<{ text: string; from: number | null }> => {
    const stop = new AbortController(), all = [stop.signal, /* A long drawing takes a minute. One that takes four isn't coming. */ AbortSignal.timeout(240000), ...(signal ? [signal] : [])];
    const r = await send(`${s.baseUrl.replace(/\/+$/, "")}/chat/completions`, { method: "POST", signal: AbortSignal.any(all), headers: { "content-type": "application/json", ...(s.apiKey ? { authorization: `Bearer ${s.apiKey}` } : {}) }, body: JSON.stringify({ model: s.model, messages, temperature, max_tokens: most, stream: true, ...(s.disableThinking === false ? {} : { chat_template_kwargs: { enable_thinking: false } }) }) }); if (!r.ok) throw new Error(`The model's server answered ${r.status}.`);
    type Part = { choices?: { delta?: { content?: string | null }; message?: { content?: string | null } }[] }; const said = (p: Part) => p.choices?.[0]?.delta?.content ?? p.choices?.[0]?.message?.content ?? "";
    const whole = (t: string) => { const text = said(JSON.parse(t) as Part); return { text, from: circles(text) }; }; if (!r.body) return whole(await r.text());
    const read = r.body.getReader(), words = new TextDecoder(); let rest = "", text = "", looked = 0, plain = ""; const take = (line: string) => { const m = /^data:\s*(\{.*)$/.exec(line.trim()); if (m) try { text += said(JSON.parse(m[1]) as Part); } catch { /* Not a piece of the answer. */ } };
    for (;;) { const { done, value } = await read.read(), bit = done ? words.decode() : words.decode(value, { stream: true }); rest += bit; /* Some servers send it whole all the same. */ if (!text) plain += bit; const l = rest.split("\n"); rest = done ? "" : l.pop()!; for (const x of l) take(x); if (text.length > looked + 200) { looked = text.length; const from = circles(text); if (from !== null) { stop.abort(); return { text, from }; } } if (done) return !text && plain.trim().startsWith("{") ? whole(plain) : { text, from: circles(text) }; }
  };
  /* At its most certain a model can fall into writing the same lines for ever. A little less certain, it comes out of it. */ const a = await once(0); if (a.from === null) return a.text; signal?.throwIfAborted(); const z = await once(0.6); return z.from === null ? z.text : z.text.slice(0, z.from);
};
/** Where a text begins to go round in circles, or null: its last few hundred letters are the same bit again and again. */
export function circles(text: string): number | null {
  const n = text.length; for (let p = 2; p <= 240; p++) { const need = Math.max(400, 5 * p); if (n < need + p) break; let i = n - 1; while (i >= p && text[i] === text[i - p]) i--; if (n - 1 - i >= need) return i + 1; } return null;
}
/** The same, with its name and whether it can see. */
export const penFrom = (baseUrl: string, d: Drawer, { apiKey, disableThinking }: Pick<Provider, "apiKey" | "disableThinking"> = {}, send?: typeof fetch): Pen => ({ name: d.name, sees: d.sees, write: writerFrom({ baseUrl, model: d.model, apiKey, disableThinking }, send) });
