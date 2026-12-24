// Whether the wings hold: strength and bend in a hard pull-up, and the three ways air and springiness gang up on a wing. It can twist off (divergence), its ailerons can work backwards (reversal), or it can flap itself to bits (flutter).
// A half wing is a beam fixed at the root. It bends and twists in a few smooth shapes, and the air on each slice follows thin-wing theory with the lag of its own wake (Theodorsen, in R. T. Jones's form, which turns it all into plain equations with roots).
// The Goland wing in tests/airHolds.test.ts is the standard check on sums like these.
import type { Built } from "../machine/model";
import { wallOf, type Surface } from "../machine/families/wings";
import { STUFF } from "../machine/stuff";
import { finding, type Finding } from "../lab/finding";
import type { Cx } from "../lab/control";
import type { Engine, Vec } from "../sim/engine";
import { G } from "./mission";

/** One slice of a half wing. Metres, kilograms, newtons. */
export type Slice = { y: number; dy: number; /** Chord. */ c: number; /** Stiffness in bending and in twist, N m². */ EI: number; GJ: number; /** Kilograms a metre, how far its weight sits behind the spar, and its spin inertia about the spar, kg m. */ m: number; x: number; I: number };
/** Things bolted to it: how far out, how heavy, how far behind the spar, and their own inertia about the spar. */
export type Lump = { y: number; kg: number; x: number; I: number };
export type Half = { L: number; slices: Slice[]; lumps: Lump[]; /** Where the spar is, share of the chord from the front. */ ea: number; /** Lift for each radian of a slice. */ slope: number };

