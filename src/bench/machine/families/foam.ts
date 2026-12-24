// Cutting foam the way people do, with a knife, a drill and a hot wire: a pocket for what sits in it, a channel for what runs through it, a slot where two pieces meet. Light prints take the same cuts.
// Everything here is in the frame of the link the parts sit on, in millimetres.
import { add, clamp, cross, dot, mul, sub, type Vec } from "../../sim/engine";
import type { Item, Maker } from "../model";
import { bit, part, type Bought } from "../shelf";
import { along, box, cut, hull, join, oval, plate, put, rect, rod, strut, type Solid, type V2 } from "../solid";
import { STUFF, type Mat } from "../stuff";

const O: Vec = [0, 0, 0];
/** Room each side of a part in its pocket. A knife is out by half a millimetre and a print by a tenth, and it still goes in by hand and doesn't rattle. */
export const SNUG = 0.25;
/** How much wider a hole is than the tube in it. Foam wants 0.3 to 0.5 and a print 0.35 to 0.95. */
export const BORE = 0.45;

/** The part where it sits on its link, nudged `g` each way, which together are the room it needs. */
const nudged = (i: Item, g: number, n: number, to: Vec = O): Solid[] => (g ? ([[g, 0, 0], [-g, 0, 0], [0, g, 0], [0, -g, 0], [0, 0, g], [0, 0, -g]] as Vec[]) : [O]).map((d) => put(put(i.bits[n].s, d), add(i.at, to), i.turn));
/** The room a part takes up, hollows and all. */
export const laid = (i: Item, g = SNUG, n = 0): Solid => join(...nudged(i, g, n));
/** A pocket for one part, `g` bigger each side, run `far` along `out` to the surface it goes in by. */
export const bed = (i: Item, out: Vec, far: number, g = SNUG, n = 0): Solid => hull(...nudged(i, g, n), ...(far ? nudged(i, g, n, mul(out, far)) : []));
/** A round hole from one point to another. */
export const bore = (a: Vec, b: Vec, r: number, n?: number): Solid => { const d = sub(b, a); return put(rod(r, Math.hypot(...d), "z", O, n), mul(add(a, b), 0.5), along(d)); };
/** A channel for a rod or a wire: a round run from a to b, open along `out` so it can be laid in from there. */
export const channel = (a: Vec, b: Vec, r: number, out: Vec, far: number): Solid => hull(bore(a, b, r), bore(add(a, mul(out, far)), add(b, mul(out, far)), r));
/** Something drawn on the link, as it looks from the part itself. */
const home = (i: Item, s: Solid): Solid => { const [x, y, z] = i.turn; let o = i.at.some((v) => v) ? put(s, mul(i.at, -1)) : s; for (const t of [[0, 0, -z], [0, -y, 0], [-x, 0, 0]] as Vec[]) if (t.some((v) => v)) o = put(o, O, t); return o; };
/** Takes these out of a part that's already been made. */
export function carve(i: Item, ...away: Solid[]): void { if (away.length) i.bits[0] = { ...i.bits[0], s: cut(i.bits[0].s, ...away.map((s) => home(i, s))) }; }
/** Adds these to one. */
export function build(i: Item, ...more: Solid[]): void { if (more.length) i.bits[0] = { ...i.bits[0], s: join(i.bits[0].s, ...more.map((s) => home(i, s))) }; }
/** The shape of a lid cut out of a body with the knife leaning in, so it sits in its hole like a cork and can't fall through. `g` is the gap round it. */
export const cork = (x0: number, x1: number, wide: number, low: number, high: number, g = 0, lean = 0.5, front = wide): Solid => { const at = (z: number, d: number) => hull(...([[x0, wide / 2, 1], [x1, front / 2, -1]] as Vec[]).map(([x, w, s]) => box(8, (w + g - d) * 2, 0.1, [x + s * (4 + d - g), 0, z], 4))); return hull(at(high, 0), at(low, (high - low) * lean)); };

