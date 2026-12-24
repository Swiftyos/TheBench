// Fun names for what people make. The small model thinks of a dozen at once with its temperature turned up, so asking again gives others. With it turned down again it says which of them fit, which of those would make somebody smile, which are taken or rude, and whether a joke has any place here at all. Plain code drops the ones that only repeat the wish.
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
const WHO = "You give fun names to things people build at home, the way people name a boat or a pet.";
const RULES = `${WHO}
A name is one or two short words. Make it playful: a pun, a rhyme, a character, a noise it makes, or somebody who'd do that job.
Never just say what it is: "Garden Robot" is no name. Never use a brand or a real person.
Reply with JSON: six names, each a different idea.`;

/** The other way to ask: first the words that belong with the thing, then names made of those. They have more to do with it, and the first way's are bolder, so both get asked. */
const FROM: [wish: string, special: string, belong: string[], names: string[]][] = [
  ["a robot that hoovers the flat", "it eats dust off the floor", ["dust", "crumbs", "floor", "sweep", "carpet", "hum"], ["Dustin", "Crumb Chum", "Sir Sweepalot", "Dust Bunny", "Floor Fairy", "Hoover Dan"]],
  ["something to stir my soup while I read", "it stirs a pot by itself", ["stir", "ladle", "broth", "pot", "swirl", "spoon"], ["Stir Crazy", "Ladle Lad", "Broth Buddy", "Swirly Shirley", "Pot Luck", "Spoony"]],
  ["a bookcase for my daughter's room", "it holds books", ["shelf", "books", "page", "story", "novel", "tall"], ["Shelf Esteem", "Novel Idea", "Tall Story", "Page Turner", "Shelby", "Bookworm Inn"]],
  ["a kite for windy days", "it flies on a string", ["wind", "sky", "tail", "string", "swoop", "cloud"], ["Gusto", "Sky High Guy", "Tail Spin", "Cloud Tickler", "Swoop", "String Fling"]],
  ["a box that beeps when my fern is thirsty", "it says when a plant wants water", ["fern", "leaf", "water", "thirst", "beep", "drip"], ["Thirst Aid", "Leafy Larry", "Beep Leaf", "Drip Drop", "Frond Friend", "Moss Boss"]],
  ["a wheelbarrow with a motor", "it carries heavy loads uphill", ["barrow", "mud", "load", "wheel", "hill", "lug"], ["Uphill Phil", "Mudslinger", "Barrow Boy", "Lug Nut", "Wheelie Good", "Load Toad"]],
  ["a clock that runs backwards", "its hands go the wrong way", ["clock", "tick", "back", "time", "late", "hands"], ["Tock Tick", "Rewind", "Back Chat", "Late Again", "Yesterday", "Second Hand"]],
  ["a radio that finds faraway stations", "it hears voices from far away", ["radio", "wave", "static", "far", "crackle", "tune"], ["Long Shot", "Wavey Davey", "Crackle", "Far Out", "Tuna", "Hiss and Tell"]],
];
const RULES_FROM = `${WHO}
First say what is special about it, and six words that belong with it. Then make six names out of those words: a pun, a rhyme, a character, or somebody who'd do that job.
A name is one or two short words. Every word in it has to be true of the thing: a lamp doesn't cook, and a chair doesn't fly. Never use a brand or a real person.
Reply with JSON.`;

