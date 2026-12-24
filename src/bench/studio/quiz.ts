// One question for the person, with a few answers to tap and room for an answer of their own. A small model is good at picking and bad at writing, so every question here was written by hand. The model only says what sort of thing it is and what's missing. Nobody has to answer.
import type { Question } from "../machine/blocks/interview";
import { type Odds, pick } from "./odds";

/** One question. `own` is the hint in the box where they can type their own answer. */
export type Quiz = { id: string; says: string; list: { id: string; says: string }[] /** More than one can be true. */; many?: true; own: string /** What the way out says, where "You decide" makes no sense. */; skip?: string };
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
const COUNTS = "one two three four five six seven eight nine ten eleven twelve".split(" "),
  UNIT = 'mm|cm|m|km|kg|g|ml|l|litres?|liters?|metres?|meters?|centimetres?|centimeters?|millimetres?|millimeters?|inch(?:es)?|in|ft|foot|feet|kilos?|grams?|years?(?: old)?|"',
  NUMBER = new RegExp(`(\\d+(?:\\.\\d+)?)(?:\\s?(${UNIT}))?(?![\\w.])`, "i"),
  /** A number with nothing after it that says of what: "seven", "about 7 cm", "7, and one is a top hat". */ ALONE = new RegExp(
    `^((?:about|around|roughly|maybe|probably|just|only|at least|at most|up to|for|say|say about) )*(\\d+(?:\\.\\d+)?|${COUNTS.join("|")}|a dozen)(?:\\s?(${UNIT}))?(?=$|[,;.!?]|\\s+(?:and|but|or so|ish|please|i think|because|if|though)\\b)`,
    "i",
  );
/** "Seven" says nothing on the end of a wish. So a number on its own gets the question's words back round it: "to hold 7 hats". */
export function whole(q: Pick<Quiz, "list" | "own">, own: string): string {
  const m = ALONE.exec(own);
  if (!m) return own;
  /* The answer in the middle is the pattern, or the hint when the answers aren't all about a number: "a double mattress, 135 cm wide" isn't. What it's like, "like a pencil", goes. */ const all = q.list.every((x) => /^[^,]*$/.test(x.says.slice(0, x.says.search(NUMBER))) && NUMBER.test(x.says)),
    from = (all ? q.list[Math.floor(q.list.length / 2)].says : q.own.replace(/^.*?\blike: /, "")).replace(/, like .*$/, ""),
    was = NUMBER.exec(from);
  if (!was) return own;
  const n = /^\d/.test(m[2]) ? m[2] : m[2].toLowerCase() === "a dozen" ? "12" : String(COUNTS.indexOf(m[2].toLowerCase()) + 1),
    unit = m[3] ?? was[2] ?? "",
    gap = was[0].includes(" ") ? " " : "";
  return `${from.slice(0, was.index)}${n}${unit ? gap + unit : ""}${from.slice(was.index + was[0].length)}${own.slice(m[0].length)}`;
}
/** Their answer in words, or nothing when they left it to the Bench. Only what was on the list counts as tapped. */
export function said(q: Quiz, r: Reply): string {
  const own = whole(q, tidy(r?.own, 300).replace(/[.!]+$/, "")),
    picks = q.list.filter((x) => r?.picks.includes(x.id)).map((x) => x.says);
  return list([...(q.many ? picks : own ? [] : picks.slice(0, 1)), ...(own ? [own] : [])]);
}
/** Their wish with the answer on the end, so that everything that reads a wish, the safety checks first of all, reads the answer too. */
export const joined = (ask: string, answer: string) => `${ask.trim().replace(/[\s.,;:!?]+$/, "")}, ${answer}`;

