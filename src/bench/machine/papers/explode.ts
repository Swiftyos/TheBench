// Pulls a machine apart for a picture. It works out what is in the way of what, takes off whatever is free, and goes on until only the biggest piece is left. Then it lays the parts out in that order.
import type { Vec } from "../../sim/engine";
import type { Scene } from "./scene";
import type { Body } from "./see";

/** Things that move as one: usually a single part, or a whole leg when there's another just like it already taken apart. */
type Unit = { items: number[]; lo: Vec; hi: Vec; maps: Relief[]; type: string };
/** How far a unit reaches each way along one axis, cell by cell. */
type Relief = { x: number; y: number; w: number; h: number; lo: Float32Array; hi: Float32Array; /** The same with holes and pockets filled level with their rims, so what comes out of a box clears its walls. */ low: Float32Array; top: Float32Array; cells: number };
const AXES = [[1, 2], [2, 0], [0, 1]] as const;
/** Left and right hand versions of a part count as the same shape of part here. */
const plain = (type: string) => type.replace(/-(l|r|fl|fr|bl|br|left|right)$/, "");

/** Works out the order once. The function it returns gives how far each item moves, in millimetres, for any amount of extra height. */
export function explode(s: Scene): (tall: number) => Vec[] {
  const { b } = s, { m } = b, kids = m.links.map((_, i) => m.links.flatMap((l, j) => (l.parent === i ? [j] : []))), on = m.links.map((_, i) => m.items.flatMap((x, j) => (x.link === i && !x.own ? [j] : [])));
  // A leg that is the same as another leg stays whole.
  const sign = (l: number): string => `${on[l].map((i) => plain(m.items[i].type)).sort().join()}(${kids[l].map(sign).sort().join("|")})`, under = (l: number): number[] => [...on[l], ...kids[l].flatMap(under)], groups: number[][] = [], eye: Vec = [1, -1, 0.3];
  const walk = (l: number) => { for (const i of on[l]) groups.push([i]); const by = new Map<string, number[]>(); for (const k of kids[l]) { const g = sign(k), had = by.get(g); if (had) had.push(k); else by.set(g, [k]); } for (const same of by.values()) { const near = (k: number) => b.rest[k].at[0] * eye[0] + b.rest[k].at[1] * eye[1] + b.rest[k].at[2] * eye[2], sorted = [...same].sort((p, q) => near(q) - near(p)); sorted.forEach((k, n) => { const all = under(k); if (n && all.length > 1) groups.push(all); else walk(k); }); } };
  m.links.forEach((l, i) => { if (l.parent < 0) walk(i); }); if (groups.length < 2) return () => m.items.map((): Vec => [0, 0, 0]);

  const span = Math.max(...b.hi.map((v, k) => v - b.lo[k])), g = span / 360, bodies = s.bodies, units = groups.map((items) => unit(items.map((i) => bodies[i]), items, b.lo, g, m.items[items[0]].type)), n = units.length, mid = b.lo.map((v, k) => (v + b.hi[k]) / 2) as Vec, half = b.hi.map((v, k) => Math.max(1, (v - b.lo[k]) / 2)), size = (u: Unit) => u.hi.reduce((a, v, k) => a * Math.max(1, v - u.lo[k]), 1), made = (u: Unit) => u.items.length === 1 && m.items[u.items[0]].how !== "buy" && m.links[m.items[u.items[0]].link].parent < 0;
  // The piece everything else hangs on stays put: the biggest thing you make that is part of the main body.
  const base = units.map((u, i) => ({ i, v: size(u) * (made(u) ? 1000 : 1) })).sort((p, q) => q.v - p.v)[0].i, left = new Set(units.map((_, i) => i)), order: { i: number; axis: number; way: 1 | -1; round: number }[] = [], slack = Math.max(g * 0.6, 0.6); left.delete(base);
  /** What sits in something that closes round it. */
  const within = units.map((u, i) => units.some((q, j) => j !== i && q.lo.every((v, k) => v <= u.lo[k] + slack && q.hi[k] >= u.hi[k] - slack)));
  /** Share of a unit that would run into another on its way out, and the share that lies flat against one behind it. */
  const shut = new Map<number, number>(), rests = new Map<number, number>(), keyOf = (i: number, j: number, axis: number, way: 1 | -1) => ((i * n + j) * 3 + axis) * 2 + (way > 0 ? 1 : 0), blocked = (i: number, j: number, axis: number, way: 1 | -1): number => { const key = keyOf(i, j, axis, way), had = shut.get(key); if (had !== undefined) return had; const p = units[i].maps[axis], q = units[j].maps[axis]; let hit = 0, met = 0; for (let y = Math.max(p.y, q.y); y < Math.min(p.y + p.h, q.y + q.h); y++) for (let x = Math.max(p.x, q.x); x < Math.min(p.x + p.w, q.x + q.w); x++) { const a = (y - p.y) * p.w + x - p.x, c = (y - q.y) * q.w + x - q.x; if (p.hi[a] < p.lo[a] || q.hi[c] < q.lo[c]) continue; const past = way > 0 ? q.hi[c] - p.lo[a] : p.hi[a] - q.lo[c]; if (past > slack) hit++; else if (past > -slack) met++; } const out = hit / Math.max(1, p.cells); shut.set(key, out); rests.set(key, met / Math.max(1, p.cells)); return out; };
  for (let round = 0; left.size && round < 60; round++) {
    const free: typeof order = [], here = [...left, base]; let least = Infinity, forced: (typeof order)[number] | null = null;
    for (const i of left) { const u = units[i]; let best = -Infinity, pick: (typeof order)[number] | null = null; for (const axis of [2, 1, 0]) for (const way of [1, -1] as const) { let worst = 0, flat = 0; for (const j of here) if (j !== i) { worst = Math.max(worst, blocked(i, j, axis, way)); flat = Math.max(flat, rests.get(keyOf(i, j, axis, way))!); if (worst > 0.5) break; } const out = (way * ((u.lo[axis] + u.hi[axis]) / 2 - mid[axis])) / half[axis], /* A pad stuck under a plate comes off downwards, even if it's nearer the plate's edge than its middle. */ score = out + (axis === 2 ? (way > 0 ? 0.35 : -0.1) : 0) + flat * 0.3; if (worst < 0.08) { if (score > best) { best = score; pick = { i, axis, way, round }; } } else { /* A cover sewn right round something could come off any way. It comes towards you, and what's in it goes away from you. */ const near = way * eye[axis] > 0, bad = worst - (score + ((axis === 2 ? near : near !== within[i]) ? 0.25 : 0)) * 0.05; if (bad < least) { least = bad; forced = { i, axis, way, round }; } } } if (pick) free.push(pick); }
    for (const f of free.length ? free : forced ? [forced] : []) { order.push(f); left.delete(f.i); } if (!free.length && !forced) break;
  }
  // Put it back in the other order, each part a clear step beyond whatever it sits on.
  return (tall) => {
  const shift = units.map((): Vec => [0, 0, 0]), placed = [base], away: Vec[] = m.items.map(() => [0, 0, 0]);
  for (let r = Math.max(0, ...order.map((o) => o.round)); r >= 0; r--) {
    // Matching parts move together, the ones nearest the middle first, so later ones clear them.
    const sets = new Map<string, typeof order>(); for (const o of order) if (o.round === r) { const u = units[o.i], key = `${plain(u.type)}/${u.items.length}/${o.axis}/${m.items[u.items[0]].link ? "" : o.way}`, had = sets.get(key); if (had) had.push(o); else sets.set(key, [o]); }
    const out = (l: typeof order) => l.reduce((a, o) => a + (o.way * (units[o.i].lo[o.axis] + units[o.i].hi[o.axis] - 2 * mid[o.axis])) / half[o.axis], 0) / l.length;
    for (const set of [...sets.values()].sort((p, q) => out(p) - out(q))) {
    const moves = set.map((o) => {
      const u = units[o.i], p = u.maps[o.axis], [B, C] = AXES[o.axis], gap = Math.max(5, span * 0.045) * (o.axis === 2 ? tall : 1); let seat = base, close = Infinity;
      for (const j of placed) { const q = units[j].maps[o.axis]; let gapTo = Infinity, count = 0; for (let y = Math.max(p.y, q.y); y < Math.min(p.y + p.h, q.y + q.h); y++) for (let x = Math.max(p.x, q.x); x < Math.min(p.x + p.w, q.x + q.w); x++) { const a = (y - p.y) * p.w + x - p.x, c = (y - q.y) * q.w + x - q.x; if (p.hi[a] < p.lo[a] || q.hi[c] < q.lo[c]) continue; count++; gapTo = Math.min(gapTo, Math.abs(o.way > 0 ? p.lo[a] - q.hi[c] : q.lo[c] - p.hi[a])); } if (count && gapTo - Math.min(1, count / p.cells) < close) { close = gapTo - Math.min(1, count / p.cells); seat = j; } }
      const from = [...shift[seat]] as Vec; let need = gap; for (const j of placed) { const q = units[j].maps[o.axis], dx = Math.round((from[B] - shift[j][B]) / g), dy = Math.round((from[C] - shift[j][C]) / g), along = from[o.axis] - shift[j][o.axis]; for (let y = Math.max(p.y + dy, q.y); y < Math.min(p.y + dy + p.h, q.y + q.h); y++) for (let x = Math.max(p.x + dx, q.x); x < Math.min(p.x + dx + p.w, q.x + q.w); x++) { const a = (y - dy - p.y) * p.w + x - dx - p.x, c = (y - q.y) * q.w + x - q.x; if (p.top[a] < p.low[a] || q.top[c] < q.low[c]) continue; need = Math.max(need, (o.way > 0 ? q.top[c] - p.low[a] - along : p.top[a] - q.low[c] + along) + gap); } }
      return { o, from, need };
    });
    const far = Math.max(...moves.map((q) => q.need)); for (const q of moves) { const d: Vec = [...q.from]; d[q.o.axis] += q.o.way * far; shift[q.o.i] = d; } for (const q of moves) placed.push(q.o.i);
    }
  }
  units.forEach((u, i) => u.items.forEach((k) => (away[k] = shift[i]))); return away;
  };
}