// ---- finding your way round a pod ----
/** One slice of a body along x: where, how wide, how tall, the height of its middle, how square. Slices run from the nose back. */
export type Slice = [x: number, wide: number, tall: number, mid?: number, square?: number];
/** The outline at one place along it, as [y, z]. */
export const slice = (p: Slice[], x: number): V2[] => { let i = p.findIndex((s, k) => k > 0 && s[0] <= x); if (i < 0) i = p.length - 1; const [a, b] = [p[i - 1], p[i]], f = clamp((a[0] - x) / (a[0] - b[0]), 0, 1), ring = ([, w, h, z = 0, n = 2.6]: Slice) => oval(w, h, n, 32).map(([y, v]): V2 => [y, v + z]), B = ring(b); return ring(a).map((q, k) => [q[0] + (B[k][0] - q[0]) * f, q[1] + (B[k][1] - q[1]) * f]); };
const span = (l: V2[], k: 0 | 1, v: number): [number, number] => { const hits = l.flatMap((p, i) => { const q = l[(i + 1) % l.length], a = p[k] - v, b = q[k] - v; return a * b <= 0 && a !== b ? [p[1 - k] + ((q[1 - k] - p[1 - k]) * a) / (a - b)] : []; }); return hits.length ? [Math.min(...hits), Math.max(...hits)] : [0, 0]; };
/** Half the width there, at one height. */
export const wide = (p: Slice[], x: number, z: number): number => span(slice(p, x), 1, z)[1];
/** The lowest and highest points there, `y` off the middle. */
export const tall = (p: Slice[], x: number, y = 0): [number, number] => span(slice(p, x), 0, y);

// ---- weights, before anything is really drawn ----
/** What a loft weighs and where along x it balances, from its rings alone. A second one is the hollow in it. */
export function heft(mat: Mat, ...of: Solid[]): [kg: number, x: number] {
  const sums = of.map((s) => { let v = 0, a = 0, mx = 0; if (s.k !== "loft") return { v, a, mx }; const tri = (p: Vec, q: Vec, r: Vec) => { const n = cross(sub(q, p), sub(r, p)), d = dot(p, n) / 6; v += d; a += Math.hypot(...n) / 2; mx += (d * (p[0] + q[0] + r[0])) / 4; }, n = s.rings[0].length; s.rings.slice(1).forEach((R, j) => R.forEach((_, i) => { const k = (i + 1) % n, P = s.rings[j]; tri(P[i], P[k], R[k]); tri(P[i], R[k], R[i]); })); for (const [R, w] of [[s.rings[0], -1], [s.rings.at(-1)!, 1]] as [Vec[], number][]) { const c = mul(R.reduce(add), 1 / n); R.forEach((p, i) => (w > 0 ? tri(c, p, R[(i + 1) % n]) : tri(c, R[(i + 1) % n], p))); } return v < 0 ? { v: -v, a, mx: -mx } : { v, a, mx }; });
  const [o, h = { v: 0, a: 0, mx: 0 }] = sums, stuff = STUFF[mat], v = o.v - h.v, skin = Math.min(v, (o.a + h.a) * ("skin" in stuff ? stuff.skin : 1.2)); return [stuff.rho * 1e-9 * (stuff.how === "print" ? skin + (v - skin) * ("fill" in stuff ? stuff.fill : 0.2) : v), (o.mx - h.mx) / v];
}

