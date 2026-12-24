// Questions for the person: one short line, a few answers to tap, and room for an answer of their own. The model writes them, code decides whether they're worth asking, and nobody has to answer.
import type { ChatTurn } from "../../lib/localModel";
import type { Question } from "../machine/blocks/interview";
import { mean, type Odds, pick } from "./odds";

/** One question. `own` is the hint in the box where they can type their own answer. */
export type Quiz = { id: string; says: string; list: { id: string; says: string }[] /** More than one can be true. */; many?: true; own: string };
/** What they tapped and what they typed. Null means "you decide". */
export type Reply = { picks: string[]; own?: string } | null;
export type Person = (q: Quiz) => Promise<Reply>;
/** What was asked, and what they said to it. */
export type Told = { asked: string; said: string };

const list = (l: readonly string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
const tidy = (t: unknown, most: number) =>
  String(t ?? "")
    .replace(/[\p{Cc}\s]+/gu, " ")
    .trim()
    .slice(0, most);
const bare = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
/** Their answer in words, or nothing when they left it to the Bench. Only what was on the list counts as tapped. */
export function said(q: Quiz, r: Reply): string {
  const own = tidy(r?.own, 300).replace(/[.!]+$/, ""),
    picks = q.list.filter((x) => r?.picks.includes(x.id)).map((x) => x.says);
  return list([...(q.many ? picks : own ? [] : picks.slice(0, 1)), ...(own ? [own] : [])]);
}
/** Their wish with the answer on the end, so that everything that reads a wish, the safety checks first of all, reads the answer too. */
export const joined = (ask: string, answer: string) => `${ask.trim().replace(/[\s.,;:!?]+$/, "")}, ${answer}`;

/** What can be missing from a wish that changes how the thing gets built. */
const GAPS = {
  load: "what it has to hold, carry, keep in or work on",
  place: "where it will stand, hang or be used",
  person: "who will use it or wear it",
  size: "how big or how many",
  action: "what it should do, what should set it off, or how it should tell them",
};
export type Gap = keyof typeof GAPS;
const GAP_SHOTS: [string, Gap][] = [
  ["a shelf for my hallway", "load"],
  ["a lamp", "place"],
  ["a mask for the carnival", "person"],
  ["something that tells me when the post has come", "action"],
  ["a kennel for my dog", "size"],
  ["a cart for moving things round the garden", "load"],
  ["a robot that waters my plants", "place"],
  ["a tent", "size"],
  ["a doorbell", "action"],
  ["a stand for my guitar", "load"],
  ["a bench", "place"],
  ["a gadget for my bike", "action"],
  ["a sledge", "person"],
  ["a chest of drawers", "load"],
  ["a rope ladder", "size"],
  ["a pair of stilts", "person"],
];
/** How much they've said besides what it is: every "for", "with" or "that", and every number. What comes after "something" only says what the thing is. */
export const details = (ask: string) =>
  Math.max(0, (ask.toLowerCase().match(/\b(?:for|with|without|that|which|who|to|so|while|when|if|using|inside|under|over|between)\b|\d+(?:[.,]\d+)?/g) ?? []).length - (/^\W*(?:(?:i|we)(?:'d like| want| need)|make me|build me|design)?\s*(?:something|a (?:thing|gadget|device|machine|tool))\b/i.test(ask) ? 1 : 0));
/** Somebody who has said this much knows what they want, and only wants it made. */
export const PLENTY = 2;
/** How likely each thing is to be what's missing most. */
export async function gapsIn(odds: Odds, ask: string, signal?: AbortSignal): Promise<Record<Gap, number>> {
  const one = (back: boolean) =>
    pick<Gap>(odds, { id: "gap", intro: "Somebody says what they want to make at home, and somebody else has to build it from those words alone. What would the builder most need to ask before starting?", list: GAPS, shots: back ? [...GAP_SHOTS].reverse() : GAP_SHOTS, back, says: ask }, signal);
  return mean(await Promise.all([one(false), one(true)]));
}
const SYSTEM = `Somebody wants to make something at home. You ask them one short question about what they haven't said yet, and offer three answers.
The answers are what people would really say, each different enough that the thing would have to be built differently. Each is a few words that fit straight onto the end of their own sentence.
several is true only when more than one of the answers could be true at once.
Reply with JSON.`;
const SHOTS: [ask: string, gap: Gap, question: string, answers: [string, string, string], several?: true][] = [
  ["a shelf for my hallway", "load", "What will stand on it?", ["for keys and post", "for shoes", "for heavy books"], true],
  ["something that tells me when the post has come", "action", "How should it tell you?", ["with a light indoors", "with a sound", "with a message on my phone"], true],
  ["a lamp", "place", "Where will it stand?", ["on a desk", "beside the bed", "on the floor"]],
  ["a kennel for my dog", "size", "How big is your dog?", ["for a small dog", "for a labrador", "for a great dane"]],
  ["a cart for moving things round the garden", "load", "What will it carry most?", ["for bags of soil", "for plants in pots", "for logs"], true],
  ["a sledge", "person", "Who will ride on it?", ["for a small child", "for two children", "for a grown-up"]],
  ["a robot that waters my plants while I'm away", "place", "Where are the plants?", ["in pots on a windowsill", "on a balcony", "in a garden bed"]],
  ["a tent", "size", "How many people sleep in it?", ["for one", "for two", "for a family of four"]],
  ["a gadget for my bike", "action", "What should it do?", ["that shows my speed", "that lights up when I brake", "that sounds an alarm if it's moved"], true],
  ["a mask for the carnival", "person", "Who will wear it?", ["for a grown-up", "for a child of six", "for somebody with glasses"]],
];
/** Things that have a place of their own in the Bench, or that nobody should be asked. */
const NEVER = /\b(tools?|colou?rs?|name|called|budget|cost|price|spend|money|skill|experience|beginner|materials?|printer|solder\w*)\b/i;
const wanting = (ask: string, gap: Gap) => `They want: "${ask}"\nAsk about: ${GAPS[gap]}`;
export const askOpen = (ask: string, gap: Gap): Question => ({
  id: "open",
  messages: [
    { role: "system", content: SYSTEM },
    ...SHOTS.flatMap(([a, g, question, answers, several]): ChatTurn[] => [
      { role: "user", content: wanting(a, g) },
      { role: "assistant", content: JSON.stringify({ question, answers, several: !!several }) },
    ]),
    { role: "user", content: wanting(ask, gap) },
  ],
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["question", "answers", "several"],
    properties: { question: { type: "string", maxLength: 90 }, answers: { type: "array", minItems: 3, maxItems: 3, items: { type: "string", maxLength: 48 } }, several: { type: "boolean" } },
  },
});
/** A question somebody can read at a glance, with answers that differ. Anything else isn't asked. */
export function sound(ask: string, a: Record<string, unknown>): Quiz | null {
  const says = tidy(a.question, 90),
    seen = new Set<string>(),
    l = (Array.isArray(a.answers) ? a.answers : []).map((x) => tidy(x, 48).replace(/[.!?,;]+$/, "")).filter((x) => x && !seen.has(bare(x)) && !!seen.add(bare(x)));
  if (!/^\p{Lu}.*\?$/u.test(says) || says.split(" ").length > 12 || l.length < 2 || NEVER.test(says) || l.some((x) => x.split(" ").length > 8)) return null;
  /* An answer that's in their own words already means they've been asked something they said. */ if (l.some((x) => ` ${bare(ask)} `.includes(` ${bare(x)} `))) return null;
  return { id: "open", says, list: l.slice(0, 4).map((x, i) => ({ id: String(i), says: x })), ...(a.several === true ? { many: true as const } : {}), own: "Or say it in your own words" };
}
/** How likely it has to be that they've said it already for it not to be asked. */
export const KNOWN = 0.7;
const SAID_SHOTS: [string, "said" | "open"][] = [
  ['They want: "a lamp for my desk"\nQuestion: Where will it stand?', "said"],
  ['They want: "a lamp"\nQuestion: Where will it stand?', "open"],
  ['They want: "a shoe rack for six pairs"\nQuestion: How many pairs of shoes?', "said"],
  ['They want: "a shoe rack"\nQuestion: How many pairs of shoes?', "open"],
  ['They want: "a trellis for the climbing roses on my south wall"\nQuestion: What will grow on it?', "said"],
  ['They want: "a trellis"\nQuestion: What will grow on it?', "open"],
  ['They want: "an alarm that buzzes when the fridge door is left open"\nQuestion: How should it warn you?', "said"],
  ['They want: "an alarm for the fridge door"\nQuestion: How should it warn you?', "open"],
  ['They want: "a kennel for my old labrador"\nQuestion: Is it for a big dog or a small one?', "said"],
  ['They want: "a kennel for my dog"\nQuestion: Is it for a big dog or a small one?', "open"],
];
/** How likely the model thinks it is that their wish answers the question already. */
async function answered(odds: Odds, ask: string, q: Quiz, signal?: AbortSignal): Promise<number> {
  const one = (back: boolean) =>
      pick<"said" | "open">(
        odds,
        {
          id: "said",
          intro: "Somebody said what they want to make, and there's a question for them. Have they answered it already?",
          list: { said: "their own words answer it, or leave only one sensible answer", open: "they haven't said, and it could be either way" },
          shots: back ? [...SAID_SHOTS].reverse() : SAID_SHOTS,
          back,
          says: `They want: "${ask}"\nQuestion: ${q.says}`,
        },
        signal,
      ),
    [a, b] = await Promise.all([one(false), one(true)]);
  return (a.said + b.said) / 2;
}
/** The one question worth asking about a wish, if there is one. Whatever goes wrong here only means that nothing gets asked. */
export async function quizFor(mind: { ask(q: Question, signal?: AbortSignal): Promise<Record<string, unknown>>; odds?: Odds }, ask: string, signal?: AbortSignal): Promise<Quiz | null> {
  if (!mind.odds) return null;
  try {
    if (details(ask) >= PLENTY) return null;
    const gaps = await gapsIn(mind.odds, ask, signal),
      gap = (Object.keys(GAPS) as Gap[]).reduce((a, b) => (gaps[b] > gaps[a] ? b : a));
    const q = sound(ask, await mind.ask(askOpen(ask, gap), signal));
    return q && (await answered(mind.odds, ask, q, signal)) < KNOWN ? q : null;
  } catch {
    return null;
  }
}
