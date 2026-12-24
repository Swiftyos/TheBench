// Which things are stuck to which, and how much room they take up. For blocks that close things in, or have to see past one to another.
import type { Kernel } from "../../geometry";
import { join, shapeOf, type Solid } from "../../machine/solid";
import { add, flip, sub, times, turned, type Vec } from "../../sim/engine";
import { under, type Draft } from "../rig";
import { meet } from "../shelf";
import type { Mate, Pose, Thing } from "../types";
import { HERE } from "./bits";

export type Box = { lo: Vec; hi: Vec };
export type Stood = { s: Solid; pose: Pose };
/** The hard pieces of something, where it stands. What bends gives way. */
export const hardOf = (t: Thing, pose: Pose): Stood[] => t.pieces.filter((p) => !p.soft).map((p) => ({ s: join(...p.bits.map((b) => b.s)), pose: under(pose, p.pose) }));
/** The box round some solids, square to the design. */
export function boxOf(k: Kernel, l: Stood[]): Box { const lo: Vec = [Infinity, Infinity, Infinity], hi: Vec = [-Infinity, -Infinity, -Infinity]; for (const { s, pose } of l) { const p = shapeOf(k, s).positions; for (let i = 0; i < p.length; i += 3) { const v = add(pose.at, turned(pose.turn, [p[i], p[i + 1], p[i + 2]])); for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], v[a]); hi[a] = Math.max(hi[a], v[a]); } } } return { lo, hi }; }
/** The way something stands, seen from something else. */
export const seenFrom = (on: Pose, p: Pose): Pose => { const R = flip(on.turn); return { at: turned(R, sub(p.at, on.at)), turn: times(R, p.turn) }; };

/** Things that are plugged or pushed onto each other and so move as one, each with how it stands against the first. What was left free gets its place from the ports that meet, not from where it was laid. */
export type Lot = { first: Thing; of: { thing: Thing; pose: Pose }[] };
export function lotsOf(d: Pick<Draft, "things"> & { mates: Mate[] }, which: (id: string) => boolean): Lot[] {
  const by = new Map(d.things.filter((t) => which(t.thing.id)).map((t) => [t.thing.id, t])), seen = new Set<string>(), out: Lot[] = []; const heavy = [...by.values()].sort((a, b) => kg(b.thing) - kg(a.thing));
  for (const { thing: first } of heavy) { if (seen.has(first.id)) continue; seen.add(first.id); const of = [{ thing: first, pose: HERE }]; for (let i = 0; i < of.length; i++) for (const m of d.mates) { if (m.loose || m.joint) continue; const me = of[i], [mine, its] = m.a[0] === me.thing.id ? [m.a, m.b] : m.b[0] === me.thing.id ? [m.b, m.a] : [null, null]; if (!mine || !its || seen.has(its[0]) || !by.has(its[0])) continue; const t = by.get(its[0])!.thing; seen.add(t.id); of.push({ thing: t, pose: meet(me.thing.ports.find((p) => p.id === mine[1])!, t.ports.find((p) => p.id === its[1])!, { on: me.pose }) }); } out.push({ first, of }); }
  return out;
}
const kg = (t: Thing) => t.pieces.reduce((a, p) => a + (p.soft ? 0 : p.kg), 0);
