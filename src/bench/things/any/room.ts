// How big a space has to be for what goes in it, where each thing stands in it, and the shelves and dividers that share it out. For anything with an inside.
import { boardFor, stockUp, weigh, type Piece, type Seat, type Table, type Vec } from "./way";

/** Something that has to go in: its size as it would like to stand, and the air, fingers or plugs it needs round it. */
export type Thing = { p: Piece; z: Vec; gap?: number; /** It works whichever way up it is: a circuit, a battery. */ any?: boolean };
/** A space, by its two corners. */
export type Room = { lo: Vec; hi: Vec };
export const sizeOf = (r: Room): Vec => [r.hi[0] - r.lo[0], r.hi[1] - r.lo[1], r.hi[2] - r.lo[2]];

/** Ways to stand something: as it is or turned round. What works any way up lies flat first, then on its edge. */
const waysOf = ([x, y, h]: Vec, any?: boolean): Vec[] => { if (!any) return [[x, y, h], [y, x, h]]; const [a, b, c] = [x, y, h].sort((p, q) => p - q); return [[b, c, a], [c, b, a], [a, c, b], [c, a, b], [a, b, c], [b, a, c]]; };
/** In rows from the back, left to right. Null when they don't all fit. */
function rows(list: { z: Vec; gap: number; i: number }[], R: Vec): { at: Vec; z: Vec; i: number }[] | null {
  const out: { at: Vec; z: Vec; i: number }[] = []; let x = 0, row: { z: Vec; gap: number; i: number }[] = [], used = 0, deep = 0; const shut = () => { let y = R[1] / 2 - (R[1] - used) / (row.length + 1); for (const q of row) { out.push({ i: q.i, z: q.z, at: [-R[0] / 2 + x + q.z[0] / 2, y - q.z[1] / 2, q.z[2] / 2] }); y -= q.z[1] + (R[1] - used) / (row.length + 1); } x += deep; row = []; used = 0; deep = 0; };
  for (const q of [...list].sort((a, b) => b.z[0] - a.z[0])) { if (q.z[2] > R[2] + 0.01) return null; const w = q.z[1] + q.gap; if (w > R[1] + 0.01) return null; if (used + w > R[1] + 0.01) shut(); row.push(q); used += w; deep = Math.max(deep, q.z[0] + q.gap); if (x + deep > R[0] + 0.01) return null; } shut();
  // Whatever depth is left over goes evenly in front, behind and between.
  const free = R[0] - x; return out.map((o) => ({ ...o, at: [o.at[0] + free / 2, o.at[1], o.at[2]] as Vec }));
}
type Fits = { size: Vec; seats: { p: Piece; at: Vec; size: Vec }[]; grew: boolean };
/** The least room that takes all of these, starting from the one you have in mind: `size`, and where the middle of each goes, from the middle of the floor. In something thin, circuits and batteries go up against the back. */
export function roomFor(things: Thing[], like: Vec, o: { fixed?: [boolean, boolean, boolean] } = {}): Fits {
  const floor = pack(things, like, o.fixed); if (!things.length || (floor.seats.length && !floor.grew) || !things.every((q) => q.any)) return floor; const turn = (v: Vec): Vec => [v[2], v[1], v[0]], b = pack(things.map((q) => ({ ...q, z: turn(q.z) })), turn(like), o.fixed && [o.fixed[2], o.fixed[1], o.fixed[0]]), size = turn(b.size), more = (f: Fits) => (f.seats.length ? f.size[0] * f.size[1] * f.size[2] : Infinity);
  const back: Fits = { size, grew: b.grew, seats: b.seats.map((s) => ({ p: s.p, size: turn(s.size), at: [-size[0] / 2 + s.at[2], s.at[1], size[2] / 2 - s.at[0]] })) }; return more(back) < more(floor) ? back : floor;
}
function pack(things: Thing[], like: Vec, fixed?: [boolean, boolean, boolean]): Fits {
  const list = things.flatMap((q) => Array.from({ length: Math.max(1, q.p.n) }, () => q)).slice(0, 60), R = [...like] as Vec; if (!list.length) return { size: R, seats: [], grew: false }; const as = (z: Vec, i: number) => ({ i, gap: list[i].gap ?? 3, z });
  const fit = (): { at: Vec; z: Vec; i: number }[] | null => { for (const pick of [0, 1, 2, 3, 4, 5]) { const got = rows(list.map((q, i) => { const w = waysOf(q.z, q.any); return as(w[pick % w.length], i); }), R); if (got) return got; } /* or each in whichever way takes the least floor */ return rows(list.map((q, i) => as(waysOf(q.z, q.any).filter((z) => z[2] <= R[2]).sort((a, b) => a[0] * a[1] - b[0] * b[1])[0] ?? q.z, i)), R); };
  let got = fit(); const can = [1, 0, 2].filter((a) => !fixed?.[a]); for (let n = 0; !got && n < 160 && can.length; n++) { const tall = list.some((q) => Math.min(...waysOf(q.z, q.any).map((z) => z[2])) > R[2]), a = tall && can.includes(2) ? 2 : (can.filter((x) => x !== 2).sort((x, y) => R[x] / Math.max(like[x], 1) - R[y] / Math.max(like[y], 1))[0] ?? 2); R[a] = Math.max(R[a] * 1.04, R[a] + 2); got = fit(); }
  return { size: R, seats: (got ?? []).map((g) => ({ p: list[g.i].p, at: g.at, size: g.z })), grew: R.some((v, a) => v > like[a] + 0.5) };
}
/** Puts things where `roomFor` found room for them, on this floor. `on` is what they're in. */
export function stock(t: Table, r: Room, seats: { p: Piece; at: Vec; size: Vec }[], on: Piece): void {
  const c: Vec = [(r.lo[0] + r.hi[0]) / 2, (r.lo[1] + r.hi[1]) / 2, r.lo[2]], by = new Map<Piece, Seat[]>(); for (const s of seats) by.set(s.p, [...(by.get(s.p) ?? []), { at: [c[0] + s.at[0], c[1] + s.at[1], c[2] + s.at[2]], size: s.size, on: [on], by: "in" }]); for (const [p, l] of by) t.put(p, ...l);
}
/** Shelves across a room, thick enough for what stands on them, evenly apart unless told. Gives back the spaces between, from the bottom. */
export function shelve(t: Table, p: Piece, r: Room, on: Piece[], o: { n?: number; kg?: number; short?: number } = {}): Room[] {
  const [x, y, z] = sizeOf(r), n = Math.max(1, Math.min(o.n ?? p.n, Math.floor(z / 40))), kg = o.kg ?? Math.min(25, (y / 1000) * 18), thick = Math.min(t.fit(p, [x, y, Math.max(stockUp(p.of, 3), boardFor(p.of, y, x, kg))])[2], z / (n + 1) / 2), d = Math.max(20, x - (o.short ?? 0)), each = (z - n * thick) / (n + 1), out: Room[] = [];
  t.put(p, ...Array.from({ length: n }, (_, i): Seat => ({ at: [r.lo[0] + d / 2, (r.lo[1] + r.hi[1]) / 2, r.lo[2] + (i + 1) * each + (i + 0.5) * thick], size: [d, y, thick], on, by: "in" }))); for (let i = 0; i <= n; i++) { const lo = r.lo[2] + i * (each + thick); out.push({ lo: [r.lo[0], r.lo[1], lo], hi: [r.hi[0], r.hi[1], lo + each] }); } return out;
}
/** Upright boards across a room, front to back, sharing its width. `high` is how much of the height they fill. */
export function divide(t: Table, p: Piece, r: Room, on: Piece[], o: { n?: number; high?: number } = {}): Room[] {
  const [x, y, z] = sizeOf(r), n = Math.max(1, Math.min(o.n ?? p.n, Math.floor(y / 14))), w = Math.min(t.fit(p, [x, stockUp(p.of, Math.max(p.of === "printed plastic" ? 1.6 : 3, y * 0.01)), z])[1], y / (n + 1) / 2, 18), h = z * (o.high ?? 0.86), each = (y - n * w) / (n + 1), out: Room[] = [];
  t.put(p, ...Array.from({ length: n }, (_, i): Seat => ({ at: [(r.lo[0] + r.hi[0]) / 2, r.hi[1] - (i + 1) * each - (i + 0.5) * w, r.lo[2] + h / 2], size: [x, w, h], on, by: "in" }))); for (let i = 0; i <= n; i++) { const hi = r.hi[1] - i * (each + w); out.push({ lo: [r.lo[0], hi - each, r.lo[2]], hi: [r.hi[0], hi, r.hi[2]] }); } return out;
}
/** What all of these weigh together. */
export const heft = (list: Piece[]) => list.reduce((a, p) => a + weigh(p) * p.n, 0);
/** Many alike that fill the space between them: pigeonholes, nest cells, compartments. In rows and columns as you look in from the front, or from above when it's open at the top. */
export function cells(t: Table, p: Piece, r: Room, on: Piece, o: { above?: boolean; gap?: number } = {}): void {
  const [x, y, z] = sizeOf(r), n = Math.max(1, Math.min(p.n, 200)), g = o.gap ?? 2, H = o.above ? x : z; let cols = 1, best = Infinity; for (let c = 1; c <= n; c++) { const rows = Math.ceil(n / c), w = y / c, h = H / rows, odd = Math.abs(Math.log(w / h)) + (c * rows - n) * 0.12; if (w > 6 && h > 6 && odd < best) { best = odd; cols = c; } } const rows = Math.ceil(n / cols), w = y / cols, h = H / rows, size: Vec = o.above ? [h - g, w - g, z * 0.9] : [x * 0.92, w - g, h - g];
  t.put(p, ...Array.from({ length: n }, (_, i): Seat => { const c = i % cols, q = Math.floor(i / cols), row = Math.min(cols, n - q * cols), Y = r.hi[1] - (y - row * w) / 2 - (c + 0.5) * w; return { at: o.above ? [r.hi[0] - (q + 0.5) * h, Y, r.lo[2] + size[2] / 2] : [r.lo[0] + size[0] / 2, Y, r.lo[2] + (q + 0.5) * h], size, on: [on], by: "in" }; }));
}
