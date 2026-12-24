// The whole of a design as one block of little cubes, for the sums that look at all of it at once. It only sets the problem up: how full each cube is, and which part fills it. The engine does the solving.
import type { Shape } from "../../geometry";
import type { Built } from "../../machine/model";
import { placed } from "../../machine/saw";
import type { Engine, Room, Vec } from "../../sim/engine";
import { valueAt } from "./shown";

export type Body = {
  /** The cubes, in the machine's own millimetres as it stands at rest. */ room: Room;
  /** How full each one is, 0 to 1, x first. */ share: Float32Array;
  /** The part that fills most of it, by its place in the list. -1 where there's nothing, and -2 where a gap was closed up. */ of: Int16Array;
  /** The box round each part, or null for one that was left out. */ box: ({ lo: Vec; hi: Vec } | null)[];
  /** Cubes with something in them. */ count: number;
};
/** One of a part's shapes, standing where it belongs in the machine. */
export function inPlace(b: Built, i: number, s: Shape): Shape {
  const { turn: m, at } = placed(b, i), from = s.positions, p = new Float32Array(from.length);
  for (let q = 0; q < p.length; q += 3) { const x = from[q], y = from[q + 1], z = from[q + 2]; p[q] = at[0] + m[0] * x + m[1] * y + m[2] * z; p[q + 1] = at[1] + m[3] * x + m[4] * y + m[5] * z; p[q + 2] = at[2] + m[6] * x + m[7] * y + m[8] * z; }
  return { positions: p, triangles: s.triangles };
}
const boxOf = (l: Shape[]): { lo: Vec; hi: Vec } => { const lo: Vec = [1e9, 1e9, 1e9], hi: Vec = [-1e9, -1e9, -1e9]; for (const { positions: p } of l) for (let q = 0; q < p.length; q += 3) for (let k = 0; k < 3; k++) { if (p[q + k] < lo[k]) lo[k] = p[q + k]; if (p[q + k] > hi[k]) hi[k] = p[q + k]; } return { lo, hi }; };
/** What's really there of a part. Lamps' glow is only drawn. A made part is its first shape, and the rest of them are trim, the same as when it's weighed. */
export const solidBits = (b: Built, i: number): Shape[] => { const x = b.m.items[i]; return x.how === "buy" ? b.shapes[i].filter((_, n) => x.bits[n].shine !== "glow") : b.shapes[i].slice(0, 1); };

