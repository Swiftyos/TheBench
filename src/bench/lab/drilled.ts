// What a hole takes out of a beam or a board. The design's own strength sums are for whole timber, so a piece that was drilled later is judged again on what the hole leaves.
import type { Built, Item } from "../machine/model";
import { add, dot, len, mul, sub, turned, type Vec } from "../sim/engine";
import { type Finding, finding } from "./finding";
import { spotOf } from "./stack/shapes";

/** How hard a short length of a frame works under one load: what the piece is called, its two ends in mm, and its stress with what it may have, MPa. */
export type Works = { name: string; a: Vec; b: Vec; pa: number; may: number };
/** What a sum for a whole frame found along every piece, kept beside the finding that gives only the worst of it. */
export const worked = new WeakMap<Finding, Works[]>();

/** A round hole in the part's own frame: the middle of it, the way it goes, how long and how wide it is. */
export type Drilled = { at: Vec; way: Vec; len: number; mm: number };
/** What a piece is called in a sum about it: "bearer" for the bearer under the seat, and "axle beam" for the second kind of axle beam too. */
const called = (i: Item) =>
  i.name
    .split(",")[0]
    .replace(/ [B-K]$/, "")
    .replace(/\s(under|between|behind|round|of|for|with|in|at|on)\s.*$/i, "")
    .toLowerCase();
/** The share of a piece's strength in bending that's left where it's drilled. `size` is what it measures across, first along the holes. Each hole is a strip out of that: how far off the middle, how wide, and from where to where along itself. It's bent both ways, and the worse one counts. */
export function leaves(size: [number, number], holes: { off: number; mm: number; from: number; to: number }[]): number {
  const N = 80,
    cells: [number, number][] = [];
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const u = ((i + 0.5) / N - 0.5) * size[0],
        v = ((j + 0.5) / N - 0.5) * size[1];
      if (!holes.some((h) => Math.abs(v - h.off) < h.mm / 2 && u > h.from && u < h.to)) cells.push([u, v]);
    }
  if (cells.length < 4) return 0.01;
  const one = (size[0] * size[1]) / N ** 2;
  return Math.max(
    0.01,
    Math.min(
      ...[0, 1].map((k) => {
        const mid = cells.reduce((a, c) => a + c[k], 0) / cells.length,
          own = (size[k] / N) ** 2 / 12, // each cell's own share, so a whole piece comes out exact
          I = cells.reduce((a, c) => a + (c[k] - mid) ** 2 + own, 0) * one,
          far = size[k] / 2 + Math.abs(mid);
        return I / far / ((size[1 - k] * size[k] ** 2) / 6);
      }),
    ),
  );
}
/** Every stress a finding gives, with what the piece may have. */
const stresses = (f: Finding) => [...(f.unit === "MPa" && f.better === "less" ? [[f.value, f.limit]] : []), ...(f.sums ?? []).flatMap(([k, v]) => (/stress/i.test(k) ? [...v.matchAll(/([\d.]+) of ([\d.]+) MPa/g)].map((m) => [Number(m[1]), Number(m[2])]) : []))] as [number, number][];
/** One finding for each kind of piece that was drilled after it was designed. `had` is what the design worked out for whole pieces. */
export function drilled(b: Built, had: Finding[], bores: Map<string, Drilled[]>): Finding[] {
  const out = new Map<string, Finding>(),
    { items } = b.m;
  items.forEach((it, i) => {
    if (it.how === "buy" || it.own) return;
    const { lo, hi, volume } = b.bulk[i],
      size = [0, 1, 2].map((k) => hi[k] - lo[k]),
      long = size.indexOf(Math.max(...size));
    if (volume < size[0] * size[1] * size[2] * 0.75) return; // a tube or a frame bends another way
    const holes = bores.get(it.key) ?? [];
    if (!holes.length) return;
    // A sum for the whole frame gives its hardest-worked piece, so no other piece has more than that.
    const about = had.filter((f) => new RegExp(`\\b${called(it)}s?\\b`, "i").test(`${f.name} ${f.says}`) || /hardest-worked/.test(f.says)),
      most = about.flatMap(stresses).reduce((a, q) => (q[0] / q[1] > a[0] / a[1] ? q : a), [0, 1]),
      // Where the frame was worked out along its whole length, only the stretch the hole is in counts.
      along = about.flatMap((f) => worked.get(f) ?? []).filter((q) => q.name === it.name.replace(/ [B-K](?=,|$)/, "")),
      here = spotOf(b, it),
      nearby = (p: Vec): [number, number] => {
        const near = along.filter((q) => {
          const v = sub(q.b, q.a),
            t = Math.max(0, Math.min(1, dot(sub(p, q.a), v) / Math.max(1e-9, dot(v, v))));
          return len(sub(p, add(q.a, mul(v, t)))) < Math.max(...size.filter((_, k) => k !== long));
        });
        return near.length ? near.map((q): [number, number] => [q.pa, q.may]).reduce((a, q) => (q[0] / q[1] > a[0] / a[1] ? q : a)) : [most[0], most[1]];
      };
    // What's taken out and what it has to stand there, at the worst place along it.
    let [left, mm, x, may] = [1, 0, 0, 1];
    for (const h of holes) {
      const k = [0, 1, 2].find((q) => q !== long && Math.abs(h.way[q]) > 0.9);
      if (k === undefined) continue;
      const w = 3 - long - k,
        mid = (lo[k] + hi[k]) / 2,
        beside = holes.filter((g) => Math.abs(g.way[k]) > 0.9 && Math.abs(g.at[long] - h.at[long]) < g.mm).map((g) => ({ mm: g.mm, off: g.at[w] - (lo[w] + hi[w]) / 2, from: g.at[k] - g.len / 2 - mid, to: g.at[k] + g.len / 2 - mid })),
        share = leaves([size[k], size[w]], beside),
        [pa, ok] = nearby(add(here.t, turned(here.R, h.at)));
      if (share < 1 && pa / ok / share > x / may / left) [left, mm, x, may] = [share, Math.max(...beside.map((g) => g.mm)), pa, ok];
    }
    if (left >= 1 || !x) return;
    const f = finding({
      id: `drilled-${it.type}`,
      name: `${it.name.split(",")[0]}, where it's drilled`,
      value: x / left,
      limit: may,
      unit: "MPa",
      better: "less",
      says: `Its ${mm} mm holes leave ${Math.round(left * 100)}% of its strength there. Fully loaded it's stressed to ${(x / left).toFixed(1)} MPa, and it may have ${may.toFixed(1)}.`,
      how: `The most stress ${along.length ? "near the hole" : "anywhere in the piece"}, over the share of it that the holes leave`,
      sums: [
        ["Stress in whole wood", `${x.toFixed(1)} MPa`],
        ["Left beside the holes", `${Math.round(left * 100)}%`],
      ],
      source: "EN 1995-1-1, 5.2: holes count as wood that isn't there",
      limits: along.length ? "The stress is the most in the stretch of the piece the hole is in, from one joint to the next." : "It takes the worst stress in the piece as if it were right beside the hole.",
    });
    const was = out.get(it.type);
    if (!was || was.value < f.value) out.set(it.type, f);
  });
  return [...out.values()];
}
