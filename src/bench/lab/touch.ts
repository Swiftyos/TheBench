// How close two shapes are. Cutting one solid with another is what takes the time, so a tree of boxes over each shape's triangles first finds out whether they touch at all. Only pairs that do go on to be cut.
import type { Shape } from "../geometry";
import type { Mat, Vec } from "../sim/engine";

/** One shape's triangles sorted into a tree of boxes, each split in two until only a few are left. */
export type Tree = { of: Shape; /** Nine numbers a triangle, in the shape's own measurements. */ tri: Float64Array; /** Four a triangle: which way it faces, and how far out its plane is. */ flat: Float64Array; /** Six a box: its middle, then half its size. */ box: Float64Array; /** The ball round each box. */ ball: Float64Array; /** Which box its two halves start at, or for an end box the first of its triangles. */ kid: Int32Array; /** How many triangles an end box has. 0 means it's split. */ num: Int32Array; /** A point on each separate piece of the shape. */ seeds: Vec[] };
const had = new WeakMap<Shape, Tree>(), LEAF = 4;

/** Works out a shape's tree. The same shape is only ever done once. */
export function treeOf(s: Shape): Tree {
  const was = had.get(s); if (was) return was; const P = s.positions, T = s.triangles, n = T.length / 3, mid = new Float64Array(n * 3), order = new Uint32Array(n);
  for (let i = 0; i < n; i++) { order[i] = i; for (let k = 0; k < 3; k++) mid[i * 3 + k] = (P[T[i * 3] * 3 + k] + P[T[i * 3 + 1] * 3 + k] + P[T[i * 3 + 2] * 3 + k]) / 3; }
  const box = new Float64Array(Math.max(1, 2 * n) * 6), kid = new Int32Array(Math.max(1, 2 * n)), num = new Int32Array(Math.max(1, 2 * n)), todo = [0, 0, n]; let used = 1;
  while (todo.length) {
    const count = todo.pop()!, from = todo.pop()!, at = todo.pop()!, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], a = [Infinity, Infinity, Infinity], z = [-Infinity, -Infinity, -Infinity];
    for (let i = from; i < from + count; i++) { const f = order[i]; for (let k = 0; k < 3; k++) { for (let v = 0; v < 3; v++) { const x = P[T[f * 3 + v] * 3 + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; } const m = mid[f * 3 + k]; if (m < a[k]) a[k] = m; if (m > z[k]) z[k] = m; } }
    for (let k = 0; k < 3; k++) { box[at * 6 + k] = (lo[k] + hi[k]) / 2; box[at * 6 + 3 + k] = (hi[k] - lo[k]) / 2; }
    if (count <= LEAF) { kid[at] = from; num[at] = count; continue; }
    const wide = [0, 1, 2].map((k) => z[k] - a[k]), k = wide[0] >= wide[1] && wide[0] >= wide[2] ? 0 : wide[1] >= wide[2] ? 1 : 2, cut = (a[k] + z[k]) / 2; let i = from, j = from + count - 1;
    while (i <= j) { if (mid[order[i] * 3 + k] < cut) i++; else { const w = order[i]; order[i] = order[j]; order[j] = w; j--; } } let left = i - from; if (!left || left === count) left = count >> 1;
    kid[at] = used; todo.push(used, from, left, used + 1, from + left, count - left); used += 2;
  }
  const tri = new Float64Array(n * 9); for (let i = 0; i < n; i++) for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) tri[i * 9 + v * 3 + k] = P[T[order[i] * 3 + v] * 3 + k];
  const flat = new Float64Array(n * 4); for (let i = 0; i < n; i++) { normal(tri, i * 9); const l = Math.hypot(N[0], N[1], N[2]); if (l > 1e-12) { for (let k = 0; k < 3; k++) flat[i * 4 + k] = N[k] / l; flat[i * 4 + 3] = flat[i * 4] * tri[i * 9] + flat[i * 4 + 1] * tri[i * 9 + 1] + flat[i * 4 + 2] * tri[i * 9 + 2]; } }
  // Triangles that share a corner are one piece. Its biggest triangle's middle stands for it.
  const up = new Int32Array(P.length / 3); for (let i = 0; i < up.length; i++) up[i] = i; const top = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < n; i++) { const a = top(T[i * 3]); up[top(T[i * 3 + 1])] = a; up[top(T[i * 3 + 2])] = top(a); }
  const most = new Float64Array(up.length), which = new Int32Array(up.length).fill(-1); for (let i = 0; i < n; i++) { const a = T[i * 3] * 3, b = T[i * 3 + 1] * 3, c = T[i * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, area = x * x + y * y + z * z, g = top(T[i * 3]); if (which[g] < 0 || area > most[g]) { most[g] = area; which[g] = i; } }
  const ball = new Float64Array(used); for (let i = 0; i < used; i++) ball[i] = Math.sqrt(box[i * 6 + 3] ** 2 + box[i * 6 + 4] ** 2 + box[i * 6 + 5] ** 2);
  const out: Tree = { of: s, tri, flat, box: box.slice(0, used * 6), ball, kid: kid.slice(0, used), num: num.slice(0, used), seeds: [...which].filter((i) => i >= 0).map((i) => [mid[i * 3], mid[i * 3 + 1], mid[i * 3 + 2]]) }; had.set(s, out); return out;
}

