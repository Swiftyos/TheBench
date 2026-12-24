// Parts sawn from sticks a shop sells, lying flat on each other and screwed: the page's side of engine/src/sticks.rs.
// mm, N, N·m, MPa and GPa, kg/m³ and dollars, as in the core's contract. Every place and way is in the design's own directions, z up.
import type { Engine, Vec } from "./engine";

/** What the sticks are made of. `soft` is how much it gives squeezed across the grain, `long` the most it may be worked at by a push that stays on for days, `shear` the share of all that it may take in layers sliding past each other, `pulled` the same for being pulled from end to end, `knots` how much of its limits it may use at all, and `creeps` how many times as far it has sagged after years under a push that stays on as it did at first. */
export type StickStuff = { e: number; g: number; soft: number; rho: number; ok: number; long: number; shear: number; pulled: number; knots: number; creeps: number };
/** What a shop sells: wide, thick and long, $ for one, and $ of work for one cut through it. `wall`: half its width for a round rod, less for a tube. Only `proveSticks` takes round ones. */
export type SoldStick = { w: number; t: number; long: number; price: number; cut: number; wall?: number };
/** One screw through one stick into another, as joins.ts has it: N each may carry, N/m it gives, mm from an end, a side and the next one, and $ for one with its holes drilled. `lasts`: how much of that it may carry when the push stays on for days. `head` and `nut`: how wide what stands out of the first stick is from its middle, and how far it stands out, mm, and the same for the second. Left out, nothing does. `reach`: how much more room there has to be past each of those while it's put in, for what turns the head and what holds the nut. */
export type StickFix = { shear: number; pull: number; stiff: { shear: number; pull: number }; room: readonly [end: number, side: number, apart: number]; cost: number; lasts: number; head?: readonly [half: number, out: number]; nut?: readonly [half: number, out: number]; reach?: readonly [head: number, nut: number] };
/** One way of holding a place: stuff inside `line`, with its face at `at`, or anywhere behind it, or with its middle there. */
export type StickPad = {
  at: Vec; out: Vec; /** Corners, from `at`. */ line: Vec[]; deep: [number, number]; sits: "face" | "behind" | "middle"; /** From `at`, and how deep each goes in from the face, if it stops inside the stick. */ holes: { at: Vec; d: number; deep?: number }[]; /** How far a stick goes on along itself past each hole's middle. */ past: number;
  /** Room for heads, nuts and spanners, as boxes: from the face, or from the back of the stick. `turn` is the box's own three ways. */ room: { at: Vec; turn: [Vec, Vec, Vec]; half: Vec; back?: boolean }[]; /** $ for it in stuff this thick. Infinity where it can't be done. */ cost(thick: number): number };
/** Something to hold, a foot that may stand anywhere in this much of x and y, or a place where somebody pushes. */
export type StickHold = { at: Vec } & ({ pads: StickPad[] } | { foot: { x: [number, number]; y: [number, number]; mu: number; r: number } } | { hand: true });
/** One frozen moment. Its own weight and swing, and what the floor gives back, are worked out from the pushes. `always`: it mustn't creep along the floor. `hand`: somebody pushes it by hand, and if that lifts it off the floor, it hangs in the hand and can't go over. */
export type StickMoment = { on: readonly { hold: number; f: Vec; m: Vec }[]; spin: Vec; long?: boolean; always?: boolean; hand?: boolean };
/** Somewhere it can't be: a closed skin, as the solid modeller gives it. */
export type StickKeep = { at: ArrayLike<number>; tri: ArrayLike<number> };
export type StickAsk<F extends StickFix = StickFix> = {
  stuff: StickStuff; sold: readonly SoldStick[]; /** Screws through stuff this thick into stuff that thick. */ fix(first: number, second: number): readonly F[];
  holds: readonly StickHold[]; moments: readonly StickMoment[]; still: readonly { a: number; b: number; mm: number }[]; keep: readonly StickKeep[]; /** The room it may take. */ lo: Vec; hi: Vec;
  /** The same on both sides of this plane: the axis it's square to, and where. */ mirror?: { axis: 0 | 1 | 2; at: number }; /** $ a gram, and mm a saw cut takes. */ gram: number; kerf: number;
  /** Starts in a round, changes tried in each, and how many rounds at most. One does for most: there are more when nothing holds yet. */ seed?: number; starts?: number; steps?: number; rounds?: number };
