// What gets saved and shared: the words, what was settled, and every number that isn't the usual one. Everything else is worked out again from this.
import type { Kernel } from "../geometry";
import { FAMILIES } from "../machine";
import { compose, construct, type Answers } from "../machine/blocks/compose";
import { EXTRAS, heard, SORTS, type Extra, type Sort, type SortId } from "../machine/blocks/interview";
import { KINDS, Kit, type Decision } from "../machine/blocks/kit";
import { givenIn, settle, type Given, type Set, type Slot, type Value } from "../machine/family";
import { assemble, cost, type Built, type Fact } from "../machine/model";
import type { Prints } from "../machine/inside";
import { repaint } from "../machine/paint";
import type { Adjust } from "../machine/adjust";
import type { Reshape } from "../machine/reshape";
import { isWorked, worked, type Kept } from "../core/kept";
import type { Engine } from "../sim/engine";
import { thingOf } from "../things";
import { SCRATCH, scratch } from "../things/any/family";
import type { MixIdea } from "../things/any/mix-idea";
import { MIXTURE, mixture } from "../things/any/mix-idea";
import type { Idea } from "../things/any/way";
import type { Shop } from "../materials/shop";

/** Something the person's own words ask for, as a number the bench can check. */
export type Must = { id: string; /** What is measured, in words. */ label: string; op: ">=" | "<=" | "~"; value: number; unit: string; /** The words it came from. */ words: string; /** Came from "bigger" or "smaller". The next one replaces it. */ size?: true; /** The setting it came from. It changes when that does. */ slot?: string; /** What else measures it, where a design hasn't the first. */ of?: string[]; /** What tells whether it's met, when that isn't what's measured under the same name: a bench is as "long" as it measures wide, and a pole's length is only what it was "set" to. */ by?: "wide" | "long" | "tall" | "set" };
export type Goal = { id: string; label: string; better: "less" | "more"; because?: string };
export type Entry = Decision & { who: "you" | "model" | "bench" };
export type Brief = { musts: Must[]; goals: Goal[]; /** Numbers or wishes the bench can't measure. Said out loud, never dropped. */ loose: string[]; /** How old the children are that it's for, youngest first, once somebody has said. */ ages?: number[]; /** It doesn't do the main thing they asked for, going by the kind and the parts it had when that was judged. Another kind, or a part more, and it's an open question again. */ undone?: { way: string; extras: Extra[] } };
export type Plan = {
  v: 1; ask: string; name: string; blurb: string; sort: SortId; way: string; extras: Extra[]; like?: string; /** How the real thing does its job, in the model's words. */ works: string;
  tune: Record<string, Value>; /** Knobs the person set or named. Nothing may change these but the person. */ locked: string[]; look: Answers["look"]; /** Printed parts made stronger than they were drawn, by the kind of part: walls, and how full. */ prints?: Prints; /** Holes and pockets cut into its parts to put a fault right. */ reshape?: Reshape[]; /** Changes to its motors, joints, places and wiring to put a fault right. */ adjust?: Adjust[]; /** What's been said about a design that isn't one of the ready-made kinds. The way is `SCRATCH` then, and everything else follows from this. */ made?: Idea; /** What goes in, for something made by mixing. The way is `MIXTURE` then. */ mix?: MixIdea; /** Their workshop as it was when this design was made. */ shop?: Shop; /** The jobs it has to do, the tools it was made for, and all that was worked out from those. The way is `WORKED` then. */ core?: Kept; brief: Brief; log: Entry[]; /** Which model made the choices. */ by?: string;
};
export type Knob = Slot & { key: string; of: string; now: Value; locked: boolean; /** The kind of block it belongs to, or the family. */ kind?: string };
/** Aircraft have their own rules; everything else is put together from blocks. */
export const FLIES: Record<string, string> = { drone: "drone", plane: "plane", jet: "jet", "tilt wing": "vtol", helicopter: "heli", jetpack: "jetpack", rocket: "rocket", "space rocket": "launcher", aircraft: "craft" };
/** So does the full-size arm. The small one is put together from blocks. */
export const LIFTS: Record<string, string> = { "work arm": "cobot" };
/** Enough of a plan to say what kind of thing it is. */
type Which = Pick<Plan, "sort" | "way" | "made" | "mix" | "core">;
/** A design of its own, not one of the ready-made kinds. */
export const fromScratch = (p: Which): boolean => p.sort === "thing" && p.way === SCRATCH && !!p.made;
/** Made by mixing: food, soap, a potting mix. */
export const isMixed = (p: Which): boolean => p.sort === "thing" && p.way === MIXTURE && !!p.mix;
/** Whether this Bench has ever heard of that way of building it. */
export const known = (p: Which) => Object.hasOwn((SORTS[p.sort] as Sort | undefined)?.ways ?? {}, p.way) || fromScratch(p) || isMixed(p) || isWorked(p);
export const familyOf = (p: Which) => (p.sort === "aircraft" ? FAMILIES[FLIES[p.way] ?? "drone"] : fromScratch(p) ? scratch(p.made!) : isMixed(p) ? mixture(p.mix!) : isWorked(p) ? worked(p.core) : p.sort === "thing" ? thingOf(p.way) : p.sort === "arm" && Object.hasOwn(LIFTS, p.way) ? FAMILIES[LIFTS[p.way]] : undefined);
/** The family of a machine whose parts are settings too. An everyday thing has no parts to fit. */
const fitted = (p: Pick<Plan, "sort" | "way">) => (p.sort === "thing" ? undefined : familyOf(p));
export const answersOf = (p: Plan): Answers => { const { minutes, load, ...tune } = p.tune; return { ask: p.ask, name: p.name, sort: p.sort, way: p.way, extras: p.extras, look: p.look, like: p.like, tune, ...(typeof minutes === "number" ? { minutes } : {}), ...(typeof load === "number" ? { load } : {}) }; };
export const setOf = (p: Plan): Set => { const f = familyOf(p)!, has = (id: string) => f.slots.some((s) => s.id === id); return settle(f, { ...(has("camera") ? { camera: p.extras.includes("camera") } : has("carry") && p.extras.includes("camera") ? { carry: "camera" } : {}), ...Object.fromEntries((["lights", "ai"] as const).filter(has).map((x) => [x, p.extras.includes(x)])), ...(has("gps") && p.extras.includes("gps") ? { gps: true } : {}), ...p.tune }); };
/** On an aircraft or a full-size arm these are parts and settings at once. */
const FITTED: Extra[] = ["camera", "gps", "lights", "ai"];
/** The parts this very way of building can have. There's a place for a camera on a helicopter and none on a jet. */
export function partsFor(p: Pick<Plan, "sort" | "way">): Extra[] { const all = (SORTS[p.sort] as Sort | undefined)?.extras ?? [], f = fitted(p); return f ? all.filter((x) => f.slots.some((s) => s.id === x || (x === "camera" && s.id === "carry"))) : all; }
/** Whether it has that part now, which on those may be because that's the usual. */
export const hasPart = (p: Plan, x: Extra): boolean => { const f = FITTED.includes(x) ? fitted(p) : undefined; return f?.slots.some((s) => s.id === x) ? setOf(p)[x] === true : p.extras.includes(x); };
export const withPart = (p: Plan, x: Extra, on: boolean): Plan => (fitted(p)?.slots.some((s) => s.id === x) ? turn(p, { [x]: on }) : { ...p, extras: on ? [...new Set([...p.extras, x])] : p.extras.filter((y) => y !== x) });
/** Why this very body can't have that part, or nothing if it can. The kind of machine may have it and this one still not: line eyes have to stay a few millimetres off the floor, so nothing on legs can. Drawn once with no solids, it says for itself what it leaves out. */
export function whyNot(e: Engine, p: Plan, x: Extra): { name: string; why: string } | undefined {
  const name = KINDS[x]?.name ?? "That"; if (!partsFor(p).includes(x)) return { name, why: "This kind of thing has no place for it." }; if (familyOf(p) || hasPart(p, x)) return undefined; const out = (q: Plan) => new Kit(compose(answersOf(q)), e).why.filter((w) => w.pick === "Left out");
  try { const no = out(withPart(p, x, true)), was = no.length ? new Set(out(p).map((w) => w.what)) : undefined, fresh = no.find((w) => !was!.has(w.what)); return fresh && { name: fresh.what, why: fresh.because }; } catch { return { name, why: "It couldn't be drawn with that on it." }; }
}
/** Takes off what was asked for that this very body can't have, with the reason for each. */
export function bared(e: Engine, p: Plan, made: Made): { plan: Plan; lost: { name: string; why: string }[] } { const lost: { name: string; why: string }[] = []; if (made.kit?.why.some((w) => w.pick === "Left out")) for (const x of p.extras) { const bare = withPart(p, x, false), no = whyNot(e, bare, x); if (no) { p = bare; lost.push(no); } } return { plan: p, lost }; }
/** What a part is called, for saying it out loud. */
export const partName = (p: Pick<Plan, "sort"> & { way?: string }, x: Extra): string => (p.sort === "arm" && p.way === "work arm" && (x === "ai" || x === "camera") ? (x === "ai" ? "a computer that finds things by name in its pictures" : "a camera in its hand") : p.sort === "aircraft" && x === "ai" ? "a small computer and camera that name what they see" : EXTRAS[x]);
const MINUTES: Slot = { id: "minutes", name: "Running time", unit: "min", says: "minutes on one charge", min: 5, max: 1440, step: 5, usual: 60 }, LOAD: Slot = { id: "load", name: "Carries", unit: "kg", says: "kilograms it has to carry or lift", min: 0, max: 200, step: 0.05, usual: 0 };
/** Settled by the way it moves. Only a change of way may touch these. */
export const WAY = /^(legs\.(legs|bird)|wheels\.plan|head\.like|who)$/;
const allowed = (s: Slot, now: Set, given: Given = new Set<string>()): Slot => ("pick" in s && s.can ? { ...s, pick: Object.fromEntries(Object.entries(s.pick).filter(([id]) => s.can!(now, given).includes(id))) } : "min" in s && s.most ? { ...s, max: Math.max(s.min, Math.min(s.max, s.most(now, given))) } : s);
/** Every number and choice in a design, with what it is now. */
export function knobs(p: Plan): Knob[] {
  if (!known(p)) return [];
  const locked = (key: string) => p.locked.includes(key) || WAY.test(key), f = familyOf(p);
  if (f) { const now = setOf(p), given = givenIn(f, p.tune); return f.slots.map((s) => ({ ...allowed(s, now, given), key: s.id, of: f.name, now: now[s.id], locked: locked(s.id), kind: f.id })); }
  const o = compose(answersOf(p)), out: Knob[] = o.blocks.flatMap((b) => { const K = KINDS[b.kind], now = settle({ slots: K.slots }, b.set), here = { ...now, walks: o.blocks.some((x) => x.kind === "legs"), floats: o.blocks.some((x) => x.kind === "cushion") }; return K.slots.map((s) => ({ ...allowed(s, here), key: `${b.id}.${s.id}`, of: K.name, now: now[s.id], locked: locked(`${b.id}.${s.id}`), kind: b.kind })); });
  if (!o.plug) out.push({ ...MINUTES, key: "minutes", of: "Whole thing", now: o.minutes, locked: locked("minutes") }); if (o.load !== undefined) out.push({ ...LOAD, key: "load", of: "Whole thing", now: o.load, locked: locked("load") }); return out;
}
/** Named choices already worked out from their words and their parts: a block of keys lies flat, and a thermometer shows the temperature. What's on a screen is only asked when nothing gave it away: then the recipe has it saying "what it's doing", or the time when nobody mentioned a clock. A box with no screen has nothing to show. */
export function workedOut(p: Plan): string[] {
  const ks = knobs(p), screen = ks.some((k) => k.kind === "screen"); let bare = new Map<string, Value | undefined>(); try { bare = new Map(knobs({ ...p, ask: "", works: "", extras: [] }).map((k) => [k.key, k.now])); } catch { /* then nothing counts as worked out */ }
  const job = ks.find((k) => k.name === "Screen shows"), shows = (k: Knob) => k === job || (k.kind === "screen" && k.key.endsWith(".shows"));
  // The case and its screen each say what's shown. It's one question, so knowing one is knowing both.
  return ks.filter((k) => "pick" in k && (job && shows(k) ? !screen || (job.now !== "panel" && (job.now !== "clock" || heard(p.ask).includes("clock"))) : bare.has(k.key) && bare.get(k.key) !== k.now)).map((k) => k.key);
}
/** `trim` is what the screws left out of a rough build weigh and cost. */
export type Made = Built & { kit?: Kit; /** Why it came out as it did, where the whole of it was worked out from what it has to do. */ why?: { what: string; pick: string; because: string }[]; trim?: { kg: number; price: number; /** Kinds of printed block the full build adds. */ parts?: number }; /** What you'd pay for it in the shop, once that's known. */ pay?: (b: Built) => number | undefined };
/** Who knows what whole boards, lengths and cloth cost. `studio/pay.ts` does those sums for the workers and the tool server, and the page repeats what a worker said. With nobody to ask, material goes by weight. */
export const till: { price?: (kernel: Kernel, e: Engine, b: Built) => number | undefined } = {};
/** Some of it is cut from something a shop only sells whole, so its weight doesn't say what it costs. */
export const fromStock = ({ m }: Built) => !m.only && !(m.paper === "card" && m.mix) && (!!m.flats?.length || m.items.some((i) => !i.own && !/^(buy|knit|print|cook)$/.test(i.how)));
const priceOf = (b: Made) => (b.trim ? cost(b) + b.trim.price : b.pay ? b.pay(b) : cost(b));
/** `rough` leaves the screws out, for looking at many versions quickly, and counts them at this much. Anything that gets offered is built in full. */
export function build(kernel: Kernel, e: Engine, p: Plan, rough?: { kg: number; price: number }): Made {
  // A design from a newer Bench, or a damaged one, may go about it in a way this one has never heard of. Building something else in its place would be a lie.
  if (!known(p)) throw new Error(`This Bench doesn't know how to build "${p.way}". ${p.sort in SORTS ? `It can do ${Object.keys(SORTS[p.sort].ways).slice(0, 12).join(", ")}.` : ""}`.trim());
  const priced = (b: Made): Made => Object.assign(b, rough ? { trim: rough } : { pay: (x: Built) => (till.price && fromStock(x) ? till.price(kernel, e, x) : cost(x)) }), f = familyOf(p); if (f) { const m = f.build(setOf(p), p.look, e, kernel, p.shop); m.name = p.name; if (f.only) m.only = f.only; if (p.prints) m.prints = p.prints; if (p.reshape) m.reshape = p.reshape; if (p.adjust) m.adjust = p.adjust; const b = priced(repaint(assemble(kernel, e, m), p.look.parts)); return f.whys ? Object.assign(b, { why: f.whys(setOf(p), e) }) : b; } return priced(repaint(construct(kernel, e, { ...compose(answersOf(p)), prints: p.prints, reshape: p.reshape, adjust: p.adjust }, 6, !!rough), p.look.parts)); }
