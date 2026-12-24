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

/** What can be missing from a wish that changes how the thing gets built. All of it is about the person's own life, which nobody else can know. How the thing should do its job is the builder's worry. */
const GAPS = {
  load: "what they'll put in it or on it, or what it has to carry",
  fit: "how big the thing is that it has to fit, clip onto, cover or go over",
  size: "how big it should be, or for how many",
  person: "who will use it or wear it, and how old or how big they are",
  place: "where it will be used, indoors or outside",
  tell: "how they want to be told, or how they want to switch it on",
};
export type Gap = keyof typeof GAPS;
const GAP_SHOTS: [string, Gap][] = [
  ["a shelf for my hallway", "load"],
  ["a ramp for the shed door", "fit"],
  ["a tent", "size"],
  ["a mask for the carnival", "person"],
  ["a lamp", "place"],
  ["something that tells me when the post has come", "tell"],
  ["a new handle for my saucepan", "fit"],
  ["a cart for moving things round the garden", "load"],
  ["a kennel for my dog", "size"],
  ["a sledge", "person"],
  ["a thermometer", "place"],
  ["a doorbell", "tell"],
  ["a cover for my barbecue", "fit"],
  ["a gift for my uncle, he plays chess", "load"],
  ["a remote control car", "person"],
  ["a chest of drawers", "load"],
  ["a rope ladder", "size"],
  ["a cup holder for my pushchair", "fit"],
];
/** How much they've said besides what it is: every "for", "with" or "that", and every number. What comes after "something" only says what the thing is. */
export const details = (ask: string) =>
  Math.max(0, (ask.toLowerCase().match(/\b(?:for|with|without|that|which|who|to|so|while|when|if|using|inside|under|over|between)\b|\d+(?:[.,]\d+)?/g) ?? []).length - (/^\W*(?:(?:i|we)(?:'d like| want| need)|make me|build me|design)?\s*(?:something|a (?:thing|gadget|device|machine|tool))\b/i.test(ask) ? 1 : 0));
/** Somebody who has said this much knows what they want, and only wants it made. */
export const PLENTY = 2;
/** How clear it has to be that a measure is missing for them to be asked for it all the same. */
export const CLEAR = 0.6;
/** How likely each thing is to be what's missing most. */
export async function gapsIn(odds: Odds, ask: string, signal?: AbortSignal): Promise<Record<Gap, number>> {
  const one = (back: boolean) =>
    pick<Gap>(
      odds,
      { id: "gap", intro: "Somebody says what they want to make at home, and somebody else has to build it from those words alone. Which fact about their own life would the builder most need to ask for before starting?", list: GAPS, shots: back ? [...GAP_SHOTS].reverse() : GAP_SHOTS, back, says: ask },
      signal,
    );
  return mean(await Promise.all([one(false), one(true)]));
}
const SYSTEM = `Somebody wants to make something at home. You ask them one short question about a fact that only they can know, and offer three answers.
Never ask what the thing does or how it should work: that's the builder's job, and everybody knows what a hinge or a boat does.
The answers are what people would really say. Each would make the builder build something clearly different. Each is a few words that fit straight onto the end of their own sentence.
several is true only when more than one of the answers could be true at once.
Reply with JSON.`;
const SHOTS: [ask: string, gap: Gap, question: string, answers: [string, string, string], several?: true][] = [
  ["a shelf for my hallway", "load", "What will stand on it?", ["for keys and post", "for shoes", "for heavy books"], true],
  ["a ramp for the shed door", "fit", "How high is the step?", ["up a step of 5 cm", "up a step of 15 cm", "up a step of 30 cm"]],
  ["something that tells me when the post has come", "tell", "How should it tell you?", ["with a light indoors", "with a sound", "with a message on my phone"], true],
  ["a kennel for my dog", "size", "How big is your dog?", ["for a terrier", "for a labrador", "for a great dane"]],
  ["a cart for moving things round the garden", "load", "What will it carry most?", ["for bags of soil", "for plants in pots", "for logs"], true],
  ["a new handle for my saucepan", "fit", "How was the old one held on?", ["held by one screw", "held by two screws", "held by rivets"]],
  ["a sledge", "person", "Who will ride on it?", ["for a small child", "for two children", "for a grown-up"]],
  ["a robot that waters my plants while I'm away", "size", "How long are you away?", ["for a weekend", "for a week", "for three weeks"]],
  ["a gift for my uncle, he plays chess", "load", "What could it be?", ["a box for his chess pieces", "a folding chess board", "a chess clock"]],
  ["a lamp", "place", "Where will it stand?", ["on a desk", "beside the bed", "outside on the terrace"]],
  ["a cup holder for my pushchair", "fit", "How thick is the bar it goes on?", ["for a bar 2 cm thick", "for a bar 3 cm thick", "for a flat bar"]],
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
/** How likely it has to be that a question is worth asking for it to be asked. */
export const WORTH = 0.62;
const row = (ask: string, question: string, answers: readonly string[]) => `They want: "${ask}"\nQuestion: ${question}\nAnswers: ${answers.join(" / ")}`;
const WORTH_SHOTS: [string, "ask" | "skip"][] = [
  [row("a bench", "How many people should it seat?", ["for one", "for two", "for four"]), "ask"],
  [row("a drawer pull", "What should the pull do when pulled?", ["open the drawer", "ring a bell", "make a click"]), "skip"],
  [row("a kennel for my dog", "How big is your dog?", ["for a terrier", "for a labrador", "for a great dane"]), "ask"],
  [row("a clip for my bedside lamp", "Where will the lamp be?", ["beside the bed", "on the bedside table", "near my bed"]), "skip"],
  [row("a shelf", "What will stand on it?", ["for shoes", "for heavy books", "for plants"]), "ask"],
  [row("a toy boat", "What should the boat do?", ["float on water", "move forward", "fly over waves"]), "skip"],
  [row("a ramp for the shed door", "How high is the step?", ["up a step of 5 cm", "up a step of 15 cm", "up a step of 30 cm"]), "ask"],
  [row("a birdbath", "What must it keep wet?", ["bird water", "water for birds", "a bird's bath"]), "skip"],
  [row("an alarm for the shed", "How should it warn you?", ["with a siren", "with a message on my phone", "with a light"]), "ask"],
  [row("a scarecrow", "How should it respond?", ["with a warm hug", "with a sensor for smell", "with a soft cushion"]), "skip"],
  [row("a helmet for a costume", "Who will wear it?", ["for a child of six", "for a teenager", "for a grown-up"]), "ask"],
  [row("a flag with my initials", "Who owns the flag?", ["myself", "my own person", "me and my family"]), "skip"],
];
/** How likely the model thinks it is that a question is worth somebody's time: they haven't said it, and every answer makes sense and makes a different thing. */
export async function worth(odds: Odds, ask: string, q: Pick<Quiz, "says" | "list">, signal?: AbortSignal): Promise<number> {
  const one = (back: boolean) =>
      pick<"ask" | "skip">(
        odds,
        {
          id: "worth",
          intro: "Somebody said what they want to make, and there's a question for them with three answers. Is it worth asking?",
          list: { ask: "a builder has to know it, they haven't said it, and each answer makes a different thing", skip: "they've said it already, or everybody knows it, or the answers mean the same or make no sense" },
          shots: back ? [...WORTH_SHOTS].reverse() : WORTH_SHOTS,
          back,
          says: row(
            ask,
            q.says,
            q.list.map((x) => x.says),
          ),
        },
        signal,
      ),
    [a, b] = await Promise.all([one(false), one(true)]);
  return (a.ask + b.ask) / 2;
}
/** The one question worth asking about a wish, if there is one. Whatever goes wrong here only means that nothing gets asked. */
export async function quizFor(mind: { ask(q: Question, signal?: AbortSignal): Promise<Record<string, unknown>>; odds?: Odds }, ask: string, signal?: AbortSignal): Promise<Quiz | null> {
  if (!mind.odds) return null;
  try {
    /* Somebody who gave a number has thought about the size. Without one, a long wish may still lack the one measure it all hangs on. */ const much = details(ask) >= PLENTY;
    if (much && /\d/.test(ask)) return null;
    const odds = mind.odds,
      gaps = await gapsIn(odds, ask, signal),
      order = (Object.keys(GAPS) as Gap[]).sort((a, b) => gaps[b] - gaps[a]);
    if (much && !(order[0] === "fit" && gaps.fit > CLEAR)) return null;
    // Two goes at it, about different things, and the better question gets asked. The first idea isn't always the good one.
    const all = await Promise.all(
      order.slice(0, much ? 1 : 2).map(async (gap) => {
        const q = sound(ask, await mind.ask(askOpen(ask, gap), signal));
        return { q, n: q ? await worth(odds, ask, q, signal) : 0 };
      }),
    );
    const best = all.reduce((a, b) => (b.n > a.n + 0.05 ? b : a));
    return best.n >= WORTH ? best.q : null;
  } catch {
    return null;
  }
}
