// One description of a machine that everything reads: the 3D view, the simulator, the checks, the drawings, the shopping list.
// Lengths are millimetres and angles degrees where a person would say so; the tape for the simulator is SI.
import { adjust, clearances, type Adjust } from "./adjust";
import { reshape, type Reshape } from "./reshape";
import type { Sees } from "./eyes";
import type { Wiring } from "./blocks/wires";
import type { Kernel, Shape } from "../geometry";
import { add, dot, EYE, euler, flip, mul, Tape, times, turned, type Engine, type Frame, type Grip, type Kind, type Mat as Turn, type Prop, type Vec } from "../sim/engine";
import type { Pin } from "../circuit";
import { fasten, type Slack } from "./fasten";
import type { Finding } from "../lab/finding";
import type { Bought, Mount } from "./shelf";
import type { Play, Sim } from "./play";
import type { Surface } from "./families/wings";
import { insideOf, plasticIn, reprint, pairOf, type Prints } from "./inside";
import { shapeOf, type Solid, type V2 } from "./solid";
import { STUFF, type Mat, type Process } from "./stuff";

export type Shine = "metal" | "wood" | "rubber" | "carbon" | "cloth" | "glass" | /** Glass you look straight through, at what's in the jar. */ "clear" | "glow" | "plain";
/** Lets light through: no shadow, no outline, drawn over what's behind it. */
export const seeThrough = (s?: Shine) => s === "glass" || s === "clear";
export type Bit = { s: Solid; c: string; /** The colour it was designed with, once somebody has picked another. */ was?: string; /** What people call it, when it isn't the part's own name: "Grip tape" on a deck. */ called?: string; shine?: Shine; /** Lights that change while it runs are named. */ lamp?: string; /** Goes round with the rotor whose axle it's on. */ whirls?: boolean };
/** What a piece is really made from, out of the material library (materials/real.ts picks it). `thick` is the size to get, mm, `cut` what one is cut from, `want` the cut list for all of them, and `but` what's wrong with it the way it's drawn. */
export type Stock = { id: string; name: string; why: string; thick: number; drawn?: number; cut: string; kg: number; cost: number | null; want: import("../materials/buy").Wants; mind: string[]; but?: string; instead?: string; /** Sold in this shape already. */ ready?: boolean };
export type Item = { key: string; type: string; /** Its kind before a change made it differ from the others of that kind. */ kin?: string; name: string; link: number; at: Vec; turn: Vec; bits: Bit[]; how: Process | "buy"; mat?: Mat; /** Made of many threads, links or strips that hold each other, so it isn't one solid lump. */ many?: boolean; /** Share of the inside that's solid, for prints. */ fill?: number; kg?: number; /** Cord and cloth hang loose, so their weight acts here, in the item's own frame, and not where they're drawn. */ hangs?: Vec; /** Bends out of its own shape, like cord or cloth, so nothing is hurt by running into it. */ soft?: boolean; price?: number; /** Its price is set by the supplier, so it stays out of totals. */ varies?: true; search?: string; note?: string; /** Sizes a buyer or maker needs. */ size?: string; /** Bought by the length and cut this long, mm. `whole` is how long one is in the shop. Without it, it comes off a reel by the metre. */ cut?: { long: number; whole?: number }; /** Already theirs (a bicycle, a door, a person). Drawn and weighed, never bought or made. */ own?: boolean; /** What holds it on. */ fix?: string; /** How many it stands for, when it's a set of screws. */ count?: number; /** For screws the bench fitted itself: every part they go through or bite into. */ through?: number[]; mounts?: Mount[]; /** Which piece of a list it was drawn from, by an id that never changes. */ piece?: string; /** What it sees, if it's a camera or measures how far off things are. */ sees?: Sees };
export type Link = { name: string; parent: number; joint: Kind; axis: Vec; at: Vec; turn: Vec; lo: number; hi: number; damping: number; friction: number; armature: number; q: number; /** Kept level by belts or rods: how far it turns about its own axis for each turn of the joints named. Only the travel check reads it. */ follows?: Record<string, number>; /** It comes off. Drawings show it where it belongs, and in the simulator it is a body of its own, held there by whichever grips are on. */ loose?: boolean; /** Weighs nothing: it only joins two others. */ bare?: boolean; /** How far it really goes, when `lo` and `hi` have been closed up so the checks don't look at it by itself. */ span?: [number, number] };
export type Drive = { name: string; link: number; /** `steps` is a stepper motor: `kp` is its teeth, 50 for 1.8 degrees a step. */ mode: "push" | "angle" | "speed" | "steps"; kp: number; kd: number; max: number; top: number; rest: number; /** Moves by counting steps, or is only a spring or a slide: there's no loop to judge. */ open?: boolean };
export type Rotor = { name: string; link: number; at: Vec; axis: Vec; /** +1 turns anticlockwise. A fan with straightening vanes passes on only a little of its twist, so it's a fraction. */ dir: number; prop: Prop; kv: number; ohm: number; i0: number; imax: number; inertia: number; pack: number; at_n: number; hub?: number; coll?: number; /** Its own thrust and torque numbers, when it isn't a plain propeller. */ table?: ReturnType<Engine["table"]>; lag?: number };
export type Strip = { link: number; at: Vec; fwd?: Vec; up?: Vec; area: number; slope: number; zero?: number; top: number; cd0: number; k: number; ctrl?: number; gain?: number; wash?: number; washk?: number; group?: number; from?: number; eps?: number };
export type Pack = { name: string; chem: "li" | "lfp" | "nimh"; cells: number; ah: number; ohm: number };
export type Comp = { ref: string; kind: string; value: string; part: string; pins: Pin[]; /** The key of the item it is, or is inside, where there are several alike. */ on?: string };
/** One thing it has to do. `worst` is with everything in it a bit out. */
export type Asked = { id: string; says: string; limit: number; unit: string; better: "more" | "less"; got: number; worst: number; test: string; by: "you" | "bench" };
export type Fact = { id: string; label: string; value: number; unit: string; better?: "more" | "less" };
export type Step = { title: string; text: string; items?: string[]; /** Exactly which pieces go on here, by their keys, when that's known. Then nobody has to read it out of the words. */ adds?: string[] };
export type Note = { level: "ok" | "warn" | "stop"; title: string; detail: string; /** How to use the finished thing without getting hurt. There's nothing to put right first. As words, what it does to somebody: then the title says what happens and the detail what to do about it. */ care?: true | string };
/** For wear: how much of the first load is on it at this moment, 1 being all of it, and what it's made of. */
export type Felt = { felt?: (s: Sim) => number; mat?: Mat };
/** A strength job for the solver. Lengths in millimetres, forces in newtons, in the item's or the machine's own frame. */
export type Test =
  | { kind: "frame"; id: string; name: string; says: string; frame: Frame; ok: number[]; /** Most it may move, mm. */ sag?: number; shakes?: { hz: number; from: string }[]; cases: string[] } & Felt
  | { kind: "block"; id: string; name: string; says: string; item: string; held: Grip[]; push: (Grip & { force: Vec })[]; h: number; sag?: number; /** Something has to jam or go wrong first, so it hardly ever happens. */ rare?: true } & Felt
  | { kind: "tunnel"; id: string; name: string; says: string; speed: number; links?: number[]; toward?: Vec; floor?: boolean; area?: number; /** Most drag the design's own sums allow for it, N. */ allow?: number }
  | { kind: "warm"; id: string; name: string; says: string; size: Vec; watts: { at: Vec; size: Vec; w: number; name: string; max: number; /** Skin it loses heat from, m². Worked out from its size if it isn't given. */ area?: number }[]; /** Fresh air going through, litres a second. */ vent: number; /** A fan pushes it, so it also blows over the boards. */ blown?: boolean; /** How much skin the shape has next to a plain box, and what the wall holds back, m²·°C/W. */ skin?: number; wall?: number; /** How much warmer than the room the air inside gets, by the quick sums. */ rise: number; room: number };
