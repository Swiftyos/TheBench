// One machine laid out for its papers: every part numbered once, every item in its place, and the sizes worth writing down.
import type { Kernel, Shape } from "../../geometry";
import type { Box2, View } from "../../lines";
import { project, view } from "../../lines";
import { add, euler, times, turned, type Mat, type Vec } from "../../sim/engine";
import { SCREWS } from "../fasten";
import { restPoint, rows, type Built, type Item, type Row } from "../model";
import { join, shapeOf, type Solid } from "../solid";
import { crossings, type Body, type Crossing } from "./see";
import { heap } from "./touch";

/** A line of the parts list. The number is the same on every sheet, balloon and table. */
export type Part = { no: number; type: string; name: string; qty: number; items: number[]; row?: Row; extra?: Built["m"]["extras"][number]; /** The line it comes out of: 119 bricks laid from the 133 the list buys. */ from?: number };
/** What a loose extra comes to. As in the model's own `cost()`, the price is for the lot. Some designs give the price of one: then the lot would come to under 2 cents each, which nothing does. */
export const sum = (x: Built["m"]["extras"][number]) => (x.price < x.qty * 0.019 ? x.qty * x.price : x.price);
/** What everything bought and made comes to, nominal. */
export const total = (b: Built) => rows(b).reduce((a, r) => a + r.price, 0) + b.m.extras.reduce((a, x) => a + sum(x), 0);
export type Placed = { R: Mat; at: Vec };
export type Scene = { kernel: Kernel; b: Built; parts: Part[]; /** Part of each item, or nothing for things they already have. */ of: (Part | undefined)[]; bodies: Body[]; place: Placed[]; /** Lines where parts run into each other. Worked out the first time they're wanted. */ cross(): Crossing[] };
/** Third angle: each view is what you see from that side, drawn on that side. x is forward, y left, z up. */
export const FRONT = view([1, 0, 0], [0, 0, 1]), SIDE = view([0, 1, 0], [0, 0, 1]), TOP = view([0, 0, 1], [-1, 0, 0]), ISO = view([1, -1, 0.8165], [0, 0, 1]);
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
export function sceneOf(kernel: Kernel, b: Built): Scene {
  const parts: Part[] = rows(b).map((row, i) => ({ no: i + 1, type: row.type, name: row.name, qty: row.qty, items: [], row })), by = new Map(parts.map((p) => [p.type, p])), of = b.m.items.map((i) => (i.own ? undefined : by.get(i.type)));
  // Two parts with one name can't be told apart on a bench, so each also says the size that differs, or which side it's for.
  const same = new Map<string, Part[]>(); for (const p of parts) same.set(p.name, [...(same.get(p.name) ?? []), p]);
  for (const l of same.values()) if (l.length > 1) { const sizes = l.map((p) => p.row!.size?.match(/[\d.]+/g) ?? []), k = [0, 1, 2].find((q) => sizes.every((n) => n[q] !== undefined) && new Set(sizes.map((n) => n[q])).size === l.length), hand: Record<string, string> = { l: "left", r: "right" }, side = l.map((p) => { const w = /-(left|right|l|r|front|back|rear|top|bottom|upper|lower|inner|outer)$/.exec(p.type)?.[1]; return w && (hand[w] ?? w); }), said = side.map((w, i) => w ?? (l.length === 2 && side[1 - i] === "right" ? "left" : undefined)), told = said.every((w) => w) && new Set(said).size === l.length; l.forEach((p, i) => { p.name = `${p.name}, ${told && k === undefined ? said[i] : k === undefined ? String.fromCharCode(65 + i) : `${sizes[i][k]} mm`}`; }); }
  of.forEach((p, i) => p?.items.push(i)); for (const extra of b.m.extras) parts.push({ no: parts.length + 1, type: `extra-${parts.length + 1}`, name: extra.name, qty: extra.qty, items: [], extra });
  const stems = (t: string) => t.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3).map((w) => w.replace(/s$/, "")); for (const p of parts) { const mat = b.m.items[p.items[0]]?.mat; if (p.row?.how !== "buy" || p.row.price || !mat || !b.m.paid?.includes(mat)) continue; const mine = stems(p.name), like = (q: Part) => stems(q.name).filter((w) => mine.includes(w)).length, best = parts.filter((q) => q.extra).sort((x, y) => like(y) - like(x))[0]; if (best && like(best)) p.from = best.no; }
  const place = b.m.items.map((i): Placed => ({ R: times(b.rest[i.link].turn, euler(i.turn)), at: restPoint(b, i.link, i.at) }));
  // A bought part is several solids pushed together. Joined up, the lines where they meet come out right. A rider or a wall is only an outline, and a bowl of rice only a picture, so their solids are left lying in each other.
  const load = (n: number) => b.shapes[n].reduce((a, q) => a + q.triangles.length / 3, 0), much = b.m.items.reduce((a, i, n) => a + (i.own ? load(n) : 0), 0) > 40000, dense = b.m.items.map((i, n) => much && !!i.own && load(n) > 1500);
  const whole = b.m.items.map((i, n): Shape => { if (dense[n]) { const slack = Math.max(...b.bulk[n].hi.map((v, k) => v - b.bulk[n].lo[k])) * 0.035; return heap(b.shapes[n].map((q) => thin(kernel, q, slack))); } if (b.shapes[n].length === 1) return b.shapes[n][0]; if (i.own || b.m.paper === "card" || b.shapes[n].length > 60) return heap(b.shapes[n]); try { return shapeOf(kernel, solidOf(i)); } catch { return b.shapes[n][0]; } });
  // Every loop of a scarf or grain of a loaf is modelled, and drawn small they only make a black patch. So do two dozen rope lashings.
  const many = new Map<string, number>(); for (const i of b.m.items) many.set(i.type, (many.get(i.type) ?? 0) + 1); const lots = b.m.items.map((i, n) => { const faces = whole[n].triangles.length / 3; return !i.own && i.how === "buy" && faces > 3000 && faces * many.get(i.type)! > 60000; });
  const soft = new Map<Shape, Shape>(), eased = (n: number) => { const s = whole[n], x = b.m.items[n]; if (x.own || (!lots[n] && (!SOFT.test(x.mat ?? "") || s.triangles.length < 36000))) return s; let t = soft.get(s); if (!t) soft.set(s, (t = thin(kernel, s, Math.min(stout(s) / 4, Math.max(...b.bulk[n].hi.map((v, k) => v - b.bulk[n].lo[k])) * 0.015)))); return t; };
  const bodies = b.m.items.map((x, i): Body => ({ s: eased(i), ...place[i], id: i, ...(SOFT.test(x.mat ?? "") || lots[i] ? { soft: true } : {}) })); let cross: Crossing[] | undefined; return { kernel, b, parts, of, place, bodies, cross: () => (cross ??= crossings(bodies, (i, j) => dense[i] || dense[j] || (!!b.m.items[i].own && !!b.m.items[j].own))) };
}
export const point = (p: Placed, v: Vec): Vec => add(p.at, turned(p.R, v));
/** Corners of a body's box, in the world. */
export const reach = (s: Shape, p: Placed): { lo: Vec; hi: Vec } => { const lo: Vec = [1e9, 1e9, 1e9], hi: Vec = [-1e9, -1e9, -1e9], q = s.positions, { R, at } = p; for (let i = 0; i < q.length; i += 3) for (let k = 0; k < 3; k++) { const v = R[k * 3] * q[i] + R[k * 3 + 1] * q[i + 1] + R[k * 3 + 2] * q[i + 2] + at[k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } return { lo, hi }; };

/** Something bought that only holds other things together. A plywood plate for the bolts to go through isn't one. */
export const isScrew = (i: Item) => i.how === "buy" && (SCREWS.test(i.type) || /^(wood-?screw|coach|nail|staple|brad)/.test(i.type));

/** The machine by itself: its outside and its weight, without the rider, the wall or the door that's drawn with it. `theirs` is what those weigh, and `loaded` says whether that matters. A scarf on a dummy is `swamped`: what the two weigh together says nothing. */
export type Itself = { lo: Vec; hi: Vec; /** The box round everything that's drawn. A design may leave the door it hangs on out of its own. */ round: { lo: Vec; hi: Vec }; size: Vec; kg: number; theirs: number; loaded: boolean; swamped: boolean };
const alone = new WeakMap<Scene, Itself>();
export function itself(s: Scene): Itself { let got = alone.get(s); if (got) return got; const { b } = s, own = (i: number) => !!b.m.items[i].own, /* A wall screw isn't part of how deep a shelf is. */ solid = s.bodies.filter((x) => !own(x.id) && !isScrew(b.m.items[x.id])), far = new Map(s.bodies.map((x) => [x, reach(x.s, x)])), boxed = (l: Body[]) => ({ lo: [0, 1, 2].map((k) => Math.min(...l.map((x) => far.get(x)!.lo[k]))) as Vec, hi: [0, 1, 2].map((k) => Math.max(...l.map((x) => far.get(x)!.hi[k]))) as Vec }), round = boxed(s.bodies), { lo, hi } = solid.length ? boxed(solid) : round, theirs = b.bulk.reduce((a, q, i) => a + (own(i) ? q.kg : 0), 0); alone.set(s, (got = { lo, hi, round, size: hi.map((v, k) => v - lo[k]) as Vec, kg: b.kg - theirs, theirs, loaded: theirs > b.kg * 0.01 && theirs < (b.kg - theirs) * 20, swamped: theirs >= (b.kg - theirs) * 20 })); return got; }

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
/** A long name cut short at a comma, so no word is lost halfway. */
export const shorter = (t: string, most = 42) => { const l = t.split(", "); let n = 1; while (n < l.length && l.slice(0, n + 1).join(", ").length <= most) n++; return l.slice(0, n).join(", "); };
export { project, view };
export type { View };
