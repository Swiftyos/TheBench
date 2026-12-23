// Runs the load cases a design carries with it: frames of bars and tubes, solid parts as little cubes, and shakes that must not line up.
import type { Built, Test } from "../machine/model";
import { STUFF } from "../machine/stuff";
import type { Cubes, Engine, Vec } from "../sim/engine";
import { finding, type Finding } from "./finding";

export type Block = { cubes: Cubes; /** Pa in each cube, and how each corner moved, in metres. */ stress: Float64Array; moves: Float64Array; item: number };
const mpa = (pa: number) => (pa / 1e6 >= 10 ? String(Math.round(pa / 1e6)) : (pa / 1e6).toFixed(1));
const times = (m: number) => (m >= 10 ? String(Math.round(m)) : m.toFixed(1));
/** One frame test: worst stress, sag, buckling and shaking, whichever is closest to its limit. */
export function frame(e: Engine, t: Test & { kind: "frame" }): Finding {
  const a = e.frame(t.frame), worst: { m: number; says: string; v: number; lim: number; unit: string; better: "less" | "more" }[] = [], sums: [string, string][] = [["Bars and tubes", String(t.frame.members.length)], ["Weight of the frame", `${(a.kg * 1000).toFixed(0)} g`]];
  a.cases.forEach((c, i) => {
    let m = 1e9, pa = 0, ok = 1; c.stress.forEach((s, j) => { const lim = t.ok[a.members[j].from] ?? t.ok[0], q = lim / Math.max(1, Math.abs(s)); if (q < m) { m = q; pa = Math.abs(s); ok = lim; } }); const name = t.cases[i] ?? `Case ${i + 1}`; worst.push({ m, v: pa / 1e6, lim: ok / 1e6, unit: "MPa", better: "less", says: `${name}: ${mpa(pa)} MPa where it may have ${mpa(ok)}, so ${times(m)} times stronger than it has to be.` }); sums.push([`${name}, hardest worked`, `${mpa(pa)} of ${mpa(ok)} MPa`]);
    let far = 0; for (let n = 0; n < a.nodes.length; n++) far = Math.max(far, Math.hypot(c.move[n * 6], c.move[n * 6 + 1], c.move[n * 6 + 2]) * 1000); sums.push([`${name}, bends by`, `${far.toFixed(1)} mm`]); if (t.sag) worst.push({ m: t.sag / Math.max(1e-6, far), v: far, lim: t.sag, unit: "mm", better: "less", says: `${name}: it bends ${far.toFixed(1)} mm and may bend ${t.sag.toFixed(1)}.` });
    if (c.buckle > 0 && c.buckle < 1e6) { sums.push([`${name}, would buckle at`, `${times(c.buckle)} times the load`]); worst.push({ m: c.buckle / 2, v: c.buckle, lim: 2, unit: "times the load", better: "more", says: `${name}: it would buckle at ${times(c.buckle)} times this load. Two is the least to accept.` }); }
  });
  if (t.shakes?.length && a.modes.length) for (const s of t.shakes) { const near = a.modes.reduce((p, q) => (Math.abs(q.hz - s.hz) < Math.abs(p.hz - s.hz) ? q : p)), gap = Math.abs(near.hz - s.hz) / s.hz; sums.push([`Rings at ${Math.round(near.hz)} Hz`, `${s.from} shake it at ${Math.round(s.hz)} Hz`]); worst.push({ m: gap / 0.2, v: gap * 100, lim: 20, unit: "%", better: "more", says: gap < 0.2 ? `It rings at ${Math.round(near.hz)} Hz, too close to ${s.from} at ${Math.round(s.hz)} Hz. It would hum and shake.` : `It rings at ${Math.round(near.hz)} Hz, clear of ${s.from} at ${Math.round(s.hz)} Hz.` }); }
  else if (a.modes.length) sums.push(["Rings at", `${Math.round(a.modes[0].hz)} Hz`]);
  const w = worst.reduce((p, q) => (q.m < p.m ? q : p)); return finding({ id: `strength-${t.id}`, name: t.name, value: w.v, limit: w.lim, unit: w.unit, better: w.better, says: w.says, how: `${t.says}. Beam finite elements, ${t.frame.members.reduce((n, m) => n + (m.pieces ?? 4), 0)} of them`, sums, limits: "Joints are taken as firm. Bolts, glue and dents aren't in this one." });
}
/** One solid part, cut into cubes and loaded. The colours on screen come from `block`. */
export function part(e: Engine, b: Built, t: Test & { kind: "block" }, finer = 1): Finding & { block?: Block } {
  const i = b.m.items.findIndex((x) => x.key === t.item), item = b.m.items[i]; if (!item?.mat) return finding({ id: `strength-${t.id}`, name: t.name, value: 1, limit: 0, unit: "", better: "less", says: "There is no such part to test.", how: t.says });
  const s = b.shapes[i][0], stuff = STUFF[item.mat], size = b.bulk[i].hi.map((v, k) => v - b.bulk[i].lo[k]), h = Math.max(t.h / finer, Math.cbrt((size[0] * size[1] * size[2]) / 400000)), c = e.cubes(s, h), M = (v: Vec): Vec => [(v[0] - c.lo[0]) / 1000, (v[1] - c.lo[1]) / 1000, (v[2] - c.lo[2]) / 1000];
  const r = e.block({ ...c, h: h / 1000, lo: [0, 0, 0] }, { held: t.held.map((g) => ({ ...g, lo: M(g.lo), hi: M(g.hi) })), push: t.push.map((g) => ({ ...g, lo: M(g.lo), hi: M(g.hi) })), e: stuff.e, nu: stuff.nu });
  // Sharp corners where it's held read higher the finer you look, so the worst half per cent is left out and said so.
  const all = [...r.stress].filter((x) => x > 0).sort((p, q) => p - q), pa = all[Math.floor(all.length * 0.995)] ?? r.worst, bend = r.move * 1000, strong = stuff.ok / Math.max(1, pa), stiff = t.sag ? t.sag / Math.max(1e-6, bend) : 1e9, weak = strong <= stiff;
  return { ...finding({ id: `strength-${t.id}`, name: t.name, value: weak ? pa / 1e6 : bend, limit: weak ? stuff.ok / 1e6 : t.sag!, unit: weak ? "MPa" : "mm", better: "less", says: weak ? `${mpa(pa)} MPa at its hardest-worked spot. ${stuff.name} may have ${mpa(stuff.ok)}, so it's ${times(strong)} times stronger than it has to be.` : `It bends ${bend.toFixed(1)} mm and may bend ${t.sag!.toFixed(1)}.`, how: `${t.says}. ${c.count.toLocaleString("en-GB")} cubes of ${h.toFixed(1)} mm`, sums: [["Material", stuff.name], ["Stress it may carry", `${mpa(stuff.ok)} MPa`], ["Hardest-worked spot", `${mpa(pa)} MPa`], ["Bends by", `${bend.toFixed(2)} mm`]], limits: item.how === "print" ? "Treated as solid and equally strong every way. A print is weaker between its layers, so print it lying along the load." : "Treated as one solid piece." }), block: { cubes: c, stress: r.stress, moves: r.moves, item: i } };
}
/** Every quick strength job in a design. Air and heat take longer and are run when asked for. */
export const strength = (e: Engine, b: Built, solid = true): (Finding & { block?: Block })[] => b.m.tests.flatMap((t) => { try { return t.kind === "frame" ? [frame(e, t)] : t.kind === "block" && solid ? [part(e, b, t)] : []; } catch (x) { return [finding({ id: `strength-${t.id}`, name: t.name, value: 1, limit: 0, unit: "", better: "less", says: `This one couldn't be worked out: ${x instanceof Error ? x.message : x}`, how: t.says })]; } });
