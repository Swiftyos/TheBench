// Flat panels joined to each other: what every joint between them carries, how far the whole thing gives, and whether it's one thing at all. The page's side of engine/src/panes.rs.
// mm, N, N·m, GPa and kg/m³, in the design's own directions, as in the core's contract.
import type { Six } from "../core/types";
import type { V2 } from "../machine/solid";
import type { Engine, Vec } from "./engine";

/** One panel: a corner of its middle plane, two ways along it, how big and how thick. `line` and `holes` are where there's stuff, in its own directions. Left out, it's the whole rectangle. */
export type Pane = { at: Vec; u: Vec; v: Vec; size: V2; t: number; stuff: { e: number; nu: number; rho: number }; line?: readonly V2[]; holes?: readonly (readonly V2[])[] };
/** Something stuck fast to a panel, there or a little way off it, over a patch this far from its middle to its rim. */
export type Spot = { on: number; at: Vec; r: number };
/** A joint. `z` goes from the first into the second, the way a screw does, `x` lies across the joint, and it reaches `long` mm each way along it. `slide` is N/m along x and y, `pull` N/m along z, `turn` N·m a radian about x, about the joint's own line, and about z. */
export type Link = { a: number; b: number; at: Vec; x: Vec; z: Vec; long: number; slide: number; pull: number; turn: Vec };
export type Moment = { on: { spot: Spot; f: Vec; m: Vec }[]; /** What it weighs, m/s². Only something on feet cares. */ g: Vec; spin: Vec };
export type PanesAsk = { panes: readonly Pane[]; links: readonly Link[]; /** Where it stands on the floor, and how well that grips. */ feet: readonly { spot: Spot; mu: number }[]; /** Where somebody wants to know how far it moves. */ spots: readonly Spot[]; /** About how big an oblong of the grid is, mm. At nought every panel is one stiff thing, and only the joints give. That's a quick look: in 18 mm plywood its joints came out within about an eighth of the real ones, and its `work` is nought. */ cell: number; /** What holds all of it up if somebody asks when it leans over: its feet, or one place that is fixed for good. */ base?: "feet" | Spot; cases: readonly Moment[] };
/** One moment. `links`: what each joint passes from its second panel to its first, along x, along the joint and along z (above nought, it's being pulled apart), and the twists about them. The first panel gets that push, and the second the opposite. */
export type PanesTold = { links: Six[]; feet: Vec[]; /** Above nought, it tips over: the twist the floor can't stop, next to how hard it presses times how wide it stands. */ tips: number; /** How many times bigger its pushes could get before all of it leans over sideways, joints and all. Infinity if nothing squashes it, or nobody asked. */ leans: number; /** How far each spot moves and turns, mm and radians. Only the differences mean anything. */ moved: { by: Vec; turn: Vec }[]; /** MPa in the hardest-worked part of each panel, away from sharp corners. */ work: number[] };

/** Works out every moment. Throws, in plain words, if the panels aren't all held to each other. */
export function panes(e: Engine, q: PanesAsk): { kg: number; cases: PanesTold[] } {
  const m = (v: Vec): Vec => [v[0] / 1000, v[1] / 1000, v[2] / 1000], spot = (s: Spot) => [s.on, ...m(s.at), s.r / 1000], loop = (l: readonly V2[]) => [l.length, ...l.flatMap((p) => [p[0] / 1000, p[1] / 1000])];
  const t = [q.panes.length, ...q.panes.flatMap((p) => [...m(p.at), ...p.u, ...p.v, p.size[0] / 1000, p.size[1] / 1000, p.t / 1000, p.stuff.e * 1e9, p.stuff.nu, p.stuff.rho, ...(p.line ? [1 + (p.holes?.length ?? 0), ...loop(p.line), ...(p.holes ?? []).flatMap(loop)] : [0])]), q.links.length, ...q.links.flatMap((l) => [l.a, l.b, ...m(l.at), ...l.x, ...l.z, l.long / 1000, l.slide, l.slide, l.pull, ...l.turn]),
    q.feet.length, ...q.feet.flatMap((f) => [...spot(f.spot), f.mu]), q.spots.length, ...q.spots.flatMap(spot), q.cell / 1000, ...(q.base === undefined ? [0] : q.base === "feet" ? [1] : [2, ...spot(q.base)]), q.cases.length, ...q.cases.flatMap((c) => [...c.g, ...c.spin, c.on.length, ...c.on.flatMap((o) => [...spot(o.spot), ...o.f, ...o.m])]), 1];
  const o = e.guard(() => e.lend([Float64Array.from(t)], (p) => e.out((e.x as unknown as { panes_solve(p: number, n: number): number }).panes_solve(p, t.length)))); let i = 0; const n = () => o[i++], v = (k = 1): Vec => [n() * k, n() * k, n() * k], kg = n();
  return { kg, cases: q.cases.map(() => ({ links: q.links.map((): Six => [n(), n(), n(), n(), n(), n()]), feet: q.feet.map(() => v()), tips: n(), leans: n(), moved: q.spots.map(() => ({ by: v(1000), turn: v() })), work: q.panes.map(() => n() / 1e6) })) };
}
/** How far spot `b` moves, as seen by somebody standing on spot `a`, mm. */
export const between = (c: PanesTold, s: readonly Spot[], a: number, b: number): Vec => { const p = c.moved[a], q = c.moved[b], r = [0, 1, 2].map((k) => s[b].at[k] - s[a].at[k]), w = p.turn; return [q.by[0] - p.by[0] - (w[1] * r[2] - w[2] * r[1]), q.by[1] - p.by[1] - (w[2] * r[0] - w[0] * r[2]), q.by[2] - p.by[2] - (w[0] * r[1] - w[1] * r[0])]; };
