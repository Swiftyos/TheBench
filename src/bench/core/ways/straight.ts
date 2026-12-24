// Something straight that floats, with pushes along it: one stick or one rod. How hard it works, how far it bends and how near it is to bowing out, by the sums in any book on beams, so every size a shop sells can be tried in a blink.
// Nothing holds it down: whatever the pushes leave over speeds it up, and it feels that as weight spread along it. These sums only choose. The finished part is proved in the engine, in finer pieces.
// mm, N, N·m, MPa and GPa, kg/m³.
import { cross, dot, len, mul, sub, type Vec } from "../../sim/engine";
import type { Case } from "../types";

/** How many times its load it has to stand before it bows out sideways, as in engine/src/sticks.rs. */
export const BOWS = 2.5;
/** A section: its area, how hard it is to bend about its two ways across (`i[0]` about the first), how far out it goes along each, mm³ against twisting, and how much more the middle of it shears than the whole on average. */
export type Section = { a: number; i: [number, number]; c: [number, number]; twist: number; slides: number; round: boolean };
/** `v` and `w`: how wide it is along its two ways across. Twisting is Roark's sum for a solid bar. */
export function oblong(v: number, w: number): Section { const [b, h] = v < w ? [v, w] : [w, v], q = b / h; return { a: v * w, i: [(v * w ** 3) / 12, (w * v ** 3) / 12], c: [v / 2, w / 2], twist: (h * b * b) / (3 * (1 + 0.6095 * q + 0.8865 * q ** 2 - 1.8023 * q ** 3 + 0.91 * q ** 4)), slides: 1.5, round: false }; }
/** A rod, or a tube if it has a wall. */
export function circle(d: number, wall = d / 2): Section { const e = Math.max(0, d - 2 * wall), i = (Math.PI / 64) * (d ** 4 - e ** 4), solid = e === 0; return { a: (Math.PI / 4) * (d * d - e * e), i: [i, i], c: [d / 2, d / 2], twist: (4 * i) / d, slides: solid ? 4 / 3 : 2, round: true }; }
/** A hole through it: how far along from its middle, how wide, how far off its middle line, and which of its ways across the hole runs along. */
export type Gap = { s: number; d: number; off: number; way: 0 | 1 };
/** `u` runs along it, `v` and `w` across. `mid` is its middle. */
export type Straight = { u: Vec; v: Vec; w: Vec; mid: Vec; long: number; sec: Section; gaps: readonly Gap[] };
export type Stuffed = { e: number; g: number; rho: number; /** What it may be worked at for a while and for good, MPa, all margins in, and the share of that it may take in shear. */ ok: number; long: number; shear: number; /** The same for being pulled from end to end. All of it if left out, as for metal. */ pulled?: number; /** How many times as far it ends up sagging when a push stays on for good. */ creeps?: number };
export type Worked = { /** How much of what it may bear is used, and in which moment. */ share: number; at: number; /** The same for bowing out: 1 is as near as it may come. */ bows: number; bowsAt: number; /** How far each pair moves, mm, and when. */ far: number[]; farAt: number[] };

