// When nobody can tell what a change is about, the person gets asked: first which part, then what to do with it. Every answer about a piece has been tried before it's shown, so a tap always does something.
import type { Value } from "../machine/family";
import { hear } from "./hear";
import { type Asked, mean, pick } from "./odds";
import { piecesOf } from "./pieces";
import { type Knob, type Plan, say } from "./plan";
import type { Person, Quiz, Reply } from "./quiz";

/** What they tapped, or what they typed instead. */
export type Which = { id: string } | { own: string } | null;
const MOST = 5;
const quiz = (id: string, says: string, list: [string, string][], like: string): Quiz => ({ id, says, list: list.slice(0, id === "do" ? 7 : MOST).map(([i, t]) => ({ id: i, says: t })), own: `Or say it another way, like: ${like}`, skip: "Never mind" });
const read = (q: Quiz, r: Reply): Which => {
  const own = r?.own?.replace(/\s+/g, " ").trim().slice(0, 300),
    id = q.list.find((x) => r?.picks.includes(x.id))?.id;
  return own ? { own } : id ? { id } : null;
};
const ask = async (person: Person, q: Quiz): Promise<Which> => (q.list.length ? read(q, await person(q)) : null);
const low = (t: string) => (/^.[A-Z0-9]/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));

const DO = ["thicker", "thinner", "longer", "shorter", "wider", "narrower", "taller", "lower", "bigger", "smaller"].map((w) => [`make it ${w}`, w]);
/** What can really be done to a piece, each with the design it leads to. Two that come to the same are one. */
export function doable(p: Plan, about: string): { words: string; says: string; plan: Plan }[] {
  const seen = new Set<string>();
  return [...DO, ["take it off", "take it away"]].flatMap(([words, says]) => {
    const t = hear(p, words, about);
    if (!t || t.plan === p) return [];
    const key = JSON.stringify([t.plan.made, t.plan.tune]);
    return seen.has(key) ? [] : (seen.add(key), [{ words, says, plan: t.plan }]);
  });
}

/** Something made from pieces: which one, and what to do with it. Hands back words that are sure to be understood, and the piece they're about. */
export async function askPiece(person: Person, p: Plan, words: string, about?: string): Promise<{ words: string; about?: string } | null> {
  const all = [...piecesOf(p).values()].filter((s) => !s.circuit),
    big = (s: (typeof all)[number]) => s.n * s.size.reduce((a, v) => a * Math.max(1, v), 1);
  let id = about;
  if (!id) {
    const list = all.sort((a, z) => big(z) - big(a)).map((s): [string, string] => [s.id, `the ${low(s.name)}`]),
      a = await ask(person, quiz("which", "Which part is that about?", list, "make the top wider"));
    if (!a) return null;
    if ("own" in a) return { words: a.own };
    id = a.id;
  }
  /* Often the piece was all that was missing. */
  const now = hear(p, words, id);
  if (now && now.plan !== p) return { words, about: id };
  const piece = piecesOf(p).get(id);
  if (!piece) return null;
  const can = doable(p, id),
    a = await ask(
      person,
      quiz(
        "do",
        `What should change about the ${low(piece.name)}?`,
        can.map((x): [string, string] => [x.words, x.says]),
        "30 mm thick, or made of oak",
      ),
    );
  return !a ? null : "own" in a ? { words: a.own, about: id } : { words: a.id, about: id };
}

/** The settings it's likeliest to be about come first. A model that can't say how sure it is leaves them as they are. */
async function likeliest(mind: Asked, p: Plan, ks: Knob[], words: string, signal?: AbortSignal): Promise<Knob[]> {
  if (!mind.odds || ks.length < 3) return ks;
  const some = ks.slice(0, 18),
    list = Object.fromEntries(some.map((k) => [k.key, `${low(k.name)}: ${k.says}`])),
    one = (back: boolean) => pick(mind.odds!, { id: "which", intro: `Somebody has a design called ${p.name}: ${p.works || p.blurb} They want something about it changed. Which of its settings has most to do with what they say?`, list, shots: [], says: words, letters: true, bare: true, back }, signal);
  try {
    const odds = mean(await Promise.all([one(false), one(true)]));
    return [...some].sort((a, z) => (odds[z.key] ?? 0) - (odds[a.key] ?? 0)).concat(ks.slice(18));
  } catch (x) {
    if (signal?.aborted) throw x;
    return ks;
  }
}
/** What a setting could become, with the real value of each. */
export function values(k: Knob): { v: Value; says: string }[] {
  if ("pick" in k) return Object.entries(k.pick).flatMap(([v, says]) => (v === k.now ? [] : [{ v, says: low(says) }]));
  if (!("min" in k)) return [k.now ? { v: false, says: "take it off" } : { v: true, says: "put it on" }];
  const now = Number(k.now),
    by = Math.max(k.step, Math.abs(now) * 0.2, (k.max - k.min) * 0.05),
    at = (n: number) => Math.round((Math.round((Math.min(k.max, Math.max(k.min, now + by * n)) - k.min) / k.step) * k.step + k.min) * 1e6) / 1e6,
    out: { v: Value; says: string }[] = [];
  for (const [n, how] of [
    [1, "a bit more"],
    [2.2, "much more"],
    [-1, "a bit less"],
    [-2.2, "much less"],
  ] as const) {
    const v = at(n);
    if (v !== now && !out.some((x) => x.v === v)) out.push({ v, says: `${how}: ${say(v, k.unit ?? "")}` });
  }
  return out;
}
/** Something with settings: which of them, and what it should become. */
export async function askSetting(b: { mind: Asked; person: Person; signal?: AbortSignal }, p: Plan, all: Knob[], words: string): Promise<{ words: string } | { knob: Knob; v: Value; says: string } | null> {
  const ks = await likeliest(
      b.mind,
      p,
      all.filter((k) => values(k).length),
      words,
      b.signal,
    ),
    a = await ask(
      b.person,
      quiz(
        "which",
        "Which of these is that about?",
        ks.map((k): [string, string] => [k.key, low(k.name)]),
        "make it 30 cm wide",
      ),
    );
  if (!a) return null;
  if ("own" in a) return { words: a.own };
  const knob = ks.find((k) => k.key === a.id)!,
    list = values(knob),
    now = "pick" in knob ? knob.pick[String(knob.now)] : typeof knob.now === "number" ? say(knob.now, "unit" in knob ? (knob.unit ?? "") : "") : knob.now ? "on" : "off",
    to = await ask(
      b.person,
      quiz(
        "do",
        `${knob.name} is ${low(now ?? String(knob.now))} now. What should it be?`,
        list.map((x, i): [string, string] => [String(i), x.says]),
        "min" in knob ? say(Number(knob.now), knob.unit ?? "") : list[0].says,
      ),
    );
  if (!to) return null;
  if ("own" in to) return { words: `${knob.name} ${to.own}` };
  const it = list[Number(to.id)];
  return { knob, v: it.v, says: it.says.replace(/^[^:]*: /, "") };
}
