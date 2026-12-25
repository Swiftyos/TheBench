// What a change costs somebody: whether they'd see it, and whether they'd lose something they had.
import type { Value } from "../../machine/family";
import { type Mat, STUFF, type Stuff } from "../../machine/stuff";
import { OF } from "../../things/pieces";
import { knobs, say, type Knob, type Measure, type Plan } from "../plan";
import { may } from "../style";
import { turned } from "./hunt";
import type { Remedy } from "./kinds";

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const low = (t: string) => (/^[A-Z](?=[a-z ])/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
export const list = (l: string[]) => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
/** Two numbers of a kind, close together. Under a kilogram they're in grams, or "0.05 kg, not 0.05 kg" is all it says. */
export const instead = (a: number, b: number, unit: string) => {
  const [q, u] = unit === "kg" && Math.max(Math.abs(a), Math.abs(b)) < 1 ? [1000, "g"] : [1, unit],
    [x, y] = [a, b].map((v) => say(Number((v * q).toPrecision(3)), u));
  // Too close to tell apart that way, or too small to be anything but "0 mm", so with every figure there is.
  const none = [a, b].some((v, n) => v !== 0 && !/[1-9]/.test([x, y][n]));
  return x === y || none ? `${Number(a.toPrecision(3))}, not ${Number(b.toPrecision(3))}${unit ? ` ${unit}` : ""}` : `${x}, not ${y}`;
};
/** A setting's value as somebody would say it. */
export const shown = (k: Knob, v: Value) => ("pick" in k ? (k.pick[String(v)] ?? String(v)).split(/[:,(]|\. /)[0].trim() : typeof v === "number" ? say(v, (k as { unit?: string }).unit ?? "") : v ? "yes" : "no");
/** "Wall: 18 mm, not 12 mm" */
export const swap = (k: Knob, to: Value) => {
  const [a, b] = [shown(k, to), shown(k, k.now)],
    /* "Printed, not printed plastic" tells nobody anything, so then it's all of what each is called. */ alike = "pick" in k && (a.startsWith(b) || b.startsWith(a)),
    [x, y] = alike ? [to, k.now].map((v) => (k.pick[String(v)] ?? String(v)).replace(/\.$/, "")) : [a, b];
  return `${cap(k.name)}: ${x}, not ${y}`;
};
/** Every setting that was turned, in one line. */
export const swaps = (from: Plan, to: Plan) => cap(list(turned(from, to).map(({ k, to }, n) => (n ? low(swap(k, to)) : swap(k, to)))));

const stuff = (v: Value) => STUFF[(OF[String(v) as keyof typeof OF] ?? String(v)) as Mat] as Stuff | undefined;
/** Whether it can be made of this instead when nothing has worked out how strong it has to be. A drawing of a swing set stands up just as well made of paper, so there it may only be something about as strong and as stiff as it was. */
export const sound = (k: Knob, to: Value): boolean => {
  const [a, b] = [stuff(k.now), stuff(to)];
  return !("pick" in k) || !a || (!!b && b.ok >= a.ok * 0.8 && b.e >= a.e * 0.5);
};

const near = (a: number | undefined, b: number) => a !== undefined && Math.abs(a - b) <= Math.max(5, b * 0.04);
const SIZE: Record<string, string> = { long: "long", wide: "wide", tall: "tall" };
/** Whether they'd see it or lose by it. A tenth bigger is something you'd notice across a room. A sixth less of something good, or half as dear again, is a loss nobody should find out about afterwards. */
export function toll(from: Plan, to: Plan, was: Measure[], now: Measure[], own = false): Pick<Remedy, "looks" | "less"> {
  const at = (l: Measure[], id: string) => l.find((m) => m.id === id),
    /* Oak and pine are cut the same way, but nobody would call them the same to look at. */
    seen = (k: Knob, v: Value) => "pick" in k && (may(k, v, own) === "last" || (String(k.now) in STUFF && String(v) in STUFF)),
    looks = turned(from, to).flatMap(({ k, to: v }) => (seen(k, v) ? [low(swap(k, v))] : [])),
    less: string[] = [];
  // Something they set by hand, such as how wide it is, may not come out as another size because of what was turned.
  for (const k of knobs(from)) {
    if (!from.locked.includes(k.key) || typeof k.now !== "number" || (k as { unit?: string }).unit !== "mm") continue;
    const id = Object.keys(SIZE).find((x) => near(at(was, x)?.value, k.now as number)),
      b = id && at(now, id)?.value;
    if (b && !near(b, k.now)) less.push(`${low(k.name)} ${say(Math.round(b), "mm")}, not ${say(k.now, "mm")}`);
  }
  const size = Object.keys(SIZE)
    .flatMap((id) => {
      const [a, b] = [at(was, id)?.value, at(now, id)?.value];
      return a && b && Math.abs(b - a) > Math.max(5, a * 0.1) ? [{ id, a, b, by: Math.abs(b / a - 1) }] : [];
    })
    .sort((p, q) => q.by - p.by)[0];
  // A curtain's drop isn't one of its three sides, but a hand's breadth off that shows just as much.
  const big = turned(from, to).find(({ k, to: v }) => (k as { unit?: string }).unit === "mm" && typeof v === "number" && Math.abs(v - Number(k.now)) > Math.max(20, Number(k.now) * 0.1));
  if (!size && big) looks.push(low(swap(big.k, big.to).replace(":", "")));
  if (size) looks.push(`${say(Math.round(size.b), "mm")} ${SIZE[size.id]}, not ${say(Math.round(size.a), "mm")}`);
  for (const a of was) {
    const b = at(now, a.id);
    if (!b || a.id === "parts" || a.id === "motor") continue;
    if (a.better === "more" && b.value < a.value - Math.abs(a.value) * 0.13 - 1e-9) less.push(`${low(a.label)} ${instead(b.value, a.value, a.unit)}`);
    if (a.id === "price" && b.value - a.value > Math.max(10, a.value / 2)) less.push(`its parts cost ${say(b.value, "$")}, not ${say(a.value, "$")}`);
    if (a.id === "kg" && b.value - a.value > Math.max(1, a.value / 2)) less.push(`it weighs ${instead(b.value, a.value, "kg")}`);
  }
  return { ...(looks.length ? { looks: list(looks) } : {}), ...(less.length ? { less: list(less.slice(0, 2)) } : {}) };
}
