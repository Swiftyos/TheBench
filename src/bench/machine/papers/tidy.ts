// Puts a machine in order before any paper is made from it, so no sheet, print file or list has to know how its parts were written down.
import type { Shape } from "../../geometry";
import { add, cross, euler, times, turned, type Mat, type Vec } from "../../sim/engine";
import { restPoint, type Built, type Item } from "../model";
import { join, put, type Solid } from "../solid";
import { STUFF } from "../stuff";
import { wired } from "./made";
import { prism } from "./part";
import { boxOf, leaves, stickOf } from "./read";

const col = (R: Mat, j: number): Vec => [R[j], R[j + 3], R[j + 6]], dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], O: Vec = [0, 0, 0];
/** Within half a degree of one of the part's own axes. */
const square = (v: Vec) => Math.max(...v.map(Math.abs)) > 0.99996, flip = (R: Mat): Mat => [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]];
/** The three turns that make up a rotation, about x, then y, then z, in degrees. */
export function turnsOf(R: Mat): Vec { const d = 180 / Math.PI, y = Math.asin(Math.max(-1, Math.min(1, -R[6]))); return Math.abs(R[6]) > 0.999999 ? [Math.atan2(-R[5], R[4]) * d, y * d, 0] : [Math.atan2(R[7], R[8]) * d, y * d, Math.atan2(R[3], R[0]) * d]; }
/** The smallest turn that brings a part square to its own axes, if all of it lies at one slant. A dowel drawn leaning at 8° is still a straight dowel, and gets drawn, cut and listed as one. `sticks` does the same for a leg drawn as a skin round two balls. */
export function slant(s: Solid, sticks = false): Mat | null {
  const l = leaves(s).filter((q) => q.sign > 0 && q.s.k !== "ball"), line = new Map(l.map((q) => [q, q.s.k === "rod" || q.s.k === "spin" ? col(q.R, 2) : sticks ? stickOf(q)?.way : undefined])), round = (q: (typeof l)[number]) => !!line.get(q); if (!l.length || l.length > 80) return null;
  const firm = l.find((q) => !round(q)), F = firm ? [0, 1, 2].map((j) => col(firm.R, j)) : [line.get(l[0])!]; if (F.every(square) || !l.every((q) => (round(q) ? [line.get(q)!] : [0, 1, 2].map((j) => col(q.R, j))).every((v) => F.some((f) => Math.abs(dot(f, v)) > 0.99996)))) return null;
  if (!firm) { const u = F[0], k = u.reduce((b, v, i) => (Math.abs(v) > Math.abs(u[b]) + 1e-9 ? i : b), 0), e: Vec = [0, 0, 0]; e[k] = Math.sign(u[k]); const [x, y, z] = cross(u, e), c = 1 / (1 + dot(u, e)), R: Mat = [1 - c * (y * y + z * z), c * x * y - z, c * x * z + y, c * x * y + z, 1 - c * (x * x + z * z), c * y * z - x, c * x * z - y, c * y * z + x, 1 - c * (x * x + y * y)]; if (l.length > 1 || l[0].s.k !== "hull") return R;
    // Its foot was sawn level with the floor. Turned about its own middle until the front view shows that cut edge on.
    const w = u.map((v, i) => v - dot(u, e) * e[i]) as Vec, n = Math.hypot(...w), a = w.map((v) => v / n) as Vec, t: Vec = k === 2 ? [1, 0, 0] : [0, 0, 1], b = cross(e, a), q = cross(e, t); return times([0, 1, 2].flatMap((r) => [0, 1, 2].map((m) => t[r] * a[m] + q[r] * b[m] + e[r] * e[m])) as Mat, R); }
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
const onlyCut = (i: Item, s: Shape): "cut" | "saw" | null => { if (i.how !== "weld" || /\bweld/i.test(`${i.fix ?? ""} ${i.note ?? ""}`)) return null; if (/^[Ø⌀] ?\d+(\.\d+)? × \d+(\.\d+)?( mm)?$/.test(i.size ?? "")) return "saw"; if (i.bits.length > 1 || leaves(i.bits[0].s).filter((q) => q.sign > 0).length > 1) return null; const k = prism(s), { lo, hi } = boxOf(s), size = hi.map((v, n) => v - lo[n]), l = [...size].sort((a, b) => b - a); return k >= 0 && size[k] < Math.min(...size.filter((_, n) => n !== k)) * 0.3 ? "cut" : k >= 0 && l[0] > l[1] * 4 ? "saw" : null; };
/** Steel counts as welded unless the design says otherwise. If it never speaks of welding at all, a wire cage is bent and twisted, a sheet roof is folded and riveted, and a chain, a rod or a soup tin is cut. */
const bentUp = (i: Item): boolean => { if (i.how !== "weld") return false; const up = i.bits.flatMap((b) => leaves(b.s)).filter((q) => q.sign > 0), thin = (q: (typeof up)[number]) => (q.s.k === "loft" ? wired(q.s.rings)?.r : stickOf(q)?.r) ?? Infinity; return up.length === 1 || up.every((q) => thin(q) <= 2) || /\b(rivet|fold|bend|bent|twist|solder)/i.test(`${i.fix ?? ""} ${i.note ?? ""}`) || /\b(chain|cable|wire|rod|tin|can)\b/i.test(i.size ?? ""); };
/** "350 mm of light chain" comes off a reel. */
const CHAIN = /^([\d.]+ m?m) of ((?:[a-z-]+ )*(?:chain|cable))$/i;
/** Bricks, blocks and pebbles are written down as made, so that they weigh and cost the right amount. Nobody fires, casts or quarries them: whole ones are bought, the rest are cut from whole ones, and a plug that's poured in place is cast. */
const laid = ({ name, size = "", fix = "", mat }: Item): Item["how"] | null => (!/^(clay|concrete|firebrick|stone)$/.test(mat ?? "") ? null : /\b(putty|pebbles?|gravel|sand)\b/i.test(name) ? "buy" : /\bcast in\b|\bpoured\b/i.test(`${name} ${fix}`) ? "cast" : !/\b(fire)?bricks?\b|\bblocks?\b|\bpav(ers?|ing)\b|\bcapping\b|\bcement board\b/i.test(name) ? null : /\bhalf\b|\bcut\b|\bboard\b/i.test(name) || (mat === "firebrick" && !/230 × 114 × 64/.test(size)) ? "cut" : "buy");
/** How a solid's volume lies about its middle, to the second and third power of distance, with its size taken out. */
type Lie = { J: Vec[]; M: Vec[][] };
export function lie(shapes: Shape[]): Lie {
  const K = [0, 1, 2], det = (a: Vec, b: Vec, c: Vec) => dot(a, cross(b, c)), all = shapes.flatMap(({ positions: p, triangles: t }) => Array.from({ length: t.length / 3 }, (_, i) => K.map((q) => K.map((k) => p[t[i * 3 + q] * 3 + k]) as Vec))), I = K.map((): Vec => [0, 0, 0]), M = K.map(() => K.map((): Vec => [0, 0, 0])), mid: Vec = [0, 0, 0]; let vol = 0;
  for (const [a, b, d] of all) { const v = det(a, b, d) / 6; vol += v; for (const k of K) mid[k] += (v * (a[k] + b[k] + d[k])) / 4; }
  for (const f of all) { const [a, b, d] = f.map((q) => q.map((v, k) => v - mid[k] / vol) as Vec), v = det(a, b, d) / 720, s = K.map((k) => a[k] + b[k] + d[k]), two = (i: number, j: number) => a[i] * a[j] + b[i] * b[j] + d[i] * d[j]; for (const i of K) for (const j of K) { I[i][j] += 6 * v * (s[i] * s[j] + two(i, j)); for (const k of K) M[i][j][k] += v * (s[i] * s[j] * s[k] + two(i, j) * s[k] + two(i, k) * s[j] + two(j, k) * s[i] + 2 * (a[i] * a[j] * a[k] + b[i] * b[j] * b[k] + d[i] * d[j] * d[k])); } }
  const L2 = (I[0][0] + I[1][1] + I[2][2]) / vol; return { J: I.map((r) => r.map((x) => x / vol / L2) as Vec), M: M.map((q) => q.map((r) => r.map((x) => x / vol / L2 ** 1.5) as Vec)) };
}
/** The 24 square turns, then the same in a mirror: which way each axis goes. */
const WAYS = [[0, 1, 2], [1, 2, 0], [2, 0, 1], [0, 2, 1], [1, 0, 2], [2, 1, 0]].flatMap((p, n) => [1, -1].flatMap((a) => [1, -1].flatMap((b) => [1, -1].map((c) => ({ p, s: [a, b, c], odd: a * b * c * (n < 3 ? 1 : -1) < 0 })))));
/** How far two solids are from lying the same, in whichever square turn suits best: as they are, and in a mirror. */
export function between(a: Lie, b: Lie): { same: number; mirror: number } { let same = Infinity, mirror = Infinity; for (const { p, s, odd } of WAYS) { let d = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { d += Math.abs(a.J[i][j] - s[i] * s[j] * b.J[p[i]][p[j]]); for (let k = 0; k < 3; k++) d += Math.abs(a.M[i][j][k] - s[i] * s[j] * s[k] * b.M[p[i]][p[j]][p[k]]); } if (odd) mirror = Math.min(mirror, d); else same = Math.min(same, d); } return { same, mirror }; }
/** Which hand a solid is: five numbers that are nought for anything with a mirror plane, stay the same however it's turned, and change sign in a mirror. */
export const handOf = (shapes: Shape[]) => handIn(lie(shapes));
function handIn({ J, M }: Lie): number[] {
  const K = [0, 1, 2], det = (a: Vec, b: Vec, c: Vec) => dot(a, cross(b, c)), on = (x: Vec) => K.map((i) => dot(J[i], x)) as Vec, sum = (f: (j: number, k: number) => number) => K.map((i) => K.reduce((a, j) => a + K.reduce((q, k) => q + M[i][j][k] * f(j, k), 0), 0)) as Vec, t = sum((j, k) => (j === k ? 1 : 0)), u = sum((j, k) => J[j][k]), w = sum((j, k) => t[j] * t[k]);
  return [det(t, on(t), on(on(t))), det(t, on(t), u), det(t, u, w), det(t, on(t), w), det(u, on(u), w)];
}
/** Is one the other in a mirror? Asked only of parts that weigh the same and are spread out the same. */
const opposite = (a: Lie, b: Lie) => {
  const p = handIn(a), q = handIn(b), met = p.reduce((s, v, i) => s + Math.abs(v + q[i]), 0), apart = p.reduce((s, v, i) => s + Math.abs(v - q[i]), 0); if (apart < 1e-11) return false; if (apart > 1e-8 && met < apart * 0.05) return true;
  // Those numbers are tiny for a thin plate with countersunk holes, or one half of a shoe. Laid one on the other, the two hands still show.
  const { same, mirror } = between(a, b); return same > 4e-4 && mirror < same * 0.1;
};
/** What bends into place, so that two pieces cut alike end up different shapes. */
const LIMP = /^(card|paper|mache|canvas|cotton|felt|fleece|leather|yarn|rubber|eva|rope|nylonskirt|hdpe)$/;
/** 183.39999999999998 is 183.4. */
const neat = (t: string) => t.replace(/\d+\.\d{4,}/g, (x) => String(Math.round(Number(x) * 100) / 100)), messy = (...l: (string | undefined)[]) => l.some((t) => !!t && /\d\.\d{4,}/.test(t));

export function tidied<T extends Built>(b: T): T {
  const { m } = b, turns = new Map<string, Mat | null>(), done = new Map<Shape, Shape>(), items = [...m.items], shapes = [...b.shapes], bulk = [...b.bulk], types = new Set(m.items.map((i) => i.type)), welds = /\b(weld|braz)/i.test([...m.steps.flatMap((q) => [q.title, q.text]), ...m.items.flatMap((i) => [i.fix, i.note]), ...m.notes.flatMap((q) => [q.title, q.detail])].join(" ")); let changed = false;
  m.items.forEach((i, n) => {
    if (i.how === "buy" || i.own) return; const key = JSON.stringify(i.bits.map((x) => x.s)); if (!turns.has(key)) { const s = join(...i.bits.map((x) => x.s)); turns.set(key, slant(s, i.how !== "print") ?? (/^(saw|cut|weld)$/.test(i.how) && i.bits.length === 1 ? along(s) : null)); } const S = turns.get(key)!;
    if (S) { const now = shapes[n].map((s) => { let t = done.get(s); if (!t) { const p = s.positions, out = new Float32Array(p.length); for (let k = 0; k < p.length; k += 3) for (let r = 0; r < 3; r++) out[k + r] = S[r * 3] * p[k] + S[r * 3 + 1] * p[k + 1] + S[r * 3 + 2] * p[k + 2]; done.set(s, (t = { positions: out, triangles: s.triangles })); } return t; }), all = now.map(boxOf), lo = [0, 1, 2].map((k) => Math.min(...all.map((q) => q.lo[k]))) as Vec, hi = [0, 1, 2].map((k) => Math.max(...all.map((q) => q.hi[k]))) as Vec, turn = turnsOf(S); items[n] = { ...i, bits: i.bits.map((x) => ({ ...x, s: put(x.s, O, turn) })), turn: turnsOf(times(euler(i.turn), flip(S))) }; shapes[n] = now; bulk[n] = { ...b.bulk[n], lo, hi, com: turned(S, b.bulk[n].com) }; changed = true; }
    const how = onlyCut(items[n], shapes[n][0]) ?? laid(i) ?? (/^Bought\b(?! by the)/.test(i.note ?? "") || CHAIN.test(i.size ?? "") ? "buy" : !welds && bentUp(items[n]) ? "cut" : null); if (how && how !== i.how) { items[n] = { ...items[n], how, ...(how === "buy" ? { ...(CHAIN.test(i.size ?? "") ? { search: i.search ?? i.size!.replace(CHAIN, "$2, $1") } : {}), price: m.paid?.includes(i.mat!) ? 0 : Math.round(bulk[n].kg * STUFF[i.mat!].cost * 135) / 100 } : {}) }; changed = true; }
  });
  items.forEach((i, n) => { if (messy(i.name, i.size, i.note, i.fix)) { items[n] = { ...i, name: neat(i.name), ...(i.size ? { size: neat(i.size) } : {}), ...(i.note ? { note: neat(i.note) } : {}), ...(i.fix ? { fix: neat(i.fix) } : {}) }; changed = true; } });
  // A cable tie that points another way is the same cable tie to buy.
  const first = new Map<string, string>(), same = new Map<string, string>(); for (const i of items) if (i.how === "buy" && !i.own) { const key = [i.name, i.size, i.price, i.mat].join("|"), t = first.get(key); if (t === undefined) first.set(key, i.type); else if (t !== i.type) same.set(i.type, t); }
  if (same.size) { items.forEach((i, n) => { if (same.has(i.type)) items[n] = { ...i, type: same.get(i.type)! }; }); changed = true; }
  // Five blocks of five heights under one type are five parts to make, not five of the first. Weight and how it's spread out tell them apart, whichever way each is drawn. A left and a right hand weigh the same, but one can't be printed twice for both. Strips of one name and size, that only differ because the finished board was cut to shape, stay one.
  const kinds = new Map<string, { d: number[]; said: string; l: number[]; /** Cut to shape as one board. */ loose?: boolean; hand?: Lie; /** Which other group it's the mirror image of. */ twin?: number }[]>(), split = new Map<string, string[]>(); items.forEach((i, n) => {
    if (i.own || m.mix || !/^(print|cut|saw|turn|weld)$/.test(i.how) || LIMP.test(i.mat ?? "") || m.flats?.some((f) => f.type === i.type)) return; const { kg, spin: [a, b, c, p, q, r] } = bulk[n], d = [Math.cbrt(kg), Math.sqrt((a + b + c) / kg), Math.sqrt(Math.sqrt(a * a + b * b + c * c + 2 * (p * p + q * q + r * r)) / kg)], l = kinds.get(i.type) ?? [], said = i.size && i.how !== "print" ? `${i.name}|${i.size}` : ""; let hand: Lie | undefined;
    const like = (x: (typeof l)[number]) => x.d.every((v, k) => Math.abs(v - d[k]) <= v * 0.006), other = (x: (typeof l)[number]) => { const s = shapes[x.l[0]]; return !x.loose && (s.length !== shapes[n].length || s.some((q, k) => q !== shapes[n][k])) && opposite((x.hand ??= lie(s)), (hand ??= lie(shapes[n]))); }, had = l.find((x) => (like(x) ? !other(x) : !!said && said === x.said)); kinds.set(i.type, l);
    if (had) { had.l.push(n); had.loose ||= !like(had); } else { const twin = l.findIndex(like); l.push({ d, said, l: [n], ...(twin < 0 ? {} : { hand, twin }) }); }
  });
  // If both hands have one name, it takes the side of the machine each is on.
  const left = (l: number[]) => l.reduce((a, n) => a + restPoint(b, items[n].link, add(items[n].at, turned(euler(items[n].turn), bulk[n].com)))[1], 0) / l.length;
  for (const l of kinds.values()) for (const g of l) if (g.twin !== undefined && l.length < 25) { const f = l[g.twin], [p, q] = [f.l[0], g.l[0]].map((n) => items[n].name), [y, z] = [left(f.l), left(g.l)], sides = p === q && y * z < 0 && Math.min(Math.abs(y), Math.abs(z)) > 1, called = (name: string, v: number) => `${name}, ${v > 0 ? "left" : "right"}`, first = sides ? called(p, y) : p; if (sides) for (const n of f.l) items[n] = { ...items[n], name: called(items[n].name, y) }; for (const n of g.l) { const i = items[n]; items[n] = { ...i, name: sides ? called(i.name, z) : p === q ? `${i.name}, mirrored` : i.name, note: [i.note?.trim().replace(/[.;,]*$/, "."), `The mirror image of "${first}".`].filter(Boolean).join(" ") }; } }
  for (const [t, l] of kinds) if (l.length > 1 && l.length < 25) { split.set(t, l.map((g, k) => { if (!k) return t; let id = `${t}-${k + 1}`; while (types.has(id)) id += "x"; types.add(id); for (const n of g.l) items[n] = { ...items[n], type: id }; return id; })); changed = true; }
  // A step may say "bolt-m10" where the part is a "bolt-m10x25-hex".
  const steps = m.steps.map((q0) => { const q = messy(q0.title, q0.text) ? { ...q0, title: neat(q0.title), text: neat(q0.text) } : q0; if (q !== q0) changed = true; if (!q.items?.some((w) => !types.has(w) || same.has(w) || split.has(w))) return q; const l = q.items.flatMap((w) => { if (split.has(w)) return split.get(w)!; if (same.has(w)) return [same.get(w)!]; if (types.has(w)) return [w]; const near = [...types].filter((t) => t.startsWith(w) && /^(x\d|[^a-z0-9])/i.test(t.slice(w.length))); return near.length === 1 ? near : [w]; }); if (l.length === q.items.length && l.every((w, k) => w === q.items![k])) return q; changed = true; return { ...q, items: [...new Set(l)] }; });
  return changed ? { ...b, m: { ...m, items, steps }, shapes, bulk } : b;
}