/** A flat piece to cut out of cloth, leather, paper, card or board. Millimetres, as it lies on the table, right side up. */
export type Flat = { id: string; name: string; mat: Mat; /** How many to cut. */ n: number; /** Cut along this. */ line: V2[]; /** Sew or glue along this, inside the cut line. */ seam?: V2[]; holes?: V2[][]; /** `deg` is how far it folds from lying flat: 90, a square corner, unless it says otherwise. */ folds?: { a: V2; b: V2; way: "up" | "down"; deg?: number }[]; /** Edges that aren't cut square through. `a` and `b` are the ends of one on `line`, which is always the edge of the side you see. `deg` is how far off square it's cut. Plus runs in underneath, so the side you see is the bigger one: the four sides of a mitred box, seen from outside, have 45 at both ends. Minus runs out, and the underside is bigger. */ bevels?: { a: V2; b: V2; deg: number }[]; /** How thick it is, for board, so the drawings can show how far a bevel reaches. */ t?: number; /** Places to line up with another piece, and what happens there. */ marks?: { at: V2; says: string }[]; /** Degrees the weave or the grain runs, from along x. */ grain?: number; /** Cut in pairs, left and right. */ mirror?: boolean; /** Which part of the machine it becomes. */ type?: string; says?: string };
/** What goes into food, or anything else mixed by weight. */
export type Mix = { makes: string; serves?: number; lines: { name: string; g: number; /** How a cook would measure it. */ measure?: string; /** What it's there for. */ role: string; /** Per cent of the main thing, the way bakers and picklers write it. */ share?: number; price?: number }[]; /** Minutes of work, and minutes of waiting. */ work: number; wait: number; /** °C, and what it's the temperature of. */ heat?: { c: number; of: string; minutes?: number }[]; keeps: string; allergens: string[] };
export type Machine = {
  family: string; name: string; color: string; accent: string; links: Link[]; items: Item[]; /** What each piece is really cut from, by `Item.piece`. */ stock?: Record<string, Stock>; drives: Drive[]; rotors: Rotor[]; strips: Strip[]; packs: Pack[]; /** Wings, tails and fins as they were drawn, for other simulators. The strips say how they fly here. */ surfaces?: { link: number; s: Surface }[];
  wheels: { link: number; at: Vec; axis: Vec; r: number; hw: number; mu: number; grip: number; crr: number }[]; feet: { link: number; at: Vec; r: number; mu: number; /** How it gives when it touches, N/m and N·s/m, where a knock has to be right. */ k?: number; c?: number }[]; hits: { link: number; box?: Vec; ball?: number; rod?: [number, number]; at: Vec; turn: Vec; mu: number; /** Speed of its surface, for belts, m/s. */ belt?: Vec }[]; /** Places that can pick loose things up. */ hands: { name: string; link: number; at: Vec; reach: number }[];
  drags: { link: number; at: Vec; cda: Vec }[]; jets: { link: number; at: Vec; dir: Vec }[]; hulls: { link: number; at: Vec; litres: number; size: number; cda: Vec }[]; grips: { a: number; b: number; at: Vec; to: Vec; /** Holding from the start. */ on?: boolean; /** Held in place there but free to turn, like a pin. */ pin?: boolean }[];
  /** Joints that drive each other through a belt, a pair of gears or a screw. Each one's place, radians or metres, times its ratio adds up to `at`. Stiffness in N/m or N·m/rad. Past `max` it slips, or jumps a `tooth`. */ trains?: { name: string; of: [link: number, ratio: number][]; at?: number; k?: number; c?: number; slack?: number; max?: number; tooth?: number }[];
  /** Cord, a sling or a rubber band through these places, mm. It pulls and never pushes, unless it's a spring that does `both`. With a `pin`, its first place is a loop on a pin that points `way`, and slides off by itself once it pulls that way. */ cords?: { name: string; at: [link: number, at: Vec][]; len: number; k?: number; c?: number; both?: boolean; pin?: { way: Vec; mu: number } }[];
  /** Pieces of this same machine that touch each other: a rounded nose out of `feet` against a solid out of `hits`. */ meets?: [foot: number, hit: number][];
  legs?: { base: number; list: { foot: number; sole: Vec; flat: boolean; group: number }[]; gait?: number[] };
  screens: { name: string; link: number; at: Vec; turn: Vec; w: number; h: number; px: number; bg: string }[];
  /** The colours it comes in when nobody names any. */ wears?: { color: string; accent: string };
  /** Slides a part along x until the whole thing balances at `x` millimetres. */ balance?: { item: string; x: number; lo: number; hi: number; /** What slides along with it. */ with?: string[] };
  /** Runs once everything is weighed, for numbers that depend on the real weight. */ after?: (b: Built) => void;
  /** Only ever simulated, and why. No drawings, no kit. */ only?: string; /** The bench finds the screws for this one. */ fasten?: boolean; /** Joints that only ever go where another one takes them, a crank and what it pushes: by a ratio, or by a table of the one against the other. Degrees and millimetres. */ leads?: { link: number; by: number; ratio?: number; table?: [number, number][] }[]; /** Printed parts that are made another way than their notes say. */ prints?: Prints; /** Holes and pockets cut after it was drawn, so that everything goes in. */ reshape?: Reshape[]; /** Changes to its motors, joints, places and wiring, so that it works. */ adjust?: Adjust[]; /** On a wall, or hung up, so it stands on nothing. */ hung?: boolean; /** What it couldn't find a way to hold. */ slack?: Slack[];
  /** What it carries at the most: a cup, books, a person, or newtons. Which part it's on, when that isn't the top. `always`: it never comes off. `guess`: nobody has said, so the bench took the usual. */ bears?: { what: "nothing" | "a cup" | "books" | "a person" | number; kg?: number; says?: string; on?: string; always?: boolean; guess?: boolean };
  /** What it's for, for the checks: what the person typed, word for word; how it works, in a sentence; and what each piece does, by `Item.piece`, or by the item's key where there's no piece. */ use?: { ask?: string; works?: string; does?: Record<string, string>; /** Where it is when it's used. */ where?: "desk" | "floor" | "wall" | "hung" | "outside" | "hand" | "body" | "water"; /** The hottest thing in it or on it, °C. */ hot?: number; /** Stays out in the rain. */ out?: boolean; /** Holds water, or stands in it. */ wet?: boolean; food?: boolean; child?: boolean };
  /** What somebody needs on the bench to make it. */ tools?: string[]; /** Tools their workshop lacks for the materials and ways this design picked. */ needs?: import("../materials/shop").ShopNeed[]; /** Worked out from its jobs and proved doing them, so nobody has to guess what it might be put through. How often it did them, whether it did them all, and how each one went. */ proof?: { ready: boolean; works: boolean; runs: number; says: string[]; /** What it had to do, one by one: its limit, what it came to, and how somebody tries it. */ asks?: Asked[] };
  /** Pieces to cut from cloth, paper or leather. */ flats?: Flat[]; /** Ingredients. */ mix?: Mix; /** What's on the shopping list by the metre, sheet or ball already, so parts made from it cost nothing more. */ paid?: Mat[]; /** What kind of papers suit it, when a drawing doesn't: a recipe card, or a pattern. */ paper?: "card" | "pattern"; /** Checks only this design needs, on top of everybody's. */ finds?: (b: Built, e: Engine) => Finding[]; /** Ways of flying there are to look at the air in, and what the airflow needs to know. `air/shown.ts` draws them. */ airs?: { ways: string[]; of: (b: Built, e: Engine) => import("../air/shown").Airs }; /** What drives a study and what it rolls on, for a flight simulator with engines of its own. */ powered?: import("../air/powered").Powered;
  comps: Comp[]; /** Which pin does what, for the firmware. */ wiring?: Wiring; extras: { name: string; qty: number; price: number; why: string }[]; steps: Step[]; code: Record<string, string>; facts: Fact[]; tests: Test[]; notes: Note[]; play: Play;
};