/** Squared gap between two straight edges, one from each triangle. */
function edges(p: Float64Array, a: number, b: number, q: Float64Array, c: number, d: number): number {
  const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = q[d] - q[c], vy = q[d + 1] - q[c + 1], vz = q[d + 2] - q[c + 2], wx = p[a] - q[c], wy = p[a + 1] - q[c + 1], wz = p[a + 2] - q[c + 2], A = ux * ux + uy * uy + uz * uz, B = ux * vx + uy * vy + uz * vz, C = vx * vx + vy * vy + vz * vz, D = ux * wx + uy * wy + uz * wz, E = vx * wx + vy * wy + vz * wz, k = A * C - B * B;
  let s = k > 1e-12 * A * C ? (B * E - C * D) / k : 0; s = s < 0 ? 0 : s > 1 ? 1 : s; let t = C > 0 ? (B * s + E) / C : 0; if (t < 0) { t = 0; s = A > 0 ? -D / A : 0; } else if (t > 1) { t = 1; s = A > 0 ? (B - D) / A : 0; } s = s < 0 ? 0 : s > 1 ? 1 : s;
  const x = wx + s * ux - t * vx, y = wy + s * uy - t * vy, z = wz + s * uz - t * vz; return x * x + y * y + z * z;
}
const N = new Float64Array(3);
function normal(p: Float64Array, i: number) { const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2]; N[0] = uy * vz - uz * vy; N[1] = uz * vx - ux * vz; N[2] = ux * vy - uy * vx; }
/** Is a point in a triangle's plane inside it? `N` is the way that triangle faces. */
function inTri(q: Float64Array, j: number, x: number, y: number, z: number): boolean { for (let e = 0; e < 3; e++) { const a = j + e * 3, b = j + ((e + 1) % 3) * 3, ex = q[b] - q[a], ey = q[b + 1] - q[a + 1], ez = q[b + 2] - q[a + 2], rx = x - q[a], ry = y - q[a + 1], rz = z - q[a + 2]; if ((ey * rz - ez * ry) * N[0] + (ez * rx - ex * rz) * N[1] + (ex * ry - ey * rx) * N[2] < 0) return false; } return true; }
const H = new Float64Array(3);
/** One triangle's corners and edges against the face of another, whose way of facing is in `N` and whose distances from it are in `H`. Gives the squared gap if a corner is right over it, or 0 if an edge goes through it. */
function face(p: Float64Array, i: number, q: Float64Array, j: number): number {
  let out = Infinity; for (let v = 0; v < 3; v++) { const a = i + v * 3, h = H[v], d = h * h; if (d < out && inTri(q, j, p[a] - h * N[0], p[a + 1] - h * N[1], p[a + 2] - h * N[2])) out = d; const w = (v + 1) % 3, g = H[w]; if ((h < 0 && g > 0) || (h > 0 && g < 0)) { const s = h / (h - g), b = i + w * 3; if (inTri(q, j, p[a] + s * (p[b] - p[a]), p[a + 1] + s * (p[b + 1] - p[a + 1]), p[a + 2] + s * (p[b + 2] - p[a + 2]))) return 0; } } return out;
}
/** Are all three corners on one side of a plane, and further from it than `best`? Leaves the distances in `H`. */
function clear(p: Float64Array, i: number, x: number, y: number, z: number, d: number, best: number): boolean { const a = p[i] * x + p[i + 1] * y + p[i + 2] * z - d, b = p[i + 3] * x + p[i + 4] * y + p[i + 5] * z - d, c = p[i + 6] * x + p[i + 7] * y + p[i + 8] * z - d; H[0] = a; H[1] = b; H[2] = c; return (a > best && b > best && c > best) || (a < -best && b < -best && c < -best); }
/** The gap between two triangles, or infinity once it's plain that it's more than `best`. Each brings the plane it lies in. */
function between(p: Float64Array, i: number, P: Float64Array, u: number, q: Float64Array, j: number, F: Float64Array, v: number, best: number): number {
  if (clear(p, i, F[v], F[v + 1], F[v + 2], F[v + 3], best)) return Infinity; let out = Infinity; const a0 = H[0], a1 = H[1], a2 = H[2]; if (clear(q, j, P[u], P[u + 1], P[u + 2], P[u + 3], best)) return Infinity;
  if (P[u] || P[u + 1] || P[u + 2]) { N[0] = P[u]; N[1] = P[u + 1]; N[2] = P[u + 2]; out = face(q, j, p, i); if (!out) return 0; } if (F[v] || F[v + 1] || F[v + 2]) { H[0] = a0; H[1] = a1; H[2] = a2; N[0] = F[v]; N[1] = F[v + 1]; N[2] = F[v + 2]; out = Math.min(out, face(p, i, q, j)); if (!out) return 0; }
  for (let a = 0; a < 3 && out; a++) for (let c = 0; c < 3; c++) { const d = edges(p, i + a * 3, i + ((a + 1) % 3) * 3, q, j + c * 3, j + ((c + 1) % 3) * 3); if (d < out) out = d; } return Math.sqrt(out);
}
/** Round a joint's own axis two parts are meant to touch: a shaft in its hub, a screw in a horn. Nothing closer to the line than `r` counts. */
export type Hub = { at: Vec; u: Vec; r: number };
const off2 = (x: number, y: number, z: number, h: Hub) => { const a = x - h.at[0], b = y - h.at[1], c = z - h.at[2], s = a * h.u[0] + b * h.u[1] + c * h.u[2]; return a * a + b * b + c * c - s * s; }, within = (p: Float64Array, i: number, h: Hub) => { const r = h.r * h.r; return off2(p[i], p[i + 1], p[i + 2], h) < r && off2(p[i + 3], p[i + 4], p[i + 5], h) < r && off2(p[i + 6], p[i + 7], p[i + 8], h) < r; };
/** The first shape's triangles once moved, and their planes. Each end box is only moved the first time it's needed. */
let Q = new Float64Array(9 * 4096), G = new Float64Array(4 * 4096), hid = new Uint8Array(4096), done = new Int32Array(8192), turn = 0, stack = new Int32Array(8192);
/** The gap between two shapes in mm, looking no further than `most`: beyond that it's infinity. R and t put the first shape into the second's measurements. It stops looking once it's down to `enough`. Shapes inside one another still have a gap between their skins: `inside` sees those. */
export function gapOf(A: Tree, C: Tree, R: Mat, t: Vec, most: number, enough = 0, hub?: Hub): number {
  const [a, b, c, d, e, f, g, h, i] = R, [X, Y, Z] = t, ab = [a, b, c, d, e, f, g, h, i].map((v) => Math.abs(v) + 1e-12), [Ra, Rb, Rc, Rd, Re, Rf, Rg, Rh, Ri] = ab, AB = A.box, CB = C.box, [hx, hy, hz] = hub ? hub.at : [0, 0, 0], [ux, uy, uz] = hub ? hub.u : [0, 0, 0], hr = hub ? hub.r : 0; let best = most, found = Infinity, n = 2; stack[0] = 0; stack[1] = 0; turn++; if (Q.length < A.tri.length) { Q = new Float64Array(A.tri.length * 2); G = new Float64Array(A.flat.length * 2); hid = new Uint8Array(A.tri.length); done = new Int32Array(A.num.length * 2); } else if (done.length < A.num.length) done = new Int32Array(A.num.length * 2);
  while (n) {
    const y = stack[--n], x = stack[--n], u = x * 6, v = y * 6, ax = AB[u], ay = AB[u + 1], az = AB[u + 2], p = AB[u + 3], q = AB[u + 4], r = AB[u + 5], k = CB[v + 3], l = CB[v + 4], m = CB[v + 5], x0 = a * ax + b * ay + c * az + X - CB[v], y0 = d * ax + e * ay + f * az + Y - CB[v + 1], z0 = g * ax + h * ay + i * az + Z - CB[v + 2];
    // Boxes further apart than the best so far, seen square on to any face of either or across any pair of edges.
    if (Math.abs(x0) > k + Ra * p + Rb * q + Rc * r + best || Math.abs(y0) > l + Rd * p + Re * q + Rf * r + best || Math.abs(z0) > m + Rg * p + Rh * q + Ri * r + best) continue;
    if (Math.abs(x0 * a + y0 * d + z0 * g) > p + Ra * k + Rd * l + Rg * m + best || Math.abs(x0 * b + y0 * e + z0 * h) > q + Rb * k + Re * l + Rh * m + best || Math.abs(x0 * c + y0 * f + z0 * i) > r + Rc * k + Rf * l + Ri * m + best) continue;
    if (Math.abs(z0 * d - y0 * g) > l * Rg + m * Rd + q * Rc + r * Rb + best || Math.abs(z0 * e - y0 * h) > l * Rh + m * Re + p * Rc + r * Ra + best || Math.abs(z0 * f - y0 * i) > l * Ri + m * Rf + p * Rb + q * Ra + best) continue;
    if (Math.abs(x0 * g - z0 * a) > k * Rg + m * Ra + q * Rf + r * Re + best || Math.abs(x0 * h - z0 * b) > k * Rh + m * Rb + p * Rf + r * Rd + best || Math.abs(x0 * i - z0 * c) > k * Ri + m * Rc + p * Re + q * Rd + best) continue;
    if (Math.abs(y0 * a - x0 * d) > k * Rd + l * Ra + q * Ri + r * Rh + best || Math.abs(y0 * b - x0 * e) > k * Re + l * Rb + p * Ri + r * Rg + best || Math.abs(y0 * c - x0 * f) > k * Rf + l * Rc + p * Rh + q * Rg + best) continue;
    // A box wholly inside the hub has nothing in it that counts.
    if (hub) { let s = hr - C.ball[y], ex = CB[v] - hx, ey = CB[v + 1] - hy, ez = CB[v + 2] - hz, along = ex * ux + ey * uy + ez * uz; if (s > 0 && ex * ex + ey * ey + ez * ez - along * along < s * s) continue; s = hr - A.ball[x]; ex += x0; ey += y0; ez += z0; along = ex * ux + ey * uy + ez * uz; if (s > 0 && ex * ex + ey * ey + ez * ez - along * along < s * s) continue; }
    const na = A.num[x], nc = C.num[y];
    if (na && nc) {
      const from = A.kid[x], to = C.kid[y]; if (done[x] !== turn) { done[x] = turn; const T = A.tri, F = A.flat; for (let w = from * 9; w < (from + na) * 9; w += 3) { const px = T[w], py = T[w + 1], pz = T[w + 2]; Q[w] = a * px + b * py + c * pz + X; Q[w + 1] = d * px + e * py + f * pz + Y; Q[w + 2] = g * px + h * py + i * pz + Z; } for (let w = from; w < from + na; w++) { hid[w] = hub && within(Q, w * 9, hub) ? 1 : 0; const o = w * 4, nx = F[o], ny = F[o + 1], nz = F[o + 2], gx = a * nx + b * ny + c * nz, gy = d * nx + e * ny + f * nz, gz = g * nx + h * ny + i * nz; G[o] = gx; G[o + 1] = gy; G[o + 2] = gz; G[o + 3] = gx * Q[w * 9] + gy * Q[w * 9 + 1] + gz * Q[w * 9 + 2]; } }
      let shut = 0; if (hub) for (let o = to; o < to + nc; o++) if (within(C.tri, o * 9, hub)) shut |= 1 << (o - to);
      for (let w = from; w < from + na; w++) if (!hid[w]) for (let o = to; o < to + nc; o++) { if (shut & (1 << (o - to))) continue; const s = between(Q, w * 9, G, w * 4, C.tri, o * 9, C.flat, o * 4, best); if (s <= best) { if (s <= enough) return s; found = best = s; } } continue;
    }
    if (n + 4 > stack.length) { const more = new Int32Array(stack.length * 2); more.set(stack); stack = more; }
    // The bigger box is split, and the half with its middle nearer the other box is looked at first.
    if (!na && (nc || p * p + q * q + r * r > k * k + l * l + m * m)) { const s = A.kid[x], gx = x0 * a + y0 * d + z0 * g, gy = x0 * b + y0 * e + z0 * h, gz = x0 * c + y0 * f + z0 * i, o = s * 6, z = (AB[o] - AB[o + 6]) * gx + (AB[o + 1] - AB[o + 7]) * gy + (AB[o + 2] - AB[o + 8]) * gz > 0 ? 1 : 0; stack[n++] = s + 1 - z; stack[n++] = y; stack[n++] = s + z; stack[n++] = y; } else { const s = C.kid[y], o = s * 6, z = (CB[o] - CB[o + 6]) * x0 + (CB[o + 1] - CB[o + 7]) * y0 + (CB[o + 2] - CB[o + 8]) * z0 < 0 ? 1 : 0; stack[n++] = x; stack[n++] = s + 1 - z; stack[n++] = x; stack[n++] = s + z; }
  }
  return found;
}
/** Which way to look from a point. No edge of a drawn part runs along any of these. */
const WAYS: Vec[] = [[0.5257311, 0.3249197, 0.7861514], [-0.4311, 0.7993, -0.4186], [0.2411, -0.6377, -0.7316]];
/** Is a point inside a shape's material? It looks out one way and counts the skins it goes through. */
export function inside(C: Tree, x: number, y: number, z: number): boolean {
  const B = C.box; if (Math.abs(x - B[0]) > B[3] || Math.abs(y - B[1]) > B[4] || Math.abs(z - B[2]) > B[5]) return false;
  const count = ([dx, dy, dz]: Vec): boolean => { let sum = 0, n = 1; stack[0] = 0; while (n) { const k = stack[--n], u = k * 6; let near = 0, far = Infinity; for (let s = 0; s < 3; s++) { const o = s === 0 ? x : s === 1 ? y : z, v = s === 0 ? dx : s === 1 ? dy : dz, p = (B[u + s] - B[u + 3 + s] - 1e-9 - o) / v, q = (B[u + s] + B[u + 3 + s] + 1e-9 - o) / v; near = Math.max(near, Math.min(p, q)); far = Math.min(far, Math.max(p, q)); } if (near > far) continue; const c = C.num[k]; if (!c) { stack[n++] = C.kid[k]; stack[n++] = C.kid[k] + 1; continue; }
      for (let f = 0; f < c; f++) { const j = (C.kid[k] + f) * 9, T = C.tri, ax = T[j + 3] - T[j], ay = T[j + 4] - T[j + 1], az = T[j + 5] - T[j + 2], bx = T[j + 6] - T[j], by = T[j + 7] - T[j + 1], bz = T[j + 8] - T[j + 2], px = dy * bz - dz * by, py = dz * bx - dx * bz, pz = dx * by - dy * bx, det = ax * px + ay * py + az * pz; if (Math.abs(det) < 1e-14) continue; const sx = x - T[j], sy = y - T[j + 1], sz = z - T[j + 2], u1 = (sx * px + sy * py + sz * pz) / det; if (u1 < 0 || u1 > 1) continue; const qx = sy * az - sz * ay, qy = sz * ax - sx * az, qz = sx * ay - sy * ax, v1 = (dx * qx + dy * qy + dz * qz) / det; if (v1 < 0 || u1 + v1 > 1) continue; if ((bx * qx + by * qy + bz * qz) / det > 0) sum += det > 0 ? 1 : -1; } } return sum !== 0; };
  const [p, q] = [count(WAYS[0]), count(WAYS[1])]; return p === q ? p : count(WAYS[2]);
}

