// A frame that's shaken: by a motor, by something out of balance, by the floor, or at random. How far each place moves, how hard each member is worked, and how hard anything on it is thrown about.
// The sums are in engine/src/shake.rs, held to known answers in engine/tests/shake.rs. Metres, kilograms, seconds, newtons, as in engine.ts; z is up.
import { Engine, type Frame, type Vec } from "./engine";

/** How much of its swing a thing loses by itself: the share of the damping that would just stop it swinging. Always the low end, which is the safe side, since less of it swings further. Steel by itself 0.001 to 0.002 (the table of bare structures in "Damping cross-reference and material properties", University of Modena). Whole metal structures 0.02 to 0.04, with joints 0.03 to 0.07 (viscous damping ratios, SolidWorks help). Rubber is nominal. */
export const DAMP = { "one piece of metal": 0.001, "welded metal": 0.02, "bolted metal": 0.03, rubber: 0.05 } as const;
/** What does the shaking. Only one of these at a time. */
export type Shaker =
  /** Pushes that come and go together, N and N·m, and any that come a quarter of a beat behind. They're the same at every speed. */
  | { push: { node: number; force?: Vec; twist?: Vec; behind?: Vec; behindTwist?: Vec }[] }
  /** Something out of balance, kg·m, turning about an axis. It pushes harder the faster it turns. */
  | { heavy: { node: number; kgm: number; about: Vec } }
  /** Everything that holds the frame moves together: so many m/s², or m/s, or metres, each way. */
  | { floor: Vec; as?: "m/s2" | "m/s" | "m" };