/** What a family of machines uses to put one together. */
export class Maker {
  readonly m: Machine; private refs: Record<string, number> = {}; private keys: Record<string, number> = {};
  constructor(family: string, name: string, readonly color: string, readonly accent: string, play: Play) { this.m = { family, name, color, accent, links: [], items: [], drives: [], rotors: [], strips: [], packs: [], wheels: [], feet: [], hits: [], drags: [], jets: [], hulls: [], grips: [], hands: [], screens: [], comps: [], extras: [], steps: [], code: {}, facts: [], tests: [], notes: [], play }; }
  link(name: string, o: Partial<Omit<Link, "name" | "parent">> & { on?: number } = {}): number { const { on = -1, ...rest } = o; this.m.links.push({ name, parent: on, joint: on < 0 ? "free" : "fixed", axis: [0, 0, 1], at: [0, 0, 0], turn: [0, 0, 0], lo: -1e9, hi: 1e9, damping: 0, friction: 0, armature: 0, q: 0, ...rest }); return this.m.links.length - 1; }
  private item(i: Omit<Item, "key" | "at" | "turn"> & { at?: Vec; turn?: Vec }): Item { const n = (this.keys[i.type] = (this.keys[i.type] ?? 0) + 1), out: Item = { at: [0, 0, 0], turn: [0, 0, 0], ...i, key: `${i.type}-${n}` }; this.m.items.push(out); return out; }
  /** Something you make. `type` is what makes two of them the same part. */
  made(link: number, type: string, name: string, s: Solid, mat: Mat, o: { at?: Vec; turn?: Vec; color?: string; fill?: number; note?: string; size?: string; more?: Bit[]; own?: boolean; kg?: number; fix?: string } = {}): Item { const { color, more, ...rest } = o, stuff = STUFF[mat]; return this.item({ link, type, name, mat, how: stuff.how, bits: [{ s, c: color ?? (stuff.how === "print" ? this.color : stuff.color), shine: "shine" in stuff ? (stuff.shine as Shine) : undefined }, ...(more ?? [])], ...rest }); }
  buy(link: number, b: Bought, at: Vec = [0, 0, 0], turn: Vec = [0, 0, 0]): Item { const { type, name, bits, kg, price, varies, search, note, size, fix, count, mounts, sees, soft } = b; return this.item({ link, type, name, bits, kg, price, search, note, size, how: "buy", at, turn, ...(varies ? { varies } : {}), ...(soft ? { soft } : {}), ...(fix ? { fix } : {}), ...(count ? { count } : {}), ...(mounts ? { mounts } : {}), ...(sees ? { sees } : {}) }); }
  extra(name: string, qty: number, price: number, why: string) { this.m.extras.push({ name, qty, price, why }); }
  drive(name: string, link: number, d: Partial<Drive> & { max: number }) { this.m.drives.push({ name, link, mode: "angle", kp: 0, kd: 0, top: 0, rest: d.mode === "push" || d.mode === "speed" ? 0 : this.m.links[link].q, ...d }); return this.m.drives.length - 1; }
  /** A servo on a joint, with the drag and inertia of its own gears. */
  servo(name: string, link: number, s: { stall: number; top: number; kp?: number }) { const l = this.m.links[link], kp = s.kp ?? s.stall / 0.11; l.friction = s.stall * 0.02; l.armature = Math.max(l.armature, 2.5e-4 * kp); return this.drive(name, link, { kp, kd: 0.022 * kp, max: s.stall, top: s.top }); }
  wheel(link: number, r: number, hw: number, o: { at?: Vec; axis?: Vec; mu?: number; grip?: number; crr?: number } = {}) { this.m.wheels.push({ link, r, hw, at: [0, 0, 0], axis: [0, 1, 0], mu: 0.8, grip: 0, crr: 0.015, ...o }); return this.m.wheels.length - 1; }
  foot(link: number, at: Vec, r: number, mu = 0.8) { this.m.feet.push({ link, at, r, mu }); }
  hit(link: number, s: { box?: Vec; ball?: number; rod?: [number, number]; at?: Vec; turn?: Vec; mu?: number; belt?: Vec }) { this.m.hits.push({ link, at: [0, 0, 0], turn: [0, 0, 0], mu: 0.6, ...s }); }
  /** Little balls at the corners of a box so it can rest on things. */
  corners(link: number, size: Vec, at: Vec = [0, 0, 0], r = 4, mu = 0.6) { for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) this.foot(link, [at[0] + x * (size[0] / 2 - r), at[1] + y * (size[1] / 2 - r), at[2] + z * (size[2] / 2 - r)], r, mu); }
  rotor(r: Omit<Rotor, "axis"> & { axis?: Vec }) { this.m.rotors.push({ axis: [0, 0, 1], ...r }); return this.m.rotors.length - 1; }
  pack(p: Pack) { this.m.packs.push(p); return this.m.packs.length - 1; }
  screen(name: string, link: number, at: Vec, turn: Vec, w: number, h: number, px = 480, bg = "#0b0c0a") { this.m.screens.push({ name, link, at, turn, w, h, px, bg }); }
  /** One component in the circuit, pins as [name, net]. An empty net is left unconnected. */
  comp(letter: string, kind: string, value: string, pins: [string, string][], part = value, on?: string) { const n = (this.refs[letter] = (this.refs[letter] ?? 0) + 1); this.m.comps.push({ ref: letter + n, kind, value, part, pins: pins.map(([name, net], i) => ({ no: String(i + 1), name, net })), ...(on ? { on } : {}) }); return letter + n; }
  step(title: string, text: string, items?: string[]) { this.m.steps.push({ title, text, items }); }
  fact(id: string, label: string, value: number, unit: string, better?: "more" | "less") { this.m.facts.push({ id, label, value, unit, better }); }
  test(t: Test) { this.m.tests.push(t); }
  note(level: Note["level"], title: string, detail: string) { this.m.notes.push({ level, title, detail }); }
}