/** Fills every cube that a part's skin runs through, but for those beside one it fills right up: it's thick enough there already. It tries points on the skin, no more than half a cube apart. */
function thicken({ positions: p, triangles: t }: Shape, i: number, { room: { n: [X, Y, Z], h, lo }, share, of }: Pick<Body, "room" | "share" | "of">): void {
  const P = X * Y, thick = (c: number) => { for (let z = -P; z <= P; z += P) for (let y = -X; y <= X; y += X) for (let x = -1; x < 2; x++) if (share[c + x + y + z] === 1 && of[c + x + y + z] === i) return true; return false; }, seen = new Set<number>(), fill: number[] = [], at = (q: number): Vec => [(p[q * 3] - lo[0]) / h, (p[q * 3 + 1] - lo[1]) / h, (p[q * 3 + 2] - lo[2]) / h], far = (a: Vec, c: Vec) => Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]);
  for (let q = 0; q < t.length; q += 3) {
    // From the corner across from the longest side, so that a long sliver takes one row of points and not a whole field of them.
    let [a, u, v] = [at(t[q]), at(t[q + 1]), at(t[q + 2])]; const [A, U, V] = [far(u, v), far(a, v), far(a, u)]; if (U >= A && U >= V) [a, u] = [u, a]; else if (V >= A) [a, v] = [v, a]; const m = Math.max(1, Math.ceil(2 * far(a, u)));
    for (let j = 0; j <= m; j++) { const s = j / m, k = Math.max(1, Math.ceil(2 * far(a, v) * (1 - s))); for (let g = 0; g <= k; g++) { const r = (g / k) * (1 - s), x = Math.floor(a[0] + (u[0] - a[0]) * s + (v[0] - a[0]) * r), y = Math.floor(a[1] + (u[1] - a[1]) * s + (v[1] - a[1]) * r), z = Math.floor(a[2] + (u[2] - a[2]) * s + (v[2] - a[2]) * r), c = x + X * y + P * z; if (seen.has(c)) continue; seen.add(c); if (share[c] < 1 && x > 0 && y > 0 && z > 0 && x < X - 1 && y < Y - 1 && z < Z - 1 && !thick(c)) fill.push(c); } }
  }
  for (const c of fill) { share[c] = 1; of[c] = i; }
}
/** Cuts all of it into cubes, as small as `most` full ones allow. `keep` leaves parts out. With `size` they're that many millimetres instead, and a cube that something too thin to fill it runs through counts as full: air can't blow through a sheet, however thin it is. */
export function bodyOf(e: Engine, b: Built, most: number, keep: (i: number) => boolean = (i) => !b.m.items[i].own, size?: number): Body {
  const parts = b.m.items.map((_, i) => (keep(i) ? solidBits(b, i).map((s) => inPlace(b, i, s)) : [])), box = parts.map((l) => (l.length ? boxOf(l) : null)), lo: Vec = [1e9, 1e9, 1e9], hi: Vec = [-1e9, -1e9, -1e9];
  for (const x of box) if (x) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], x.lo[k]); hi[k] = Math.max(hi[k], x.hi[k]); }
  if (!(hi[0] > lo[0])) throw new Error("There's nothing here to look at.");
  // How many cubes it would take: what's inside, and half of those the surface runs through.
  const long = hi.map((v, k) => v - lo[k]) as Vec, V = b.bulk.reduce((a, x, i) => a + (parts[i].length ? x.volume : 0), 0), A = b.bulk.reduce((a, x, i) => a + (parts[i].length ? x.area : 0), 0), all = long[0] * long[1] * long[2];
  let h = size ?? Math.cbrt(V / most); if (!size) { while (V / h ** 3 + A / (2 * h * h) > most || all / h ** 3 > most * 10) h *= 1.03; h = Math.max(h, 0.2); }
  const n = long.map((v) => Math.max(1, Math.ceil(v / h - 1e-6)) + 2) as Vec, at = lo.map((v, k) => v + long[k] / 2 - (n[k] * h) / 2) as Vec, room: Room = { n, h, lo: at }, N = n[0] * n[1] * n[2], share = new Float32Array(N), top = new Float32Array(N), of = new Int16Array(N).fill(-1);
  parts.forEach((l, i) => { /* The engine weighs a cube by lines through it. A wall thinner than the space between those can fall right through, so a thin part gets more of them. */ const lines = Math.min(12, Math.max(3, Math.ceil((h * b.bulk[i].area) / b.bulk[i].volume) || 3)); for (const s of l) {
    const x = boxOf([s]), from = x.lo.map((v, k) => Math.max(0, Math.floor((v - at[k]) / h))) as Vec, m = x.hi.map((v, k) => Math.max(1, Math.min(n[k], Math.ceil((v - at[k]) / h)) - from[k])) as Vec; let f: Float32Array; try { f = e.share(s, { n: m, h, lo: from.map((v, k) => at[k] + v * h) as Vec }, lines); } catch { continue; /* A shape too odd to fill is left out of the picture. */ }
    for (let z = 0, q = 0; z < m[2]; z++) for (let y = 0; y < m[1]; y++) for (let c = from[0] + n[0] * (from[1] + y + n[1] * (from[2] + z)), u = 0; u < m[0]; u++, c++, q++) { const v = f[q]; if (v <= 0) continue; share[c] = Math.min(1, share[c] + v); if (v > top[c]) { top[c] = v; of[c] = i; } }
  } });
  if (size) parts.forEach((l, i) => { for (const s of l) thicken(s, i, { room, share, of }); });
  let count = 0; for (let c = 0; c < N; c++) if (share[c] < 0.04) { share[c] = 0; of[c] = -1; } else count++;
  return { room, share, of, box, count };
}
/** Joins up what would otherwise float. Screws, glue and pins hold things a hair apart that a cube is too coarse to show, so gaps are filled, narrow ones all along and wide ones by the shortest way across. Gives back how many cubes that took. */
export function joined(body: Body): number {
  const { room: { n: [X, Y, Z] }, share, of } = body, N = X * Y * Z, P = X * Y; let put = 0;
  const near = (c: number, f: (o: number) => void) => { const x = c % X, y = Math.floor(c / X) % Y, z = Math.floor(c / P); if (x) f(c - 1); if (x < X - 1) f(c + 1); if (y) f(c - X); if (y < Y - 1) f(c + X); if (z) f(c - P); if (z < Z - 1) f(c + P); };
  const fill = (c: number) => { if (share[c]) return; share[c] = 1; of[c] = -2; body.count++; put++; }, todo = new Int32Array(N);
  /** A number for every lump that hangs together. */ const lumps = () => { const name = new Int32Array(N), size = [0]; for (let s = 0; s < N; s++) { if (!share[s] || name[s]) continue; const id = size.length; let k = 1, g = 0; todo[0] = s; name[s] = id; while (g < k) near(todo[g++], (o) => { if (share[o] && !name[o]) { name[o] = id; todo[k++] = o; } }); size.push(k); } return { name, size }; };
  let l = lumps(); if (l.size.length < 3) return 0;
  // An empty cube that touches two different lumps is the gap between them.
  { const gaps: number[] = []; for (let c = 0; c < N; c++) if (!share[c]) { let a = 0, two = false; near(c, (o) => { const q = l.name[o]; if (q) { if (!a) a = q; else if (q !== a) two = true; } }); if (two) gaps.push(c); } gaps.forEach(fill); }
  l = lumps(); if (l.size.length < 3) return put;
  // Spreads out from the biggest lump through the empty cubes. The first way it finds to each of the others is the shortest.
  const main = l.size.indexOf(Math.max(...l.size)), from = new Int32Array(N).fill(-1), seen = new Uint8Array(N), got = new Uint8Array(l.size.length), byLump = new Map<number, number[]>(); for (let c = 0; c < N; c++) if (l.name[c]) (byLump.get(l.name[c]) ?? byLump.set(l.name[c], []).get(l.name[c])!).push(c);
  let edge = byLump.get(main)!; got[main] = 1; for (const c of edge) seen[c] = 1; let left = l.size.length - 2;
  while (edge.length && left > 0) { const next: number[] = []; for (const c of edge) near(c, (o) => { if (seen[o]) return; seen[o] = 1; from[o] = c; const q = l.name[o]; if (q && !got[q]) { got[q] = 1; left--; /* As thick as three cubes, or it would be a thread. */ for (let p = from[o]; p >= 0 && !l.name[p]; p = from[p]) { fill(p); near(p, fill); } for (const v of byLump.get(q)!) if (!seen[v]) { seen[v] = 1; next.push(v); } } next.push(o); }); edge = next; }
  return put;
}
/** Parts with nothing to say. One too thin to fill a cube of its own, a screw or a side panel, takes the numbers of what it lies on, as long as most of it lies there. `has` tells which have numbers of their own. */
export const silent = (b: Built, w: { room: Room; values: Float32Array }, has: (i: number) => boolean): number[] => b.m.items.flatMap((_, i) => {
  if (has(i)) return []; let all = 0, on = 0;
  for (const s of solidBits(b, i)) { const { positions: p, triangles: t } = inPlace(b, i, s), step = 3 * Math.max(1, Math.floor(t.length / 3 / 60)); for (let q = 0; q + 2 < t.length; q += step) { all++; if (!Number.isNaN(valueAt(w, [0, 1, 2].map((k) => (p[t[q] * 3 + k] + p[t[q + 1] * 3 + k] + p[t[q + 2] * 3 + k]) / 3) as Vec))) on++; } }
  return on * 2 > all ? [] : [i];
});
