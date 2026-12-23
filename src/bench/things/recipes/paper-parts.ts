// Shared by the paper, optics and instrument recipes: solids that open out into one flat sheet, sheets folded flat, corrugated board, and notes.
import { finding, type Finding } from "../../lab/finding";
import type { Bit, Flat } from "../../machine/model";
import { box, join, plate, put, rect, rod, slot, tube, type Solid, type V2 } from "../../machine/solid";
import { STUFF, type Mat } from "../../machine/stuff";
import { add, cross, dot, len, mul, sub, unit, type Vec } from "../../sim/engine";
import { strokes } from "../letters";
import { boxOf, grown } from "../parts";
import type { Thing } from "../thing";

const R = Math.round, DEG = 180 / Math.PI;
// ---- flat things lying anywhere ----
/** Where a flat drawing lies: where its 0,0 is, and which way its x and its y run. */
export type Lie = { at: Vec; u: Vec; v: Vec };
/** The turn, about x, then y, then z, that lays a drawing's x along `u` and its y along `v`. */
export const turnOf = (u: Vec, v: Vec): Vec => { const n = cross(u, v), b = -Math.asin(Math.max(-1, Math.min(1, u[2]))); return Math.abs(u[2]) > 0.999999 ? [Math.atan2(v[0] / Math.sin(b), v[1]) * DEG, b * DEG, 0] : [Math.atan2(v[2], n[2]) * DEG, b * DEG, Math.atan2(u[1], u[0]) * DEG]; };
/** A sheet `t` thick, with the drawing in the middle of its thickness. */
export const leaf = (line: V2[], t: number, l: Lie, holes: V2[][] = []): Solid => plate(line, t, holes, sub(l.at, mul(cross(l.u, l.v), t / 2)), turnOf(l.u, l.v));
/** A place on such a sheet, `up` from it. */
export const onto = (l: Lie, p: V2, up = 0): Vec => add(add(add(l.at, mul(l.u, p[0])), mul(l.v, p[1])), up ? mul(cross(l.u, l.v), up) : [0, 0, 0]);
/** Standing up and facing forwards, sideways or flat on the table, with its 0,0 at `at`. */
export const front = (at: Vec): Lie => ({ at, u: [0, 1, 0], v: [0, 0, 1] }), side = (at: Vec): Lie => ({ at, u: [1, 0, 0], v: [0, 0, 1] }), flat = (at: Vec): Lie => ({ at, u: [1, 0, 0], v: [0, 1, 0] });
/** The plane through a flat face with these corners, and the face drawn on it. */
export const drawn = (p: Vec[]): { line: V2[]; lie: Lie } => { const u = unit(sub(p[1], p[0])), n = unit(p.reduce((a, q, i) => add(a, cross(sub(q, p[0]), sub(p[(i + 1) % p.length], p[0]))), [0, 0, 0] as Vec)), v = cross(n, u); return { line: p.map((q): V2 => [dot(sub(q, p[0]), u), dot(sub(q, p[0]), v)]), lie: { at: p[0], u, v } }; };
/** A shape drawn on a face as seen standing on its first edge, moved to where that face is on the sheet. */
export const placed = (face: V2[], shape: V2[]): V2[] => { const [a, b] = face, L = Math.hypot(b[0] - a[0], b[1] - a[1]), x: V2 = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return shape.map(([p, q]): V2 => [a[0] + p * x[0] - q * x[1], a[1] + p * x[1] + q * x[0]]); };
/** The face itself as seen standing on its first edge, and where that drawing lies. */
export const own = (f: { line: V2[]; lie: Lie }) => drawn(f.line.map((p) => onto(f.lie, p)));
/** A flat face with these corners, `t` thick, a hair bigger all round so it joins its neighbours. */
export const facet = (p: Vec[], t: number, more = t / 2): Solid => { const d = drawn(p); return leaf(more ? grown(d.line, more) : d.line, t, d.lie); };
export const areaOf = (l: V2[]) => Math.abs(l.reduce((a, p, i) => { const q = l[(i + 1) % l.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
/** How thick paper is, mm, from its grams a square metre. */
export const thick = (g: number) => (g * 1000) / STUFF.paper.rho / 1000;
/** Sheets as shops sell them. */
export const SHEETS = { a6: [105, 148], a5: [148, 210], a4: [210, 297], a3: [297, 420], a2: [420, 594], a1: [594, 841], a0: [841, 1189] } as const;
export type SheetId = keyof typeof SHEETS;
/** The smallest sheet something this big can be cut from, with a margin for the printer. */
export const sheetFor = (w: number, h: number, edge = 5): SheetId | null => (Object.keys(SHEETS) as SheetId[]).find((s) => { const [a, b] = SHEETS[s], x = Math.min(w, h), y = Math.max(w, h); return x <= a - 2 * edge && y <= b - 2 * edge; }) ?? null;

// ---- two flat shapes on top of each other ----
/** A shape with any outline, as triangles. */
export function triangles(line: V2[]): V2[][] {
  const turnAt = (a: V2, b: V2, c: V2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), l = line.reduce((a, p, i) => { const q = line[(i + 1) % line.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) < 0 ? [...line].reverse() : [...line], out: V2[][] = [];
  for (let guard = 0; l.length > 3 && guard < 4000; guard++) { const i = l.findIndex((b, k) => { const a = l[(k + l.length - 1) % l.length], c = l[(k + 1) % l.length]; return turnAt(a, b, c) > 1e-9 && !l.some((p) => p !== a && p !== b && p !== c && turnAt(a, b, p) >= -1e-9 && turnAt(b, c, p) >= -1e-9 && turnAt(c, a, p) >= -1e-9); }), k = i < 0 ? l.findIndex((b, j) => Math.abs(turnAt(l[(j + l.length - 1) % l.length], b, l[(j + 1) % l.length])) <= 1e-9) : i; if (k < 0) break; if (i >= 0) out.push([l[(k + l.length - 1) % l.length], l[k], l[(k + 1) % l.length]]); l.splice(k, 1); }
  if (l.length === 3) out.push([l[0], l[1], l[2]]); return out;
}
/** How much of one lies on the other, mm². */
export function overlap(a: V2[], b: V2[]): number {
  const A = boxOf(a), B = boxOf(b); if (A.x0 >= B.x1 - 1e-6 || B.x0 >= A.x1 - 1e-6 || A.y0 >= B.y1 - 1e-6 || B.y0 >= A.y1 - 1e-6) return 0; let all = 0;
  for (const p of triangles(a)) for (const q of triangles(b)) { let c = p; for (let i = 0; i < 3 && c.length; i++) { const s = q[i], e = q[(i + 1) % 3], in_ = (x: V2) => (e[0] - s[0]) * (x[1] - s[1]) - (e[1] - s[1]) * (x[0] - s[0]), next: V2[] = []; c.forEach((x, k) => { const y = c[(k + 1) % c.length], u = in_(x), w = in_(y); if (u >= 0) next.push(x); if ((u > 0 && w < 0) || (u < 0 && w > 0)) next.push([x[0] + ((y[0] - x[0]) * u) / (u - w), x[1] + ((y[1] - x[1]) * u) / (u - w)]); }); c = next; } if (c.length > 2) all += areaOf(c); }
  return all;
}

// ---- solids that open out flat ----
/** Corners and faces, each face anticlockwise seen from outside. `open` edges are never glued. */
export type Model = { at: Vec[]; faces: number[][]; open?: [number, number][] };
export type Net = { line: V2[]; folds: NonNullable<Flat["folds"]>; marks: NonNullable<Flat["marks"]>; /** Each face: where it is on the sheet, and where that lies once it's folded. */ faces: { line: V2[]; lie: Lie }[]; tabs: V2[][]; /** Edges to glue, and how many of them have no room for a tab. */ joins: number; bare: number; /** Paper wanted twice, mm², and the worst gap between two edges that should meet once it's folded, mm. */ over: number; gap: number; wide: number; tall: number };
/** Opens a solid out onto one sheet: fold lines between neighbours, a tab on one of every pair of edges that meet, and a number on both. Then folds it up again by sums to see that it shuts. */
export function unfold(s: Model, o: { tab?: number; root?: number; number?: boolean; /** Each tab as deep as its own edge allows, instead of all alike. */ each?: boolean } = {}): Net {
  const key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`), by = new Map<string, { f: number; i: number }[]>(), open = new Set((s.open ?? []).map(([a, b]) => key(a, b))); s.faces.forEach((f, n) => f.forEach((a, i) => { const q = key(a, f[(i + 1) % f.length]); by.set(q, [...(by.get(q) ?? []), { f: n, i }]); }));
  const up = s.faces.map((f) => unit(f.reduce((a, _, i) => add(a, cross(sub(s.at[f[i]], s.at[f[0]]), sub(s.at[f[(i + 1) % f.length]], s.at[f[0]]))), [0, 0, 0] as Vec))), shortest = Math.min(...s.faces.flatMap((f) => f.map((a, i) => len(sub(s.at[a], s.at[f[(i + 1) % f.length]]))))), depth = Math.min(o.tab ?? 8, shortest * 0.45);
  const lay = (f: number, A: V2, B: V2, a: number, b: number): V2[] => { /* Draws face f so that its corners a and b land on A and B. */ const e = unit(sub(s.at[b], s.at[a])), m = cross(up[f], e), L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, x: V2 = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], y: V2 = [-x[1], x[0]]; return s.faces[f].map((q) => { const d = sub(s.at[q], s.at[a]), p = dot(d, e), r = dot(d, m); return [A[0] + p * x[0] + r * y[0], A[1] + p * x[1] + r * y[1]]; }); };
  type Try = { line: V2[][]; kids: Map<string, number>[]; score: number; left: number };
  const attempt = (root: number, deep: boolean): Try => {
    const line: V2[][] = [], kids: Map<string, number>[] = s.faces.map(() => new Map()), f0 = s.faces[root]; line[root] = lay(root, [0, 0], [len(sub(s.at[f0[1]], s.at[f0[0]])), 0], f0[0], f0[1]); const todo = [root];
    while (todo.length) { const f = deep ? todo.pop()! : todo.shift()!, F = s.faces[f]; F.forEach((a, i) => { const b = F[(i + 1) % F.length], q = key(a, b), next = by.get(q)!.find((x) => x.f !== f); if (!next || line[next.f] || open.has(q)) return; const l = lay(next.f, line[f][(i + 1) % F.length], line[f][i], b, a); if (line.some((other) => other && overlap(l, other) > 0.01)) return; line[next.f] = l; kids[f].set(q, next.f); todo.push(next.f); }); }
    const box = boxOf(line.filter(Boolean).flat()), left = s.faces.length - line.filter(Boolean).length, long = Math.max(box.wide, box.tall), short = Math.min(box.wide, box.tall); return { line, kids, left, score: left * 1e9 + Math.max(short, long / Math.SQRT2) };
  };
  const roots = o.root !== undefined ? [o.root] : s.faces.slice(0, 24).map((_, i) => i), best = roots.flatMap((r) => [attempt(r, false), attempt(r, true)]).reduce((a, b) => (b.score < a.score - 1e-6 ? b : a)); if (best.left) throw new Error("This shape won't open out onto one sheet");
  const { line, kids } = best, tree = new Set(kids.flatMap((m) => [...m.keys()])), root = roots.find((r) => attempt(r, false).score === best.score || attempt(r, true).score === best.score)!, tabs = new Map<string, V2[]>(), used: V2[][] = [...line], marks: Net["marks"] = [], folds: Net["folds"] = []; let joins = 0, bare = 0;
  const bend = (q: string): number => { const [x, y] = by.get(q)!, F = s.faces[x.f], e = unit(sub(s.at[F[(x.i + 1) % F.length]], s.at[F[x.i]])); return Math.atan2(dot(cross(up[x.f], up[y.f]), e), dot(up[x.f], up[y.f])); };
  for (const [q, two] of by) {
    if (two.length < 2 || open.has(q)) continue; const [x] = two, F = s.faces[x.f], A = line[x.f][x.i], B = line[x.f][(x.i + 1) % F.length], way = bend(q) >= 0 ? ("down" as const) : ("up" as const); if (tree.has(q)) { if (Math.abs(bend(q)) > 1e-4) folds.push({ a: A, b: B, way }); continue; } joins++;
    const tab = (f: number, i: number, d: number, lean: number): V2[] => { const a = line[f][i], b = line[f][(i + 1) % s.faces[f].length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), x: V2 = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: V2 = [x[1], -x[0]], g = Math.min(d * lean, L * 0.42); return [a, [a[0] + x[0] * g + n[0] * d, a[1] + x[1] * g + n[1] * d], [b[0] - x[0] * g + n[0] * d, b[1] - x[1] * g + n[1] * d], b]; }; let done = false; const deep = o.each ? Math.min(o.tab ?? 8, Math.hypot(B[0] - A[0], B[1] - A[1]) * 0.45) : depth;
    /* Square-ended if there's room, more pointed where two faces nearly touch. */ for (const [d, lean] of [[deep, 1], [deep, 1.8], [deep * 0.8, 3.2], [deep * 0.5, 4]]) { for (const c of two) { const t = tab(c.f, c.i, d, lean); if (used.some((l) => overlap(t, l) > 0.01)) continue; tabs.set(`${c.f}:${c.i}`, t); used.push(t); folds.push({ a: t[0], b: t[3], way }); done = true; break; } if (done) break; } if (!done) bare++;
    if (o.number !== false) for (const c of two) { const a = line[c.f][c.i], b = line[c.f][(c.i + 1) % s.faces[c.f].length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.min(5, L * 0.18); marks.push({ at: [(a[0] + b[0]) / 2 - ((b[1] - a[1]) / L) * k, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / L) * k], says: String(joins) }); }
  }
  const walk = (f: number, from: number): V2[] => { const F = s.faces[f], n = F.length, out: V2[] = []; for (let k = from < 0 ? 0 : 1; k < n; k++) { const i = (Math.max(0, from) + k) % n, q = key(F[i], F[(i + 1) % n]), kid = kids[f].get(q), t = tabs.get(`${f}:${i}`); if (from < 0 || k > 1) out.push(line[f][i]); if (kid !== undefined) out.push(...walk(kid, s.faces[kid].findIndex((a, j) => key(a, s.faces[kid][(j + 1) % s.faces[kid].length]) === q))); else if (t) out.push(t[1], t[2]); } return out; };
  // Folding it up again from the flat drawing alone, one hinge at a time.
  const lies: Lie[] = [], F0 = s.faces[root], stand = (f: number, A3: Vec, e3: Vec, n: Vec, A: V2, B: V2) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), x: V2 = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], m3 = cross(n, e3), u = add(mul(e3, x[0]), mul(m3, -x[1])), v = add(mul(e3, x[1]), mul(m3, x[0])); lies[f] = { u, v, at: sub(sub(A3, mul(u, A[0])), mul(v, A[1])) }; }; stand(root, s.at[F0[0]], unit(sub(s.at[F0[1]], s.at[F0[0]])), up[root], line[root][0], line[root][1]);
  const go = (f: number) => { const F = s.faces[f], n = cross(lies[f].u, lies[f].v); F.forEach((a, i) => { const q = key(a, F[(i + 1) % F.length]), kid = kids[f].get(q); if (kid === undefined) return; const A = line[f][i], B = line[f][(i + 1) % F.length], a3 = onto(lies[f], A), e3 = unit(sub(onto(lies[f], B), a3)), w = by.get(q)![0].f === f ? bend(q) : bend(q), turnedN = add(mul(n, Math.cos(w)), mul(cross(e3, n), Math.sin(w))); stand(kid, a3, e3, turnedN, A, B); go(kid); }); }; go(root);
  let gap = 0, over = 0; for (const [q, two] of by) if (two.length > 1 && !tree.has(q)) { const [x, y] = two.map((c) => [onto(lies[c.f], line[c.f][c.i]), onto(lies[c.f], line[c.f][(c.i + 1) % s.faces[c.f].length])]); gap = Math.max(gap, len(sub(x[0], y[1])), len(sub(x[1], y[0]))); } used.forEach((a, i) => used.forEach((b, j) => { if (j > i) over += overlap(a, b); }));
  const out = walk(root, -1), b = boxOf(out); return { line: out, folds, marks, faces: line.map((l, i) => ({ line: l, lie: lies[i] })), tabs: [...tabs.values()], joins, bare, over, gap, wide: b.wide, tall: b.tall };
}
/** The check every net gets: it's one piece, no paper is wanted twice, every edge finds its partner, and it fits a sheet you can buy. */
export function shuts(nets: Net[], what: string, biggest: SheetId = "a2"): Finding[] {
  const gap = Math.max(...nets.map((n) => n.gap)), over = nets.reduce((a, n) => a + n.over, 0), joins = nets.reduce((a, n) => a + n.joins, 0), bare = nets.reduce((a, n) => a + n.bare, 0), big = nets.reduce((a, n) => (Math.max(n.wide, n.tall) > Math.max(a.wide, a.tall) ? n : a)), s = sheetFor(big.wide, big.tall), [w, h] = SHEETS[biggest], room = Math.min((w - 10) / Math.min(big.wide, big.tall), (h - 10) / Math.max(big.wide, big.tall));
  return [finding({ id: "shuts", name: "It folds up and shuts", value: gap + over / 100, limit: 0.1, unit: "mm", better: "less", says: `Folded up again by sums, ${joins ? `all ${joins} pairs of edges of the ${what} meet` : `the ${what} comes out right`} to within ${gap < 0.01 ? "a hundredth of a millimetre" : `${gap.toFixed(2)} mm`}, and no part of the sheet is wanted twice.${bare ? ` ${bare} of them have no room for a tab, so tape those from inside.` : ""}`, how: "Every face is hinged up from the flat drawing, one after another, and the free edges are compared", limits: "Paper has thickness. Score each line first and crease it hard, or the last edge won't quite meet." }),
    finding({ id: "sheet", name: "The paper it needs", value: 1 / room, limit: 1, unit: "sheets", better: "less", says: s ? `The biggest piece is ${R(big.wide)} × ${R(big.tall)} mm, so it comes out of one sheet of ${s.toUpperCase()}.` : `The biggest piece is ${R(big.wide)} × ${R(big.tall)} mm, which is more than ${biggest.toUpperCase()}.`, how: "The flat drawing against the sheets shops sell, less 5 mm round the edge" })];
}

// ---- a sheet folded up ----
/** One layer: where it is now, where that was on the open sheet, whether the good side faces you, and a name for the part it belongs to. */
export type Ply = { now: V2[]; was: V2[]; up: boolean; tag?: string };
/** The stretches of edge two pieces of the open sheet share. */
function shared(a: V2[], b: V2[]): [V2, V2][] {
  const out: [V2, V2][] = []; a.forEach((p, i) => { const q = a[(i + 1) % a.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1e-6) return; const d: V2 = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], far = (c: V2) => Math.abs(d[0] * (c[1] - p[1]) - d[1] * (c[0] - p[0])), t = (c: V2) => (c[0] - p[0]) * d[0] + (c[1] - p[1]) * d[1]; b.forEach((c, j) => { const e = b[(j + 1) % b.length]; if (far(c) > 1e-5 || far(e) > 1e-5) return; const lo = Math.max(0, Math.min(t(c), t(e))), hi = Math.min(L, Math.max(t(c), t(e))); if (hi - lo > 1e-4) out.push([[p[0] + d[0] * lo, p[1] + d[1] * lo], [p[0] + d[0] * hi, p[1] + d[1] * hi]]); }); }); return out;
}
/** Where any point of a flat piece ends up, from where its corners did. */
export function chart(was: V2[], at: Vec[]): (p: V2) => Vec {
  const [o] = was, i = was.reduce((m, p, k) => (Math.hypot(p[0] - o[0], p[1] - o[1]) > Math.hypot(was[m][0] - o[0], was[m][1] - o[1]) ? k : m), 0), e = [was[i][0] - o[0], was[i][1] - o[1]], x = (p: V2) => e[0] * (p[1] - o[1]) - e[1] * (p[0] - o[0]), j = was.reduce((m, p, k) => (Math.abs(x(p)) > Math.abs(x(was[m])) ? k : m), 0), f = [was[j][0] - o[0], was[j][1] - o[1]], D = e[0] * f[1] - e[1] * f[0], E = sub(at[i], at[0]), F = sub(at[j], at[0]);
  return (p) => { const q = [p[0] - o[0], p[1] - o[1]], u = (q[0] * f[1] - q[1] * f[0]) / D, v = (e[0] * q[1] - e[1] * q[0]) / D; return add(at[0], add(mul(E, u), mul(F, v))); };
}
/** Whether a folded model really comes from one uncut sheet: the most any piece is stretched or torn from its neighbour, mm, and how much of the sheet the pieces account for. */
export function uncut(faces: { was: V2[]; at: Vec[] }[], sheet: number): { stretch: number; covers: number } {
  let bad = 0; const maps = faces.map((f) => chart(f.was, f.at)); faces.forEach((f, i) => { f.was.forEach((p, a) => f.was.forEach((q, b) => { if (b > a) bad = Math.max(bad, Math.abs(Math.hypot(p[0] - q[0], p[1] - q[1]) - len(sub(f.at[a], f.at[b])))); })); for (let j = i + 1; j < faces.length; j++) for (const ends of shared(f.was, faces[j].was)) for (const p of ends) bad = Math.max(bad, len(sub(maps[i](p), maps[j](p)))); }); return { stretch: bad, covers: faces.reduce((a, f) => a + areaOf(f.was), 0) / sheet };
}
type Folds = NonNullable<Flat["folds"]>;
/** Joins folds that run on from each other in the same line, so each is drawn once. */
export function tidy(list: Folds): Folds {
  const out = list.map((f) => ({ ...f })), near = (p: V2, q: V2) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-3; for (let again = true; again; ) { again = false; for (let i = 0; i < out.length && !again; i++) for (let j = i + 1; j < out.length && !again; j++) { const a = out[i], b = out[j]; if (a.way !== b.way) continue; const L = Math.hypot(a.b[0] - a.a[0], a.b[1] - a.a[1]) || 1, off = (p: V2) => Math.abs((a.b[0] - a.a[0]) * (p[1] - a.a[1]) - (a.b[1] - a.a[1]) * (p[0] - a.a[0])) / L; if (off(b.a) > 1e-3 || off(b.b) > 1e-3) continue; const t = (p: V2) => ((p[0] - a.a[0]) * (a.b[0] - a.a[0]) + (p[1] - a.a[1]) * (a.b[1] - a.a[1])) / L, [lo, hi] = [Math.min(t(b.a), t(b.b)), Math.max(t(b.a), t(b.b))]; if (lo > L + 1e-3 || hi < -1e-3) continue; const all = [a.a, a.b, b.a, b.b].sort((p, q) => t(p) - t(q)); out[i] = { ...a, a: all[0], b: all[3] }; out.splice(j, 1); again = true; } } return out.filter((f) => !near(f.a, f.b));
}
/** Folds a sheet flat, a straight fold at a time, and keeps every crease. Layers are counted from the table up. Starts from an open sheet, or from layers already folded some other way. With the good side down you're looking at its back, so the pattern, which shows the good side, is the mirror image. */
export function folding(line: V2[] | Ply[], o: { up?: boolean } = {}) {
  let ply: Ply[] = "now" in line[0] ? [...(line as Ply[])] : [{ now: line as V2[], was: o.up === false ? (line as V2[]).map(([x, y]): V2 => [-x, y]) : (line as V2[]), up: o.up ?? true }]; const creases: Folds = [], stood: Folds = [];
  const over = (p: V2, a: V2, b: V2): V2 => { const d = [b[0] - a[0], b[1] - a[1]], t = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2); return [2 * (a[0] + t * d[0]) - p[0], 2 * (a[1] + t * d[1]) - p[1]]; }, off = (p: V2, a: V2, b: V2) => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]);
  /** The part of a layer on one side of a line, and where the line crosses it. */
  const part = (p: Ply, a: V2, b: V2, way: 1 | -1): { ply: Ply | null; at: V2[] } => { const now: V2[] = [], was: V2[] = [], at: V2[] = [], n = p.now.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n, u = off(p.now[i], a, b) * way, w = off(p.now[j], a, b) * way; if (u > -1e-7) { now.push(p.now[i]); was.push(p.was[i]); } if (Math.abs(u) <= 1e-7) at.push(p.was[i]); if ((u > 1e-7 && w < -1e-7) || (u < -1e-7 && w > 1e-7)) { const t = u / (u - w), q = (l: V2[]): V2 => [l[i][0] + (l[j][0] - l[i][0]) * t, l[i][1] + (l[j][1] - l[i][1]) * t]; now.push(q(p.now)); was.push(q(p.was)); at.push(q(p.was)); } } return { ply: now.length > 2 && areaOf(now) > 1e-6 ? { ...p, now, was } : null, at }; };
  const api = {
    get ply() { return ply; }, creases,
    /** Everything left of the line from a to b goes over it: towards you, or away behind. `which` picks the layers, and `tuck` pushes them in next to the ones they came off, as a reverse fold does, instead of over everything. */
    fold(a: V2, b: V2, o: { behind?: boolean; tuck?: boolean; tag?: (old?: string) => string; which?: (p: Ply, i: number, n: number) => boolean } = {}) {
      const stay: Ply[] = [], moved: Ply[] = []; let lo = Infinity, hi = -1; ply.forEach((p, i) => { if (o.which && !o.which(p, i, ply.length)) { stay.push(p); return; } const L = part(p, a, b, 1), S = part(p, a, b, -1); if (S.ply) { stay.push(S.ply); lo = Math.min(lo, stay.length - 1); hi = stay.length; } if (L.ply) moved.push({ ...L.ply, now: L.ply.now.map((q) => over(q, a, b)), up: !p.up, ...(o.tag ? { tag: o.tag(p.tag) } : {}) }); if (L.ply && S.ply && L.at.length > 1) creases.push({ a: L.at[0], b: L.at[1], way: p.up !== !!o.behind ? "up" : "down" }); });
      const at = o.behind ? (o.tuck && lo < Infinity ? lo : 0) : o.tuck && hi >= 0 ? hi : stay.length; ply = [...stay.slice(0, at), ...moved.reverse(), ...stay.slice(at)]; return api;
    },
    /** Turns the whole thing over, left to right. */ turn() { ply = [...ply].reverse().map((p) => ({ ...p, now: p.now.map(([x, y]): V2 => [-x, y]), up: !p.up })); return api; },
    /** Splits every layer along a line without moving anything, so the two sides can be stood up separately. Give the way it bends if that's a fold of its own. */ split(a: V2, b: V2, o: { way?: "up" | "down"; which?: (p: Ply) => boolean; tag?: (old: string | undefined, left: boolean) => string } = {}) { ply = ply.flatMap((p) => { if (o.which && !o.which(p)) return [p]; const L = part(p, a, b, 1), S = part(p, a, b, -1), name = (q: Ply | null, left: boolean): Ply[] => (q ? [o.tag ? { ...q, tag: o.tag(p.tag, left) } : q] : []); if (L.ply && S.ply && o.way && L.at.length > 1) { const f = { a: L.at[0], b: L.at[1], way: p.up ? o.way : o.way === "up" ? ("down" as const) : ("up" as const) }; creases.push(f); stood.push(f); } return [...name(L.ply, true), ...name(S.ply, false)]; }); return api; },
    /** Every fold in the finished model, marked on the open sheet's good side. Two layers that meet at a fold with the good sides together make a valley. */ folds(): Folds { const out: Folds = []; ply.forEach((p, i) => { for (let j = i + 1; j < ply.length; j++) if (ply[j].up !== p.up) for (const [a, b] of shared(p.was, ply[j].was)) out.push({ a, b, way: p.up ? "up" : "down" }); }); return tidy([...out, ...stood]); },
    /** The most any two neighbouring bits of paper have come apart, mm. Nought means nothing was torn or stretched. */ torn(): number { return uncut(ply.map((p) => ({ was: p.was, at: p.now.map(([x, y]): Vec => [x, y, 0]) })), 1).stretch; },
    /** Most layers anywhere. */ deep(): number { return Math.max(...ply.map((p) => { const c: V2 = [p.now.reduce((a, q) => a + q[0], 0) / p.now.length, p.now.reduce((a, q) => a + q[1], 0) / p.now.length]; return ply.filter((q) => inside(c, q.now)).length; })); },
  }; return api;
}
/** For a model lying folded on the table: how many layers are under each of its bits. A flap with nothing under it goes up against whatever's on top of it. */
export const layers = (ply: Ply[]): number[] => {
  const on = ply.map((p) => ply.map((q) => p !== q && overlap(p.now, q.now) > 0.3)), high: number[] = []; ply.forEach((_, i) => { high[i] = Math.max(-1, ...high.filter((_h, j) => on[i][j])) + 1; });
  for (let i = ply.length - 1; i >= 0; i--) if (!on[i].some((o, j) => o && j < i)) { const over = high.filter((_, j) => j > i && on[i][j]); if (over.length) high[i] = Math.max(high[i], Math.min(...over) - 1); } return high;
};
/** Stands a flat-folded model up. Each named part goes on its own plane, given in the flat model's x and y. Layers stack up only where they really lie on each other: `way` 1 stacks towards you, -1 away. `back` names the bits folded behind that part, which go down from whatever they lie against. */
export function stood(ply: Ply[], t: number, on: Record<string, { on: Lie; way: 1 | -1; back?: string }>): Solid[] {
  return Object.entries(on).flatMap(([tag, w]) => {
    const list = ply.filter((p) => p.tag === tag), high: number[] = [], under = (p: Ply) => list.flatMap((q, j) => (high[j] !== undefined && overlap(p.now, q.now) > 0.3 ? [high[j]] : [])); if (w.way < 0) list.reverse();
    list.forEach((p, i) => { high[i] = Math.max(-1, ...under(p)) + 1; }); if (w.back) for (const p of ply.filter((q) => q.tag === w.back).reverse()) { const at = under(p); high.push((at.length ? Math.min(...at) : 1) - 1); list.push(p); }
    return list.map((p, i) => leaf(grown(p.now, t / 2), t * 1.06, raise(w.on, w.way * (high[i] + 0.5) * t)));
  });
}
export const inside = (p: V2, l: V2[]) => { let odd = false; l.forEach((a, i) => { const b = l[(i + 1) % l.length]; if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd; }); return odd; };

/** These are on the shopping list by the sheet, so the parts cut from them aren't charged for again by weight. */
export const paid = (k: Thing, ...mats: Mat[]) => { (k.m.paid ??= []).push(...mats); };

// ---- corrugated board ----
/** As it's sold: mm thick, and how hard its edge can be pressed before it crumples, newtons a millimetre. That's what the number on the bottom of a box means: 32 ECT is 32 pounds an inch, 5.6 N/mm. */
export const BOARD = { 3: { name: "single-wall board, 3 mm", ect: 5.6, says: "ordinary box card, 3 mm. Easy to cut" }, 5: { name: "heavy single-wall board, 5 mm", ect: 7.7, says: "heavy box card, 5 mm" }, 7: { name: "double-wall board, 7 mm", ect: 8.4, says: "double-wall card, 7 mm, from big appliance boxes. The strongest" } } as const;
export type BoardId = keyof typeof BOARD;
/** The load that crumples a box or a ring of board standing on edge, newtons (McKee, 1963): 5.87 × edge strength × √(thickness × distance round it). */
export const crumples = (t: BoardId, round: number) => 5.87 * BOARD[t].ect * Math.sqrt(t * round);
/** Everything cut from board for one design: each piece goes on the drawing, on the cutting list and into the shopping. */
export function boards(k: Thing, t: number, o: { mat?: Mat; color?: string; sheet?: V2; name?: string } = {}) {
  const mat = o.mat ?? "cardboard", list: (Flat & { m2: number })[] = [], size = o.sheet ?? [1200, 800];
  const api = {
    t, /** One piece. Its drawing is its good side; `lie` says where that goes. */
    cut(type: string, name: string, line: V2[], lie: Lie, p: { holes?: V2[][]; color?: string; fix?: string; note?: string; folds?: Flat["folds"]; says?: string; more?: Bit[]; mirror?: boolean; t?: number } = {}) {
      const b = boxOf(line), T = p.t ?? t, had = list.find((f) => f.type === type); if (had) { had.n++; had.m2 += areaOf(line) / 1e6; } else list.push({ id: type, name, mat, n: 1, line, holes: p.holes, folds: p.folds, type, says: p.says, mirror: p.mirror, m2: areaOf(line) / 1e6 });
      k.made(k.root, type, name, leaf(line, T, lie, p.holes), mat, { color: p.color ?? o.color ?? STUFF[mat].color, size: `${R(b.wide)} × ${R(b.tall)} × ${T} mm`, ...(p.fix ? { fix: p.fix } : {}), ...(p.note ? { note: p.note } : {}), ...(p.more ? { more: p.more } : {}) }); return api;
    },
    /** Only on the cutting list: something rolled or folded, drawn some other way. */ also(f: Flat) { list.push({ ...f, m2: (areaOf(f.line) / 1e6) * f.n }); return api; },
    sheets: () => Math.max(1, Math.ceil((list.reduce((a, f) => a + f.m2, 0) * 1.3) / ((size[0] * size[1]) / 1e6))), m2: () => list.reduce((a, f) => a + f.m2, 0),
    done(price = 3, why = "or big boxes opened out, which cost nothing") { k.m.flats = [...(k.m.flats ?? []), ...list.map(({ m2: _, ...f }) => f)]; k.m.paper = "pattern"; k.extra(`${o.name ?? "Cardboard sheet"}, ${size[0].toLocaleString("en")} × ${size[1].toLocaleString("en")} × ${t} mm`, api.sheets(), price, why); paid(k, mat); return api; },
  }; return api;
}

// ---- notes ----
const NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"], SHARPS = NAMES.map((x, i) => (x[1] === "b" ? `${NAMES[i - 1]}#` : x));
/** Cycles a second of a note by its number: 60 is middle C, 69 is the A everyone tunes to, 440. Each step is a twelfth root of two. Major scales from D, E, G and A use sharps, minor ones from C, D and G flats. */
export const hz = (n: number) => 440 * 2 ** ((n - 69) / 12), noteName = (n: number, sharp = false) => `${(sharp ? SHARPS : NAMES)[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`, cents = (f: number, want: number) => 1200 * Math.log2(f / want), nearest = (f: number) => R(69 + 12 * Math.log2(f / 440));
export const SCALES = { five: [0, 2, 4, 7, 9], major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], all: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] };
/** This many notes of a scale, going up from one. */
export const scale = (from: number, kind: keyof typeof SCALES, n: number) => Array.from({ length: n }, (_, i) => { const s = SCALES[kind]; return from + 12 * Math.floor(i / s.length) + s[i % s.length]; });
/** Speed of sound in air at 20 °C, m/s, and air's weight, kg/m³. */
export const SOUND = 343.2, AIR = 1.204;
/** The table of notes and how far each is from true once its length is rounded to what you can mark. */
export function tuned(list: { note: number; f: number; long: string }[], o: { how: string; source: string; limits: string; most?: number; what?: string; sharp?: boolean }): Finding {
  const name = (n: number) => noteName(n, o.sharp), off = list.map((l) => cents(l.f, hz(l.note))), worst = off.reduce((a, x) => (Math.abs(x) > Math.abs(a) ? x : a), 0);
  return finding({ id: "tune", name: "In tune", value: Math.abs(worst), limit: o.most ?? 10, unit: "cents", better: "less", says: `The ${list.length === 1 ? `${o.what ?? "note"} is ${name(list[0].note)}` : `${list.length} ${o.what ?? "notes"} run from ${name(list[0].note)} to ${name(list.at(-1)!.note)}`}, and ${Math.abs(worst) < 0.5 ? "it's exactly right" : `${list.length === 1 ? "it's" : "the worst is"} ${Math.abs(worst) < 1.5 ? "a hundredth" : `${Math.abs(worst).toFixed(0)} hundredths`} of a semitone out. Most people can't hear 10`}.`, how: o.how, sums: list.map((l, i): [string, string] => [`${name(l.note)}, ${hz(l.note).toFixed(1)} Hz`, `${l.long}, ${off[i] >= 0 ? "+" : ""}${off[i].toFixed(0)} cents`]), source: o.source, limits: o.limits });
}

// ---- pictures to print, cut out or fold up ----
/** Lying on the table with its top away from you, so it reads the right way up. */
export const page = (at: Vec, turn = 0): Lie => { const a = (turn * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return { at, u: [s, c, 0], v: [-c, s, 0] }; };
export const raise = (l: Lie, up: number): Lie => ({ ...l, at: onto(l, [0, 0], up) });
export const moved = (l: V2[], x: number, y: number, k = 1): V2[] => l.map(([p, q]): V2 => [p * k + x, q * k + y]);
export const MOTIFS = { star: "a five-pointed star", heart: "a heart", leaf: "a leaf", moon: "a crescent moon", fish: "a fish", flower: "a flower", tree: "a fir tree", words: "words, whatever its label says" } as const;
export type Motif = keyof typeof MOTIFS;
/** A picture as separate shapes with no holes in them, so nothing drops out of a stencil: how much of it there is, how tall it is, its thinnest line, and the thinnest gap between two bits of it (0 when it's all one). */
export type Drawing = { shapes: V2[][]; mm2: number; tall: number; thin: number; bridge: number };
const TURN = Math.PI * 2, ring = (n: number, f: (a: number) => V2): V2[] => Array.from({ length: n }, (_, i) => f((i / n) * TURN));
/** One of them, this wide, with its middle at 0,0. */
export function picture(id: Motif, w: number, words = ""): Drawing {
  if (id === "words") { let h = w * 0.5, s = strokes(words || "Hello", h, 2); if (s.wide > w) { h *= w / s.wide; s = strokes(words || "Hello", h, 2); } const r = h * 0.08, bars = s.lines.flatMap((l) => l.slice(1).map((b, i) => [l[i], b] as const)); return { shapes: bars.map(([a, b]) => moved(slot(a, b, r), -s.wide / 2, -h / 2)), mm2: bars.reduce((m, [a, b]) => m + Math.hypot(b[0] - a[0], b[1] - a[1]) * 2 * r, 0), tall: h + 2 * r, thin: 2 * r, bridge: 2.4 * r }; }
  const [shapes, thin, bridge] = ((): [V2[][], number, number] => {
    if (id === "star") return [[ring(10, (a) => { const k = R((a / TURN) * 10) % 2 ? 0.21 : 0.525; return [-w * k * Math.sin(a), w * (k * Math.cos(a) - 0.05)]; })], w * 0.05, 0];
    if (id === "heart") return [[ring(44, (a): V2 => [(-w * 16 * Math.sin(a) ** 3) / 32, (w * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5)) / 32])], w * 0.1, 0];
    if (id === "tree") { const half: V2[] = [[0.07, -0.62], [0.07, -0.46], [0.5, -0.46], [0.24, -0.1], [0.37, -0.1], [0.15, 0.26], [0.26, 0.26]]; return [[moved([...half, [0, 0.66], ...half.slice().reverse().map(([x, y]): V2 => [-x, y])], 0, 0, w)], w * 0.14, 0]; }
    if (id === "moon") { const r = w * 0.5, a0 = 0.62, y = r * Math.sin(a0), x = r * Math.cos(a0), c = r * 0.36, q = Math.hypot(x - c, y), b0 = Math.atan2(y, x - c), out = Array.from({ length: 30 }, (_, i): V2 => { const a = a0 + ((TURN - 2 * a0) * i) / 29; return [r * Math.cos(a), r * Math.sin(a)]; }), back = Array.from({ length: 26 }, (_, i): V2 => { const a = -b0 - ((TURN - 2 * b0) * (i + 1)) / 27; return [c + q * Math.cos(a), q * Math.sin(a)]; }); return [[moved([...out, ...back], r * 0.12, 0)], w * 0.05, 0]; }
    if (id === "fish") return [[ring(30, (a): V2 => [w * (0.12 + 0.36 * Math.cos(a)), w * 0.21 * Math.sin(a) * (1 + 0.15 * Math.cos(a))]), [[-w * 0.27, 0], [-w * 0.5, w * 0.2], [-w * 0.43, 0], [-w * 0.5, -w * 0.2]]], w * 0.06, w * 0.03];
    if (id === "flower") return [[...[0, 1, 2, 3, 4].map((i) => { const b = Math.PI / 2 + (i * TURN) / 5; return ring(18, (a): V2 => { const r = w * (0.31 + 0.17 * Math.cos(a)), y = w * 0.13 * Math.sin(a) * (1 + 0.35 * Math.cos(a)); return [r * Math.cos(b) - y * Math.sin(b), r * Math.sin(b) + y * Math.cos(b)]; }); }), ring(18, (a): V2 => [w * 0.1 * Math.cos(a), w * 0.1 * Math.sin(a)])], w * 0.1, w * 0.04];
    /* A leaf in two halves with the rib left between them. */ const half = (s: 1 | -1): V2[] => [...Array.from({ length: 13 }, (_, i): V2 => { const f = i / 12; return [s * w * (0.018 + 0.3 * Math.sin(Math.PI * f ** 0.8)), w * (f - 0.44)]; }), [s * w * 0.012, w * 0.56], [s * w * 0.018, -w * 0.44]]; return [[half(1), half(-1), [[-w * 0.022, -w * 0.62], [w * 0.022, -w * 0.62], [w * 0.016, -w * 0.47], [-w * 0.016, -w * 0.47]]], w * 0.032, w * 0.03];
  })(), ys = shapes.flat().map((p) => p[1]); return { shapes, mm2: shapes.reduce((a, l) => a + areaOf(l), 0), tall: Math.max(...ys) - Math.min(...ys), thin, bridge };
}
/** Sheets of a size shops sell that something this big fits on, long side up. */
export const standard = (w: number, h: number, edge = 0): { id: SheetId | null; w: number; h: number } => { const id = sheetFor(w, h, edge); return id ? { id, w: SHEETS[id][0], h: SHEETS[id][1] } : { id, w: w + 2 * edge, h: h + 2 * edge }; };

// ---- things people own that these go on ----
/** Something drawn in its own frame (x across, y up, z towards you), put where a Lie says. */
export const laid = (s: Solid, l: Lie): Solid => put(s, l.at, turnOf(l.u, l.v));
/** An ordinary phone. Its main lens is `eye` from the middle of its back, sees a picture 36 wide at 26 away, and focuses no nearer than about `near`. Usual sizes, from general knowledge. */
export const PHONE = { w: 74, h: 154, t: 8.5, kg: 0.2, eye: [-20, 60] as V2, sees: 36 / 26, near: 100 };
/** Somebody's phone. The Lie is the middle of its back: v points to its top, and u × v is the way its lens looks. */
export function phone(k: Thing, l: Lie, shows: Bit[] = [], name = "Your phone") {
  const { w, h, t, eye } = PHONE, on = (s: Solid) => laid(s, l); return k.made(k.root, "phone", name, on(plate(rect(w, h, 10), t, [], [0, 0, -t])), "al", { own: true, kg: PHONE.kg, color: "#3a3d40", size: `${w} × ${h} × ${t} mm`, more: [{ s: on(plate(rect(w - 5, h - 5, 8), 0.4, [], [0, 0, -t - 0.3])), c: "#15171a", shine: "glass" }, { s: on(plate(rect(31, 33, 8), 1.8, [], [eye[0] + 4, eye[1] - 6, 0])), c: "#2b2e31" }, ...([[0, 0, 6.4], [0, -13.5, 5.4], [12, -6.5, 4]] as const).flatMap(([x, y, r]): Bit[] => [{ s: on(rod(r, 1, "z", [eye[0] + x, eye[1] + y, 2])), c: "#0f1113" }, { s: on(rod(r * 0.5, 1.2, "z", [eye[0] + x, eye[1] + y, 2.1])), c: "#3c5a78", shine: "glass" }]), ...shows.map((b) => ({ ...b, s: on(b.s) }))] });
}
/** Somebody's camera, drawn from the middle of its lens mount: v is up and u × v is the way it looks. Its lens is `r` round and `long` long. */
export function camera(k: Thing, l: Lie, r = 34, long = 48, o: { flash?: boolean } = {}) {
  const on = (s: Solid) => laid(s, l), dark = "#2b2c2e", mid = "#43464a", head: Vec = [0, 134, -20]; return k.made(k.root, "camera", o.flash ? "Your camera and its flash" : "Your camera", on(plate(rect(134, 80, 11), 46, [], [0, 0, -46])), "al", { own: true, kg: o.flash ? 1.1 : 0.75, color: dark, size: "yours", more: [{ s: on(join(plate(rect(30, 76, 11), 18, [], [-52, -1, -4]), plate(rect(50, 26, 8), 36, [], [0, 43, -38]))), c: mid }, { s: on(rod(7, 4, "y", [-50, 42, -4])), c: "#b9bdc0", shine: "metal" }, { s: on(rod(9, 7, "y", [40, 43, -22])), c: mid }, { s: on(join(rod(r, long, "z", [0, 0, long / 2]))), c: "#1f2022" }, { s: on(join(tube(r + 0.8, r - 1, long * 0.32, "z", [0, 0, long * 0.42]))), c: mid }, { s: on(rod(r * 0.8, 0.8, "z", [0, 0, long + 0.1])), c: "#0d0f12" }, { s: on(rod(r * 0.52, 0.8, "z", [0, 0, long + 0.5])), c: "#41658c", shine: "glass" }, ...(o.flash ? [{ s: on(join(box(24, 12, 24, [0, 62, -20], 2), box(62, 44, 42, [0, 88, -20], 5), box(76, 50, 88, head, 6))), c: dark }, { s: on(box(68, 42, 1.4, [0, head[1], head[2] + 44.2])), c: "#e9eef0" }] : [])] });
}
/** Where the flash's head is on that camera: its middle, and its size across, up and along. */
export const FLASH = { at: [0, 134, -20] as Vec, size: [76, 50, 88] as Vec, front: 24 };