export type Bulk = { kg: number; com: Vec; spin: number[]; volume: number; area: number; lo: Vec; hi: Vec };
export type Built = { m: Machine; shapes: Shape[][]; bulk: Bulk[]; links: { kg: number; com: Vec; spin: number[] }[]; rest: { at: Vec; turn: Turn }[]; kg: number; com: Vec; lo: Vec; hi: Vec; /** Its outside without the owner's own things, which are drawn but not made: the books on a shelf, the person in a coat. */ mine?: { lo: Vec; hi: Vec }; /** The solid modeller it was built with, for checks that cut one part with another. */ kernel?: Kernel };
const weighed = new WeakMap<Shape, ReturnType<Engine["bulk"]>>();
const bulkOf = (e: Engine, s: Shape) => { let b = weighed.get(s); if (!b) weighed.set(s, (b = e.bulk(s))); return b; };
/** Inertia as a full table, from xx yy zz xy xz yz. */
const full = (s: number[]): Turn => [s[0], s[3], s[4], s[3], s[1], s[5], s[4], s[5], s[2]];
const slim = (m: number[]) => [m[0], m[4], m[8], m[1], m[2], m[5]];
const beside = (kg: number, d: Vec): number[] => [kg * (d[1] ** 2 + d[2] ** 2), kg * (d[0] ** 2 + d[2] ** 2), kg * (d[0] ** 2 + d[1] ** 2), -kg * d[0] * d[1], -kg * d[0] * d[2], -kg * d[1] * d[2]];

