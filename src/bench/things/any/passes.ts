// Does it go through? One check for every opening there is: a head and a neck, a hand and a bangle, a cushion and its cover, a parcel and a letterbox. Soft openings are measured round their edge, stiff ones by how wide and tall they are.
import type { Vec } from "../../sim/engine";
import { finding, type Finding } from "../../lab/finding";
import type { ClothId } from "../cloth";
import { add, cross, dot, unit, type Lump } from "./lumps";
import { GIVE } from "./skin";

const { min, max, cos, sin, PI, abs, round } = Math, A = 72, R1 = (v: number) => round(v * 10) / 10;
/** An opening: how long its edge is if it's soft or round, or how wide and tall. */
export type Way2 = { name: string; round?: number; wide?: number; tall?: number };
/** What has to go through: how far it is round it at its fattest, its size, or its real shape and which way it goes. */
export type Goes = { name: string; round?: number; size?: Vec; lumps?: Lump[]; way?: Vec };
/** How far a slice of it reaches in each of 72 directions, slice by slice along the way it goes. The distance round a string pulled tight about it is the sum of them. */
export function reaches(q: Goes, slices = 28): Float64Array[] {
  const flat = (f: (a: number) => number) => Float64Array.from({ length: A }, (_, i) => f((i * 2 * PI) / A)); if (q.lumps?.length) {
    const w = unit(q.way ?? [0, 0, 1]), u = unit(cross(abs(w[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], w)), v = cross(w, u), l = q.lumps, P = l.flatMap((x) => [0, 1, 2, 3, 4, 5, 6, 7].map((i): Vec => [i & 1 ? x.hi[0] : x.lo[0], i & 2 ? x.hi[1] : x.lo[1], i & 4 ? x.hi[2] : x.lo[2]])), box = (d: Vec) => P.reduce(([a, b], p) => [min(a, dot(p, d)), max(b, dot(p, d))], [Infinity, -Infinity]), [w0, w1] = box(w), [u0, u1] = box(u), [v0, v1] = box(v), most = max(u1 - u0, v1 - v0), N = Math.ceil(max(14, min(40, most / (0.7 * min(...l.map((x) => x.r)))))), cell = most / N, out: Float64Array[] = [];
    /* A point that's `f` deep and near the surface has that much more to go, so even a coarse grid finds the edge closely. */
    for (let s = 0; s < slices; s++) { const o = add([0, 0, 0], w, w0 + ((s + 0.5) * (w1 - w0)) / slices), h = new Float64Array(A).fill(-Infinity); let any = false; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const a = u0 + ((u1 - u0) * i) / N, b = v0 + ((v1 - v0) * j) / N, p = add(add(o, u, a), v, b), f = l.reduce((m, x) => max(m, x.f(p[0], p[1], p[2], 0)), -Infinity); if (f < 0 || f > cell * 1.5) continue; any = true; for (let k = 0; k < A; k++) { const t = (k * 2 * PI) / A; h[k] = max(h[k], a * cos(t) + b * sin(t) + f); } } if (any) out.push(h); } return out;
  }
  if (q.size) { const [a, b] = q.way ? [0, 1, 2].filter((k) => k !== [0, 1, 2].reduce((m, j) => (abs(q.way![j]) > abs(q.way![m]) ? j : m), 0)).map((k) => q.size![k]) : [...q.size].sort((x, y) => x - y); return [flat((t) => (abs(cos(t)) * a + abs(sin(t)) * b) / 2)]; } const r = (q.round ?? 0) / (2 * PI); return [flat(() => r)];
}
export type Fit = { /** What it takes and what there is, mm: round the edge if it's soft, across it if it's stiff. */ need: number; have: number; ok: boolean; /** How much of a seam to leave open so that it does go, mm. Only for soft ones. */ slit: number };
/** `give`: a cloth, or how much the edge stretches, 0.1 being a tenth. Leave it out for anything stiff. */
export function fits(o: Way2, q: Goes, give?: ClothId | number): Fit {
  const by = reaches(q), wide = (h: Float64Array, k: number) => h[k % A] + h[(k + A / 2) % A]; if (give !== undefined) { const g = typeof give === "number" ? give : GIVE[give][0], edge = o.round ?? 2 * ((o.wide ?? 0) + (o.tall ?? o.wide ?? 0)), have = edge * (1 + g), need = max(0, ...by.map((h) => (h.reduce((a, b) => a + b, 0) * 2 * PI) / A)); return { need, have, ok: need <= have, slit: need <= have ? 0 : (need - have) / 2 / (1 + g) + 10 }; }
  if (o.wide !== undefined && o.tall !== undefined) { const [W, T] = [o.wide, o.tall]; let worst = { need: 0, have: W, r: 0 }; for (const h of by) { let best = { need: Infinity, have: W, r: Infinity }; for (let k = 0; k < A / 2; k++) { const a = wide(h, k), b = wide(h, k + A / 4), x = a / W > b / T ? { need: a, have: W, r: a / W } : { need: b, have: T, r: b / T }; if (x.r < best.r) best = x; } if (best.r > worst.r) worst = best; } return { need: worst.need, have: worst.have, ok: worst.r <= 1, slit: 0 }; }
  const have = o.round !== undefined ? o.round / PI : o.wide ?? 0, need = max(0, ...by.map((h) => { let m = 0; for (let k = 0; k < A / 2; k++) m = max(m, wide(h, k)); return m; })); return { need, have, ok: need <= have, slit: 0 };
}
/** The same as a check for the report. */
export function passes(o: Way2, q: Goes, give?: ClothId | number): Finding {
  const f = fits(o, q, give), soft = give !== undefined, low = (s: string) => s.replace(/^(?![A-Z]{2})./, (x) => x.toLowerCase()), n = low(q.name), at = `${low(o.name)}${/open|hole|slot|end|mouth/i.test(o.name) ? "" : " opening"}`, what = soft ? "round" : "across";
  return finding({ id: `passes-${`${q.name}-${o.name}`.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, name: `The ${n} goes through the ${at}`, value: R1(f.need), limit: R1(f.have), unit: "mm", better: "less", says: f.ok ? `The ${n} is ${round(f.need)} mm ${what}, and the ${at} ${soft ? "stretches to" : "is"} ${round(f.have)} mm.` : `The ${n} is ${round(f.need)} mm ${what} and the ${at} only ${soft ? "reaches" : "has"} ${round(f.have)} mm.${soft ? ` Leave ${Math.ceil(f.slit / 5) * 5} mm of a seam open there, with buttons or a zip.` : ""}`, how: soft ? "The longest string that could be pulled tight round it on its way through, against the edge of the opening stretched as far as the cloth goes easily" : "How far it is across at its widest on the way through, turned whichever way suits it best, against the opening", sums: [["Needs", `${R1(f.need)} mm ${what}`], ["Has", `${R1(f.have)} mm`]], ...(soft ? { limits: "How far cloth gives is nominal for most cloths." } : {}) });
}