/** What its screws weigh and cost, and how much more whole boards are than what's used of them. Nothing if there's neither. */
export function trimOf(kernel: Kernel, e: Engine, p: Plan, full: Made): Made["trim"] { if (full.trim) return full.trim; const more = (priceOf(full) ?? cost(full)) - cost(full); if (!full.m.fasten) return fromStock(full) ? { kg: 0, price: more } : undefined; const b = build(kernel, e, p, { kg: 0, price: 0 }); return { kg: Math.max(0, full.kg - b.kg), price: Math.max(0, cost(full) - cost(b)) + more, parts: makes(full) - makes(b) }; }
/** How many different parts there are to make. */
const makes = (b: Made) => new Set(b.m.items.filter((i) => i.how !== "buy" && !i.own).map((i) => i.type)).size;
export function turn(p: Plan, set: Record<string, Value>): Plan {
  const tune = { ...p.tune, ...set }; if (!fitted(p)) return { ...p, tune };
  // Kept in the list of parts alone, so the list and the settings can't disagree. GPS is fitted unless somebody says no, so only the no is a setting.
  let extras = p.extras; for (const x of FITTED) if (typeof set[x] === "boolean" && fitted(p)?.slots.some((s) => s.id === x)) { extras = set[x] ? [...new Set([...extras, x])] : extras.filter((y) => y !== x); if (set[x] || x !== "gps") delete tune[x]; } const next = { ...p, extras, tune }, holds = familyOf(p)?.holds; /* What it has to do and what it's held to are the same thing, so they always change together. */ return holds ? { ...next, brief: { ...p.brief, musts: holds(setOf(next), [...p.locked, ...Object.keys(set)], p.brief.musts) } } : next;
}