// ---- the questions ----
type Asks = { says: string; list: readonly string[] /** An answer of their own that would read well, as a hint. */; like: string };
const quizOf = (id: string, a: Asks): Quiz => ({ id, says: a.says, list: a.list.map((says, i) => ({ id: String(i), says })), own: `Or type your own, like: ${a.like}` });
/** Every question that's the same whoever asks. Each answer changes a size or a part, and reads well on the end of a wish. */
export const ASKS = {
  person: { says: "Who is it for?", list: ["for a child about 6 years old", "for a teenager about 13 years old", "for an adult"], like: "for a 9 year old" },
  people: { says: "How many people is it for?", list: ["for 2 people", "for 4 people", "for 6 people"], like: "for 3 people" },
  step: { says: "How high is the step?", list: ["for a step 5 cm high, like a door sill", "for a step 12 cm high, like a kerb", "for a step 20 cm high, like a stair"], like: "for a step 15 cm high" },
  wobble: { says: "How big is the gap?", list: ["for a gap 2 mm high, like a coin", "for a gap 7 mm high, like a pencil", "for a gap 15 mm high, like a finger"], like: "for a gap 3 mm high" },
  gap: { says: "How wide is the gap?", list: ["for a gap 5 cm wide", "for a gap 15 cm wide", "for a gap 30 cm wide"], like: "for a gap 22 cm wide" },
  strap: { says: "How wide is the strap?", list: ["for a strap 2 cm wide", "for a strap 3 cm wide", "for a strap 4 cm wide"], like: "for a strap 25 mm wide" },
  bar: { says: "How thick is the bar it goes on?", list: ["for a bar 1.5 cm thick, like a finger", "for a bar 2.5 cm thick, like a broom handle", "for a bar 5 cm thick, like a scaffolding pole"], like: "for a bar 32 mm thick" },
  shaft: { says: "How thick is the pin it pushes onto?", list: ["for a pin 6 mm thick, like a drinking straw", "for a pin 8 mm thick, like a pencil", "for a pin 10 mm thick, like a fat pen"], like: "for a D-shaped pin 6 mm thick" },
  axle: { says: "How thick is the axle it goes on?", list: ["for an axle 8 mm thick, like a pencil", "for an axle 12 mm thick, like a little finger", "for an axle 20 mm thick, like a thumb"], like: "for an axle 16 mm thick" },
  rise: { says: "How high does it have to reach?", list: ["for something 30 cm high, like a low sofa", "for something 50 cm high, like a bed", "for something 75 cm high, like a table"], like: "for a bed 60 cm high" },
  opening: { says: "How wide is the opening?", list: ["for an opening 60 cm wide", "for an opening 80 cm wide, like a door", "for an opening 120 cm wide"], like: "for an opening 95 cm wide" },
  mattress: { says: "How big is the mattress?", list: ["for a single mattress, 90 cm wide", "for a double mattress, 135 cm wide", "for a king size mattress, 150 cm wide"], like: "for a mattress 120 cm wide" },
  screen: { says: "How big is the screen?", list: ["for a 32 inch screen", "for a 43 inch screen", "for a 55 inch screen"], like: "for a 50 inch screen" },
  angle: { says: "What angle do you need?", list: ["at 30 degrees", "at 45 degrees", "at 60 degrees"], like: "at 22.5 degrees" },
  weight: { says: "How much weight does it have to take?", list: ["to take 10 kg, like a bucket of water", "to take 25 kg, like a bag of cement", "to take 75 kg, like three bags of cement"], like: "to take 40 kg" },
  pots: { says: "Where will it live?", list: ["on a windowsill indoors", "on a balcony", "outdoors in the garden"], like: "on a balcony railing" },
  place: { says: "Where will it live?", list: ["kept indoors", "kept outdoors under a roof", "kept outdoors in the rain"], like: "kept in a damp shed" },
  light: { says: "What should switch it on?", list: ["coming on when it gets dark", "coming on when somebody walks past", "coming on when I press a switch"], like: "coming on when I clap" },
  plants: { says: "How many plants should it water?", list: ["for 3 plants", "for 8 plants", "for 20 plants"], like: "for 5 big pots" },
  food: { says: "What sort of food goes in it?", list: ["for dry food", "for wet food from a tin", "for fresh food"], like: "for dry food, two meals a day" },
  opens: { says: "What should make it open?", list: ["opening by itself when it gets light", "opening by itself at a set time", "opening when I press a button"], like: "opening at 7 in the morning" },
  room: { says: "How wide is the space for it?", list: ["for a space 60 cm wide", "for a space 1 m wide", "for a space 2 m wide"], like: "for a space 85 cm wide" },
  plot: { says: "How much ground is there for it?", list: ["on a patch 1 m long", "on a patch 2 m long", "on a patch 4 m long"], like: "on a patch 3 m by 2 m" },
  away: { says: "How long are you away?", list: ["for 3 days away", "for a week away", "for 2 weeks away"], like: "for 10 days away" },
} satisfies Record<string, Asks>;
type AskId = keyof typeof ASKS | "pet" | "count";

/** Pets that come in different sizes, and answers that somebody who has one knows. A cat is a cat, and nobody knows how big a wild hedgehog is. */
const PETS: [RegExp, Asks][] = [
  [/\bdogs\b/i, { says: "How big are your dogs?", list: ["for small dogs, like terriers", "for medium dogs, like spaniels", "for big dogs, like labradors"], like: "for two greyhounds" }],
  [/\b(?:puppy|pup)\b/i, { says: "How big will your puppy get?", list: ["for a dog that stays small, like a terrier", "for a dog that gets to medium size, like a spaniel", "for a dog that gets big, like a labrador"], like: "for a greyhound puppy" }],
  [/\b(?:dog|doggy)\b/i, { says: "How big is your dog?", list: ["for a small dog, like a terrier", "for a medium dog, like a spaniel", "for a big dog, like a labrador"], like: "for a greyhound" }],
  [/\b(?:rabbits|bunnies)\b/i, { says: "How many rabbits is it for?", list: ["for 2 rabbits", "for 3 rabbits", "for 4 rabbits"], like: "for 2 giant rabbits" }],
  [/\b(?:rabbit|bunny)\b/i, { says: "How big is your rabbit?", list: ["for a dwarf rabbit", "for an ordinary rabbit", "for a giant rabbit"], like: "for 2 lop-eared rabbits" }],
  [/\b(?:tortoise|terrapin|turtle|lizard|gecko|snake)\b/i, { says: "How long is it?", list: ["for one as long as a hand", "for one as long as a forearm", "for one as long as an arm"], like: "for a young one, still growing" }],
];
/** Animals kept together, which are much of a size. How many there are decides how big it has to be. */
const FLOCK = /\b(hen|chicken|duck|quail|guinea pig|gerbil|ferret|rat|pigeon|goat)s?\b/i;

const petIn = (ask: string): Asks | undefined => {
  const flock = ask.match(FLOCK)?.[1].toLowerCase();
  return flock ? { says: `How many ${several(flock)} is it for?`, list: [2, 4, 8].map((n) => `for ${n} ${several(flock)}`), like: `for 5 ${several(flock)}` } : PETS.find(([re]) => re.test(ask))?.[1];
};

