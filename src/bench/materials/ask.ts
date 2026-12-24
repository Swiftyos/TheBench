// Letting a small model choose what something is made of. Code has already thrown out everything that's too weak, too hot, unsafe or beyond their tools; the model picks one of a few that all work, and can only answer with a material that's in the library.
import type { ChatTurn } from "../../lib/localModel";
import type { GroupId, MaterialId } from "./index";
import { fits, type Fit, type Need } from "./pick";
import { usual } from "./usual";
export type Question = { id: string; messages: ChatTurn[]; schema: object };
const json = (props: Record<string, object>) => ({ type: "object", additionalProperties: false, required: Object.keys(props), properties: props });
/** The most a small model is asked to choose between. */
export const MOST = 8;
/** Up to eight that do the job: what such a thing is usually made of first, if `what` is something common and those can do it. Each one more from the same family counts a little less, so the list is varied without leaving out the second-best wood for the sake of a worse metal. */
export function shortlist(what: string, need: Need, most = MOST): Fit[] {
  const all = fits(need), known = usual(what), out: Fit[] = [], seen = new Map<GroupId, number>(), worth = (f: Fit) => { const i = known.indexOf(f.id); return i >= 0 ? 9 - i : f.score - 0.45 * (seen.get(f.m.in) ?? 0); };
  while (out.length < most && out.length < all.length) { const f = all.filter((x) => !out.includes(x)).reduce((a, x) => (worth(x) > worth(a) ? x : a)); out.push(f); seen.set(f.m.in, (seen.get(f.m.in) ?? 0) + 1); }
  return out;
}
/** What it is, and how it does here, in one line. */
const line = (f: Fit, often: boolean) => `- ${f.id}: ${f.m.name}. ${f.m.what}${often ? " Often used for this." : ""}${f.can.can === "yes" ? "" : f.can.can === "buy" ? " They'd have to buy or borrow a tool." : " They'd have to send it out."}`;
/** Which material? `what` is the thing being made, in a few words. Null when nothing in the library does the job, or when only one does and there's nothing to ask: look at `shortlist` first. */
export function askMaterial(what: string, need: Need, most = MOST): Question | null {
  const list = shortlist(what, need, most), known = usual(what); if (list.length < 2) return null;
  return { id: "material", messages: [{ role: "user", content: `Someone is making: ${what}\n\nEach of these is strong and safe enough for it. Which one would a good maker choose?\n${list.map((f) => line(f, known.includes(f.id))).join("\n")}\n\nReply with JSON: {"because": "a few words", "pick": "one of the names above"}` }], schema: json({ because: { type: "string", maxLength: 110 }, pick: { type: "string", enum: list.map((f) => f.id) } }) };
}
/** The material it named, or the best one if it answered with something else. Pass the same words and needs as the question had. */
export const readMaterial = (a: Record<string, unknown>, what: string, need: Need, most = MOST): MaterialId | undefined => { const list = shortlist(what, need, most); return (list.find((f) => f.id === a.pick) ?? list[0])?.id; };
