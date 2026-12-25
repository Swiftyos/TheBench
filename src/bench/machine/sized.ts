// Sizing one part at a time, each from its own loads, with the engine doing the sums. What comes out is the lightest that holds.
import type { Engine, Frame } from "../sim/engine";
import { stands } from "../lab/tips";
import type { V2 } from "./solid";

/** How many times better than it has to be a frame of bars is, for strength, for how far it bends (mm) and for buckling, which wants twice the load. The same limits as its test. */
export function spare(e: Engine, f: Frame, ok: number, sag?: number): number {
  const a = e.frame({ ...f, modes: 0 }); let m = 1e9; for (const c of a.cases) { for (const s of c.stress) m = Math.min(m, ok / Math.max(1, Math.abs(s))); if (sag) for (let n = 0; n < a.nodes.length; n++) m = Math.min(m, sag / Math.max(1e-6, Math.hypot(c.move[n * 6], c.move[n * 6 + 1], c.move[n * 6 + 2]) * 1000)); if (c.buckle > 0) m = Math.min(m, stands(f, c.buckle) / 2); } return m;
}
/** Carbon tubes a shop keeps, outside and wall, mm. */
export const TUBES: V2[] = [12, 14, 16, 18, 20, 25, 30, 35, 40, 45, 50, 60].flatMap((d) => [1, 1.5, 2, 2.5, 3].filter((w) => w <= d * 0.12 && w >= d * 0.035).map((w): V2 => [d, w]));
/** The lightest tube that will do, or the strongest there is. `over` is how much better than it has to be it should come out. */
export function tubeFor(spareOf: (d: number, wall: number) => number, over = 1.2, least = 0): V2 {
  const list = TUBES.filter(([d]) => d >= least).sort((a, b) => (a[0] - a[1]) * a[1] - (b[0] - b[1]) * b[1]); let best = list[0], most = 0; for (const t of list) { const m = spareOf(...t); if (m >= over) return t; if (m > most) { most = m; best = t; } } return best;
}

/** Something a flat part has to stay whole round: a spot, a line or a square, with this much left beside it. */
export type Keep = { at: V2; r: number } | { a: V2; b: V2; r: number } | { at: V2; size: V2; r?: number };
const away = (k: Keep, [x, y]: V2): number => { if ("a" in k) { const [dx, dy] = [k.b[0] - k.a[0], k.b[1] - k.a[1]], t = Math.min(1, Math.max(0, ((x - k.a[0]) * dx + (y - k.a[1]) * dy) / Math.max(1e-9, dx * dx + dy * dy))); return Math.hypot(x - k.a[0] - dx * t, y - k.a[1] - dy * t) - k.r; } if ("size" in k) { const u = Math.abs(x - k.at[0]) - k.size[0] / 2, v = Math.abs(y - k.at[1]) - k.size[1] / 2; return Math.hypot(Math.max(0, u), Math.max(0, v)) + Math.min(0, Math.max(u, v)) - (k.r ?? 0); } return Math.hypot(x - k.at[0], y - k.at[1]) - k.r; };
/** Where a flat part could have holes and how big each could be, as far as room goes. Rows of round ones, the same either side of y = 0. The engine then says how much of that it can stand. `web` is the least to leave between two holes, or at an edge. */
export function windows(o: { x: V2; half: number; corner: number; pitch: number; web: number; least: number; keep: Keep[] }): { at: V2; r: number }[] {
  const { pitch: p, web } = o, mid = (o.x[0] + o.x[1]) / 2, wide = (o.x[1] - o.x[0]) / 2, out: { at: V2; r: number }[] = [], most = (p - web) / 2;
  const edge = (x: number, y: number) => { const u = Math.abs(x - mid) - wide + o.corner, v = Math.abs(y) - o.half + o.corner; return o.corner - Math.hypot(Math.max(0, u), Math.max(0, v)) - Math.min(0, Math.max(u, v)); };
  for (let j = 0; j * p * 0.866 < o.half; j++) for (let i = -40; i <= 40; i++) { const x = mid + (i + (j % 2) / 2) * p, y = j * p * 0.866; if (Math.abs(x - mid) > wide) continue; const r = Math.floor(Math.min(most, edge(x, y) - web, ...o.keep.flatMap((k) => [away(k, [x, y]), away(k, [x, -y])])) * 2) / 2; if (r >= o.least) out.push({ at: [Math.round(x * 100) / 100, Math.round(y * 100) / 100], r }); }
  return out;
}
/** Both sides of a list of holes that only has one. */
export const bothSides = <T extends { at: V2 }>(l: T[]): T[] => l.flatMap((h) => (h.at[1] > 0.01 ? [h, { ...h, at: [h.at[0], -h.at[1]] as V2 }] : [h]));
