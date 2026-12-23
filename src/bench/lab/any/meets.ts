// Where the parts of anything meet: which two, where, how big that place is, which way it faces, and what holds them together there. Every other sum in this folder starts from this, so none of them has to be told how a thing goes together.
import type { Kernel, Shape } from "../../geometry";
import type { Built, Item, Link } from "../../machine/model";
import { add, cross, dot, euler, flip, len, mul, sub, times, turned, unit, type Mat, type Vec } from "../../sim/engine";
import { bodies, gap, type Body } from "../clash";
import { apart, buried, treeOf, type Tree } from "../touch";
import { firm, read, type Hold } from "./words";

/** Two parts this close, in mm, lie against each other: glue, paint and a free fit all take up some room. And how far one may be drawn into the other before it's more than a tight fit. */
export const CLOSE = 0.6, INTO = 1;
/** Foam tape, hook-and-loop and a thick bead of glue reach this far, mm. */
export const REACH = 3.2;
/** One flat place where two parts lie against each other, in mm, where the thing stands. */
export type Spot = { at: Vec; /** Which way the first part faces there. */ n: Vec; area: number; /** Two directions in it, and how far it reaches along each. */ u: Vec; v: Vec; hu: number; hv: number };
/** One screw, bolt, nail or dowel: which item it's part of, its middle, which way it points, and its size. */
export type Pin = { item: number; at: Vec; u: Vec; d: number; long: number; parts: number[] };
export type Meet = { a: number; c: number; gap: number; area: number; at: Vec; spots: Spot[]; pins: Pin[]; /** What holds them, and whose words say so. Nothing if nobody says. */ hold: Hold | null; by: number; /** They're on two sides of a joint. */ joint?: { link: number; kind: "hinge" | "slide" | "turn"; at: Vec; u: Vec; /** Which of the two moves. */ moves: number }; /** Drawn into one another, so where they meet is a guess. */ sunk?: true };
export type Web = { b: Built; meets: Meet[]; /** Every place one part meets another. */ of: Meet[][]; bodies: (Body | null)[]; /** Parts that only hold others together. */ pins: Set<number>; /** Which rigid lump each link belongs to. */ lump: number[] };

const FIXING = /\b(screw|bolt|nut|washer|nail|rivet|pin|dowel|insert|stud|brad|staple)s?\b/i;
/** Is it only there to hold two others together? */
export const isPin = (i: Item, kg: number) => !!i.through || (i.how === "buy" && kg < 0.4 && FIXING.test(i.name) && !/\b(holder|driver|box|rolling|bowling|clothes|safety|badge|wing nut)\b/i.test(i.name));
/** The rigid lump each link is part of: links with a fixed joint between them move as one. */
export const lumpsOf = (links: Link[]) => links.map((_, i) => { let k = i; while (links[k].joint === "fixed" && links[k].parent >= 0 && !links[k].loose) k = links[k].parent; return k; });

