// What the menders of moving, warm and wired things share: a change to how it's put together as something to try, a setting turned a little, and a part left off.
import type { Extra } from "../../machine/blocks/interview";
import { KINDS } from "../../machine/blocks/kit";
import { type Adjust, withAdjust } from "../../machine/adjust";
import type { Kernel } from "../../geometry";
import type { Item } from "../../machine/model";
import { shapeOf } from "../../machine/solid";
import { spent } from "../fixes";
import { hasPart, type Knob, knobs, type Made, partName, partsFor, type Plan, turn, withPart } from "../plan";

export const adjusted = (p: Plan, ...x: Adjust[]): Plan => ({ ...p, adjust: withAdjust(p.adjust, ...x) });
/** What people call it: "left lid", not "Left lid, 2 mm aluminium". */
export const called = (i: Pick<Item, "name">) => i.name.split(",")[0].replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
export const list = (l: string[]) => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);

/** A setting turned to another mark, and what to call the change. */
export type Turned = { knob: Knob; to: number; plan: Plan; says: string; share: number };
const WORD: Record<string, string> = { Width: "wide", Depth: "deep", Length: "long", Height: "tall" };
/** What a setting is a setting of, in a sentence: "the body", or "it" for the whole thing. */
const ofWhat = (k: Knob) => (/^(whole thing|size)$/i.test(k.of) || !k.key.includes(".") ? "it" : `the ${k.of.split(",")[0].toLowerCase()}`);
/** "the wheel size", "the body's shape". */
const named = (k: Knob) => (ofWhat(k) === "it" || k.name.toLowerCase().startsWith(ofWhat(k).slice(4).replace(/s$/, "")) ? `the ${k.name.toLowerCase()}` : `${ofWhat(k)}${ofWhat(k).endsWith("s") ? "'" : "'s"} ${k.name.toLowerCase()}`);
/** Settings that are sizes, or anything else with numbers, that nobody has locked. */
export const numbersOf = (p: Plan, which: RegExp): Knob[] => knobs(p).filter((k) => "min" in k && !k.locked && which.test(k.key));
/** One setting, as near to `to` as its marks allow. Nothing if it can't move. */
export function turned(p: Plan, k: Knob, to: number): Turned | undefined {
  if (!("min" in k)) return undefined;
  const now = Number(k.now),
    v = Math.min(k.max, Math.max(k.min, k.min + Math.round((to - k.min) / k.step) * k.step)),
    at = Math.round(v * 1000) / 1000;
  if (Math.abs(at - now) < k.step / 2) return undefined;
  const mm = `${at.toLocaleString("en-GB")}${k.unit ? ` ${k.unit}` : ""}`,
    word = WORD[k.name];
  return { knob: k, to: at, plan: turn(p, { [k.key]: at }), says: word ? `Make ${ofWhat(k)} ${mm} ${word}` : `Set ${named(k)} to ${mm}`, share: at / (now || 1) };
}
/** How big a change of size looks: "it's 30 mm wider". */
export function differs(t: Turned): string {
  const far = Math.abs(t.to - Number(t.knob.now)),
    unit = ("unit" in t.knob && t.knob.unit) || "",
    more = t.to > Number(t.knob.now),
    word = { Width: ["wider", "narrower"], Depth: ["deeper", "shallower"], Length: ["longer", "shorter"], Height: ["taller", "lower"] }[t.knob.name];
  return word ? `it's ${Math.round(far * 10) / 10} ${unit} ${word[more ? 0 : 1]}` : `the ${t.knob.name.toLowerCase()} is ${t.to}${unit ? ` ${unit}` : ""}, not ${t.knob.now}`;
}
/** What a part is, not what it does: "camera", not "sees people". */
const noun = (p: Plan, x: Extra) => (KINDS[x]?.name ?? partName(p, x).replace(/^an? /, "")).replace(/^[A-Z](?=[a-z])/, (l) => l.toLowerCase());
/** The same thing without one of the parts somebody asked for, one at a time. That's giving something up, so it's only ever offered. */
export function without(p: Plan): { plan: Plan; part: Extra; says: string; less: string }[] {
  return partsFor(p)
    .filter((x) => hasPart(p, x))
    .map((x) => ({ plan: withPart(p, x, false), part: x, says: `Leave out the ${noun(p, x)}`, less: `it has no ${noun(p, x)}` }));
}
/** Each setting that somebody changed, taken back only as far as it has to be for `works` to say yes. They asked for it, so it's only ever offered, and that goes for one they've locked too: it's theirs to change, and this says what to. Tries with the same key are the same offer, a little further each time: `marks` says how much of the change to leave. */
export function* takenBack(p: Plan, works: (p: Plan) => boolean, marks = [0.75, 0.5, 0.25]): Generator<{ plan: Plan; key: string; says: string; less: string }> {
  const now = knobs(p);
  for (const key of Object.keys(p.tune)) {
    const plain: Plan = { ...p, tune: Object.fromEntries(Object.entries(p.tune).filter(([k]) => k !== key)) },
      a = now.find((k) => k.key === key),
      b = knobs(plain).find((k) => k.key === key);
    if (!a || !b || a.now === b.now) continue;
    const word = (k: Knob) => ("pick" in k ? k.pick[String(k.now)] : "yes" in k ? (k.now ? "on" : "off") : `${k.now}${k.unit ? ` ${k.unit}` : ""}`),
      name = named(b),
      far = "min" in a ? marks.flatMap((s) => turned(p, a, Number(b.now) + (Number(a.now) - Number(b.now)) * s) ?? []) : [],
      near = far.find((t) => t.to !== b.now && works(t.plan));
    // The nearest first. All the way back is for when that upsets something else.
    if (near) {
      const to = `${near.to}${"unit" in b && b.unit ? ` ${b.unit}` : ""}`;
      yield { plan: near.plan, key, says: `Set ${name} to ${to}`, less: `${name} is ${to}, not ${word(a)}` };
    }
    if (works(plain)) yield { plan: plain, key, says: `Set ${name} back to ${word(b)}`, less: `${name} is ${word(b)}, not ${word(a)}` };
  }
}
/** How much stuff a part has, mm³. */
export function volumeOf(kernel: Kernel, i: Item): number {
  const { positions: p, triangles: t } = shapeOf(kernel, i.bits[0].s);
  let v = 0;
  for (let k = 0; k < t.length; k += 3) {
    const [a, b, c] = [t[k] * 3, t[k + 1] * 3, t[k + 2] * 3];
    v += (p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c])) / 6;
  }
  return Math.abs(v);
}
/** When whoever pressed the button has waited long enough for all of it, whoever is still looking. */
let until = Number.POSITIVE_INFINITY;
export const waitTill = (t: number): number => {
  const was = until;
  until = t;
  return was;
};
export const tooLate = () => Date.now() > until;
/** Says when it's been long enough: after `wall` ms, though never before `least` goes, so a busy computer finds the same as a quiet one. */
export function patience(wall: number, least: number): () => boolean {
  const t0 = Date.now();
  let goes = 0;
  return () => tooLate() || spent(t0, wall, goes++, least);
}
/** Tries to build it, and says nothing if it can't be. */
export const made = (go: () => Made): Made | undefined => {
  try {
    return go();
  } catch {
    return undefined;
  }
};
