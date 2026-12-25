// Which of a design's settings a number is for. `meant.ts` says what the number is about, and here that's held against what this design can have set. What code can't settle goes to the model, one question for each number. What nobody can settle is said out loud.
import type { ChatTurn } from "../../lib/localModel";
import { type Fit, fits, hintFor, match } from "./brief";
import { type Dir, guessed, type Said, single, type Unit, UNITS, unitFor } from "./meant";
import { type Asked, oddsOf } from "./odds";
import type { Knob, Measure, Must } from "./plan";

type Kind = "whole" | "part" | "theirs" | "person" | "inner";
type Number_ = Knob & { min: number; max: number; step: number; unit?: string };
const LONG: Record<string, number> = { mm: 1, cm: 10, m: 1000, km: 1e6, inch: 25.4 };
const isNumber = (k: Knob): k is Number_ => "min" in k;

/** Settings about somebody, about what the thing holds, and about the box of electronics inside it. None of them is how big the thing is. */
const PERSON = /\b(?:rider|wearer|driver|figure)/,
  THEIRS = /of the thing|what it holds|that weighs|size of things|opens? to|fingers open|door thickness|knob to door|folded/,
  INNER = /^(?:box|case|inlet|buttons)\./,
  WHOLE = /^(?:(?:hull|deck|belt|rail|body) length|(?:blind|bed|belt|shade) width|(?:width|height) inside|(?:seat|base) height|width|depth|height|length|size|wingspan|sticks out|pole|drop|across|thickness|blades)$/;
const kindOf = (key: string, name: string): Kind => {
  const n = name.toLowerCase();
  return INNER.test(key) ? "inner" : PERSON.test(n) ? "person" : THEIRS.test(n) ? "theirs" : WHOLE.test(n) ? "whole" : "part";
};
/** The ways a setting goes. What it's called counts first, and then what's said about it: a planter's "width" is how far it is front to back. */
function waysOf(name: string, says: string): { first: Dir[]; also: Dir[] } {
  const read = (t: string): Dir[] => [
    ...(/\bwid(?:e|th)\b|\bwingspan\b|\bblades\b|left to right|side to side/.test(t) ? (["wide"] as const) : []),
    ...(/\bdepth\b|\bdeep\b|front to back|sticks out/.test(t) ? (["deep"] as const) : []),
    ...(/\bheight\b|\bhigh\b|\btall\b|\bpole\b|\bdrop\b|\blifts\b/.test(t) ? (["tall"] as const) : []),
    ...(/\blength\b|\blong\b/.test(t) ? (["long"] as const) : []),
    ...(/\bacross\b|\bsize\b|\bdiameter\b/.test(t) ? (["across"] as const) : []),
    ...(/\bthick(?:ness)?\b/.test(t) ? (["thick"] as const) : []),
    ...(/\bspacing\b|\bgap\b|\bapart\b/.test(t) ? (["apart"] as const) : []),
  ];
  return { first: read(name.toLowerCase()), also: read(says.toLowerCase()) };
}
/** When nothing goes the way they said, the way that means the same on another thing: a bench that's "90 wide" is 90 long. */
const ELSE: Partial<Record<Dir, Dir[]>> = { wide: ["long", "across"], long: ["wide"], deep: ["wide"], across: ["wide", "long"], tall: [] };

/** How a setting or something measured answers to these ways: 0 is not at all. */
function answers(f: Fit, dirs: Dir[]): number {
  const { first, also } = waysOf(f.label, f.knob ? f.says : ""),
    any = /^size$/i.test(f.label);
  let best = 0;
  dirs.forEach((d, i) => {
    const s = (first.includes(d) && !any ? 6 : also.includes(d) ? 3 : any && d !== "thick" && d !== "apart" ? 2 : 0) - i * 0.5;
    if (s > best) best = s;
  });
  /* "Width, front to back" is for a depth before it's for a width, if something else is the width. */ if (best >= 5 && dirs[0] === "wide" && also.includes("deep") && !also.includes("wide")) best = 3;
  if (dirs[0] === "deep" && first.includes("wide") && also.includes("deep") && !also.includes("wide")) best = Math.max(best, 5);
  return best;
}
const nouns = (t: string) =>
  t
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 2)
    .map(single);