/** A finished stick: its middle, its three ways (along it, across its wide face, across its thin one), how long it is and which one to buy. */
export type StickOut = { at: Vec; turn: [along: Vec, wide: Vec, thin: Vec]; long: number; sold: number };
/** Screws through stick `a` into stick `b`, at spots in the plane between them. */
export type StickJoint<F extends StickFix = StickFix> = { a: number; b: number; into: Vec; at: Vec[]; fix: F };
/** Whole lengths to buy, and the pieces out of each. */
export type StickBuy = { sold: number; cuts: number[] };
const BY = ["strength", "sag", "bows", "screws", "tips", "slides", "folds"] as const;
/** How near a limit it is, 1 being all the way: which stick, joint or pair of holds, and in which moment. For "tips", `what` is 1 when it's pulled off the floor rather than over. */
export type StickUse = { by: (typeof BY)[number]; share: number; what: number; moment: number };
export type SticksProof = { uses: StickUse[]; /** How far each pair in `still` moves, mm. */ moved: number[]; /** How much of the pushes it takes to make it slide, and to lift it. */ slides: number; lifts: number; nodes: number; /** What's wrong with how it goes together, in words. */ faults: string[] };
export type SticksMade<F extends StickFix = StickFix> = { sticks: StickOut[]; joints: StickJoint<F>[]; /** For each hold: which stick, and which of its pads. */ on: { stick: number; pad: number }[]; feet: Vec[]; price: number; kg: number; bought: StickBuy[]; proof: SticksProof; looks: number; solves: number };
/** Why there's nothing: no stick reaches these holds, the sticks don't join up, there's no way through, or the best there was is too weak. */
export type SticksStuck = { why: "bare"; holds: number[] } | { why: "loose" } | { why: "blocked" } | { why: "weak"; use: StickUse } | { why: "fault"; says: string };
type Calls = { sticks_best(p: number, n: number): number; sticks_prove(p: number, n: number): number };

