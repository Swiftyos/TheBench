// Shapes written down as plain data, in millimetres. The 3D view, weights, drawings, print files and strength tests all read the same ones.
import type { Kernel, Shape } from "../geometry";
import { cross, dot, sub, unit, type Vec } from "../sim/engine";
import { insideOf, surface, trimmedEdges, wallAt, type Trim } from "./edges";

export type V2 = [number, number];
type Where = { at?: Vec; /** Degrees about x, then y, then z. */ turn?: Vec };
export type Solid = Where & (
  | { k: "box"; size: Vec; r?: number }
  | { k: "rod"; r: number; r2?: number; len: number; n?: number }
  | { k: "ball"; r: number; squash?: Vec; n?: number }
  | { k: "plate"; line: V2[]; holes?: V2[][]; t: number }
  | { k: "spin"; line: V2[]; n?: number }
  | { k: "loft"; rings: Vec[][]; /** The last ring joins on to the first. */ closed?: true }
  | { /** Any closed skin, for what no plainer shape can hold: something stuffed, or cloth that has fallen. */ k: "mesh"; /** x, y, z one after another, mm. */ p: number[]; /** Three places in that list to a triangle, anticlockwise seen from outside. */ t: number[] }
  | ({ /** The one shape in `of`, with some of its edges rounded or bevelled. */ k: "edge"; of: [Solid] } & Trim)
  | { /** The one shape in `of`, hollowed out to walls `t` thick, and open towards these. */ k: "shell"; of: [Solid]; t: number; open: Vec[] }
  | { /** The first shape, with the others cut into the face that looks `out`, or built up on it. Each is drawn as if that face lay at nought, and `spots` says where to look for the face under it. */ k: "face"; of: Solid[]; out: Vec; add?: true; /** Each is drawn 1 deep, and goes as deep as the wall there is thick. */ wall?: true; spots: Vec[][] }
  | { k: "hull" | "join" | "cut" | "both"; of: Solid[]; /** Keeps only the main lump, and any other worth having. */ main?: true; /** Stretched by this much along x, y and z, before it's turned. Less than nought mirrors it. */ by?: Vec });
export type Axis = "x" | "y" | "z";
const LAY: Record<Axis, Vec | undefined> = { x: [0, 90, 0], y: [-90, 0, 0], z: undefined };
const O: Vec = [0, 0, 0];