const rims = new WeakMap<Shape, Map<string, Vec[]>>();
/** A corner from each separate stretch of a shape's skin that lies outside a hub. */
function rimOf(C: Tree, h: Hub): Vec[] {
  const key = [...h.at, ...h.u, h.r].map((v) => Math.round(v * 100)).join(), all = rims.get(C.of) ?? new Map<string, Vec[]>(), was = all.get(key); if (was) return was; rims.set(C.of, all); const P = C.of.positions, T = C.of.triangles, n = P.length / 3, up = new Int32Array(n); for (let i = 0; i < n; i++) up[i] = off2(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], h) < h.r * h.r ? -1 : i;
  const top = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < T.length; i += 3) { let had = -1; for (let v = 0; v < 3; v++) { const x = T[i + v]; if (up[x] < 0) continue; if (had >= 0) up[top(x)] = top(had); had = x; } } const out: Vec[] = []; for (let i = 0; i < T.length; i++) { const x = T[i]; if (up[x] === x) { out.push([P[x * 3], P[x * 3 + 1], P[x * 3 + 2]]); up[x] = -2; } } all.set(key, out); return out;
}
/** A hair's breadth. Skins this close are as good as touching, and go on to be cut to find out. */
const HAIR = 0.001;
/** Is one of two parts inside the other, or a piece of it? Their skins needn't touch for that. */
export function buried(A: Tree[], C: Tree[], R: Mat, t: Vec, hub?: Hub): boolean {
  const [a, b, c, d, e, f, g, h, i] = R, [X, Y, Z] = t, back = (x: number, y: number, z: number): Vec => [a * x + d * y + g * z, b * x + e * y + h * z, c * x + f * y + i * z], own = hub && { at: back(hub.at[0] - X, hub.at[1] - Y, hub.at[2] - Z), u: back(...hub.u), r: hub.r };
  for (const p of A) for (const [x, y, z] of own ? rimOf(p, own) : p.seeds) { const u = a * x + b * y + c * z + X, v = d * x + e * y + f * z + Y, w = g * x + h * y + i * z + Z; for (const q of C) if (inside(q, u, v, w)) return true; }
  for (const q of C) for (const [x, y, z] of hub ? rimOf(q, hub) : q.seeds) { const s = back(x - X, y - Y, z - Z); for (const p of A) if (inside(p, ...s)) return true; } return false;
}
/** Could two parts share any space? No is certain. Yes means their skins touch or cross, or one is inside the other. With a hub, given in the second's measurements, only what's outside it counts. */
export function meets(A: Tree[], C: Tree[], R: Mat, t: Vec, hub?: Hub): boolean { for (const a of A) for (const c of C) if (gapOf(a, c, R, t, HAIR, HAIR, hub) < Infinity) return true; return buried(A, C, R, t, hub); }
/** The gap between two parts made of several shapes, no further than `most`. */
export function apart(A: Tree[], C: Tree[], R: Mat, t: Vec, most: number, enough = 0, hub?: Hub): number { let best = Infinity; for (const a of A) for (const c of C) { const g = gapOf(a, c, R, t, Math.min(most, best), enough, hub); if (g < best) { best = g; if (best <= enough) return best; } } return best; }