export type ShakeAsk = {
  frame: Pick<Frame, "nodes" | "members"> & { /** Places that stand on something that gives: N/m each way, then N·m for each radian. */ rests?: { node: number; stiff: [number, number, number, number, number, number] }[] };
  by: Shaker; damp: number;
  /** Beats a second. A machine turning at 3000 a minute beats 50 times. The same number twice looks at one speed only. */ from?: number; to?: number; steps?: number;
  /** At random instead: how strong it is at each number of beats a second, as the push squared for each Hz. With a floor of [0, 0, 9.80665], that's g²/Hz. */ level?: [hz: number, strong: number][];
};
export type Shaken = {
  /** How far out the place that's pushed may be, for the notes it left out: at most this share of how far it gives under the same push held still. Stress is less sure: over 2,050 made-up frames the worst of a sweep was within 3 in 1,000 of itself, and at a single speed within 3 in 100. */ miss: number;
  /** Each note, how much of the still give it accounts for, and how much of the moving weight it carries when the floor shakes. */ notes: { hz: number; part: number; carries: number }[];
  /** At each speed it looked at, the most there is: metres, Pa and m/s². It looks at every place, and along each member at a few points with the middle always among them, so a member that bends like an S can go a bit further in between. Empty if it's shaken at random. */ rows: { hz: number; moves: number; stress: number; felt: number }[];
  /** For each place and each member, the most there is and at which speed, closing in between the rows. Moves are against the floor. At random, these are averages (root mean square): plan for three times as much. */ places: { moves: number; movesAt: number; felt: number; feltAt: number }[]; members: { stress: number; at: number }[];
};
const NONE: Vec = [0, 0, 0], num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x), some = (v: unknown, n: number) => Array.isArray(v) && v.length === n && v.every(num), bad = (x: unknown) => x !== undefined && !(num(x) && x >= 0);
/** What's wrong with what it was given, in plain words. It has to be caught here: it all goes to the engine as one long list, so a number left out would shift the rest, and the answer would be about some other frame. */
function wrong(q: ShakeAsk): string | undefined {
  const { frame: f, by, damp, from = 0, to, steps, level }: ShakeAsk = Object(q);
  if (!Array.isArray(f?.nodes) || !f.nodes.length || !Array.isArray(f.members)) return "There's nothing to shake. Give it a frame: its places, and the members between them.";
  const last = f.nodes.length - 1, off = (n: unknown) => !(Number.isInteger(n) && (n as number) >= 0 && (n as number) <= last), where = last ? `The places go from 0 to ${last}.` : "The only place is 0.";
  for (const [i, n] of f.nodes.entries()) { if (!some(n?.at, 3)) return `Place ${i} needs three numbers in metres: how far along, across and up it is.`; if (bad(n.held) || !Number.isInteger(n.held ?? 0) || (n.held ?? 0) > 63) return `What holds place ${i} has to be a whole number from 0 to 63.`; if (bad(n.kg)) return `The weight on place ${i} has to be a number of kg, nothing or more.`; if (bad(n.spin)) return `How hard the weight on place ${i} is to turn has to be a number, nothing or more.`; }
  for (const [i, m] of f.members.entries()) {
    if (off(m?.a) || off(m.b)) return `Member ${i} goes from place ${m?.a} to place ${m?.b}. ${where}`; if (m.a === m.b) return `Member ${i} starts and ends at the same place.`; const n = m.kind === "boxed" ? 3 : m.kind === "bar" || m.kind === "tube" ? 2 : 0; if (!n) return `Member ${i} has to be a bar, a tube or boxed.`;
    if (!Array.isArray(m.size) || !some(m.size.slice(0, n), n) || m.size.slice(0, n).some((x) => x <= 0)) return `Member ${i} needs ${n === 3 ? "three" : "two"} sizes in metres, each more than nothing.`; if (!(num(m.e) && m.e >= 2000 && num(m.g) && m.g > 0 && num(m.rho) && m.rho >= 0)) return `Member ${i}'s material can't be real. It needs how stiff it is, and how stiff to twist, in Pa (steel has 200e9 and 77e9), and its weight in kg/m³.`; if (m.up && !some(m.up, 3)) return `Which way up member ${i} goes has to be three numbers.`;
  }
  for (const r of f.rests ?? []) { if (off(r?.node)) return `Something holds up place ${r?.node}. ${where}`; if (!some(r.stiff, 6) || r.stiff.some((k) => k < 0)) return `What holds up place ${r.node} needs six stiffnesses, each nothing or more.`; }
  const ways = (["push", "heavy", "floor"] as const).filter((k) => k in Object(by)); if (ways.length !== 1) return "Say what shakes it: a push, something heavy out of balance, or the floor. Just one of them.";
  if ("push" in by) { if (!Array.isArray(by.push)) return "What pushes it has to be a list of pushes."; for (const p of by.push) { if (off(p?.node)) return `Something pushes on place ${p?.node}. ${where}`; if ([p.force, p.twist, p.behind, p.behindTwist].some((v) => v && !some(v, 3))) return `The push on place ${p.node} needs three numbers: along, across and up.`; } }
  else if ("heavy" in by) { const h = by.heavy; if (off(h?.node)) return `What's out of balance is on place ${h?.node}. ${where}`; if (!(num(h.kgm) && h.kgm > 0)) return "How far out of balance it is has to be more than nothing, in kg·m."; if (!some(h.about, 3) || !h.about.some((x) => x)) return "What it turns about has to be three numbers, and not all of them nothing."; }
  else { if (!some(by.floor, 3)) return "How the floor shakes has to be three numbers: along, across and up."; if (by.as !== undefined && !["m/s2", "m/s", "m"].includes(by.as)) return "The floor's shaking has to be in m/s2, m/s or m. One g is 9.81 m/s2."; }
  if (!(num(damp) && damp > 0 && damp <= 0.5)) return "The damping is a share, so 2% is 0.02. It has to be more than nothing, and a half at most.";
  if ("floor" in by && !f.members.some((m) => m.rho > 0) && !f.nodes.some((n) => n.kg)) return "Nothing on the frame weighs anything, so shaking the floor does nothing to it.";
  if (level?.length) return !level.every((l) => some(l, 2)) ? "Shaking at random needs a list of pairs: so many beats a second, and how strong it is there." : "heavy" in by || ("floor" in by && (by.as ?? "m/s2") !== "m/s2") || ("push" in by && by.push.some((p) => p.behind || p.behindTwist)) ? "At random, it has to be a plain push, or the floor in m/s2: nothing out of balance, and nothing that comes behind." : undefined;
  if (!(num(to) && to > 0)) return "Say how fast it's shaken at most, in beats a second. It has to be more than nothing."; if (!(num(from) && from >= 0 && from <= to)) return `It can't be shaken from ${from} to ${to} beats a second. Start at nothing or more, and go up.`; if (steps !== undefined && !(num(steps) && steps >= 1)) return "It has to look at one speed or more.";
}
/** Shakes a frame. Throws, in plain words, if it can't be done. */
export function shake(q: ShakeAsk, e = Engine.now): Shaken {
  if (!e) throw new Error("The physics engine isn't loaded yet."); const no = wrong(q); if (no) throw new Error(no); const { frame: f, by, level = [] } = q, to = level.length ? level[level.length - 1][0] : q.to!, t: number[] = [f.nodes.length];
  for (const n of f.nodes) t.push(...n.at, n.held ?? 0, n.kg ?? 0, n.spin ?? 0); t.push(f.members.length); for (const m of f.members) t.push(m.a, m.b, m.kind === "bar" ? 0 : m.kind === "tube" ? 1 : 2, m.size[0], m.size[1], m.size[2] ?? 0, m.e, m.g, m.rho, ...(m.up ?? [0, 0, 1])); t.push(f.rests?.length ?? 0); for (const r of f.rests ?? []) t.push(r.node, ...r.stiff);
  if ("floor" in by) t.push(...by.floor, ...NONE, by.as === "m" ? 2 : by.as === "m/s" ? 1 : 0, 0);
  else if ("push" in by) t.push(...NONE, ...NONE, 0, by.push.length, ...by.push.flatMap((p) => [p.node, ...(p.force ?? NONE), ...(p.behind ?? NONE).map((x) => -x), ...(p.twist ?? NONE), ...(p.behindTwist ?? NONE).map((x) => -x)]));
  else { const { node, kgm, about: a } = by.heavy, l = Math.hypot(...a), n = a.map((x) => x / l), s = Math.abs(n[0]) < 0.7 ? [1, 0, 0] : [0, 1, 0], x = (p: number[], q: number[]) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], u0 = x(n, s), k = Math.hypot(...u0), u = u0.map((v) => v / k), v = x(n, u); t.push(...NONE, ...NONE, 2, 1, node, ...u.map((c) => c * kgm), ...v.map((c) => -c * kgm), ...NONE, ...NONE); }
  t.push(q.damp, level.length, ...level.flat(), q.from ?? 0, to, q.steps ?? 120); if (t.some((x) => Math.abs(x) > 1e30)) throw new Error("One of those numbers is too big to be real.");
  const o = e.guard(() => e.lend([Float64Array.from(t)], (p) => e.out((e.x as unknown as { shake_run(p: number, n: number): number }).shake_run(p, t.length)))); if (!o.every(Number.isFinite)) throw new Error("Those numbers are too big or too small to work with."); let i = 0; const n = () => o[i++], [places, members, miss, notes] = [n(), n(), n(), n()];
  return { miss, notes: Array.from({ length: notes }, () => ({ hz: n(), part: n(), carries: n() })), rows: Array.from({ length: n() }, () => ({ hz: n(), moves: n(), stress: n(), felt: n() })), places: Array.from({ length: places }, () => ({ moves: n(), movesAt: n(), felt: n(), feltAt: n() })), members: Array.from({ length: members }, () => ({ stress: n(), at: n() })) };
}