/** Where every link sits before anything moves. */
export function restOf(links: Link[]): Built["rest"] { const rest: Built["rest"] = []; links.forEach((l) => { const up = l.parent < 0 ? { at: [0, 0, 0] as Vec, turn: EYE } : rest[l.parent], base = times(up.turn, euler(l.turn)); let at = add(up.at, turned(up.turn, l.at)), turn = base; if (l.joint === "hinge") turn = times(base, about(l.axis, l.q)); if (l.joint === "slide") at = add(at, turned(base, mul(l.axis, l.q * 1000))); rest.push({ at, turn }); }); return rest; }
/** Turns a description into real shapes and weighs every part. A `rough` one is only for weighing up: nobody has worked out its screws. */
export function assemble(kernel: Kernel, e: Engine, m: Machine, o: { rough?: boolean | ((kg: number) => boolean) } = {}): Built {
  if (m.adjust?.length) adjust(m);
  if (m.prints) for (const x of m.items) { const k = x.how === "print" && pairOf(x.type); if (k && Object.hasOwn(m.prints, k)) x.note = reprint(x.note, ...m.prints[k]); }
  const shapeAll = (i: Item) => i.bits.map((b, n) => { try { return shapeOf(kernel, b.s); } catch (e) { throw new Error(`${i.key}, piece ${n + 1}: ${e instanceof Error ? e.message : e}`); } }), weighOne = (item: Item, own: Shape[]): Bulk => {
    const parts = own.map((s) => bulkOf(e, s)), use = item.how === "buy" ? parts : parts.slice(0, 1), volume = use.reduce((a, p) => a + p.volume, 0), area = use.reduce((a, p) => a + p.area, 0); let kg = item.kg ?? 0;
    // A print is a skin round a part-empty middle. Everything else is solid.
    if (item.kg === undefined) { kg = STUFF[item.mat!].rho * 1e-9 * (item.how === "print" ? plasticIn(insideOf(item), volume, area) : volume); }
    const com = [0, 1, 2].map((k) => use.reduce((a, p) => a + p.volume * p.middle[k], 0) / volume) as Vec, rho = kg / volume, spin = use.reduce((a, p) => { const b = beside(p.volume, [p.middle[0] - com[0], p.middle[1] - com[1], p.middle[2] - com[2]]); return a.map((v, k) => v + p.spin[k] + b[k]); }, [0, 0, 0, 0, 0, 0]).map((v) => v * rho);
    return { kg, com: item.hangs ?? com, spin: item.hangs ? [0, 0, 0, 0, 0, 0] : spin, volume, area, lo: [0, 1, 2].map((k) => Math.min(...parts.map((p) => p.lo[k]))) as Vec, hi: [0, 1, 2].map((k) => Math.max(...parts.map((p) => p.hi[k]))) as Vec };
  }, shapes = m.items.map(shapeAll), bulk = m.items.map((i, n) => weighOne(i, shapes[n]));
  const rest = restOf(m.links);
  const weigh = () => m.links.map((_, n) => {
    const on = m.items.map((item, i) => ({ item, b: bulk[i] })).filter(({ item }) => item.link === n), kg = on.reduce((a, o) => a + o.b.kg, 0);
    if (!kg) return m.links[n].bare ? { kg: 1e-9, com: [0, 0, 0] as Vec, spin: [1e-15, 1e-15, 1e-15, 0, 0, 0] } : { kg: 0.002, com: [0, 0, 0] as Vec, spin: [1e-7, 1e-7, 1e-7, 0, 0, 0] };
    const placed = on.map(({ item, b }) => { const r = euler(item.turn); return { kg: b.kg, at: add(item.at, turned(r, b.com)), spin: slim(times(times(r, full(b.spin)), flip(r))) }; }), com = [0, 1, 2].map((k) => placed.reduce((a, p) => a + p.kg * p.at[k], 0) / kg) as Vec;
    const spin = placed.reduce((a, p) => { const b = beside(p.kg, [p.at[0] - com[0], p.at[1] - com[1], p.at[2] - com[2]]); return a.map((v, k) => v + p.spin[k] + b[k]); }, [0, 0, 0, 0, 0, 0]).map((v) => v * 1e-6), least = kg * 1e-7;
    return { kg, com: mul(com, 1e-3), spin: spin.map((v, k) => (k < 3 ? Math.max(v, least) : v)) };
  });
  const middle = (l: Built["links"]) => { const kg = l.reduce((a, x) => a + x.kg, 0); return { kg, com: [0, 1, 2].map((k) => l.reduce((a, x, n) => a + x.kg * (rest[n].at[k] / 1000 + turned(rest[n].turn, x.com)[k]), 0) / kg) as Vec }; };
  let links = weigh(); if (m.balance) { const g = m.balance, i = m.items.findIndex((x) => x.key === g.item), item = m.items[i], also = m.items.map((x, k) => ({ x, k })).filter(({ x, k }) => k !== i && g.with?.includes(x.key)), kg = also.reduce((a, { k }) => a + bulk[k].kg, bulk[i].kg); for (let n = 0; n < 2; n++) { const c = middle(links), by = Math.min(g.hi, Math.max(g.lo, item.at[0] + ((g.x - c.com[0] * 1000) * c.kg) / kg)) - item.at[0]; for (const x of [item, ...also.map((q) => q.x)]) x.at = [x.at[0] + by, x.at[1], x.at[2]]; links = weigh(); } }
  const rough = typeof o.rough === "function" ? o.rough(middle(links).kg) : o.rough; if (m.fasten && !rough) { const f = fasten({ m, shapes, bulk, links, rest, kg: 0, com: [0, 0, 0], lo: [0, 0, 0], hi: [0, 0, 0] }); for (const i of f.cut) { shapes[i] = shapeAll(m.items[i]); bulk[i] = weighOne(m.items[i], shapes[i]); } for (let i = shapes.length; i < m.items.length; i++) { shapes.push(shapeAll(m.items[i])); bulk.push(weighOne(m.items[i], shapes[i])); } links = weigh(); m.slack = f.slack; }
  if (m.adjust?.some((x) => x.do === "clear")) { for (const i of clearances(kernel, { m, shapes, bulk, links, rest, kg: 0, com: [0, 0, 0], lo: [0, 0, 0], hi: [0, 0, 0] }, m.adjust)) { shapes[i] = shapeAll(m.items[i]); bulk[i] = weighOne(m.items[i], shapes[i]); } links = weigh(); }
  if (m.reshape?.length) { for (const i of reshape(kernel, { m, shapes, bulk, links, rest, kg: 0, com: [0, 0, 0], lo: [0, 0, 0], hi: [0, 0, 0] }, m.reshape, restOf)) { shapes[i] = shapeAll(m.items[i]); bulk[i] = weighOne(m.items[i], shapes[i]); } links = weigh(); }
  const lo: Vec = [1e9, 1e9, 1e9], hi: Vec = [-1e9, -1e9, -1e9], theirs = m.items.some((x) => x.own) && m.items.some((x) => !x.own), mine = { lo: [...lo] as Vec, hi: [...hi] as Vec };
  m.items.forEach((item, i) => { const l = rest[item.link], r = times(l.turn, euler(item.turn)), at = add(l.at, turned(l.turn, item.at)); for (let c = 0; c < 8; c++) { const p = add(at, turned(r, [c & 1 ? bulk[i].hi[0] : bulk[i].lo[0], c & 2 ? bulk[i].hi[1] : bulk[i].lo[1], c & 4 ? bulk[i].hi[2] : bulk[i].lo[2]])); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); if (theirs && !item.own) { mine.lo[k] = Math.min(mine.lo[k], p[k]); mine.hi[k] = Math.max(mine.hi[k], p[k]); } } } });
  const { kg, com } = middle(links);
  const built: Built = { m, shapes, bulk, links, rest, kg, com, lo, hi, ...(theirs ? { mine } : {}), kernel }; m.after?.(built); return built;
}
export const about = (axis: Vec, a: number): Turn => { const n = Math.hypot(...axis) || 1, [x, y, z] = axis.map((v) => v / n), c = Math.cos(a), s = Math.sin(a), t = 1 - c; return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]; };