const names = (f: Fit, noun: string) => !!noun && nouns(`${f.label} ${f.knob ? f.says : ""}`).includes(noun);

/** The answer that says so many millimetres, for a setting that's a list to pick from: "Plywood, 18 mm". */
export const pickFor = (k: Knob, mm: number): string | undefined => ("pick" in k ? Object.keys(k.pick).find((id) => new RegExp(String.raw`(?<![\d.])${String(Math.round(mm * 10) / 10).replace(".", "\\.")} ?mm\b`).test(k.pick[id])) : undefined);
/** Everything of the same sort as a length that this design can have set, or that can be measured on it. */
const lengthsOf = (ms: Measure[], ks: Knob[]): Fit[] => [
  ...ks.filter((k): k is Number_ => isNumber(k) && !!LONG[k.unit ?? ""]).map((k): Fit => ({ id: k.key, label: k.name, says: k.says, unit: k.unit ?? "", knob: k })),
  ...ms.filter((m) => m.unit === "mm" && /^(?:long|wide|tall)$/.test(m.id)).map((m): Fit => ({ id: m.id, label: m.label, says: m.label.toLowerCase(), unit: m.unit, measure: m })),
];
/** What's measured on every design, by the way it goes. */
const MEASURED: Partial<Record<Dir, string>> = { wide: "wide", tall: "tall", long: "long", across: "wide", deep: "long" };
/** The setting for how big it is one way, or what's measured that way if there's no such setting. */
function sizeWay(dirs: Dir[], all: Fit[], taken: Set<string>): Fit | null {
  const can = all.filter((f) => f.knob && !taken.has(f.id) && kindOf(f.id, f.label) === "whole"),
    best = (ds: Dir[]) =>
      can
        .map((f) => ({ f, s: answers(f, ds) }))
        .filter((x) => x.s > 0)
        .sort((x, y) => y.s - x.s)[0]?.f;
  if (!dirs.length) return best(["across"]) ?? [...can].sort((x, y) => usualOf(y) - usualOf(x))[0] ?? null;
  return best(dirs) ?? best(dirs.flatMap((d) => ELSE[d] ?? [])) ?? dirs.flatMap((d) => all.find((f) => f.measure && !taken.has(`=${f.id}`) && f.id === MEASURED[d] && !taken.has(f.id) && !can.some((x) => x.id.endsWith(`.${f.id}`))) ?? [])[0] ?? null;
}
const usualOf = (f: Fit): number => (f.knob && isNumber(f.knob) ? Number(f.knob.now) || Number(f.knob.usual) || 0 : (f.measure?.value ?? 0)) * (LONG[f.unit] ?? 1);

/** What on the finished thing shows whether this setting has been met, when it isn't what's measured under the same name. A bench's length runs from left to right, so it measures as its width. */
export function judgedBy(f: Fit, ms: Measure[]): Pick<Must, "by"> {
  const id = f.id.split(".").pop()!,
    at = (x: string) => ms.find((m) => m.id === x),
    like = (x: string, by = 0.1) => Math.abs((at(x)?.value ?? 0) / usualOf(f) - 1) < by;
  /* A setting for a weight is for what it carries or moves, and never what it weighs. */ if (f.knob && id === "kg" && !/\bit may be\b/i.test(f.label)) return { by: "set" };
  if (!f.knob || f.unit !== "mm" || !(id === "wide" || id === "long" || id === "tall") || !at(id) || like(id)) return {};
  const other = id === "tall" ? undefined : (["wide", "long"] as const).find((x) => x !== id && like(x, 0.2));
  if (other) return { by: other };
  return f.label.toLowerCase() === at(id)!.label.toLowerCase() ? {} : { by: "set" };
}

/** What becomes of a number. `set` means it's used. `ask` means nobody but the model can tell which of these it's for. `say` means it goes unused and that's said. */
export type Fate =
  | { s: Said; to: "set"; f: Fit /** Make it as big as that, and not only no bigger. */; fill?: true; more?: Fit[] /** The sum that turned their number into this one. */; why?: string }
  | { s: Said; to: "ask"; list: Fit[] /** Used if there's no model to ask. */; or?: Fit }
  | { s: Said; to: "say" }
  | { s: Said; to: "drop" };