/** A shape seen from a joint: for every box of its tree, and every triangle, the span of heights along the pin and of distances from it. On a slide, the two spans of its outline seen from the end. */
export type Seen = { of: Tree; /** The joint's line in the shape's own measurements, and one direction square to it. */ at: Vec; u: Vec; v: Vec; slide: boolean; /** Four numbers each, worked out the first time they're needed. */ box: Float64Array; tri: Float64Array };
export const seenFrom = (of: Tree, at: Vec, u: Vec, v: Vec, slide: boolean): Seen => ({ of, at, u, v, slide, box: new Float64Array(of.num.length * 4).fill(NaN), tri: new Float64Array((of.tri.length / 9) * 4).fill(NaN) });
function spanBox(s: Seen, i: number) { const { box: B, ball } = s.of, k = i * 6, x = B[k] - s.at[0], y = B[k + 1] - s.at[1], z = B[k + 2] - s.at[2], [a, b, c] = s.u, [d, e, f] = s.v, along = x * a + y * b + z * c, o = i * 4, S = s.box;
  if (s.slide) { const g = b * f - c * e, h = c * d - a * f, j = a * e - b * d, p = x * d + y * e + z * f, q = x * g + y * h + z * j, P = Math.abs(d) * B[k + 3] + Math.abs(e) * B[k + 4] + Math.abs(f) * B[k + 5], Q = Math.abs(g) * B[k + 3] + Math.abs(h) * B[k + 4] + Math.abs(j) * B[k + 5]; S[o] = p - P; S[o + 1] = p + P; S[o + 2] = q - Q; S[o + 3] = q + Q; return; }
  const H = Math.abs(a) * B[k + 3] + Math.abs(b) * B[k + 4] + Math.abs(c) * B[k + 5], far = Math.sqrt(Math.max(0, x * x + y * y + z * z - along * along)); S[o] = along - H; S[o + 1] = along + H; S[o + 2] = Math.max(0, far - ball[i]); S[o + 3] = far + ball[i]; }