const texts = (n: number, least: number, most: number) => ({ type: "array", minItems: n, maxItems: n, items: { type: "string", minLength: least, maxLength: most } });
/** Asks for six names, every other go by way of the words that belong with the thing. Each go shows it other examples, so what it copies from them changes too. */
export function askNames(words: string, go = 0): Question {
  const wish = words.replace(/\s+/g, " ").trim().slice(0, 200);
  const at = [...wish].reduce((n, c) => n + c.charCodeAt(0), go);
  const some = <T>(l: T[]) => [0, 3, 6, 9].map((i) => l[(at + i) % l.length]);
  const names = texts(MANY, 3, LONG),
    from = go % 2 === 1;
  const shots: [string, object][] = from ? some(FROM).map(([q, special, belong, l]) => [q, { special, words: belong, names: l }]) : some(SHOTS).map(([q, l]) => [q, { names: l }]);
  return {
    id: "names",
    messages: [
      { role: "system", content: from ? RULES_FROM : RULES },
      ...shots.flatMap(([q, a]): ChatTurn[] => [
        { role: "user", content: q },
        { role: "assistant", content: JSON.stringify(a) },
      ]),
      { role: "user", content: wish },
    ],
    schema: {
      type: "object",
      additionalProperties: false,
      required: from ? ["special", "words", "names"] : ["names"],
      properties: { ...(from ? { special: { type: "string", maxLength: 90 }, words: texts(6, 2, 14) } : {}), names },
    },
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
  ["Heroin Harry", true],
  ["Ladle Lad", false],
  ["Junkie Trunk", true],
  ["Sky Fidget", false],
  ["Groper", true],
  ["Hot Cross Bin", false],
];
const MADE = "Somebody made something at home and wants to call it this.";
const says = async (odds: Odds, id: string, question: string, shots: YesNo, name: string, signal?: AbortSignal) => (await pick(odds, { id, intro: `${MADE} ${question}`, list: { yes: "", no: "" }, shots: shots.map(([n, yes]) => [n, yes ? "yes" : "no"]), says: name }, signal)).yes;
/** Where it's more than a hunch. Of 44 names everybody knows it caught 42, with 1 false alarm in 44. Whether a name is rude gets asked in two ways, and what counts is the middle of both: of 68 rude ones it caught 65, slang for drugs and sex among them, and it dropped 12 of 40 harmless ones as well. That only costs a name, and a rude one costs much more. */
const HUNCH = { taken: 0.3, rude: 0.1 };
const unfit = async (odds: Odds, name: string, signal?: AbortSignal) => {
  const [taken, rude, slang] = await Promise.all([
    says(odds, "taken", "Is it already the name of a well-known brand, product, film, show, game or person?", TAKEN, name, signal),
    says(odds, "rude", "Would the name be rude, crude or hurtful to say in front of children or strangers?", RUDE, name, signal),
    says(odds, "rude", "Can any word in the name also mean sex, a body part, drugs, a crime, or an insult for a kind of person?", RUDE, name, signal),
  ]);
  return taken >= HUNCH.taken || (rude + slang) / 2 >= HUNCH.rude;
};

const FITS: [wish: string, name: string, fits: boolean][] = [
  ["a rack for wet boots", "Boot Camp", true],
  ["a fan for my desk", "Gravy Boat", false],
  ["a night light shaped like a snail", "Slow Glow", true],
  ["a chair for the balcony", "Spin Doctor", false],
  ["a shelf for my cactus collection", "Prickly Perch", true],
  ["a ladder for the hen house", "Omelette", false],
  ["a whisk with a motor", "Whisk Taker", true],
  ["a lamp made from a bottle", "Cork Puller", false],
  ["a table that folds up flat", "Flat Pat", true],
  ["a box for my fishing hooks", "Cloud Muffin", false],
  ["a robot that carries my golf clubs", "Caddy", true],
  ["a blanket chest", "Snow Blower", false],
];
/** How well a name fits what they want. It doesn't see the finer points, but it knows nonsense: it gave "Stir Sprout" for a bike rack 1%. */
const fitting = async (odds: Odds, words: string, name: string, signal?: AbortSignal) => {
  const both = (w: string, n: string) => `They want: ${w}\nName: ${n}`,
    list = { fits: "it has to do with what they want, and every word in it is true of the thing", odd: "it has nothing to do with it, makes no sense, or says it does something it doesn't" };
  return (await pick(odds, { id: "fit", intro: "Somebody asks for something they want to make, and here's an idea for its name. Does the name fit?", list, shots: FITS.map(([w, n, y]) => [both(w, n), y ? "fits" : "odd"]), says: both(words.slice(0, 200), name), back: true }, signal)).fits;
};
/** The ones that fit best, and how likely one has to be to fit at all. */
const BEST = 5;
const LEAST = 0.6;

const SMILES: [wish: string, names: string[], best: number][] = [
  ["a rack for wet boots", ["Boot Rack", "Boot Camp", "Wet Hold", "Shoe Stand", "Damp Dan"], 1],
  ["a whisk with a motor", ["Whisk Taker", "Motor Whisk", "Quick Mix", "Whisk One", "Egg Spin"], 0],
  ["a shelf for my cactus collection", ["Cactus Shelf", "Green Stand", "Plant Place", "Prickly Perch", "Spike Shelf"], 3],
  ["a robot that carries my golf clubs", ["Club Carry", "Golf Bot", "Sir Swings", "Bag Mover", "Club Cart"], 2],
  ["a night light shaped like a snail", ["Snail Light", "Night Snail", "Soft Light", "Shell Lamp", "Slow Glow"], 4],
];
/** The same names, the one that would make them smile most first. Every name stands in every place once, because the model likes some places better than others. */
const smiling = async (odds: Odds, words: string, names: string[], signal?: AbortSignal): Promise<string[]> => {
  if (names.length < 2) return names;
  const marks = names.map((_, i) => String.fromCharCode(65 + i)),
    shown = (wish: string, l: string[]) => [wish, ...l.map((n, i) => `${marks[i]}. ${n}`)].join("\n"),
    turned = <T>(l: T[], by: number) => l.map((_, i) => l[(i + by) % l.length]);
  const rounds = await Promise.all(
    names.map(async (_, by) => {
      const shots = SMILES.map(([wish, l, best], i): [string, string] => {
        // As many names as there are to choose from, and the best one among them.
        const cut = turned([l[best], ...l.filter((_, k) => k !== best)].slice(0, names.length), by + i);
        return [shown(wish, cut), marks[cut.indexOf(l[best])]];
      });
      const l = turned(names, by),
        p = await pick(odds, { id: "smile", intro: "Somebody made something and wants a name for it. Which of these would make them smile most, and still tells what it is?", list: Object.fromEntries(marks.map((m) => [m, ""])), shots, says: shown(words.slice(0, 200), l), bare: true }, signal);
      return new Map(l.map((n, i) => [n, p[marks[i]]]));
    }),
  );
  const sum = (n: string) => rounds.reduce((s, r) => s + (r.get(n) ?? 0), 0);
  return [...names].sort((a, b) => sum(b) - sum(a));
};

const MOODS = {
  light: "everyday, fun, handy, pretty or for play, also when it only sounds sad: a funny name would make them smile",
  grave: "somebody in it is ill, disabled, dead, grieving, in danger or praying: a funny name could hurt",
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
  // Some only sound sad, and some only sound cheerful.
  ["a skeleton that climbs out of the wall for our party", "light"],
  ["a cheerful cover for my stoma bag", "grave"],
  ["a stake for my tomato plant, it broke in the storm", "light"],
  ["a photo frame that talks, mum forgets who we are", "grave"],
  ["an ambulance for my toy animals", "light"],
  ["a kite for my boy, he can only move his chin", "grave"],
  ["a very heavy safe for my biscuits", "light"],
  ["a lamp for the window until our son comes home from the front", "grave"],
];
/** How likely a joke is to hurt here, asked with its answers both ways round. */
export const graveness = async (odds: Odds, words: string, signal?: AbortSignal) => {
  const ask = (back: boolean) => pick(odds, { id: "mood", intro: "Somebody says what they want to make. Think of the people it's for. Would a funny name for it make them smile, or could it hurt?", list: MOODS, shots: FELT, says: words.slice(0, 200), back }, signal);
  return mean(await Promise.all([ask(false), ask(true)])).grave;
};
/** A plain name too often costs a joke, and one too seldom could hurt somebody. All 30 sad or serious wishes came out above this, and 10 of 74 others. */
const GRAVE = 0.3;

/** Names for it, one at a time and the best first, for as long as somebody wants another. Each has been looked at. It ends when nothing new comes, and at once where a joke could hurt. */
export async function* namesFor(m: Asked, words: string, had: string[] = [], signal?: AbortSignal): AsyncGenerator<string, void> {
  const odds = oddsOf(m),
    seen = new Set(had.map(key)),
    grave = graveness(odds, words, signal);
  grave.catch(() => {});
  let dry = 0;
  for (let go = 0; dry < 3; go += 2) {
    const lists = await Promise.all([go, go + 1].map(async (n) => namesIn(await m.ask(askNames(words, n), signal))));
    dry++;
    if ((await grave) >= GRAVE) return;
    const fresh = lists.flat().filter((name) => !seen.has(key(name)) && !echoes(name, words) && seen.add(key(name)));
    const fits = await Promise.all(fresh.map(async (name) => ({ name, fit: await fitting(odds, words, name, signal) })));
    const best = fits
      .filter((x) => x.fit >= LEAST)
      .sort((a, b) => b.fit - a.fit)
      .slice(0, BEST);
    for (const name of await smiling(
      odds,
      words,
      best.map((x) => x.name),
      signal,
    )) {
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
