// Round shapes in paper and card that nobody has drawn flat: a dome or a ball is cut as gores, a cone or a drum as one piece that wraps round, and a closed end as a disc with tabs.
import type { Shape } from "../../geometry";
import type { Flat, Item } from "../model";
import type { V2 } from "../solid";
import { mm } from "./page";
import { volumeOf } from "./part";
import { boxOf, leaves } from "./read";

/** How far one edge goes under the next, for gores and for a wrap, and how long the tabs round an end are. */
export type Cuts = { lap: number; wrap: number; tab: number; /** The longest piece it can be cut in. */ longest: number; gores: (r: number) => number; /** Share of the way round that's really there. */ cover?: number };
const LAP = 8, PAPER: Cuts = { lap: LAP, wrap: 12, tab: 10, /* goes on A1 with room to spare */ longest: 800, gores: (r) => (r > 130 ? 16 : r > 40 ? 12 : 8) };
const far = (a: V2, b: V2) => Math.hypot(a[0] - b[0], a[1] - b[1]), last = <T>(l: T[]) => l[l.length - 1];
/** The part of a line between two heights. */
const between = (l: V2[], z0: number, z1: number): V2[] => { const out: V2[] = []; l.slice(1).forEach((q, n) => { const p = l[n], up = q[1] - p[1]; let a = 0, b = 1; if (Math.abs(up) < 1e-9) { if (p[1] < z0 - 1e-6 || p[1] > z1 + 1e-6) return; } else { const [u, v] = [(z0 - p[1]) / up, (z1 - p[1]) / up].sort((x, y) => x - y); a = Math.max(0, u); b = Math.min(1, v); if (a >= b) return; } for (const t of [a, b]) { const r: V2 = [p[0] + (q[0] - p[0]) * t, p[1] + up * t]; if (!out.length || far(r, last(out)) > 0.01) out.push(r); } }); return out; };
/** The outside of a thin wall that goes round an axis, as distance out and height, from one end to the other. Nothing for a solid thing, or if something is cut out of its side. */
export function wallOf(i: Item, shape: Shape): { line: V2[]; t: number } | null {
  if (i.bits.length !== 1) return null; const all = leaves(i.bits[0].s), up = all.filter((l) => l.sign > 0), l = up.find((q) => q.s.k === "spin") ?? up.find((q) => q.s.k === "ball") ?? up.find((q) => q.s.k === "rod"); if (!l) return null; let best: { a: V2[]; b: V2[]; d: number } | null = null, foot = l.at[2];
  if (l.s.k === "spin") { const { line } = l.s, N = line.length, h = N / 2; if (N < 4 || N % 2) return null; for (let k = 0; k < N; k++) { const w = [...line.slice(k), ...line.slice(0, k)], a = w.slice(0, h), b = w.slice(h).reverse(), d = Math.max(...a.map((p, n) => far(p, b[n]))); if (!best || d < best.d - 1e-9) best = { a, b, d }; } }
  else if (l.s.k === "ball") {
    // A ball with a slightly smaller one taken out of its middle.
    const half = (s: { r: number; squash?: number[] }) => [0, 1, 2].map((k) => s.r * (s.squash?.[k] ?? 1)), h = half(l.s), c = (l.by ?? []).find((q) => q.s.k === "ball" && far([q.at[0], q.at[1]], [l.at[0], l.at[1]]) + Math.abs(q.at[2] - l.at[2]) < 0.05 && half(q.s).every((v, k) => h[k] - v > 0 && h[k] - v < 3)); if (!c || c.s.k !== "ball" || Math.abs(h[0] - h[1]) > 0.05) return null; const g = half(c.s), N = Math.min(160, Math.max(32, Math.ceil(h[2]))), arc = (x: number, z: number) => Array.from({ length: N + 1 }, (_, n): V2 => { const a = (n / N - 0.5) * Math.PI; return [x * Math.cos(a), h[2] + z * Math.sin(a)]; }); best = { a: arc(h[0], h[2]), b: arc(g[0], g[2]), d: h[0] - g[0] }; foot -= h[2];
  } else if (l.s.k === "rod") {
    foot -= l.s.len / 2;
    // A tube is a rod with a longer one taken out of it, or one that stops short of an end.
    const { r, r2 = r, len } = l.s, on = (q: typeof l) => [2, 5, 8].reduce((s, k, n) => s + (q.at[n] - l.at[n]) * l.R[k], 0), wide = (s: { r: number; r2?: number }) => Math.max(s.r, s.r2 ?? s.r); for (const c of l.by ?? []) { if (c.s.k !== "rod" || Math.abs(c.R[2] * l.R[2] + c.R[5] * l.R[5] + c.R[8] * l.R[8]) < 0.9999 || !(wide(l.s) - wide(c.s) > 0 && wide(l.s) - wide(c.s) < 3)) continue; const low = on(c) - c.s.len / 2 + len / 2, high = len / 2 - on(c) - c.s.len / 2, line: V2[] = [...(low > 0.01 ? [[0, 0] as V2] : []), [r, 0], [r2, len], ...(high > 0.01 ? [[0, len] as V2] : [])], d = wide(l.s) - wide(c.s); if (Math.max(low, high) < 6) best = { a: line, b: line.map(([x, y]): V2 => [x, y + d]), d }; }
  }
  if (!best) return null; const round = (p: V2[]) => p.slice(1).reduce((s, q, n) => s + Math.PI * (q[0] + p[n][0]) * far(q, p[n]), 0), whole = (round(best.a) >= round(best.b) ? best.a : best.b).filter((p, n, q) => !n || far(p, q[n - 1]) > 0.01), { lo, hi } = boxOf(shape), /* Sawn off level at the top or the bottom, or with a round mouth in it. */ line = l.R[8] > 0.99999 ? between(whole, lo[2] - foot, hi[2] - foot) : whole, area = round(line), t = volumeOf(shape) / area, gaps = best.a.map((p, n) => far(p, best!.b[n])).sort((x, y) => x - y), wall = gaps[gaps.length >> 1] || best.d;
  // Less of it than there should be means a window, a door or a slot, and those only show on its own drawing.
  return line.length > 1 && wall < 2 && best.d < 6 && t > wall * 0.93 && t < wall * 1.1 ? { line, t: Math.round(wall * 100) / 100 } : null;
}
export type Bit = Pick<Flat, "line" | "seam" | "n" | "says" | "holes"> & { what: string };
/** Splits the wall where it turns a corner, and lays each stretch flat. */
export function unrolled(line: V2[], { lap: LAP, wrap: WRAP, tab: TAB, longest: LONGEST, gores, cover = 1 }: Cuts = PAPER): Bit[] {
  const way = (n: number) => Math.atan2(line[n + 1][1] - line[n][1], line[n + 1][0] - line[n][0]), runs: V2[][] = [[line[0]]]; for (let n = 1; n < line.length; n++) { last(runs).push(line[n]); if (n < line.length - 1) { const d = way(n) - way(n - 1); if (Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) > 0.6) runs.push([line[n]]); } }
  const top = Math.max(...line.map((p) => p[1])), long = (p: V2[]) => p.slice(1).reduce((s, q, n) => s + far(q, p[n]), 0), turn = (a: number, r: number): V2 => [r * Math.cos(a), r * Math.sin(a)];
  return runs.flatMap((p): Bit[] => {
    const L = long(p), a = p[0], b = last(p), R = Math.max(...p.map((q) => q[0])); if (L < 1 || R < 1) return [];
    if (p.every((q) => Math.abs(q[1] - a[1]) < L * 0.02)) { const hole = Math.min(a[0], b[0]), ring = (r: number): V2[] => Array.from({ length: 96 }, (_, k) => turn((k / 96) * 2 * Math.PI, r)); if (hole > 0.5) return [{ what: a[1] > top / 2 ? "top ring" : "bottom ring", line: ring(R + TAB), seam: ring(R), ...(TAB ? {} : { holes: [ring(hole)] }), n: 1, says: `Cut out the middle too, ⌀${mm(hole * 2)}. Snip the outer edge in to the glue line every 15 mm, fold the tabs over and glue them inside the side.` }]; return [{ what: a[1] > top / 2 ? "top" : "bottom", line: ring(R + TAB), seam: ring(R), n: 1, says: "Snip the edge in to the glue line every 15 mm, fold the tabs over and glue them inside the side." }]; }
    if (p.every((q) => Math.abs((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) / far(a, b) < Math.max(0.2, L * 0.004))) {
      const n0 = Math.ceil((2 * Math.PI * R * cover) / LONGEST), roll = (n: number) => n > 1 ? `${n} of these go round it. Glue the plain edge of each along the glue line of the next.` : "Roll it up and glue the plain edge down along the glue line."; if (Math.abs(a[0] - b[0]) < 0.25) { const w = (2 * Math.PI * R * cover) / n0, box = (x: number): V2[] => [[0, 0], [x, 0], [x, L], [0, L]]; return [{ what: "side", line: box(w + WRAP), seam: box(w), n: n0, says: roll(n0) }]; }
      // A cone opens out into a slice of a ring.
      const [r0, r1] = [Math.min(a[0], b[0]), R], out = (r1 * L) / (r1 - r0), into = out - L, whole = (2 * Math.PI * r1 * cover) / out, n = Math.max(n0, whole > 5.8 ? 2 : 1), w = whole / n, from = Math.PI / 2 - w / 2, to = from + w, steps = Math.max(6, Math.ceil(w / 0.05)), arc = (r: number) => Array.from({ length: steps + 1 }, (_, k) => turn(from + (w * k) / steps, r)), side: V2 = [-Math.sin(to), Math.cos(to)], lap = (r: number): V2 => { const q = turn(to, r); return [q[0] + side[0] * WRAP, q[1] + side[1] * WRAP]; }, inner = into < 0.5 ? [[0, 0] as V2] : arc(into).reverse(), bite = Math.min(WRAP / 2, L / 4);
      return [{ what: "side", line: [...arc(out), lap(out - bite), lap(into + bite), ...inner], seam: [...arc(out), ...inner], n, says: roll(n) }];
    }
    // Paper only bends one way at a time, so a dome is made of slices.
    const n = gores(R), at = [0]; for (let k = 1; k < p.length; k++) at.push(last(at) + far(p[k], p[k - 1])); const half = (s: number) => { const k = Math.max(1, at.findIndex((v) => v >= s - 1e-9)), u = (s - at[k - 1]) / (at[k] - at[k - 1] || 1); return (Math.PI * (p[k - 1][0] + (p[k][0] - p[k - 1][0]) * u)) / n; }, flip = a[1] > b[1], stops = [...at, LAP, L - LAP].sort((x, y) => x - y).filter((v, k, l) => !k || v - l[k - 1] > 0.5), up = flip ? [...stops].reverse() : stops, y = (s: number) => (flip ? L - s : s), right = up.map((s): V2 => [half(s), y(s)]), left = [...up].reverse(), shape = (q: V2[]) => q.filter((v, k, l) => !k || far(v, l[k - 1]) > 0.02).filter((v, k, l) => k < l.length - 1 || far(v, l[0]) > 0.02);
    return [{ what: "gore", n: Math.max(1, Math.ceil(n * cover - 0.05)), line: shape([...right, ...left.map((s): V2 => [-half(s) - Math.min(LAP, s, L - s), y(s)])]), seam: shape([...right, ...left.map((s): V2 => [-half(s), y(s)])]), says: `${n} of these go round it. Glue the plain edge of each along the glue line of the next. It ends up with ${n} flat sides, and the middle of each is up to ${mm(Math.round(R * (1 - Math.cos(Math.PI / n)) * 10) / 10)} mm inside the round shape drawn.` }];
  });
}
/** Flat pieces for the round paper parts of a design made from scratch that gives none, and what to say about them in the step that cuts them. */
export function goresOf(given: Flat[], items: Item[], shapes: Shape[][]): { flats: Flat[]; says: Map<string, string> } {
  const flats: Flat[] = [], says = new Map<string, string>(), done = new Set(given.flatMap((f) => (f.type ? [f.type] : []))); items.forEach((i, n) => {
    if (!i.piece || i.own || !/^(paper|card)$/.test(i.mat ?? "") || !/^(fold|cut)$/.test(i.how) || done.has(i.type)) return; done.add(i.type); const w = shapes[n].length === 1 ? wallOf(i, shapes[n][0]) : null, l = w ? unrolled(w.line) : []; if (!w || !l.length) return;
    const many = items.filter((q) => q.type === i.type).reduce((a, q) => a + (q.count ?? 1), 0); for (const { what, ...q } of l) { const name = `${i.name}, ${what}`; flats.push({ ...q, id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name, mat: i.mat!, type: i.type, t: w.t, n: q.n * many }); }
    const parts = l.map((q) => (q.what === "gore" ? `${q.n} gores` : `${q.n > 1 ? `${q.n} pieces for the ${q.what}` : `its ${q.what}`}`)); says.set(i.type, `Cut the ${i.name.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())} as ${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${last(parts)}` : l[0].what === "gore" || l[0].n > 1 ? parts[0] : "one piece"}, to the pattern, and glue ${l.length > 1 || l[0].n > 1 ? "them together" : "it into shape"}.`);
  }); return { flats, says };
}
