// Seeing things with a depth camera, and working out how to take hold of them. The pictures are real ones, taken in the simulator: a ray for each dot, the dots turned back into places, the table taken away and what's left sorted into things.
// Nothing here is told where anything is. The one stand-in is the name: a real camera's picture goes through a detector that was taught what a mug looks like, and here the thing a ray landed on says its own name. That only happens with enough dots on it, and it's only used where the design has the computer for it.
import { add, euler, mul, sub, times, turned, type Mat, type Vec, type World } from "../sim/engine";
import type { Place } from "./place";
import type { V2 } from "./solid";

/** `tan` is half the width and height of its picture a metre away. `dots` is how many rays stand in for its picture, far fewer than it has. `least` and `most` metres it sees well between. `slip` is how far out one dot is and `lean` how far out the whole picture is, as shares of the distance. */
export type Eye = { id: string; name: string; type: string; tan: V2; dots: V2; least: number; most: number; slip: number; lean: number; size: Vec; kg: number; price: number; watts: number };
const half = (deg: number) => Math.tan((deg * Math.PI) / 360);
/** Views, distances, sizes and weights from the RealSense D400 data sheet, March 2026, which promises depth to within 2%. That's the most it's ever out. How far out it usually is, is nominal. */
export const EYES = {
  hand: { id: "hand", name: "Hand depth camera, RealSense D405", type: "cam-d405", tan: [half(84), half(58)], dots: [72, 48], least: 0.07, most: 0.9, slip: 0.004, lean: 0.006, size: [42, 42, 23], kg: 0.058, price: 325, watts: 1.6 },
  plain: { id: "hand", name: "Hand colour camera, USB, 1080p", type: "cam-usb", tan: [0.62, 0.42], dots: [72, 48], least: 0.05, most: 2, slip: 0, lean: 0, size: [32, 32, 14], kg: 0.02, price: 25, watts: 1 },
  post: { id: "post", name: "Positioning depth camera, RealSense D455", type: "cam-d455", tan: [half(87), half(58)], dots: [150, 96], least: 0.4, most: 6, slip: 0.004, lean: 0.006, size: [124, 26, 29], kg: 0.116, price: 499, watts: 2.5 },
} satisfies Record<string, Eye>;
/** Where a camera is and how it's turned: it looks along its own z, and its x runs along the wide side of the picture. */
export type Stand = { from: Vec; R: Mat };
/** The turn that looks from one place at another, with the picture level. */
export function lookAt(from: Vec, to: Vec): Mat { const d = sub(to, from), n = Math.hypot(...d), z = mul(d, 1 / n), side = Math.hypot(z[0], z[1]), x: Vec = side < 1e-6 ? [1, 0, 0] : [z[1] / side, -z[0] / side, 0], y: Vec = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; }
/** Each dot is a place in the arm's own measurements, and the solid it landed on. `gap` is how far apart neighbouring dots are where it was looking, in metres. */
export type Cloud = { at: Vec[]; on: number[]; gap: number[] };