// ---- writing shapes ----
export const box = (x: number, y: number, z: number, at: Vec = O, r = 0): Solid => ({ k: "box", size: [x, y, z], at, ...(r ? { r } : {}) });
export const rod = (r: number, len: number, axis: Axis = "z", at: Vec = O, n?: number): Solid => ({ k: "rod", r, len, at, turn: LAY[axis], ...(n ? { n } : {}) });
/** Narrows from `r` at the low end of the axis to `r2` at the high end. */
/** The hole a ball bearing presses into, in a print: a little too big all round, with three thin ribs that crush to fit it. */
export const seat = (r: number, len: number, axis: Axis = "z", at: Vec = O): Solid => cut(rod(r + 0.2, len, axis, at, 48), ...[90, 210, 330].map((d) => { const [u, v] = [Math.cos((d * Math.PI) / 180) * (r + 0.62), Math.sin((d * Math.PI) / 180) * (r + 0.62)], to: Vec = axis === "x" ? [0, u, v] : axis === "y" ? [u, 0, v] : [u, v, 0]; return rod(0.7, len + 0.2, axis, [at[0] + to[0], at[1] + to[1], at[2] + to[2]], 16); }));
export const cone = (r: number, r2: number, len: number, axis: Axis = "z", at: Vec = O, n?: number): Solid => ({ k: "rod", r, r2, len, at, turn: LAY[axis], ...(n ? { n } : {}) });
export const ball = (r: number, at: Vec = O, squash?: Vec): Solid => ({ k: "ball", r, at, ...(squash ? { squash } : {}) });
export const plate = (line: V2[], t: number, holes: V2[][] = [], at: Vec = O, turn?: Vec): Solid => ({ k: "plate", line, t, at, ...(holes.length ? { holes } : {}), ...(turn ? { turn } : {}) });
/** Spins an outline of [radius, height] round z. */
export const spin = (line: V2[], at: Vec = O, axis: Axis = "z", n?: number): Solid => ({ k: "spin", line, at, turn: LAY[axis], ...(n ? { n } : {}) });
export const hull = (...of: Solid[]): Solid => ({ k: "hull", of });
export const join = (...of: Solid[]): Solid => (of.length === 1 ? of[0] : { k: "join", of });
export const cut = (from: Solid, ...away: Solid[]): Solid => (away.length ? { k: "cut", of: [from, ...away] } : from);
/** The same, but crumbs the cutting leaves beside the main lump are swept up. */
export const trimmed = (from: Solid, ...away: Solid[]): Solid => (away.length ? { k: "cut", of: [from, ...away], main: true } : from);
export const both = (...of: Solid[]): Solid => ({ k: "both", of });
export const put = (s: Solid, at: Vec, turn?: Vec): Solid => ({ k: "join", of: [s], at, ...(turn ? { turn } : {}) });
export const tube = (R: number, r: number, len: number, axis: Axis = "z", at: Vec = O, n?: number): Solid => put(cut(rod(R, len, "z", O, n), rod(r, len + 2, "z", O, n)), at, LAY[axis]);
/** The same shape, bigger all round by `g`, or smaller if it's negative. For cutting the seat a part drops into. What's cut out of it stays the size it was. */
export function swell(s: Solid, g: number): Solid {
  if (s.k === "box") return { ...s, size: s.size.map((x) => Math.max(0.1, x + g * 2)) as Vec, ...(s.r ? { r: Math.max(0.1, s.r + g) } : {}) };
  if (s.k === "rod") return { ...s, r: Math.max(0.05, s.r + g), ...(s.r2 === undefined ? {} : { r2: Math.max(0.05, s.r2 + g) }), len: Math.max(0.1, s.len + g * 2) };
  if (s.k === "ball") return { ...s, r: Math.max(0.05, s.r + g / Math.min(...(s.squash ?? [1, 1, 1]))) };
  if (s.k === "cut") return { ...s, of: [swell(s.of[0], g), ...s.of.slice(1)] };
  if (s.k === "hull" || s.k === "join" || s.k === "both") return { ...s, of: s.of.map((x) => swell(x, g)) };
  if (s.k === "edge") return { ...s, of: [swell(s.of[0], g)], r: Math.max(0.02, s.r + (s.how === "round" ? g : 0.6 * g)) };
  if (s.k === "shell") return { ...s, of: [swell(s.of[0], g)], t: s.t + 2 * g };
  if (s.k === "face") return { ...s, of: s.of.map((x, i) => (i && !s.add ? x : swell(x, g))) };
  if (s.k === "loft") { const mid = s.rings.map((r) => [0, 1, 2].map((k) => r.reduce((a, p) => a + p[k], 0) / r.length) as Vec), n = s.rings.length; return { ...s, rings: s.rings.map((r, i) => { const a = mid[i], b = mid[i === 0 ? 1 : i === n - 1 ? n - 2 : i], d = [0, 1, 2].map((k) => a[k] - b[k]), l = Math.hypot(...d) || 1, out = i === 0 || i === n - 1 ? d.map((x) => (x / l) * g) : [0, 0, 0]; return r.map((p) => { const v = [0, 1, 2].map((k) => p[k] - a[k]), q = Math.hypot(...v) || 1, f = Math.max(0.05, (q + g) / q); return [0, 1, 2].map((k) => a[k] + v[k] * f + out[k]) as Vec; }); }) }; }
  return s;
}
/** Rounded bar between two points. */
export const strut = (a: Vec, b: Vec, r: number, r2 = r): Solid => hull(ball(r, a), ball(r2, b));

/** The turn that points something drawn along z in this direction. */
export const along = (d: Vec): Vec => { const n = Math.hypot(...d) || 1; return [(-Math.asin(d[1] / n) * 180) / Math.PI, (Math.atan2(d[0], d[2]) * 180) / Math.PI, 0]; };