// ---- what sort of thing it is ----
const KINDS = {
  body: "somebody rides it, wears it or sits in it, and it has to be the right size for them",
  pet: "a bed, a home or something to wear for a pet",
  rack: "it keeps a number of the same thing, such as bottles or coats",
  seats: "a number of people sit at it, sit on it or sleep in it",
  fits: "it goes onto, over, into or across something they've got already, which could be any size",
  heavy: "it carries, lifts or holds up something heavy",
  either: "it stands in one place, and could just as well be for indoors as for out in the rain",
  acts: "it switches itself on, or does a job while nobody is there",
  fills: "big furniture or a small building, as wide as the space they have for it",
  other: "anything else: toys, games, music, presents, ornaments, tools, and things that come in one usual size",
};
export type Kind = keyof typeof KINDS;
const KIND_SHOTS: [string, Kind][] = [
  ["a wine rack", "rack"],
  ["a chess set", "other"],
  ["a sledge", "body"],
  ["a ramp for the shed door", "fits"],
  ["a flute", "other"],
  ["a picnic table", "seats"],
  ["lights for the stairs", "acts"],
  ["a stand for my tablet", "other"],
  ["a run for my tortoise", "pet"],
  ["a wardrobe", "fills"],
  ["a lamp shaped like a mushroom", "other"],
  ["a trolley for moving sacks of soil", "heavy"],
  ["a robot dog", "other"],
  ["a flower box", "either"],
  ["a doorstop", "other"],
  ["a knight's breastplate", "body"],
  ["a new handle for my saucepan", "fits"],
  ["a gate for the drive", "fits"],
  ["a fly screen for the kitchen window", "fits"],
  ["a clock", "other"],
  ["somewhere to hang our coats", "rack"],
  ["a stable for toy horses", "rack"],
  ["a tray for paintbrushes", "rack"],
  ["something that opens the curtains for me", "acts"],
  ["a thing that gives the hens their corn", "acts"],
  ["a present for my uncle", "other"],
  ["a tent", "seats"],
  ["a basket for the dog to sleep in", "pet"],
  ["a workbench", "fills"],
  ["a buzzer that tells me the iron is on", "other"],
  ["a clip that holds my torch on the tent pole", "fits"],
  ["a nutcracker", "other"],
  ["a bed", "fits"],
  ["a soapbox cart", "body"],
  ["a storage box for cushions", "either"],
  ["roller skates", "body"],
  ["a hoist for the garage", "heavy"],
  ["a birdbath", "other"],
  ["a buckle for a rucksack", "fits"],
  ["a rack for pushchairs outside the school", "rack"],
  ["a slingshot for water balloons", "other"],
  ["a clothes horse", "other"],
  ["an electric bike", "body"],
  ["a model of a castle", "other"],
];
/** How likely the wish is to be for each kind of thing. The list is shown both ways round and the odds multiplied, because a small model leans to whatever it read last. */
async function both<T extends string>(odds: Odds, o: { id: string; intro: string; list: Partial<Record<T, string>>; shots: [string, T][]; says: string }, signal?: AbortSignal): Promise<Record<T, number>> {
  const [a, b] = await Promise.all([pick<T>(odds, { ...o, raw: true }, signal), pick<T>(odds, { ...o, raw: true, back: true, shots: [...o.shots].reverse() }, signal)]);
  return Object.fromEntries((Object.keys(o.list) as T[]).map((k) => [k, Math.sqrt(a[k] * b[k])])) as Record<T, number>;
}
export const kindOf = (odds: Odds, ask: string, signal?: AbortSignal) => both<Kind>(odds, { id: "kind", intro: "Somebody says what they want to make at home. Sort it by what the builder would have to find out before starting.", list: KINDS, shots: KIND_SHOTS, says: ask }, signal);