/** Chance, the same every time. */
export const dice = (seed: number) => { let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; return { r, bell: () => (r() + r() + r() + r() + r() + r() - 3) * 1.41 }; };
/** Takes a picture. `is` is where the camera really is, and `told` where the arm believes it is, which after calibrating is a little different. `own` is how many of the simulator's solids are the machine itself: it knows its own shape and takes itself out of the picture. */
export function shoot(w: World, eye: Eye, is: Stand, told: Stand, own: number, d: ReturnType<typeof dice>): Cloud {
  const [nx, ny] = eye.dots, dirs: Vec[] = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) dirs.push([((i + 0.5) / nx * 2 - 1) * eye.tan[0], ((j + 0.5) / ny * 2 - 1) * eye.tan[1], 1]);
  const all = 1 + d.bell() * eye.lean, hits = w.rays(is.from, dirs.map((v) => turned(is.R, v)), eye.most * 1.6, -1), out: Cloud = { at: [], on: [], gap: [] };
  hits.forEach((h, i) => { const v = dirs[i], long = Math.hypot(...v), deep = h.d / long; if (h.hit < -1 || (h.hit >= 0 && h.hit < own) || deep < eye.least || deep > eye.most) return; const z = deep * all * (1 + d.bell() * eye.slip); out.at.push(add(told.from, turned(told.R, mul(v, z)))); out.on.push(h.hit); out.gap.push((2 * eye.tan[0] * deep) / nx); });
  return out;
}
/** Lays a picture flat again. The table is known to be flat and level, so whatever tilt or height it seems to have is the camera's own error, and comes off everything in the picture. */
export function level(c: Cloud): Cloud {
  let a = 0, b = 0, d = 0; for (let round = 0; round < 4; round++) { const near = round ? 0.012 : 0.03; let n = 0, x = 0, y = 0, z = 0, xx = 0, xy = 0, yy = 0, xz = 0, yz = 0; for (const p of c.at) { if (Math.abs(p[2] - a - b * p[0] - d * p[1]) > near) continue; n++; x += p[0]; y += p[1]; z += p[2]; xx += p[0] * p[0]; xy += p[0] * p[1]; yy += p[1] * p[1]; xz += p[0] * p[2]; yz += p[1] * p[2]; }
    if (n < 60) return c; const cxx = xx - (x * x) / n, cxy = xy - (x * y) / n, cyy = yy - (y * y) / n, cxz = xz - (x * z) / n, cyz = yz - (y * z) / n, det = cxx * cyy - cxy * cxy; if (Math.abs(det) < 1e-9) return c; b = (cxz * cyy - cyz * cxy) / det; d = (cyz * cxx - cxz * cxy) / det; a = (z - b * x - d * y) / n; }
  return { ...c, at: c.at.map((p): Vec => [p[0], p[1], p[2] - a - b * p[0] - d * p[1]]) };
}
/** Which thing each of the simulator's solids belongs to: the machine's own come first, then the place's, in order. */
export const owners = (p: Place, own: number): (string | undefined)[] => [...new Array<undefined>(own).fill(undefined), ...p.things.flatMap((t) => t.hits.map(() => t.id))];

