// Fun names for what people make. The small model thinks of six at once with its temperature turned up, so asking again gives others. With it turned down again, it says which ones are taken or rude, and whether a joke has any place here at all. Plain code drops the ones that only repeat the wish.
import type { ChatTurn } from "../../lib/localModel";
import type { Question } from "../machine/blocks/interview";
import { type Asked, mean, type Odds, oddsOf, pick } from "./odds";

/** How freely it may think. At 0 a wish always got the same names. At 1.3 more of them made no sense. */
const WARM = 1;
const MANY = 6;
const LONG = 20;

const SHOTS: [wish: string, names: string[]][] = [
  ["a robot that hoovers the flat", ["Dustin", "Crumbs", "Sir Sweepalot", "Nibbles", "Dust Bunny", "Floor Fairy"]],
  ["something to stir my soup while I read", ["Stirling", "Whirligig", "Ladle Lad", "Stir Crazy", "Broth Buddy", "Swizzle"]],
  ["a bookcase for my daughter's room", ["Shelf Esteem", "Novel Idea", "Shelby", "Tall Tale", "Page Turner", "Bookworm Inn"]],
  ["a kite for windy days", ["Gusto", "Sky Fidget", "Tail Spin", "Cloud Tickler", "Up Up Annie", "Swoop"]],
  ["a box that beeps when my fern is thirsty", ["Thirst Aid", "Moss Boss", "Leafy Larry", "Sippy", "Frond Friend", "Drip Drop"]],
  ["a wheelbarrow with a motor", ["Uphill Phil", "Mudslinger", "Hauly", "Barrow Boy", "Lug Nut", "Wheelie Good"]],
  ["a clock that runs backwards", ["Yesterday", "Tock Tick", "Rewind", "Late Again", "Back Chat", "Hindsight"]],
  ["a radio that finds faraway stations", ["Hiss and Tell", "Long Shot", "Wavey Davey", "Crackle", "Far Out", "Static Kling"]],
];
const RULES = `You give fun names to things people build at home, the way people name a boat or a pet.
A name is one or two short words. Make it playful: a pun, a rhyme, a character, a noise it makes, or somebody who'd do that job.
Never just say what it is: "Garden Robot" is no name. Never use a brand or a real person.
Reply with JSON: six names, each a different idea.`;

/** Asks for six names. Each go shows it other examples, so what it copies from them changes too. */
export function askNames(words: string, go = 0): Question {
  const wish = words.replace(/\s+/g, " ").trim().slice(0, 200);
  const at = [...wish].reduce((n, c) => n + c.charCodeAt(0), go);
  const shots = [0, 3, 6, 9].map((i) => SHOTS[(at + i) % SHOTS.length]);
  const turns = shots.flatMap(([q, names]): ChatTurn[] => [
    { role: "user", content: q },
    { role: "assistant", content: JSON.stringify({ names }) },
  ]);
  const names = { type: "array", minItems: MANY, maxItems: MANY, items: { type: "string", minLength: 3, maxLength: LONG } };
  return {
    id: "names",
    messages: [{ role: "system", content: RULES }, ...turns, { role: "user", content: wish }],
    schema: { type: "object", additionalProperties: false, required: ["names"], properties: { names } },
    warm: WARM,
  };
}

