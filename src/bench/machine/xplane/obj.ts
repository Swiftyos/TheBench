// The shapes you see in X-Plane: one object file with every part, its colours in a small picture, and the bits that move tied to the controls.
import type { Shape } from "../../geometry";
import { euler, times, turned, type Mat, type Vec } from "../../sim/engine";
import { seeThrough, type Built } from "../model";
import { png } from "../shoot";
import { axes } from "./acf";

/** What turns a group of parts. `axis` and `at` are in the bench's world frame at rest, mm. The angle goes from `from[1]` to `to[1]` degrees as the number X-Plane gives goes from `from[0]` to `to[0]`. */
export type Move = { at: Vec; axis: Vec; by: string; from: [number, number]; to: [number, number] };
/** Which way some items go: inside each other, outermost first. */
export type Group = { items: number[]; moves: Move[] };
/** A see-through disc where a propeller's blades are too fast to see. */
export type Blur = { at: Vec; axis: Vec; r: number; by: string; /** Shows above this. */ over: number };
export type Drawn = { obj: string; png: Uint8Array; triangles: number };
const CELL = 32, CREASE = Math.cos((38 * Math.PI) / 180), n4 = (v: number) => (Math.round(v * 1e5) / 1e5 || 0).toString(), n3 = (v: number) => (Math.round(v * 1e3) / 1e3 || 0).toString();
const hex = (c: string): [number, number, number] => { const h = c.replace("#", ""), l = h.length === 3 ? [...h].map((x) => x + x).join("") : h.padEnd(6, "0"); return [0, 2, 4].map((i) => parseInt(l.slice(i, i + 2), 16) || 0) as [number, number, number]; };
/** A direction out of every corner. Faces that meet at a shallow angle share one, so round things look round and edges stay sharp. */
function normals({ positions: p, triangles: t }: Shape): Float32Array {
  const F = t.length / 3, face = new Float32Array(F * 3), size = new Float32Array(F), at = new Map<string, number[]>(), key = new Array<string>(p.length / 3); for (let i = 0; i < key.length; i++) key[i] = `${Math.round(p[i * 3] * 1e3)},${Math.round(p[i * 3 + 1] * 1e3)},${Math.round(p[i * 3 + 2] * 1e3)}`;
  for (let f = 0; f < F; f++) { const [a, b, c] = [t[f * 3] * 3, t[f * 3 + 1] * 3, t[f * 3 + 2] * 3], u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); size[f] = l; for (let k = 0; k < 3; k++) { face[f * 3 + k] = l ? n[k] / l : 0; const q = key[t[f * 3 + k]], had = at.get(q); if (had) had.push(f); else at.set(q, [f]); } }
  const out = new Float32Array(F * 9); for (let f = 0; f < F; f++) for (let k = 0; k < 3; k++) { let x = 0, y = 0, z = 0; for (const g of at.get(key[t[f * 3 + k]])!) if (face[f * 3] * face[g * 3] + face[f * 3 + 1] * face[g * 3 + 1] + face[f * 3 + 2] * face[g * 3 + 2] > CREASE) { x += face[g * 3] * size[g]; y += face[g * 3 + 1] * size[g]; z += face[g * 3 + 2] * size[g]; } const l = Math.hypot(x, y, z) || 1; out.set([x / l, y / l, z / l], f * 9 + k * 3); }
  return out;
}
/** `zero` is the place everything is measured from, mm. */
export function draw(b: Built, groups: Group[], blurs: Blur[], zero: Vec, texture: string): Drawn {
  const place = (p: Vec): Vec => axes([(p[0] - zero[0]) / 1000, (p[1] - zero[1]) / 1000, (p[2] - zero[2]) / 1000]), paints = new Map<string, number>(), paint = (c: string, clear: number) => { const k = `${c.toLowerCase()} ${clear}`; let i = paints.get(k); if (i === undefined) paints.set(k, (i = paints.size)); return i; };
  const spots: { v: string; paint: number }[] = [], known = new Map<string, number>(), idx: number[] = [], runs: { from: number; n: number; moves: Move[]; clear: boolean; blur?: Blur }[] = [];
  const corner = (at: Vec, n: Vec, c: number) => { const v = `${at.map(n4).join(" ")} ${n.map(n3).join(" ")}`, k = `${v} ${c}`; let i = known.get(k); if (i === undefined) { i = spots.push({ v, paint: c }) - 1; known.set(k, i); } idx.push(i); };
  const add = (g: Group, clear: boolean) => { const from = idx.length; for (const i of g.items) { const item = b.m.items[i], l = b.rest[item.link], turn: Mat = times(l.turn, euler(item.turn)), base = turned(l.turn, item.at); item.bits.forEach((bit, n) => {
    if (seeThrough(bit.shine) !== clear) return; const s = b.shapes[i][n], c = paint(bit.c, clear ? (bit.shine === "clear" ? 90 : 185) : 255), ns = normals(s), at = Array.from({ length: s.positions.length / 3 }, (_, q) => { const p = turned(turn, [s.positions[q * 3], s.positions[q * 3 + 1], s.positions[q * 3 + 2]]); return place([l.at[0] + base[0] + p[0], l.at[1] + base[1] + p[1], l.at[2] + base[2] + p[2]]); });
    // X-Plane draws the side that goes round clockwise, and the shapes go the other way.
    for (let f = 0; f < s.triangles.length; f += 3) for (const k of [0, 2, 1]) corner(at[s.triangles[f + k]], axes(turned(turn, [ns[f * 3 + k * 3], ns[f * 3 + k * 3 + 1], ns[f * 3 + k * 3 + 2]])), c);
  }); } if (idx.length > from) runs.push({ from, n: idx.length - from, moves: g.moves, clear }); };
  for (const g of groups) add(g, false); for (const g of groups) add(g, true);
  // The blurred discs go last, so what's behind them shows through.
  for (const q of blurs) { const from = idx.length, a = q.axis, side: Vec = Math.abs(a[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], u: Vec = [side[1] * a[2] - side[2] * a[1], side[2] * a[0] - side[0] * a[2], side[0] * a[1] - side[1] * a[0]], v: Vec = [a[1] * u[2] - a[2] * u[1], a[2] * u[0] - a[0] * u[2], a[0] * u[1] - a[1] * u[0]], c = paint("#3a3b3e", 46), N = 40, rim = (i: number, r: number) => { const t = (i / N) * 2 * Math.PI; return place([0, 1, 2].map((k) => q.at[k] + r * (Math.cos(t) * u[k] + Math.sin(t) * v[k])) as Vec); }, up = axes(a), dn = up.map((x) => -x) as Vec;
    for (let i = 0; i < N; i++) { const [p, r, s, t] = [rim(i, q.r * 0.12), rim(i, q.r), rim(i + 1, q.r), rim(i + 1, q.r * 0.12)]; for (const x of [p, s, r, p, t, s]) corner(x, up, c); for (const x of [p, r, s, p, s, t]) corner(x, dn, c); } runs.push({ from, n: idx.length - from, moves: [], clear: true, blur: q }); }
  // ---- the colours: a square each, big enough that they don't run together far away ----
  const across = Math.max(8, 2 ** Math.ceil(Math.log2(Math.sqrt(paints.size)))), W = across * CELL, rgba = new Uint8Array(W * W * 4); for (const [k, i] of paints) { const [c, clear] = k.split(" "), [R, G, B] = hex(c), x0 = (i % across) * CELL, y0 = Math.floor(i / across) * CELL; for (let y = y0; y < y0 + CELL; y++) for (let x = x0; x < x0 + CELL; x++) rgba.set([R, G, B, Number(clear)], (y * W + x) * 4); }
  const st = (i: number) => `${n4(((i % across) + 0.5) / across)} ${n4(1 - (Math.floor(i / across) + 0.5) / across)}`, xyz = (p: Vec) => p.map(n4).join(" "), out = ["I", "800", "OBJ", "", `TEXTURE ${texture}`, `POINT_COUNTS ${spots.length} 0 0 ${idx.length}`, "", ...spots.map((s) => `VT ${s.v} ${st(s.paint)}`), ""];
  for (let i = 0; i < idx.length; ) if (i + 10 <= idx.length) { out.push(`IDX10 ${idx.slice(i, i + 10).join(" ")}`); i += 10; } else out.push(`IDX ${idx[i++]}`);
  out.push("", "ATTR_shiny_rat 0.35"); for (const r of runs) { const tab = r.moves.length || r.blur ? "  " : ""; if (tab) out.push("ANIM_begin"); if (r.blur) out.push(`${tab}ANIM_hide -1 ${r.blur.over} ${r.blur.by}`); for (const m of r.moves) { const p = place(m.at), a = axes(m.axis); out.push(`${tab}ANIM_trans ${xyz(p)} ${xyz(p)} 0 0 none`, `${tab}ANIM_rotate ${xyz(a)} ${n4(m.from[1])} ${n4(m.to[1])} ${m.from[0]} ${m.to[0]} ${m.by}`, `${tab}ANIM_trans ${xyz(p.map((x) => -x) as Vec)} ${xyz(p.map((x) => -x) as Vec)} 0 0 none`); } out.push(`${tab}TRIS ${r.from} ${r.n}`); if (tab) out.push("ANIM_end"); }
  return { obj: out.join("\n") + "\n", png: png({ rgba, w: W, h: W }), triangles: idx.length / 3 };
}