// ---- what's missing ----
type Sort = { intro: string /** What it could be. Each is a question by its own name, unless `asks` says which question it leads to. */; list: Record<string, string>; asks?: Record<string, AskId>; shots: [string, string][] };
/** For each kind of thing, which question to ask, if any. "None" is a good answer: most things need no question. */
const SORTS: Partial<Record<Kind, Sort>> = {
  rack: {
    intro: "Somebody says what they want to make at home, to keep something in or on. How much goes in it?",
    list: {
      several: "several of the same thing, side by side, each in its own place: a rack or a row of hooks",
      one: "one thing by itself: a stand, a holder or a case made for just one",
      mixed: "all sorts of odds and ends together, or a loose heap, a roll or a pile of paper",
      none: "nothing is kept in it",
    },
    asks: { several: "count" },
    shots: [
      ["a wine rack", "several"],
      ["a stand for my trumpet", "one"],
      ["a sewing basket", "mixed"],
      ["hooks for our coats", "several"],
      ["a cradle for a mobile phone", "one"],
      ["a tray for paintbrushes", "several"],
      ["a jewellery box", "mixed"],
      ["a stand for a flip chart", "one"],
      ["a mug tree", "several"],
      ["a wheel for my bike", "none"],
      ["a case for my drill", "one"],
      ["a rack for spare wheels", "several"],
      ["a holder for kitchen roll", "one"],
      ["a letter tray", "mixed"],
      ["a shelf for my records", "several"],
      ["a box for tickets", "mixed"],
      ["a carrier for my canoe", "one"],
      ["a chest for toys", "mixed"],
      ["a stand for snooker cues", "several"],
      ["a stool", "none"],
      ["a board for hanging my medals", "several"],
      ["a frame for a punch bag", "one"],
    ],
  },
  body: {
    intro: "Somebody says what they want to make at home. What does somebody's body do with it?",
    list: {
      wears: "it's put on like clothes: on the head, the body, the hands, the legs or the feet",
      rides: "it moves along with somebody standing or sitting on it",
      rests: "it stays in its place, and they sit, lie, climb or hang on it",
      carries: "it's hung on them or carried, such as jewellery and bags",
      holds: "it's held in the hand, such as tools and toys",
      none: "it's for a baby, a doll or an animal, or it has nothing to do with a body",
    },
    asks: { wears: "person", rides: "person" },
    shots: [
      ["a sledge", "rides"],
      ["a necklace", "carries"],
      ["stilts", "wears"],
      ["an umbrella", "holds"],
      ["a knight's breastplate", "wears"],
      ["a brooch", "carries"],
      ["a deckchair", "rests"],
      ["a unicycle", "rides"],
      ["a tote bag", "carries"],
      ["snowshoes", "wears"],
      ["a remote control car", "none"],
      ["a wizard's cloak", "wears"],
      ["a cot", "none"],
      ["a loft ladder", "rests"],
      ["a balance bike", "rides"],
      ["a dog lead", "none"],
      ["a waistcoat", "wears"],
      ["a hairbrush", "holds"],
      ["a pedal car", "rides"],
      ["a purse", "carries"],
      ["a wetsuit", "wears"],
      ["a rope swing", "rests"],
      ["a coat for a teddy bear", "none"],
      ["a raft", "rides"],
    ],
  },
  pet: {
    intro: "Somebody says what they want to make at home, and there's an animal in it. Does it have to be big enough for the animal?",
    list: { pet: "the animal sleeps in it, lives in it or wears it", none: "it's for feeding, catching, keeping out or playing with an animal, or only looks like one" },
    shots: [
      ["a run for my tortoise", "pet"],
      ["a dog lead", "none"],
      ["a basket for the dog to sleep in", "pet"],
      ["a fence that foxes can't get over", "none"],
      ["a coat for my puppy", "pet"],
      ["a wooden elephant", "none"],
      ["a coop for our ducks", "pet"],
      ["a scratching post", "none"],
      ["a hay rack for the rabbits", "none"],
      ["a cage for a pair of gerbils", "pet"],
      ["a tin that keeps mice out of the biscuits", "none"],
      ["a ball launcher for the dog", "none"],
    ],
  },
  seats: {
    intro: "Somebody says what they want to make at home. How does it change with the number of people?",
    list: { people: "people share it, so it has to be longer or wider for more of them", none: "one person uses it at a time, or it's for something else" },
    shots: [
      ["a picnic table", "people"],
      ["a step stool", "none"],
      ["a tent", "people"],
      ["a cot for the baby", "none"],
      ["a pew for the hall", "people"],
      ["an office chair", "none"],
      ["a dining table", "people"],
      ["a board game", "none"],
      ["a raft", "people"],
      ["a swing", "none"],
      ["a corner sofa", "people"],
      ["a side table", "none"],
      ["a shelter for the bus stop", "people"],
      ["a footrest", "none"],
    ],
  },
  fits: {
    intro: "Somebody says what they want to make at home. It has to fit something they've got. Which measurement would the builder have to ask them for?",
    list: {
      step: "how high a step or a kerb is",
      wobble: "how big a tiny gap is, under something that rocks or rattles",
      gap: "how wide a space is, beside or between things, which it has to fill",
      strap: "how wide a strap, a belt or a ribbon is",
      bar: "how thick a bar, a pole, a pipe or a rail is, which it clips or clamps onto",
      shaft: "how thick the pin is that a knob, a dial or a wheel pushes onto",
      opening: "how wide a doorway, a window or a gateway is",
      mattress: "how big a mattress is",
      screen: "how big a television is",
      angle: "what angle something is cut or held at",
      none: "none of these: it comes in one usual size, or it's something else",
    },
    shots: [
      ["a ramp for the shed door", "step"],
      ["a case for my phone", "none"],
      ["a clip that holds my torch on the tent pole", "bar"],
      ["a stair gate", "opening"],
      ["a new hinge for the cupboard", "none"],
      ["a dial for my old radio", "shaft"],
      ["something to fill the space beside the washing machine", "gap"],
      ["a torch pouch for my belt", "none"],
      ["a buckle for a rucksack", "strap"],
      ["a bed frame", "mattress"],
      ["a wedge for a chair that rocks", "wobble"],
      ["a new lid for my teapot", "none"],
      ["a wall bracket for the telly", "screen"],
      ["a cup holder for my pushchair", "bar"],
      ["a block for sanding edges at a slope", "angle"],
      ["a charger for my watch", "none"],
      ["a fly screen for the kitchen window", "opening"],
      ["a rod for the net curtains", "opening"],
      ["something to get the pram up the kerb", "step"],
      ["a plug for the sink", "none"],
      ["a new handle for my saucepan", "none"],
    ],
  },
  heavy: {
    intro: "Somebody says what they want to make at home. What does it carry, lift or hold up?",
    list: {
      moves: "whatever they need to move: a cart, a barrow, a trolley or a sack truck",
      holds: "whatever they put on it or hang from it: a bracket, a hoist, a pulley or a strong shelf",
      named: "one thing that they've named, such as a canoe, a car, a piano or a person",
      none: "nothing: it digs, crushes, throws, presses or cuts, or it's for exercise",
    },
    asks: { moves: "weight", holds: "weight" },
    shots: [
      ["a hoist for the garage", "holds"],
      ["a trailer for my canoe", "named"],
      ["a wheelbarrow", "moves"],
      ["a garden fork", "none"],
      ["a stand for my guitar", "named"],
      ["a wall bracket", "holds"],
      ["a flat trolley with four castors", "moves"],
      ["a slingshot for water balloons", "none"],
      ["an engine lift", "named"],
      ["a pulley for the loft", "holds"],
      ["a sack truck", "moves"],
      ["a nutcracker", "none"],
      ["a carrier for my surfboard", "named"],
      ["a punch bag", "none"],
      ["a dolly for moving furniture", "moves"],
      ["a scooter jack", "named"],
      ["something to carry my tent and stove", "named"],
      ["hanging hooks for the workshop ceiling", "holds"],
      ["a cider press", "none"],
    ],
  },
  either: {
    intro: "Somebody says what they want to make at home. Where do people keep one of those?",
    list: { place: "some keep it indoors and others out in the rain, and they haven't said which", pots: "plants grow in it, and it could be for a windowsill or for the garden", none: "nearly always indoors, or nearly always outdoors, or they've said where" },
    shots: [
      ["a flower box", "pots"],
      ["a scarecrow", "none"],
      ["a storage box for cushions", "place"],
      ["a dolls' cot", "none"],
      ["a shoe cupboard", "none"],
      ["a pot for my chilli plants", "pots"],
      ["a big wall clock", "none"],
      ["a cupboard for paint tins", "place"],
      ["a birdbath", "none"],
      ["a chest", "place"],
      ["a kite", "none"],
      ["a frame for growing beans", "none"],
      ["a tray for sowing seeds", "pots"],
      ["a rain gauge", "none"],
      ["a pedestal for a statue", "place"],
      ["a jigsaw puzzle", "none"],
    ],
  },
  acts: {
    intro: "Somebody says what they want to make at home. What does it do?",
    list: {
      light: "it lights the way at home: stairs, a path, a porch, a landing, a shed or the inside of a cupboard",
      lamp: "it lights something else, or it's for looking at: a sign, a lamp to read by, a light on a bike, a stage light or a torch",
      plants: "it waters plants",
      food: "it gives a cat or a dog its food",
      opens: "it opens in the morning and shuts at night, such as curtains, blinds or the door of a coop",
      none: "something else: robots, alarms, fans, vents, speakers, clocks and toys",
    },
    asks: { light: "light", plants: "plants", food: "food", opens: "opens" },
    shots: [
      ["lights for the stairs", "light"],
      ["a robot that draws", "none"],
      ["something that waters my houseplants", "plants"],
      ["a lamp for my sewing desk", "lamp"],
      ["a dog feeder", "food"],
      ["a smoke alarm", "none"],
      ["something that opens the curtains for me", "opens"],
      ["a neon sign", "lamp"],
      ["a fan for the bathroom", "none"],
      ["a light for inside the wardrobe", "light"],
      ["a self-watering pot", "plants"],
      ["a rear light for my bicycle", "lamp"],
      ["a remote control tank", "none"],
      ["a window that shuts when it rains", "none"],
      ["blinds that work by themselves", "opens"],
      ["a music box", "none"],
      ["a fish feeder", "none"],
      ["a light by the back door", "light"],
      ["a lava lamp", "lamp"],
      ["a sprinkler for the lawn", "plants"],
      ["a toy robot that dances", "none"],
      ["a strobe for parties", "lamp"],
      ["a light for the cellar steps", "light"],
      ["a bread maker", "none"],
      ["a tunnel light for my model railway", "lamp"],
    ],
  },
  fills: {
    intro: "Somebody says what they want to make at home. Is it as wide as the space they have for it?",
    list: { room: "furniture that could be narrow or wide, to suit the wall it stands against", plot: "a small building or a garden structure, to suit the ground there is", none: "it comes in one usual size, or it's small, or they've said where it has to fit" },
    shots: [
      ["a wardrobe", "room"],
      ["a bedside cabinet", "none"],
      ["a shed", "plot"],
      ["a workbench", "room"],
      ["a dolls' cot", "none"],
      ["a sideboard", "room"],
      ["a pergola", "plot"],
      ["a filing cabinet", "none"],
      ["a chest of drawers", "room"],
      ["a pool table", "none"],
      ["a greenhouse", "plot"],
      ["a footstool", "none"],
      ["a set of shelves for the study", "room"],
      ["a letterbox", "none"],
    ],
  },
};

