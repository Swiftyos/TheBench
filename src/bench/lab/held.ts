// Held on: every part has to touch something that holds it, and everything that turns or slides needs something to turn or slide on.
import type { Kernel } from "../geometry";
import { restOf, type Built } from "../machine/model";
import { add, euler, times, turned, type Vec } from "../sim/engine";
import { finding, type Finding } from "./finding";
import { jointName } from "./clash";

type Man = any;
type Body = { man: Man; lo: Vec; hi: Vec; mm3: number };
/** Parts that touch nothing on their own link: which ones hang together, how far off the nearest thing is, and what that is. */
export type Loose = { link: number; items: number[]; gap: number; near: number };
export type Held = { loose: Loose[]; /** Links with nothing between them and whatever carries them. */ bare: { link: number; gap: number; near: [number, number] | null }[]; n: number };
/** Two parts this close, in mm, count as touching: a servo in its pocket has a quarter of a millimetre all round. */
export const TOUCH = 0.6;
const FAR = 12;

export function held(kernel: Kernel, b: Built, o: { touch?: number } = {}): Held {
  const { Manifold, Mesh } = kernel.m as any, { items, links } = b.m, touch = o.touch ?? TOUCH, bin: Man[] = [], keep = (m: Man): Man => { bin.push(m); return m; }, rest = restOf(links);
  try {
    const all = items.map((it, n): Body | null => { const l = rest[it.link], R = times(l.turn, euler(it.turn)), t = add(l.at, turned(l.turn, it.at)); if (!b.shapes[n].length) return null;
      try { const bits = b.shapes[n].map((s) => keep(new Manifold(new Mesh({ numProp: 3, vertProperties: s.positions, triVerts: s.triangles })))), man = keep((bits.length > 1 ? keep(Manifold.union(bits)) : bits[0]).transform([R[0], R[3], R[6], 0, R[1], R[4], R[7], 0, R[2], R[5], R[8], 0, t[0], t[1], t[2], 1])); if (man.isEmpty()) return null; const { min, max } = man.boundingBox(); return { man, lo: min, hi: max, mm3: man.volume() }; } catch { return null; } });
    const known = new Map<number, number>(), key = (a: number, c: number) => (a < c ? a * 1e4 + c : c * 1e4 + a);
    /** How far apart two parts are, or infinity if it's further than `most`. */
    const apart = (a: number, c: number, most: number): number => { const A = all[a], C = all[c]; if (!A || !C || [0, 1, 2].some((i) => A.lo[i] > C.hi[i] + most || C.lo[i] > A.hi[i] + most)) return Infinity; const k = key(a, c), was = known.get(k); if (was !== undefined && (was < Infinity || most <= touch)) return was; const g = A.man.minGap(C.man, most) as number, out = g >= most - 1e-6 ? Infinity : g; known.set(k, out); return out; };
    const loose: Loose[] = [], bare: Held["bare"] = [], of = links.map((_, l) => items.flatMap((it, n) => (it.link === l && all[n] ? [n] : [])));
    of.forEach((mine, link) => {
      const left = new Set(mine), groups: number[][] = []; while (left.size) { const first = left.values().next().value as number, group = [first], todo = [first]; left.delete(first); while (todo.length) { const a = todo.pop()!; for (const c of [...left]) if (apart(a, c, touch) < Infinity) { left.delete(c); group.push(c); todo.push(c); } } groups.push(group); }
      if (groups.length < 2) return; const big = groups.reduce((p, q) => (q.reduce((s, n) => s + all[n]!.mm3, 0) > p.reduce((s, n) => s + all[n]!.mm3, 0) ? q : p));
      for (const g of groups) { if (g === big || g.every((n) => items[n].own)) continue; let gap = Infinity, near = -1; for (const a of g) for (const c of mine) if (!g.includes(c)) { const d = apart(a, c, FAR); if (d < gap) { gap = d; near = c; } } loose.push({ link, items: g, gap, near }); }
    });
    links.forEach((l, link) => { if (l.parent < 0 || l.joint === "free" || !of[link].length || !of[l.parent].length) return; let gap = Infinity, near: [number, number] | null = null; for (const a of of[link]) { for (const c of of[l.parent]) { const d = apart(a, c, gap === Infinity ? FAR : gap); if (d < gap) { gap = d; near = [a, c]; if (d < touch) return; } } } bare.push({ link, gap, near }); });
    return { loose, bare, n: all.filter(Boolean).length };
  } finally { for (const m of bin) m.delete(); }
}

/** The same as rows for the screen: one for each part or joint that hangs in the air, or one that says nothing does. */
export function holds(kernel: Kernel, b: Built): Finding[] {
  const h = held(kernel, b), { items, links } = b.m, seen = new Map<string, number>(), rows: Finding[] = [], how = `Every part measured against its neighbours. ${TOUCH} mm or closer counts as touching`, away = (g: number) => (g === Infinity ? "nothing within reach" : `${g < 10 ? g.toFixed(1) : Math.round(g)} mm`);
  for (const l of h.loose) { const main = l.items.reduce((p, q) => (b.bulk[q].hi.reduce((a, v, k) => a * (v - b.bulk[q].lo[k]), 1) > b.bulk[p].hi.reduce((a, v, k) => a * (v - b.bulk[p].lo[k]), 1) ? q : p)), id = items[main].type; if (seen.has(id)) { seen.set(id, seen.get(id)! + 1); continue; } seen.set(id, 1);
    rows.push(finding({ id: `loose-${id}`, name: items[main].name, value: Math.min(FAR, l.gap), limit: TOUCH, unit: "mm", better: "less", says: l.near < 0 ? `Nothing holds the ${items[main].name.toLowerCase()}: there's ${away(l.gap)}.` : `The ${items[main].name.toLowerCase()} hangs in the air, ${away(l.gap)} from the ${items[l.near].name.toLowerCase()}.`, how })); }
  for (const j of h.bare) rows.push(finding({ id: `bare-${links[j.link].name}`, name: `${jointName(links[j.link].name).replace(/^./, (c) => c.toUpperCase())}, what it turns on`, value: Math.min(FAR, j.gap), limit: TOUCH, unit: "mm", better: "less", says: `Nothing carries this joint. ${j.near ? `The closest two parts are ${away(j.gap)} apart: the ${items[j.near[0]].name.toLowerCase()} and the ${items[j.near[1]].name.toLowerCase()}.` : "It has no shaft, pin or bearing."}`, how }));
  return rows.length ? rows : [finding({ id: "held", name: "Everything is held", value: h.n, limit: Math.max(1, h.n), unit: "parts", better: "more", says: `All ${h.n} parts touch something that holds them, and every joint has something to turn on.`, how })];
}
