// Sorts every triangle of a scene into boxes within boxes, so a ray of light can find what it hits after a few dozen looks instead of a hundred thousand. Plain sums on plain arrays, so it runs in a worker.
export type Lump = { /** Corners and their smooth directions, nine numbers a triangle, as the part was drawn. */ pos: Float32Array; nor: Float32Array; /** Which way the faces past its three sides look, and how far away each side is; a far side isn't an edge. */ rim?: Float32Array; past?: [Int8Array, Int8Array, Int8Array]; /** Three rows of four: from the part to the room, mm. */ m: number[]; paint: number; /** Light goes through it. */ clear?: boolean };
export type Tree = { /** Rows of 2,048 dots, four numbers each. */ nodes: Float32Array; tris: Uint32Array; n: number; deep: number; lo: [number, number, number]; hi: [number, number, number] };
export const ROW = 2048;
const LEAF = 4, BINS = 12;

/** A direction in one whole number, 16 bits each way. Nought means there isn't one. */
function packed(x: number, y: number, z: number): number { const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let u = x / l, v = y / l; if (z < 0) { const a = (1 - Math.abs(v)) * (u >= 0 ? 1 : -1), b = (1 - Math.abs(u)) * (v >= 0 ? 1 : -1); u = a; v = b; } return ((Math.round((v * 0.5 + 0.5) * 65534 + 1) << 16) | Math.round((u * 0.5 + 0.5) * 65534 + 1)) >>> 0; }