// ---- how many it holds ----
/** Words that never say what goes in a rack. */
const NOT_HELD = new Set(
  "a an the my our your his her their its this that these those some any and or but so because as if then than of for to in on at by with without from into onto over under above below across along against around about behind before after between beside through off up down out inside outside near next while not no only just very really too also both each every many much few several other another own all lots more i we you he she it they me us him them who which what when where is are be do can could should would has have want need make made build like please keeps lets stops holds something somewhere anywhere thing things stuff gear bits kit bobs place set pair put keep store hold hang stand rack storage tidy wall door window roof ceiling floor corner stairs room house home kitchen hall hallway loft shed bathroom bedroom bedside office shop garden greenhouse conservatory cellar attic playroom classroom caravan outdoor indoor small little big large mini tall wide narrow low new old nice good plain simple decorative display show wooden wood metal steel oak pine plywood folding portable modern rustic".split(
    " ",
  ),
);
/** What a good many go by: nobody has four toasts. */
const GOES_BY: Record<string, string> = {
  toast: "slices of toast",
  bread: "loaves of bread",
  wine: "bottles of wine",
  beer: "bottles of beer",
  spice: "jars of spices",
  paint: "pots of paint",
  thread: "reels of thread",
  yarn: "balls of yarn",
  wool: "balls of wool",
  shoe: "pairs of shoes",
  boot: "pairs of boots",
  welly: "pairs of wellies",
  trainer: "pairs of trainers",
  glove: "pairs of gloves",
  sock: "pairs of socks",
  ski: "pairs of skis",
  earring: "pairs of earrings",
};
const ODD: Record<string, string> = { knife: "knives", loaf: "loaves", leaf: "leaves", scarf: "scarves", mouse: "mice", fish: "fish" };
/** One of them, and several. Only the last word changes: "toy cars". */
const one = (t: string) => t.replace(/\w+$/, (w) => Object.keys(ODD).find((k) => ODD[k] === w) ?? (/(?:ss|us)$/.test(w) ? w : /ies$/.test(w) && w.length > 4 ? `${w.slice(0, -3)}y` : /(?:x|ch|sh|ss)es$/.test(w) ? w.slice(0, -2) : w.replace(/s$/, ""))),
  several = (t: string) => t.replace(/\w+$/, (w) => ODD[w] ?? (/[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : /(?:x|ch|sh|s)$/.test(w) ? `${w}es` : `${w}s`));
/** What nobody counts, so there's nothing to ask: washing, tools, or one pair of headphones. */
const UNCOUNTED = new Set("clothes clothing laundry washing jewellery jewelry cutlery luggage food water rubbish post paper pasta wood firewood music makeup equipment tools headphones scissors binoculars goggles pliers".split(" ").map(one));
/** A word straight in front of one of these is what goes in it: "shoe rack", "bin store". */
const KEEPS = /^(?:racks?|stores?|storage|holders?|stands?|shel(?:f|ves)|organi[sz]ers?|tree|tray|block|cases?|cabinet|cupboard|box(?:es)?|hooks?|divider|chest|rail)$/;
/** What a wish might be for keeping, one of each, with the word in front that says which sort: "toy car", "fishing rod". It's either in front of a rack, or there are several of them. `sure` is the first of those, which leaves nothing to work out. */
export function nouns(ask: string): { list: string[]; sure?: string } {
  const all = (ask.toLowerCase().match(/[a-z]+(?:'[a-z]*)?/g) ?? []).flatMap((w) => w.match(/^([a-z]{3,})(shelf|shelves|case|rack|stand|holder|box)$/)?.slice(1) ?? [w]),
    good = (w: string | undefined): w is string => !!w && w.length > 1 && !NOT_HELD.has(w) && !/'|ing$/.test(w) && !KEEPS.test(w),
    out: string[] = [];
  let sure: string | undefined;
  all.forEach((w, i) => {
    if (!good(w)) return;
    const front = KEEPS.test(all[i + 1] ?? "") && !/^(?:car|van|truck|boat|caravan|bus)$/.test(w);
    if (!front && (one(w) === w || good(all[i + 1]))) return;
    const it = one(good(all[i - 1]) ? `${all[i - 1]} ${w}` : w);
    out.push(it);
    if (front) sure ??= it;
  });
  return { list: [...new Set(out)], sure };
}
const HOLDS: [string, string][] = [
  ["a wine rack", "wine"],
  ["somewhere to hang our coats", "coat"],
  ["a shelf", "none"],
  ["a stand for snooker cues in the games room", "snooker cue"],
  ["a tidy storage box", "none"],
  ["an egg tray for the fridge", "egg"],
  ["a wooden case for my grandad's medals", "medal"],
  ["a rack for the hall", "none"],
  ["a mug tree", "mug"],
  ["a painted shelf for showing off plates", "plate"],
  ["a tool belt with loops for paint brushes", "paint brush"],
];
/** The bigger they are, the fewer of them anybody keeps in one place. */
const NUMBERS = {
  each: ["one or two for each person in the house, such as toothbrushes and wellingtons", [2, 4, 6]],
  few: ["so big that they lean on a wall or stand on the floor, such as bicycles", [1, 2, 4]],
  some: ["things kept by the handful, such as coats, pans and bottles", [4, 8, 12]],
  little: ["little things, kept by the dozen, such as eggs and pens", [10, 20, 40]],
  flat: ["flat things that stand in a long row, such as books", [25, 50, 100]],
} as const;
type Many = keyof typeof NUMBERS;
const MANY: [string, Many][] = [
  ["surfboards", "few"],
  ["jackets", "some"],
  ["marbles", "little"],
  ["frying pans", "some"],
  ["comics", "flat"],
  ["ladders", "few"],
  ["mugs", "some"],
  ["buttons", "little"],
  ["dustbins", "few"],
  ["jugs", "some"],
  ["files", "flat"],
  ["screwdrivers", "little"],
  ["pushchairs", "few"],
  ["loaves of bread", "some"],
  ["photo albums", "flat"],
  ["stamps", "little"],
  ["cricket pads", "some"],
  ["double basses", "few"],
  ["CDs", "flat"],
  ["pots of paint", "little"],
  ["wellingtons", "each"],
  ["tennis rackets", "some"],
  ["bath towels", "each"],
  ["hammers", "some"],
  ["school bags", "each"],
  ["toothbrushes", "each"],
];
const HOW_MANY = (what: string, n: readonly number[]): Asks => ({ says: `How many ${what} should it hold?`, list: n.map((x) => (x === 1 ? `to hold one ${/ of /.test(what) ? what.replace(/^\w+/, one) : one(what)}` : `to hold ${x} ${what}`)), like: `to hold ${(n[1] + n[2]) / 2} ${what}` });
/** How many of what, when there's a word in the wish for what it holds. */
async function countOf(odds: Odds, ask: string, signal?: AbortSignal): Promise<{ q: Asks; p: number } | null> {
  const { list: l, sure } = nouns(ask);
  if (!l.length) return null;
  const p =
      sure && l.length === 1 ? { [sure]: 1 } : await pick<string>(odds, { id: "holds", intro: "Somebody says what they want to make at home, to keep a number of things in. Which words say what goes in it?", list: Object.fromEntries([...l, "none"].map((w) => [w, ""])), shots: HOLDS, says: ask, raw: true }, signal),
    word = l.reduce((a, b) => (p[b] > p[a] ? b : a)),
    last = word.split(" ").at(-1)!;
  if (UNCOUNTED.has(last)) return null;
  const what = GOES_BY[last] ?? several(word),
    n = await pick<Many>(odds, { id: "many", intro: "Somebody keeps a number of these in one place at home. What are they like?", list: Object.fromEntries(Object.entries(NUMBERS).map(([k, [says]]) => [k, says])) as Record<Many, string>, shots: MANY, says: what }, signal),
    size = (Object.keys(NUMBERS) as Many[]).find((k) => n[k] > 0.4) ?? "some";
  return { q: HOW_MANY(what, NUMBERS[size === "few" && /\b(?:toys?|models?|dolls?|miniatures?)\b/i.test(ask) ? "little" : size][1]), p: p[word] };
}

// ---- what they've said already ----
/** A number anywhere in a wish means that somebody has thought about how big or how many. */
const COUNTED = /\d|\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|dozen|couple|pair|single|double)\b/i;
/** Longer wishes than this say all there is to say. */
export const LONG = 24;
/** The words that answer a question before it's asked. */
const PLACES = /\b(?:indoors?|outdoors?|outside|inside|garden|patio|balcony|yard|allotment|greenhouse|kitchen|bathroom|bedroom|living room|lounge|hall\w*|office|desk|window ?sill|shed|garage|porch|terrace|deck|beach|camping|school|classroom|wall|table|rain\w*|weather\w*|waterproof)\b/i,
  WHEN = /\b(?:when\w*|if|as soon as|once|until|pir|wak(?:e|es|ing)|alarm|sensor|motion|switch|button|remote|timer|dawn|dusk|sunrise|sunset|night-?time|\w*(?:activated|sensing|controlled)|in the (?:dark|morning|evening))\b/i,
  SAID: Partial<Record<AskId, RegExp>> = {
    person: /\b(?:bab(?:y|ies)|toddlers?|kids?|child(?:ren)?|teen\w*|adults?|grown[- ]?ups?|sons?|lads?|lass\w*|daughters?|brothers?|sisters?|husbands?|wife|wives|mum|mom|mother|dad|father|nan|gran\w*|uncles?|aunt\w*|nephews?|nieces?|boys?|girls?|m[ae]n|wom[ae]n|school|nursery|for (?:me|myself|us|him|her))\b/i,
    people: /\b(?:family|both|me and|myself|for me|bunks?)\b/i,
    pet: /\b(?:tiny|small|little|medium|big|large|huge|giant|dwarf|\w*(?:hound|doodle|poo)|lab(?:rador)?s?|terriers?|spaniels?|collies?|retrievers?|dachshunds?|sausage dogs?|pugs?|chihuahuas?|great danes?|shepherds?|bulldogs?|whippets?|lurchers?|beagles?)\b/i,
    mattress: /\b(?:king|queen|twin|cot|bunks?|toddler)\b/i,
    pots: PLACES,
    place: PLACES,
    room: /\b(?:narrow|tiny|alcove|corner|under|between|next to|fits?|small|mini|compact)\b/i,
    plot: /\b(?:tiny|small|mini|compact|model|toy)\b/i,
    light: WHEN,
    opens: WHEN,
    food: /\b(?:dry|wet|kibble|biscuits?|tins?|tinned|raw)\b/i,
    away: /\b(?:weekend|week|fortnight|month)\b/i,
  };
/** What a wish has to mention for a question to make sense. The model mixes up measurements now and then, and nobody should be asked how thick the bar is when there's no bar. */
const NEEDS: Partial<Record<AskId, RegExp>> = {
  food: /\b(?:cat|kitten|kitty|dog|pup|puppy|doggy|pet)s?\b/i,
  plants: /\b(?:water\w*|irrigat\w*|sprinkl\w*|drip\w*|mist\w*)\b/i,
  step: /\b(?:ramps?|steps?|kerbs?|curbs?|thresholds?|door ?sills?|doorsteps?)\b/i,
  wobble: /\b(?:wobbl\w*|rock(?:s|ing|y)?|rattl\w*|uneven|shims?|wedges?|level|loose|tilt\w*)\b/i,
  gap: /\b(?:gaps?|spaces?|between|beside|behind|next to|side of)\b/i,
  strap: /\b(?:straps?|belts?|buckles?|webbing|ribbons?|collars?|harness)\b/i,
  bar: /\b(?:on|onto|to|for|round|around|from|of)\b.*(?:bikes?|bicycle|handlebars?|pushchair|pram|buggy|stroller|wheelchair|walker|frame|bars?|poles?|pipes?|posts?|rails?|railings?|bannisters?|mast|tubes?)\b/i,
  shaft: /\b(?:knobs?|dials?|wheels?|castors?|pulleys?|gears?|cogs?|propellers?|cranks?)\b/i,
  opening: /\b(?:doors?|doorway|windows?|gates?|stair ?gate|hatch|opening|curtains?|blinds?|arch|entrance)\b/i,
  mattress: /\b(?:beds?|mattress|headboard|futon|bedstead)\b/i,
  screen: /\b(?:tv|telly|television|screen)\b/i,
  angle: /\b(?:angles?|slopes?|slant\w*|mitres?|miters?|bevels?|jig|tilt\w*)\b/i,
};
/** Where a question would be about the wrong thing: nobody rides a hamster wheel or a tea cart, a ramp for jumping off goes up no step, and a cat flap is as wide as a cat. */
const NEVER: Partial<Record<AskId, RegExp>> = {
  person: /\b(?:dog|puppy|cat|kitten|horse|pony|rabbit|hamster|gerbil|mouse|rat|ferret|guinea pig|hen|chicken|duck|bird|parrot|tortoise)s?\b(?!.*\b(?:costume|mask|suit|outfit|onesie|ears|hat)\b)|(?<!\b(?:go|soap ?box|pedal|race|racing)[- ]?)\bcarts?\b/i,
  step: /\b(?:bmx|skat\w*|jump\w*|stunts?|launch\w*|toys?|marbles?|car ramps?)\b/i,
  opening: /\b(?:cat|dog|pet)[- ]?(?:flap|door)s?\b/i,
};
/** The same measurement of another sort of thing, with sizes that suit it. */
const RATHER: [AskId, RegExp, AskId][] = [
  ["shaft", /\b(?:wheels?|castors?)\b/i, "axle"],
  ["step", /\b(?:bed|sofa|couch|settee|car|van|boot|truck|table|stage|loft)\b/i, "rise"],
];
/** Something that waters or feeds while they're away: how long for decides how much it has to hold. */
const AWAY = /(?=.*\b(?:water|feed)(?:s|ing|er)?\b).*\b(?:while|when|whilst)\b.{0,20}\b(?:away|holidays?|vacation|travell?ing)\b/i;

/** What they want, without the asking for it. "Can you make me a" sets a small model off answering. */
const plain = (ask: string) =>
  ask
    .trim()
    .replace(/^(?:(?:hi|hello|hey|please|ok|so|um)\b[\s,!.]*)*(?:(?:can|could|would) you (?:please )?)?(?:(?:i|we)(?:(?:'d| would)? ?(?:want|wanna|wana|need|like|love)(?: to)?|(?:'m|'re| am| are) (?:after|looking for))\s+)?(?:(?:make|build|design|create|draw)\s+)?(?:(?:me|us)\s+)?(?=(?:an?|the|some\w*|my|our)\b)/i, "")
    .trim() || ask;
/** How sure it has to be, of the kind of thing and of the question together, for the question to be asked. The silliest ones were about where things live and how heavy they are, so those have to be surer. Read off the answers for 800 wishes. */
export const SURE: Record<Kind, number> = { body: 0.35, pet: 0.4, rack: 0.35, seats: 0.4, fits: 0.35, heavy: 0.45, either: 0.45, acts: 0.4, fills: 0.35, other: 1 };
/** The best question there is about a wish, and how sure it is, whether or not it's worth asking. */
export async function thought(odds: Odds, wish: string, signal?: AbortSignal): Promise<{ kind: Kind | "away" | "said"; q: Quiz | null; p: number; ask: boolean }> {
  const ask = plain(wish);
  if (COUNTED.test(ask) || ask.split(/\s+/).length > LONG) return { kind: "said", q: null, p: 0, ask: false };
  if (AWAY.test(ask)) return { kind: "away", q: quizOf("away", ASKS.away), p: 1, ask: !SAID.away?.test(ask) };
  const kinds = await kindOf(odds, ask, signal),
    kind = (Object.keys(KINDS) as Kind[]).reduce((a, b) => (kinds[b] > kinds[a] ? b : a)),
    no = { kind, q: null, p: 0, ask: false },
    yes = (q: Quiz, p: number) => ({ kind, q, p, ask: p >= SURE[kind] });
  if (kinds[kind] < SURE[kind]) return no;
  const s = SORTS[kind],
    pet = petIn(ask);
  if (!s || (kind === "pet" && !pet)) return no;
  const [p, count] = await Promise.all([both<string>(odds, { id: `ask-${kind}`, intro: s.intro, list: s.list, shots: s.shots, says: ask }, signal), kind === "rack" ? countOf(odds, ask, signal) : null]),
    best = Object.keys(s.list).reduce((a, b) => (p[b] > p[a] ? b : a)),
    id = s.asks ? s.asks[best] : best === "none" ? undefined : (best as AskId);
  if (!id || SAID[id]?.test(ask) || NEVER[id]?.test(ask) || NEEDS[id]?.test(ask) === false) return no;
  const it = RATHER.find(([a, re]) => a === id && re.test(ask))?.[2] ?? id,
    q = it === "count" ? count?.q : it === "pet" ? pet : ASKS[it];
  return q ? yes(quizOf(it, q), kinds[kind] * p[best] * (count?.p ?? 1)) : no;
}
/** The one question worth asking about a wish, if there is one. Whatever goes wrong here only means that nothing gets asked. */
export async function quizFor(mind: { ask(q: Question, signal?: AbortSignal): Promise<Record<string, unknown>>; odds?: Odds }, ask: string, signal?: AbortSignal): Promise<Quiz | null> {
  if (!mind.odds) return null;
  try {
    const t = await thought(mind.odds, ask, signal);
    return t.ask ? t.q : null;
  } catch {
    return null;
  }
}
