// What the Bench can't design yet, settled before anything gets drawn: a circuit on a board of its own, and what holds a baby. An empty box with the right name on it is no answer, and neither is a cot that nobody has checked.
// Both are the small model's to hear, because people say them in ways no list of names has. On 140 wishes it had never seen, it heard 40 of 45 circuits, and the names heard 4. Of 40 unseen wishes for a baby the names heard 11. With it, 36 of another 40 were heard. The names stay for what they're sure of, and for when there's no small model to ask.
import { itself, lead } from "../machine/blocks/interview";
import type { How } from "../things/thing";
import { mean, pick, type Odds } from "./odds";

/** What somebody has said already, by pressing the button on the note: it's a finished thing they're after, or it isn't for a small child. */
export type Settled = "thing" | "grown";

// ---- circuits ----
/** Circuits for radio waves need more than the rest: their copper is part of the circuit. */
export type Circuit = "radio" | "board";
const AIR = /\b(?:\d+(?:\.\d+)? ?[mg]hz|gnss|gps|galileo|glonass|rf|radio|antennas?|aerials?|dipoles?|yagis?|satellites?|wi-?fi|bluetooth|lora|zigbee|sdr|ham|vhf|uhf|hf|microwaves?|l[1-5] band|[lsxk]-band|transmitters?|receivers?)\b/;
export const circuitKind = (words: string): Circuit => (AIR.test(words.toLowerCase()) || /\blnas?\b/i.test(words) ? "radio" : "board");
/** Names that hardly ever mean anything else. They're for when there's no small model to ask: only these are taken as said, and everything else is let through. */
const NAMED =
  /\b(?:lnas?|low[- ]noise (?:pre-?)?amp(?:lifier)?s?|(?:printed )?circuit ?(?:boards?|diagrams?)|pcbs?|schematics?|break-?out boards?|(?:buck|boost|step[- ]?(?:up|down)|dc[- ]?(?:to[- ])?dc|flyback) (?:converters?|regulators?)|voltage regulators?|(?:motor|gate|mosfet|stepper|led|relay) (?:drivers?(?: (?:boards?|circuits?|modules?))?|boards?)|h[- ]?bridges?|op-?amps?(?: circuits?)?|(?:band|low|high)[- ]?pass filters?|notch filters?|(?:arduino|esp32|pico|raspberry pi) (?:shields?|hats?))\b/;
/** What goes between an antenna and a radio. The radio designer makes antennas and whole transmitters, and none of these by itself. */
const BETWEEN = /\b(?:(?:pre-?)?amp(?:lifier)?s?|lnas?|filters?|mixers?|splitters?|combiners?|di-?plexers?|couplers?|baluns?|ununs?|attenuators?|bias tees?|(?:antenna|aerial) tuners?|(?:down|up)[- ]?converters?|(?:antenna|rf) switch(?:es)?)\b/;
export const between = (words: string) => AIR.test(lead(words)) && !!itself(lead(words), BETWEEN);
/** A circuit by its own name: "a motor driver" is one, and "a case for my motor driver" isn't. */
export const saidCircuit = (words: string): Circuit | null => (itself(lead(words), NAMED) || between(words) ? circuitKind(words) : null);

const LIST = { circuit: "Only the electronics: a circuit, a circuit board or a small module that goes inside or between other equipment.", thing: "A finished thing to use, wear or look at, even with electronics in it. Or something that holds, covers, cools or goes with electronics they already have." };
const SHOTS: [string, keyof typeof LIST][] = [
  ["a 24 V supply filter for my sensor inputs", "circuit"],
  ["a soldering station with a knob, a screen and a steel case", "thing"],
  ["my sensor's signal is too weak for the pin it goes to", "circuit"],
  ["a stand for my guitar amplifier", "thing"],
  ["Please design a printed circuit board with a temperature chip and a plug on it.", "circuit"],
  ["a front plate for my synth module, holes for six knobs", "thing"],
  ["quiet preamp for a record player", "circuit"],
  ["a jig that presses on a circuit board while I test it", "thing"],
  ["something that turns 12 V into 5 V", "circuit"],
  ["a speaker that plays music from my phone", "thing"],
  ["what goes between my computer's pins and eight big valves?", "circuit"],
  ["a wooden board to cut cheese on", "thing"],
  ["two batteries, one load, and it should pick the fuller one by itself", "circuit"],
  ["fins to keep a hot chip cool", "thing"],
  ["stop the hum from my aerial getting into the receiver", "circuit"],
  ["a pocket tester that beeps when a fuse is good", "thing"],
];
/** Made in a way that no circuit is, so nobody needs asking. */
const NEVER: How[] = ["furniture", "sewn", "yarn", "paper", "food", "mix", "garden", "instrument", "costume", "photo"],
  /** Nought is a finished thing and one is a circuit. A circuit taken for a thing comes out as an empty box, and a thing taken for a circuit costs one press, so it leans towards asking. */ BAR = 0.4;