/** How much harder what's left beside some holes works than the whole section would: pulled, and bent the way the holes cut into. `l`: each hole's middle, from the middle of this width, and how wide it is. */
export function beside(wide: number, l: readonly { off: number; d: number }[]): [flat: number, deep: number] {
  const half = wide / 2, bits: [number, number][] = []; let at = -half; for (const { off, d } of [...l].sort((a, b) => a.off - b.off)) { const a = Math.min(half, off - d / 2); if (a > at) bits.push([a - at, (a + at) / 2]); at = Math.max(at, off + d / 2); } if (at < half) bits.push([half - at, (half + at) / 2]);
  const a = bits.reduce((s, b) => s + b[0], 0); if (a < 0.02 * wide) return [50, 50]; const mid = bits.reduce((s, b) => s + b[0] * b[1], 0) / a, i = bits.reduce((s, [h, c]) => s + h ** 3 / 12 + h * (c - mid) ** 2, 0); return [wide / a, (wide * wide) / 6 / (i / (half + Math.abs(mid)))];
}
/** `at`: where each hold's pushes act. */
export function worked(b: Straight, at: readonly Vec[], cases: readonly Case[], m: Stuffed, still: readonly { a: number; b: number }[] = []): Worked {
  const h = b.long / 2, L = b.long, { a, i, c, twist, slides, round } = b.sec, kg = m.rho * a * L * 1e-9, spot = at.map((p) => { const r = sub(p, b.mid); return [dot(r, b.u), dot(r, b.v), dot(r, b.w)]; }), local = (v: Vec) => [dot(v, b.u), dot(v, b.v), dot(v, b.w)], cap = (x: number) => Math.min(h, Math.max(-h, x)), out: Worked = { share: 0, at: 0, bows: 0, bowsAt: 0, far: still.map(() => 0), farAt: still.map(() => 0) };
  // Where to look: just before and just after everything that pushes, half way between, at both edges of every hole, and every eighth of the way, since a stick that's thrown can bend most where nothing touches it. A hole makes its whole width weaker.
  const s = spot.map((p) => cap(p[0])), marks = [...new Set([...s, ...b.gaps.flatMap((g) => [g.s - g.d / 2, g.s, g.s + g.d / 2])].map((x) => Math.round(cap(x) * 1e4) / 1e4))].sort((x, y) => x - y), look = [...new Set([...marks, ...marks.slice(1).map((x, k) => (x + marks[k]) / 2), ...[-3, -2, -1, 0, 1, 2, 3].map((k) => (k * h) / 4)])].sort((x, y) => x - y), wide = [2 * c[0], 2 * c[1]];
  /** Pulled, bent about v, bent about w, and shear: how much more each comes to there. */ const less = look.map((x) => { const o = [1, 1, 1, 1]; for (const g of b.gaps) { if (Math.abs(x - g.s) > g.d / 2 + 1e-6) continue; const k = g.way ? 0 : 1, [flat, deep] = beside(wide[k], b.gaps.filter((q) => q.way === g.way && Math.abs(q.s - g.s) < (q.d + g.d) / 2)); o[0] = Math.max(o[0], flat); o[k ? 1 : 2] = Math.max(o[k ? 1 : 2], deep); o[k ? 2 : 1] = Math.max(o[k ? 2 : 1], flat); o[3] = Math.max(o[3], flat); } return o; });
  const euler = (Math.PI ** 2 * m.e * 1000 * Math.min(...i)) / Math.max(1, Math.max(...s) - Math.min(...s)) ** 2, N = still.length ? 48 : 0;
  for (const [n, q] of cases.entries()) {
    const on = q.on.map((o) => ({ s: s[o.hold], p: spot[o.hold], f: local(o.f), m: local(o.m).map((v) => v * 1000) })), F = [0, 0, 0], M = [0, 0, 0]; for (const o of on) for (let k = 0; k < 3; k++) { F[k] += o.f[k]; M[k] += o.p[(k + 1) % 3] * o.f[(k + 2) % 3] - o.p[(k + 2) % 3] * o.f[(k + 1) % 3] + o.m[k]; }
    // What it feels, N for each mm of it: the same all along for its speeding up, and more towards its ends for its turning. Spinning pulls it outwards.
    const spin = local(q.own.spin), k = (kg / L) * 1e-3, A = F.map((v) => -v / L), J = (L ** 3) / 12, wt = spin[1] ** 2 + spin[2] ** 2, B = [k * wt, -M[2] / J, M[1] / J];
    /** Everything on one side of `x`, added up: pushes, and twists about the cut, N·mm. `with`: whatever pushes just there counts as well. */
    const cutAt = (x: number, full: boolean) => { const R = [0, 0, 0], Q = [0, 0, 0]; for (const o of on) if (o.s < x - 1e-6 || (full && o.s < x + 1e-6)) { const r = [o.p[0] - x, o.p[1], o.p[2]]; for (let j = 0; j < 3; j++) { R[j] += o.f[j]; Q[j] += r[(j + 1) % 3] * o.f[(j + 2) % 3] - r[(j + 2) % 3] * o.f[(j + 1) % 3] + o.m[j]; } } const one = -((x + h) ** 2) / 2, two = -(x ** 3) / 6 + (x * h * h) / 2 + h ** 3 / 3; for (let j = 0; j < 3; j++) R[j] += A[j] * (x + h) + (B[j] * (x * x - h * h)) / 2; Q[0] -= (M[0] * (x + h)) / L; Q[1] -= A[2] * one + B[2] * two; Q[2] += A[1] * one + B[1] * two; return { R, Q }; };
    const may = q.long ? m.long : m.ok; let squeeze = 0;
    for (const [j, x] of look.entries()) for (const full of [false, true]) { const { R, Q } = cutAt(x, full), z = less[j], one = (Math.abs(Q[1]) * c[1] * z[1]) / i[0], two = (Math.abs(Q[2]) * c[0] * z[2]) / i[1], /* Pulled and bent at once: each against its own limit, and the two added (Eurocode 5, 6.2.3). */ pull = ((Math.abs(R[0]) / a) * z[0]) / (R[0] < 0 ? (m.pulled ?? 1) : 1) + (round ? Math.hypot(one, two) : one + two), tear = Math.abs(Q[0]) / twist + ((slides * Math.hypot(R[1], R[2])) / a) * z[3], v = Math.hypot(pull / may, tear / (m.shear * may)); if (v > out.share) { out.share = v; out.at = n; } squeeze = Math.max(squeeze, R[0]); }
    const near = (BOWS * squeeze) / euler; if (near > out.bows) { out.bows = near; out.bowsAt = n; }
    if (!N) continue;
    // How it bends: its curve added up twice, and the bit it gives in shear. Then how far one place is from where the others say it should be.
    const step = L / N, bend = Array.from({ length: N + 1 }, (_, j) => cutAt(-h + j * step, true).Q), down = [1, 2].map((w) => { const EI = m.e * 1000 * i[w - 1], GA = m.g * 1000 * a * (round ? 0.9 : 5 / 6), y: number[] = [0]; let slope = 0; for (let j = 1; j <= N; j++) { const p = bend[j - 1][w] / EI, r = bend[j][w] / EI; y.push(y[j - 1] + slope * step + ((2 * p + r) * step * step) / 6); slope += ((p + r) * step) / 2; } return y.map((v, j) => v - bend[j][w] / GA); });
    const where = s.map((x) => { const t = (x + h) / step, j = Math.min(N - 1, Math.floor(t)); return down.map((y) => y[j] + (y[j + 1] - y[j]) * (t - j)); });
    for (const [j, z] of still.entries()) { const rest = s.flatMap((_, k) => (k === z.a ? [] : [k])), mean = rest.reduce((v, k) => v + s[k], 0) / rest.length, size = rest.reduce((v, k) => v + (s[k] - mean) ** 2, 0), far = Math.hypot(...[0, 1].map((w) => { const my = rest.reduce((v, k) => v + where[k][w], 0) / rest.length, turn = size > 1 ? rest.reduce((v, k) => v + (s[k] - mean) * (where[k][w] - my), 0) / size : 0; return where[z.a][w] - where[z.b][w] - turn * (s[z.a] - s[z.b]); })) * (q.long ? (m.creeps ?? 1) : 1); if (far > out.far[j]) { out.far[j] = far; out.farAt[j] = n; } }
  }
  return out;
}
/** What's left of a way once it's made square to these. */
export const squareTo = (v: Vec, ...l: Vec[]): Vec => l.reduce((a, u) => sub(a, mul(u, dot(a, u))), v);
/** Two ways across this one: the first as near to `up` as it gets. */
export const across = (u: Vec, up?: Vec): [Vec, Vec] => { const seed: Vec = up && len(squareTo(up, u)) > 0.2 ? up : Math.abs(u[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], v = squareTo(seed, u), one = mul(v, 1 / len(v)); return [one, cross(u, one)]; };
