// What people say when they want one of these jobs done, and the numbers in it. The model only ever picks which job it is. Every number is read here, by code, because a small model gets them wrong and code doesn't.
import type { Amount } from "../../studio/brief";
import type { Sizes } from "../types";

/** What was read about one job, and the words that said so. */
export type Read = { want?: number; with?: Sizes; said: string[] };
export type Words = {
  /** What people call a thing that's for just this. Then nobody has to be asked. */ names?: RegExp;
  /** Worked examples for the model: wishes that are for this job, and wishes that only sound like it. Without any it's never what a thing is for, only something that goes with it. */ yes?: string[]; no?: string[];
  /** Jobs that go with it unless they say otherwise. Hardly anybody thinks of saying that it has to run on a battery. */ comes?: { measure: string; not: RegExp }[];
  /** `any`: the thing is there already and they want it changed, so a bare number can only be about this. */
  read(ask: string, l: Amount[], any: boolean): Read;
  /** Something it could be told, for the box they type in. */ hint?: string };

/** What people throw: how far across, mm, and how heavy, g. The balls for a game are what its rules say. */
const BALLS: [says: RegExp, d: number, g: number][] = [[/\b(?:ping ?-?pong|table tennis)\b/i, 40, 2.7], [/\bgolf ?balls?\b/i, 42.7, 45.9], [/\bsquash balls?\b/i, 40, 24], [/\btennis balls?\b/i, 67, 58], [/\bbase ?balls?\b/i, 74, 145], [/\bcricket balls?\b/i, 72, 160], [/\bmarbles?\b/i, 16, 5.4], [/\b(?:foam|soft|sponge) (?:rubber )?balls?\b/i, 46, 4.5]];
/** Foam as the usual ball is made of, g for each mm³. */ const FOAM = 4.5 / ((Math.PI / 6) * 46 ** 3);
/** A length with one of these behind it is how big something is, not how far anything goes. */
const SIZED = /^(?:tall|high|wide|long|deep|thick|across|diameter|big|square|balls?|arms?|stand|base|frame|legs?|wood|ply|board|rod)$/, FAR = /\b(?:throw|launch|fling|hurl|lob|shoot|toss|chuck|away|distance|range|far|reach)/;
const first = <T>(l: T[], ...tests: ((x: T) => boolean)[]): T | undefined => { for (const t of tests) { const hit = l.find(t); if (hit) return hit; } return undefined; };

/** Sheets of paper, the long side first, mm. */
const PAPER: [says: RegExp, name: string, wide: number, high: number][] = [[/\bA2\b/i, "A2", 594, 420], [/\bA3\b/i, "A3", 420, 297], [/\bA4\b/i, "A4", 297, 210], [/\bA5\b/i, "A5", 210, 148], [/\bA6\b/i, "A6", 148, 105], [/\b(?:us |american )?letter(?:[- ]size[d]?| paper)\b/i, "US letter", 279, 216]];