export function plant(lumps: Lump[]): Tree {
  const N = lumps.reduce((a, l) => a + l.pos.length / 9, 0), P = new Float32Array(N * 9), box = new Float32Array(N * 6), mid = new Float32Array(N * 3), of = new Uint32Array(N), its = new Uint32Array(N); let t = 0;
  lumps.forEach((l, k) => { const m = l.m, p = l.pos; for (let i = 0; i < p.length; i += 9, t++) { of[t] = k; its[t] = i / 9; for (let c = 0; c < 3; c++) { const x = p[i + c * 3], y = p[i + c * 3 + 1], z = p[i + c * 3 + 2]; for (let q = 0; q < 3; q++) P[t * 9 + c * 3 + q] = m[q * 4] * x + m[q * 4 + 1] * y + m[q * 4 + 2] * z + m[q * 4 + 3]; }
    for (let q = 0; q < 3; q++) { const a = P[t * 9 + q], b = P[t * 9 + 3 + q], c = P[t * 9 + 6 + q], lo = a < b ? (a < c ? a : c) : b < c ? b : c, hi = a > b ? (a > c ? a : c) : b > c ? b : c; box[t * 6 + q] = lo; box[t * 6 + 3 + q] = hi; mid[t * 3 + q] = (lo + hi) / 2; } } });
  const order = new Uint32Array(N); for (let i = 0; i < N; i++) order[i] = i; const nodes: number[] = new Array(16).fill(0); let used = 1, deepest = 0; const lo: Tree["lo"] = [Infinity, Infinity, Infinity], hi: Tree["hi"] = [-Infinity, -Infinity, -Infinity];
  // Each node holds the boxes of its two halves. `slot` is where a half writes its own box and where it is.
  const todo: number[] = [0, N, 0, 0], cnt = new Uint32Array(BINS), bb = new Float32Array(BINS * 6), right = new Float32Array(BINS), size = (a: number, b: number, c: number) => (a > 0 || b > 0 || c > 0 ? a * b + b * c + c * a : 0);
  while (todo.length) {
    const deep = todo.pop()!, slot = todo.pop()!, end = todo.pop()!, start = todo.pop()!, n = end - start; let ax = Infinity, ay = Infinity, az = Infinity, bx = -Infinity, by = -Infinity, bz = -Infinity, cx = Infinity, cy = Infinity, cz = Infinity, dx = -Infinity, dy = -Infinity, dz = -Infinity; if (deep > deepest) deepest = deep;
    for (let i = start; i < end; i++) { const k = order[i], b = k * 6, c = k * 3; if (box[b] < ax) ax = box[b]; if (box[b + 1] < ay) ay = box[b + 1]; if (box[b + 2] < az) az = box[b + 2]; if (box[b + 3] > bx) bx = box[b + 3]; if (box[b + 4] > by) by = box[b + 4]; if (box[b + 5] > bz) bz = box[b + 5]; const x = mid[c], y = mid[c + 1], z = mid[c + 2]; if (x < cx) cx = x; if (x > dx) dx = x; if (y < cy) cy = y; if (y > dy) dy = y; if (z < cz) cz = z; if (z > dz) dz = z; }
    if (!slot && !deep) { lo[0] = ax; lo[1] = ay; lo[2] = az; hi[0] = bx; hi[1] = by; hi[2] = bz; }
    const put = (ref: number) => { if (!n) { nodes[slot] = nodes[slot + 1] = nodes[slot + 2] = 1e20; nodes[slot + 4] = nodes[slot + 5] = nodes[slot + 6] = 1e20; nodes[slot + 3] = -1; return; } const e = 1e-4; nodes[slot] = ax - e; nodes[slot + 1] = ay - e; nodes[slot + 2] = az - e; nodes[slot + 3] = ref; nodes[slot + 4] = bx + e; nodes[slot + 5] = by + e; nodes[slot + 6] = bz + e; nodes[slot + 7] = 0; };
    if (n <= LEAF) { put(-(start * 8 + n) - 1); continue; }
    let cut = -1, axis = 0, best = Infinity; const wide = [dx - cx, dy - cy, dz - cz], from = [cx, cy, cz];
    if (deep < 26) for (let q = 0; q < 3; q++) {
      if (wide[q] < 1e-6) continue; const k = (BINS * 0.9999) / wide[q]; cnt.fill(0); for (let i = 0; i < BINS; i++) { bb[i * 6] = bb[i * 6 + 1] = bb[i * 6 + 2] = Infinity; bb[i * 6 + 3] = bb[i * 6 + 4] = bb[i * 6 + 5] = -Infinity; }
      for (let i = start; i < end; i++) { const j = order[i], b = ((mid[j * 3 + q] - from[q]) * k) | 0, o = b * 6, u = j * 6; cnt[b]++; for (let r = 0; r < 3; r++) { if (box[u + r] < bb[o + r]) bb[o + r] = box[u + r]; if (box[u + 3 + r] > bb[o + 3 + r]) bb[o + 3 + r] = box[u + 3 + r]; } }
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, c = 0; const grow = (i: number) => { const o = i * 6; if (!cnt[i]) return; x0 = Math.min(x0, bb[o]); y0 = Math.min(y0, bb[o + 1]); z0 = Math.min(z0, bb[o + 2]); x1 = Math.max(x1, bb[o + 3]); y1 = Math.max(y1, bb[o + 4]); z1 = Math.max(z1, bb[o + 5]); c += cnt[i]; };
      for (let i = BINS - 1; i > 0; i--) { grow(i); right[i] = c ? size(x1 - x0, y1 - y0, z1 - z0) * c : 0; } x0 = y0 = z0 = Infinity; x1 = y1 = z1 = -Infinity; c = 0; for (let i = 0; i < BINS - 1; i++) { grow(i); if (!c || c === n) continue; const s = size(x1 - x0, y1 - y0, z1 - z0) * c + right[i + 1]; if (s < best) { best = s; cut = i; axis = q; } }
    }
    let m = start; if (cut >= 0) { const k = (BINS * 0.9999) / wide[axis]; let j = end - 1; while (m <= j) { if ((((mid[order[m] * 3 + axis] - from[axis]) * k) | 0) <= cut) m++; else { const v = order[m]; order[m] = order[j]; order[j--] = v; } } }
    // Nothing to choose between, or already very deep: halve the list.
    if (m <= start || m >= end) { const q = wide[0] >= wide[1] && wide[0] >= wide[2] ? 0 : wide[1] >= wide[2] ? 1 : 2; order.subarray(start, end).sort((a, b) => mid[a * 3 + q] - mid[b * 3 + q]); m = (start + end) >> 1; }
    const at = used++; for (let i = 0; i < 16; i++) nodes.push(0); put(at); todo.push(start, m, at * 16, deep + 1, m, end, at * 16 + 8, deep + 1);
  }
  if (nodes.length < 16) nodes.push(...new Array(16).fill(0)); const empty = 8; nodes[empty] = nodes[empty + 1] = nodes[empty + 2] = nodes[empty + 4] = nodes[empty + 5] = nodes[empty + 6] = 1e20; nodes[empty + 3] = -1;
  const out = new Float32Array(Math.max(1, Math.ceil(nodes.length / 4 / ROW)) * ROW * 4); out.set(nodes); const tris = new Uint32Array(Math.max(1, Math.ceil((N * 4) / ROW)) * ROW * 4), f = new Float32Array(tris.buffer);
  for (let i = 0; i < N; i++) {
    const k = order[i], l = lumps[of[k]], j = its[k], m = l.m, o = i * 16, way = (x: number, y: number, z: number) => { const a = m[0] * x + m[1] * y + m[2] * z, b = m[4] * x + m[5] * y + m[6] * z, c = m[8] * x + m[9] * y + m[10] * z; return packed(a, b, c); };
    for (let c = 0; c < 3; c++) { f[o + c * 4] = P[k * 9 + c * 3]; f[o + c * 4 + 1] = P[k * 9 + c * 3 + 1]; f[o + c * 4 + 2] = P[k * 9 + c * 3 + 2]; tris[o + c * 4 + 3] = way(l.nor[j * 9 + c * 3], l.nor[j * 9 + c * 3 + 1], l.nor[j * 9 + c * 3 + 2]); }
    tris[o + 12] = (l.paint | (l.clear ? 0x80000000 : 0)) >>> 0; for (let c = 0; c < 3; c++) { const edge = l.rim && l.past && l.rim[j * 9 + ((c + 2) % 3) * 3 + c] < 9e3, g = l.past?.[c]; tris[o + 13 + c] = edge && g ? way(g[j * 12], g[j * 12 + 1], g[j * 12 + 2]) : 0; }
  }
  return { nodes: out, tris, n: N, deep: deepest, lo, hi };
}
