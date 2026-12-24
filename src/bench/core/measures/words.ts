// What people say when they want one of these jobs done, and the numbers in it. The model only ever picks which job it is. Every number is read here, by code, because a small model gets them wrong and code doesn't.
import type { Amount } from "../../studio/brief";
import { ballIn, foamy, USUAL } from "../balls";
import type { Sizes } from "../types";

/** What was read about one job, and the words that said so. */
export type Read = { want?: number; with?: Sizes; said: string[] };
export type Words = {
  /** What people call a thing that's for just this. Then nobody has to be asked. */ names?: RegExp;
  /** What people call things that do this in a way nothing here can make yet. Nobody has to be asked about those either: they aren't for the core. */ others?: RegExp;
  /** What such a thing does by itself, and what the Bench would make for it. The model is asked about the one and then the other. */ does?: string; makes?: string;
  /** Worked examples for both questions: wishes that are for this job, and wishes that only sound like it or want it done another way. Without any it's never what a thing is for, only something that goes with it. */ yes?: string[]; no?: string[];
  /** Jobs that go with it unless they say otherwise. Hardly anybody thinks of saying that it has to run on a battery. */ comes?: { measure: string; not: RegExp }[];
  /** `any`: the thing is there already and they want it changed, so a bare number can only be about this. */
  read(ask: string, l: Amount[], any: boolean): Read;
  /** Something it could be told, for the box they type in. */ hint?: string };

/** A length with one of these behind it is how big something is, not how far anything goes. */
const SIZED = /^(?:tall|high|wide|long|deep|thick|across|diameter|big|square|balls?|arms?|stand|base|frame|legs?|wood|ply|board|rod)$/, FAR = /\b(?:throw|launch|fling|hurl|lob|shoot|toss|chuck|away|distance|range|far|reach)/;
const first = <T>(l: T[], ...tests: ((x: T) => boolean)[]): T | undefined => { for (const t of tests) { const hit = l.find(t); if (hit) return hit; } return undefined; };

/** Sheets of paper, the long side first, mm. */
const PAPER: [says: RegExp, name: string, wide: number, high: number][] = [[/\bA2\b/i, "A2", 594, 420], [/\bA3\b/i, "A3", 420, 297], [/\bA4\b/i, "A4", 297, 210], [/\bA5\b/i, "A5", 210, 148], [/\bA6\b/i, "A6", 148, 105], [/\b(?:us |american )?letter(?:[- ]size[d]?| paper)\b/i, "US letter", 279, 216]];