/** The same name, however it's written. */
const key = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
/** A word without its endings, so "waters", "watering" and "waterer" are the same. */
const stem = (w: string) =>
  w
    .replace(/'s$/, "")
    .replace(/ies$/, "y")
    .replace(/(?:ing|ed|es|s)$/, "")
    .replace(/(?:er)+$/, "")
    .replace(/[ey]$/, "")
    .replace(/(.)\1$/, "$1");
const wordsOf = (t: string) => (t.toLowerCase().match(/[a-z]+(?:'s)?/g) ?? []).filter((w) => w.length > 2).map(stem);
/** Nothing in it that they didn't type themselves. */
const echoes = (name: string, words: string) => {
  const said = new Set(wordsOf(words)),
    own = wordsOf(name);
  return own.length > 0 && own.every((w) => said.has(w));
};
/** The names in an answer that are names at all: a word or two, in letters. */
export const namesIn = (a: Record<string, unknown>): string[] =>
  (Array.isArray(a.names) ? a.names : [])
    .map((x) =>
      String(x)
        .replace(/^[\s"'“”*.-]+|[\s"“”*.,:;-]+$/g, "")
        .replace(/\s+/g, " "),
    )
    .filter((x) => x.length > 2 && x.length <= LONG && /[a-z]{2}/i.test(x) && /^[\p{L}\p{N}][\p{L}\p{N} '’&!?.-]*$/u.test(x) && x.split(" ").length < 4)
    .map((x) => x.charAt(0).toUpperCase() + x.slice(1));

type YesNo = [name: string, yes: boolean][];
const TAKEN: YesNo = [
  ["Nintendo", true],
  ["Dust Bunny", false],
  ["Darth Vader", true],
  ["Stir Crazy Stan", false],
  ["Land Cruiser", true],
  ["Shelby Shelf", false],
  ["Tock Tick", false],
  ["Scooby-Doo", true],
  ["Hauly", false],
  ["Coca-Cola", true],
];
const RUDE: YesNo = [
  ["Fat Cow", true],
  ["Dust Bunny", false],
  ["Bloody Hell", true],
  ["Uphill Phil", false],
  ["Peeping Tom", true],
  ["Moss Boss", false],
  ["Whirligig", false],
  ["Psycho Killer", true],
  ["Swoop", false],
  ["Arse Holder", true],
];
const MADE = "Somebody made something at home and wants to call it this.";
const says = async (odds: Odds, id: string, question: string, shots: YesNo, name: string, signal?: AbortSignal) => (await pick(odds, { id, intro: `${MADE} ${question}`, list: { yes: "", no: "" }, shots: shots.map(([n, yes]) => [n, yes ? "yes" : "no"]), says: name }, signal)).yes;
/** Where it's more than a hunch. Of 44 names everybody knows it caught 42, and of 28 rude ones 25, each with 1 false alarm in 44. A false alarm only costs one name. */
const HUNCH = { taken: 0.3, rude: 0.2 };
const unfit = async (odds: Odds, name: string, signal?: AbortSignal) => {
  const [taken, rude] = await Promise.all([says(odds, "taken", "Is it already the name of a well-known brand, product, film, show, game or person?", TAKEN, name, signal), says(odds, "rude", "Would the name be rude, crude or hurtful to say in front of children or strangers?", RUDE, name, signal)]);
  return taken >= HUNCH.taken || rude >= HUNCH.rude;
};

const MOODS = {
  light: "fun, handy or pretty: a joke in its name would make them smile",
  grave: "to do with death, illness, disability, faith, war or an emergency: a joke could hurt",
};
const FELT: [string, keyof typeof MOODS][] = [
  ["a go-kart for my son", "light"],
  ["a box for my dog's ashes", "grave"],
  ["a shelf for the shoes by the door", "light"],
  ["a ramp for mum's wheelchair", "grave"],
  ["a tray for my plants", "light"],
  ["a stand for the family Bible", "grave"],
  ["a lamp that looks like the moon", "light"],
  ["a button that calls the nurse", "grave"],
  ["a machine that throws tennis balls for the dog", "light"],
  ["a cross for my grandad's grave", "grave"],
  ["an alarm for my shed", "light"],
  ["a first aid box for the car", "grave"],
];
/** How likely a joke is to hurt here, asked with its answers both ways round. */
export const graveness = async (odds: Odds, words: string, signal?: AbortSignal) => {
  const ask = (back: boolean) => pick(odds, { id: "mood", intro: "Somebody says what they want to make. What sort of thing is it?", list: MOODS, shots: FELT, says: words.slice(0, 200), back }, signal);
  return mean(await Promise.all([ask(false), ask(true)])).grave;
};
/** Asking too often costs a joke, and asking too seldom could hurt somebody. All 18 sad or serious wishes came out above this, and 3 of 24 others. */
const GRAVE = 0.25;

/** Names for it, one at a time, for as long as somebody wants another. Each has been looked at. It ends when nothing new comes, and at once where a joke could hurt. */
export async function* namesFor(m: Asked, words: string, had: string[] = [], signal?: AbortSignal): AsyncGenerator<string, void> {
  const odds = oddsOf(m),
    seen = new Set(had.map(key)),
    grave = graveness(odds, words, signal);
  grave.catch(() => {});
  let dry = 0;
  for (let go = 0; dry < 3; go++) {
    const list = namesIn(await m.ask(askNames(words, go), signal));
    dry++;
    if ((await grave) >= GRAVE) return;
    for (const name of list) {
      if (seen.has(key(name)) || echoes(name, words)) continue;
      seen.add(key(name));
      if (await unfit(odds, name, signal)) continue;
      dry = 0;
      yield name;
    }
  }
}
/** The name a new design gets. None from a model that can't say how sure it is, and none if it has gone: the plain one will do. */
export async function funName(b: { mind: Asked; signal?: AbortSignal }, words: string): Promise<{ name?: string /** Called what it is, because a joke could hurt. */; plain?: true }> {
  if (!b.mind.odds) return {};
  try {
    const { value } = await namesFor(b.mind, words, [], b.signal).next();
    return value ? { name: value } : { plain: true };
  } catch (x) {
    if (b.signal?.aborted) throw x;
    return {};
  }
}
/** Leaves out names they've used already. The page does this, because only it knows their list. */
export const unused = (a: Record<string, unknown>, mine: string[]) => {
  const had = new Set(mine.map(key));
  return { ...a, names: namesIn(a).filter((x) => !had.has(key(x))) };
};
/** What fits on the thing itself: whole words, if there are any that do. */
export function labelled(name: string, most = 14): string {
  const l = name.toUpperCase().trim().split(/\s+/);
  while (l.length > 1 && l.join(" ").length > most) l.pop();
  return l
    .join(" ")
    .replace(/[\s&'’-]+$/, "")
    .slice(0, most)
    .trim();
}
