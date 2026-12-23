// Rings through one another: chainmail over any surface, and chains along any line. Where each ring sits comes from the rings themselves: the cloth hangs until they touch.
import type { Vec } from "../../sim/engine";
import type { Solid } from "../../machine/solid";
import { add, cross, far, sub, unit } from "./lumps";
import { solidOf, stands, sweep, type Onto } from "./strands";

const { min, max, abs, hypot, sin, cos, PI, floor } = Math, T = 2 * PI, N = 36;
const on = (c: Vec, lean: number, D: number, a: number): Vec => [c[0] + (cos(a) * D) / 2, c[1] + (sin(a) * cos(lean) * D) / 2, c[2] + (sin(a) * sin(lean) * D) / 2];
/** The nearest two rings come, middle of the wire to middle of the wire. */
const near = (a: Vec, la: number, b: Vec, lb: number, D: number): number => { let g = Infinity; for (let i = 0; i < N; i++) { const p = sub(on(a, la, D, (i / N) * T), b), v = p[1] * cos(lb) + p[2] * sin(lb), h = p[2] * cos(lb) - p[1] * sin(lb); g = min(g, hypot(hypot(p[0], v) - D / 2, h)); } return g; };
/** How many times one ring goes through the other, less how many times it comes back: 0 when they'd fall apart. */
export const through = (a: Vec, la: number, b: Vec, lb: number, D: number): number => { let k = 0, was = 0, r0 = 0; for (let i = 0; i <= N; i++) { const p = sub(on(b, lb, D, (i / N) * T), a), h = p[2] * cos(la) - p[1] * sin(la), r = hypot(p[0], p[1] * cos(la) + p[2] * sin(la)); if (i && was * h < 0 && (r + r0) / 2 < D / 2) k += was < 0 ? 1 : -1; was = h; r0 = r; } return k; };
/** How rings of this size lie when four go through each one: how far apart in a row, how far from row to row, how much they lean, in radians. Undefined when the wire is too thick for them to go through one another. */
export function mailOf(inside: number, wire: number): { across: number; row: number; lean: number } | undefined {
  const D = inside + wire, P = inside + 2 * wire, o: Vec = [0, 0, 0]; let best: { across: number; row: number; lean: number } | undefined;
  for (let deg = 15; deg <= 70; deg += 2.5) { const l = (deg * PI) / 180, ok = (q: number): boolean => { const Q = q * D; return through(o, l, [P / 2, Q, 0], -l, D) !== 0 && min(near([P / 2, Q, 0], -l, o, l, D), near([0, 2 * Q, 0], l, o, l, D), near([(3 * P) / 2, Q, 0], -l, o, l, D), near([P, 2 * Q, 0], l, o, l, D)) >= wire; }; let lo = 0.2, hi = 0.9; if (!ok(lo)) continue; for (let i = 0; i < 10; i++) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; } if (!best || lo * D > best.row) best = { across: P, row: lo * D, lean: l }; } return best;
}
/** Chainmail this wide and this high, laid on a surface. `inside` is the hole of each ring. */
export function mail(across: number, up: number, inside: number, wire: number, o: { on?: Onto; most?: number } = {}): { solid: Solid; rings: number; metres: number } | undefined {
  const g = mailOf(inside, wire); if (!g) return undefined; const put = o.on ?? stands(0), D = inside + wire, nx = max(1, floor((across - D) / g.across) + 1), ny = max(2, floor((up - D * cos(g.lean)) / g.row) + 1), each = floor((o.most ?? 60000) / (nx * ny)), K = each >= 96 ? 5 : each >= 60 ? 4 : 3, seg = max(6, min(18, floor(each / (2 * K)))), m = { p: [] as number[], t: [] as number[] }; let rings = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx - (j % 2); i++) { const u = (i - (nx - 1) / 2 + (j % 2) / 2) * g.across, v = (j - (ny - 1) / 2) * g.row, l = j % 2 ? -g.lean : g.lean; rings++; sweep(m, Array.from({ length: seg }, (_, q) => { const a = (q / seg) * T, x = cos(a) * (D / 2), y = sin(a) * (D / 2), c = put(u + x, v + y * cos(l), y * sin(l)), e = put(u + x, v + y * cos(l) - sin(l), y * sin(l) + cos(l)); return { p: c, n: unit(sub(e, c)) }; }), { wide: wire, thick: wire, closed: true, sides: K }); }
  return { solid: solidOf(m), rings, metres: (rings * PI * D) / 1000 };
}
/** Links in a row along a line, every other one turned on its side. `long` and `wide` are the outside of one link; `strip` makes them bands instead of wire. `closed`: the line comes back to where it began, and so does the chain. */
export function chain(line: Vec[], long: number, wide: number, wire: number, o: { strip?: number; most?: number; closed?: boolean } = {}): { solid: Solid; links: number; metres: number } {
  const cum = line.reduce<number[]>((a, p, i) => [...a, i ? a[i - 1] + far(p, line[i - 1]) : 0], []), L = cum[cum.length - 1], thick = o.strip ? max(0.3, wire) : wire, p0 = max(long - 2 * thick, long * 0.4), n = o.closed ? max(4, 2 * floor(L / p0 / 2 + 0.5)) : max(1, floor((L - long) / p0 + 1.001)), pitch = o.closed ? L / n : p0, at = (s: number): Vec => { let i = 1; while (i < line.length - 1 && cum[i] < s) i++; const f = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); return add(line[i - 1], sub(line[i], line[i - 1]), f); }, start = o.closed ? 0 : (L - (n - 1) * pitch) / 2, there = (s: number) => at(o.closed ? (s + L) % L : max(0, min(L, s))), seg = max(6, min(10, floor((o.most ?? 40000) / (n * 32)))), m = { p: [] as number[], t: [] as number[] }; let metres = 0;
  for (let i = 0; i < n; i++) { const s = start + i * pitch, c = at(s), d = unit(sub(there(s + long / 2), there(s - long / 2))), flat = abs(d[2]) > 0.95 ? ([1, 0, 0] as Vec) : ([0, 0, 1] as Vec), side = unit(cross(d, flat)), up = unit(cross(side, d)), w = i % 2 ? side : up, f = i % 2 ? up : side, r = (min(wide, long) - thick) / 2, half = (long - thick) / 2 - r, pts: { p: Vec; n: Vec }[] = [];
    for (const e of [1, -1]) for (let q = 0; q <= seg; q++) { const a = (q / seg - 0.5) * PI, out = add([0, 0, 0], add([0, 0, 0], d, cos(a) * e), 1), dir = add(out, w, sin(a) * e); pts.push({ p: add(add(c, d, e * half), dir, r), n: o.strip ? unit(dir) : f }); } metres += sweep(m, pts, o.strip ? { wide: o.strip, thick, flat: true, closed: true } : { wide: wire, thick: wire, closed: true, sides: 5 }) / 1000; }
  return { solid: solidOf(m), links: n, metres };
}
/** A line that hangs between two places, `sag` below the straight one in its middle. */
export const droop = (a: Vec, b: Vec, sag: number, n = 40): Vec[] => Array.from({ length: n + 1 }, (_, i): Vec => { const f = i / n, p = add(a, sub(b, a), f); return [p[0], p[1], p[2] - sag * 4 * f * (1 - f)]; });