// ---- what can be measured without running it ----
export type Measure = Fact & { /** Words that point at this one. */ hint?: RegExp };
const HINTS: Record<string, RegExp> = {
  kg: /weigh|heav|light(er|weight)?\b/, price: /cost|budget|price|spend|cheap|afford|under [£$€]|quid|bucks/, tall: /tall|high|height/, wide: /wide|width|across/, long: /long|length|deep|depth/, minutes: /fl(y|ies|ying|ight)|battery|charge|runs?|last|minutes? (of|in)/, speed: /speed|fast|km|mph/, top: /top speed|flat out|as fast/, cruise: /cruis/, range: /range|far|away|distance/, span: /span|wing/, payload: /carr|payload|parcel|lift|deliver|drop/, load: /carr|payload|lift|hold|load|support|deliver/, height: /tall|high|height/, holds: /litre|liter|\bml\b|\bholds?\b|capacity|volume|room for/, serves: /people|serves?|portions?|guests?/,
};
/** Everything known about a design once it's built, with a word on which way is better. The price is what you'd pay in the shop, and it's left out while nobody has worked that out. */
export function measures(b: Made, price = priceOf(b)): Measure[] {
  const box = b.mine ?? b, s = box.hi.map((v, i) => v - box.lo[i]), own: Fact[] = [{ id: "kg", label: /* Its people and fuel are in the model, and what it weighs without them has a line of its own. */ b.m.facts.some((f) => f.id === "empty") ? "Weighs, loaded" : b.m.facts.some((f) => f.id === "mass") ? "Weighs empty" : "Weighs", value: b.kg + (b.trim?.kg ?? 0) - b.m.items.reduce((a, x, i) => a + (x.own ? b.bulk[i].kg : 0), 0), unit: "kg", better: "less" }, ...(price === undefined ? [] : [{ id: "price", label: "Parts cost", value: price, unit: "$", better: "less" } satisfies Fact]), { id: "long", label: "Length", value: s[0], unit: "mm" }, { id: "wide", label: "Width", value: s[1], unit: "mm" }, { id: "tall", label: "Height", value: s[2], unit: "mm" }, { id: "parts", label: "Different parts to make", value: makes(b) + (b.trim?.parts ?? 0), unit: "", better: "less" }];
  return [...b.m.facts, ...own.filter((x) => !b.m.facts.some((y) => y.id === x.id) && !(x.value === 0 && (x.id === "price" || x.id === "parts")))].map((x) => ({ ...x, hint: HINTS[x.id] }));
}
/** "as light as it can be", for saying what matters most. */
const WISHES: Record<string, string> = { kg: "as light as it can be", price: "as cheap as it can be", long: "as short as it can be", wide: "as narrow as it can be", tall: "as low as it can be", parts: "as few parts to make as it can have", minutes: "as long as it can run on one charge", speed: "as fast as it can go", top: "as fast as it can go flat out", cruise: "as fast as it can cruise", range: "as far as it can go", lift: "as much lift as it can have", thrust: "as much push as it can have", load: "as much as it can carry", payload: "as much as it can carry", watts: "as little power as it can use", stall: "as slow and gentle as it can fly" };
/** Labels are either something it does ("Stays under 10 °C for", "Holds") or the name of something ("Parts cost"), and the wish has to read right for both. */
const DOING = /^(?:stays|keeps|holds|runs|carries|lifts|leans|reaches|lasts|flies|takes|walks|uses|goes|covers|gives|stands|throws|sees|drives|cruises|climbs|warms|cools|glides|swims|rolls|floats|copes)\b/;
export function wish(m: { id: string; label: string; better?: "less" | "more" }): string {
  const known = WISHES[m.id]; if (known) return known; const t = m.label.charAt(0).toLowerCase() + m.label.slice(1), more = (m.better ?? "more") === "more", does = DOING.exec(t)?.[0]; if (!does) return / (?:works|runs|sits|gets|bends|is) at$/.test(t) ? `${t.replace(/ at$/, "")} as ${more ? "much" : "little"} as it can` : `${more ? "more" : "less"} ${t}`;
  if (/ for$/.test(t)) return `${t} as ${more ? "long" : "short a time"} as it can`; if (/ at$/.test(t)) return `${t.slice(0, -3)} as ${more ? "fast" : "slowly"} as it can`; const rest = t.slice(does.length); return `${does} as ${more ? (/^(?:leans|reaches|goes|flies|glides|sees)$/.test(does) ? "far" : "much") : "little"} as it can${rest}`;
}
export const wayWords = (p: Which) => (fromScratch(p) ? p.made!.thing : isMixed(p) ? p.mix!.thing : isWorked(p) ? p.core.thing : (SORTS[p.sort].ways as Record<string, string>)[p.way] ?? p.way);
export const say = (v: number, unit: string): string => { if (unit === "g" && Math.abs(v) >= 2000) return say(v / 1000, "kg"); const a = Math.abs(v), n = a >= 100 ? Math.round(v).toLocaleString("en-GB") : a >= 10 ? String(Math.round(v * 10) / 10) : String(Math.round(v * 100) / 100); return unit === "$" ? `$${n}` : unit === "%" || unit === "°" || unit === "×" ? n + unit : unit ? `${n} ${unit}` : n; };