/** The setting for how much room there is inside for something of theirs: a frame's "width inside" for a mirror. */
const holdsIt = (s: Said, all: Fit[], taken: Set<string>): Fit | null => (s.role === "theirs" && s.dirs.length ? (all.filter((f) => f.knob && !taken.has(f.id) && /\binside$/i.test(f.label) && names(f, s.of) && answers(f, s.dirs) > 0).sort((x, y) => answers(y, s.dirs) - answers(x, s.dirs))[0] ?? null) : null);

/** Reads figures with no unit in the one unit that makes sense for this design, and gives that unit. */
export function inUnits(list: Said[], ms: Measure[], ks: Knob[], given: Unit[]): { list: Said[]; unit: Unit | null } {
  const bare = list.filter((s) => s.bare && s.dim === "length");
  if (!bare.length) return { list, unit: null };
  const all = lengthsOf(ms, ks),
    taken = new Set<string>(),
    goals = bare.flatMap((s) => {
      const f = holdsIt(s, all, taken) ?? (s.role === "size" || s.role === "room" || s.role === "over" ? sizeWay(s.dirs, all, taken) : null);
      if (!f) return [];
      taken.add(f.id);
      const k = f.knob && isNumber(f.knob) ? f.knob : null,
        by = LONG[f.unit] ?? 1,
        usual = usualOf(f) || 300;
      return [{ v: s.value, min: k ? k.min * by * (s.role === "size" ? 0.5 : 0.3) : usual / 12, max: k ? k.max * by * (s.role === "size" ? 2 : 6) : usual * 12, usual }];
    }),
    unit = unitFor(goals, given) ?? guessed(bare, given);
  return { unit, list: list.map((s) => (s.bare && s.dim === "length" ? { ...s, value: s.value * (s.dirs[0] === "thick" && s.value < 60 ? 1 : UNITS[unit]), ...(s.top ? { top: s.top * UNITS[unit] } : {}) } : s)) };
}