/** Every root of a square table: Hessenberg form, then shifted QR on complex numbers until each one drops out. */
export function eigen(A0: number[][]): Cx[] {
  const n = A0.length, re = A0.map((r) => Float64Array.from(r)), im = A0.map(() => new Float64Array(n));
  for (let k = 1; k < n - 1; k++) { let p = k; for (let i = k + 1; i < n; i++) if (Math.abs(re[i][k - 1]) > Math.abs(re[p][k - 1])) p = i; if (!re[p][k - 1]) continue; if (p !== k) { [re[p], re[k]] = [re[k], re[p]]; for (const r of re) [r[p], r[k]] = [r[k], r[p]]; } for (let i = k + 1; i < n; i++) { const f = re[i][k - 1] / re[k][k - 1]; if (!f) continue; for (let j = k - 1; j < n; j++) re[i][j] -= f * re[k][j]; for (const r of re) r[k] += f * r[i]; } }
  const out: Cx[] = []; let hi = n - 1, it = 0; const cs = new Float64Array(n), sr = new Float64Array(n), si = new Float64Array(n);
  while (hi >= 0) {
    let l = hi; while (l > 0) { const s = Math.hypot(re[l][l], im[l][l]) + Math.hypot(re[l - 1][l - 1], im[l - 1][l - 1]) || 1; if (Math.hypot(re[l][l - 1], im[l][l - 1]) < 1e-15 * s) { re[l][l - 1] = im[l][l - 1] = 0; break; } l--; }
    if (l === hi || it > 400) { out.push([re[hi][hi], im[hi][hi]]); hi--; it = 0; continue; } it++;
    // The shift is the root of the last two by two nearest its corner, with a kick now and then in case it goes round in circles.
    let mr = re[hi][hi], mi = im[hi][hi]; if (it % 11 === 10) mr += Math.abs(re[hi][hi - 1]); else { const [ar, ai, br, bi, cr, ci, dr, di] = [re[hi - 1][hi - 1], im[hi - 1][hi - 1], re[hi - 1][hi], im[hi - 1][hi], re[hi][hi - 1], im[hi][hi - 1], re[hi][hi], im[hi][hi]], hr = (ar - dr) / 2, hj = (ai - di) / 2, qr = hr * hr - hj * hj + br * cr - bi * ci, qi = 2 * hr * hj + br * ci + bi * cr, q = Math.hypot(qr, qi); let sR = Math.sqrt((q + qr) / 2), sI = Math.sqrt((q - qr) / 2) * (qi < 0 ? -1 : 1); if (hr * sR + hj * sI > 0) { sR = -sR; sI = -sI; } mr = dr + hr + sR; mi = di + hj + sI; }
    for (let i = l; i <= hi; i++) { re[i][i] -= mr; im[i][i] -= mi; }
    for (let k = l; k < hi; k++) { const a = Math.hypot(re[k][k], im[k][k]), b = Math.hypot(re[k + 1][k], im[k + 1][k]), r = Math.hypot(a, b) || 1e-300; const pr = a ? re[k][k] / a : 1, pi = a ? im[k][k] / a : 0; cs[k] = a / r; const xr = re[k + 1][k], xi = im[k + 1][k]; sr[k] = (pr * xr + pi * xi) / r; si[k] = (pi * xr - pr * xi) / r; for (let j = k; j < n; j++) { const ur = re[k][j], ui = im[k][j], vr = re[k + 1][j], vi = im[k + 1][j]; re[k][j] = cs[k] * ur + sr[k] * vr - si[k] * vi; im[k][j] = cs[k] * ui + sr[k] * vi + si[k] * vr; re[k + 1][j] = cs[k] * vr - (sr[k] * ur + si[k] * ui); im[k + 1][j] = cs[k] * vi - (sr[k] * ui - si[k] * ur); } }
    for (let k = l; k < hi; k++) for (let i = 0; i <= Math.min(hi, k + 1); i++) { const ur = re[i][k], ui = im[i][k], vr = re[i][k + 1], vi = im[i][k + 1]; re[i][k] = cs[k] * ur + sr[k] * vr + si[k] * vi; im[i][k] = cs[k] * ui + sr[k] * vi - si[k] * vr; re[i][k + 1] = cs[k] * vr - (sr[k] * ur - si[k] * ui); im[i][k + 1] = cs[k] * vi - (sr[k] * ui + si[k] * ur); }
    for (let i = l; i <= hi; i++) { re[i][i] += mr; im[i][i] += mi; }
  }
  return out;
}
/** Swaps rows until the biggest number leads, and solves for every column at once. */
function solve(A: number[][], B: number[][]): number[][] { const n = A.length, a = A.map((r, i) => [...r, ...B[i]]), w = a[0].length; for (let k = 0; k < n; k++) { let p = k; for (let i = k + 1; i < n; i++) if (Math.abs(a[i][k]) > Math.abs(a[p][k])) p = i; [a[k], a[p]] = [a[p], a[k]]; for (let i = 0; i < n; i++) if (i !== k) { const f = a[i][k] / a[k][k]; if (f) for (let j = k; j < w; j++) a[i][j] -= f * a[k][j]; } } return a.map((r, i) => r.slice(n).map((v) => v / r[i])); }

