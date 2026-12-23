// Line drawings from solids: finds the edges worth drawing, then works out which are hidden.
import type { Op, V3 } from "./shape";
import { cornerOf } from "./shape";

export type Mesh = { positions: ArrayLike<number>; triangles: ArrayLike<number> };
export type View = { r: V3; u: V3; t: V3 };
export type Seg = [number, number, number, number];
export type Box2 = { x0: number; y0: number; x1: number; y1: number };

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };

/** `toward` points from the part to the eye; `up` is what should be up on the page. */
export function view(toward: V3, up: V3): View {
  const t = unit(toward), r = unit(cross(up, t));
  return { r, u: cross(t, r), t };
}
// Third-angle set. Each view is what you see from that side, placed on that side of the front view.
export const FRONT = view([0, 0, 1], [0, 1, 0]), RIGHT = view([1, 0, 0], [0, 1, 0]), TOP = view([0, 1, 0], [0, 0, -1]);
export const project = (v: View, p: V3): [number, number] => [dot(p, v.r), dot(p, v.u)];

// ---- simple solids for bought parts, which need no modeller ----
export function facet(o: Op): Mesh {
  const positions: number[] = [], triangles: number[] = [];
  const prism = (a: V3[], b: V3[]) => {
    const n = a.length, at = positions.length / 3;
    for (const p of [...a, ...b]) positions.push(...p);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; triangles.push(at + i, at + j, at + n + j, at + i, at + n + j, at + n + i); }
    for (let i = 1; i < n - 1; i++) triangles.push(at, at + i + 1, at + i, at + n, at + n + i, at + n + i + 1);
  };
  const ring = (n: number, f: (a: number) => V3) => Array.from({ length: n }, (_, i) => f((i * 2 * Math.PI) / n));
  if (o.k === "box") {
    const [w, h, d] = o.size.map((x) => x / 2), [x, y, z] = o.at;
    const face = (dz: number): V3[] => [[x - w, y - h, z + dz], [x + w, y - h, z + dz], [x + w, y + h, z + dz], [x - w, y + h, z + dz]];
    prism(face(-d), face(d));
  } else if (o.k === "rod") {
    const [x, y, z] = o.at, place = (a: number, b: number, c: number): V3 => (o.axis === "z" ? [x + a, y + b, z + c] : o.axis === "x" ? [x + c, y + a, z + b] : [x + b, y + c, z + a]);
    prism(ring(32, (a) => place(Math.cos(a) * o.r, Math.sin(a) * o.r, 0)), ring(32, (a) => place(Math.cos(a) * o.r2, Math.sin(a) * o.r2, o.len)));
  } else if (o.k === "slab") {
    const c = cornerOf(o.w, o.h, o.r), [x, y, z] = o.at;
    const outline = ring(48, (a) => { const q = a + Math.PI / 48; return [x + Math.sign(Math.cos(q)) * (o.w / 2 - c) + Math.cos(q) * c, y + Math.sign(Math.sin(q)) * (o.h / 2 - c) + Math.sin(q) * c, z]; });
    prism(outline, outline.map(([a, b]) => [a, b - o.lean * o.d, z + o.d]));
  } else if (o.k === "ball") {
    const n = 24, rows = 12;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < n; i++) {
      const f = (j * Math.PI) / rows, a = (i * 2 * Math.PI) / n;
      positions.push(o.at[0] + o.r * Math.sin(f) * Math.cos(a), o.at[1] + o.r * Math.sin(f) * Math.sin(a), o.at[2] - o.r * Math.cos(f));
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n); triangles.push(a, b, b + n, a, b + n, a + n); }
  }
  return { positions, triangles };
}
export const shift = (m: Mesh, d: V3): Mesh => ({ triangles: m.triangles, positions: Float64Array.from(m.positions, (v, i) => v + d[i % 3]) });
/** A quarter turn that takes a part made for the panel and points it out of the front wall. */
export const faceForward = (m: Mesh): Mesh => ({ triangles: m.triangles, positions: Float64Array.from(m.positions, (_, i) => { const b = i - (i % 3); return i % 3 === 0 ? m.positions[i] : i % 3 === 1 ? m.positions[b + 2] : -m.positions[b + 1]; }) });

export type Look = { seen: Seg[]; hidden: Seg[]; box: Box2;
  /** What the eye meets at a point: which mesh, how lit it is (0 to 1), or null for empty paper. */
  at(x: number, y: number): { mesh: number; light: number } | null };

