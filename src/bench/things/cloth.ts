// Sewn things: pattern pieces with their seam allowances, how much cloth to buy, what it all weighs, whether the stitching holds, and soft shapes to show it finished.
import type { Vec } from "../sim/engine";
import { finding, type Finding } from "../lab/finding";
import type { Flat } from "../machine/model";
import { cut, rect, type Solid, type V2 } from "../machine/solid";
import type { Mat } from "../machine/stuff";
import { boxOf, grown, yardage } from "./parts";
import type { Thing } from "./thing";

/** As it's sold: thick in mm, grams a square metre, how wide the roll is, $ a metre, usual seam allowance and stitch length in mm, and newtons a millimetre of width before it tears. Nominal. */
export type Cloth = { name: string; mat: Mat; t: number; g: number; roll: number; price: number; edge: number; stitch: number; tear: number; needle: string; color?: string; says: string };
export const CLOTH = {
  cotton: { name: "Cotton cloth, 140 g", mat: "cotton", t: 0.3, g: 140, roll: 1120, price: 9, edge: 10, stitch: 2.5, tear: 10, needle: "80/12 universal", says: "thin cotton. Easy to sew" },
  canvas: { name: "Cotton canvas, 340 g", mat: "canvas", t: 0.6, g: 340, roll: 1480, price: 14, edge: 12, stitch: 3, tear: 22, needle: "100/16 denim", says: "heavy cotton canvas. Strong and stands up by itself" },
  denim: { name: "Denim, 400 g", mat: "canvas", t: 0.7, g: 400, roll: 1500, price: 15, edge: 12, stitch: 3, tear: 24, needle: "100/16 denim", color: "#3d5676", says: "denim, like a pair of jeans" },
  felt: { name: "Wool felt, 3 mm", mat: "felt", t: 3, g: 700, roll: 1000, price: 38, edge: 5, stitch: 3.5, tear: 8, needle: "100/16 universal", says: "thick wool felt. Edges don't fray, so no hems" },
  fleece: { name: "Polar fleece, 250 g", mat: "fleece", t: 2, g: 250, roll: 1500, price: 10, edge: 8, stitch: 3, tear: 6, needle: "90/14 ballpoint", says: "soft fleece. Doesn't fray" },
  leather: { name: "Vegetable-tanned leather, 2 mm", mat: "leather", t: 2, g: 1900, roll: 700, price: 78, edge: 4, stitch: 4, tear: 40, needle: "two harness needles, by hand", says: "leather, sewn by hand through punched holes" },
  nylon: { name: "Ripstop nylon, 70 g", mat: "nylonskirt", t: 0.12, g: 70, roll: 1500, price: 9, edge: 10, stitch: 2.5, tear: 12, needle: "70/10 sharp", says: "thin ripstop nylon. Very light, sheds rain" },
  jersey: { name: "Cotton jersey, 180 g", mat: "cotton", t: 0.5, g: 180, roll: 1500, price: 11, edge: 8, stitch: 2.5, tear: 5, needle: "80/12 stretch", says: "stretchy T-shirt cloth" },
} satisfies Record<string, Cloth>;
export type ClothId = keyof typeof CLOTH;
/** Ordinary polyester thread, newtons. Heavy bonded thread for leather holds about four times as much. */
const THREAD = 11, HEAVY = 45;
/** Newtons a line of machine stitching holds before the thread or the cloth goes: half as much again as the thread in it, by the usual rule for a lockstitch. */
export const seamHolds = (mm: number, c: Cloth, rows = 1) => Math.min((mm / c.stitch) * (c.mat === "leather" ? HEAVY : THREAD) * 1.5 * rows, c.tear * mm);