/** Something it saw. `at` is the middle of it, `wide` along `yaw` and across it. `who` is what it lands on, by how many dots. */
export type Lump = { at: Vec; yaw: number; wide: V2; tall: number; top: number; dots: number; who: string; share: number; gap: number; /** A narrower part standing up from a wider one, such as a handle or a knob: its own box, and the height it starts from. */ head?: { at: V2; yaw: number; wide: V2; from: number } };
/** The smallest box round some spots seen from above, leaving out the odd stray. */
export function boxed(p: V2[], gap: number): { at: V2; yaw: number; wide: V2 } {
  const across = (a: number) => { const c = Math.cos(a), s = Math.sin(a), u = p.map(([x, y]) => x * c + y * s).sort((m, n) => m - n), v = p.map(([x, y]) => y * c - x * s).sort((m, n) => m - n), k = Math.floor(p.length * 0.015), lo: V2 = [u[k], v[k]], hi: V2 = [u[u.length - 1 - k], v[v.length - 1 - k]]; return { a, lo, hi, area: (hi[0] - lo[0] + gap) * (hi[1] - lo[1] + gap) }; };
  let best = across(0); for (let a = 3; a < 90; a += 3) { const t = across((a * Math.PI) / 180); if (t.area < best.area) best = t; } for (const step of [1, 0.3]) { const mid = best.a; for (const k of [-2, -1, 1, 2]) { const t = across(mid + (k * step * Math.PI) / 180); if (t.area < best.area) best = t; } }
  const c = Math.cos(best.a), s = Math.sin(best.a), m: V2 = [(best.lo[0] + best.hi[0]) / 2, (best.lo[1] + best.hi[1]) / 2]; return { at: [m[0] * c - m[1] * s, m[0] * s + m[1] * c], yaw: best.a, wide: [best.hi[0] - best.lo[0] + gap, best.hi[1] - best.lo[1] + gap] };
}
/** Sorts pictures into things standing on a flat table. The table's own height is found first, from all the dots that lie near it. `apart` uses the detector's outlines, so two things that touch still count as two. */
export function lumps(c: Cloud, who: (string | undefined)[], o: { apart: boolean; /** Lowest thing worth noticing, metres. */ low?: number; far?: number }): Lump[] {
  const flat = c.at.map((p) => p[2]).filter((z) => Math.abs(z) < 0.03).sort((a, b) => a - b), floor = flat.length > 20 ? flat[Math.floor(flat.length / 2)] : 0, low = o.low ?? 0.008, keep: number[] = [];
  c.at.forEach((p, i) => { if (p[2] - floor > low && (!o.far || Math.hypot(p[0], p[1]) < o.far)) keep.push(i); }); if (!keep.length) return [];
  const gaps = keep.map((i) => c.gap[i]).sort((a, b) => a - b), gap = gaps[Math.floor(gaps.length / 2)], cell = Math.max(0.004, gap * 1.6), grid = new Map<string, number[]>(), key = (x: number, y: number, n: string) => `${x},${y},${n}`, spot = (i: number) => [Math.floor(c.at[i][0] / cell), Math.floor(c.at[i][1] / cell)], tag = (i: number) => (o.apart ? (who[c.on[i]] ?? "") : "");
  for (const i of keep) { const [x, y] = spot(i), k = key(x, y, tag(i)); (grid.get(k) ?? grid.set(k, []).get(k)!).push(i); }
  const seen = new Set<string>(), out: Lump[] = [];
  for (const [first] of grid) {
    if (seen.has(first)) continue; seen.add(first); const todo = [first], own: number[] = []; while (todo.length) { const k = todo.pop()!, [x, y, n] = k.split(","); own.push(...grid.get(k)!); for (let dx = -1; dx < 2; dx++) for (let dy = -1; dy < 2; dy++) { const q = key(Number(x) + dx, Number(y) + dy, n); if (!seen.has(q) && grid.has(q)) { seen.add(q); todo.push(q); } } }
    if (own.length < 6) continue; const z = own.map((i) => c.at[i][2] - floor).sort((a, b) => a - b), top = z[Math.floor(z.length * 0.95)], near = own.map((i) => c.gap[i]).sort((a, b) => a - b)[Math.floor(own.length / 2)], b = boxed(own.map((i): V2 => [c.at[i][0], c.at[i][1]]), near), count: Record<string, number> = {}; for (const i of own) { const n = who[c.on[i]] ?? ""; count[n] = (count[n] ?? 0) + 1; } const [name, n] = Object.entries(count).sort((p, q) => q[1] - p[1])[0];
    // Is what's on top a good deal narrower than all of it?
    let head: Lump["head"]; const up = own.filter((i) => c.at[i][2] - floor > top - 0.012); if (up.length > 11 && top > 0.03) { const h = boxed(up.map((i): V2 => [c.at[i][0], c.at[i][1]]), near); if (h.wide[0] * h.wide[1] < b.wide[0] * b.wide[1] * 0.55) { const cs = Math.cos(h.yaw), sn = Math.sin(h.yaw), wide = own.filter((i) => { const x = c.at[i][0] - h.at[0], y = c.at[i][1] - h.at[1]; return Math.abs(x * cs + y * sn) > h.wide[0] / 2 + near || Math.abs(y * cs - x * sn) > h.wide[1] / 2 + near; }).map((i) => c.at[i][2] - floor).sort((p, q) => p - q), from = wide.length ? wide[Math.floor(wide.length * 0.95)] : 0; if (top - from > 0.012) head = { at: h.at, yaw: h.yaw, wide: h.wide, from }; } }
    out.push({ ...(head ? { head } : {}), at: [b.at[0], b.at[1], top / 2], yaw: b.yaw, wide: b.wide, tall: top, top, dots: own.length, who: name, share: n / own.length, gap: near });
  }
  return out.sort((p, q) => q.dots - p.dots);
}
/** How sure a detector is of a name, from how much of the picture the thing fills. Nominal. */
export const sureness = (l: Lump) => l.share * (1 - Math.exp(-l.dots / 14));

