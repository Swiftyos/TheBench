// One machine laid out for its papers: every part numbered once, every item in its place, and the sizes worth writing down.
import type { Kernel, Shape } from "../../geometry";
import type { Box2, View } from "../../lines";
import { project, view } from "../../lines";
import { add, euler, times, turned, type Mat, type Vec } from "../../sim/engine";
import { SCREWS } from "../fasten";
import { restPoint, rows, type Built, type Item, type Machine, type Row, type Stock } from "../model";
import { join, shapeOf, type Solid } from "../solid";
import { crossings, type Body, type Crossing } from "./see";
import type { Glue } from "./shop";
import { heap } from "./touch";

/** A line of the parts list. The number is the same on every sheet, balloon and table. */
export type Part = { no: number; type: string; name: string; qty: number; items: number[]; row?: Row; extra?: Built["m"]["extras"][number]; /** The line it comes out of: 119 bricks laid from the 133 the list buys. */ from?: number; /** What its sheet and its files are called, if its type wouldn't tell anybody. */ file?: string };
/** What a loose extra comes to. As in the model's own `cost()`, the price is for the lot. Some designs give the price of one: then the lot would come to under 2 cents each, which nothing does. */
export const sum = (x: Built["m"]["extras"][number]) => (x.price < x.qty * 0.019 ? x.qty * x.price : x.price);
/** What everything bought and made comes to, nominal. */
export const total = (b: Built) => rows(b).reduce((a, r) => a + r.price, 0) + b.m.extras.reduce((a, x) => a + sum(x), 0);
export type Placed = { R: Mat; at: Vec };
export type Scene = { kernel: Kernel; b: Built; parts: Part[]; /** Which parts come off planks, glued up or not, by how the wood is bought. It's null while that's being worked out. */ glued?: () => Map<string, Glue> | undefined | null; /** Part of each item, or nothing for things they already have. */ of: (Part | undefined)[]; bodies: Body[]; place: Placed[]; /** Lines where parts run into each other. Worked out the first time they're wanted. */ cross(): Crossing[] };
/** What the material library picked for a piece of a design: the real thing to buy, how thick, and why. */
export const pickedFor = (m: Machine, i: Item): Stock | undefined => (i.own || i.how === "buy" || !i.piece ? undefined : m.stock?.[i.piece]);
/** Third angle: each view is what you see from that side, drawn on that side. x is forward, y left, z up. */
export const FRONT = view([1, 0, 0], [0, 0, 1]), SIDE = view([0, 1, 0], [0, 0, 1]), TOP = view([0, 0, 1], [-1, 0, 0]), ISO = view([1, -1, 0.8165], [0, 0, 1]);
/** Shaped to its loads, so its surface is all there is: the solid it was drawn from is what it looked like before. */
export const shaped = (i: Pick<Item, "note">) => /^Shaped to its loads\./.test(i.note ?? "");
export const solidOf = (i: Item): Solid => (i.bits.length > 1 ? join(...i.bits.map((x) => x.s)) : i.bits[0].s);