/** How long it has to be for so many people, mm. Somebody eating takes up 60 cm of a table's edge, with half of them on each side, and somebody on a bench 50 cm. */
export const SEATS: Record<string, { each: number; sides: number; says: string }> = {
  "furniture/table": { each: 600, sides: 2, says: "Each one needs about 60 cm of its edge" },
  "furniture/bench": { each: 500, sides: 1, says: "Each one needs about 50 cm of it" },
};
/** What every number is for on this design, by the words and by code alone. `kind` is its sort and its way, such as "furniture/table". */
export function fatesOf(list: Said[], ms: Measure[], ks: Knob[], kind = ""): Fate[] {
  const all = lengthsOf(ms, ks),
    taken = new Set<string>(),
    /** Measured things in the same unit, without its weight: nobody gives the weight of what isn't made yet as a plain fact. */ same = (s: Said) => fits(s, ms, ks).filter((f) => f.knob || f.id !== "kg"),
    take = (s: Said, f: Fit | null | undefined, o: { fill?: true; more?: Fit[] } = {}): Fate => {
      /* A setting and what's measured can go by the same name, so what's measured is marked. */ const mark = (x: Fit) => (x.measure ? `=${x.id}` : x.id);
      if (!f || taken.has(mark(f)) || (f.measure && taken.has(f.id))) return { s, to: "say" };
      for (const x of [f, ...(o.more ?? [])]) {
        taken.add(mark(x));
        /* What this setting comes out as is spoken for too: a round thing's "size" is its width. */ const goes = judgedBy(x, ms).by,
          m = x.knob && s.role !== "part" && kindOf(x.id, x.label) === "whole" ? (goes && goes !== "set" ? goes : ms.find((y) => y.unit === "mm" && /^(?:wide|long|tall)$/.test(y.id) && Math.abs(y.value / (usualOf(x) || 1) - 1) < 0.03)?.id) : undefined;
        if (m) taken.add(`=${m}`);
      }
      return { s, to: "set", f, ...o };
    },
    ask = (s: Said, l: Fit[], or?: Fit): Fate => (l.length ? { s, to: "ask", list: l, ...(or ? { or } : {}) } : { s, to: "say" }),
    rows = rowsOf(list, all);
  // Sizes of the thing itself first, so that no part and nothing of theirs takes their place.
  const done = new Map<Said, Fate>(),
    first = (s: Said) => (s.role === "size" ? (s.dirs.length ? 0 : 2) : s.role === "room" || s.role === "over" ? 1 : 3);
  for (const s of [...list].sort((x, y) => first(x) - first(y))) done.set(s, one(s));
  /* The same words twice are one number. */ return list.map((s) => {
    const x = done.get(s)!;
    return x.to === "say" && !s.dirs.length && list.some((o) => o !== s && o.raw === s.raw && o.value === s.value && done.get(o)?.to === "set") ? { s, to: "drop" } : x;
  });

  function one(s: Said): Fate {
    if (s.role === "idle") return { s, to: "drop" };
    if (s.dim === "money") return take(s, match(s, same(s)));
    if (s.goes === "yes") return take(s, match(s, fits(s, ms, ks)));
    if (s.role === "hour") {
      /* "8am and 6pm" is twice a day. One time says when, and nothing here can be told that. */ const f = ks.find((k) => isNumber(k) && /\ba day\b/.test(`${k.name} ${k.says}`.toLowerCase()));
      return f && isNumber(f) && s.value > 1 && s.value <= f.max ? take({ ...s, dim: "count" }, { id: f.key, label: f.name, says: f.says, unit: "", knob: f }) : { s, to: "say" };
    }
    if (s.dim === "count") return countOf(s);
    if (s.dim === "mass") return weightOf(s);
    if (s.of === "every") return take(s, same(s).find((x) => x.knob && /\bevery\b|\bhow often\b|\bbetween\b/i.test(`${x.label} ${x.says}`)) ?? null);
    if (s.dim !== "length") {
      /* What it measures can be held to a number, but only when the words say that's what they mean. */ const l = same(s).filter((x) => x.knob || s.dim === "time" || worded(s, x)),
        f = match(s, l);
      if (s.dim === "volume") return f ? take(s, f) : ask(s, l);
      /* A lone setting for minutes takes any time under a day. Longer than that needs a word that says so. */ return f && (s.dim !== "time" || s.value < 1440 || names(f, s.of) || /\bday/.test(`${f.says} ${f.unit}`) || /\b(?:runs?|lasts?|battery|charge)\b/.test(s.near))
        ? l.length === 1 && !worded(s, f) && !(s.dim === "speed" && f.knob && !/\b(?:winds?|windy|gusts?|gale|breeze|storm|air|past|passing|limit|than|which (?:does|goes|can))\b/.test(s.near))
          ? /* "Make it go 40 km/h" is the one speed there is to set, unless it's the wind's or somebody else's. */ ask(s, l, f.knob ? f : undefined)
          : take(s, f)
        : ask(s, l);
    }
    const whole = rows.get(s) ?? (() => sizeWay(s.dirs, all, taken)),
      parts = all.filter((f) => f.knob && !taken.has(f.id) && kindOf(f.id, f.label) !== "inner" && inside(s, f)),
      near = parts.filter((f) => names(f, s.of) && /* "How tall it is, without any handle" isn't about a handle. */ (s.role === "size" || kindOf(f.id, f.label) !== "whole" || nouns(f.label).includes(s.of)) && (!s.dirs.length || answers(f, s.dirs) > 0));
    if (s.role === "size") {
      if (s.dirs[0] === "square") {
        const w = sizeWay(["wide", "across"], all, taken),
          d = w && sizeWay(["deep", "long"], all, new Set([...taken, w.id]));
        /* "No bigger than 35 cm each way" is about the height too. */ const h = (s.op === "<=" || s.dirs.includes("tall")) && w ? sizeWay(["tall"], all, new Set([...taken, w.id, ...(d ? [d.id] : [])])) : null;
        return take(s, w, { more: [d, h].filter((x) => x !== null) });
      }
      if (s.dirs[0] === "thick") return stuff(s);
      return take(s, whole());
    }
    if (s.role === "stuff") return stuff(s);
    if (s.role === "room") {
      /* Under a bed it only has to be lower. In a gap or a doorway it's made to fill it. */ const f = whole();
      return take(s, f, s.fills && (s.dirs[0] === "wide" || s.dirs[0] === "across") ? { fill: true } : {});
    }
    if (s.role === "over") return near.length === 1 ? take(s, near[0]) : take(s, whole());
    if (s.of === "folded")
      return take(
        s,
        all.find((f) => f.knob && !taken.has(f.id) && /\bfold/i.test(f.label) && (!s.dirs.length || answers(f, s.dirs) > 0)),
      );
    if (s.role === "person") return take(s, all.find((f) => f.knob && !taken.has(f.id) && kindOf(f.id, f.label) === "person" && inside(s, f)) ?? null);
    const room = holdsIt(s, parts, taken);
    if (room) return take(s, room);
    if (near.length === 1) {
      /* A mattress of 190 by 135 is 135 wide. */ const others = s.bit ? list.filter((x) => x !== s && x.raw === s.raw).map((x) => x.value) : [],
        across = waysOf(near[0].label, "").first[0];
      return others.length && ((across === "wide" && s.value > Math.min(...others)) || (across === "long" && s.value < Math.max(...others))) ? { s, to: "say" } : take(s, near[0]);
    }
    if (s.role === "theirs") {
      const f = parts.filter((x) => kindOf(x.id, x.label) === "theirs" && (!s.dirs.length || answers(x, s.dirs) > 0));
      if (f.length === 1 || (f.length && s.dirs.length)) return take(s, f.sort((x, y) => answers(y, s.dirs) - answers(x, s.dirs))[0]);
    }
    if (s.dirs[0] === "apart") {
      const f = parts.find((x) => waysOf(x.label, "").first.includes("apart"));
      return f && s.role === "part" ? take(s, f) : { s, to: "say" };
    }
    const word = parts.length ? match(s, parts) : null;
    if (word && s.role === "open" && worded(s, word)) return take(s, word);
    /* How big something of theirs is never says how big this one is. Asked about it, the model sets the width of a mount to the width of the telescope. */ const else_ = s.role === "theirs" || s.role === "part" || !!s.of;
    return ask(
      s,
      parts.filter((f) => kindOf(f.id, f.label) !== "person" && !(else_ && kindOf(f.id, f.label) === "whole")),
    );
  }
  /** Its thickness, if the design lets that be set. Never how wide or how high it is. */
  function stuff(s: Said): Fate {
    const f = all.find((x) => x.knob && !taken.has(x.id) && kindOf(x.id, x.label) !== "theirs" && /\bthick/.test(`${x.label} ${x.says}`.toLowerCase()) && !/front to back|the thing is/.test(x.says) && inside(s, x)),
      pick = f ? undefined : ks.find((k) => pickFor(k, s.value) !== undefined);
    if (pick) return { s, to: "set", f: { id: pick.key, label: pick.name, says: pick.says, unit: "", knob: pick } };
    return f ? take(s, f) : { s, to: "say" };
  }
  function weightOf(s: Said): Fate {
    if (s.role === "own") {
      const kg = ms.find((m) => m.id === "kg");
      return kg ? { s: { ...s, op: "<=" }, to: "set", f: { id: "kg", label: kg.label, says: kg.label.toLowerCase(), unit: kg.unit, measure: kg } } : { s, to: "say" };
    }
    const l = same(s),
      who = l.filter((f) => f.knob && kindOf(f.id, f.label) === "person"),
      loads = l.filter((f) => !who.includes(f)),
      over = s.op === "~" || s.op === null || s.op === "<=" ? ({ ...s, op: null } as Said) : s,
      /* Something that lifts 10 kg will do for 7. */ enough = (f: Fit): Said => (over.op === null && /\b(?:lift|carr|hold|support|load|take)/i.test(`${f.label} ${f.says}`) ? { ...over, op: ">=" } : over);
    if (s.role === "person") return who.length || loads.length ? take(over, who[0] ?? match(s, loads) ?? loads[0]) : { s, to: "say" };
    const set = loads.filter((f) => f.knob),
      f = match(s, loads) ?? (set.length === 1 ? set[0] : loads.length === 1 ? loads[0] : null) ?? (!loads.length && who.length === 1 ? who[0] : null);
    if (f && taken.has(f.id)) {
      /* "Bikes are 14 kg and 17 kg": it has to hold both. */ const had = [...done.values()].find((x) => x.to === "set" && x.f.id === f.id && x.s.of === s.of && s.of);
      if (had) {
        had.s = { ...had.s, value: had.s.value + s.value, raw: had.s.raw };
        return { s, to: "drop" };
      }
      return { s, to: "say" };
    }
    return f ? take(enough(f), f) : ask(over, loads);
  }
  function countOf(s: Said): Fate {
    const l = same(s).filter((f) => f.knob && !taken.has(f.id) && kindOf(f.id, f.label) !== "inner"),
      hit = l.filter((f) => names(f, s.of)),
      f = hit.length === 1 ? hit[0] : hit.length ? match(s, hit) : null;
    if (f) return take(s, f);
    /* "For 6 people" is for a number of people, and never for a number of drawers. */ if (s.role === "holds") {
      const p = l.find((x) => /\bpeople\b|\bperson\b|\bseats?\b|\bserv/.test(`${x.label} ${x.says}`.toLowerCase()));
      if (p) return take(s, p);
      const seats = SEATS[kind],
        f = seats && s.value > 1 ? sizeWay(["wide", "long"], all, new Set()) : null;
      if (f) return { s: { ...s, dim: "length", role: "over", op: ">=", value: Math.ceil(s.value / seats.sides) * seats.each }, to: "set", f, why: seats.says };
    }
    return ask(s, l);
  }
}
/** Rows of sizes with no words for which way: the first is along the front, the second goes back, and the last is up. The bigger of two is the longer side. */
function rowsOf(list: Said[], all: Fit[]): Map<Said, () => Fit | null> {
  const out = new Map<Said, () => Fit | null>(),
    by = new Map<string, Said[]>();
  for (const s of list) if (s.dim === "length" && s.dirs.length && (s.role === "size" || s.role === "room")) by.set(s.raw, [...(by.get(s.raw) ?? []), s]);
  for (const l of by.values()) {
    if (l.length < 2 || l.filter((s) => s.dirs.length > 1).length < 2) continue;
    const flat = all.filter((f) => f.knob && kindOf(f.id, f.label) === "whole" && (["wide", "long", "deep"] as const).some((d) => waysOf(f.label, "").first.includes(d))).sort((x, y) => usualOf(y) - usualOf(x)),
      up = all.find((f) => f.knob && kindOf(f.id, f.label) === "whole" && waysOf(f.label, "").first.includes("tall"));
    if (!flat.length) continue;
    const two = l.filter((s) => s.dirs.length > 1).slice(0, 2),
      order = flat.length > 1 ? (l.length === 2 ? [...two].sort((x, y) => y.value - x.value) : two) : two;
    /* A thing with one size to set still has another side, that can be measured. */ const side = () => all.filter((f) => f.measure && (f.id === "wide" || f.id === "long")).sort((x, y) => usualOf(x) - usualOf(y))[0] ?? null;
    order.forEach((s, i) => out.set(s, () => flat[i] ?? (s.dirs.includes("tall") && up ? up : i === 1 ? side() : null)));
  }
  return out;
}
/** Is it anywhere near what this setting can be? */
function inside(s: Said, f: Fit): boolean {
  const k = f.knob && isNumber(f.knob) ? f.knob : null,
    v = s.value / (LONG[f.unit] ?? 1);
  return !k || (v >= k.min * 0.5 && v <= k.max * 2);
}
/** Do the words by the number name this setting? */
export const worded = (s: Said, f: Fit): boolean => {
  const near = new Set(nouns(s.near).map((w) => w.replace(/(?:ing|e|er)$/, "")));
  return names(f, s.of) || !!hintFor(f)?.test(s.near) || nouns(`${f.label} ${f.id.split(".").pop()}`).some((w) => near.has(w.replace(/(?:ing|e|er)$/, "")));
};

