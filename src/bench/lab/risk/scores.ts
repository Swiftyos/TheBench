// How bad, how often, how hidden: the scales, and what to do first.


// ---- scores ----
export type Priority = "high" | "medium" | "low";
/** What each score means, 1 first. The handbook's own words are for fleets of cars, so these are ours, written for one machine used about once a week. */
export const SCALE = {
  s: ["Nobody would notice", "A blemish", "A small nuisance", "Annoying, or a part to make again", "An extra stops working", "It does its main job badly", "It stops, and needs mending", "It's wrecked, or can't do its job at all", "Somebody could be hurt, or a law broken", "Somebody could be badly hurt, or a fire started"],
  o: ["The design rules it out", "Less than once in 5,000 outings", "Once in 1,000 to 5,000 outings", "Once in 300 to 1,000 outings", "Once in 100 to 300 outings", "Once in 40 to 100 outings", "Once in 15 to 40 outings", "Once in 5 to 15 outings", "Once in 2 to 5 outings", "At least every other outing"],
  d: ["It can't start like that", "The machine checks for it and acts", "A quick test shows it: a meter, a scale, a turn by hand", "A look or a tug before each outing shows it", "You'd see, hear or smell it coming", "A careful look might find it", "It only shows once it's well on the way", "It hides until you take it apart or measure it", "Hardly anything would show it", "Nothing shows until it happens"],
};
const OFTEN = [0, 0, 1 / 5000, 1 / 1000, 1 / 300, 1 / 100, 1 / 40, 1 / 15, 1 / 5, 1 / 2];
/** A chance per outing as a score from 1 to 10. */
export const often = (chance: number): number => (chance <= 0 ? 1 : OFTEN.reduce((a, p, i) => (i && chance >= p ? i + 1 : a), 2));
// The 2019 AIAG and VDA table. Down: how often, 8 to 10, 6 and 7, 4 and 5, 2 and 3, 1. Along: how hidden, 7 to 10, 5 and 6, 2 to 4, 1.
const AP: Record<number, string[]> = { 9: ["HHHH", "HHHH", "HHHM", "HMLL", "LLLL"], 7: ["HHHH", "HHHM", "HMMM", "MMLL", "LLLL"], 4: ["HHMM", "MMML", "MLLL", "LLLL", "LLLL"], 2: ["MMLL", "LLLL", "LLLL", "LLLL", "LLLL"], 1: ["LLLL", "LLLL", "LLLL", "LLLL", "LLLL"] };
export const WORD: Record<string, Priority> = { H: "high", M: "medium", L: "low" }, whole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 10;
/** What to work on first, from how bad, how often and how hidden. High: act, or write down why not. Medium: worth doing. Low: could wait. */
export function actionPriority(s: number, o: number, d: number): Priority {
  if (![s, o, d].every(whole)) throw new Error("Scores are whole numbers from 1 to 10.");
  return WORD[AP[s >= 9 ? 9 : s >= 7 ? 7 : s >= 4 ? 4 : s >= 2 ? 2 : 1][o >= 8 ? 0 : o >= 6 ? 1 : o >= 4 ? 2 : o >= 2 ? 3 : 4][d >= 7 ? 0 : d >= 5 ? 1 : d >= 2 ? 2 : 3]];
}
/** The most often it could happen before it needs acting on. */
export const mostOften = (s: number, d: number) => { let o = 1; while (o < 10 && actionPriority(s, o + 1, d) !== "high") o++; return o; };
export type Score = { n: number; why: string };
export type Row = {
  id: string; /** The part or system. */ part: string; /** What it's there to do. */ job: string; /** How it lets you down. */ fails: string; /** What that leads to. */ leads: string; /** Why it would. */ why: string; /** What there is to notice, if anything. */ notice: string;
  /** How bad, how often and how hidden. */ s: Score; o: Score; d: Score; todo: string; /** The three scores once that's done. */ after?: [number, number, number]; /** Keys of the parts it's about. */ items?: string[]; /** Chance per outing, where it was worked out. */ chance?: number; /** Set when a language model wrote it. */ by?: string;
};
export type Ranked = Row & { priority: Priority; /** The old risk number: all three multiplied. */ rpn: number; /** Where it stands once the job is done. */ left?: Priority };
const ORDER: Priority[] = ["high", "medium", "low"];
export const rank = (r: Row): Ranked => ({ ...r, priority: actionPriority(r.s.n, r.o.n, r.d.n), rpn: r.s.n * r.o.n * r.d.n, left: r.after && actionPriority(...r.after) });
export const worst = (a: Ranked, b: Ranked) => ORDER.indexOf(a.priority) - ORDER.indexOf(b.priority) || b.s.n - a.s.n || b.rpn - a.rpn;