export type Piece = { id: string; name: string; n: number; /** Its finished outline, anticlockwise, y up. The stitches follow it. */ line: V2[]; /** Seam allowance if it isn't the cloth's usual one. 0 for pieces that fold over and need none. */ edge?: number; /** Straight sides that fold over instead, and by how much. */ hem?: Partial<Record<"top" | "bottom" | "left" | "right", number>>; cloth?: ClothId; holes?: V2[][]; folds?: Flat["folds"]; marks?: Flat["marks"]; mirror?: boolean; /** Which way the threads run, degrees from along x. Up the piece by default. */ grain?: number; type?: string; says?: string };
/** Everything to do with cloth for one design. Add the pieces and seams, then `done()` puts the pattern, the shopping and the weight on the machine. */
export function sewing(k: Thing, id: ClothId) {
  const pieces: (Flat & { cloth: ClothId; m2: number })[] = []; let run = 0;
  const api = {
    c: CLOTH[id] as Cloth,
    piece(p: Piece) {
      const cid = p.cloth ?? id, c = CLOTH[cid] as Cloth, g = p.edge ?? c.edge, b = boxOf(p.line), line = g ? grown(p.line, g) : p.line.map((q) => [...q] as V2), near = (a: number, x: number) => Math.abs(a - x) < 0.01;
      p.line.forEach((q, i) => { if (p.hem?.top !== undefined && near(q[1], b.y1)) line[i][1] = b.y1 + p.hem.top; if (p.hem?.bottom !== undefined && near(q[1], b.y0)) line[i][1] = b.y0 - p.hem.bottom; if (p.hem?.right !== undefined && near(q[0], b.x1)) line[i][0] = b.x1 + p.hem.right; if (p.hem?.left !== undefined && near(q[0], b.x0)) line[i][0] = b.x0 - p.hem.left; });
      const area = Math.abs(line.reduce((a, q, i) => { const r = line[(i + 1) % line.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2e6; pieces.push({ id: p.id, name: p.name, n: p.n, mat: c.mat, line, ...(g ? { seam: p.line } : {}), holes: p.holes, folds: p.folds, marks: p.marks, mirror: p.mirror, grain: p.grain ?? 90, type: p.type ?? p.id, says: p.says, cloth: cid, m2: area * p.n }); return api;
    },
    /** A line of stitching this long, for how much thread it takes. */ seam(mm: number, rows = 1) { run += mm * rows; return api; },
    /** What the pieces that become this part weigh, kg. */ kg: (type: string) => pieces.filter((p) => p.type === type).reduce((a, p) => a + (p.m2 * CLOTH[p.cloth].g) / 1000, 0),
    done() {
      for (const cid of new Set(pieces.map((p) => p.cloth))) { const c = CLOTH[cid] as Cloth, long = yardage(pieces.filter((p) => p.cloth === cid).map((p) => { const b = boxOf(p.line); return { wide: b.wide, tall: b.tall, n: p.n }; }), c.roll); k.extra(`${c.name}, ${long.toFixed(1)} m off a ${(c.roll / 1000).toFixed(2)} m roll`, 1, Math.round(long * c.price * 10) / 10, cid === id ? "the main cloth" : "the second cloth"); (k.m.paid ??= []).push(c.mat); }
      const metres = (run / 1000) * 3 + 5; k.extra(api.c.mat === "leather" ? `Waxed thread, ${Math.ceil(metres)} m` : `Polyester thread, ${Math.ceil(metres / 10) * 10} m`, 1, api.c.mat === "leather" ? 6 : 3, "for the seams"); k.m.flats = [...(k.m.flats ?? []), ...pieces.map(({ cloth: _c, m2: _m, ...f }) => f)]; k.m.paper = "pattern";
    },
  }; return api;
}
/** Does the stitching hold what hangs from it? Doubled for the jerk of picking it up. */
export function stitched(o: { kg: number; mm: number; ends: number; c: Cloth; rows?: number; what: string }): Finding {
  const pull = (o.kg * 9.81 * 2) / o.ends, holds = seamHolds(o.mm, o.c, o.rows) * 0.5; return finding({ id: "seams", name: "Stitching", value: pull, limit: holds, unit: "N", better: "less", says: `Snatched up with ${o.kg} kg in it, each ${o.what} pulls with ${Math.round(pull)} N. Its stitching safely takes ${Math.round(holds)} N.`, how: "Stitches × thread strength × 1.5 for a lockstitch, or the cloth tearing if that's sooner, then halved", sums: [["Load, doubled for the jerk", `${Math.round(o.kg * 9.81 * 2)} N`], ["Shared between", `${o.ends}`], ["Stitching at each", `${Math.round(o.mm)} mm`]], limits: "Go back and forth at each end, or the stitching starts to come undone there." });
}

// ---- soft shapes, to show it finished ----
const ring = (l: V2[], f: (p: V2) => Vec) => l.map(f);
/** Something stuffed: an outline standing up (across, up), blown up like a cushion to `deep` front to back. It faces forwards. */
export function puff(line: V2[], deep: number, o: { x?: number; soft?: number } = {}): Solid {
  const c: V2 = [line.reduce((a, p) => a + p[0], 0) / line.length, line.reduce((a, p) => a + p[1], 0) / line.length], r = line.reduce((a, p) => a + Math.hypot(p[0] - c[0], p[1] - c[1]), 0) / line.length, n = 12, soft = Math.min(0.8, ((o.soft ?? 1) * deep * 0.5) / r); const rings: Vec[][] = [];
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (Math.PI * i) / n, s = 1 - soft * (1 - Math.cos(a)), x = (o.x ?? 0) + (deep / 2) * Math.sin(a); rings.push(ring(line, (p) => [x, c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s])); } return { k: "loft", rings };
}
/** A bag, sleeve or sack: levels going up, each so deep (front to back), so wide and so round at the corners. Open is a skin `t` thick with no top, shut has a top as well, and solid is filled in. */
export function sack(levels: { z: number; deep: number; wide: number; r: number; at?: V2 }[], t: number, kind: "open" | "shut" | "solid" = "open"): Solid {
  const go = (g: number, more: number): Solid => ({ k: "loft", rings: levels.map((l, i) => { const x = Math.max(2, l.deep - 2 * g), y = Math.max(2, l.wide - 2 * g), r = Math.max(0.5, Math.min(l.r - g, x / 2 - 0.1, y / 2 - 0.1)); return rect(x, y, r).map(([a, b]): Vec => [a + (l.at?.[0] ?? 0), b + (l.at?.[1] ?? 0), i === 0 ? l.z + g : i === levels.length - 1 ? l.z + more : l.z]); }) }); return kind === "solid" ? go(0, 0) : cut(go(0, 0), go(t, kind === "open" ? 1 : -t));
}
/** A flat strap that follows a path, `wide` across and `thick`. Say which way its flat side faces, or, for one that turns over like a flap, which way its width runs. */
export function strap(path: Vec[], wide: number, thick: number, face: Vec | { across: Vec }): Solid {
  const n = path.length; return { k: "loft", rings: path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, t = [0, 1, 2].map((j) => (b[j] - a[j]) / l), x = (p: number[], q: number[]) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], clear = (w: Vec) => { const d = w[0] * t[0] + w[1] * t[1] + w[2] * t[2], o = w.map((v, j) => v - d * t[j]), m = Math.hypot(...o) || 1; return o.map((v) => v / m); }; const f = "across" in face ? x(t, clear(face.across)) : clear(face), s = "across" in face ? clear(face.across) : x(f, t); return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as V2[]).map(([u, v]): Vec => [0, 1, 2].map((j) => p[j] + (u * wide * s[j]) / 2 + (v * thick * f[j]) / 2) as Vec); }) };
}
/** Cloth hanging from its top edge in soft folds: a skirt, cape, curtain, apron or blanket. It faces forwards; `top` and `low` say how high its edges are at each place across. */
export function hang(o: { y0: number; y1: number; top: (y: number) => number; low: (y: number) => number; t: number; deep: number; waves: number; x?: number }): Solid {
  const n = Math.max(12, Math.ceil(o.waves * 10)), m = 8, rings: Vec[][] = []; for (let i = 0; i <= n; i++) { const y = o.y0 + ((o.y1 - o.y0) * i) / n, a = o.top(y), b = o.low(y), at = (j: number, side: number): Vec => { const f = j / m; return [(o.x ?? 0) + o.deep * Math.sin((i / n) * o.waves * 2 * Math.PI) * (0.25 + 0.75 * f) + (side * o.t) / 2, y, a + (b - a) * f]; }; rings.push([...Array.from({ length: m + 1 }, (_, j) => at(j, 1)), ...Array.from({ length: m + 1 }, (_, j) => at(m - j, -1))]); } return { k: "loft", rings };
}