// ---- what only the model can tell ----
/** Wishes with a number that's hard to place, what the design has, and which it's for: a place on the list, "else" for something the design has no setting for, or "story" for something that changes nothing. */
type Shot = [ask: string, made: string, list: string[], said: string, answer: number | "else" | "story"];
const SHOTS: Shot[] = [
  ["a pegboard with room for 14 spanners", "rack or shelf", ["how many pegs, slots or holders it has: 5"], "14 spanners", 0],
  ["a stand for my 3 violins, I have 2 lessons a week", "rack or shelf", ["how many pegs, slots or holders it has: 5"], "2 lessons", "story"],
  ["a glockenspiel with 15 notes", "chime", ["how many bars, pipes or strips: 8"], "15 notes", 0],
  ["a mirror that tips forward 10 degrees", "frame", ["how far it leans: 5 °"], "10 degrees", 0],
  ["gingerbread men for a class of 28", "biscuits", ["how many biscuits you want: 12"], "28", 0],
  ["a sewing box with 4 trays, for my gran who's one of 9", "box", ["how many spaces it's split into: 1"], "4 trays", 0],
  ["a rack for eight mugs", "rack or shelf", ["how many pegs, slots or holders it has: 5", "how many rows: 1"], "eight mugs", 0],
  ["a toy box for my 2 boys, oak", "box", ["how many drawers it has, or spaces it's split into: 1"], "2 boys", "story"],
  ["a hook for a coat 100 cm long", "hook", ["how far it reaches: 45 mm", "how wide the board is: 300 mm"], "100 cm", "else"],
  ["a shoe rack that takes 12 pairs of trainers", "slot-together furniture", ["how many shelves: 3"], "12 pairs", "else"],
  ["a birdhouse with a 32 mm way in", "bird box", ["how wide it is: 160 mm", "how high it is: 320 mm", "how big the entrance is: 28 mm"], "32 mm", 2],
  ["a case for my flute, which is 40 cm long", "case", ["how long the thing is that goes in it: 160 mm", "how wide the lid is: 90 mm"], "40 cm", 0],
  ["a tray to grow 24 seedlings in", "tray", ["how many compartments or holes it has: 6", "how many layers: 1"], "24 seedlings", 0],
  ["a cake for the office, we've been going 20 years", "cake", ["how many slices: 12", "how many layers: 2"], "20 years", "story"],
  ["a bookcase, my books are 30 cm tall", "bookcase", ["how wide it is: 800 mm", "how high it is: 1800 mm", "how much room there is between shelves: 280 mm"], "30 cm", 2],
  ["a lamp for a room with 3 windows", "lamp", ["how many bulbs: 1", "how many legs: 3"], "3 windows", "story"],
  ["a chest with 5 little doors for the hall", "cupboard", ["how many shelves: 2", "how many doors: 2", "how many drawers: 0"], "5 little doors", 1],
  ["a kite with a 5 metre tail", "kite", ["how wide the sail is: 700 mm", "how high the sail is: 900 mm"], "5 metre", "else"],
  ["a bird feeder to last 2 weeks while we're away", "feeder", ["how many days it lasts: 5", "how long one meal takes: 10 s"], "2 weeks", 0],
  ["a table with 3 legs and a 9 V lamp", "table", ["how many legs: 4", "how many drawers: 0"], "9 V", "else"],
];
const LETTER = (i: number) => String.fromCharCode(65 + i),
  OTHER = "none of these settings: something else about it, or how big something of theirs is",
  STORY = "none of these settings, and it doesn't matter: who it's for, somebody's age, a date or a place";