/** A way of taking hold from straight above. `way` is the direction the fingers close along, `width` what they close on, `z` how high the finger tips stop. */
export type Hold = { at: Vec; way: number; width: number; z: number; cost: number };
/** `open` how far the fingers part, `deep` how much finger there is below the palm, `thick` one finger and `broad` its width, metres. */
export type Jaws = { open: number; deep: number; thick: number; broad: number };
const beside = (l: Lump, x: number, y: number) => { const c = Math.cos(l.yaw), s = Math.sin(l.yaw), dx = x - l.at[0], dy = y - l.at[1]; return Math.hypot(Math.max(0, Math.abs(dx * c + dy * s) - l.wide[0] / 2), Math.max(0, Math.abs(dy * c - dx * s) - l.wide[1] / 2)); };
/** Every good way of picking it up with two fingers, the best first: across its narrow side if there's a choice, clear of its neighbours, and not needing the wrist to turn far. Says why when there's none. */
export function holds(whole: Lump, all: Lump[], j: Jaws, wrist = 0): Hold[] | string {
  // By its handle, if it has one.
  const spare = 0.006, out: Hold[] = [], h = whole.head, l: Lump = h ? { ...whole, at: [h.at[0], h.at[1], whole.at[2]], yaw: h.yaw, wide: h.wide, tall: whole.top - h.from } : whole; if (Math.min(...l.wide) > j.open - spare) return `It's ${Math.round(Math.min(...l.wide) * 1000)} mm across and the fingers open ${Math.round(j.open * 1000)}`;
  const z = Math.max(h ? h.from + 0.004 : 0.004, l.top - Math.min(j.deep - 0.006, Math.max(0.018, l.tall * 0.62)));
  for (const k of [0, 1]) { const width = l.wide[k]; if (width > j.open - spare) continue; const way = l.yaw + (k * Math.PI) / 2, r = Math.min(j.open, width + 0.03) / 2 + j.thick / 2, hit = [1, -1].some((s) => all.some((o) => o !== whole && o.top > z - 0.002 && Math.min(...[-0.5, 0, 0.5].map((b) => beside(o, l.at[0] + s * r * Math.cos(way) - b * j.broad * Math.sin(way), l.at[1] + s * r * Math.sin(way) + b * j.broad * Math.cos(way)))) < j.thick / 2 + 0.003)); const turn = Math.abs(Math.atan2(Math.sin(2 * (way - wrist)), Math.cos(2 * (way - wrist))) / 2); out.push({ at: [l.at[0], l.at[1], z], way, width, z, cost: (hit ? 10 : 0) + width * 4 + turn * 0.03 }); }
  if (!out.length) return "It's too wide for the fingers any way round"; out.sort((a, b) => a.cost - b.cost); return out[0].cost >= 10 ? "There's no room for a finger beside it" : out.filter((h) => h.cost < 10);
}
/** A camera that was calibrated by hand is never quite where the arm thinks. This moves it by a fixed amount, up to about twice `mm` and `deg`. */
export const nudged = (d: { bell(): number }, mm: number, deg: number): ((now: Stand) => Stand) => { const move: Vec = [d.bell() * mm, d.bell() * mm, d.bell() * mm].map((v) => v / 1000) as Vec, tip = euler([d.bell() * deg, d.bell() * deg, d.bell() * deg]); return (now) => ({ from: add(now.from, turned(now.R, move)), R: times(now.R, tip) }); };