const HARD = Math.cos((24 * Math.PI) / 180), LAMP = unit([-0.35, 0.75, 0.6]);
export function look(meshes: Mesh[], v: View, want: { hidden?: boolean; cells?: number; lamp?: V3 } = {}): Look {
  type Edge = { a: number; b: number; n: V3[] };
  const flat: { x: Float64Array; y: Float64Array; z: Float64Array; edges: Edge[] }[] = [];
  const tris: { m: number; i: number[]; light: number }[] = [];
  const box: Box2 = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  meshes.forEach((mesh, m) => {
    // Weld by position: neighbouring faces must share corners before they can share an edge.
    const ids = new Map<string, number>(), pts: V3[] = [];
    const weld = Array.from({ length: mesh.positions.length / 3 }, (_, i) => {
      const p: V3 = [mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2]], key = p.map((c) => Math.round(c * 2000)).join();
      if (!ids.has(key)) { ids.set(key, pts.length); pts.push(p); }
      return ids.get(key)!;
    });
    const x = Float64Array.from(pts, (p) => dot(p, v.r)), y = Float64Array.from(pts, (p) => dot(p, v.u)), z = Float64Array.from(pts, (p) => dot(p, v.t));
    for (let i = 0; i < pts.length; i++) { box.x0 = Math.min(box.x0, x[i]); box.x1 = Math.max(box.x1, x[i]); box.y0 = Math.min(box.y0, y[i]); box.y1 = Math.max(box.y1, y[i]); }
    const edges = new Map<number, Edge>();
    for (let i = 0; i < mesh.triangles.length; i += 3) {
      const t = [0, 1, 2].map((k) => weld[mesh.triangles[i + k]]);
      if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue;
      const [a, b, c] = t.map((k) => pts[k]), n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
      if (Math.hypot(...n) < 1e-9) continue;
      const nn = unit(n);
      tris.push({ m, i: t, light: Math.max(0, dot(nn, want.lamp ?? LAMP)) });
      for (let k = 0; k < 3; k++) {
        const p = t[k], q = t[(k + 1) % 3], key = Math.min(p, q) * 1e6 + Math.max(p, q);
        const e = edges.get(key); if (e) e.n.push(nn); else edges.set(key, { a: p, b: q, n: [nn] });
      }
    }
    // Draw a fold, an open edge, or the place where a smooth surface turns away from the eye.
    const keep = [...edges.values()].filter(({ n }) => n.length !== 2 || dot(n[0], n[1]) < HARD || (dot(n[0], v.t) > 1e-6) !== (dot(n[1], v.t) > 1e-6));
    flat.push({ x, y, z, edges: keep });
  });

  // ---- depth picture ----
  const cell = Math.max((box.x1 - box.x0), (box.y1 - box.y0), 1) / (want.cells ?? 900), pad = 2;
  const W = Math.ceil((box.x1 - box.x0) / cell) + pad * 2 + 1, H = Math.ceil((box.y1 - box.y0) / cell) + pad * 2 + 1;
  const depth = new Float32Array(W * H).fill(-Infinity), who = new Int32Array(W * H).fill(-1);
  const px = (x: number) => (x - box.x0) / cell + pad, py = (y: number) => (y - box.y0) / cell + pad;
  tris.forEach(({ m, i }, id) => {
    const f = flat[m], [ax, bx, cx] = i.map((k) => px(f.x[k])), [ay, by, cy] = i.map((k) => py(f.y[k])), [az, bz, cz] = i.map((k) => f.z[k]);
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-9) return;
    for (let row = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)); row <= Math.min(H - 1, Math.max(ay, by, cy) - 0.5); row++)
      for (let col = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)); col <= Math.min(W - 1, Math.max(ax, bx, cx) - 0.5); col++) {
        const X = col + 0.5, Y = row + 0.5;
        const q = ((X - ax) * (cy - ay) - (cx - ax) * (Y - ay)) / area, s = ((bx - ax) * (Y - ay) - (X - ax) * (by - ay)) / area;
        if (q < -1e-9 || s < -1e-9 || q + s > 1 + 1e-9) continue;
        const z = az + q * (bz - az) + s * (cz - az), k = row * W + col;
        if (z > depth[k]) { depth[k] = z; who[k] = id; }
      }
  });
  const open = (x: number, y: number, z: number) => {
    const c = Math.floor(px(x)), r = Math.floor(py(y));
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (depth[(r + j) * W + c + i] <= z + 0.12) return true;
    return false;
  };

  // ---- walk each edge ----
  const seen: Seg[] = [], hidden: Seg[] = [];
  for (const f of flat) for (const e of f.edges) {
    const [x0, y0, z0, x1, y1, z1] = [f.x[e.a], f.y[e.a], f.z[e.a], f.x[e.b], f.y[e.b], f.z[e.b]];
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 0.02) continue;
    const n = Math.max(1, Math.ceil(len / (cell * 0.7)));
    let from = 0, was = open(x0 + (x1 - x0) * 0.5 / n, y0 + (y1 - y0) * 0.5 / n, z0 + (z1 - z0) * 0.5 / n);
    for (let i = 1; i <= n; i++) {
      const s = (i + 0.5) / n, now = i < n && open(x0 + (x1 - x0) * s, y0 + (y1 - y0) * s, z0 + (z1 - z0) * s);
      if (i < n && now === was) continue;
      // A sliver peeping past the edge that covers it is rounding, not something you could see.
      const sliver = was && (i - from) * (len / n) < cell * 3 && i - from < n;
      (was && !sliver ? seen : hidden).push([x0 + ((x1 - x0) * from) / n, y0 + ((y1 - y0) * from) / n, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);
      from = i; was = now;
    }
  }
  const shown = tidyLines(seen);
  return {
    box, seen: shown.flatMap((l) => l.runs.map((r) => l.seg(r))), hidden: want.hidden ? tidyLines(hidden, shown).flatMap((l) => l.runs.filter((r) => r[1] - r[0] > 0.5).map((r) => l.seg(r))) : [],
    at(x, y) {
      const c = Math.floor(px(x)), r = Math.floor(py(y));
      const id = c < 0 || r < 0 || c >= W || r >= H ? -1 : who[r * W + c];
      return id < 0 ? null : { mesh: tris[id].m, light: tris[id].light };
    },
  };
}

