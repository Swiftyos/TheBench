// When nobody can tell what a change is about, the person gets asked: first which part, then what to do with it. Every answer about a piece has been tried before it's shown, so a tap always does something.
import type { Value } from "../machine/family";
import { type Fit, fits } from "./brief";
import { hear } from "./hear";
import type { Said } from "./meant";
import { mean, type Odds, pick } from "./odds";
import { piecesOf } from "./pieces";
import { type Knob, knobs, type Plan, say, wayWords } from "./plan";
import type { Person, Quiz, Reply } from "./quiz";
import { numbersOf } from "./shown";
import { lineFor, pickFor, whichFor, worded } from "./where";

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
/** What can really be done to a piece, or to all of it, each with the design it leads to. Two that come to the same are one. */
export function doable(p: Plan, about?: string): { words: string; says: string; plan: Plan }[] {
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
    const list = [["all", "all of it"], ...all.sort((a, z) => big(z) - big(a)).map((s): [string, string] => [s.id, `the ${low(s.name)}`])] as [string, string][],
      a = await ask(person, quiz("which", "Which part is that about?", list, "make the top wider"));
    if (!a) return null;
    if ("own" in a) return { words: a.own };
    id = a.id === "all" ? undefined : a.id;
  }
  /* Often the piece was all that was missing. */
  const now = id && hear(p, words, id);
  if (now && now.plan !== p) return { words, about: id };
  const name = id ? piecesOf(p).get(id)?.name : "";
  if (name === undefined) return null;
  const can = doable(p, id),
    a = await ask(
      person,
      quiz(
        "do",
        name ? `What should change about the ${low(name)}?` : "What should change about it?",
        can.map((x): [string, string] => [x.words, x.says]),
        name ? "30 mm thick, or made of oak" : "60 cm wide, or made of oak",
      ),
    );
  return a && { words: "own" in a ? a.own : a.id, ...(id ? { about: id } : {}) };
}

const VAGUE: [string, "clear" | "vague"][] = [
  ["the handle is too short for my hand", "clear"],
  ["I'm not happy with it", "vague"],
  ["it falls over when the wind blows", "clear"],
  ["could it look better", "vague"],
  ["my sister thinks it's silly", "vague"],
  ["it's for my grandad, he can't bend down", "clear"],
  ["I want it to play music", "clear"],
  ["hm, I don't know", "vague"],
  ["it squashes the flowers", "clear"],
  ["give it a bit more character", "vague"],
  ["this isn't right", "vague"],
  ["two of them side by side", "clear"],
  ["it runs out before I'm home", "clear"],
  ["please fix it", "vague"],
  ["it's ugly", "vague"],
  ["it should fit in my rucksack", "clear"],
];
/** How likely it is that they only said how they feel about it. Asked which setting they mean, a small model always names one, even for "hmm", so this is a question of its own. */
export async function vague(odds: Odds, says: string, signal?: AbortSignal): Promise<number> {
  const one = (back: boolean) =>
    pick(
      odds,
      {
        id: "vague",
        intro: "Somebody looks at a design and says something about it. Do they say what should be different, or what they need from it?",
        list: { clear: "they say what's wrong with it, what they need, or what it's for", vague: "they only say how they feel about it, or ask for it to be better, and not what should change" },
        shots: back ? [...VAGUE].reverse() : VAGUE,
        says,
        back,
      },
      signal,
    );
  return mean(await Promise.all([one(false), one(true)])).vague;
}
const ORDER: [string, "order" | "story"][] = [
  ["make it red", "order"],
  ["my neighbour painted his red and it looks awful", "story"],
  ["two more shelves please", "order"],
  ["it keeps falling over when the kids run past", "story"],
  ["can it be a bit smaller", "order"],
  ["there's only a small corner left in our kitchen", "story"],
  ["take the lights off", "order"],
  ["the lights in our hall broke last week", "story"],
  ["I'd like it in oak", "order"],
  ["we bought an oak table last summer", "story"],
  ["it wakes the baby every time", "story"],
  ["give it bigger wheels", "order"],
  ["the wheels on the old one were rubbish", "story"],
  ["30 cm wide", "order"],
];
const LEAD = "(?:(?:and|but|so|then|also|oh|ok|well|just|maybe|perhaps|please|pls|(?:can|could|would|will) you|let's|i want you to|i'd like you to) )*",
  ORDERS = new RegExp(`^${LEAD}(?:make|paint|colou?r|add|remove|take|get rid|give|put|change|turn|set|swap|replace|use|call|name|rename|drop|lose|leave|keep|stop|raise|lower|cut|trim|shrink|stretch|extend|fit|install)\\b`),
  LIMITS = /\b(?:under|below|at most|no more than|less than|at least|up to|max(?:imum)?|min(?:imum)?|within|not over)\b.*(?:\d|\b(?:half|quarter)\b)|\d.*\b(?:at most|max(?:imum)?|or less|at least|or more)\b/;
