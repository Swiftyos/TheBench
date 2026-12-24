// From somebody's words to the right kind of thing. The small model names it and says how it's made, both of which it does well; code finds the likely recipes; the model picks one, or says none of them is it.
import type { ChatTurn } from "../../lib/localModel";
import { HOWS, type How, type Recipe } from "./thing";
import { THINGS } from "./index";

export type Question = { id: string; messages: ChatTurn[]; schema: object };
export type What = { thing: string; how: How; works: string };
const json = (props: Record<string, object>) => ({ type: "object", additionalProperties: false, required: Object.keys(props), properties: props });
const SHOTS: [string, What][] = [
  ["a water bottle", { thing: "water bottle", works: "It holds drinking water and a screw cap keeps it in.", how: "rigid" }],
  ["something that tells me when my plant is dry", { thing: "soil moisture alarm", works: "A probe feels how wet the soil is and a light comes on when it's dry.", how: "gadget" }],
  ["a trolley that follows me round the shops", { thing: "following trolley", works: "Motors turn its wheels and it steers itself after the person.", how: "machine" }],
  ["Ranch dressing. It's easy to make your own delicious, healthy ranch dressing.", { thing: "ranch dressing", works: "Buttermilk, mayonnaise and herbs are whisked together.", how: "food" }],
  ["I want somewhere to sit in the garden", { thing: "garden bench", works: "Boards on four legs hold up two people.", how: "furniture" }],
  ["How to photograph star trails", { thing: "star trail photograph", works: "The shutter stays open while the sky turns.", how: "skill" }],
];
/** What is it, and how is it made? */
export const askWhat = (ask: string): Question => ({ id: "what", messages: [{ role: "system", content: `You sort things people want to make at home by what gets made and how. Reply with JSON.\n${Object.entries(HOWS).map(([k, v]) => `- ${k}: ${v}`).join("\n")}\nthing: the thing that gets made, in one to four plain words.\nworks: one plain sentence on how the real thing does its job.\nhow: one name from the list.` }, ...SHOTS.flatMap(([q, a]): ChatTurn[] => [{ role: "user", content: q }, { role: "assistant", content: JSON.stringify(a) }]), { role: "user", content: ask }], schema: json({ thing: { type: "string", minLength: 2, maxLength: 48 }, works: { type: "string", minLength: 8, maxLength: 200 }, how: { type: "string", enum: Object.keys(HOWS) } }) });
export const readWhat = (a: Record<string, unknown>): What | null => (typeof a.thing === "string" && a.thing.trim() && String(a.how) in HOWS ? { thing: a.thing.trim(), works: String(a.works ?? "").trim(), how: a.how as How } : null);

// ---- finding likely recipes ----
const SMALL = new Set("a an the of for to and or in on with my your our from that this it is its into by as at out up make making build building diy how own homemade simple easy small big mini tiny giant your you i we want need would like some thing something new one two using use used".split(" "));
const stem = (w: string) => w.replace(/(ies)$/, "y").replace(/(sses|shes|ches|xes)$/, (m) => m.slice(0, -2)).replace(/([^s])s$/, "$1").replace(/(ing|ed)$/, "").replace(/e$/, "");
export const words = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length > 1 && !SMALL.has(w)).map(stem);
let rare: Map<string, number> | null = null; const book = new Map<string, { name: Set<string>; like: Set<string>; what: Set<string> }>();
/** Words most recipes share count for little, and words only one has count for a lot. */
function index(): Map<string, number> { if (rare && book.size === THINGS.length) return rare; const seen = new Map<string, number>(); for (const t of THINGS) { const b = { name: new Set(words(`${t.id} ${t.name}`)), like: new Set(words(t.like)), what: new Set(words(t.what)) }; book.set(t.id, b); for (const w of new Set([...b.name, ...b.like, ...b.what])) seen.set(w, (seen.get(w) ?? 0) + 1); } rare = new Map([...seen].map(([w, n]) => [w, Math.log(1 + THINGS.length / n)])); return rare; }
/** The likeliest recipes for some words, best first. What the model called it counts most: it leaves out the chatter. */
export function likely(ask: string, w: What, most = 10): { t: Recipe; score: number }[] {
  const by = index(), thing = words(w.thing), said = words(ask), works = words(w.works), last = thing.at(-1); return THINGS.filter((t) => !t.not?.test(`${ask} ${w.thing}`.toLowerCase())).map((t) => {
    const b = book.get(t.id)!, hit = (list: string[], k: number) => [...new Set(list)].reduce((a, x) => a + k * (by.get(x) ?? 0) * (b.name.has(x) ? 1.4 : b.like.has(x) ? 1 : b.what.has(x) ? 0.7 : 0), 0); return { t, score: hit(thing, 3) + (last && (b.name.has(last) || b.like.has(last)) ? 2.5 : 0) + hit(said, 1) + hit(works, 0.35) + (t.how.includes(w.how) ? 1.5 : 0) };
  }).filter((x) => x.score > 0.6).sort((a, b) => b.score - a.score).slice(0, most);
}
export const NONE = "none";
/** Which of these is it? Or none of them. */
export const askWhich = (ask: string, w: What, list: Recipe[]): Question => ({ id: "which", messages: [{ role: "user", content: `Someone wants to make: "${ask}"\nThat is: ${w.thing}. ${w.works}\n\nThe bench has ready plans for these. Which one makes that thing?\n${list.map((t) => `- ${t.id}: ${t.what}`).join("\n")}\n- ${NONE}: none of these would be the thing they asked for\n\nReply with JSON: {"because": "a few words", "pick": "one of the names above"}` }], schema: json({ because: { type: "string", maxLength: 110 }, pick: { type: "string", enum: [...list.map((t) => t.id), NONE] } }) });
/** Asked once it's settled, so nobody who wanted a water bottle is handed a games console. */
export const askRight = (ask: string, made: string): Question => ({ id: "right", messages: [{ role: "user", content: `Someone asked for: "${ask}"\nThe bench is about to make: ${made}\n\nWould they say that's the thing they asked for? Say no if it's a different kind of thing that only shares a word or a part.\nReply with JSON: {"because": "a few words", "pick": "yes" or "no"}` }], schema: json({ because: { type: "string", maxLength: 110 }, pick: { type: "string", enum: ["yes", "no"] } }) });