// ---- shelves inside a hollow body ----
/** A flat shelf that follows the inside walls with its top at one height, and the ledges to leave along each side for it to be glued to. */
export function shelf(hollow: Slice[], x0: number, x1: number, top: number, o: { t?: number; ledge?: number; deep?: number } = {}): { line: V2[]; ledge: Solid } {
  const { t = 3, ledge = 7, deep = 8 } = o, n = Math.max(2, Math.ceil((x1 - x0) / 18)), half = Array.from({ length: n + 1 }, (_, i): V2 => { const x = x0 + ((x1 - x0) * i) / n; return [x, Math.min(wide(hollow, x, top), wide(hollow, x, top - t)) - 0.4]; });
  return { line: [...half, ...[...half].reverse().map(([x, y]): V2 => [x, -y])], ledge: join(...[1, -1].map((s) => plate([...half.map(([x, y]): V2 => [x, s * (y + 4)]), ...[...half].reverse().map(([x, y]): V2 => [x, s * Math.max(2, y - ledge)])], deep, [], [0, 0, top - t - deep]))) };
}
/** A long shelf, sawn out of plywood with these holes in it. A sheet is 600 mm, so a longer one is two pieces that meet at `joint`. Gives back the ledges the body needs for it. */
export function deck(m: Maker, link: number, hollow: Slice[], x0: number, x1: number, top: number, holes: V2[][], joint: number, t = 3): Solid[] {
  const two = x1 - x0 > 590; return ([[two ? joint : x0, x1, ""], [x0, two ? joint : x0, "-back"]] as [number, number, string][]).filter(([a, z]) => z - a > 10).map(([a, z, tag]) => { const v = shelf(hollow, a, z, top, { t }); m.made(link, "tray" + tag, !two ? "Battery and radio shelf" : tag ? "Shelf, back" : "Shelf, front", plate(v.line, t, holes.filter((l) => l[0][0] > a && l[0][0] < z), [0, 0, top - t]), "ply"); return v.ledge; });
}
/** Pairs of slots along a shelf for a strap. The battery slides until the aircraft balances, then takes the nearest pair. */
export const straps = (x0: number, x1: number, half: number): { at: number[]; slots: V2[][] } => { const n = Math.max(1, Math.floor((x1 - x0) / 24)), at = Array.from({ length: n }, (_, i) => (x0 + x1) / 2 + (i - (n - 1) / 2) * 24); return { at, slots: at.flatMap((x) => [1, -1].map((s) => rect(17.5, 3.4, 0, x, s * (half + 1.4)))) }; };
/** A strap round a battery and the shelf it lies on. Call what this gives back once the battery has found its place. */
export function strap(m: Maker, link: number, pack: Item, [, w, h]: Vec, t: number, at: number[], tint = "#23221f"): () => void {
  const i = m.buy(link, part("strap-16", `Hook-and-loop strap, 16 mm wide, ${Math.ceil((w + h + t) / 50 + 1) * 100} mm long`, 0.004, 1, [bit(cut(box(16, w + 3, h + t + 3.4), box(18, w + 0.6, h + t + 1)), tint, "cloth")], { size: "16 mm wide" }), [0, pack.at[1], pack.at[2] - t / 2]), near = () => { i.at = [at.reduce((a, x) => (Math.abs(x - pack.at[0]) < Math.abs(a - pack.at[0]) ? x : a), at[0]), i.at[1], i.at[2]]; }; near(); return near;
}
/** Sits a board on a shelf with a cable tie over it, and adds the tie's two slots to the list of holes to cut. */
export function sit(m: Maker, link: number, b: Bought, x: number, y: number, top: number, t: number, slots: V2[][]): Item {
  const s = b.bits[0].s, [l, w, h] = s.k === "box" ? s.size : [25, 25, 9], u = x + l / 2 - 5, i = m.buy(link, b, [x, y, top + h / 2]); for (const d of [1, -1]) slots.push(rect(3.4, 1.8, 0, u, y + d * (w / 2 + 1.1)));
  const long = (w + h + t) * 2 > 130 ? 200 : 150; m.buy(link, part(long > 150 ? "cable-tie-200" : "cable-tie", `Cable tie, 2.5 × ${long} mm`, 0.0004, 0.03, [bit(cut(box(2.5, w + 3.1, h + t + 2.4), box(5, w + 1.1, h + t + 0.4)), "#23221f")], { size: `2.5 × ${long} mm` }), [u, y, top + (h - t) / 2]); return i;
}
/** Ties a board under a tube that runs along x, with a cable tie at each end. Its flat back goes against the tube and its chips face down into the air. */
export function lash(m: Maker, link: number, b: Bought, x: number, y: number, z: number, r: number): Item {
  const s = b.bits[0].s, [l, w, h] = s.k === "box" ? s.size : [25, 25, 9], low = -r - h / 2; for (const d of [1, -1]) m.buy(link, part("cable-tie-200", "Cable tie, 2.5 × 200 mm", 0.0004, 0.03, [bit(cut(hull(rod(r + 1.1, 2.5, "x"), box(2.5, w + 2.4, h + 2.2, [0, 0, low])), hull(rod(r, 5, "x"), box(5, w + 0.2, h + 0.1, [0, 0, low]))), "#23221f")], { size: "2.5 × 200 mm" }), [x + d * (l / 2 - 6), y, z]); return m.buy(link, b, [x, y, z + low], [180, 0, 0]);
}
/** A wire bent through these points. */
export const bent = (l: Vec[], r: number): Solid => join(...l.slice(1).map((p, i) => strut(l[i], p, r)));
/** The page of the guide that says what to cut, and how much bigger. */
export const cutting = (m: Maker, printed: boolean, items: string[]) => m.step(printed ? "Clear the pockets and channels" : "Cut the pockets, channels and slots", printed ? "Each part has a pocket half a millimetre bigger than it is. Trim the strings out and try every part before you glue anything." : "Lay each part on the foam, draw round it and cut just outside the line with a fresh blade. Every pocket is half a millimetre bigger than what goes in it. Pushrods run in thin plastic tube, let into a slot and taped over. Servo wires lie in slots too.", items);