const M = (v: Vec): Vec => mul(v, 1e-3);
/** Propeller tables are slow enough to be worth keeping. */
const tables = new Map<string, ReturnType<Engine["table"]>>();
export const tableOf = (e: Engine, p: Prop, n: number) => { const key = `${p.d},${p.pitch},${p.blades},${p.wide},${Math.round(n / 5)}`; let t = tables.get(key); if (!t) tables.set(key, (t = e.table(p, n))); return t; };
/** Writes the machine into a simulator tape. Its links are bodies 0 to n in the same order. */
export function record(e: Engine, b: Built, tape: Tape, start: { at?: Vec; yaw?: number; held?: boolean } = {}) {
  const { m } = b, held = start.held ?? false;
  for (const p of m.packs) tape.pack({ chem: p.chem, cells: p.cells, ah: p.ah, ohm: p.ohm });
  m.links.forEach((l, i) => { const g = b.links[i]; if (l.loose) { const yaw = about([0, 0, 1], start.yaw ?? 0), r = b.rest[i]; tape.body({ parent: -1, kind: "free", axis: l.axis, at: add(turned(yaw, M(r.at)), start.at ?? [0, 0, 0]), turn: times(yaw, r.turn), kg: g.kg, com: g.com, spin: g.spin }); return; } const root = l.parent < 0, kind: Kind = root && held ? "fixed" : l.joint, at = root ? add(M(l.at), start.at ?? [0, 0, 0]) : M(l.at), turn = root ? times(about([0, 0, 1], start.yaw ?? 0), euler(l.turn)) : euler(l.turn); tape.body({ parent: l.parent, kind, axis: l.axis, at, turn, kg: g.kg, com: g.com, spin: g.spin, lo: l.lo, hi: l.hi, damping: l.damping, friction: l.friction, armature: l.armature, q: l.q }); });
  for (const d of m.drives) tape.motor({ body: d.link, mode: d.mode, kp: d.kp, kd: d.kd, max: d.max, top: d.top, target: d.rest });
  for (const f of m.feet) tape.probe({ body: f.link, at: M(f.at), r: f.r / 1000, mu: f.mu, k: f.k, c: f.c });
  for (const w of m.wheels) tape.wheel({ body: w.link, at: M(w.at), axis: w.axis, r: w.r / 1000, hw: w.hw / 1000, mu: w.mu, grip: w.grip, crr: w.crr });
  for (const h of m.hits) tape.solid({ body: h.link, at: M(h.at), turn: euler(h.turn), mu: h.mu, belt: h.belt, ...(h.box ? { box: mul(h.box, 5e-4) } : h.ball !== undefined ? { ball: h.ball / 1000 } : { rod: [h.rod![0] / 1000, h.rod![1] / 2000] as [number, number] }) });
  for (const r of m.rotors) tape.rotor({ body: r.link, at: M(r.at), axis: r.axis, dir: r.dir, d: r.prop.d, table: r.table ?? tableOf(e, r.prop, r.at_n), lag: r.lag, inertia: r.inertia, ke: 60 / (2 * Math.PI * r.kv), ohm: r.ohm, i0: r.i0, imax: r.imax, pack: r.pack, hub: r.hub, coll: r.coll });
  for (const s of m.strips) tape.strip({ body: s.link, at: M(s.at), fwd: s.fwd, up: s.up, area: s.area, slope: s.slope, zero: s.zero, top: s.top, cd0: s.cd0, k: s.k, ctrl: s.ctrl, gain: s.gain, wash: s.wash, washk: s.washk, group: s.group, from: s.from, eps: s.eps });
  for (const d of m.drags) tape.drag(d.link, M(d.at), d.cda);
  for (const j of m.jets) tape.jet(j.link, M(j.at), j.dir);
  for (const h of m.hulls) tape.hull(h.link, M(h.at), h.litres, h.size / 1000, h.cda);
  for (const g of m.grips) tape.weld(g.a, g.b, M(g.at), M(g.to), g.on, !g.pin);
  for (const d of m.trains ?? []) tape.drive(d);
  for (const c of m.cords ?? []) tape.cord({ ...c, at: c.at.map(([l, p]) => [l, M(p)]), len: c.len / 1000 });
  for (const [f, h] of m.meets ?? []) tape.meet("probe", f, h);
  if (m.legs) tape.walker(m.legs.base, m.legs.list.map((l) => ({ ...l, sole: M(l.sole) })), m.legs.gait);
}
/** What a drive draws from the pack: heat in the windings plus the work it does. */
export const driveWatts = (d: Drive, push: number, speed: number, stallWatts: number) => stallWatts * (push / d.max) ** 2 + Math.max(0, push * speed) / 0.7;