export const WORDS: Record<string, Words> = {
  throws: {
    names: /\b(?:trebuchet|catapult|mangonel|onager)s?\b/i, others: /\b(?:sling ?-?shot|ballista|cross ?-?bow|long ?bow|bow(?: and arrows?)?|cannon|gun|blaster|mortar|blow ?-?(?:pipe|gun)|rocket|fireworks?|shooter|boomerang|atlatl|spear ?-?thrower)s?(?: launchers?)?\b/i, does: "It throws or launches something through the air.", makes: "a machine with a swinging arm that throws a ball, or something else small and soft, up to 10 metres",
    yes: ["a medieval siege engine for my desk", "something that flings ping pong balls 5 m across the room", "a toy that throws a ball for the cat to chase"], no: ["a machine that hands out sweets", "a rack for my throwing knives", "a machine that throws frisbees"], hint: "Make it throw 8 m",
    read(ask, l, any) {
      const out: Read = { said: [] }, long = l.filter((a) => a.dim === "length" && a.value >= 300 && !SIZED.test(a.noun)), far = first(long, (a) => a.goes === "yes" || (!!a.goes && FAR.test(a.near)), (a) => FAR.test(a.near), (a) => !!a.goes, () => any || long.length === 1); if (far) { out.want = far.value / 1000; out.said.push(far.raw); }
      // What it throws. A ball with a size but no weight is taken to be foam.
      const kind = ballIn(ask), across = l.find((a) => a.dim === "length" && a.value < 300 && (/^balls?$/.test(a.noun) || (/^(?:foam|soft|sponge|rubber|wooden|plastic)$/.test(a.noun) && /\bballs?\b/.test(a.near)))), heavy = l.find((a) => a.dim === "mass" && /\bballs?\b|\bweigh/.test(a.near));
      if (kind) { out.with = { d: kind.ball.d, g: kind.ball.g, what: kind.id }; out.said.push(kind.said); } if (across) { out.with = { d: across.value, g: kind && kind.id !== USUAL ? kind.ball.g : foamy(across.value), what: kind?.id ?? USUAL }; out.said.push(across.raw); } if (heavy) { out.with = { ...out.with, g: Math.round(heavy.value * 10000) / 10 }; out.said.push(heavy.raw); }
      return out;
    } },
  waits: { read: () => ({ said: [] }) },
  tells: {
    names: /\b(?:(?:sound|noise)(?:[- ]level)?|decibel|dB|SPL)[- ]?(?:meter|monitor)s?\b/i, does: "It measures sound and shows how loud it is.", makes: "a small box with a microphone and a screen that shows how loud the sound round it is, as a number",
    yes: ["a box that shows how noisy the classroom is", "a decibel display for band practice", "something to see how loud my drill is"], no: ["a speaker with a volume knob", "a loud alarm for my bike", "ear plugs"], hint: "Make it run 8 hours on a charge", comes: [{ measure: "lasts", not: /\b(?:plug(?:s|ged)?(?: in(?:to)?)?|mains|wall socket|socket|no batter(?:y|ies)|without a? ?batter(?:y|ies))\b/i }],
    // Decibels aren't among the amounts, because nothing else on the Bench has them.
    read(ask) {
      const out: Read = { said: [] }; for (const m of ask.matchAll(/(\d+(?:\.\d+)?)(?:\s?(?:dB(?:\(A\))?|decibels?))?(?:\s?(?:-|–|to|and)\s?(\d+(?:\.\d+)?))?\s?(?:dB(?:\(A\))?|decibels?)\b/gi)) { const a = Number(m[1]), z = m[2] === undefined ? undefined : Number(m[2]), before = ask.slice(Math.max(0, m.index - 24), m.index).toLowerCase(); out.said.push(m[0]); if (z !== undefined && z > a) out.with = { ...out.with, lo: a, hi: z }; else if (a <= 10 || /(?:within|accura\w*|precis\w*|±|\+\/-|give or take|error|out by|off by)\W*(?:to |of |about )?$/.test(before)) out.want = a; else if (/(?:up to|to|as loud as|until|max\w*)\W*$/.test(before)) out.with = { ...out.with, hi: a }; else if (/(?:from|down to|as quiet as|as low as)\W*$/.test(before)) out.with = { ...out.with, lo: a }; else out.said.pop(); }
      return out;
    } },
  lasts: { read(_, l, any) { const a = first(l.filter((x) => x.dim === "time" && x.value >= 10), (x) => /charge|batter|\bruns?\b|\blasts?\b|\bgo(?:es)?\b|\bkeeps?\b/.test(x.near) && !/charg(?:e|es|ing) (?:in|within|under)/.test(x.near), () => any); return a ? { want: a.value / 60, said: [a.raw] } : { said: [] }; } },
  charges: { read(_, l) { const a = l.find((x) => x.dim === "time" && /charg(?:e|es|ing)(?: up)? (?:in|within|under)/.test(x.near)); return a ? { want: a.value / 60, said: [a.raw] } : { said: [] }; } },
  draws: {
    names: /\b(?:(?:pen|x-?y|drawing|handwriting) ?-?(?:plotter|machine|robot)|plotter|drawbot)s?\b/i, does: "It moves a pen over paper and draws or writes.", makes: "a machine with motors that moves a pen over paper, to draw pictures or write words that a computer sends it",
    yes: ["a robot that writes birthday cards with a real pen", "something that draws pictures by itself", "a machine that does calligraphy on envelopes"], no: ["a drawing board with a lamp", "a box to keep my pens in", "a photo printer"], hint: "Make it draw on A3",
    read(ask, l, any) {
      const out: Read = { said: [] }, sheet = PAPER.find(([says]) => says.test(ask)), fine = first(l.filter((a) => a.dim === "length" && a.value <= 5), (a) => /within|accura|precis|±|error|out by|off by/.test(a.near), () => any); if (sheet) { out.with = { wide: sheet[2], high: sheet[3] }; out.said.push(sheet[1]); } if (fine) { out.want = fine.value; out.said.push(fine.raw); } return out;
    } } };