function spanTri(s: Seen, i: number) { const T = s.of.tri, [a, b, c] = s.u, [d, e, f] = s.v, g = b * f - c * e, h = c * d - a * f, j = a * e - b * d, o = i * 4, S = s.tri, px = [0, 0, 0], py = [0, 0, 0]; let lo = Infinity, hi = -Infinity, near = Infinity, far = 0;
  for (let k = 0; k < 3; k++) { const w = i * 9 + k * 3, x = T[w] - s.at[0], y = T[w + 1] - s.at[1], z = T[w + 2] - s.at[2], l = x * a + y * b + z * c; px[k] = x * d + y * e + z * f; py[k] = x * g + y * h + z * j; lo = Math.min(lo, l); hi = Math.max(hi, l); far = Math.max(far, px[k] * px[k] + py[k] * py[k]); }
  if (s.slide) { S[o] = Math.min(...px); S[o + 1] = Math.max(...px); S[o + 2] = Math.min(...py); S[o + 3] = Math.max(...py); return; }
  // The nearest it comes to the pin is somewhere along an edge, unless the pin goes through it.
  let turns = 0; for (let k = 0; k < 3; k++) { const m = (k + 1) % 3, ex = px[m] - px[k], ey = py[m] - py[k], l = ex * ex + ey * ey, q = l > 0 ? Math.min(1, Math.max(0, -(px[k] * ex + py[k] * ey) / l)) : 0, x = px[k] + q * ex, y = py[k] + q * ey; near = Math.min(near, x * x + y * y); turns += Math.sign(px[k] * ey - py[k] * ex); } S[o] = lo; S[o + 1] = hi; S[o + 2] = Math.abs(turns) === 3 ? 0 : Math.sqrt(near); S[o + 3] = Math.sqrt(far); }