export const WORDS: Record<string, Words> = {
  throws: {
    names: /\b(?:trebuchet|catapult)s?\b/i, yes: ["a medieval siege engine for my desk", "something that tosses ping pong balls right across the room"], no: ["a rack for my throwing knives", "a slingshot", "a throw for the sofa"], hint: "Make it throw 8 m",
    read(ask, l, any) {
      const out: Read = { said: [] }, long = l.filter((a) => a.dim === "length" && a.value >= 300 && !SIZED.test(a.noun)), far = first(long, (a) => a.goes === "yes" || (!!a.goes && FAR.test(a.near)), (a) => FAR.test(a.near), (a) => !!a.goes, () => any || long.length === 1); if (far) { out.want = far.value / 1000; out.said.push(far.raw); }
      // What it throws. A ball with a size but no weight is taken to be foam.
      const kind = BALLS.find(([says]) => says.test(ask)), across = l.find((a) => a.dim === "length" && a.value < 300 && /^balls?$/.test(a.noun)), heavy = l.find((a) => a.dim === "mass" && /\bballs?\b|\bweigh/.test(a.near));
      if (kind) { out.with = { d: kind[1], g: kind[2] }; out.said.push(ask.match(kind[0])![0]); } if (across) { out.with = { d: across.value, g: kind?.[2] ?? Math.round(FOAM * (Math.PI / 6) * across.value ** 3 * 10) / 10 }; out.said.push(across.raw); } if (heavy) { out.with = { ...out.with, g: Math.round(heavy.value * 10000) / 10 }; out.said.push(heavy.raw); }
      return out;
    } },
  waits: { read: () => ({ said: [] }) },
  tells: {
    names: /\b(?:(?:sound|noise)(?:[- ]level)?|decibel|dB|SPL)[- ]?(?:meter|monitor)s?\b/i, yes: ["a box that shows how noisy the classroom is", "a decibel display for band practice"], no: ["a loud alarm for my bike", "a speaker with a volume knob"], hint: "Make it run 8 hours on a charge", comes: [{ measure: "lasts", not: /\b(?:plug(?:s|ged)?(?: in(?:to)?)?|mains|wall socket|socket|no batter(?:y|ies)|without a? ?batter(?:y|ies))\b/i }],
    // Decibels aren't among the amounts, because nothing else on the Bench has them.
    read(ask) {
      const out: Read = { said: [] }; for (const m of ask.matchAll(/(\d+(?:\.\d+)?)(?:\s?(?:dB(?:\(A\))?|decibels?))?(?:\s?(?:-|–|to|and)\s?(\d+(?:\.\d+)?))?\s?(?:dB(?:\(A\))?|decibels?)\b/gi)) { const a = Number(m[1]), z = m[2] === undefined ? undefined : Number(m[2]), before = ask.slice(Math.max(0, m.index - 24), m.index).toLowerCase(); out.said.push(m[0]); if (z !== undefined && z > a) out.with = { ...out.with, lo: a, hi: z }; else if (a <= 10 || /(?:within|accura\w*|precis\w*|±|\+\/-|give or take|error|out by|off by)\W*(?:to |of |about )?$/.test(before)) out.want = a; else if (/(?:up to|to|as loud as|until|max\w*)\W*$/.test(before)) out.with = { ...out.with, hi: a }; else if (/(?:from|down to|as quiet as|as low as)\W*$/.test(before)) out.with = { ...out.with, lo: a }; else out.said.pop(); }
      return out;
    } },
  lasts: { read(_, l, any) { const a = first(l.filter((x) => x.dim === "time" && x.value >= 10), (x) => /charge|batter|\bruns?\b|\blasts?\b|\bgo(?:es)?\b|\bkeeps?\b/.test(x.near) && !/charg(?:e|es|ing) (?:in|within|under)/.test(x.near), () => any); return a ? { want: a.value / 60, said: [a.raw] } : { said: [] }; } },
  charges: { read(_, l) { const a = l.find((x) => x.dim === "time" && /charg(?:e|es|ing)(?: up)? (?:in|within|under)/.test(x.near)); return a ? { want: a.value / 60, said: [a.raw] } : { said: [] }; } },
  draws: {
    names: /\b(?:(?:pen|x-?y|drawing|handwriting) ?-?(?:plotter|machine|robot)|plotter|drawbot)s?\b/i, yes: ["a robot that writes birthday cards with a real pen", "something that draws pictures by itself"], no: ["a drawing board with a lamp", "a box to keep my pens in", "a chest of drawers"], hint: "Make it draw on A3",
    read(ask, l, any) {
      const out: Read = { said: [] }, sheet = PAPER.find(([says]) => says.test(ask)), fine = first(l.filter((a) => a.dim === "length" && a.value <= 5), (a) => /within|accura|precis|±|error|out by|off by/.test(a.near), () => any); if (sheet) { out.with = { wide: sheet[2], high: sheet[3] }; out.said.push(sheet[1]); } if (fine) { out.want = fine.value; out.said.push(fine.raw); } return out;
    } } };