// ---- outlines ----
export const disc = (r: number, n = 24, x = 0, y = 0): V2[] => Array.from({ length: n }, (_, i) => [x + r * Math.cos((i * 2 * Math.PI) / n), y + r * Math.sin((i * 2 * Math.PI) / n)]);
export const rect = (w: number, h: number, r = 0, x = 0, y = 0): V2[] => {
  if (r <= 0) return [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
  r = Math.min(r, w / 2, h / 2); const out: V2[] = [];
  for (const [i, [cx, cy]] of ([[1, -1], [1, 1], [-1, 1], [-1, -1]] as V2[]).entries()) for (let k = 0; k <= 5; k++) { const a = ((i - 1 + k / 5) * Math.PI) / 2; out.push([x + cx * (w / 2 - r) + r * Math.cos(a), y + cy * (h / 2 - r) + r * Math.sin(a)]); }
  return out;
};
/** A long hole or arm from one point to another, `r` either side. */
export const slot = (a: V2, b: V2, r: number, r2 = r): V2[] => { const t = Math.atan2(b[1] - a[1], b[0] - a[0]), out: V2[] = []; for (let k = 0; k <= 8; k++) { const f = t + Math.PI / 2 + (k * Math.PI) / 8; out.push([a[0] + r * Math.cos(f), a[1] + r * Math.sin(f)]); } for (let k = 0; k <= 8; k++) { const f = t - Math.PI / 2 + (k * Math.PI) / 8; out.push([b[0] + r2 * Math.cos(f), b[1] + r2 * Math.sin(f)]); } return out; };
/** Squared-off oval: n = 2 is an oval, bigger is boxier. */
export const oval = (w: number, h: number, n = 2.6, count = 32): V2[] => Array.from({ length: count }, (_, i) => { const a = (i * 2 * Math.PI) / count, c = Math.cos(a), s = Math.sin(a); return [(Math.sign(c) * Math.abs(c) ** (2 / n) * w) / 2, (Math.sign(s) * Math.abs(s) ** (2 / n) * h) / 2]; });
/** A wing section, leading edge at x = 0 and tail at x = -chord, so it faces forward. Thickness and camber as shares of the chord. */
export const foil = (chord: number, thick = 0.12, camber = 0.02, count = 14): V2[] => {
  const up: V2[] = [], down: V2[] = [];
  for (let i = 0; i <= count; i++) { const x = (1 - Math.cos((i * Math.PI) / count)) / 2, t = 5 * thick * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4) + 0.0012 * x, p = 0.4, c = x < p ? (camber / p ** 2) * (2 * p * x - x * x) : (camber / (1 - p) ** 2) * (1 - 2 * p + 2 * p * x - x * x); up.push([-x * chord, (c + t) * chord]); down.push([-x * chord, (c - t) * chord]); }
  return [...up.reverse(), ...down.slice(1)];
};
/** A body drawn as slices along x: [x, width, height, middle height, squareness]. */
export const pod = (slices: [number, number, number, number?, number?][], count = 32): Solid => ({ k: "loft", rings: slices.map(([x, w, h, z = 0, n = 2.6]) => oval(w, h, n, count).map(([a, b]): Vec => [x, a, b + z])) });
/** Same, but slices stacked up z: [z, length in x, width in y, middle x, squareness]. */
export const stack = (slices: [number, number, number, number?, number?][], count = 32): Solid => ({ k: "loft", rings: slices.map(([z, l, w, x = 0, n = 2.6]) => oval(l, w, n, count).map(([a, b]): Vec => [a + x, b, z])) });
/** A wing from one section to the next: each is [x of the leading edge, y, z, chord, twist in degrees]. More twist lifts the front edge, as it does for the simulator. `tall` stands it up as a fin, whose up is to its left. */
export const wing = (sections: [number, number, number, number, number?][], thick = 0.12, camber = 0.02, tall = false): Solid => ({ k: "loft", rings: sections.map(([x, y, z, chord, twist = 0]) => { const a = (twist * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return foil(chord, thick, camber).map(([p, q]): Vec => { const f = p * c - q * s, u = q * c + p * s; return tall ? [x + f, y + u, z] : [x + f, y, z + u]; }); }) });

// ---- making them real ----
type Man = any;
const cache = new Map<string, Shape>();
/** Bigger pieces made lately, still in the modeller's own form. A dozen parts have to fit round the same body, and it's worked out once for all of them. */
let whose: unknown; const lately = new Map<string, { m: Man; tris: number }>(), steps = (s: Solid): number => ("of" in s ? s.of.reduce((n, x) => n + steps(x), 1) : 0);
/** For a page, which mustn't stand still. After `until` nothing new is cut here: it stops with `out` set, and a worker can be asked instead. */
export const patience = { until: Infinity, out: false };
/** Every shape asked for since somebody began to listen, to hand to another thread, and how it's taken in there. */
export const heard: { by: Map<string, Shape> | null } = { by: null }, learn = (l: Iterable<[string, Shape]>) => { for (const [k, s] of l) cache.set(k, s); };
/** Anything else that took long to work out from shapes, kept the way they're kept, so a worker can hand it to the page as well. It has to be plain: no functions in it. */
export function once<T>(key: string, how: () => T): T { const had = cache.get(key) as (Shape & { more?: T }) | undefined; if (had) { heard.by?.set(key, had); return had.more as T; } const kept = { positions: new Float32Array(0), triangles: new Uint32Array(0), more: how() }; cache.set(key, kept); heard.by?.set(key, kept); return kept.more; }
/** Could this turn out to be nothing at all? */
const mayBeNothing = (s: Solid): boolean => s.k === "both" || s.k === "cut" || (s.k === "join" && s.of.some(mayBeNothing));
/** Works a shape out as triangles. The same shape is only ever worked out once. */
export function shapeOf(kernel: Kernel, s: Solid): Shape {
  const key = JSON.stringify(s), had = cache.get(key); if (had) { heard.by?.set(key, had); return had; }
  return worked(kernel, s, (m) => {
    const mesh = m.getMesh(), n = mesh.numProp, count = mesh.vertProperties.length / n, positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) positions[i * 3 + k] = mesh.vertProperties[i * n + k];
    const out: Shape = { positions, triangles: new Uint32Array(mesh.triVerts) }; if (cache.size > 6000) cache.clear(); cache.set(key, out); heard.by?.set(key, out); return out;
  });
}
/** What didn't quite go as asked, by the shape it happened to. */
const remarks = new Map<string, string>(), remark = (name: string, says?: string) => { if (remarks.size > 4000) remarks.clear(); if (says) remarks.set(name, says); else remarks.delete(name); };
/** What there is to say about a shape that's been worked out: a round that had to be smaller, a hole that misses. */
export const saidOf = (s: Solid): string[] => ("of" in s ? [...new Set([...s.of.flatMap(saidOf), ...(s.k === "edge" || s.k === "shell" || s.k === "face" ? [remarks.get(JSON.stringify(s))] : [])])].filter((x): x is string => !!x) : []);
/** The same shape, with everything drawn on a face put at that face's own height, so whoever reads it can see plain cuts and lumps. */
export function settled(kernel: Kernel, s: Solid): Solid {
  if (!("of" in s) || !faced(s)) return s; const of = s.of.map((x) => settled(kernel, x)); if (s.k !== "face") return { ...s, of } as Solid;
  const at = worked(kernel, of[0], (m) => s.spots.map((l) => { const v = surface(m, s.out, l); return v === null ? null : { v, deep: s.wall ? wallAt(m, s.out, l, v) : 1 }; })), l = of.slice(1).flatMap((x, i) => { const q = at[i]; return q ? [put(s.wall ? deepened(x, q.deep) : x, s.out.map((v) => v * q.v + 0) as Vec)] : []; }), { at: where, turn } = s, q = !l.length ? of[0] : s.add ? join(of[0], ...l) : cut(of[0], ...l); return where || turn ? { k: "join", of: [q], ...(where ? { at: where } : {}), ...(turn ? { turn } : {}) } : q;
}
/** Something drawn 1 deep, made this deep. */
const deepened = (x: Solid, deep: number): Solid => ("by" in x && x.by ? { ...x, by: [x.by[0], x.by[1], x.by[2] * deep] } : x);
const faced = (s: Solid): boolean => s.k === "face" || ("of" in s && s.of.some(faced));
/** The same, still in the modeller's own form, to measure or to cut further. Whoever asks for it has to `delete()` it. */
export const solidOf = (kernel: Kernel, s: Solid): Man => worked(kernel, s, (m) => m.translate([0, 0, 0]));
function worked<T>(kernel: Kernel, s: Solid, then: (m: Man) => T): T {
  if (patience.until < Infinity && performance.now() > patience.until) { patience.out = true; throw new Error("This takes longer than a page should stand still."); }
  const { Manifold, Mesh } = kernel.m as any, bin: Man[] = [], keep = (m: Man): Man => { bin.push(m); return m; };
  const segs = (r: number) => Math.max(12, Math.min(48, Math.round(6 * Math.sqrt(r + 1) / 2) * 4));
  if (whose !== kernel.m) { lately.clear(); whose = kernel.m; } // another copy of the modeller can't use this one's pieces
  /** Everything made for this shape, by the piece it came from and by what describes it. */
  const went = new Map<Solid, Man>(), names = new Map<string, Man>();
  const go = (s: Solid): Man => {
    const name = steps(s) > 6 || s.k === "edge" || s.k === "shell" || s.k === "face" ? JSON.stringify(s) : "", had = went.get(s) ?? (name ? names.get(name) ?? lately.get(name)?.m : undefined); if (had) return had; let m: Man;
    if (s.k === "box") m = s.r ? keep(keep(Manifold.extrude([rect(s.size[0], s.size[1], s.r)], s.size[2])).translate([0, 0, -s.size[2] / 2])) : keep(Manifold.cube(s.size, true));
    else if (s.k === "rod") m = keep(Manifold.cylinder(s.len, s.r, s.r2 ?? s.r, s.n ?? segs(Math.max(s.r, s.r2 ?? 0)), true));
    else if (s.k === "ball") { m = keep(Manifold.sphere(s.r, s.n ?? Math.min(32, segs(s.r)))); if (s.squash) m = keep(m.scale(s.squash)); }
    else if (s.k === "plate") m = keep(Manifold.extrude([wound(s.line, 1), ...(s.holes ?? []).map((h) => wound(h, -1))], s.t));
    else if (s.k === "spin") m = keep(Manifold.revolve([wound(s.line, 1)], s.n ?? segs(Math.max(...s.line.map((p) => p[0])))));
    else if (s.k === "loft") {
      const n = s.rings[0].length, v: number[] = [], t: number[] = [];
      for (const r of s.rings) for (const p of r) v.push(...p);
      const many = s.rings.length, top = (many - 1) * n; for (let j = 0; j + 1 < many + (s.closed ? 1 : 0); j++) for (let i = 0; i < n; i++) { const o = (j % many) * n, w = ((j + 1) % many) * n, k = (i + 1) % n; t.push(o + i, o + k, w + k, o + i, w + k, w + i); }
      // Each end is a fan from its middle, unless its outline is too bent for that.
      const end = (r: Vec[], from: number, out: boolean) => {
        const c = [0, 1, 2].map((i) => r.reduce((a, p) => a + p[i], 0) / n) as Vec, N = r.map((p, i) => cross(sub(p, c), sub(r[(i + 1) % n], c))), w = N.reduce((a, q) => [a[0] + q[0], a[1] + q[1], a[2] + q[2]], [0, 0, 0] as Vec), put = (a: number, b: number, d: number) => (out ? t.push(a, b, d) : t.push(b, a, d));
        if (N.every((q) => dot(q, w) >= -1e-9 * dot(w, w))) { v.push(...c); const k = v.length / 3 - 1; for (let i = 0; i < n; i++) put(k, from + i, from + ((i + 1) % n)); return; }
        const z = unit(w), x = unit(cross(Math.abs(z[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], z)), y = cross(z, x); for (const [a, b, d] of (kernel.m as any).triangulate([r.map((p) => [dot(p, x), dot(p, y)])]) as Vec[]) put(from + a, from + b, from + d);
      };
      if (!s.closed) { end(s.rings[0], 0, false); end(s.rings[many - 1], top, true); }
      m = keep(new Manifold(new Mesh({ numProp: 3, vertProperties: new Float32Array(v), triVerts: new Uint32Array(t) })));
      if (m.volume() < 0) { for (let i = 0; i < t.length; i += 3) [t[i], t[i + 1]] = [t[i + 1], t[i]]; m = keep(new Manifold(new Mesh({ numProp: 3, vertProperties: new Float32Array(v), triVerts: new Uint32Array(t) }))); }
    } else if (s.k === "edge") { const q = trimmedEdges(kernel, keep, go(s.of[0]), s); m = q.m; remark(name, q.says); }
    else if (s.k === "shell") { const [q, body] = [hollow(s.of[0], s.t, s.open), go(s.of[0])]; m = q ? keep(body.subtract(q)) : body; remark(name, q ? undefined : `It can't be hollowed out with walls ${Math.round(s.t * 10) / 10} mm thick.`); }
    else if (s.k === "face") { const body = go(s.of[0]), l = s.of.slice(1).flatMap((x, i) => { const at = surface(body, s.out, s.spots[i]); return at === null ? [] : [keep(go(s.wall ? deepened(x, wallAt(body, s.out, s.spots[i], at)) : x).translate(s.out.map((v) => v * at) as Vec))]; }); m = !l.length ? body : keep(s.add ? Manifold.union([body, ...l]) : Manifold.difference([body, ...l])); remark(name, l.length < s.of.length - 1 ? (s.add ? "Some of what's built on here has nothing under it." : "Some of what's cut here misses it.") : undefined); }
    else if (s.k === "mesh") m = keep(new Manifold(new Mesh({ numProp: 3, vertProperties: Float32Array.from(s.p), triVerts: Uint32Array.from(s.t) })));
    else { /* An empty piece in a join can crash the library, so those are left out. */ let list = s.of.map(go).filter((x, i) => s.k === "hull" || s.k === "both" || (s.k === "cut" && !i) || !mayBeNothing(s.of[i]) || !x.isEmpty()); if (s.k === "cut" && list.length > 2) { /* What doesn't reach it can't cut it. */ const q = list[0].boundingBox(); list = list.filter((x, i) => { if (!i) return true; const o = x.boundingBox(); return [0, 1, 2].every((k) => o.min[k] <= q.max[k] && o.max[k] >= q.min[k]); }); } m = list.length === 1 ? list[0] : keep(s.k === "hull" ? Manifold.hull(list) : s.k === "join" ? Manifold.union(list) : s.k === "cut" ? Manifold.difference(list) : Manifold.intersection(list)); if (s.main && list.length > 1 && !m.isEmpty()) { const l: Man[] = m.decompose().map(keep); if (l.length > 1) { const v = l.map((x) => x.volume() as number), most = Math.max(...v), big = l.filter((_, i) => v[i] > 0.12 * most); m = big.length === 1 ? big[0] : keep(Manifold.union(big)); } } }
    if ("by" in s && s.by) m = keep(m.scale(s.by)); if (s.turn) m = keep(m.rotate(s.turn)); if (s.at && (s.at[0] || s.at[1] || s.at[2])) m = keep(m.translate(s.at)); went.set(s, m); if (name) names.set(name, m); return m;
  };
  /** The room inside a shape. Rounded edges get as much less round inside as the wall is thick, so that's worked out from the shape before its edges were rounded. */
  const hollow = (x: Solid, t: number, open: Vec[], past = 1): Man | null => {
    const w = x.k === "join" && x.of.length === 1 && !x.by && !x.turn?.some(Boolean) && !x.at?.some(Boolean) ? x.of[0] : x; if (w.k !== "edge" || w.at?.some(Boolean) || w.turn?.some(Boolean)) return insideOf(kernel, keep, go(w), t, open, past);
    const q = hollow(w.of[0], t, open, past + w.r), less = w.how === "round" ? t : 0.586 * t, r = w.r - less; return q && r > 0.15 ? trimmedEdges(kernel, keep, q, { ...w, r, ...(w.b === undefined ? {} : { b: Math.max(0.1, w.b - less) }) }).m : q;
  };
  try {
    const m = go(s); if (m.status() !== "NoError") throw new Error(`Shape: ${m.status()}`); if (m.isEmpty()) throw new Error("Shape came out empty."); return then(m);
  } finally {
    // The oldest go first. A piece in a plain wrapper is one and the same object under two names, so it's only let go when neither is left.
    for (const [n, m] of names) lately.set(n, { m, tris: m.numTri() }); let tris = 0; for (const x of lately.values()) tris += x.tris; for (const [n, x] of lately) { if (lately.size <= 120 && tris < 250000) break; lately.delete(n); tris -= x.tris; bin.push(x.m); }
    const stay = new Set([...lately.values()].map((x) => x.m)); for (const m of new Set(bin)) if (!stay.has(m)) m.delete();
  }
}
/** Outlines run anticlockwise and holes clockwise, whichever way they were drawn. */
const wound = (l: V2[], way: 1 | -1) => (Math.sign(l.reduce((a, p, i) => { const q = l[(i + 1) % l.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) === -way ? [...l].reverse() : l);
/** Every flat plate in a shape, for cutting files. */
export const plates = (s: Solid): (Solid & { k: "plate" })[] => (s.k === "plate" ? [s] : "of" in s ? s.of.flatMap(plates) : []);
