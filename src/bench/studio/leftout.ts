// Does the machine do what they asked for? A design can hold together, pass every check and still be the wrong thing: a robot that waters plants is nothing without its pump, and a machine that throws tennis balls doesn't pick them up.
// Which parts a kind has no place for is a matter of looking them up. Whether it does the job all the same is a matter of reading the wish, so the small model says that.
import { droneGoal } from "../machine/families/goal";
import { called, flown, heard, said, SORTS, type Extra, type Sort, type SortId } from "../machine/blocks/interview";
import { partsOf } from "../machine/families/cobot-goal";
import { leftOver } from "../machine/families/goal";
import { thingOf } from "../things";
import { mean, pick, type Asked, type Odds } from "./odds";
import { partName, partsFor, type Plan } from "./plan";
import { lacks } from "./route";

const big = (s: string) => s.charAt(0).toUpperCase() + s.slice(1),
  list = (l: string[]) => l.join("; ");

/** Words about the thing it works on, such as the doors of a wardrobe, which aren't parts of it. */
const AROUND: Extra[] = ["doors", "shelves", "drawers", "rail", "mirror", "enclosure"];
/** These are settings of a drone, so it can have them, under another name. */
const OF_DRONE: Extra[] = ["map", "bump", "winch", "pump"];
/** The parts their words ask for that this kind has no place for. */
export function leftOut({ ask, sort, way }: Pick<Plan, "ask" | "sort" | "way">): Extra[] {
  if (sort === "thing") {
    const t = thingOf(way);
    return t ? lacks(t, ask) : [];
  }
  const can = partsFor({ sort, way }),
    named = said(ask).extras,
    asked = sort === "aircraft" ? flown(ask, named) : way === "work arm" ? partsOf(ask, named) : named;
  const elsewhere = (x: Extra) =>
    AROUND.includes(x) ||
    (way === "work arm" && x === "grip") /* its hand is a setting */ ||
    (sort === "aircraft" && x === "remote") /* everything here that flies is flown by hand */ ||
    (sort === "handler" && x === "grip" && way !== "launcher") /* it handles them in its own way */ ||
    (way === "drone" && (OF_DRONE.includes(x) || (x === "clock" && !heard(leftOver(ask, {})).includes("clock")))) /* "4K at 60" isn't a time */ ||
    (x === "tray" && ((sort === "aircraft" && ["drone", "tilt wing", "aircraft"].includes(way)) || (sort === "worn" && way === "back"))) ||
    (x === "seat" && ["ride", "furniture"].includes(sort)) ||
    (way === "aircraft" && (x === "seat" || (x === "lights" && !/\blights\b|\blit\b|\blight(?:ed)? up\b/i.test(ask)))) /* "light" is what it weighs, and its seats are part of its job */;
  return asked.filter((x) => !can.includes(x) && !elsewhere(x));
}

