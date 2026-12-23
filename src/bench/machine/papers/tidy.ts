// Puts a machine in order before any paper is made from it, so no sheet, print file or list has to know how its parts were written down.
import type { Shape } from "../../geometry";
import { cross, euler, times, turned, type Mat, type Vec } from "../../sim/engine";
import type { Built, Item } from "../model";
import { join, put, type Solid } from "../solid";
import { STUFF } from "../stuff";
import { prism } from "./part";
import { boxOf, leaves } from "./read";

const col = (R: Mat, j: number): Vec => [R[j], R[j + 3], R[j + 6]], dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], O: Vec = [0, 0, 0];
/** Within half a degree of one of the part's own axes. */
const square = (v: Vec) => Math.max(...v.map(Math.abs)) > 0.99996, flip = (R: Mat): Mat => [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]];
/** The three turns that make up a rotation, about x, then y, then z, in degrees. */
export function turnsOf(R: Mat): Vec { const d = 180 / Math.PI, y = Math.asin(Math.max(-1, Math.min(1, -R[6]))); return Math.abs(R[6]) > 0.999999 ? [Math.atan2(-R[5], R[4]) * d, y * d, 0] : [Math.atan2(R[7], R[8]) * d, y * d, Math.atan2(R[3], R[0]) * d]; }
/** The smallest turn that brings a part square to its own axes, if all of it lies at one slant. A dowel drawn leaning at 8° is still a straight dowel, and gets drawn, cut and listed as one. */
export function slant(s: Solid): Mat | null {
  const l = leaves(s).filter((q) => q.sign > 0 && q.s.k !== "ball"), round = (q: (typeof l)[number]) => q.s.k === "rod" || q.s.k === "spin"; if (!l.length || l.length > 80) return null;
  const firm = l.find((q) => !round(q)), F = firm ? [0, 1, 2].map((j) => col(firm.R, j)) : [col(l[0].R, 2)]; if (F.every(square) || !l.every((q) => (round(q) ? [2] : [0, 1, 2]).every((j) => F.some((f) => Math.abs(dot(f, col(q.R, j))) > 0.99996)))) return null;
  if (!firm) { const u = F[0], k = u.reduce((b, v, i) => (Math.abs(v) > Math.abs(u[b]) + 1e-9 ? i : b), 0), e: Vec = [0, 0, 0]; e[k] = Math.sign(u[k]); const [x, y, z] = cross(u, e), c = 1 / (1 + dot(u, e)); return [1 - c * (y * y + z * z), c * x * y - z, c * x * z + y, c * x * y + z, 1 - c * (x * x + z * z), c * y * z - x, c * x * z - y, c * y * z + x, 1 - c * (x * x + y * y)]; }
  const [a, b, c] = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].map((p) => ({ p, fit: p.reduce((n, k, j) => n + Math.abs(F[j][k]), 0) })).reduce((m, q) => (q.fit > m.fit + 1e-9 ? q : m)).p, to = [a, b, c].map((k, j): Vec => { const e: Vec = [0, 0, 0]; e[k] = Math.sign(F[j][k]); return e; }); if (dot(cross(to[0], to[1]), to[2]) < 0) return null;
  return [0, 1, 2].flatMap((r) => [0, 1, 2].map((k) => to.reduce((n, e, j) => n + e[r] * F[j][k], 0))) as Mat;
}
/** A brace drawn in its place has its long sides at an angle and its ends cut to suit. It's still a length of bar, so it lies along the page like one. */
export function along(s: Solid): Mat | null {
  const l = leaves(s).filter((q) => q.sign > 0); if (l.length !== 1 || l[0].s.k !== "plate") return null; const { line } = l[0].s, sides = line.map((a, i) => { const b = line[(i + 1) % line.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { long, d: [(b[0] - a[0]) / long, (b[1] - a[1]) / long] }; }).sort((p, q) => q.long - p.long), [p, q] = sides; if (!q || p.d[0] * q.d[0] + p.d[1] * q.d[1] > -0.99996) return null;
  const at = line.map(([x, y]) => x * p.d[0] + y * p.d[1]); if (q.long < (Math.max(...at) - Math.min(...at)) * 0.5) return null; const t = Math.atan2(p.d[1], p.d[0]), off = t - Math.round(t / (Math.PI / 2)) * (Math.PI / 2); if (Math.abs(off) < 0.01) return null;
  const c = Math.cos(off), n = Math.sin(off); return times(times(l[0].R, [c, n, 0, -n, c, 0, 0, 0, 1]), flip(l[0].R));
}
/** A steel plate or a rod that nothing is welded to is cut, not welded, whatever its material is mostly used for. */
const onlyCut = (i: Item, s: Shape): "cut" | "saw" | null => { if (i.how !== "weld" || i.bits.length > 1 || /\bweld/i.test(`${i.fix ?? ""} ${i.note ?? ""}`)) return null; if (/^[Ø⌀] ?\d+(\.\d+)? × \d+(\.\d+)?( mm)?$/.test(i.size ?? "")) return "saw"; if (leaves(i.bits[0].s).filter((q) => q.sign > 0).length > 1) return null; const k = prism(s), { lo, hi } = boxOf(s), size = hi.map((v, n) => v - lo[n]), l = [...size].sort((a, b) => b - a); return k >= 0 && size[k] < Math.min(...size.filter((_, n) => n !== k)) * 0.3 ? "cut" : k >= 0 && l[0] > l[1] * 4 ? "saw" : null; };
/** Bricks, blocks and pebbles are written down as made, so that they weigh and cost the right amount. Nobody fires, casts or quarries them: whole ones are bought, the rest are cut from whole ones, and a plug that's poured in place is cast. */
const laid = ({ name, size = "", fix = "", mat }: Item): Item["how"] | null => (!/^(clay|concrete|firebrick|stone)$/.test(mat ?? "") ? null : /\b(putty|pebbles?|gravel|sand)\b/i.test(name) ? "buy" : /\bcast in\b|\bpoured\b/i.test(`${name} ${fix}`) ? "cast" : !/\b(fire)?bricks?\b|\bblocks?\b|\bpav(ers?|ing)\b|\bcapping\b|\bcement board\b/i.test(name) ? null : /\bhalf\b|\bcut\b|\bboard\b/i.test(name) || (mat === "firebrick" && !/230 × 114 × 64/.test(size)) ? "cut" : "buy");
/** What bends into place, so that two pieces cut alike end up different shapes. */
const LIMP = /^(card|paper|mache|canvas|cotton|felt|fleece|leather|yarn|rubber|eva|rope|nylonskirt|hdpe)$/;
/** 183.39999999999998 is 183.4. */
const neat = (t: string) => t.replace(/\d+\.\d{4,}/g, (x) => String(Math.round(Number(x) * 100) / 100)), messy = (...l: (string | undefined)[]) => l.some((t) => !!t && /\d\.\d{4,}/.test(t));

export function tidied<T extends Built>(b: T): T {
  const { m } = b, turns = new Map<string, Mat | null>(), done = new Map<Shape, Shape>(), items = [...m.items], shapes = [...b.shapes], bulk = [...b.bulk], types = new Set(m.items.map((i) => i.type)); let changed = false;
  m.items.forEach((i, n) => {
    if (i.how === "buy" || i.own) return; const key = JSON.stringify(i.bits.map((x) => x.s)); if (!turns.has(key)) { const s = join(...i.bits.map((x) => x.s)); turns.set(key, slant(s) ?? (/^(saw|cut|weld)$/.test(i.how) && i.bits.length === 1 ? along(s) : null)); } const S = turns.get(key)!;
    if (S) { const now = shapes[n].map((s) => { let t = done.get(s); if (!t) { const p = s.positions, out = new Float32Array(p.length); for (let k = 0; k < p.length; k += 3) for (let r = 0; r < 3; r++) out[k + r] = S[r * 3] * p[k] + S[r * 3 + 1] * p[k + 1] + S[r * 3 + 2] * p[k + 2]; done.set(s, (t = { positions: out, triangles: s.triangles })); } return t; }), { lo, hi } = boxOf(now[0]), turn = turnsOf(S); items[n] = { ...i, bits: i.bits.map((x) => ({ ...x, s: put(x.s, O, turn) })), turn: turnsOf(times(euler(i.turn), flip(S))) }; shapes[n] = now; bulk[n] = { ...b.bulk[n], lo, hi, com: turned(S, b.bulk[n].com) }; changed = true; }
    const how = onlyCut(items[n], shapes[n][0]) ?? laid(i); if (how && how !== i.how) { items[n] = { ...items[n], how, ...(how === "buy" ? { price: m.paid?.includes(i.mat!) ? 0 : Math.round(bulk[n].kg * STUFF[i.mat!].cost * 135) / 100 } : {}) }; changed = true; }
  });
  items.forEach((i, n) => { if (messy(i.name, i.size, i.note, i.fix)) { items[n] = { ...i, name: neat(i.name), ...(i.size ? { size: neat(i.size) } : {}), ...(i.note ? { note: neat(i.note) } : {}), ...(i.fix ? { fix: neat(i.fix) } : {}) }; changed = true; } });
  // A cable tie that points another way is the same cable tie to buy.
  const first = new Map<string, string>(), same = new Map<string, string>(); for (const i of items) if (i.how === "buy" && !i.own) { const key = [i.name, i.size, i.price, i.mat].join("|"), t = first.get(key); if (t === undefined) first.set(key, i.type); else if (t !== i.type) same.set(i.type, t); }
  if (same.size) { items.forEach((i, n) => { if (same.has(i.type)) items[n] = { ...i, type: same.get(i.type)! }; }); changed = true; }
  // Five blocks of five heights under one type are five parts to make, not five of the first.
  const kinds = new Map<string, { d: number[]; kg: number; l: number[] }[]>(), split = new Map<string, string[]>(); items.forEach((i, n) => {
    if (i.own || m.mix || !/^(print|cut|saw|turn|weld)$/.test(i.how) || LIMP.test(i.mat ?? "") || m.flats?.some((f) => f.type === i.type)) return; const q = bulk[n], kg = q.kg / (i.count ?? 1), d = q.hi.map((v, k) => v - q.lo[k]).sort((x, y) => x - y), l = kinds.get(i.type) ?? [], had = l.find((x) => x.d.every((v, k) => Math.abs(v - d[k]) < Math.max(0.6, v * 0.004)) && Math.abs(x.kg - kg) < x.kg * 0.015); kinds.set(i.type, l); if (had) had.l.push(n); else l.push({ d, kg, l: [n] });
  });
  for (const [t, l] of kinds) if (l.length > 1 && l.length < 25) { split.set(t, l.map((g, k) => { if (!k) return t; let id = `${t}-${k + 1}`; while (types.has(id)) id += "x"; types.add(id); for (const n of g.l) items[n] = { ...items[n], type: id }; return id; })); changed = true; }
  // A step may say "bolt-m10" where the part is a "bolt-m10x25-hex".
  const steps = m.steps.map((q0) => { const q = messy(q0.title, q0.text) ? { ...q0, title: neat(q0.title), text: neat(q0.text) } : q0; if (q !== q0) changed = true; if (!q.items?.some((w) => !types.has(w) || same.has(w) || split.has(w))) return q; const l = q.items.flatMap((w) => { if (split.has(w)) return split.get(w)!; if (same.has(w)) return [same.get(w)!]; if (types.has(w)) return [w]; const near = [...types].filter((t) => t.startsWith(w) && /^(x\d|[^a-z0-9])/i.test(t.slice(w.length))); return near.length === 1 ? near : [w]; }); if (l.length === q.items.length && l.every((w, k) => w === q.items![k])) return q; changed = true; return { ...q, items: [...new Set(l)] }; });
  return changed ? { ...b, m: { ...m, items, steps }, shapes, bulk } : b;
}
