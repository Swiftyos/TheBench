// Held on: every part has to touch something that holds it, and everything that turns or slides needs something to turn or slide on.
import type { Kernel } from "../geometry";
import { restOf, type Built, type Item } from "../machine/model";
import { bodies, dangling, gap, jointName, plain } from "./clash";
import { finding, type Finding } from "./finding";

/** Parts that touch nothing on their own link: which ones hang together, how far off the nearest thing is, and what that is. */
export type Loose = { link: number; items: number[]; gap: number; near: number };
export type Held = { loose: Loose[]; /** Links with nothing between them and whatever carries them. */ bare: { link: number; gap: number; near: [number, number] | null }[]; n: number };
/** Two parts this close, in mm, count as touching: a servo in its pocket has a quarter of a millimetre all round. */
export const TOUCH = 0.6;
/** How far to look for the nearest thing, and how wide a gap glue, foam tape or a clamp takes up when that's what a part says it's held by. */
const FAR = 12, FILL = 1.5;
/** Goes round things on other links, so those are what carry it. */
const BAND = /^(belt|track|chain|cable|cord|rope|string)/;
/** Ways to stay put without being pressed against anything: it stands, hangs, lifts out, or has a loose end through a hole. */
const EASY = /\b(stands?|sits?|rests?|hangs?|lifts?|slid|slides?|through (a|both|its)|loose enough|nothing|pushrod|bend)\b/i;
/** How far from the next thing a part may be before it hangs in the air, going by what it says holds it. */
const may = (i: Item, touch: number) => (!i.fix ? touch : EASY.test(i.fix) ? Infinity : FILL);

export function held(kernel: Kernel, b: Built, o: { touch?: number } = {}): Held {
  const { items, links } = b.m, touch = o.touch ?? TOUCH, bin: { delete(): void }[] = [], all = bodies(kernel, b, bin, { at: restOf(links), every: true }), known = new Map<number, number>(), N = items.length, slack = dangling(b);
  try {
    /** How far apart two parts are, or infinity if it's further than `most`. Once two are known to touch, how closely doesn't matter. */
    const away = (a: number, c: number, most: number): number => { const A = all[a], C = all[c]; if (!A || !C) return Infinity; const k = a < c ? a * N + c : c * N + a, was = known.get(k); if (was !== undefined && (was < Infinity || most <= touch)) return was; const g = gap(A, C, most, touch); known.set(k, g); return g; };
    const loose: Loose[] = [], bare: Held["bare"] = [], of = links.map((_, l) => items.flatMap((it, n) => (it.link === l && all[n] ? [n] : []))), size = (n: number) => b.bulk[n].volume, sum = (g: number[]) => g.reduce((s, n) => s + size(n), 0), near = (g: number[], to: number[]) => { let gap = Infinity, near = -1; for (const a of g) for (const c of to) { const d = away(a, c, Math.min(FAR, gap)); if (d < gap) { gap = d; near = c; } } return { gap, near }; };
    of.forEach((mine, link) => {
      const left = new Set(mine), groups: number[][] = []; while (left.size) { const first = left.values().next().value as number, group = [first], todo = [first]; left.delete(first); while (todo.length) { const a = todo.pop()!; for (const c of [...left]) if (away(a, c, touch) < Infinity) { left.delete(c); group.push(c); todo.push(c); } } groups.push(group); }
      if (groups.length < 2) return; const big = groups.reduce((p, q) => (sum(q) > sum(p) ? q : p));
      for (const g of groups) { if (g === big || g.every((n) => items[n].own)) continue; const main = g.reduce((p, q) => (size(q) > size(p) ? q : p)), here = near(g, mine.filter((n) => !g.includes(n))); if (here.gap <= Math.max(...g.map((n) => may(items[n], touch)))) continue;
        // A belt goes round wheels that are links of their own.
        if (g.some((n) => BAND.test(items[n].type)) && near([main], items.flatMap((x, n) => (x.link !== link && all[n] ? [n] : []))).gap <= FILL) continue; loose.push({ link, items: g, ...here }); }
    });
    links.forEach((l, link) => { if (l.parent < 0 || l.joint === "free" || !of[link].length || slack.has(link)) return; let up = l.parent; while (!of[up].length && links[up].parent >= 0) up = links[up].parent; if (!of[up].length || of[link].some((n) => items[n].fix && EASY.test(items[n].fix!))) return;
      let far = Infinity, pair: [number, number] | null = null; for (const a of of[link]) for (const c of of[up]) { const d = away(a, c, Math.min(FAR, far)); if (d < far) { far = d; pair = [a, c]; if (d <= touch) return; } } bare.push({ link, gap: far, near: pair }); });
    return { loose, bare, n: all.filter(Boolean).length };
  } finally { for (const m of bin) m.delete(); }
}

/** The same as rows for the screen: one for each part or joint that hangs in the air, or one that says nothing does. */
export function holds(kernel: Kernel, b: Built): Finding[] {
  const h = held(kernel, b), { items, links } = b.m, seen = new Set<string>(), rows: Finding[] = [], how = `Every part measured against its neighbours. ${TOUCH} mm or closer counts as touching`, off = (g: number) => `${g < 10 ? g.toFixed(1) : Math.round(g)} mm`;
  for (const l of h.loose) { const main = l.items.reduce((p, q) => (b.bulk[q].volume > b.bulk[p].volume ? q : p)), id = items[main].type; if (seen.has(id)) continue; seen.add(id);
    rows.push(finding({ id: `loose-${id}`, ...(items[main].piece ? { piece: items[main].piece } : {}), name: items[main].name, value: Math.min(FAR, l.gap), limit: TOUCH, unit: "mm", better: "less", says: l.near < 0 ? `Nothing holds the ${plain(items[main])}: there's nothing within ${FAR} mm of it. It needs a bracket, or a place on something that's already held.` : `The ${plain(items[main])} hangs in the air, ${off(l.gap)} from the ${plain(items[l.near])}. Move it up against that, or put a bracket between them.`, how })); }
  for (const j of h.bare) rows.push(finding({ id: `bare-${links[j.link].name}`, name: `${jointName(links[j.link].name).replace(/^./, (c) => c.toUpperCase())}, what carries it`, value: Math.min(FAR, j.gap), limit: TOUCH, unit: "mm", better: "less", says: `Nothing carries the ${jointName(links[j.link].name)}. ${j.near ? `The closest two parts, the ${plain(items[j.near[0]])} and the ${plain(items[j.near[1]])}, are ${off(j.gap)} apart.` : "There's nothing near it."} It needs a shaft, a pin or a rail between them.`, how }));
  return rows.length ? rows : [finding({ id: "held", name: "Everything is held", value: h.n, limit: Math.max(1, h.n), unit: "parts", better: "more", says: `All ${h.n} parts touch something that holds them, and every joint has something to turn or slide on.`, how })];
}