/** Said of a design that doesn't do the main thing they asked for. */
export const UNDONE = "It can't do what you asked yet";
/** What's said about it, for as long as that's so. A part more, or another kind, and nobody has judged it. */
export function undone(p: Pick<Plan, "ask" | "sort" | "way" | "extras" | "brief">): string | null {
  const u = p.brief.undone;
  if (!u || u.way !== p.way || p.extras.some((x) => !u.extras.includes(x))) return null;
  const gone = leftOut(p),
    words = p.ask.replace(/\s+/g, " ").trim();
  return `You asked for ${words.length > 90 ? "something else" : `"${words}"`}. This is ${called(p.sort, p.way)}, and nothing on it does that job.${gone.length ? ` What's missing, and can't be added yet: ${gone.map((x) => partName(p, x)).join(", ")}.` : ""}`;
}
/** Under this, the small model is all but certain that it doesn't. It was scored once on 120 wishes it had never seen, each beside a machine: 20 of 60 wrong ones caught, and 1 of 60 right ones doubted. At 0.2 it was 30 and 7, and a wrong doubt is the worse one: it says that a good design can't do its job. On the pairs it was written with it caught 104 of 113, so those say little. */
const BAR = 0.05;
/** The design with that question settled. Things made from a recipe were picked by their name, and those worked out from their jobs have to prove them, so nobody asks about either. */
export async function judged<P extends Pick<Plan, "ask" | "sort" | "way" | "extras" | "brief">>(b: { mind: Asked; signal?: AbortSignal }, p: P): Promise<P> {
  const { undone: _was, ...brief } = p.brief,
    { odds } = b.mind;
  /* A connected model picks the kind itself, hears what was left off, and is told to pass that on. */ if (p.sort === "thing" || !odds) return p;
  /* Their own words said what the drone carries, and it was built round that. */ if (p.sort === "aircraft" && p.way === "drone" && droneGoal(p.ask).kit) return { ...p, brief };
  const sure = await doesIt({ odds, signal: b.signal }, p.ask, p).catch((x) => {
    if (b.signal?.aborted) throw x;
    return 1;
  });
  return { ...p, brief: sure < BAR ? { ...brief, undone: { way: p.way, extras: p.extras } } : brief };
}
/** They say it does what they want after all. It's their wish, so that settles it, and it goes in the log as theirs. */
export function itDoes(p: Plan): Plan {
  const { undone: _was, ...brief } = p.brief;
  return { ...p, brief, log: [...p.log, { who: "you", what: "The main job", pick: "it does that", because: "You said so" }] };
}
/** What a machine is, in a line: its kind, how it goes about it, and what's fitted to it. */
export const madeOf = ({ sort, way, extras }: Pick<Plan, "sort" | "way" | "extras">): string => {
  const has = extras.length ? list(extras.map((x) => partName({ sort, way }, x))) : "nothing else";
  return `${FOUR[way] ?? called(sort, way)}. ${big((SORTS[sort] as Sort).ways[way] ?? "")}. Fitted with: ${has}.`.replace(/\.\./g, ".");
};
/** Not every robot on four legs is a dog. */
const FOUR: Record<string, string> = { "four legs": "a robot animal", "six legs": "a robot insect or crab" };
const LIST = { yes: "It does the main thing they want.", no: "The main thing they want doesn't get done. The part for it isn't fitted, or it's another machine altogether." };
type Made = [sort: SortId, way: string, ...extras: Extra[]];
const SHOTS: [wish: string, made: Made, does: keyof typeof LIST][] = [
  ["a robot dog with a laser pointer", ["robot", "four legs"], "yes"],
  ["a robot that waters my plants", ["robot", "two wheels", "lights"], "no"],
  ["a remote control plane for the park", ["aircraft", "plane"], "yes"],
  ["something to hoover under the sofa", ["robot", "two wheels", "brush", "bump"], "yes"],
  ["a robot that picks up tennis balls", ["handler", "launcher"], "no"],
  ["I keep missing the post, it should tell me when somebody's at the door", ["device", "door plate", "buttons", "speaker"], "yes"],
  ["a robot to carry my shopping in from the car", ["robot", "four wheels", "camera"], "no"],
  ["a robot turtle for my nephew", ["robot", "four legs"], "yes"],
  ["a machine that puts my beads into cups by colour", ["handler", "belt", "camera"], "yes"],
  ["turns the pages of my sheet music while I play", ["handler", "dropper"], "no"],
  ["an electric thing to get me to the station, it should fold", ["ride", "scooter"], "yes"],
  ["a rover that checks if the soil is dry", ["robot", "four wheels", "camera", "gps"], "no"],
  ["a drone that looks for lost sheep on the hill", ["aircraft", "drone", "ai"], "yes"],
  ["a boat that tells me how warm the lake is", ["boat", "boat", "lights"], "no"],
  ["a printer that can do 300 mm tall vases", ["bedmachine", "printer"], "yes"],
  ["a robot arm that beats me at draughts", ["arm", "jointed arm"], "no"],
  ["winds up the screen when the film is over", ["fitting", "blind winder", "clock"], "yes"],
  ["a robot lawn mower", ["robot", "four wheels", "gps"], "no"],
  ["an arm that writes my signature", ["bedmachine", "plotter"], "yes"],
  ["water my balcony tomatoes while I'm away", ["device", "desk box", "pump", "clock"], "yes"],
];
/** How sure the small model is that this machine does the main thing they asked for, from nought to one. Asked both ways round, because it leans towards whichever answer it reads first. */
export async function doesIt(b: { odds: Odds; signal?: AbortSignal }, ask: string, p: Pick<Plan, "sort" | "way" | "extras">): Promise<number> {
  const put = (wish: string, machine: string) => `They want: "${wish}"\nThe machine: ${machine}\nThe answer:`;
  const o = {
    id: "does",
    intro: "Somebody says what they want, and a machine was designed for them. Does it do the main thing they want? Go by what it does, not by shared words. Side wishes don't count: a robot dog without the laser pointer they mentioned is still a robot dog. Neither do sizes and speeds, which are checked elsewhere.",
    list: LIST,
    shots: SHOTS.map(([w, [sort, way, ...extras], a]): [string, keyof typeof LIST] => [put(w, madeOf({ sort, way, extras })), a]),
    raw: true,
    says: put(ask.replace(/\s+/g, " ").trim().slice(0, 300), madeOf(p)),
  };
  const { yes, no } = mean(await Promise.all([pick(b.odds, o, b.signal), pick(b.odds, { ...o, back: true }, b.signal)]));
  /* It said neither, so nobody knows, and that's no reason to doubt the design. */ return yes + no < 0.1 ? 1 : yes / (yes + no);
}