/** Could two shapes ever touch, however far one of them turns about the pin or slides along it? No is certain. Nothing within `hub` of the pin counts. The first can be moved over a little to begin with: `up` the pin and `out` from it, or square to the slide. */
export function ever(A: Seen, C: Seen, hub = 0, up = 0, out = 0): boolean {
  const P = A.box, Q = C.box, p = A.tri, q = C.tri, { num: na, kid: ka, ball: ba } = A.of, { num: nc, kid: kc, ball: bc } = C.of, gap = HAIR; let n = 2; stack[0] = 0; stack[1] = 0;
  while (n) { const y = stack[--n], x = stack[--n], o = x * 4, w = y * 4; if (P[o] !== P[o]) spanBox(A, x); if (Q[w] !== Q[w]) spanBox(C, y); if (P[o] + up > Q[w + 1] + gap || Q[w] > P[o + 1] + up + gap || P[o + 2] + out > Q[w + 3] + gap || Q[w + 2] > P[o + 3] + out + gap || (hub && (P[o + 3] < hub || Q[w + 3] < hub))) continue;
    if (na[x] && nc[y]) { for (let i = ka[x]; i < ka[x] + na[x]; i++) { const a = i * 4; if (p[a] !== p[a]) spanTri(A, i); if (hub && p[a + 3] < hub) continue; for (let j = kc[y]; j < kc[y] + nc[y]; j++) { const c = j * 4; if (q[c] !== q[c]) spanTri(C, j); if (hub && q[c + 3] < hub) continue; if (!(p[a] + up > q[c + 1] + gap || q[c] > p[a + 1] + up + gap || p[a + 2] + out > q[c + 3] + gap || q[c + 2] > p[a + 3] + out + gap)) return true; } } continue; }
    if (n + 4 > stack.length) { const more = new Int32Array(stack.length * 2); more.set(stack); stack = more; } if (!na[x] && (nc[y] || ba[x] > bc[y])) { stack[n++] = ka[x]; stack[n++] = y; stack[n++] = ka[x] + 1; stack[n++] = y; } else { stack[n++] = x; stack[n++] = kc[y]; stack[n++] = x; stack[n++] = kc[y] + 1; } }
  return false;
}
