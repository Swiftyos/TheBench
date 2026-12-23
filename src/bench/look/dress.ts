// Gets a part ready to be drawn: which corners are smooth and which are edges, and what's on the other side of each edge, so it can catch the light the way a real one does.
import type { Shape } from "../geometry";

/** Three corners to a triangle, nothing shared. */
export type Dressed = { /** Triangles. */ n: number; pos: Float32Array; nor: Float32Array; /** From each corner to the three sides of its triangle, mm. Far away where a side isn't an edge. */ rim: Float32Array; /** Which way the face past each side looks, as whole numbers up to 127. */ past: [Int8Array, Int8Array, Int8Array]; lo: [number, number, number]; hi: [number, number, number] };
const CREASE = Math.cos(0.62), FAR = 1e4, kept = new WeakMap<Shape, Dressed>();

export function dress(s: Shape): Dressed {
  const had = kept.get(s); if (had) return had;
  const P = s.positions, T = s.triangles, F = T.length / 3, V = P.length / 3, fn = new Float32Array(F * 3), ang = new Float32Array(F * 3), from = new Uint32Array(V + 1), lo: [number, number, number] = [Infinity, Infinity, Infinity], hi: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { const v = P[i + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  for (let f = 0; f < F; f++) {
    const a = T[f * 3] * 3, b = T[f * 3 + 1] * 3, c = T[f * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], wx = vx - ux, wy = vy - uy, wz = vz - uz;
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1, u = Math.hypot(ux, uy, uz) || 1e-9, v = Math.hypot(vx, vy, vz) || 1e-9, w = Math.hypot(wx, wy, wz) || 1e-9; fn[f * 3] = x / l; fn[f * 3 + 1] = y / l; fn[f * 3 + 2] = z / l;
    const A = Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy + uz * vz) / (u * v)))), B = Math.acos(Math.max(-1, Math.min(1, -(ux * wx + uy * wy + uz * wz) / (u * w)))); ang[f * 3] = A; ang[f * 3 + 1] = B; ang[f * 3 + 2] = Math.max(0, Math.PI - A - B);
    from[T[f * 3] + 1]++; from[T[f * 3 + 1] + 1]++; from[T[f * 3 + 2] + 1]++;
  }
  for (let i = 0; i < V; i++) from[i + 1] += from[i]; const at = from.slice(0, V), round = new Uint32Array(F * 3); for (let i = 0; i < F * 3; i++) round[at[T[i]]++] = i;
  const pos = new Float32Array(F * 9), nor = new Float32Array(F * 9), rim = new Float32Array(F * 9), past: Dressed["past"] = [new Int8Array(F * 12), new Int8Array(F * 12), new Int8Array(F * 12)];
  for (let f = 0; f < F; f++) {
    const nx = fn[f * 3], ny = fn[f * 3 + 1], nz = fn[f * 3 + 2];
    for (let k = 0; k < 3; k++) {
      const v = T[f * 3 + k], o = f * 9 + k * 3; pos[o] = P[v * 3]; pos[o + 1] = P[v * 3 + 1]; pos[o + 2] = P[v * 3 + 2]; let x = 0, y = 0, z = 0;
      for (let i = from[v], end = from[v + 1]; i < end; i++) { const j = round[i], g = ((j / 3) | 0) * 3; if (nx * fn[g] + ny * fn[g + 1] + nz * fn[g + 2] > CREASE) { const w = ang[j]; x += fn[g] * w; y += fn[g + 1] * w; z += fn[g + 2] * w; } }
      const l = Math.hypot(x, y, z); if (l > 1e-6) { nor[o] = x / l; nor[o + 1] = y / l; nor[o + 2] = z / l; } else { nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; }
    }
    // Side k runs from corner k to the next one, so the corner across from it is the other one.
    for (let k = 0; k < 3; k++) {
      const a = T[f * 3 + k], b = T[f * 3 + ((k + 1) % 3)], c = T[f * 3 + ((k + 2) % 3)]; let far = FAR, gx = nx, gy = ny, gz = nz;
      for (let i = from[a], end = from[a + 1]; i < end; i++) {
        const j = round[i], g = (j / 3) | 0; if (g === f) continue; const m = j - g * 3; if (T[g * 3 + ((m + 2) % 3)] !== b) continue; const p = fn[g * 3], q = fn[g * 3 + 1], r = fn[g * 3 + 2]; if (nx * p + ny * q + nz * r > CREASE) break;
        // Only edges that stick out get worn. An inside corner stays sharp.
        const d = T[g * 3 + ((m + 1) % 3)] * 3; if ((P[d] - P[a * 3]) * nx + (P[d + 1] - P[a * 3 + 1]) * ny + (P[d + 2] - P[a * 3 + 2]) * nz < 0) { const ex = P[b * 3] - P[a * 3], ey = P[b * 3 + 1] - P[a * 3 + 1], ez = P[b * 3 + 2] - P[a * 3 + 2], cx = P[c * 3] - P[a * 3], cy = P[c * 3 + 1] - P[a * 3 + 1], cz = P[c * 3 + 2] - P[a * 3 + 2], len = Math.hypot(ex, ey, ez) || 1; far = Math.hypot(ey * cz - ez * cy, ez * cx - ex * cz, ex * cy - ey * cx) / len; gx = p; gy = q; gz = r; } break;
      }
      const o = f * 9; if (far === FAR) rim[o + k] = rim[o + 3 + k] = rim[o + 6 + k] = FAR; else { rim[o + ((k + 2) % 3) * 3 + k] = far; }
      for (let i = 0; i < 3; i++) { const w = f * 12 + i * 4; past[k][w] = Math.round(gx * 127); past[k][w + 1] = Math.round(gy * 127); past[k][w + 2] = Math.round(gz * 127); }
    }
  }
  const out = { n: F, pos, nor, rim, past, lo, hi }; kept.set(s, out); return out;
}
