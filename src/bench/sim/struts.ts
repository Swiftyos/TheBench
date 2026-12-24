// Which struts a flat part should have, where they go and how wide they are: the page's side of engine/src/struts.rs. Lengths in mm, forces in N, twists in Nm.
import { Engine, type Vec } from "./engine";
export type P2 = [number, number];
/** What a place can't do: slide along x, y or z, or turn about them. */
const AXES = ["x", "y", "z", "rx", "ry", "rz"] as const;
export type Axis = (typeof AXES)[number];
export const FIRM: readonly Axis[] = AXES, /** A bolt through a plate: it can't go anywhere, but it can turn. */ PINNED: readonly Axis[] = ["x", "y", "z"];
/** One push on one place. */
export type Push = { at: number; force: Vec; twist?: Vec };
export type Flat = {
  /** The places it has to reach, in its own plane. */ places: { at: P2; held?: readonly Axis[] }[];
  /** Every way it gets pushed. Each is a case of its own: they never cancel each other out. */ loads: Push[][];
  /** A place, a way, and how far it may move that way, mm. */ still?: { at: number; way: Vec; most: number }[];
  /** How thick the sheet, board or stick is. Left out: round rods. */ thick?: number;
  /** Thinnest and widest a strut may be, and the sizes a shop sells if not any will do. */ lo: number; hi: number; sold?: readonly number[];
  /** Pa and kg/m³. `ok` is the hardest it may be worked. */ stuff: { e: number; nu?: number; g?: number; rho: number; ok: number };
  /** What counts against it, in one kind of money or minutes: a kilo, a metre of strut, one more strut, one more joint, one more size to buy. */ price: { kg?: number; m?: number; each?: number; joint?: number; sort?: number };
  /** How many times the load it stands before it buckles. */ steady?: number;
  /** Where struts may go: down their middles inside `edge`, and `gap` clear of everything in `out`. `over` is how far their sides may stick out past the edge. Left out, as far as they like. */ room?: { edge?: P2[]; out?: P2[][]; gap?: number; over?: number };
  /** Its own weight and swing in each case of `loads`, in the same order: what it feels at `about` (weight and speeding up together, m/s²), how fast it turns (rad/s) and how fast that grows. `free`: nothing holds it, so all that's worked out afresh from the pushes and from what it really weighs. */ own?: { g?: Vec; spin?: Vec; spinup?: Vec; about?: Vec; free?: boolean }[];
  /** Level ground it stands on by itself, anywhere between two places, and how well its feet grip. */ ground?: { y: number; from: number; to: number; grip: number };
  /** How far apart the places a new joint could go are to start with. Nought or left out: no new joints. */ web?: number; /** How long to go on looking for something cheaper: 1, all the way, if left out. A tenth is quicker and comes out a little dearer. */ effort?: number; /** An answer to a question much like this one, for the same places. Its struts are only sized again, which is far quicker, and everything is looked at afresh if they won't do. */ like?: Pick<Struts, "at" | "struts">;
};
export type Strut = { a: number; b: number; w: number };
export type Struts = { /** The places asked for, in the same order, then the joints it added. */ at: P2[]; struts: Strut[]; cost: number; kg: number; /** How near its limits it is, 1 being all the way. */ used: { strength: number; movement: number; buckling: number; standing: number }; /** How long it took: the sums it did, and what finding each next step took, in sums. */ tries: number };
const NONE: Vec = [0, 0, 0], m = (v: number) => v / 1000, pt = (p: P2) => [m(p[0]), m(p[1])], loop = (l: P2[]) => [l.length, ...l.flatMap(pt)];
/** How long the last question took, whether it had an answer or not, counted in `tries`. About 25 of them a millisecond on the page. */
export const tried = (e: Engine): number => (e.x as unknown as { struts_tried(): number }).struts_tried();
/** The cheapest set of struts that does what's asked. Throws, in plain words, if there isn't one. */
export function struts(f: Flat, e = Engine.now): Struts {
  if (!e) throw new Error("The physics engine isn't loaded yet."); const { stuff: s, price: p, room: r = {}, ground: g } = f;
  const t = [f.places.length, ...f.places.flatMap((x) => [...pt(x.at), (x.held ?? []).reduce((a, k) => a | (1 << AXES.indexOf(k)), 0)]), f.loads.length, ...f.loads.flatMap((l) => [0, 0, 0, l.length, ...l.flatMap((q) => [q.at, ...q.force, ...(q.twist ?? [0, 0, 0])])]), f.still?.length ?? 0, ...(f.still ?? []).flatMap((q) => [q.at, ...q.way, m(q.most)]),
    f.thick === undefined ? 1 : 0, m(f.thick ?? 0), m(f.lo), m(f.hi), f.sold?.length ?? 0, ...(f.sold ?? []).map(m), s.e, s.g ?? s.e / (2 * (1 + (s.nu ?? 0.3))), s.rho, s.ok, p.kg ?? 0, p.m ?? 0, p.each ?? 0, p.joint ?? 0, p.sort ?? 0, f.steady ?? 2, ...loop(r.edge ?? []), r.out?.length ?? 0, ...(r.out ?? []).flatMap(loop), m(r.gap ?? 0), ...(g ? [1, m(g.y), m(g.from), m(g.to), g.grip] : [0]), m(f.web ?? 0), r.over === undefined ? -1 : m(r.over), f.own?.length ?? 0, ...(f.own ?? []).flatMap((o) => [...(o.g ?? NONE), ...(o.spin ?? NONE), ...(o.spinup ?? NONE), ...(o.about ?? NONE).map(m), o.free ? 1 : 0]), f.effort ?? 1, ...loop(f.like?.at.slice(f.places.length) ?? []), f.like?.struts.length ?? 0, ...(f.like?.struts ?? []).flatMap((s) => [s.a, s.b, m(s.w)])];
  const o = e.guard(() => e.lend([Float64Array.from(t)], (q) => e.out((e.x as unknown as { struts_best(p: number, n: number): number }).struts_best(q, t.length)))); let i = 0; const n = () => o[i++], [cost, kg, strength, movement, buckling, standing, tries] = Array.from({ length: 7 }, n);
  return { at: Array.from({ length: n() }, (): P2 => [n() * 1000, n() * 1000]), struts: Array.from({ length: n() }, () => ({ a: n(), b: n(), w: n() * 1000 })), cost, kg, used: { strength, movement, buckling, standing }, tries };
}
