// What a model may say when it asks for a search of its own: which settings move, what should get better, and what has to hold. It turns that into what `improving` takes, or says in plain words what's the matter with it.
import { ranges, varying, type Better, type Hold, type Range, type Search, type Vary } from "./improve";
import { say, type Measure, type Plan } from "./plan";

const OPS = { "at least": ">=", "at most": "<=", about: "~" } as const;
export const AIMS = {
  vary: { type: "array", maxItems: 14, description: "The only settings that may change, such as [{\"setting\": \"thick\", \"low\": 6, \"high\": 30}]. read_design lists them. It works for the sizes in a drawing too. Leave out low and high for a sensible range. What the person asked for stays put. Without this, the Bench picks what to change and keeps the design much as it is.", items: { type: "object", required: ["setting"], additionalProperties: false, properties: { setting: { type: "string", maxLength: 80 }, low: { type: "number" }, high: { type: "number" }, among: { type: "array", items: { type: "string" }, maxItems: 40, description: "Only these choices, for a setting that's a choice." } } } },
  goals: { type: "array", maxItems: 3, description: "What should get better, up to three. Use it instead of measure when there's more than one.", items: { type: "object", required: ["measure", "better"], additionalProperties: false, properties: { measure: { type: "string" }, better: { type: "string", enum: ["less", "more"] } } } },
  keep: { type: "array", maxItems: 8, description: "What has to hold while it looks, such as [{\"measure\": \"wide\", \"is\": \"at most\", \"value\": 600}]. Strength and every other check always hold.", items: { type: "object", required: ["measure", "is", "value"], additionalProperties: false, properties: { measure: { type: "string" }, is: { type: "string", enum: Object.keys(OPS) }, value: { type: "number" } } } },
};
/** Chips and radios are improved by trying every choice they have, which is few. */
export const ONE_AT_A_TIME = "A chip or a radio design can't be searched with vary, goals or keep. Send measure and better instead, and it tries every choice there is.";
type Named = (ms: Measure[], word: string) => Measure | undefined;
const rangeSays = (r: Range) => `- ${r.key.replace(/^s-/, "")} = ${typeof r.now === "number" ? say(r.now, r.unit ?? "") : r.now}: ${r.says}. ${r.among ? r.among.join(" | ") : `${r.low} to ${r.high}${r.unit ? ` ${r.unit}` : ""}`}`;
/** What they asked for, as the search takes it. `notes` go in the answer: a size that was asked for and so stays put. */
export function aimed(p: Plan, ms: Measure[], a: Record<string, unknown>, named: Named): { search: Pick<Search, "vary" | "goals" | "keep">; notes: string[] } | { wrong: string } {
  const list = <T>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []), lost = [...list<{ measure: string }>(a.goals), ...list<{ measure: string }>(a.keep)].find((x) => !named(ms, x.measure)); if (lost) return { wrong: `Nothing measures "${lost.measure}" on this. What's measured: ${ms.map((m) => m.id).join(", ")}.` };
  const goals = list<{ measure: string; better: "less" | "more" }>(a.goals).map((g) => ({ id: named(ms, g.measure)!.id, better: g.better })), keep = list<{ measure: string; is: keyof typeof OPS; value: number }>(a.keep).map((h): Hold => ({ id: named(ms, h.measure)!.id, op: OPS[h.is], value: h.value })), vary = list<Vary & { setting: string }>(a.vary).map(({ setting, ...v }): Vary => ({ ...v, key: setting })), notes: string[] = [];
  if (vary.length) { const { ks, held, wrong } = varying(p, vary), can = ranges(p); if (wrong.length || !ks.length) return { wrong: `${[...wrong, ...(held.length ? [`${held.join(" and ")} ${held.length > 1 ? "stay" : "stays"} as the person asked.`] : [])].join("\n")}\n${can.length ? `What can be varied:\n${can.map(rangeSays).join("\n")}` : "Nothing on this can be varied."}` }; if (held.length) notes.push(`${held.join(" and ")} stayed put, because the person asked for ${held.length > 1 ? "them" : "it"}.`); }
  return { search: { ...(vary.length ? { vary } : {}), ...(goals.length ? { goals } : {}), ...(keep.length ? { keep } : {}) }, notes };
}
/** What to say when a search of theirs found nothing. */
export const nothingFor = (f: Better): string => (f.nearest ? ` None of them would do. The nearest had ${f.nearest.says.charAt(0).toLowerCase()}${f.nearest.says.slice(1)}, and this was still wrong:\n${f.nearest.wrong.map((w) => `- ${w}`).join("\n")}\nLet more settings vary, or let them go further.` : "");