type Line = { key: string; runs: [number, number][]; seg(r: [number, number]): Seg };
/** Many edges land on the same line of the page. Merge them, and take away what `over` already draws. */
function tidyLines(segs: Seg[], over: Line[] = []): Line[] {
  const lines = new Map<string, Line>(), top = new Map(over.map((l) => [l.key, l]));
  for (const [x0, y0, x1, y1] of segs) {
    let dx = x1 - x0, dy = y1 - y0; const n = Math.hypot(dx, dy);
    if (n < 1e-6) continue;
    dx /= n; dy /= n;
    if (dx < -1e-6 || (Math.abs(dx) <= 1e-6 && dy < 0)) { dx = -dx; dy = -dy; }
    const off = -dy * x0 + dx * y0, key = `${Math.round(Math.atan2(dy, dx) * 400)}|${Math.round(off * 40)}`;
    let line = lines.get(key);
    if (!line) { const [ux, uy, o] = [dx, dy, off]; lines.set(key, (line = { key, runs: [], seg: ([a, b]) => [ux * a - uy * o, uy * a + ux * o, ux * b - uy * o, uy * b + ux * o] })); }
    const a = dx * x0 + dy * y0, b = dx * x1 + dy * y1;
    line.runs.push([Math.min(a, b), Math.max(a, b)]);
  }
  for (const line of lines.values()) {
    line.runs.sort((a, b) => a[0] - b[0]);
    const merged: [number, number][] = [];
    for (const r of line.runs) { const last = merged.at(-1); if (last && r[0] <= last[1] + 0.05) last[1] = Math.max(last[1], r[1]); else merged.push([...r]); }
    for (const c of top.get(line.key)?.runs ?? []) for (let i = merged.length - 1; i >= 0; i--) {
      const [a, b] = merged[i];
      if (c[1] <= a || c[0] >= b) continue;
      merged.splice(i, 1, ...([[a, c[0]], [c[1], b]] as [number, number][]).filter(([p, q]) => q - p > 0.05));
    }
    line.runs = merged;
  }
  return [...lines.values()].filter((l) => l.runs.length);
}

/** Joins loose segments end to end, so a circle is one stroke rather than forty. */
export function strokes(segs: Seg[]): [number, number][][] {
  const key = (x: number, y: number) => `${Math.round(x * 50)},${Math.round(y * 50)}`;
  const ends = new Map<string, number[]>();
  segs.forEach(([a, b, c, d], i) => { for (const k of [key(a, b), key(c, d)]) ends.set(k, [...(ends.get(k) ?? []), i]); });
  const used = new Uint8Array(segs.length), out: [number, number][][] = [];
  const next = (x: number, y: number) => ends.get(key(x, y))?.find((i) => !used[i]);
  segs.forEach((s, i) => {
    if (used[i]) return;
    used[i] = 1;
    const path: [number, number][] = [[s[0], s[1]], [s[2], s[3]]];
    for (const back of [false, true]) {
      for (;;) {
        const [x, y] = back ? path[0] : path.at(-1)!, j = next(x, y);
        if (j == null) break;
        used[j] = 1;
        const [a, b, c, d] = segs[j], end: [number, number] = key(a, b) === key(x, y) ? [c, d] : [a, b];
        if (back) path.unshift(end); else path.push(end);
      }
    }
    out.push(path);
  });
  return out;
}