const BEND = [1.8751040687, 4.6940911329], TWIST = [Math.PI / 2, (3 * Math.PI) / 2];
/** The shapes it moves in, at a share `s` of the way out: up and down, how sharply that curves, twist, and how quickly that changes. */
type Shape = Record<"h" | "hh" | "t" | "tt", (s: number) => number>;
const shapes: Shape[] = [...BEND.map((k): Shape => { const r = (Math.cosh(k) + Math.cos(k)) / (Math.sinh(k) + Math.sin(k)); return { h: (s: number) => (Math.cosh(k * s) - Math.cos(k * s) - r * (Math.sinh(k * s) - Math.sin(k * s))) / 2, hh: (s: number) => (k * k * (Math.cosh(k * s) + Math.cos(k * s) - r * (Math.sinh(k * s) + Math.sin(k * s)))) / 2, t: () => 0, tt: () => 0 }; }), ...TWIST.map((k): Shape => ({ h: () => 0, hh: () => 0, t: (s) => Math.sin(k * s), tt: (s) => k * Math.cos(k * s) }))];
/** Its own mass and springs in those shapes. Down is plus for bending and nose up is plus for twist, as Theodorsen has it. */
function own(w: Half) {
  const n = shapes.length, M = Array.from({ length: n }, () => new Array<number>(n).fill(0)), K = M.map((r) => [...r]);
  for (const s of w.slices) { const f = s.y / w.L; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = shapes[i], b = shapes[j]; M[i][j] += s.dy * (s.m * a.h(f) * b.h(f) + s.m * s.x * (a.h(f) * b.t(f) + a.t(f) * b.h(f)) + s.I * a.t(f) * b.t(f)); K[i][j] += s.dy * ((s.EI * a.hh(f) * b.hh(f)) / w.L ** 4 + (s.GJ * a.tt(f) * b.tt(f)) / w.L ** 2); } }
  for (const p of w.lumps) { const f = Math.min(1, p.y / w.L); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = shapes[i], b = shapes[j]; M[i][j] += p.kg * a.h(f) * b.h(f) + p.kg * p.x * (a.h(f) * b.t(f) + a.t(f) * b.h(f)) + p.I * a.t(f) * b.t(f); } }
  return { M, K };
}
/** Notes it rings at in still air, hertz: the bends and the twists, lowest first. */
export function rings(w: Half): number[] { const { M, K } = own(w), n = M.length, A = solve(M, K), S = Array.from({ length: 2 * n }, (_, i) => Array.from({ length: 2 * n }, (_, j) => (i < n ? (j === i + n ? 1 : 0) : j < n ? -A[i - n][j] : 0))); return eigen(S).filter((z) => z[1] > 0).map((z) => z[1] / 2 / Math.PI).sort((a, b) => a - b); }
/** Every root of the wing with air going past at `V`. */
export function rootsAt(w: Half, V: number, rho = 1.225): Cx[] {
  const n = shapes.length, { M, K } = own(w), z = () => Array.from({ length: n }, () => new Array<number>(n).fill(0)), Mt = M.map((r) => [...r]), C = z(), Kt = K.map((r) => [...r]), Lag = [z(), z()], bRef = w.slices[Math.floor(w.slices.length * 0.7)].c / 2, A = [0.165, 0.335], beta = [0.0455, 0.3].map((x) => (x * V) / bRef);
  for (const s of w.slices) { const f = s.y / w.L, b = s.c / 2, a = 2 * w.ea - 1, k0 = Math.PI * rho * b * b * s.dy, k1 = w.slope * rho * V * b * s.dy;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const [hi, ti, hj, tj] = [shapes[i].h(f), shapes[i].t(f), shapes[j].h(f), shapes[j].t(f)];
      // Air carried along with the wing.
      Mt[i][j] += k0 * (hi * (hj - b * a * tj) - ti * (b * a * hj - b * b * (1 / 8 + a * a) * tj)); C[i][j] += k0 * (hi * V * tj + ti * V * b * (0.5 - a) * tj);
      // Lift that follows the angle, held back by the wake. `out` is what a slice's lift does to shape i, `rate` and `angle` how shape j sets it.
      const out = hi - ti * b * (a + 0.5), rate = hj + b * (0.5 - a) * tj, angle = V * tj, now = 1 - A[0] - A[1]; C[i][j] += k1 * out * rate * now; Kt[i][j] += k1 * out * (angle * now + rate * (A[0] * beta[0] + A[1] * beta[1])); A.forEach((x, l) => { Lag[l][i][j] += k1 * out * x * beta[l] * (angle - rate * beta[l]); }); } }
  // States: how far, how fast, and two memories of the wake for each shape.
  const rhs = Array.from({ length: n }, (_, i) => [...Kt[i], ...C[i], ...Lag[0][i], ...Lag[1][i]]), X = solve(Mt, rhs), N = 4 * n, S = Array.from({ length: N }, () => new Array<number>(N).fill(0));
  for (let i = 0; i < n; i++) { S[i][n + i] = 1; for (let j = 0; j < N; j++) S[n + i][j] = -X[i][j]; for (const l of [0, 1]) { S[(2 + l) * n + i][i] = 1; S[(2 + l) * n + i][(2 + l) * n + i] = -beta[l]; } } return eigen(S);
}
export type Edge = { /** Speeds where it goes wrong, m/s, or Infinity if it hasn't by `most`. */ flutter: number; twistOff: number; /** What it flutters at, hertz. */ hz: number };
/** Turns the wind up until something grows. */
export function edgeOf(w: Half, most: number, rho = 1.225, /** Damping every built structure has of its own, as a share of critical. */ own = 0): Edge {
  const grows = (V: number) => { let ring = false, lean = false, hz = 0; for (const [x, y] of rootsAt(w, V, rho)) { if (x > (Math.abs(y) > 1 ? Math.max(1e-6, own) : 1e-6) * Math.max(1, Math.abs(y))) { if (Math.abs(y) > 1) { ring = true; hz = Math.abs(y) / 2 / Math.PI; } else lean = true; } } return { ring, lean, hz }; }, out: Edge = { flutter: Infinity, twistOff: Infinity, hz: 0 }, N = 36; let was = most / 200;
  for (let i = 1; i <= N && !(Number.isFinite(out.flutter) && Number.isFinite(out.twistOff)); i++) { const V = most * (i / N), g = grows(V); for (const [k, is] of [["flutter", "ring"], ["twistOff", "lean"]] as const) if (!Number.isFinite(out[k]) && g[is]) { let lo = was, hi = V; for (let j = 0; j < 12; j++) { const mid = (lo + hi) / 2; if (grows(mid)[is]) hi = mid; else lo = mid; } out[k] = hi; if (k === "flutter") out.hz = grows(hi).hz; } was = V; }
  return out;
}
/** How much of the ailerons' roll is left at a speed, once the wing has twisted against them. Below nothing they work backwards. */
export function rollLeft(w: Half, flap: { from: number; to: number; share: number }, V: number, rho = 1.225): number {
  const q = 0.5 * rho * V * V, t = TWIST.map((k) => ({ t: (s: number) => Math.sin(k * s), tt: (s: number) => k * Math.cos(k * s) })), th = Math.acos(2 * flap.share - 1), cl = 2 * (Math.PI - th + Math.sin(th)) * (w.slope / 2 / Math.PI), cm = 0.5 * Math.sin(th) * (Math.cos(th) - 1), K = t.map(() => t.map(() => 0)), F = t.map(() => 0); let stiff = 0;
  for (const s of w.slices) { const f = s.y / w.L, e = (w.ea - 0.25) * s.c, on = f >= flap.from && f <= flap.to ? 1 : 0; stiff += on * cl * q * s.c * s.dy * s.y; t.forEach((a, i) => { F[i] += on * q * s.c * s.dy * a.t(f) * (cl * e + cm * s.c); t.forEach((b, j) => { K[i][j] += s.dy * ((s.GJ * a.tt(f) * b.tt(f)) / w.L ** 2 - q * s.c * e * w.slope * a.t(f) * b.t(f)); }); }); }
  const x = solve(K, F.map((v) => [v])).map((r) => r[0]); return 1 + w.slices.reduce((a, s) => a + q * s.c * s.dy * s.y * w.slope * (x[0] * t[0].t(s.y / w.L) + x[1] * t[1].t(s.y / w.L)), 0) / stiff;
}
// ---- a drawn wing as a beam ----
/** Twisting stiffness of carbon tube with its fibres wound round as well as along, Pa. The straight-pulled sort has about half of it. */
const WOUND = 9e9;
/** One half of a wing, from its drawing and what its parts weigh. `slope` is lift a radian for the whole wing; `lumps` is what hangs off it. */
export function halfOf(b: Built, s: Surface, slope: number, lumps: Lump[] = []): Half {
  const L = s.span / 1000, d = (s.spar ?? 0) / 1000, wall = s.spar ? (s.wall ?? wallOf(s.spar)) / 1000 : 0, mat = STUFF[s.mat], ea = 0.3, N = 40, side = (r: RegExp) => b.m.items.reduce((a, x, i) => a + (r.test(x.type) ? b.bulk[i].kg : 0), 0), one = new RegExp(`^${s.id}(-[lr])?$|^${s.id}-flap(-[lr])?$|^${s.id}-skin`), foam = side(one) / 2, tubes = side(new RegExp(`^${s.id}-spar$|^spar-(?:[lr]|\\d+-\\d+)$`)) / 2, chordAt = (f: number) => (s.chord[0] + (s.chord[1] - s.chord[0]) * f) / 1000, S = ((s.chord[0] + s.chord[1]) / 2000) * L;
  const EIt = d ? (Math.PI / 64) * (d ** 4 - (d - 2 * wall) ** 4) * STUFF.carbontube.e : 0, GJt = d ? (Math.PI / 32) * (d ** 4 - (d - 2 * wall) ** 4) * WOUND : 0, t = s.thick ?? 0.1;
  const slices = Array.from({ length: N }, (_, i): Slice => { const f = (i + 0.5) / N, c = chordAt(f), h = t * c, mf = (foam * c) / S, mt = tubes / L, /* foam bends like a solid of its own shape: I = 0.0377 c h³ and J = 0.15 c h³ for this section */ g = mat.e / 2 / (1 + mat.nu), x = (mf * (0.42 - ea) * c) / (mf + mt); return { y: f * L, dy: L / N, c, EI: EIt + mat.e * 0.0377 * c * h ** 3, GJ: GJt + g * 0.15 * c * h ** 3, m: mf + mt, x, I: mf * c * c * (0.0525 + (0.42 - ea) ** 2) }; });
  return { L, slices, lumps, ea, slope };
}
const G1 = (x: number) => (x >= 100 ? String(Math.round(x)) : x.toFixed(1));
/** Strength and stiffness of the main wing at `pull` times its weight, and the three ways air can twist it, all as findings. `fast` is the fastest it will ever go. */
export function holds(e: Engine, b: Built, w: Half, s: Surface, o: { kg: number; pull: number; fast: number; /** Lift on each slice from root to tip, any scale. */ share?: (f: number) => number; /** Kilograms that hang on the wing itself, a side, so the root never feels them. */ carried?: Lump[] }): Finding[] {
  const out: Finding[] = [], d = (s.spar ?? 0) / 1000, wall = s.spar ? (s.wall ?? wallOf(s.spar)) / 1000 : 0, share = o.share ?? ((f: number) => Math.sqrt(1 - f * f)), all = w.slices.reduce((a, x) => a + share(x.y / w.L) * x.dy, 0) * 2, need = o.kg * G * o.pull;
  if (d) {
    const pieces = 10, nodes = [{ at: [0, 0, 0] as Vec, held: 63 }, ...Array.from({ length: pieces }, (_, i) => ({ at: [0, ((i + 1) * w.L) / pieces, 0] as Vec }))], push = new Array<number>(pieces + 1).fill(0), load = (y: number, F: number) => { const p = Math.min(pieces - 1e-9, (y / w.L) * pieces), i = Math.floor(p); push[i] += F * (1 - (p - i)); push[i + 1] += F * (p - i); };
    for (const x of w.slices) load(x.y, (need * share(x.y / w.L) * x.dy) / all - x.m * x.dy * G * o.pull); for (const p of w.lumps) load(p.y, -p.kg * G * o.pull);
    const a = e.frame({ nodes, members: Array.from({ length: pieces }, (_, i) => ({ a: i, b: i + 1, kind: "tube" as const, size: [d, wall], e: STUFF.carbontube.e, g: WOUND, rho: 1550, pieces: 1 })), cases: [{ loads: push.map((F, node) => ({ node, force: [0, 0, F] as Vec })).filter((l) => l.node > 0) }], modes: 0 }), pa = Math.max(...a.cases[0].stress.map(Math.abs)), up = a.cases[0].move[pieces * 6 + 2], ok = STUFF.carbontube.ok;
    out.push(finding({ id: "hold-spar", name: "Wing spar, strength", value: pa / 1e6, limit: ok / 1e6, unit: "MPa", better: "less", says: `Pulling up at ${o.pull} times its weight, the ${s.spar} mm spar feels ${Math.round(pa / 1e6)} MPa at the root and may have ${Math.round(ok / 1e6)}.`, how: "Lift spread as the lattice has it, less the weight of the wing and what hangs on it. Beam finite elements", sums: [["Lift at that moment", `${Math.round(need)} N`], ["Tube", `${s.spar} mm outside, ${(wall * 1000).toFixed(1)} mm wall`]], limits: "Carbon tube varies a lot. Load a finished wing upside down with sandbags before you trust it." }));
    out.push(finding({ id: "hold-bend", name: "Wing spar, stiffness", value: up / w.L, limit: 0.15, unit: "of the half span", better: "less", says: `Its tips rise ${Math.round(up * 1000)} mm in that pull-up, ${((up / w.L) * 100).toFixed(0)}% of the way out. Fifteen is the most it should.`, how: "Beam finite elements" }));
  }
  const need2 = o.fast * 1.2, edge = edgeOf(w, need2 * 3), hz = rings(w), how = "Two bending and two twisting shapes of a half wing, each slice following thin-wing theory with a lagging wake (Theodorsen, Jones)", source = "Checked against the Goland wing. The 1.2 is from FAR 23.629", limits = "The root is taken as firm, and the flaps as tight on their hinges. A sloppy aileron flutters sooner, so take up every bit of play.";
  out.push(finding({ id: "hold-flutter", name: "Flutter", value: Number.isFinite(edge.flutter) ? edge.flutter : need2 * 3, limit: need2, unit: "m/s", better: "more", says: Number.isFinite(edge.flutter) ? `The wing would start to flap itself apart at ${Math.round(edge.flutter)} m/s, at ${G1(edge.hz)} beats a second. It never goes past ${Math.round(o.fast)}.` : `No flutter at any speed up to ${Math.round(need2 * 3)} m/s. It never goes past ${Math.round(o.fast)}.`, how, source, limits, sums: [["Bends at", `${G1(hz[0])} Hz`], ["Twists at", `${G1(hz.find((h) => h > hz[0] * 1.5) ?? hz.at(-1)!)} Hz`]] }));
  out.push(finding({ id: "hold-twist", name: "Wing twisting off", value: Number.isFinite(edge.twistOff) ? edge.twistOff : need2 * 3, limit: need2, unit: "m/s", better: "more", says: Number.isFinite(edge.twistOff) ? `The air would twist the wing off at ${Math.round(edge.twistOff)} m/s.` : `The air can't twist it off at any speed up to ${Math.round(need2 * 3)} m/s.`, how, source, limits }));
  if (s.flap?.split) { const left = rollLeft(w, s.flap, o.fast); out.push(finding({ id: "hold-ailerons", name: "Ailerons at full speed", value: left * 100, limit: 50, unit: "% of their roll left", better: "more", says: left > 0 ? `At ${Math.round(o.fast)} m/s the wing twists a little against them, and ${Math.round(left * 100)}% of the roll is left.` : `At ${Math.round(o.fast)} m/s the wing twists so far against them that they work backwards.`, how: "Twist of the wing under its ailerons, with thin-wing theory for the flap", source: "Bisplinghoff, Aeroelasticity", limits })); }
  return out;
}