/** A shape's separate pieces, each as a shape of its own. */
function pieces(s: Shape): Shape[] {
  const P = s.positions, T = s.triangles, up = new Int32Array(P.length / 3); for (let i = 0; i < up.length; i++) up[i] = i; const top = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < T.length; i += 3) { const a = top(T[i]); up[top(T[i + 1])] = a; up[top(T[i + 2])] = top(a); }
  const by = new Map<number, number[]>(); for (let i = 0; i < T.length; i += 3) { const k = top(T[i]), l = by.get(k); if (l) l.push(T[i], T[i + 1], T[i + 2]); else by.set(k, [T[i], T[i + 1], T[i + 2]]); } if (by.size < 2) return [s];
  return [...by.values()].map((l) => { const to = new Map<number, number>(), pos: number[] = [], tri = l.map((v) => { let n = to.get(v); if (n === undefined) { to.set(v, (n = pos.length / 3)); pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } return n; }); return { positions: Float32Array.from(pos), triangles: Uint32Array.from(tri) } as Shape; });
}
/** The longest way through a cloud of points, by turning a guess again and again. */
function along(p: ArrayLike<number>): { at: Vec; u: Vec; long: number; d: number } {
  const n = p.length / 3, m: Vec = [0, 0, 0]; let lo: Vec = [1e9, 1e9, 1e9], hi: Vec = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i += 3) { const q: Vec = [p[i], p[i + 1], p[i + 2]]; lo = lo.map((v, k) => Math.min(v, q[k])) as Vec; hi = hi.map((v, k) => Math.max(v, q[k])) as Vec; } for (let k = 0; k < 3; k++) m[k] = (lo[k] + hi[k]) / 2;
  const c = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < p.length; i += 3) { const x = p[i] - m[0], y = p[i + 1] - m[1], z = p[i + 2] - m[2]; c[0] += x * x; c[1] += y * y; c[2] += z * z; c[3] += x * y; c[4] += x * z; c[5] += y * z; } let u: Vec = unit([c[0] + 1e-9, c[1] * 0.99 + 1e-9, c[2] * 0.98 + 1e-9]); for (let k = 0; k < 40; k++) u = unit([c[0] * u[0] + c[3] * u[1] + c[4] * u[2], c[3] * u[0] + c[1] * u[1] + c[5] * u[2], c[4] * u[0] + c[5] * u[1] + c[2] * u[2]]);
  let a = Infinity, z = -Infinity; const off: number[] = []; for (let i = 0; i < n; i++) { const d: Vec = [p[i * 3] - m[0], p[i * 3 + 1] - m[1], p[i * 3 + 2] - m[2]], s = dot(d, u); a = Math.min(a, s); z = Math.max(z, s); off.push(len(sub(d, mul(u, s)))); } off.sort((x, y) => x - y); return { at: add(m, mul(u, (a + z) / 2)), u, long: z - a, d: 2 * (off[off.length >> 1] || 0.5) };
}

