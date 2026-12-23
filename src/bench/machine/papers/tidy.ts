// Puts a machine in order before any paper is made from it, so no sheet, print file or list has to know how its parts were written down.
import type { Shape } from "../../geometry";
import { add, cross, euler, times, turned, type Mat, type Vec } from "../../sim/engine";
import { restPoint, type Built, type Item } from "../model";
import { join, put, type Solid } from "../solid";
import { STUFF } from "../stuff";
import { metal } from "./coat";
import { goresOf } from "./gores";
import { prism, volumeOf } from "./part";
import { boxOf, leaves, stickOf, wired } from "./read";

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
const onlyCut = (i: Item, s: Shape): "cut" | "saw" | null => { if (i.how !== "weld" || /\bweld/i.test(`${i.fix ?? ""} ${i.note ?? ""}`)) return null; const d = /^[Ø⌀] ?(\d+(?:\.\d+)?) × (\d+(?:\.\d+)?)(?: mm)?$/.exec(i.size ?? ""); /* A ring of wire with spokes in it has a round size too, and it's joined up. */ if (d && (+d[2] > +d[1] || !i.piece)) return "saw"; if (i.bits.length > 1 || leaves(i.bits[0].s).filter((q) => q.sign > 0).length > 1) return null; const k = prism(s), { lo, hi } = boxOf(s), size = hi.map((v, n) => v - lo[n]), l = [...size].sort((a, b) => b - a); return k >= 0 && size[k] < Math.min(...size.filter((_, n) => n !== k)) * 0.3 ? "cut" : k >= 0 && l[0] > l[1] * 4 ? "saw" : null; };
/** Steel counts as welded unless the design says otherwise. If it never speaks of welding at all, a wire cage is bent and twisted, a sheet roof is folded and riveted, and a chain, a rod or a soup tin is cut. */
const bentUp = (i: Item): boolean => { if (i.how !== "weld") return false; const up = i.bits.flatMap((b) => leaves(b.s)).filter((q) => q.sign > 0), thin = (q: (typeof up)[number]) => (q.s.k === "loft" ? wired(q.s.rings)?.r : stickOf(q)?.r) ?? Infinity; return up.length === 1 || up.every((q) => thin(q) <= 2) || /\b(rivet|fold|bend|bent|twist|solder)/i.test(`${i.fix ?? ""} ${i.note ?? ""}`) || /\b(chain|cable|wire|rod|tin|can)\b/i.test(i.size ?? ""); };
/** "350 mm of light chain" comes off a reel. */
const CHAIN = /^([\d.]+ m?m) of ((?:[a-z-]+ )*(?:chain|cable))$/i;
/** What a length of flex is called when it isn't a rubber band. */
const CORD = /\b(cord|cable|flex|lead)$/i, SPRINGY = /\b(pull|draw|bungee|elastic|shock|trigger|skipping|neck|wrist)\b/i, TIMBER = /^(pine|softwood|cedar|oak|walnut|bamboo)$/;
/** A design made from scratch says what a part is made of, and how only as far as that goes: wood is sawn, steel is welded, rubber is cut. The shape says more. Nobody saws a cup to length, welds a disc or cuts a power cord out of a sheet of rubber. */
function worked(i: Item, s: Shape): Item["how"] | null {
  if (!i.piece || !/^(saw|cut|weld)$/.test(i.how) || i.bits.length > 1) return null; const { lo, hi } = boxOf(s), size = hi.map((v, n) => v - lo[n]) as Vec, [c, b, a] = [...size].sort((x, y) => x - y), mat = i.mat!, up = leaves(i.bits[0].s).filter((q) => q.sign > 0), only = up.length === 1 ? up[0].s : null; if (!up.length) return null;
  if (mat === "rubber" && only && c < 14 && a > c * 5 && CORD.test(i.name) && !SPRINGY.test(i.name)) return "buy";
  // A shade or a cup in thin metal starts as sheet.
  if (metal(mat) && volumeOf(s) < 0.12 * a * b * c && c > 8) return "cut";
  if (only?.k === "rod" && only.len < only.r * 0.6) return "cut";
  if (only?.k === "plate") { const l = only.line, box = [0, 1].map((k) => Math.max(...l.map((p) => p[k])) - Math.min(...l.map((p) => p[k]))), area = Math.abs(l.reduce((n, p, k) => { const q = l[(k + 1) % l.length]; return n + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2; if (only.t < Math.min(...box) * 0.35 && area < box[0] * box[1] * 0.97) return "cut"; }
  // Round about one line, and either not the same all the way along it or thicker than any dowel: that's turned.
  const lines = up.filter((q) => q.s.k !== "ball").map((q) => col(q.R, 2)), k = lines.length ? lines[0].map(Math.abs).findIndex((v) => v > 0.9999) : 0; if (!(TIMBER.test(mat) || metal(mat)) || k < 0 || !up.every((q) => /^(rod|spin|ball)$/.test(q.s.k)) || !lines.every((v) => Math.abs(v[k]) > 0.9999) || !up.every((q) => [0, 1, 2].every((n) => n === k || Math.abs(q.at[n] - up[0].at[n]) < 0.05))) return null;
  const across = size.filter((_, n) => n !== k), wide = (q: (typeof up)[number]) => (q.s.k === "rod" ? [q.s.r, q.s.r2 ?? q.s.r] : [NaN]), l = up.flatMap(wide); if (Math.abs(across[0] - across[1]) > 0.3) return null; return l.some((v) => !(Math.abs(v - l[0]) < 0.05)) || (TIMBER.test(mat) && across[0] > 50 && size[k] < across[0] * 8) ? "turn" : null;
}
/** Takes a part's words out of a step: "power cord, 94 mm long, ⌀4". */
const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), clause = (name: string) => new RegExp(`(?:(\\d+) × )?${esc(name)}(, [^;]*?)?(?=; |\\. [A-Z]|\\.$)`, "i");
const without = (t: string, name: string) => t.replace(clause(name), "").replace(/: ; /, ": ").replace(/(; )+(?=; )/g, "").replace(/; (?=\.)/, "");
/** "2 × wheel, ⌀32 × 10 mm; 2 × wheel 2, ⌀32 × 10 mm" is four wheels. */
const together = (t: string, a: string, b: string) => { const p = clause(a).exec(t), q = clause(b).exec(t); return !p || !q || p[2] !== q[2] ? t : without(t, b).replace(clause(a), (all) => `${Number(p[1] ?? 1) + Number(q[1] ?? 1)} × ${all.replace(/^\d+ × /, "")}`); };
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
  const { m } = b, turns = new Map<string, Mat | null>(), done = new Map<Shape, Shape>(), items = [...m.items], shapes = [...b.shapes], bulk = [...b.bulk], types = new Set(m.items.map((i) => i.type)), welds = /\b(weld|braz)/i.test([...m.steps.flatMap((q) => [q.title, q.text]), ...m.items.flatMap((i) => [i.fix, i.note]), ...m.notes.flatMap((q) => [q.title, q.detail])].join(" ")), cords = new Map<string, string>(); let changed = false;
  m.items.forEach((i, n) => {
    if (i.how === "buy" || i.own) return; const key = JSON.stringify(i.bits.map((x) => x.s)); if (!turns.has(key)) { const s = join(...i.bits.map((x) => x.s)); turns.set(key, slant(s, i.how !== "print") ?? (/^(saw|cut|weld)$/.test(i.how) && i.bits.length === 1 ? along(s) : null)); } const S = turns.get(key)!;
    if (S) { const now = shapes[n].map((s) => { let t = done.get(s); if (!t) { const p = s.positions, out = new Float32Array(p.length); for (let k = 0; k < p.length; k += 3) for (let r = 0; r < 3; r++) out[k + r] = S[r * 3] * p[k] + S[r * 3 + 1] * p[k + 1] + S[r * 3 + 2] * p[k + 2]; done.set(s, (t = { positions: out, triangles: s.triangles })); } return t; }), all = now.map(boxOf), lo = [0, 1, 2].map((k) => Math.min(...all.map((q) => q.lo[k]))) as Vec, hi = [0, 1, 2].map((k) => Math.max(...all.map((q) => q.hi[k]))) as Vec, turn = turnsOf(S); items[n] = { ...i, bits: i.bits.map((x) => ({ ...x, s: put(x.s, O, turn) })), turn: turnsOf(times(euler(i.turn), flip(S))) }; shapes[n] = now; bulk[n] = { ...b.bulk[n], lo, hi, com: turned(S, b.bulk[n].com) }; changed = true; }
    // Nobody saws a tyre.
    if (i.piece && i.mat === "rubber" && i.how === "cut" && /\bt[yi]res?\b/i.test(i.name)) { const big = Math.max(...bulk[n].hi.map((v, k) => v - bulk[n].lo[k])) > 400; cords.set(i.type, i.name); items[n] = { ...items[n], how: "buy", mat: undefined, price: big ? 10 : 4, search: i.search ?? `${big ? "used car tyre" : "rubber tyre"}${i.size ? `, about ${i.size}` : ""}` }; changed = true; return; }
    // A mattress or a cushion comes from whoever sells soft foam, cut to size. Craft foam by the block would be far too hard, and ten times the price.
    if (i.piece && /^(eva|epp)$/.test(i.mat ?? "") && i.how === "cut" && /\b(mattress|cushion|pillow|bolster|seat pad)(es|s)?\b/i.test(i.name)) { cords.set(i.type, i.name); const v = bulk[n].hi.reduce((a, q, k) => (a * (q - bulk[n].lo[k])) / 1e3, 1); items[n] = { ...items[n], how: "buy", mat: undefined, price: Math.max(5, Math.round(200 * v ** 0.65)), search: i.search ?? `${/mattress/i.test(i.name) ? "foam mattress" : "upholstery foam cut to size"}${i.size ? `, about ${i.size}` : ""}` }; changed = true; return; }
    const does = worked(items[n], shapes[n][0]); if (does === "buy") { const lamp = /\b(power|mains|lamp)\b/i.test(i.name) || items.some((q) => q.how === "buy" && /\bbulbs?\b/i.test(q.name)), what = lamp ? "two-core lamp cord with a plug, about 2 m" : /\busb\b/i.test(i.name) ? "USB cable, about 1.5 m" : "two-core cable, about 2 m"; cords.set(i.type, i.name); items[n] = { ...items[n], how: "buy", mat: undefined, size: "about 2 m", price: lamp ? 6 : /\busb\b/i.test(i.name) ? 5 : 3, search: i.search ?? what, note: [i.note?.trim(), "Only the end of it is drawn."].filter(Boolean).join(" ") }; changed = true; return; }
    const how = does ?? onlyCut(items[n], shapes[n][0]) ?? laid(i) ?? (/^Bought\b(?! by the)/.test(i.note ?? "") || CHAIN.test(i.size ?? "") ? "buy" : !welds && bentUp(items[n]) ? "cut" : null); if (how && how !== i.how) { items[n] = { ...items[n], how, ...(how === "buy" ? { ...(CHAIN.test(i.size ?? "") ? { search: i.search ?? i.size!.replace(CHAIN, "$2, $1") } : {}), price: m.paid?.includes(i.mat!) ? 0 : Math.round(bulk[n].kg * STUFF[i.mat!].cost * 135) / 100 } : {}) }; changed = true; }
  });
  items.forEach((i, n) => { if (messy(i.name, i.size, i.note, i.fix)) { items[n] = { ...i, name: neat(i.name), ...(i.size ? { size: neat(i.size) } : {}), ...(i.note ? { note: neat(i.note) } : {}), ...(i.fix ? { fix: neat(i.fix) } : {}) }; changed = true; } });
  // It also lists a chain twice: the links it draws, as steel to weld, and the length to buy. The one that's drawn is the one that's bought.
  let extras = m.extras; for (const x of m.extras) { const why = /\bchain, [\d.]+ mm links, [\d.]+ m$/.test(x.name) ? /^for the (.+)$/i.exec(x.why ?? "")?.[1].toLowerCase() : undefined, l = why ? items.flatMap((i, n) => (i.piece && !i.own && i.how !== "buy" && metal(i.mat!) && i.name.toLowerCase().replace(/ \d+$/, "") === why ? [n] : [])) : []; if (!l.length) continue; for (const n of l) items[n] = { ...items[n], how: "buy", mat: undefined, price: x.price / l.length, search: `${x.name}${l.length > 1 ? " in all" : ""}` }; extras = extras.filter((q) => q !== x); changed = true; }
  // A design made from scratch lists "Handle" and "Handle 2" when one is only the other turned round. If they really are alike, or bend to be, one drawing does for both.
  const same = new Map<string, string>(), pairs: [string, string][] = [], firsts = new Map<string, number[]>(); items.forEach((i, n) => {
    if (!i.piece || i.own || i.how === "buy" || same.has(i.type) || m.flats?.some((f) => f.type === i.type)) return; const key = [i.piece, i.name.replace(/ \d+$/, ""), i.mat, i.how, i.bits[0].c, i.note].join("|"), l = firsts.get(key) ?? []; firsts.set(key, l); if (l.some((q) => items[q].type === i.type)) return;
    const had = l.find((q) => (LIMP.test(i.mat ?? "") ? items[q].size === i.size : Math.abs(bulk[q].kg - bulk[n].kg) <= bulk[n].kg * 0.006 && Math.min(...Object.values(between(lie(shapes[q]), lie(shapes[n])))) < 4e-4)); if (had === undefined) l.push(n); else { same.set(i.type, items[had].type); pairs.push([items[had].name, i.name]); } });
  for (const [from, to] of same) { const name = items.find((i) => i.type === to)!.name; items.forEach((i, n) => { if (i.type === from) items[n] = { ...i, name }; }); }
  // A cable tie that points another way is the same cable tie to buy.
  const first = new Map<string, string>(); for (const i of items) if (i.how === "buy" && !i.own) { const key = [i.name, i.size, i.price, i.mat].join("|"), t = first.get(key); if (t === undefined) first.set(key, i.type); else if (t !== i.type) same.set(i.type, t); }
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
  // Paper that goes round something is cut flat first.
  const gores = goresOf(m.flats ?? [], items, shapes), shown = new Set<string>(); if (gores.flats.length) changed = true;
  // A step may say "bolt-m10" where the part is a "bolt-m10x25-hex".
  const steps = m.steps.filter((q) => !(cords.size && /^cut\b/i.test(q.title) && q.items?.length && q.items.every((w) => cords.has(w)))).map((q0) => { let q = messy(q0.title, q0.text) ? { ...q0, title: neat(q0.title), text: neat(q0.text) } : q0; const text = [...cords.values()].reduce((t, c) => (/^cut\b/i.test(q.title) ? without(t, c) : t), pairs.reduce((t, [a, b]) => together(t, a, b), q.text)); if (text !== q.text) q = { ...q, text }; const cut = [...gores.says].filter(([t]) => !shown.has(t) && q.items?.some((w) => w === t || same.get(w) === t)); if (cut.length) { for (const [t] of cut) shown.add(t); q = { ...q, text: [q.text.trim().replace(/[^.!?]$/, "$&."), ...cut.map(([, s]) => s)].join(" ") }; } if (q !== q0) changed = true; if (!q.items?.some((w) => !types.has(w) || same.has(w) || split.has(w))) return q; const l = q.items.flatMap((w) => { const to = same.get(w) ?? w; if (split.has(to)) return split.get(to)!; if (same.has(w)) return [to]; if (types.has(w)) return [w]; const near = [...types].filter((t) => t.startsWith(w) && /^(x\d|[^a-z0-9])/i.test(t.slice(w.length))); return near.length === 1 ? near : [w]; }); if (l.length === q.items.length && l.every((w, k) => w === q.items![k])) return q; changed = true; return { ...q, items: [...new Set(l)] }; });
  return changed ? { ...b, m: { ...m, items, steps, extras, ...(gores.flats.length ? { flats: [...(m.flats ?? []), ...gores.flats] } : {}) }, shapes, bulk } : b;
}