export type Row = { type: string; name: string; qty: number; each: number; price: number; /** Its price is set by the supplier, so it stays out of totals. */ varies?: true; how: Item["how"]; mat?: string; size?: string; search?: string; note?: string; kg: number; /** What to buy to cut it from. Every part that comes from the same length has the same one. */ off?: Off };
/** `price` is for all of it, whole lengths and whole metres. Each part that's cut from it pays its share. */
export type Off = { what: string; n: number; unit: "whole" | "m"; price: number; cuts: { name: string; long: number }[] };
/** How many whole ones it takes to cut all of these from, the longest first. The saw takes 3 mm each time. */
export const wholes = (cuts: number[], whole: number): number => { const left: number[] = []; for (const c of [...cuts].sort((a, b) => b - a)) { const i = left.findIndex((v) => v >= c); if (i < 0) left.push(whole - c - 3); else left[i] -= c + 3; } return left.length; };
/** Shopping and making list: one row for each different part. */
export function rows(b: Built): Row[] {
  const out = new Map<string, Row>();
  b.m.items.forEach((i, n) => { if (i.own) return; const had = out.get(i.type), of = i.count ?? 1, price = i.how === "buy" ? (i.price ?? 0) : /* its ingredients are on the list already */ (b.m.mix && (i.how === "cook" || i.how === "cast")) || (i.mat && b.m.paid?.includes(i.mat)) ? 0 : b.bulk[n].kg * STUFF[i.mat!].cost * (i.how === "print" ? 1.1 : 1.35); if (had) { had.qty += of; had.price += price; if (i.varies) had.varies = true; } else { const s = b.bulk[n], d = [0, 1, 2].map((k) => Math.round(s.hi[k] - s.lo[k])); out.set(i.type, { type: i.type, name: i.name, qty: of, each: price / of, price, ...(i.varies ? { varies: true } : {}), how: i.how, mat: i.mat && STUFF[i.mat].name, size: i.size ?? (i.how === "buy" ? undefined : `${d.join(" × ")} mm`), search: i.search, note: i.note, kg: s.kg / of }); } });
  // Nobody sells 145 mm of threaded rod. What comes from the same sort of stuff is cut from the same length, and a whole one is what it costs.
  const stuff = new Map<string, Item[]>(); for (const i of b.m.items) if (i.cut && !i.own && i.how === "buy" && i.price) { const k = i.search ?? i.name; stuff.set(k, [...(stuff.get(k) ?? []), i]); }
  for (const [k, l] of stuff) {
    const { whole } = l[0].cut!, all = l.reduce((a, i) => a + i.cut!.long, 0), each = l.reduce((a, i) => a + i.price!, 0) / all, n = whole ? wholes(l.map((i) => i.cut!.long), Math.max(whole, ...l.map((i) => i.cut!.long))) : Math.ceil(all / 1000), price = each * n * (whole ?? 1000), name = k.replace(/ \d+(\.\d+)? m$/, "");
    const off: Off = { what: `${name[0].toUpperCase()}${name.slice(1)}${whole ? `, ${whole / 1000} m` : ""}`, n, unit: whole ? "whole" : "m", price, cuts: l.map((i) => ({ name: i.name, long: i.cut!.long })) };
    for (const t of new Set(l.map((i) => i.type))) { const q = out.get(t)!; q.price = (price * l.filter((i) => i.type === t).reduce((a, i) => a + i.cut!.long, 0)) / all; q.each = q.price / q.qty; q.off = off; }
  }
  return [...out.values()];
}
/** "1 × M8 threaded rod, 1 m" or "3 m of 2 mm braided polyester cord". */
export const amountOf = (o: Off): string => (o.unit === "m" ? `${o.n} m of ${o.what[0].toLowerCase()}${o.what.slice(1)}` : `${o.n} × ${o.what}`);
/** "the axle (145 mm) and the rod through the weight (63 mm)": what gets cut from it. */
export const cutsOf = (o: Off): string => { const l = o.cuts.map((c) => { const n = c.name.split(/[,:]/)[0]; return `${/^the /i.test(n) ? n.replace(/^T/, "t") : `the ${/^[A-Z][a-z]/.test(n) ? n[0].toLowerCase() + n.slice(1) : n}`} (${c.long} mm)`; }); return l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`; };
export const cost = (b: Built) => rows(b).reduce((a, r) => a + r.price, 0) + b.m.extras.reduce((a, x) => a + x.price, 0);
/** Where a point on a link sits when the machine is at rest, in millimetres. */
export const restPoint = (b: Built, link: number, p: Vec): Vec => add(b.rest[link].at, turned(b.rest[link].turn, p));
export { dot };