/** A tally of one flat place: how much of it, its middle, and how it's spread. */
type Lot = { area: number; sum: Vec; n: Vec; first: Vec; pts: number[] };
const poly = new Float64Array(3 * 16), next = new Float64Array(3 * 16);
/** Every place two parts lie face to face, in the second part's own measurements. */
function faces(A: Tree, C: Tree, R: Mat, t: Vec, lots: Lot[], close: number) {
  const S = new Float64Array(18), stack = [0, 0], a = A.box, c = C.box, Q = R.map(Math.abs) as Mat, far = Math.max(close, INTO);
  while (stack.length) {
    const j = stack.pop()!, i = stack.pop()!, x = R[0] * a[i * 6] + R[1] * a[i * 6 + 1] + R[2] * a[i * 6 + 2] + t[0] - c[j * 6], y = R[3] * a[i * 6] + R[4] * a[i * 6 + 1] + R[5] * a[i * 6 + 2] + t[1] - c[j * 6 + 1], z = R[6] * a[i * 6] + R[7] * a[i * 6 + 1] + R[8] * a[i * 6 + 2] + t[2] - c[j * 6 + 2], h = [a[i * 6 + 3], a[i * 6 + 4], a[i * 6 + 5]];
    if (Math.abs(x) > c[j * 6 + 3] + Q[0] * h[0] + Q[1] * h[1] + Q[2] * h[2] + far || Math.abs(y) > c[j * 6 + 4] + Q[3] * h[0] + Q[4] * h[1] + Q[5] * h[2] + far || Math.abs(z) > c[j * 6 + 5] + Q[6] * h[0] + Q[7] * h[1] + Q[8] * h[2] + far) continue;
    if (!A.num[i] || !C.num[j]) { if (C.num[j] || (!A.num[i] && A.ball[i] > C.ball[j])) stack.push(A.kid[i], j, A.kid[i] + 1, j); else stack.push(i, C.kid[j], i, C.kid[j] + 1); continue; }
    for (let p = A.kid[i]; p < A.kid[i] + A.num[i]; p++) {
      const f = p * 4, nx = R[0] * A.flat[f] + R[1] * A.flat[f + 1] + R[2] * A.flat[f + 2], ny = R[3] * A.flat[f] + R[4] * A.flat[f + 1] + R[5] * A.flat[f + 2], nz = R[6] * A.flat[f] + R[7] * A.flat[f + 1] + R[8] * A.flat[f + 2]; if (!nx && !ny && !nz) continue; let have = false;
      for (let q = C.kid[j]; q < C.kid[j] + C.num[j]; q++) {
        const g = q * 4, mx = C.flat[g], my = C.flat[g + 1], mz = C.flat[g + 2]; if (nx * mx + ny * my + nz * mz > -0.9) continue;
        if (!have) { have = true; for (let v = 0; v < 3; v++) { const o = p * 9 + v * 3, X = A.tri[o], Y = A.tri[o + 1], Z = A.tri[o + 2]; S[v * 3] = R[0] * X + R[1] * Y + R[2] * Z + t[0]; S[v * 3 + 1] = R[3] * X + R[4] * Y + R[5] * Z + t[1]; S[v * 3 + 2] = R[6] * X + R[7] * Y + R[8] * Z + t[2]; } }
        // Cut the first triangle down to what's right over the second.
        let n = 3; for (let v = 0; v < 9; v++) poly[v] = S[v]; for (let e = 0; e < 3 && n > 2; e++) { const o = q * 9 + e * 3, w = q * 9 + ((e + 1) % 3) * 3, ex = C.tri[w] - C.tri[o], ey = C.tri[w + 1] - C.tri[o + 1], ez = C.tri[w + 2] - C.tri[o + 2], sx = my * ez - mz * ey, sy = mz * ex - mx * ez, sz = mx * ey - my * ex, k = sx * C.tri[o] + sy * C.tri[o + 1] + sz * C.tri[o + 2]; let out = 0;
          for (let v = 0; v < n; v++) { const p0 = v * 3, p1 = ((v + 1) % n) * 3, d0 = sx * poly[p0] + sy * poly[p0 + 1] + sz * poly[p0 + 2] - k, d1 = sx * poly[p1] + sy * poly[p1 + 1] + sz * poly[p1 + 2] - k; if (d0 >= 0) { next[out * 3] = poly[p0]; next[out * 3 + 1] = poly[p0 + 1]; next[out * 3 + 2] = poly[p0 + 2]; out++; } if ((d0 > 0 && d1 < 0) || (d0 < 0 && d1 > 0)) { const s = d0 / (d0 - d1); for (let b = 0; b < 3; b++) next[out * 3 + b] = poly[p0 + b] + s * (poly[p1 + b] - poly[p0 + b]); out++; } }
          n = out; for (let v = 0; v < n * 3; v++) poly[v] = next[v]; }
        if (n < 3) continue; let ax = 0, ay = 0, az = 0, mxs = 0, mys = 0, mzs = 0; for (let v = 0; v < n; v++) { mxs += poly[v * 3]; mys += poly[v * 3 + 1]; mzs += poly[v * 3 + 2]; if (v > 1) { const ux = poly[v * 3 - 3] - poly[0], uy = poly[v * 3 - 2] - poly[1], uz = poly[v * 3 - 1] - poly[2], vx = poly[v * 3] - poly[0], vy = poly[v * 3 + 1] - poly[1], vz = poly[v * 3 + 2] - poly[2]; ax += uy * vz - uz * vy; ay += uz * vx - ux * vz; az += ux * vy - uy * vx; } }
        const at: Vec = [mxs / n, mys / n, mzs / n], off = at[0] * mx + at[1] * my + at[2] * mz - C.flat[g + 3], area = Math.abs(ax * mx + ay * my + az * mz) / 2; if (off > close || off < -INTO || area < 1e-4) continue;
        let lot = lots.find((l) => l.n[0] * mx + l.n[1] * my + l.n[2] * mz > 0.9 && Math.abs((at[0] - l.first[0]) * l.n[0] + (at[1] - l.first[1]) * l.n[1] + (at[2] - l.first[2]) * l.n[2]) < 1.5 + close); if (!lot) lots.push((lot = { area: 0, sum: [0, 0, 0], n: [mx, my, mz], first: at, pts: [] })); lot.area += area; for (let b = 0; b < 3; b++) lot.sum[b] += at[b] * area; for (let v = 0; v < n * 3; v++) lot.pts.push(poly[v]);
      }
    }
  }
}
/** The tightest box round a flat place, going by either part's own directions. */
function boxed(l: Lot, ways: Vec[]): { u: Vec; v: Vec; hu: number; hv: number; at: Vec } {
  const mid = mul(l.sum, 1 / l.area); let best: ReturnType<typeof boxed> | undefined; for (const w of ways) { const u = unit(sub(w, mul(l.n, dot(w, l.n)))); if (len(u) < 0.5 || len(sub(w, mul(l.n, dot(w, l.n)))) < 0.5) continue; const v = cross(l.n, u); let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; for (let i = 0; i < l.pts.length; i += 3) { const x = l.pts[i] * u[0] + l.pts[i + 1] * u[1] + l.pts[i + 2] * u[2], y = l.pts[i] * v[0] + l.pts[i + 1] * v[1] + l.pts[i + 2] * v[2]; if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; }
    const one = { u, v, hu: (b - a) / 2, hv: (d - c) / 2, at: add(add(mul(u, (a + b) / 2), mul(v, (c + d) / 2)), mul(l.n, dot(mid, l.n))) }; if (!best || one.hu * one.hv < best.hu * best.hv - 1e-6) best = one; } return best ?? { u: [1, 0, 0], v: [0, 1, 0], hu: 1, hv: 1, at: mid };
}
/** Where two parts lie against each other, or face each other no further than `close` mm apart. Places too small to matter next to the biggest one are left out. */
export function spots(A: Body, C: Body, close = CLOSE): Spot[] {
  const back = flip(C.R), R = times(back, A.R), t = turned(back, sub(A.t, C.t)), lots: Lot[] = []; for (const a of A.trees) for (const c of C.trees) faces(a, c, R, t, lots, close); if (!lots.length) return []; const most = Math.max(...lots.map((l) => l.area)), ways: Vec[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [R[0], R[3], R[6]], [R[1], R[4], R[7]], [R[2], R[5], R[8]]];
  return lots.filter((l) => l.area > most * 0.02 && l.area > 0.05).sort((x, y) => y.area - x.area).slice(0, 12).map((l) => { const q = boxed(l, ways), put = (v: Vec) => add(turned(C.R, v), C.t); return { at: put(mul(l.sum, 1 / l.area)), n: mul(turned(C.R, l.n), -1), area: l.area, u: turned(C.R, q.u), v: turned(C.R, q.v), hu: q.hu, hv: q.hv }; });
}

