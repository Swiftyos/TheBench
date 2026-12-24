// One narrow question with a short list of answers, and how likely the model is to give each. Reading the odds takes one word from the model, and tells a firm answer from a guess. Measured on a 3B model: never ask one of these without worked examples, or the order of the answers decides half of them.
import type { ChatTurn } from "../../lib/localModel";
import type { Question } from "../machine/blocks/interview";

/** A question whose answer is one of a few marks: a word or a letter. */
export type Pick = { id: string; messages: ChatTurn[]; marks: string[] };
/** How likely the model is to answer each mark. They needn't add up to one. */
export type Odds = (q: Pick, signal?: AbortSignal) => Promise<Record<string, number>>;
/** A model that answers questions, and can perhaps say how sure it is. */
export type Asked = { ask(q: Question, signal?: AbortSignal): Promise<Record<string, unknown>>; odds?: Odds };

/** Adds up how likely each mark is from the bits of words a model might begin its answer with. A bit that could start several marks belongs to those that nothing longer starts. */
export function marked(first: { token: string; p: number }[], marks: string[]): Record<string, number> {
  const one = marks.every((m) => m.length === 1), low = (t: string) => (one ? t : t.toLowerCase()), bits = first.map((x) => ({ t: low(x.token.replace(/^[\s"'*([{]+|[\s"'*)\]}.:,]+$/g, "")), p: x.p })).filter((x) => x.t), out: Record<string, number> = {};
  for (const { t, p } of bits) { const can = marks.filter((m) => (one ? m === t : low(m).startsWith(t) || t.startsWith(low(m)))), own = can.filter((m) => !bits.some((u) => u.t.length > t.length && low(m).startsWith(u.t))), use = own.length ? own : can; for (const m of use) out[m] = (out[m] ?? 0) + p / use.length; }
  return out;
}
/** Odds from a server that gives them, as llama.cpp does. One that doesn't still answers, and its answer gets all of them. */
export const oddsFrom = (s: { baseUrl: string; model: string; apiKey?: string; disableThinking?: boolean }, send: typeof fetch = (...a) => fetch(...a)): Odds => async (q, signal) => {
  const r = await send(`${s.baseUrl.replace(/\/+$/, "")}/chat/completions`, { method: "POST", signal, headers: { "content-type": "application/json", ...(s.apiKey ? { authorization: `Bearer ${s.apiKey}` } : {}) }, body: JSON.stringify({ model: s.model, messages: q.messages, temperature: 0, max_tokens: 4, logprobs: true, top_logprobs: 20, ...(s.disableThinking === false ? {} : { chat_template_kwargs: { enable_thinking: false } }) }) }); if (!r.ok) throw new Error(`The model's server answered ${r.status}.`);
  const c = ((await r.json()) as { choices?: { message?: { content?: string }; logprobs?: { content?: { top_logprobs?: { token: string; logprob: number }[] }[] } | null }[] }).choices?.[0], top = c?.logprobs?.content?.[0]?.top_logprobs; return marked(top?.length ? top.map((x) => ({ token: x.token, p: Math.exp(x.logprob) })) : [{ token: (c?.message?.content ?? "").trim().split(/\s/)[0], p: 1 }], q.marks);
};
/** For a model that can only answer: what it says gets all the odds. */
const oddsBy = (m: Asked): Odds => async (q, signal) => { const a = await m.ask({ id: q.id, messages: q.messages.map((x) => ({ ...x, content: x.role === "assistant" ? JSON.stringify({ pick: x.content }) : x.content.replace(/Answer with one (letter only|word from the list)\.$/, (_, w) => `Reply with JSON: {"pick": "one ${w === "letter only" ? "letter" : w}"}`) })), schema: { type: "object", additionalProperties: false, required: ["pick"], properties: { pick: { type: "string", enum: q.marks } } } }, signal); return { [String(a.pick)]: 1 }; };
/** The odds a model gives, whichever way it can give them. */
export const oddsOf = (m: Asked): Odds => m.odds ?? oddsBy(m);

const LETTER = (i: number) => String.fromCharCode(65 + i);
/** Puts one question to the model, with its answers written as words or as letters, forwards or backwards, and gives the odds of each, adding up to one. `shots` are worked examples. */
export async function pick<T extends string>(odds: Odds, o: { id: string; intro: string; /** The answers, and a line on each. */ list: Partial<Record<T, string>>; shots: [says: string, answer: T][]; says: string; letters?: boolean; back?: boolean; /** Shows only the line on each answer, and not its short name. */ bare?: boolean; /** Leaves the odds as they come. If it mostly wanted to say something else altogether, none of these is likely, and that shows. */ raw?: boolean }, signal?: AbortSignal): Promise<Record<T, number>> {
  const ids = Object.keys(o.list) as T[]; if (o.back) ids.reverse(); const mark = (id: T) => (o.letters ? LETTER(ids.indexOf(id)) : id), line = (id: T) => { const t = o.list[id]; return `${o.letters ? `${mark(id)}. ` : ""}${o.bare ? t : `${id}${t ? `: ${t}` : ""}`}`; };
  const messages: ChatTurn[] = [{ role: "system", content: `${o.intro}\n\n${ids.map(line).join("\n")}\n\nAnswer with one ${o.letters ? "letter only" : "word from the list"}.` }, ...o.shots.flatMap(([q, a]): ChatTurn[] => [{ role: "user", content: q }, { role: "assistant", content: mark(a) }]), { role: "user", content: o.says }];
  const got = await odds({ id: o.id, messages, marks: ids.map(mark) }, signal), all = o.raw ? 1 : ids.reduce((s, id) => s + (got[mark(id)] ?? 0), 0) || 1; return Object.fromEntries(ids.map((id) => [id, (got[mark(id)] ?? 0) / all])) as Record<T, number>;
}
/** Several answers to one question, as one. */
export const mean = <T extends string>(list: Record<T, number>[]): Record<T, number> => Object.fromEntries(Object.keys(list[0]).map((k) => [k, list.reduce((s, x) => s + (x[k as T] ?? 0), 0) / list.length])) as Record<T, number>;