function unit(bodies: Body[], items: number[], from: Vec, g: number, type: string): Unit {
  const lo: Vec = [Infinity, Infinity, Infinity], hi: Vec = [-Infinity, -Infinity, -Infinity], pts = bodies.map(({ s, R, at }) => { const p = s.positions, w = new Float64Array(p.length); for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { const v = (w[i + k] = R[k * 3] * p[i] + R[k * 3 + 1] * p[i + 1] + R[k * 3 + 2] * p[i + 2] + at[k]); if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } return w; });
  const maps = AXES.map(([B, C], axis): Relief => {
    const x = Math.floor((lo[B] - from[B]) / g), y = Math.floor((lo[C] - from[C]) / g), w = Math.floor((hi[B] - from[B]) / g) - x + 1, h = Math.floor((hi[C] - from[C]) / g) - y + 1, L = new Float32Array(w * h).fill(Infinity), H = new Float32Array(w * h).fill(-Infinity), put = (c: number, r: number, z: number) => { if (c < 0 || r < 0 || c >= w || r >= h) return; const k = r * w + c; if (z < L[k]) L[k] = z; if (z > H[k]) H[k] = z; }; let cells = 0;
    bodies.forEach(({ s }, n) => { const q = pts[n], t = s.triangles; for (let i = 0; i < t.length; i += 3) { const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, ax = (q[a + B] - from[B]) / g - x, ay = (q[a + C] - from[C]) / g - y, bx = (q[b + B] - from[B]) / g - x, by = (q[b + C] - from[C]) / g - y, cx = (q[c + B] - from[B]) / g - x, cy = (q[c + C] - from[C]) / g - y, area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(area) < 1e-9) continue; for (let r = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), r1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy) - 0.5)); r <= r1; r++) for (let k = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), k1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)); k <= k1; k++) { const X = k + 0.5, Y = r + 0.5, u = ((X - ax) * (cy - ay) - (cx - ax) * (Y - ay)) / area, v = ((bx - ax) * (Y - ay) - (X - ax) * (by - ay)) / area; if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) continue; put(k, r, q[a + axis] + u * (q[b + axis] - q[a + axis]) + v * (q[c + axis] - q[a + axis])); } } });
    for (let k = 0; k < w * h; k++) if (H[k] >= L[k]) cells++;
    // Something thinner than a cell still has to count for something.
    if (cells < 4) { pts.forEach((q) => { for (let i = 0; i < q.length; i += 3) put(Math.floor((q[i + B] - from[B]) / g) - x, Math.floor((q[i + C] - from[C]) / g) - y, q[i + axis]); }); cells = 0; for (let k = 0; k < w * h; k++) if (H[k] >= L[k]) cells++; }
    return { x, y, w, h, lo: L, hi: H, low: brim(L, w, h, -1), top: brim(H, w, h, 1), cells };
  });
  return { items, lo, hi, maps, type };
}
/** Level each cell would fill to if it had to spill over a rim: the lowest of the highest points met going left, right, up and down. */
function brim(m: Float32Array, w: number, h: number, sign: 1 | -1): Float32Array {
  const out = new Float32Array(w * h), v = (k: number) => m[k] * sign, rim = new Float32Array(w * h).fill(Infinity), sweep = (from: number, by: number, n: number) => { let top = -Infinity; for (let i = 0, k = from; i < n; i++, k += by) { top = Math.max(top, v(k)); rim[k] = Math.min(rim[k], top); } };
  for (let y = 0; y < h; y++) { sweep(y * w, 1, w); sweep(y * w + w - 1, -1, w); } for (let x = 0; x < w; x++) { sweep(x, w, h); sweep(x + (h - 1) * w, -w, h); } for (let k = 0; k < w * h; k++) out[k] = Math.max(v(k), rim[k]) * sign; return out;
}