/** Is this wish for a circuit, and not for a thing with one in it? Asked both ways round, because a small model leans towards whichever answer it reads first. */
export async function circuitIn(b: { odds: Odds; signal?: AbortSignal }, words: string, how?: string): Promise<Circuit | null> {
  if (how && NEVER.includes(how as How)) return null;
  const put = (w: string) => `The wish: "${w}"\nThe letter:`,
    o = { id: "circuit", intro: "Somebody says what they want to make. Are they after a finished thing, or only after the electronics?", list: LIST, shots: SHOTS.map(([w, a]): [string, keyof typeof LIST] => [put(w), a]), says: put(words.replace(/\s+/g, " ").trim().slice(0, 300)), letters: true, bare: true, raw: true };
  return mean(await Promise.all([pick(b.odds, o, b.signal), pick(b.odds, { ...o, back: true }, b.signal)])).circuit >= BAR ? circuitKind(words) : null;
}
/** Who ends up in it or on it. */
const WHO = {
  baby: "A baby or a toddler. It holds, seats, carries, washes, warms or supports them, or it keeps them away from something dangerous. A child's seat in a car or on a bike counts too, whatever their age.",
  other: "An older child, a grown-up, an animal or a doll.",
  nobody: "Nobody. It's something to use, play with, wear, look at or keep things in.",
};
const FOR: [string, keyof typeof WHO][] = [
  ["a cot for our first, she's due in May", "baby"],
  ["a bed for my daughter's teddy bears", "other"],
  ["felt stars that turn slowly over the cot", "nobody"],
  ["she's just found her feet and I'm terrified of the fireplace, I want something round it", "baby"],
  ["a pen for four puppies", "other"],
  ["a comfy chair for me to sit in when I feed the baby at night", "other"],
  ["something to rock my nephew to sleep, he's six weeks", "baby"],
  ["a shelf for nappies over the changing mat", "nobody"],
  ["a harness so the dog can ride in the car with us", "other"],
  ["a wooden train for a one year old", "nobody"],
  ["a wrap so I can have her on my chest while I hoover, she's three months", "baby"],
  ["a loft bed for a ten year old", "other"],
  ["somewhere to put him down for his nap when we're at grandma's, he isn't one yet", "baby"],
  ["a lamp like a moon for the nursery", "nobody"],
  ["a seat on the back of my bike for my son, he's four", "baby"],
  ["a stool so grandad can sit down in the shower", "other"],
  ["a cover to keep little fingers out of the plug sockets", "baby"],
  ["a robot that tidies the toys away", "nobody"],
  ["a heated box for a chick that hatched too early", "other"],
  ["a step so my boy can reach the sink, he turned two last week", "baby"],
];
/** Nobody lies or sits in any of these. */
const NOBODY: How[] = ["food", "mix", "photo", "paper", "instrument"];
/** A wrong yes costs one press of a button. A wrong no is a cot that nobody has checked. So a fair chance is enough to ask. */
export const CHANCE = 0.3;
/** How likely this is for a baby or a toddler to be in, on or kept safe by. Asked both ways round, like the other one. */
export async function babyOn(b: { odds: Odds; signal?: AbortSignal }, words: string, how?: string): Promise<number> {
  if (how && NOBODY.includes(how as How)) return 0;
  const put = (w: string) => `The wish: "${w}"\nThe letter:`,
    o = { id: "who", intro: "Somebody says what they want to make. Who will be in it, on it, carried by it or kept safe by it?", list: WHO, shots: FOR.map(([w, a]): [string, keyof typeof WHO] => [put(w), a]), says: put(words.replace(/\s+/g, " ").trim().slice(0, 300)), letters: true, bare: true, raw: true };
  return mean(await Promise.all([pick(b.odds, o, b.signal), pick(b.odds, { ...o, back: true }, b.signal)])).baby;
}
/** An answer to a question can change who it's for: "a chair", and then "for my baby". So a wish that comes back with an answer on it goes through this door again. */
export async function babyNow(b: { odds?: Odds; signal?: AbortSignal }, words: string): Promise<string | undefined> {
  const named = babyIn(words),
    likely = named || !b.odds ? 0 : await babyOn({ odds: b.odds, signal: b.signal }, words).catch(() => 0);
  return named || likely >= CHANCE ? noBaby(words) : undefined;
}
/** The plain no, with what's missing. */
export const noCircuit = (is: Circuit): string =>
  is === "radio"
    ? "That's a radio circuit on a board of its own, and the Bench can't design one yet. Three things are missing: a catalogue of radio parts with their measured figures, a way to lay out the copper, and a test of gain, noise and stability that counts the copper too. Bought modules wired together wouldn't do the same job, so it isn't offering that."
    : "That's a circuit on a board of its own, and the Bench can't design one yet. Two things are missing: a catalogue of chips and parts with their ratings, and a way to lay out the board so that a factory can make it. Bought modules wired together wouldn't be the same thing, so it isn't offering that.";

