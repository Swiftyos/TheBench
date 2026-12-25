// Whether a number of theirs can be seen in the design that came out: "18 mm ply" in a board that's 18 mm thick, "4 legs" in four legs, "12 V" in the name of a motor. One that can't be seen, and that nothing used, is said out loud.
import { mustOf } from "./brief";
import { plainly, type Said, said, single } from "./meant";
import type { Made, Measure, Must, Plan } from "./plan";
import { isChange, SEATS } from "./where";

/** Near enough to be the same size. */
const near = (v: number, want: number, by = 0.03) => Math.abs(v - want) <= Math.max(0.3, want * by),
  words = (t: string) =>
    t
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter(Boolean)
      .map(single);
/** The sizes in "900 × 450 × 18 mm" and "⌀25 × 440 mm", in millimetres. */
const sizesIn = (t: string): number[] => (/\b(?:mm|⌀)|⌀/.test(t) ? [...t.replace(/(\d),(\d{3})/g, "$1$2").matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0])) : []);
/** Pieces that a word they used could name, and how many there are. "Leg" and "Leg 2" are both legs. */
function named(made: Made, noun: string) {
  const n = single(noun),
    /* A gearmotor is a motor. */ is = (w: string) => w === n || (n.length > 3 && w.endsWith(n)),
    /* A "motor driver" is no motor, unless nothing else here has the word. */ any = n ? made.m.items.filter((i) => words(i.name.split(",")[0]).some(is)) : [],
    main = any.filter((i) => is(words(i.name.split(/,| (?:with|for|of|on|in) /)[0]).at(-1) ?? "")),
    list = main.length ? main : any;
  return { list, count: list.reduce((t, i) => t + (i.count ?? 1), 0) };
}
/** Is this number there to be seen in one of its pieces? */
export function seen(s: Said, made: Made): boolean {
  const { items } = made.m;
  if (s.dim === "count") {
    /* "12 V", "M8" and "AA" are in what the part is called. */ const unit = s.noun.toLowerCase(),
      called = unit === "paper" ? `a${s.value}` : unit === "bolt" ? `m${s.value}` : /^(?:v|volts?|a|amps?|rpm|lumens?)$/.test(unit) ? `${s.value}${unit[0]}` : "";
    if (called)
      return items.some((i) =>
        ` ${i.name} ${i.size ?? ""} ${i.note ?? ""}`
          .toLowerCase()
          .replace(/(\d) (?=[a-z])/g, "$1")
          .includes(called),
      );
    /* Three compartments are made by two dividers. */ if (/^(?:compartment|section|cell|cubby|partition)$/.test(s.of)) return named(made, "divider").count === s.value - 1 || named(made, s.of).count === s.value;
    return !!s.of && named(made, s.of).count === s.value;
  }
  if (s.dim !== "length") return false;
  /* A "2 x 4" is sold as anything from 38 to 50 mm thick. */ if (s.role === "stuff" && s.of === "timber") return items.some((i) => !i.own && sizesIn(i.size ?? "").some((v) => v >= s.value * 0.95 && v <= s.value * 1.32));
  if (s.role === "stuff") return items.some((i) => !i.own && (sizesIn(i.size ?? "").some((v, k, l) => near(v, s.value) && (l.length < 3 || v === Math.min(...l) || k === l.length - 1)) || near(Number(i.name.match(/(\d+(?:\.\d+)?) ?mm\b/)?.[1] ?? 0), s.value)));
  if (s.role === "part" && s.of && s.dirs[0] !== "apart") return named(made, s.of).list.some((i) => sizesIn(i.size ?? "").some((v) => near(v, s.value)));
  return false;
}
/** Is this number anywhere in what the design was worked out from, in some unit or other? */
export function carried(x: unknown, s: Said): boolean {
  const v = s.value,
    by = s.dim === "mass" ? [v, v * 1000] : s.dim === "time" ? [v, v / 60, v / 1440, v * 60, v / 10080, v / 43200, v / 525600] : s.dim === "length" ? [v, v / 10, v / 1000] : [v],
    look = (y: unknown): boolean => (typeof y === "number" ? by.some((w) => w > 0 && Math.abs(y - w) < 0.005 * w) : Array.isArray(y) ? y.some(look) : !!y && typeof y === "object" && Object.values(y).some(look));
  return look(x);
}
/** The numbers written into a drawing by whoever drew it. */
export const figuresIn = (prog: string): number[] => [...prog.replace(/\/\/[^\n]*/g, " ").matchAll(/(?<![\w.#])\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));

const AXES = { wide: "wide", deep: "long", tall: "tall" } as const;
/** Which of its measured sizes a number could be about, likeliest first. */
function axes(s: Said): ("wide" | "long" | "tall")[] {
  const out = s.dirs.flatMap((d) => (d === "square" ? (["wide", "long"] as const) : d === "wide" || d === "deep" || d === "tall" ? [AXES[d]] : d === "thick" || d === "apart" ? [] : (["wide", "long", "tall"] as const)));
  return s.dirs.length ? [...new Set(out)] : ["tall", "wide", "long"];
}
/** What becomes of a number on something that has been drawn already: held to it, there to be seen, or neither. */
export type Shown = { s: Said; to: "must"; m: Must } | { s: Said; to: "fine" } | { s: Said; to: "say" };
export function shownIn(list: Said[], made: Made, ms: Measure[], o: { /** Numbers that whoever drew it has used. */ heard?: string[] /** What it has to carry, kg. */; bears?: number /** What it is. */; thing?: string } = {}): Shown[] {
  const heard = o.heard ?? [],
    at = (id: string) => ms.find((m) => m.id === id),
    taken = new Set<string>(),
    held = (s: Said, id: string, op = s.op): Shown => {
      const m = at(id)!;
      taken.add(id);
      return { s, to: "must", m: mustOf({ ...s, op }, { id, label: m.label, says: m.label.toLowerCase(), unit: m.unit, measure: m }) };
    };
  /* The ones that say which way they go are first to choose. */ const done = new Map<Said, Shown>();
  for (const s of [...list].sort((x, y) => (x.dirs.length || 9) - (y.dirs.length || 9))) done.set(s, one(s));
  return list.map((s) => done.get(s)!);

  function one(s: Said): Shown {
    const fine: Shown = { s, to: "fine" },
      say: Shown = { s, to: heard.includes(s.raw) ? "fine" : "say" };
    if (s.role === "idle") return fine;
    if (s.dim === "money") return at("price") ? held(s, "price", s.op ?? "<=") : say;
    if (s.dim === "mass") {
      if (s.role === "own") return at("kg") ? held(s, "kg", "<=") : say;
      return o.bears !== undefined && o.bears >= s.value * 0.99 ? fine : say;
    }
    if (s.dim === "count" && s.role === "holds") {
      const seats = SEATS[/\btable\b|\bdesk\b/i.test(o.thing ?? "") ? "furniture/table" : /\b(?:bench|sofa|settee|pew)\b/i.test(o.thing ?? "") ? "furniture/bench" : ""],
        long = Math.max(at("wide")?.value ?? 0, at("long")?.value ?? 0);
      if (seats && long >= Math.ceil(s.value / seats.sides) * seats.each) return fine;
    }
    if (s.dim === "length" && (s.role === "size" || s.role === "room") && s.dirs[0] !== "thick") {
      const can = axes(s).filter((id) => at(id) && !taken.has(id)),
        meets = (id: string) => (s.role === "room" && s.op === "<=" && !s.fills ? at(id)!.value <= s.value * 1.005 : near(at(id)!.value, s.value, 0.08) || (s.op === "<=" && at(id)!.value <= s.value && at(id)!.value > s.value / 2) || (s.op === ">=" && at(id)!.value >= s.value && at(id)!.value < s.value * 2)),
        met = can.find(meets);
      if (met) return held(s, met);
      /* Twice or half of what it is: it was about something else, such as how long the books are. */ const close = s.dirs.length ? can.find((id) => at(id)!.value < s.value * 2 && at(id)!.value > s.value / 2) : undefined;
      return close ? held(s, close) : say;
    }
    if (s.dim === "length" && s.role === "over") {
      const id = axes(s).find((x) => at(x) && at(x)!.value >= s.value);
      return id && s.dirs.length ? fine : say;
    }
    if (s.dim === "length" && s.role === "open" && !s.of && !s.goes) {
      const id = axes(s).find((x) => at(x) && !taken.has(x) && near(at(x)!.value, s.value, 0.08));
      if (id) return held(s, id);
    }
    /* A blind for a window 120 wide is about as wide as that. */ if (s.dim === "length" && s.role === "theirs" && s.dirs.length && axes(s).some((x) => at(x) && near(at(x)!.value, s.value, 0.1))) return fine;
    return seen(s, made) ? fine : say;
  }
}

let last: { key: string; list: Said[] } | null = null;
/** Every number in the words a design came from, in millimetres where that's what they are. */
export function numbersOf(p: Pick<Plan, "ask" | "name" | "made" | "mix">, size?: { wide: number; deep: number; tall: number }): Said[] {
  const key = `${p.ask}|${p.name}|${size ? Object.values(size).map(Math.round).join() : ""}`;
  if (last?.key !== key) last = { key, list: plainly(p.ask, said(p.ask, [p.name, p.made?.thing ?? "", p.mix?.thing ?? ""]), size).list };
  return last.list;
}
/** The numbers nobody could place that still can't be seen in the design, with what they seem to be about. */
export function unplaced(p: Plan, made: Made): { raw: string; s?: Said }[] {
  if (!p.brief.loose.length) return [];
  const box = made.hi.map((v, i) => v - made.lo[i]),
    all = numbersOf(p, { deep: box[0], wide: box[1], tall: box[2] });
  return p.brief.loose.flatMap((raw) => {
    const same = all.filter((x) => x.raw === raw),
      /* An older design may have kept more or fewer of the words. */ one = all.filter((x) => x.bit === raw),
      s = same.length ? same : one.length ? one : all.filter((x) => x.raw.length > 1 && (x.raw.includes(raw) || raw.includes(x.raw)));
    /* One from a change isn't in their first words. */ const l = s.length ? s : said(raw, [], isChange(raw, p.ask));
    if (l.length && l.every((x) => x.role === "idle" || seen(x, made))) return [];
    return [{ raw, ...(l[0] ? { s: l[0] } : {}) }];
  });
}
/** What the card says about one of those. */
export function looseSays(s?: Said): string {
  const what =
    s?.goes === "yes"
      ? "The Bench doesn't work out how far or how fast this goes"
      : s?.role === "stuff"
        ? "Nothing here can be set to that thickness"
        : s?.of === "folded"
          ? "The Bench can't set how big this is when it's folded up"
          : s?.role === "hour"
            ? "The Bench can't set a time of day on this"
            : s?.role === "size" || s?.role === "room"
              ? "It couldn't be made to that size"
              : s?.dim === "mass" && s.role === "holds"
                ? "The Bench doesn't work out how much weight this one takes"
                : "The Bench couldn't tell what to do with that";
  return `${what}, so nothing here goes by it. Say what it's about, or that it doesn't matter.`;
}