const m = (v: number) => v / 1000, pt = (p: Vec) => [p[0] / 1000, p[1] / 1000, p[2] / 1000], SITS = { face: 0, behind: 1, middle: 2 } as const;
/** The question as one long list, in the engine's own order, and every screw by its number. */
function asked<F extends StickFix>(q: StickAsk<F>): { list: number[]; fixes: F[] } {
  const thick = [...new Set(q.sold.flatMap((s) => [s.w, s.t]))].sort((a, b) => a - b), kind = new Map(thick.map((t, i) => [t, i])), fixes: F[] = [], s = q.stuff, o: number[] = [s.e * 1e9, s.g * 1e9, s.soft * 1e9, s.rho, s.ok * 1e6, s.long * 1e6, s.shear, s.pulled, s.knots, s.creeps, thick.length, q.sold.length];
  for (const x of q.sold) o.push(m(x.w), m(x.t), m(x.long), x.price, x.cut, kind.get(x.w)!, kind.get(x.t)!, m(x.wall ?? 0));
  for (const a of thick) for (const b of thick) { const l = q.fix(a, b); o.push(l.length); for (const f of l) { o.push(f.shear, f.pull, f.stiff.shear, f.stiff.pull, m(f.room[0]), m(f.room[1]), m(f.room[2]), f.cost, f.lasts, ...(f.head ?? [0, 0]).map(m), ...(f.nut ?? [0, 0]).map(m), ...(f.reach ?? [0, 0]).map(m), fixes.length); fixes.push(f); } }
  o.push(q.holds.length); for (const h of q.holds) { o.push(...pt(h.at));
    if ("pads" in h) { o.push(0, h.pads.length); for (const p of h.pads) { o.push(...pt(p.at), ...p.out, p.line.length); for (const v of p.line) o.push(...pt(v)); o.push(m(p.deep[0]), m(p.deep[1]), SITS[p.sits], p.holes.length); for (const x of p.holes) o.push(...pt(x.at), m(x.d), m(x.deep ?? Infinity)); o.push(m(p.past), p.room.length); for (const r of p.room) o.push(...pt(r.at), ...r.turn.flat(), ...pt(r.half), r.back ? 1 : 0); for (const t of thick) o.push(p.cost(t)); } }
    else if ("foot" in h) o.push(1, ...h.foot.x.map(m), ...h.foot.y.map(m), h.foot.mu, m(h.foot.r)); else o.push(2); }
  o.push(q.moments.length); for (const c of q.moments) { o.push(c.on.length); for (const x of c.on) o.push(x.hold, ...x.f, ...x.m); o.push(...c.spin, c.long ? 1 : 0, c.always ? 1 : 0, c.hand ? 1 : 0); }
  o.push(q.still.length); for (const x of q.still) o.push(x.a, x.b, m(x.mm)); o.push(q.keep.length); for (const k of q.keep) { o.push(k.tri.length / 3); for (let i = 0; i < k.tri.length; i++) for (let a = 0; a < 3; a++) o.push(k.at[k.tri[i] * 3 + a] / 1000); }
  o.push(...pt(q.lo), ...pt(q.hi), q.mirror ? q.mirror.axis : -1, m(q.mirror?.at ?? 0), q.gram * 1000, m(q.kerf), q.seed ?? 1, q.starts ?? 12, q.steps ?? 3000, q.rounds ?? 4); return { list: o, fixes };
}
const call = (e: Engine, l: number[], f: (x: Calls, p: number, n: number) => number) => e.guard(() => e.lend([Float64Array.from(l)], (p) => e.out(f(e.x as unknown as Calls, p, l.length))));
/** Reads an answer from the front. Metres turned into mm come with dust behind the point, and a length of 378.00000000000006 looks silly on a cutting list: `mm` leaves off what's under a millionth of a millionth of a metre. */
const reader = (o: ArrayLike<number>) => { let i = 0; const n = () => o[i++], mm = () => Math.round(n() * 1e12) / 1e9, v = (): Vec => [n(), n(), n()], at = (): Vec => [mm(), mm(), mm()], many = <T>(f: () => T): T[] => Array.from({ length: n() }, f), use = (): StickUse => ({ by: BY[n()], share: n(), what: n(), moment: n() }), text = () => String.fromCharCode(...many(n)); return { n, mm, v, at, many, use, text }; };
const proofIn = ({ n, many, use, text }: ReturnType<typeof reader>): SticksProof => ({ uses: many(use), moved: many(() => n() * 1000), slides: n(), lifts: n(), nodes: n(), faults: many(text) });
/** The best set of sticks for the question, proved, or why there isn't one. The same question always gives the same sticks. Throws only when the question itself makes no sense. */
export function sticks<F extends StickFix>(e: Engine, q: StickAsk<F>): SticksMade<F> | SticksStuck {
  const { list, fixes } = asked(q), r = reader(call(e, list, (x, p, n) => x.sticks_best(p, n))), { n, mm, v, at, many } = r;
  if (!n()) { const why = n(); return why === 1 ? { why: "bare", holds: many(n) } : why === 2 ? { why: "loose" } : why === 3 ? { why: "blocked" } : why === 6 ? { why: "fault", says: r.text() } : { why: "weak", use: r.use() }; }
  const out = many((): StickOut => ({ at: at(), turn: [v(), v(), v()], long: mm(), sold: n() })), joints = many((): StickJoint<F> => ({ a: n(), b: n(), into: v(), at: many(at), fix: fixes[n()] })), on = many(() => ({ stick: n(), pad: n() })), feet = many(at), price = n(), kg = n(), bought = many((): StickBuy => ({ sold: n(), cuts: many(mm) })); return { sticks: out, joints, on, feet, price, kg, bought, proof: proofIn(r), looks: n(), solves: n() };
}
/** Somebody's own sticks, worked out from scratch: every stick cut in four or more, every screw a spring by itself, faces that push but never pull. */
export function proveSticks<F extends StickFix>(e: Engine, q: StickAsk<F>, a: Pick<SticksMade<F>, "sticks" | "joints" | "on" | "feet" | "bought">): SticksProof {
  const { list: o, fixes } = asked(q); o.push(a.sticks.length); for (const s of a.sticks) o.push(...pt(s.at), ...s.turn.flat(), m(s.long), s.sold); o.push(a.joints.length); for (const j of a.joints) o.push(j.a, j.b, ...j.into, j.at.length, ...j.at.flatMap(pt), fixes.indexOf(j.fix)); o.push(a.on.length, ...a.on.flatMap((x) => [x.stick, x.pad]), a.feet.length, ...a.feet.flatMap(pt), a.bought.length); for (const b of a.bought) o.push(b.sold, b.cuts.length, ...b.cuts.map(m)); return proofIn(reader(call(e, o, (x, p, n) => x.sticks_prove(p, n))));
}
