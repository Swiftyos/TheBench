// Moves a wall of a part that's already been drawn, by changing the piece of the drawing it came from. So a hole stays a hole, only bigger, and the drawings give its new size.
import { add, euler, flip, sub, turned, type Vec } from "../sim/engine";
import type { Solid, V2 } from "./solid";

/** One spot on a wall, and the way the wall faces: out of the part, into the gap. */
export type Wall = { p: Vec; w: Vec };
type Got = {
  s: Solid;
  /** How many pieces of the drawing were changed. */ hits: number;
  /** How wide a round one was, and is now. */ wide?: [number, number];
  /** The same for a square one, for each side that changed. */ sides?: [number, number][];
};

/** How far off a wall a spot may be and still count as on it, mm. */
const NEAR = 0.04;
const mid = (l: number[]) => (Math.min(...l) + Math.max(...l)) / 2;
/** A closed outline that's really a circle. */
const ring = (l: V2[]) => {
  const x = l.reduce((a, p) => a + p[0], 0) / l.length,
    y = l.reduce((a, p) => a + p[1], 0) / l.length,
    r = l.reduce((a, p) => a + Math.hypot(p[0] - x, p[1] - y), 0) / l.length;
  return l.length >= 8 && l.every((p) => Math.abs(Math.hypot(p[0] - x, p[1] - y) - r) < r * 0.02) ? { x, y, r } : undefined;
};
/** How far a spot is from the nearest side of an outline. */
const offLine = (l: V2[], x: number, y: number) =>
  Math.min(
    ...l.map((a, i) => {
      const b = l[(i + 1) % l.length],
        d = [b[0] - a[0], b[1] - a[1]],
        t = Math.max(0, Math.min(1, ((x - a[0]) * d[0] + (y - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1)));
      return Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t);
    }),
  );