/** Asks the model which of these a number is for, with the settings both ways round, and how sure it is of each. The two answers for none of them always come last: put first, they were picked twice as often. */
export async function whichFor(ask: string, made: string, list: string[], raw: string, model: Asked, signal?: AbortSignal): Promise<{ each: number[]; else: number; story: number }> {
  const says = (a: string, m: string, l: string[], r: string, back: boolean) => `Someone wants to make: "${a}"\nThe design: ${m}. What can be set:\n${[...(back ? [...l].reverse() : l), OTHER, STORY].map((x, i) => `${LETTER(i)}. ${x}`).join("\n")}\nThey said "${r}". What is that about?`,
    at = (n: number, answer: Shot[4], back: boolean) => LETTER(answer === "else" ? n : answer === "story" ? n + 1 : back ? n - 1 - answer : answer),
    n = list.length,
    odds = oddsOf(model),
    go = async (back: boolean) => {
      const shots = back ? [...SHOTS].reverse() : SHOTS,
        marks = Array.from({ length: n + 2 }, (_, i) => LETTER(i)),
        got = await odds(
          {
            id: "number",
            marks,
            messages: [
              { role: "system", content: "Somebody wants to make a thing, and there's a design for it. Everything that can be set on it has a letter. Say what a number of theirs is about.\nAnswer with one letter only." },
              ...shots.flatMap(([a, m, l, r, w]): ChatTurn[] => [
                { role: "user", content: says(a, m, l, r, back) },
                { role: "assistant", content: at(l.length, w, back) },
              ]),
              { role: "user", content: says(ask.replace(/\s+/g, " ").trim().slice(0, 260), made, list, raw, back) },
            ],
          },
          signal,
        ),
        sum = marks.reduce((t, m) => t + (got[m] ?? 0), 0) || 1,
        l = marks.map((m) => (got[m] ?? 0) / sum);
      return [...(back ? l.slice(0, n).reverse() : l.slice(0, n)), l[n], l[n + 1]];
    },
    [p, q] = await Promise.all([go(false), go(true)]),
    each = p.map((v, i) => (v + q[i]) / 2);
  return { each: each.slice(0, n), else: each[n], story: each[n + 1] };
}
/** How a setting reads in that question, with what it is now. */
export const lineFor = (f: Fit): string => {
  const now = f.knob ? f.knob.now : f.measure?.value,
    says = f.knob ? f.says : f.label.toLowerCase();
  return `${says.length < 14 ? `${f.label.toLowerCase()}, ${says}` : says}${now === undefined ? "" : `: ${typeof now === "number" ? Math.round(now * 100) / 100 : String(now)}${f.unit ? ` ${f.unit}` : ""}`}`;
};
/** Surer than this and a number is used. A wrong use is worse than saying it wasn't used, so a guess isn't enough. */
export const SURE = 0.6;
/** Surer than this and it's left out without a word. */
export const IDLE = 0.6;