// ---- for a baby ----
const N = "(?:\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|eighteen|twenty)";
/** A child under three, in the words people use for one. */
const SMALL = new RegExp(
  `\\bbab(?:y|ies)\\b(?! (?:shower|yoda|groot|blue|pink|grand|dolls?|jesus)\\b)|\\bnew-?borns?\\b|\\binfants?\\b|\\btod+l+ers?\\b|\\b(?:our|my|your|her|his) (?:little|wee|small|tiny) one\\b|\\bthe (?:little|wee) one\\b|\\b${N}[- ]?months?[- ]?olds?\\b|\\b(?:is|be|have|has|s|turns|nearly|almost) (?:now |about |nearly |almost |only |just )?${N} months\\b|\\b(?:1|2|one|two)[- ]?(?:year|yr)s?[- ]?olds?\\b|\\b(?:he|she|who)(?:'s| is|s) (?:nearly |almost |just |only |now )?(?:one|two|1|2)\\b(?! (?:of|m|metres?|meters?|feet|foot)\\b)|\\bnot (?:quite|yet) (?:one|two|three|1|2|3)\\b|\\bunder[- ](?:ones|twos|threes|[123]s)\\b|\\b(?:first|1st|second|2nd) birthday\\b|\\bcrawl(?:s|ing)\\b(?! (?:robot|space|insect|bug))|\\bto crawl\\b|\\bnapp(?:y|ies)\\b|\\bdiapers?\\b|\\bteething\\b|\\bweaning\\b|\\bbreast ?-?feed\\w*|\\bnight feeds?\\b|\\bchang(?:e|ing) (?:her|him)\\b|\\bsit(?:s|ting)? (?:up )?(?:alone|unaided|by (?:him|her)self)\\b`,
);
/** A child, and one who is three or older. */
const CHILD = /\b(?:child(?:ren)?|kids?|sons?|daughters?|nephews?|nieces?|grand ?-?(?:sons?|daughters?|child(?:ren)?|kids?)|boys?|girls?)\b/,
  OLDER = /\b(?:[3-9]|1\d|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[- ]?(?:years?|yrs?)[- ]?(?:olds?)?\b|\bage[ds]? (?:[3-9]|1\d|three|four|five|six|seven|eight|nine|ten)\b|\bteen\w*\b/;
/** A child by age alone: "my 6 year old", but not "my 6 year old car". */
const AGED = /\b(?:[3-9]|1[0-2]|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[- ]?(?:years?|yrs?)[- ]?olds?\b(?! (?:e-?bikes?|bikes?|bicycles?|cycles?|trikes?|tandems?|cars?|vans?|trucks?|lorr(?:y|ies)|campers?|caravans?|jeeps?|estates?|hatchbacks?|saloons?)\b)/;
/** They have to hold in a crash, so these are for no child of any age. */
const CRASH = /\b(?:(?:car|bike|bicycle|cycle)(?: booster)? seats?|booster (?:car )?seats?|bike trailers?)\b/;
/** Things that are for a baby by their name alone, unless it's plainly for something else. */
const BABY =
  /\b(?:cots?|cribs?|cradles?|bassinets?|moses ?-?baskets?|carry ?-?cots?|co-?sleepers?|high ?-?chairs?|booster seats?|play ?-?pens?|prams?|push ?-?chairs?|strollers?|jhulas?|car seats?|(?:baby|stair|safety|child|toddler) ?-?gates?|(?:nappy |diaper |baby )?changing (?:tables?|tops?|mats?|units?|stations?|trays?)|(?:learning|toddler|kitchen) towers?|(?:baby|child|infant|toddler|newborn)(?:'?s)? (?:car |bike |bath |feeding |floor )?(?:seats?|chairs?|beds?|carriers?|slings?|wraps?|walkers?|bouncers?|rockers?|harness(?:es)?|barriers?|nests?|loungers?|hammocks?|sleepers?|mattress(?:es)?|pillows?|baths?))\b/;
/** Things that hold somebody, or keep them out of harm. They count when it's for a small child. */
const HOLDS =
  /\b(?:seats?|chairs?|beds?|(?:bed|side|guard|safety|stair) ?-?rails?|bars|guards?|gates?|fences?|barriers?|pens?|nests?|hammocks?|harness(?:es)?|reins|carriers?|slings?|walkers?|bouncers?|rockers?|sleepers?|bugg(?:y|ies)|(?:backpack|carrier|carrying) frames?|backpacks?|rucksacks?|trailers?|sledges?|baths?|mattress(?:es)?|pillows?|bumpers?|swaddles?|(?:sleep|sleeping) (?:sacks?|bags?|wedges?)|weighted blankets?|(?:teething|amber) necklaces?|helmets?|cages?)\b/;
/** Things somebody rides or climbs on. A 3B model says nobody's held by one, so a kart for a toddler came out as a grown-up's. A swing it hears by itself. */
const RIDDEN =
  /\b(?:go-?karts?|karts?|scooters?|(?:balance |motor|quad |mini)?bikes?|bicycles?|tri(?:kes?|cycles?)|quads?|unicycles?|skateboards?|longboards?|hoverboards?|(?:pedal|ride-?on) (?:cars?|toys?|tractors?)|ride-?ons?|jet ?packs?|rocking (?:horses?|animals?)|see-?saws?|slides?|climbing (?:frames?|walls?)|trampolines?|zip ?-?(?:lines?|wires?))\b/;
/** They say she gets changed on it, whatever it is. */
const ON_IT = /\bchang(?:e|ing) (?:her|him|them|(?:the |my |our )?baby)\b.{0,24}\b(?:there|on (?:it|top)|here)\b/;
/** Goes by the same name, and nobody's baby gets in it. */
const ELSE =
    "(?:dolls?|dolly|doll ?houses?|teddy|teddies|toys?|barbie|puppets?|miniatures?|dogs?|pupp(?:y|ies|ys)|pups?|cats?|kittens?|pets?|hamsters?|rabbits?|guinea pigs?|birds?|hens?|chicks?|chickens?|ducks?|goats?|lambs?|foals?|calves|piglets?|camp(?:ing|site)?|scouts?|army|canoes?|kayaks?|boats?|dingh(?:y|ies)|surfboards?|fire ?wood|logs?|cutting|sawing|engines?|motors?|gearbox(?:es)?|bottles?|wine|barrels?|kegs?|phones?|tablets?|laptops?|headphones?|controllers?|cameras?|lens(?:es)?|telescopes?|guitars?|violins?|cellos?|bikes?|bicycles?|motorbikes?|globes?|eggs?|pipes?|tools?|nativity|christmas|church|corn|maize|hay|newton|bar|breakfast|counter|kitchen island|pub)",
  other = (t: string, called: string) => new RegExp(`\\b${ELSE}\\b`).test(called) || !!itself(lead(t), new RegExp(`\\b${ELSE}`)) || new RegExp(`\\b${ELSE}(?:'s?)? (?:[\\w-]+ )?(?:${BABY.source})|(?:${BABY.source})[^.;!?]{0,24}? for (?:[\\w'-]+ ){0,3}?${ELSE}\\b`).test(t);
/** What it's called, without what follows: "a cot with a sliding side" is a cot. */
const plain = (t: string) => t.toLowerCase().replace(/’/g, "'"),
  title = (t: string) =>
    plain(t)
      .split(/[,;(]|\b(?:for|with|that|which|from|to|in|on)\b/)[0]
      .trim();
/** Is it for a child under three to sit, sleep or be kept in? "sure" when it goes by such a name and they said who it's for. "maybe" when somebody should be asked. `thing` is what the model called it. `who` is who it's for, if anybody said. */
export function babyIn(words: string, thing = "", who = ""): "sure" | "maybe" | null {
  const t = plain(words),
    called = title(thing),
    w = plain(who),
    is = (re: RegExp) => new RegExp(`(?:${re.source})$`).test(called) || !!itself(lead(t), re),
    small = SMALL.test(w) || (!OLDER.test(w) && [t, plain(thing)].some((x) => SMALL.test(x))),
    child = small || CHILD.test(`${t} ${w}`) || AGED.test(`${t} ${w}`);
  if (is(CRASH) && child) return "sure";
  if (!small && (OLDER.test(`${t} ${w}`) || (w.trim() && !CHILD.test(w) && !/\b(?:everyone|anyone|any ?body|not sure|unknown|the (?:user|person))\b/.test(w)))) return null;
  if (!is(BABY)) return small && (is(HOLDS) || is(RIDDEN) || ON_IT.test(t) || /\b(?:stairs|staircase|balcony)\b/.test(lead(t))) ? "maybe" : null;
  return other(t, called) ? (small ? "maybe" : null) : small ? "sure" : "maybe";
}
/** The same for something said about a design that's there already: "turn it into a cot", or "it's for my toddler" about the chair on screen, whose wish is `was`. Nobody's asked, so it says how to put it when it's for somebody else. */
export function babyToo(words: string, was = ""): string | undefined {
  const to = words.replace(/^.*?\b(?:turn|make|change|convert|want|have|be)(?: (?:it|this|that)\b)?(?: (?:in)?to\b)?(?: be\b)? (?=(?:an?|the|my|our)\b)/i, ""),
    /* Only what they say now counts. Whoever said that it isn't for a small child isn't told so again. */ here = was && SMALL.test(plain(words)) ? `${was}, ${words}` : "",
    said = [words, to, here].find((x) => x && babyIn(x)),
    is = said ? babyIn(said) : null;
  return said && is ? `${noBaby(said)}${is === "sure" ? "" : " If it isn't for a small child, say who or what it's for."}` : undefined;
}
/** The safety standards that bought ones are made to: Europe's, and the one in the US. */
const MARKS: [RegExp, string][] = [
  [/high ?-?chairs?/, "EN 14988, or 16 CFR 1231 in the US"],
  [/cradles?|bassinets?|moses|carry ?-?cots?|co-?sleepers?|jhulas?/, "EN 1130, or 16 CFR 1218 in the US"],
  [/\b(?:cots?|cribs?)\b/, "EN 716, or 16 CFR 1219 in the US"],
  [/play ?-?pens?/, "EN 12227, or 16 CFR 1221 in the US"],
  [/gates?/, "EN 1930, or 16 CFR 1239 in the US"],
  [/prams?|push ?-?chairs?|strollers?/, "EN 1888, or 16 CFR 1227 in the US"],
  [/changing/, "EN 12221, or 16 CFR 1235 in the US"],
];
export const noBaby = (words: string, thing = ""): string => {
  if (CRASH.test(title(thing)) || CRASH.test(lead(plain(words)))) return "A child's seat in a car or on a bike has to hold them in a crash, and the Bench can't check that, so it won't design one. Buy one that's approved: for a car that's UN R129, or FMVSS 213 in the US.";
  const mark = MARKS.find(([re]) => re.test(title(thing)))?.[1] ?? MARKS.find(([re]) => re.test(lead(plain(words))))?.[1];
  return `That sounds like something to hold a baby or a small child, or to keep one safe. They fall out of things, get stuck in small gaps and get past what looks shut. The Bench can't check for all of that yet, so it won't design one. Buy one made to the safety standard instead${mark ? `: ${mark}` : ""}.`;
};