/** An outline with the sides these spots are on moved. What's round those sides stretches to follow. */
function outline(l: V2[], on: { x: number; y: number; u: number; v: number }[], by: number): V2[] | undefined {
  const mine = on.filter((q) => offLine(l, q.x, q.y) < NEAR);
  if (!mine.length) return;
  const c = ring(l);
  if (c) {
    const out = mine.reduce((a, q) => a + (Math.sign(q.u * (q.x - c.x) + q.v * (q.y - c.y)) || 0), 0) / mine.length,
      k = (c.r - out * by) / c.r;
    return Math.abs(out) < 0.5 || k <= 0 ? undefined : l.map(([x, y]) => [c.x + (x - c.x) * k, c.y + (y - c.y) * k]);
  }
  // Each way that a good share of the spots face is one side.
  const ways: { u: number; v: number; n: number }[] = [];
  for (const q of mine) {
    const long = Math.hypot(q.u, q.v) || 1,
      had = ways.find((w) => w.u * q.u + w.v * q.v > 0.995 * long);
    if (had) had.n++;
    else ways.push({ u: q.u / long, v: q.v / long, n: 1 });
  }
  const sides = ways.filter((w) => w.n >= Math.max(2, mine.length * 0.12) || ways.length < 3);
  if (!sides.length) return;
  return l.map(([x, y]) => {
    const to: V2 = [x, y];
    for (const { u, v } of sides) {
      const all = l.map((p) => p[0] * u + p[1] * v),
        wall = mine.find((q) => q.u * u + q.v * v > 0.9)!,
        half = Math.sign(wall.x * u + wall.y * v - mid(all)) || 1;
      if ((x * u + y * v - mid(all)) * half > 1e-6) {
        to[0] -= u * by;
        to[1] -= v * by;
      }
    }
    return to;
  });
}
/** Moves every wall the spots are on `by` mm back into the part, or out of it if it's under nought. */
export function nudged(s: Solid, walls: Wall[], by: number): Got {
  const none = { s, hits: 0 };
  if (!walls.length || ("by" in s && s.by)) return none;
  const R = euler(s.turn ?? [0, 0, 0]),
    back = flip(R),
    here = walls.map((q) => ({ p: turned(back, sub(q.p, s.at ?? [0, 0, 0])), w: turned(back, q.w) }));
  if (s.k === "box") {
    const size = [...s.size] as Vec;
    let at = s.at ?? [0, 0, 0],
      hits = 0;
    for (const k of [0, 1, 2])
      for (const f of [1, -1]) {
        const on = here.filter((q) => Math.abs(q.w[k]) > 0.985 && Math.abs(q.p[k] - (f * s.size[k]) / 2) < NEAR && [0, 1, 2].every((j) => j === k || Math.abs(q.p[j]) < s.size[j] / 2 + NEAR));
        if (!on.length) continue;
        const e = -Math.sign(on.reduce((a, q) => a + q.w[k], 0)) * f * by,
          d: Vec = [0, 0, 0];
        if (size[k] + e < 0.05) continue;
        size[k] += e;
        d[k] = (f * e) / 2;
        at = add(at, turned(R, d));
        hits++;
      }
    const sides = [0, 1, 2].filter((k) => size[k] !== s.size[k]).map((k): [number, number] => [s.size[k], size[k]]);
    return hits ? { s: { ...s, size, at }, hits, sides } : none;
  }
  if (s.k === "rod") {
    const n = s.n ?? 12,
      on = here.filter((q) => {
        const far = Math.hypot(q.p[0], q.p[1]),
          r = s.r + ((s.r2 ?? s.r) - s.r) * (q.p[2] / s.len + 0.5);
        return Math.abs(q.w[2]) < 0.5 && Math.abs(q.p[2]) < s.len / 2 + NEAR && far < r + NEAR && far > r * Math.cos(Math.PI / n) - NEAR;
      });
    if (!on.length) return none;
    const out = on.reduce((a, q) => a + Math.sign(q.w[0] * q.p[0] + q.w[1] * q.p[1]), 0) / on.length,
      r = s.r - out * by;
    return Math.abs(out) < 0.5 || r < 0.05 ? none : { s: { ...s, r, ...(s.r2 === undefined ? {} : { r2: Math.max(0.05, s.r2 - out * by) }) }, hits: 1, wide: [s.r * 2, r * 2] };
  }
  if (s.k === "plate") {
    const on = here.filter((q) => Math.abs(q.w[2]) < 0.3 && q.p[2] > -NEAR && q.p[2] < s.t + NEAR).map((q) => ({ x: q.p[0], y: q.p[1], u: q.w[0], v: q.w[1] }));
    if (!on.length) return none;
    const line = outline(s.line, on, by),
      holes = (s.holes ?? []).map((h) => outline(h, on, by)),
      hits = (line ? 1 : 0) + holes.filter(Boolean).length,
      n = holes.findIndex(Boolean),
      [was, now] = n >= 0 ? [ring(s.holes![n]), ring(holes[n]!)] : line ? [ring(s.line), ring(line)] : [];
    return hits ? { s: { ...s, line: line ?? s.line, ...(s.holes ? { holes: s.holes.map((h, i) => holes[i] ?? h) } : {}) }, hits, ...(was && now ? { wide: [was.r * 2, now.r * 2] as [number, number] } : {}) } : none;
  }
  if (s.k === "spin") {
    const on = here.filter((q) => Math.abs(q.w[2]) < 0.5).map((q) => ({ r: Math.hypot(q.p[0], q.p[1]), z: q.p[2], out: Math.sign(q.w[0] * q.p[0] + q.w[1] * q.p[1]) })),
      slack = 1 - Math.cos(Math.PI / (s.n ?? 24));
    let hits = 0;
    const move = s.line.map(() => 0);
    s.line.forEach((a, i) => {
      const j = (i + 1) % s.line.length,
        b = s.line[j];
      if (Math.abs(a[1] - b[1]) < 0.05 || Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1])) return;
      const mine = on.filter((q) => {
        const t = (q.z - a[1]) / (b[1] - a[1]),
          r = a[0] + (b[0] - a[0]) * t;
        return t > -0.01 && t < 1.01 && q.r < r + NEAR && q.r > r - r * slack - NEAR;
      });
      if (!mine.length) return;
      const out = Math.sign(mine.reduce((x, q) => x + q.out, 0));
      if (!out) return;
      hits++;
      move[i] = move[j] = -out * by;
    });
    return hits ? { s: { ...s, line: s.line.map(([r, z], i): V2 => [Math.max(0, r + move[i]), z]) }, hits } : none;
  }
  if (!("of" in s) || s.k === "shell") return none;
  // What's drawn on a face is measured from that face, so only the face's own shape can be looked at from here.
  let hits = 0,
    wide: Got["wide"],
    sides: Got["sides"];
  const of = s.of.map((x, i) => {
    if (s.k === "face" && i) return x;
    const got = nudged(x, here, by);
    hits += got.hits;
    wide ??= got.wide;
    sides ??= got.sides;
    return got.s;
  });
  return hits ? { s: { ...s, of } as Solid, hits, ...(wide ? { wide } : {}), ...(sides ? { sides } : {}) } : none;
}