/** Can this setting be what they said? */
function holds(f: Fit, s: Said): boolean {
  const k = f.knob && isNumber(f.knob) ? f.knob : null,
    v = s.dim === "length" ? s.value / (LONG[f.unit] ?? 1) : s.value;
  return !k || s.dim !== "count" || (v >= k.min && v <= k.max);
}
/** The first noun of a wish is the thing itself, but the first noun of a change is a part of it. */
export const isChange = (words: string, ask: string): boolean => !!ask && !ask.toLowerCase().startsWith(words.trim().toLowerCase().slice(0, 12));
export type Placed = { s: Said; to: "set"; f: Fit; fill?: true; more?: Fit[]; why?: string; by: "you" | "model" } | { s: Said; to: "say" } | { s: Said; to: "drop" };
/** Puts what only the model can tell to it, all at once. One that nobody can settle is said out loud, and so is one the model only guesses at. */
export async function tellAll(ask: string, made: string, fates: Fate[], mind: Asked & { name?: string }, signal?: AbortSignal): Promise<Placed[]> {
  const got = await Promise.all(
      fates.map(async (x): Promise<Placed> => {
        if (x.to === "set") return { ...x, by: "you" };
        if (x.to !== "ask") return x;
        const usual: Placed = x.or ? { s: x.s, to: "set", f: x.or, by: "you" } : { s: x.s, to: "say" };
        /* A connected app does its own thinking, and mustn't be asked. */ if (!mind.odds && !mind.name) return usual;
        try {
          const list = x.list.slice(0, 8),
            r = await whichFor(ask, made, list.map(lineFor), x.s.raw, mind, signal),
            i = r.each.reduce((b, v, j, a) => (v > a[b] ? j : b), 0);
          /* Twelve shelves on something that has seven at the most: it was about something else. */ if (r.each[i] >= SURE && holds(list[i], x.s)) return { s: x.s, to: "set", f: list[i], by: "model" };
          return { s: x.s, to: r.story >= IDLE ? "drop" : "say" };
        } catch (e) {
          if (signal?.aborted) throw e;
          return usual;
        }
      }),
    ),
    /* Two numbers can't both be for one setting. The one the words settle keeps it. */ held = new Set(got.flatMap((x) => (x.to === "set" && x.by === "you" ? [x.f.id] : [])));
  return got.map((x) => {
    if (x.to !== "set" || x.by === "you") return x;
    if (held.has(x.f.id)) return { s: x.s, to: "say" };
    held.add(x.f.id);
    return x;
  });
}
