// Turns a design's own settings until what's wrong is right: one at a time, then several together, always the smallest change that's enough.
import type { Value } from "../../machine/family";
import { strong } from "../checks";
import { wanted } from "../fixes";
import { free } from "../improve";
import { knobs, measures, partName, turn, WAY, type Knob, type Measure, type Must, type Plan } from "../plan";
import { drawn, may } from "../style";
import { resized } from "../talk";
import { badness, gauge, type Gauge, type Seen } from "./gauge";
import { along, empty, further, hunt, isNum, type Num, pain, purse, snap, turned, type Purse } from "./hunt";
import type { Case, Issue, Mender, Remedy } from "./kinds";
import { sound, swaps, toll } from "./toll";

/** What it looks like, and settings that are about which parts it's bought with. */
const NEVER = /^(look|color)|(^|\.)limit$|^(eye|sense|kit)$|\.(shows|job|tint|hold|tool|eye|sockets|melts)$/;
/** A number about somebody's own things or about who it's for: how wide their phone is, their shoe size, how heavy the rider. Turning one of these mends nothing. */
const THEIRS = /\b(the thing|what it holds|shoe|ring size|lens|rider|heaviest|the most|how heavy|where it stands|your|has to hold|mattress|the paper|camera weighs|wall is|fingers go round|wearer|driver's|what it carries|it can print|measure your|the glass|folded shirt|blind width|door thickness|cuts, width|how deep it cuts)\b/i;
/** Some extras are called by what they do: "sees people", not "camera". */
const DOES = /^(sees|runs|makes|hears|weighs|notices|opens|knows|measures|remembers|feels|pumps|winds|sweeps)\b/;
const SIZE = /^(mm|cm|m|°|%)?$/;
export const touchable = (k: Knob) => !WAY.test(k.key) && !NEVER.test(k.key) && !("yes" in k);
/** What somebody gave, or a number that says what it's for: how much it carries, how many, how long it runs. No fix turns one of these without asking. */
export const isGiven = (k: Knob, spare: Set<string>) => k.locked || (isNum(k) && !spare.has(k.key) && (THEIRS.test(`${k.name}. ${k.says}`) || !SIZE.test(k.unit ?? "") || !k.unit));

const last = (key: string) => key.split(".").pop()!;
/** What it measures for something they gave a number for, the way the card reads it. */
export const reads = (p: Plan, ms: Measure[], m: Must): number | undefined => ms.find((x) => x.id === m.id)?.value ?? ms.find((x) => x.id === last(m.id))?.value ?? (typeof p.tune[m.id] === "number" ? (p.tune[m.id] as number) : undefined);
/** Settings that are about the very thing they gave a number for, and what to turn each to: "holds 10 kg" is how much it's made to hold, or how much each of its four hooks is. Making it for what was asked isn't giving anything up. */
export function mirrors(i: Issue, c: Case, was: Measure[]): { m: Must; k: Num; to: number }[] {
  const m = c.plan.brief.musts.find((x) => `ask-${x.id}` === i.id),
    is = m && reads(c.plan, was, m);
  if (!m || !is) return [];
  return knobs(c.plan).flatMap((k) => {
    if (!isNum(k) || k.locked || (k.unit ?? "") !== m.unit) return [];
    const now = Number(k.now),
      it = Math.abs(now - is) <= Math.abs(is) * 0.02;
    // More kilograms carried, or more minutes, is more of what they want. Fewer kilograms may be its load as well as its weight.
    if (!it && (m.op !== ">=" || SIZE.test(m.unit))) return [];
    // Onto a step that's enough, not just short of it.
    const want = it ? m.value : (now * m.value) / is,
      near = snap(k, want);
    return [{ m, k, to: m.op === ">=" && near < want - 1e-9 ? snap(k, near + k.step) : m.op === "<=" && near > want + 1e-9 ? snap(k, near - k.step) : near }];
  });
}

/** One issue being worked on. What one mender found out, the next can carry on from. */
export type Bout = {
  g: Gauge;
  start: Seen;
  best: Seen;
  was: Measure[];
  own: boolean;
  /** Whether a setting may become this, for all that's known of how strong it has to be. */
  fits: (k: Knob, to: Value) => boolean;
  spare: Set<string>;
  /** Cures that turned out to cost something. */
  later: { r: Remedy; pain: number }[];
  told: Set<string>;
};
const bouts = new WeakMap<Case, Map<string, Bout>>();
export function boutOf(c: Case, i: Issue): Bout | undefined {
  const all = bouts.get(c) ?? new Map<string, Bout>(),
    had = all.get(i.key);
  bouts.set(c, all);
  if (had) return had;
  const g = gauge(c, i),
    s = g(c.plan);
  if (!s) return undefined;
  const start = { ...s, over: s.over > 0 ? s.over : Math.max(i.bad, 1e-3), rest: 0 },
    b: Bout = { g, start, best: start, was: measures(c.made), own: drawn(c.plan, knobs(c.plan)), fits: strong(c.e, c.made, false).some((x) => x.id.startsWith("strength-")) ? () => true : sound, spare: new Set(free(c.plan).map((k) => k.key)), later: [], told: new Set() };
  all.set(i.key, b);
  return b;
}
export const remedyOf = (b: Bout, c: Case, s: Seen, more: Pick<Remedy, "looks" | "less"> = {}): Remedy => {
  const t = toll(c.plan, s.plan, b.was, s.ms, b.own);
  return { key: `set-${turned(c.plan, s.plan).map(({ k, to }) => `${k.key}=${to}`)}`, says: swaps(c.plan, s.plan), plan: s.plan, ...t, ...more };
};
/** Hands over the ones of this kind, least painful first, and keeps the rest for later. */
function* sorted(b: Bout, c: Case, cures: Seen[], level: 0 | 1): Generator<Remedy | null> {
  const fresh = cures.flatMap((s) => {
    const r = remedyOf(b, c, s);
    if (!r.says || b.told.has(r.key)) return [];
    b.told.add(r.key);
    return [{ r, pain: pain(b.was, s, turned(c.plan, s.plan).length) }];
  });
  b.later.push(...fresh.filter(({ r }) => r.less || (level === 0 && r.looks)));
  for (const { r } of fresh) if (!r.less && !(level === 0 && r.looks)) yield r;
  // Every one of them upset something? Then the best few again, a bit further on.
  for (const s of cures.slice(0, 3))
    for (const by of [0.25, 0.8]) {
      const t = further(b.g, c.plan, s, by),
        r = t && remedyOf(b, c, t);
      yield null;
      if (!r || b.told.has(r.key)) continue;
      b.told.add(r.key);
      if (r.less || (level === 0 && r.looks)) b.later.push({ r, pain: 1 });
      else yield r;
    }
}

export const settings: Mender = {
  id: "settings",
  // Everything the Bench can show as wrong turns on some size or other, so it has a go at all of it, after those who know that kind better. A design worked out from its jobs has nothing to turn.
  knows: (_, c) => !c.plan.core,
  *tries(i, c) {
    const b = boutOf(c, i);
    if (!b) return;
    const own = b.own,
      free_ = (k: Knob) => touchable(k) && !isGiven(k, b.spare),
      p: Purse = purse(9000, 40);
    // It's made for less than they asked: make it for that, and then put right whatever it takes.
    for (const { k, to } of mirrors(i, c, b.was)) {
      const s = b.g(turn(c.plan, { [k.key]: to }));
      p.goes++;
      yield null;
      if (!s) continue;
      if (s.over > 0) {
        const far = yield* along(b.g, b.start, k, p);
        if (far && badness(far) <= 1e-9 && Number(knobs(far.plan).find((x) => x.key === k.key)?.now) > Number(k.now) === to > Number(k.now)) yield* sorted(b, c, [far], 0);
        continue;
      }
      const all = badness(s) <= 1e-9 ? [s] : (yield* hunt(b.g, s, i, { knob: free_, pick: (q, to) => may(q, to, own) === "yes" && b.fits(q, to) }, b.was, p)).cures;
      yield* sorted(b, c, all, 0);
    }
    // What nobody sees, and the sizes of it.
    const one = yield* hunt(b.g, b.start, i, { knob: free_, pick: (k, to) => may(k, to, own) === "yes" && b.fits(k, to) }, b.was, p);
    if (badness(one.best) < badness(b.best)) b.best = one.best;
    yield* sorted(b, c, one.cures, 0);
    // Then what would look different.
    yield* seen(b);
    const bold: Seen[] = [],
      p2 = purse(7000, 24);
    const try_ = (plan: Plan) => {
      p2.goes++;
      const s = b.g(plan);
      if (s && badness(s) <= 1e-9) bold.push(s);
      else if (s && badness(s) < badness(b.best) - 1e-6) b.best = s;
    };
    for (const by of [1.15, 0.85, 1.3, 0.7, 1.6]) {
      const set = resized(
        knobs(c.plan).filter((k) => free_(k) && isNum(k)),
        by,
      );
      if (Object.keys(set).length > 1 && !empty(p2)) try_(turn(c.plan, set));
      yield null;
    }
    // A part it was given that nobody asked for can go.
    const asked = wanted(c.plan),
      p3 = purse(6000, 10),
      about = (x: Plan["extras"][number]) =>
        (
          partName(c.plan, x)
            .toLowerCase()
            .match(/[a-z]{4,}/g) ?? []
        ).filter((w) => i.name.toLowerCase().includes(w)).length;
    // The one it's about goes first: "No solar panel on this one" isn't put right by taking off its wheels.
    for (const x of [...c.plan.extras].sort((q, r) => about(r) - about(q))) {
      if (asked.includes(x) || empty(p3)) continue;
      const what = partName(c.plan, x).replace(/^an? /, ""),
        plan = { ...c.plan, extras: c.plan.extras.filter((y) => y !== x) },
        s = b.g(plan);
      p3.goes++;
      yield null;
      if (s && badness(s) <= 1e-9) yield { key: `no-${x}`, says: `Take off the ${DOES.test(what) ? "part that " : ""}${what}`, plan, looks: DOES.test(what) ? `nothing on it ${what}` : `no ${what}`, ...pick(toll(c.plan, plan, b.was, s.ms, own)) };
    }
    yield* sorted(b, c, bold, 1);
    const two = yield* hunt(b.g, b.best, i, { knob: (k) => free_(k) && "pick" in k, pick: (k, to) => may(k, to, own) === "last" && b.fits(k, to) }, b.was, p2, 2);
    if (badness(two.best) < badness(b.best)) b.best = two.best;
    yield* sorted(b, c, two.cures, 1);
    yield* seen(b);
  },
};
const pick = (t: Pick<Remedy, "looks" | "less">): Pick<Remedy, "less"> => (t.less ? { less: t.less } : {});
/** The ones kept for later that only change its looks. */
function* seen(b: Bout): Generator<Remedy> {
  const l = b.later.filter(({ r }) => !r.less).sort((x, y) => x.pain - y.pain);
  b.later = b.later.filter(({ r }) => r.less);
  for (const { r } of l) yield r;
}
