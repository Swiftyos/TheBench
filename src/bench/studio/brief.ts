// The person's own numbers, found by code so none is ever dropped, and matched to things the bench can measure.
import type { ChatTurn } from "../../lib/localModel";
import type { Question } from "../machine/blocks/interview";
import { say, wish, type Goal, type Knob, type Measure, type Must } from "./plan";

export type Dim = "mass" | "length" | "time" | "speed" | "money" | "power" | "energy" | "angle" | "volume" | "share" | "count";
export type Amount = { raw: string; dim: Dim; /** In kg, mm, minutes, km/h, dollars, watts, watt-hours, degrees, millilitres, per cent. */ value: number; op: Must["op"] | null; /** The words around it. */ near: string; noun: string };
const WORDS: Record<string, number> = { half: 0.5, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, hundred: 100, dozen: 12, couple: 2 };
const UNITS: [Dim, RegExp, number][] = [
  ["speed", /^(km\/?h|kph|kilomet(re|er)s? (an|per) hour)\b/, 1], ["speed", /^(mph|miles (an|per) hour)\b/, 1.609], ["speed", /^m\/s\b|^met(re|er)s? (a|per) second\b/, 3.6], ["speed", /^(knots?|kts?)\b/, 1.852],
  ["energy", /^wh\b|^watt[- ]?hours?\b/, 1], ["energy", /^kwh\b/, 1000], ["power", /^(w|watts?)\b/, 1], ["power", /^kw\b/, 1000],
  ["mass", /^(kgs?|kilos?|kilograms?)\b/, 1], ["mass", /^(g|grams?|grammes?)\b/, 0.001], ["mass", /^(lbs?|pounds?)\b/, 0.4536], ["mass", /^(oz|ounces?)\b/, 0.02835], ["mass", /^stone\b/, 6.35], ["mass", /^ton(ne)?s?\b/, 1000],
  ["time", /^(s|secs?|seconds?)\b/, 1 / 60], ["time", /^(mins?|minutes?)\b/, 1], ["time", /^(h|hrs?|hours?)\b/, 60], ["time", /^days?\b/, 1440], ["time", /^weeks?\b/, 10080], ["time", /^months?\b/, 43800], ["time", /^years?\b/, 525600],
  ["length", /^(mm|millimet(re|er)s?)\b/, 1], ["length", /^(cm|centimet(re|er)s?)\b/, 10], ["length", /^(km|kilomet(re|er)s?)\b/, 1e6], ["length", /^(m|met(re|er)s?)\b/, 1000], ["length", /^(inch(es)?|in|")(?![a-z])/, 25.4], ["length", /^(ft|foot|feet|')(?![a-z])/, 304.8], ["length", /^miles?\b/, 1609344], ["length", /^yards?\b/, 914.4],
  ["volume", /^(ml|millilit(re|er)s?)\b/, 1], ["volume", /^(l|lit(re|er)s?)\b/, 1000], ["angle", /^(°(?!c)|degrees?(?! c))/, 1], ["share", /^(%|per ?cent)/, 1], ["money", /^(dollars?|bucks|quid|euros?|usd|gbp|eur)\b/, 1],
];
const MONEY = /cost|budget|price|spend|cheap|under|less than|afford|worth/;
/** Every amount in what they wrote. "Under £200" and "half an hour" count too. */
export function amounts(ask: string): Amount[] {
  const t = ask.toLowerCase().replace(/(\d),(\d{3})\b/g, "$1$2"), out: Amount[] = [], re = /([£$€]\s?)?(\d+(?:\.\d+)?|\b(?:half an?|a (?:couple|dozen|hundred)|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|an?(?= (?:hour|day|week|kilo|met(?:re|er)|foot|inch|litre|mile)\b))\b)(?:\s?(?:-|–|to)\s?(\d+(?:\.\d+)?))?(k\b)?/g;
  for (let m; (m = re.exec(t)); ) {
    const w = m[2], n = /^\d/.test(w) ? Number(w) : w.startsWith("half") ? 0.5 : w.startsWith("a ") ? WORDS[w.slice(2)] : WORDS[w], value = n * (m[4] ? 1000 : 1), after = t.slice(re.lastIndex).replace(/^[\s-]+/, ""), before = t.slice(Math.max(0, m.index - 34), m.index), near = `${before} ${after.slice(0, 30)}`;
    if (/^(d\b|-?axis|st\b|nd\b|rd\b|th\b)/.test(after) || /[a-z]$/.test(before) || (/^\d/.test(w) && /^x\s?\d/.test(after))) continue;
    const op: Amount["op"] = /(under|below|less than|at most|no more than|max(imum)?( of)?|up to|within|cheaper than|lighter than|smaller than)\W*(about )?$/.test(before) ? (/up to\W*$/.test(before) && /(carr|lift|hold|fl(y|ies)|reach|go(es)?)\w*( \w+){0,3} up to\W*$/.test(before) ? ">=" : "<=") : /(over|above|more than|at least|min(imum)?( of)?|longer than|faster than)\W*$/.test(before) ? ">=" : /(about|around|roughly|approximately|~)\W*$/.test(before) ? "~" : null;
    if (m[1]) { out.push({ raw: m[0].trim(), dim: "money", value, op: op ?? "<=", near, noun: "" }); continue; }
    const hit = UNITS.find(([, u]) => u.test(after)); if (hit) { let [dim, u, by] = hit; const word = after.match(u)![0]; if (dim === "mass" && /^pounds?$/.test(word) && MONEY.test(before) && !/carr|lift|weigh|hold/.test(before)) { dim = "money"; by = 1; } out.push({ raw: `${m[0].trim()} ${word}`.trim(), dim, value: value * by, op: op ?? (dim === "money" ? "<=" : null), near, noun: after.slice(word.length).trim().split(/[^a-z]+/)[0] ?? "" }); continue; }
    const noun = after.match(/^[a-z]+(?: [a-z]+)?/)?.[0] ?? ""; if (noun && value === Math.round(value) && value > 0 && !/^(of|it|that|which|and|or|for|in|the|person|people|place|thing|side|way|by)\b/.test(noun)) out.push({ raw: `${m[0].trim()} ${noun}`, dim: "count", value, op: null, near, noun });
  }
  return out;
}
const DIMS: Record<string, [Dim, number]> = { kg: ["mass", 1], g: ["mass", 0.001], mm: ["length", 1], cm: ["length", 10], m: ["length", 1000], km: ["length", 1e6], inch: ["length", 25.4], min: ["time", 1], s: ["time", 1 / 60], h: ["time", 60], days: ["time", 1440], "km/h": ["speed", 1], "m/s": ["speed", 3.6], $: ["money", 1], W: ["power", 1], Wh: ["energy", 1], "°": ["angle", 1], ml: ["volume", 1], l: ["volume", 1000], "%": ["share", 1] };
export type Fit = { id: string; label: string; says: string; unit: string; knob?: Knob; measure?: Measure };
const stems = (s: string) => s.toLowerCase().split(/[^a-z]+/).filter((x) => x.length > 2).map((x) => x.replace(/(ves)$/, "f").replace(/(es|s)$/, ""));
/** What an amount could be about: things measured and numbers that can be set, in the same kind of unit. */
export function fits(a: Amount, ms: Measure[], ks: Knob[]): Fit[] {
  const same = (unit?: string) => DIMS[unit ?? ""]?.[0] === a.dim || (a.dim === "count" && !unit), out: Fit[] = [];
  for (const k of ks) if ("min" in k && k.key !== "limit" /* the weight itself is what gets held to it */ && same(k.unit)) { const real = a.value / (DIMS[k.unit ?? ""]?.[1] ?? 1); if (real >= k.min * 0.5 && real <= k.max * 2) out.push({ id: k.key, label: k.name, says: k.says, unit: k.unit ?? "", knob: k }); }
  for (const m of ms) if (a.dim !== "count" && same(m.unit) && !out.some((x) => x.id === m.id || x.id.endsWith("." + m.id))) out.push({ id: m.id, label: m.label, says: m.label.toLowerCase(), unit: m.unit, measure: m });
  return out;
}
/** What code can settle by itself: only one thing it could be, or a word beside the number that names it. */
export function match(a: Amount, list: Fit[]): Fit | null {
  if (a.dim === "money") return list.find((f) => f.id === "price") ?? null; if (list.length === 1 && a.dim !== "count") return list[0];
  const near = stems(a.near), noun = stems(a.noun), score = (f: Fit) => { const id = f.id.split(".").pop()!, words = [...stems(f.label), ...stems(f.says), id]; let s = 0; if (noun.length && noun.some((n) => words.includes(n))) s += 5; if (near.some((n) => words.includes(n))) s += 1; const h = f.measure?.hint ?? (HINT[id] as RegExp | undefined); if (h?.test(a.near)) s += 3; return s; };
  const ranked = list.map((f) => ({ f, s: score(f) })).sort((p, q) => q.s - p.s); return ranked[0] && ranked[0].s >= 3 && ranked[0].s > (ranked[1]?.s ?? 0) ? ranked[0].f : null;
}
const HINT: Record<string, RegExp> = { minutes: /fl(y|ies|ying|ight)|batter|charge|\bruns?\b|last/, load: /carr|payload|lift|hold|load|support|deliver|weigh/, payload: /carr|payload|parcel|lift|deliver|drop/, inch: /screen|display|monitor/, prop: /prop|drone|quad/, span: /span|wing/, tall: /tall|high|height/, wide: /wide|width/, long: /long|length|deep|depth/, speed: /speed|fast|go(es)? at/, reach: /reach/ };
export const askFit = (ask: string, a: Amount, list: Fit[]): Question => ({ id: "amount", messages: [{ role: "user", content: `Someone wants: "${ask}"\n\nWhat is "${a.raw}" about?\n${list.map((f) => `- ${f.id}: ${f.label.toLowerCase()}, ${f.says}`).join("\n")}\n- none: something else\n\nReply with JSON: {"because": "a few words", "pick": "one of the names above"}` }], schema: { type: "object", additionalProperties: false, required: ["because", "pick"], properties: { because: { type: "string", maxLength: 90 }, pick: { type: "string", enum: [...list.map((f) => f.id), "none"] } } } });
/** An amount turned into something to hold the design to. */
export const mustOf = (a: Amount, f: Fit): Must => ({ id: f.id, label: f.label, op: (a.op === "~" && ["minutes", "payload"].includes(f.id) ? ">=" /* nobody minds a bit more */ : a.op) ?? (f.measure?.better === "less" ? "<=" : f.measure?.better === "more" || ["minutes", "load", "payload"].includes(f.id) ? ">=" : "~"), value: Math.round((a.value / (DIMS[f.unit]?.[1] ?? 1)) * 1000) / 1000, unit: f.unit, words: a.raw });
/** Is it met, and by how much? 0 or less means yes. A little slack on "about". */
export const miss = (m: Must, v: number) => (m.op === ">=" ? (m.value - v) / Math.max(1e-9, Math.abs(m.value)) : m.op === "<=" ? (v - m.value) / Math.max(1e-9, Math.abs(m.value)) : Math.abs(v - m.value) / Math.max(1e-9, Math.abs(m.value)) - 0.08);
export const mustSays = (m: Must) => `${m.label.toLowerCase()} ${m.op === ">=" ? "at least" : m.op === "<=" ? "at most" : "about"} ${say(m.value, m.unit)}`;

// ---- what matters most ----
const WISH: [RegExp, string[], "less" | "more"][] = [
  [/\bfast(er|est)?\b|quick(er|est)?\b|speedy|rapid|racing|\brace\b/, ["top", "speed", "cruise"], "more"], [/\bcheap(er|est)?\b|budget|low[- ]cost|afford|inexpensive/, ["price"], "less"], [/\blight(er|est|weight)\b|\blight (enough|as)\b/, ["kg"], "less"], [/\b(tiny|small(er|est)?|compact|pocket|mini(ature)?|little)\b/, ["wide", "long", "tall"], "less"],
  [/long (flight|range|battery|distance)|for (hours|ages)|all day|as long as|long[- ]lasting|endurance/, ["minutes", "range"], "more"], [/\bfar\b|long[- ]range/, ["range", "minutes"], "more"], [/\bstrong(er|est)?\b|heavy (load|thing)|\bpowerful\b/, ["payload", "load", "carries", "carry", "lift", "thrust"], "more"], [/easy to (build|make)|simple(r|st)?\b|beginner/, ["parts"], "less"], [/long(er)? (run|lasting|battery|between charges)|last(s)? longer|(run|fly|go|work)s? (for )?longer|more (battery|flight time|time)|better battery/, ["minutes"], "more"], [/less power|save (power|energy)/, ["watts"], "less"], [/slow(er)?\b/, ["speed", "cruise", "top"], "less"], [/carr(y|ies) more|lift(s)? more|more (load|weight|lift|payload)/, ["payload", "load", "carries", "carry", "lift"], "more"],
];
export function wishes(ask: string, ms: Measure[]): Goal[] { const t = ask.toLowerCase(), out: Goal[] = []; for (const [re, ids, better] of WISH) { const w = t.match(re), m = w && ids.map((i) => ms.find((x) => x.id === i)).find(Boolean); if (m && !out.some((g) => g.id === m.id)) out.push({ id: m.id, label: m.label, better, because: `You said "${w![0]}"` }); } return out; }
export function askGoal(ask: string, works: string, ms: Measure[]): Question | null {
  const list = ms.filter((m) => m.better && !["thrust", "lift", "stall", "watts"].includes(m.id)).slice(0, 8); if (list.length < 2) return null;
  return { id: "goal", messages: [{ role: "user", content: `Someone wants: "${ask}"\nHow it works: ${works}\n\nWhen the bench has to choose between two good designs, what would matter most to this person?\n${list.map((m) => `- ${m.id}: ${wish(m)}`).join("\n")}\n\nReply with JSON: {"because": "a few words", "pick": "one of the names above"}` }] as ChatTurn[], schema: { type: "object", additionalProperties: false, required: ["because", "pick"], properties: { because: { type: "string", maxLength: 90 }, pick: { type: "string", enum: list.map((m) => m.id) } } } };
}