/** What has no hard edges of its own. */
const SOFT = /^(canvas|cotton|felt|fleece|leather|yarn|nylonskirt|rope|mache|bread|food)$/;
/** Scenery with fewer facets: the lettuces in a bed don't need every wrinkle at one to twenty. */
const thinned = new WeakMap<Shape, Shape>();
function thin(kernel: Kernel, s: Shape, slack: number): Shape {
  let out = thinned.get(s); if (out) return out; const { Manifold, Mesh } = kernel.m as any, bin: { delete(): void }[] = [];
  try { const mesh = new Mesh({ numProp: 3, vertProperties: new Float32Array(s.positions), triVerts: new Uint32Array(s.triangles) }); mesh.merge(); const whole = new Manifold(mesh); bin.push(whole); const less = whole.simplify(slack); bin.push(less); const m = less.getMesh(); out = m.triVerts.length ? { positions: new Float32Array(m.vertProperties), triangles: new Uint32Array(m.triVerts) } : s; } catch { out = s; } finally { bin.forEach((q) => q.delete()); }
  thinned.set(s, out); return out;
}
/** Twice its volume over its skin: how thick something is, whatever its shape. */
const stout = ({ positions: p, triangles: t }: Shape) => { let v = 0, a = 0; for (let i = 0; i < t.length; i += 3) { const [q, r, s] = [t[i] * 3, t[i + 1] * 3, t[i + 2] * 3], n = [(p[r + 1] - p[q + 1]) * (p[s + 2] - p[q + 2]) - (p[r + 2] - p[q + 2]) * (p[s + 1] - p[q + 1]), (p[r + 2] - p[q + 2]) * (p[s] - p[q]) - (p[r] - p[q]) * (p[s + 2] - p[q + 2]), (p[r] - p[q]) * (p[s + 1] - p[q + 1]) - (p[r + 1] - p[q + 1]) * (p[s] - p[q])]; v += (p[q] * n[0] + p[q + 1] * n[1] + p[q + 2] * n[2]) / 6; a += Math.hypot(...n) / 2; } return a ? (2 * Math.abs(v)) / a : 0; };
/** The same piece without its short waves: a step towards the neighbours, then a slightly longer one back, so the stitches go and the shape stays (Taubin's smoothing). */
function calm(s: Shape, rounds = 12): Shape {
  const n = s.positions.length / 3, t = s.triangles, near = new Uint32Array(n); let p = Float64Array.from(s.positions); for (const v of t) near[v] += 2;
  for (let r = 0; r < rounds * 2; r++) { const w = r % 2 ? -0.53 : 0.5, sum = new Float64Array(n * 3); for (let i = 0; i < t.length; i++) { const u = t[i] * 3, v = t[i % 3 === 2 ? i - 2 : i + 1] * 3; for (let k = 0; k < 3; k++) { sum[u + k] += p[v + k]; sum[v + k] += p[u + k]; } } p = p.map((v, i) => { const c = near[Math.floor(i / 3)]; return c ? v + w * (sum[i] / c - v) : v; }); }
  // Where a round starts, a dozen edges and more meet in one point. That first ring is laid flat, or it shows as a small star.
  const ring = new Map<number, Set<number>>(); for (let i = 0; i < n; i++) if (near[i] >= 20) ring.set(i, new Set()); for (let i = 0; i < t.length; i++) for (const k of [1, 2]) ring.get(t[i])?.add(t[i - (i % 3) + ((i + k) % 3)]);
  for (const [i, l] of ring) { const q = [...l], mid = [0, 1, 2].map((k) => q.reduce((a, j) => a + p[j * 3 + k], 0) / q.length), way = [0, 0, 0]; for (let a = 0; a < t.length; a += 3) if (t[a] === i || t[a + 1] === i || t[a + 2] === i) { const [u, v, x] = [t[a] * 3, t[a + 1] * 3, t[a + 2] * 3]; for (let k = 0; k < 3; k++) { const f = (k + 1) % 3, g = (k + 2) % 3; way[k] += (p[v + f] - p[u + f]) * (p[x + g] - p[u + g]) - (p[v + g] - p[u + g]) * (p[x + f] - p[u + f]); } } const long = Math.hypot(...way) || 1; for (const j of [i, ...q]) { const off = way.reduce((a, w, k) => a + (w / long) * (p[j * 3 + k] - mid[k]), 0); for (let k = 0; k < 3; k++) p[j * 3 + k] -= (off * way[k]) / long; } }
  return { positions: Float32Array.from(p), triangles: t };
}
/** Crochet is modelled stitch by stitch, and drawn small that's a scribble. Each piece is calmed and thinned by its own size, then they're joined, so an eye shows all round where it meets the face. */
const crocheted = new WeakMap<Shape, { of: Shape[]; out: Shape }[]>();
function plain(kernel: Kernel, of: Shape[]): Shape {
  const had = crocheted.get(of[0])?.find((x) => x.of.length === of.length && x.of.every((q, i) => q === of[i])); if (had) return had.out;
  const long = (s: Shape) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < s.positions.length; i++) { const v = s.positions[i], k = i % 3; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } return Math.max(...hi.map((v, k) => v - lo[k])); }, all = Math.max(...of.map(long)), few = of.map((s) => { const w = long(s); return s.triangles.length < 4500 ? thin(kernel, s, w * 0.004) : thin(kernel, calm(s), Math.min(stout(s) / 4, Math.max(all * 0.0035, w * 0.012))); });
  let out = few.length > 1 ? heap(few) : few[0]; if (few.length > 1) { const { Manifold, Mesh } = kernel.m as any, bin: { delete(): void }[] = []; try { const l = few.map((s) => { const mesh = new Mesh({ numProp: 3, vertProperties: new Float32Array(s.positions), triVerts: new Uint32Array(s.triangles) }); mesh.merge(); const m = new Manifold(mesh); bin.push(m); return m; }), one = Manifold.union(l); bin.push(one); const m = one.getMesh(); if (m.triVerts.length) out = { positions: new Float32Array(m.vertProperties), triangles: new Uint32Array(m.triVerts) }; } catch { /* It stays a heap. */ } finally { bin.forEach((q) => q.delete()); } }
  crocheted.set(of[0], [...(crocheted.get(of[0]) ?? []), { of, out }]); return out;
}
/** What a piece is for, in the design's own words: "holds the bulb and its wires". */
export const doesOf = (s: Scene, q: Part): string => { const i = s.b.m.items[q.items[0]] as Item | undefined, d = s.b.m.use?.does; return i && d ? (d[i.piece ?? ""] ?? d[i.key] ?? "") : ""; };
export function sceneOf(kernel: Kernel, b: Built): Scene {
  const said = new Map<string, string[]>(); for (const i of b.m.items) if (!i.own) said.set(i.type, [...(said.get(i.type) ?? []), i.name]);
  const parts: Part[] = rows(b).map((row, i) => { /* Under the name it has in the shop, if the design has picked one. */ const it = b.m.items.find((q) => q.type === row.type && !q.own), got = it && pickedFor(b.m, it); return { no: i + 1, type: row.type, name: jointly(said.get(row.type) ?? [row.name]), qty: row.qty, items: [], row: got ? { ...row, mat: got.name } : row }; }), by = new Map(parts.map((p) => [p.type, p])), of = b.m.items.map((i) => (i.own ? undefined : by.get(i.type)));
  // Two parts with one name can't be told apart on a bench, so each also says the size that differs, or which side it's for.
  const same = new Map<string, Part[]>(); for (const p of parts) same.set(p.name, [...(same.get(p.name) ?? []), p]);
  for (const l of same.values()) if (l.length > 1) { const sizes = l.map((p) => p.row!.size?.match(/[\d.]+/g) ?? []), k = [0, 1, 2].find((q) => sizes.every((n) => n[q] !== undefined) && new Set(sizes.map((n) => n[q])).size === l.length), hand: Record<string, string> = { l: "left", r: "right" }, side = l.map((p) => { const w = /-(left|right|l|r|front|back|rear|top|bottom|upper|lower|inner|outer)$/.exec(p.type)?.[1]; return w && (hand[w] ?? w); }), said = side.map((w, i) => w ?? (l.length === 2 && side[1 - i] === "right" ? "left" : undefined)), told = said.every((w) => w) && new Set(said).size === l.length; l.forEach((p, i) => { p.name = `${p.name}, ${told && k === undefined ? said[i] : k === undefined ? String.fromCharCode(65 + i) : `${sizes[i][k]} mm`}`; }); }
  // A design made from scratch numbers its pieces, and nobody can tell p3 from p4 in a folder. Those go by what the part is called.
  const files = new Set(parts.map((p) => p.type)); for (const p of parts) if (/^p\d+(-|$)/.test(p.type)) { const own = p.name.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || p.type; let id = own; for (let n = 2; files.has(id); n++) id = `${own}-${n}`; files.add(id); p.file = id; }
  of.forEach((p, i) => p?.items.push(i)); for (const extra of b.m.extras) parts.push({ no: parts.length + 1, type: `extra-${parts.length + 1}`, name: extra.name, qty: extra.qty, items: [], extra });
  const stems = (t: string) => t.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3).map((w) => w.replace(/s$/, "")); for (const p of parts) { const mat = b.m.items[p.items[0]]?.mat; if (p.row?.how !== "buy" || p.row.price || !mat || !b.m.paid?.includes(mat)) continue; const mine = stems(p.name), like = (q: Part) => stems(q.name).filter((w) => mine.includes(w)).length, best = parts.filter((q) => q.extra).sort((x, y) => like(y) - like(x))[0]; if (best && like(best)) p.from = best.no; }
  const place = b.m.items.map((i): Placed => ({ R: times(b.rest[i.link].turn, euler(i.turn)), at: restPoint(b, i.link, i.at) }));
  // A bought part is several solids pushed together. Joined up, the lines where they meet come out right. A rider or a wall is only an outline, a bowl of rice only a picture, and the bands of a knitted hat have no edges where they meet, so their solids are left lying in each other. So are the bits of a part shaped to its loads: its solid is what it was before.
  const load = (n: number) => b.shapes[n].reduce((a, q) => a + q.triangles.length / 3, 0), much = b.m.items.reduce((a, i, n) => a + (i.own ? load(n) : 0), 0) > 40000, dense = b.m.items.map((i, n) => much && !!i.own && load(n) > 1500), knit = b.m.items.map((i, n) => !i.own && i.mat === "yarn" && load(n) > 3000);
  const whole = b.m.items.map((i, n): Shape => { if (dense[n]) { const slack = Math.max(...b.bulk[n].hi.map((v, k) => v - b.bulk[n].lo[k])) * 0.035; return heap(b.shapes[n].map((q) => thin(kernel, q, slack))); } if (knit[n]) return plain(kernel, b.shapes[n]); if (b.shapes[n].length === 1) return b.shapes[n][0]; if (i.own || shaped(i) || b.m.paper === "card" || b.shapes[n].length > 60 || (SOFT.test(i.mat ?? "") && load(n) > 8000)) return heap(b.shapes[n]); try { return shapeOf(kernel, solidOf(i)); } catch { return b.shapes[n][0]; } });
  // Every loop of a scarf or grain of a loaf is modelled, and drawn small they only make a black patch. So do two dozen rope lashings.
  const many = new Map<string, number>(); for (const i of b.m.items) many.set(i.type, (many.get(i.type) ?? 0) + 1); const lots = b.m.items.map((i, n) => { const faces = whole[n].triangles.length / 3; return !i.own && i.how === "buy" && faces > 3000 && faces * many.get(i.type)! > 60000; });
  const soft = new Map<Shape, Shape>(), eased = (n: number) => { const s = whole[n], x = b.m.items[n]; if (x.own || knit[n] || (!lots[n] && (!SOFT.test(x.mat ?? "") || s.triangles.length < 36000))) return s; let t = soft.get(s); if (!t) soft.set(s, (t = thin(kernel, s, Math.min(stout(s) / 4, Math.max(...b.bulk[n].hi.map((v, k) => v - b.bulk[n].lo[k])) * 0.015)))); return t; };
  const bodies = b.m.items.map((x, i): Body => ({ s: eased(i), ...place[i], id: i, ...(shaped(x) ? { soft: "rough" as const } : SOFT.test(x.mat ?? "") || lots[i] ? { soft: true } : {}) })); let cross: Crossing[] | undefined; return { kernel, b, parts, of, place, bodies, cross: () => (cross ??= crossings(bodies, (i, j) => dense[i] || dense[j] || (!!b.m.items[i].own && !!b.m.items[j].own))) };
}
export const point = (p: Placed, v: Vec): Vec => add(p.at, turned(p.R, v));
/** Corners of a body's box, in the world. */
export const reach = (s: Shape, p: Placed): { lo: Vec; hi: Vec } => { const lo: Vec = [1e9, 1e9, 1e9], hi: Vec = [-1e9, -1e9, -1e9], q = s.positions, { R, at } = p; for (let i = 0; i < q.length; i += 3) for (let k = 0; k < 3; k++) { const v = R[k * 3] * q[i] + R[k * 3 + 1] * q[i + 1] + R[k * 3 + 2] * q[i + 2] + at[k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } return { lo, hi }; };

/** Something bought that only holds other things together. A plywood plate for the bolts to go through isn't one. */
export const isScrew = (i: Item) => i.how === "buy" && (SCREWS.test(i.type) || /^(wood-?screw|coach|nail|staple|brad)/.test(i.type));

/** The machine by itself: its outside and its weight, without the rider, the wall or the door that's drawn with it. `theirs` is what those weigh, and `loaded` says whether that matters. A scarf on a dummy is `swamped`: what the two weigh together says nothing. */
export type Itself = { lo: Vec; hi: Vec; /** The box round everything that's drawn. A design may leave the door it hangs on out of its own. */ round: { lo: Vec; hi: Vec }; size: Vec; kg: number; theirs: number; loaded: boolean; swamped: boolean };
const alone = new WeakMap<Scene, Itself>();
export function itself(s: Scene): Itself { let got = alone.get(s); if (got) return got; const { b } = s, own = (i: number) => !!b.m.items[i].own, /* A wall screw isn't part of how deep a shelf is. */ solid = s.bodies.filter((x) => !own(x.id) && !isScrew(b.m.items[x.id])), /* Something soft may be drawn a little plainer than it is, and its size comes from the model. */ far = new Map(s.bodies.map((x) => { const l = SOFT.test(b.m.items[x.id].mat ?? "") ? b.shapes[x.id].map((q) => reach(q, x)) : [reach(x.s, x)]; return [x, { lo: l[0].lo.map((_, k) => Math.min(...l.map((q) => q.lo[k]))) as Vec, hi: l[0].hi.map((_, k) => Math.max(...l.map((q) => q.hi[k]))) as Vec }]; })), boxed = (l: Body[]) => ({ lo: [0, 1, 2].map((k) => Math.min(...l.map((x) => far.get(x)!.lo[k]))) as Vec, hi: [0, 1, 2].map((k) => Math.max(...l.map((x) => far.get(x)!.hi[k]))) as Vec }), round = boxed(s.bodies), { lo, hi } = solid.length ? boxed(solid) : round, theirs = b.bulk.reduce((a, q, i) => a + (own(i) ? q.kg : 0), 0); alone.set(s, (got = { lo, hi, round, size: hi.map((v, k) => v - lo[k]) as Vec, kg: b.kg - theirs, theirs, loaded: theirs > b.kg * 0.01 && theirs < (b.kg - theirs) * 20, swamped: theirs >= (b.kg - theirs) * 20 })); return got; }

/** A size worth giving on the general arrangement, between two points of the machine. */
export type Size = { what: string; on: "front" | "side" | "top"; way: "h" | "v"; a: Vec; b: Vec; value: number };
const spread = (v: number[], by = 4) => { const s = [...v].sort((a, b) => a - b), out: number[] = []; for (const x of s) if (!out.length || x - out.at(-1)! > by) out.push(x); return out; };
/** Wheelbase, track, rotor spacing, stance and reach, for whatever of those a machine has. */
export function sizes(s: Scene): Size[] {
  const { b } = s, { m } = b, out: Size[] = [], put = (what: string, on: Size["on"], way: Size["way"], p: Vec, q: Vec) => { const k = on === "front" ? (way === "h" ? 1 : 2) : on === "side" ? (way === "h" ? 0 : 2) : way === "h" ? 1 : 0, value = Math.abs(p[k] - q[k]); if (value > 8) out.push({ what, on, way, a: p, b: q, value }); };
  const pair = (what: [string, string], at: Vec[], x: Size["on"], xw: Size["way"], y: Size["on"], yw: Size["way"]) => { const xs = spread(at.map((p) => p[0])), ys = spread(at.map((p) => p[1])); if (xs.length > 1) put(what[0], x, xw, at.find((p) => Math.abs(p[0] - xs[0]) < 4)!, at.find((p) => Math.abs(p[0] - xs.at(-1)!) < 4)!); if (ys.length > 1) put(what[1], y, yw, at.find((p) => Math.abs(p[1] - ys[0]) < 4)!, at.find((p) => Math.abs(p[1] - ys.at(-1)!) < 4)!); };
  if (m.wheels.length > 1) pair(["Wheelbase", "Track"], m.wheels.map((w) => restPoint(b, w.link, w.at)), "side", "h", "front", "h");
  const lift = m.rotors.filter((r) => Math.abs(turned(b.rest[r.link].turn, r.axis)[2]) > 0.7).map((r) => restPoint(b, r.link, r.at)); if (lift.length > 1) pair(["Rotor spacing, front to back", "Rotor spacing, across"], lift, "top", "v", "top", "h");
  if (m.legs) { const f = m.legs.list.map((l) => restPoint(b, l.foot, l.sole)); if (f.length > 1) pair(["Stance, front to back", "Stance, across"], f, "side", "h", "front", "h"); }
  // A hand has a reach worth a size only if everything on the way to it is driven. What swings by itself goes where it likes.
  const led = (l: number) => { let n = 0; for (let x = l; x > 0; x = m.links[x].parent) if (m.links[x].joint !== "fixed") { if (!m.drives.some((d) => d.link === x)) return false; n++; } return n > 0; };
  for (const h of m.hands.slice(0, 1)) if (led(h.link)) { const base = restPoint(b, 0, [0, 0, 0]), tip = restPoint(b, h.link, h.at); if (Math.abs(tip[0] - base[0]) > Math.abs(tip[1] - base[1])) put(`Reach of the ${h.name} as drawn`, "side", "h", [base[0], base[1], tip[2]], tip); else put(`Reach of the ${h.name} as drawn`, "front", "h", [base[0], base[1], tip[2]], tip); }
  return out;
}
export const wideOf = (b: Box2) => b.x1 - b.x0, tallOf = (b: Box2) => b.y1 - b.y0;

/** A name in the middle of a sentence. Capitals that mean something stay: LED strip, Raspberry Pi. */
export const lower = (n: string) => (/^[A-Z][a-z]+(-[a-z]+)?( [^A-Z ]+)?( [^A-Z]|,|$)/.test(n) ? n[0].toLowerCase() + n.slice(1) : n);
/** One name for parts that are made alike and go in different places: "Top and bottom", "Left and right stay", "Drawer 1 to 24". */
export function jointly(names: string[]): string {
  const l = [...new Set(names)], w = l.map((n) => n.split(" ")), least = Math.min(...w.map((x) => x.length)), alike = (at: (x: string[]) => string) => w.every((x) => at(x).toLowerCase() === at(w[0]).toLowerCase()); if (l.length < 2) return l[0] ?? ""; let a = 0, z = 0; while (a < least && alike((x) => x[a])) a++; while (z < least - a && alike((x) => x[x.length - 1 - z])) z++;
  const mid = w.map((x) => x.slice(a, x.length - z).join(" ")), head = w[0].slice(0, a).join(" "), tail = w[0].slice(w[0].length - z).join(" "), bare = mid.indexOf(""), put = (t: string) => [head, t, tail].filter(Boolean).join(" "), and = (q: string[]) => `${q.slice(0, -1).join(", ")} and ${q.at(-1)}`; if (bare >= 0) return l[bare];
  const no = mid.map(Number).sort((p, q) => p - q); if (no.every(Number.isInteger)) return put(no.length > 2 && no.at(-1)! - no[0] === no.length - 1 ? `${no[0]} to ${no.at(-1)}` : and(no.map(String)));
  if (l.length === 2 && /^(left|front|top|upper|inner|inside)$/i.test(mid[1])) mid.reverse();
  return l.length < 5 ? put(and(mid.map((t, i) => (i && !a ? lower(t) : t)))) : a ? head.replace(/[,:]$/, "") : z ? tail.replace(/^./, (c) => c.toUpperCase()) : l[0];
}
/** What a part is called where only some of them are meant: the bottom goes on in step 1 and the top in step 5. */
export const nameHere = (s: Scene, q: Part, items: number[]) => { const all = (l: number[]) => jointly(l.map((i) => s.b.m.items[i].name)); return q.items.length > 1 && q.name === all(q.items) ? all(items) : q.name; };
/** A long name cut short at a comma, so no word is lost halfway. */
export const shorter = (t: string, most = 42) => { const l = t.split(", "); let n = 1; while (n < l.length && l.slice(0, n + 1).join(", ").length <= most) n++; return l.slice(0, n).join(", "); };
export { project, view };
export type { View };