/** Finds every place two parts of a finished thing meet, and what holds them there. `bin` gets whatever has to be thrown away afterwards. */
export function web(kernel: Kernel, b: Built, bin: { delete(): void }[] = []): Web {
  const { items, links } = b.m, all = bodies(kernel, b, bin, { at: b.rest, every: true }), pins = new Set(items.flatMap((x, n) => (all[n] && isPin(x, b.bulk[n].kg) ? [n] : []))), lump = lumpsOf(links), out: Meet[] = [], of: Meet[][] = items.map(() => []), key = (a: number, c: number) => (a < c ? a * items.length + c : c * items.length + a), had = new Map<number, Meet>(), rest = b.rest;
  /** The joint between two rigid lumps, if there's one. */
  const between = (a: number, c: number): Meet["joint"] => { const p = lump[items[a].link], q = lump[items[c].link], up = (l: number) => (links[l].parent < 0 ? -1 : lump[links[l].parent]), l = up(p) === q ? p : up(q) === p ? q : -1; if (l < 0 || links[l].loose || (links[l].joint !== "hinge" && links[l].joint !== "slide")) return undefined; const kind = links[l].joint === "slide" ? "slide" as const : links[l].hi - links[l].lo > 7 ? "turn" as const : "hinge" as const; return { link: l, kind, at: rest[l].at, u: unit(turned(rest[l].turn, links[l].axis)), moves: l === p ? a : c }; };
  /* The boards of one box go together as one piece. */ const same = (a: number, c: number) => !!items[a].piece && items[a].piece === items[c].piece && items[a].type !== items[c].type && items[a].link === items[c].link;
  const words = (a: number, c: number): { hold: Hold | null; by: number } => { const [first, last] = a < c ? [a, c] : [c, a]; if (same(a, c)) return { hold: { said: "made as one piece", stuck: /^(pine|softwood|cedar|ply|mdf|oak|walnut|balsa|bamboo|card|cardboard|paper|mache)$/.test(String(items[a].mat)) ? "pva" : "epoxy" }, by: last }; const on = (i: number) => { const v = (items[i] as Item & { on?: string | string[] }).on; return v === undefined ? null : Array.isArray(v) ? v : [v]; };
    // Somebody who says what it's on is joined to that, and only touches the rest.
    const ol = on(last), of_ = on(first); if (ol || of_) { if (ol?.includes(items[first].key)) return { hold: read(items[last].fix), by: last }; if (of_?.includes(items[last].key)) return { hold: read(items[first].fix), by: first }; return { hold: { said: "", rests: true }, by: last }; }
    const l = read(items[last].fix); return l ? { hold: l, by: last } : { hold: read(items[first].fix), by: first }; };
  const put = (m: Meet) => { out.push(m); had.set(key(m.a, m.c), m); of[m.a].push(m); of[m.c].push(m); return m; };
  const meet = (a: number, c: number, o: Pick<Meet, "gap" | "area" | "at" | "spots"> & { sunk?: true }): Meet => { const joint = between(a, c), apart_ = lump[items[a].link] !== lump[items[c].link]; return put({ a, c, pins: [], ...(joint ? { hold: { said: items[joint.moves].fix ?? "", moves: joint.kind }, by: joint.moves, joint } : apart_ ? { hold: { said: "", rests: true as const }, by: Math.max(a, c) } : words(a, c)), ...o }); };
  for (let a = 0; a < items.length; a++) for (let c = a + 1; c < items.length; c++) {
    const A = all[a], C = all[c]; if (!A || !C || pins.has(a) || pins.has(c)) continue; const d = sub(A.mid, C.mid), r = A.r + C.r + CLOSE; if (dot(d, d) > r * r) continue; const list = spots(A, C), area = list.reduce((s, x) => s + x.area, 0); if (area > 1) { meet(a, c, { gap: 0, area, at: mul(list.reduce((s, x) => add(s, mul(x.at, x.area)), [0, 0, 0] as Vec), 1 / area), spots: list }); continue; }
    const g = gap(A, C, CLOSE, 0); if (g > CLOSE) continue;
    // Nothing lies flat against anything, so one is drawn into the other, or they meet at a corner.
    const small = A.r < C.r ? A : C, big = small === A ? C : A, own = small.cut(), near = big.by(small.mid, small.r); let both: any; try { both = own && near ? own.intersect(near) : null; } catch { both = null; } if (both) bin.push(both);
    if (both && !both.isEmpty() && both.volume() > 0.05) { const p = both.boundingBox(), lo = p.min as Vec, hi = p.max as Vec, s = sub(hi as Vec, lo as Vec), k = s.indexOf(Math.min(...s)), [i, j] = [0, 1, 2].filter((x) => x !== k), e = (x: number): Vec => [x === 0 ? 1 : 0, x === 1 ? 1 : 0, x === 2 ? 1 : 0], area = Math.max(1, both.surfaceArea() / 2), at = mul(add(lo, hi), 0.5) as Vec; meet(a, c, { gap: 0, area, at, spots: [{ at, n: mul(e(k), Math.sign(dot(e(k), sub(C.mid, A.mid))) || 1), area, u: e(i), v: e(j), hu: s[i] / 2, hv: s[j] / 2 }], sunk: true }); }
    else { const n = unit(sub(C.mid, A.mid)), at = add(small.mid, mul(small === A ? n : mul(n, -1), Math.min(small.r, small.thin / 2))), u = unit(Math.abs(n[2]) < 0.9 ? cross(n, [0, 0, 1]) : cross(n, [1, 0, 0])); meet(a, c, { gap: g, area: 1, at, spots: [{ at, n, area: 1, u, v: cross(n, u), hu: 0.5, hv: 0.5 }] }); }
  }
  // Somebody who says it's glued or taped, but is drawn a little way off: that's the thickness of the tape.
  for (let i = 0; i < items.length; i++) { const A = all[i]; if (!A || pins.has(i)) continue; const own = read(items[i].fix); if (!own || !firm(own) || own.moves || of[i].some((m) => m.hold && firm(m.hold))) continue; let best: { c: number; list: Spot[]; area: number } | undefined; for (let c = 0; c < items.length; c++) { const C = all[c]; if (!C || c === i || pins.has(c) || lump[items[c].link] !== lump[items[i].link] || had.has(key(i, c))) continue; const d = sub(A.mid, C.mid), r = A.r + C.r + REACH; if (dot(d, d) > r * r) continue; const list = i < c ? spots(A, C, REACH) : spots(C, A, REACH), area = list.reduce((s, x) => s + x.area, 0); if (area > (best?.area ?? 1)) best = { c, list, area }; }
    if (best) { const [a, c] = i < best.c ? [i, best.c] : [best.c, i], m = meet(a, c, { gap: REACH, area: best.area, at: mul(best.list.reduce((s, x) => add(s, mul(x.at, x.area)), [0, 0, 0] as Vec), 1 / best.area), spots: best.list }); m.hold = own; m.by = i; } }
  for (const s of pins) {
    const it = items[s], B = all[s]!, l = b.rest[it.link], R = times(l.turn, euler(it.turn)), t = add(l.at, turned(l.turn, it.at)), near = (it.through?.filter((x) => !pins.has(x)) ?? items.flatMap((_, x) => { const C = all[x]; if (!C || pins.has(x)) return []; const d = sub(B.mid, C.mid), r = B.r + C.r + CLOSE; return dot(d, d) > r * r ? [] : [x]; })), said = `${it.size ?? ""} ${it.name}`.match(/\bM(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*×/);
    const bits = b.shapes[s].flatMap(pieces).map((p) => ({ p, ...along(p.positions) })), most = Math.max(...bits.map((x) => x.long)); for (const x of bits) { if (x.long < most * 0.5) continue; const tree = [treeOf(x.p)], at = add(turned(R, x.at), t), parts = near.filter((n) => { const C = all[n]!, back = flip(C.R), r = times(back, R), T = turned(back, sub(t, C.t)); return apart(tree, C.trees, r, T, CLOSE, CLOSE) < Infinity || buried(tree, C.trees, r, T); });
      if (parts.length < 1) continue; const u = turned(R, x.u), pin: Pin = { item: s, at, u, d: said ? Number(said[1] ?? said[2]) : Math.min(x.d, 12), long: x.long, parts }, order = [...parts].sort((p, q) => dot(sub(all[p]!.mid, at), u) - dot(sub(all[q]!.mid, at), u)); let joined = false; for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) { const m = had.get(key(parts[i], parts[j])); if (m) { m.pins.push(pin); joined = true; } }
      if (!joined) for (let i = 1; i < order.length; i++) { const [p, q] = order[i - 1] < order[i] ? [order[i - 1], order[i]] : [order[i], order[i - 1]], v = unit(Math.abs(u[2]) < 0.9 ? cross(u, [0, 0, 1]) : cross(u, [1, 0, 0])); meet(p, q, { gap: 0, area: 0, at, spots: [{ at, n: dot(u, sub(all[q]!.mid, all[p]!.mid)) < 0 ? mul(u, -1) : u, area: 0, u: v, v: cross(u, v), hu: pin.d, hv: pin.d }] }).pins.push(pin); } }
  }
  // Screws that are really there say more than words do.
  for (const m of out) if (m.pins.length && !m.joint) { const p = m.pins[0], hold = m.hold && !m.hold.rests ? m.hold : { said: m.hold?.said || items[p.item].name }; delete (hold as Hold).rests; m.hold = { ...hold, pins: { n: m.pins.length, d: p.d, long: p.long, each: true, kind: hold.pins?.kind ?? (/bolt|nut|\bM\d/i.test(`${items[p.item].name} ${items[p.item].size ?? ""}`) ? "bolt" : /nail|pin\b|brad/i.test(items[p.item].name) ? "nail" : /rivet/i.test(items[p.item].name) ? "rivet" : /dowel/i.test(items[p.item].name) ? "dowel" : "screw") } }; }
  return { b, meets: out, of, bodies: all, pins, lump };
}
/** Which way is out of a part at a place it meets another. */
export const outOf = (m: Meet, s: Spot, part: number): Vec => (m.a === part ? s.n : mul(s.n, -1));
export const other = (m: Meet, part: number) => (m.a === part ? m.c : m.a);