/** The part of what they typed that says what to do. Words such as "sky", "yellow" and "little" mean what they say in an order, "paint it yellow". In a story, "I lose sight of it against the sky", they don't, so nothing gets painted. Short ones are orders. */
export async function orders(odds: Odds, says: string, signal?: AbortSignal): Promise<string> {
  if (says.trim().split(/\s+/).length <= 6) return says;
  const one = (back: boolean) =>
    pick(
      odds,
      {
        id: "order",
        intro: "Somebody has a design on screen and types something about it. Do they say what to do to the design, or what's going on in their life?",
        list: { order: "they say what to do to the design itself: which part, which size, which colour, what to add or take off", story: "they say what happens, what bothers them or who it's for, and leave it to the designer what to do about it" },
        shots: back ? [...ORDER].reverse() : ORDER,
        says,
        back,
      },
      signal,
    );
  try {
    if (mean(await Promise.all([one(false), one(true)])).order >= 0.4) return says;
  } catch (x) {
    if (signal?.aborted) throw x;
    return says;
  }
  /* "It's lovely, but paint it red and add a light" has orders in it all the same. A few words after an order belong to it. */ let on = false;
  return says
    .split(/[.;!?]\s*|,\s+|\s+(?=(?:and|but|so|then)\b)/)
    .filter((c) => {
      const t = c.trim().toLowerCase().replace(/’/g, "'");
      on = ORDERS.test(t) || LIMITS.test(t) || (on && t.split(/\s+/).length <= 4);
      return on;
    })
    .join(", ");
}
/** The settings it's likeliest to be about. */
async function likeliest(odds: Odds | undefined, p: Plan, ks: Knob[], says: string, signal?: AbortSignal): Promise<Knob[]> {
  if (!odds || ks.length < 3) return ks;
  const some = ks.slice(0, 18),
    about = (k: Knob) => low(k.name),
    list = Object.fromEntries(some.map((k) => [k.key, `${about(k)}: ${k.says}`])),
    /* Worked examples about this very design, so that it answers with a letter and nothing else. */ shots = [0, 0.3, 0.6, 1].map((f): [string, string] => ((k) => [`Let's talk about ${about(k)}, that should be different.`, k.key])(some[Math.round(f * (some.length - 1))]) as [string, string]),
    one = (back: boolean) => pick(odds, { id: "which", intro: `Somebody has a design called ${p.name}: ${p.works || p.blurb} They want something about it changed. Which of its settings would put right what they say?`, list, shots: back ? [...shots].reverse() : shots, says, letters: true, bare: true, back }, signal);
  try {
    const m = mean(await Promise.all([one(false), one(true)]));
    return [...some].sort((a, z) => (m[z.key] ?? 0) - (m[a.key] ?? 0)).concat(ks.slice(18));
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
export async function askSetting(b: { mind: { odds?: Odds }; person: Person; signal?: AbortSignal }, p: Plan, all: Knob[], words: string, /** What the model named, which come first. */ first: string[] = []): Promise<{ words: string } | { knob: Knob; v: Value; says: string } | null> {
  const can = all.filter((k) => values(k).length),
    named = [...new Set(first)].flatMap((id) => can.find((k) => k.key === id) ?? []),
    ks = [
      ...named,
      ...(await likeliest(
        b.mind.odds,
        p,
        can.filter((k) => !named.includes(k)),
        words,
        b.signal,
      )),
    ],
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

/** The answer for a number that changes nothing. */
const NO_MATTER = "no-matter";
/** The settings that a number of theirs could be for. */
export function couldBe(p: Plan, s: Said): Fit[] {
  const ks = knobs(p).filter((k) => !/\.(?:at|of)$/.test(k.key)),
    fit = (k: Knob): Fit => ({ id: k.key, label: k.name, says: k.says, unit: "unit" in k ? (k.unit ?? "") : "", knob: k });
  /* A time of day can only say how often. */ if (s.role === "hour") return ks.filter((k) => "min" in k && /\ba day\b/.test(`${k.name} ${k.says}`.toLowerCase())).map(fit);
  return [...fits({ ...s, goes: undefined }, [], ks), ...(s.dim === "length" ? ks.filter((k) => pickFor(k, s.value) !== undefined).map(fit) : [])];
}
/** A number of theirs that nobody could place, so the person gets asked what it's about. The likeliest settings come first. */
export async function askNumber(b: { mind: { odds?: Odds }; person: Person; signal?: AbortSignal }, p: Plan, raw: string, /** How big it is now, mm. */ size?: { wide: number; deep: number; tall: number }): Promise<{ words: string } | { s: Said; f: Fit } | "none" | null> {
  const s = numbersOf({ ...p, ask: `${p.ask}. ${raw}` }, size).find((x) => x.raw === raw) ?? numbersOf({ ...p, ask: raw, name: "" }, size)[0],
    all = s ? couldBe(p, s) : [],
    /* What they've settled already is less likely to be what this is about. */ free = (f: Fit) => Number(p.locked.includes(f.id)),
    can = [...all].sort((x, y) => Number(worded(s, y)) - Number(worded(s, x)) || free(x) - free(y)).slice(0, 8);
  let list = can;
  if (b.mind.odds && can.length > 1) {
    try {
      const { each } = await whichFor(p.ask, wayWords(p).split(":")[0], can.map(lineFor), raw, { ask: async () => ({}), odds: b.mind.odds }, b.signal);
      list = can
        .map((f, i) => ({ f, p: each[i] }))
        .sort((x, y) => y.p - x.p)
        .map((x) => x.f);
    } catch (x) {
      if (b.signal?.aborted) throw x;
    }
  }
  const now = (k: Knob) => ("pick" in k ? low(k.pick[String(k.now)] ?? String(k.now)) : typeof k.now === "number" ? say(k.now, "unit" in k ? (k.unit ?? "") : "") : k.now ? "on" : "off"),
    a = await ask(
      b.person,
      quiz(
        "number",
        `You said "${raw}". What is that about?`,
        [...list.slice(0, MOST - 1).map((f): [string, string] => [f.id, `${low(f.label)}, ${now(f.knob!)} now`]), [NO_MATTER, "It doesn't matter for this"]],
        "it's how tall it has to be",
      ),
    );
  if (!a) return null;
  if ("own" in a) return { words: a.own };
  const f = list.find((x) => x.id === a.id);
  return a.id === NO_MATTER || !f || !s ? "none" : { s, f };
}
