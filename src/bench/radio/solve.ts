// Simulates an antenna and says what it does. Wires go to the method of moments, which works out the current on every piece. Boards go to the wave solver, which steps the fields themselves through the board and the air around it. Both give back the same report.
import type { Engine } from "../sim/engine";
import { METALS, type Flat, type Made, type P3 } from "./shape";
import { back, backDb, C0, cx, db, swr, undb, type Cx } from "./sums";

/** What goes out in every direction. Angles are in steps: down from straight up, and round from +x towards +y. */
export type Ball = { down: number; round: number; /** Degrees the downward steps cover: 180, or 90 over a ground. */ top: number; /** dBi of what's put in, down × round. */ dbi: Float32Array; /** Sideways and up parts of the field, for telling how the waves shake. */ field: Float32Array };
export type Seen = {
  hz: number; ohms: number; /** What it looks like from the cable, for each frequency tried. */ sweep: { hz: number; z: Cx }[]; /** At the frequency it's for. */ z: Cx; /** Each feed's own, when there's more than one. */ zs: Cx[]; /** Decibels that come back, and standing wave ratio. */ back: number; swr: number;
  /** Where it takes power best, and the band where it's better than -10 dB, if there is one. */ best: number; band: [number, number] | null;
  /** dBi: at its strongest, counting losses in it; and once what bounces back is counted too. */ gain: number; real: number; /** dBi if nothing were lost. */ aim: number; /** Share of what goes in that comes out as waves. */ good: number;
  /** Where the losses go, as shares of what goes in. */ lost: { metal: number; parts: number; rest: number }; /** Degrees up from the horizon, and round. */ up: number; to: number; /** Degrees across the beam at half power, up and down and side to side. 360 is all round. */ wide: [number, number]; /** Decibels between front and back. */ front: number;
  /** 0 dB turns perfectly, 40 is a straight line; which way it turns; and for a straight one, how far off upright it leans, degrees. */ round: number; turns: "right" | "left" | "neither"; lean: number;
  ball: Ball; /** Amps along the wires for a watt in: ends, thickness and size at each end. */ amps?: { a: P3; b: P3; thick: number; from: number; at: [number, number]; late: [number, number] }[]; /** Amps a metre in each sheet of copper. */ skins?: { x: number[]; y: number[]; sheets: { z: number; amps: Float32Array }[] };
  how: "wires" | "waves"; /** Pieces or boxes it was cut into. */ pieces: number; ms: number;
};
export type Effort = { /** Pieces to a wave, or how fine the boxes are: 1 is usual, less is quicker. */ fine?: number; /** Hertz to look between. */ from?: number; to?: number; /** How many frequencies. */ many?: number; /** Leave out the pattern. */ blind?: boolean };
const G = (e: Engine) => e.x as unknown as Record<string, (...a: number[]) => number>;
const D = Math.PI / 180, clampDb = (x: number) => Math.max(-60, x);

// ---- wires ----
const len = (a: P3, b: P3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 1000;
/** How long the pieces can be: short against a wave, and no more of them than it can solve. */
export function piece(m: Made, hz: number, fine: number): number { const wave = C0 / hz, all = m.wires.reduce((t, w) => t + len(w.a, w.b), 0); return Math.max(wave / (36 * fine), all / (700 * Math.max(0.5, Math.min(1, fine)))); }
export type Lit = { zs: Cx[]; put: number; metal: number; parts: number; pieces: { a: P3; b: P3; r: number; from: number; i: [Cx, Cx] }[]; out?: { watts: number; top: number; down: number; round: number; field: Float64Array; half: boolean; nt: number; np: number }; near: { e: number; h: number }[] };
/** One frequency. The feeds are volts, so watts scale with their square. */
export function light(e: Engine, m: Made, hz: number, o: { long: number; nt?: number; np?: number; near?: P3[]; volts?: Cx[] }): Lit {
  const k = 0.001, t: number[] = [hz, o.long, m.over === "metal" ? 1 : m.over === "soil" ? 2 : 0, 13, 0.005, m.wires.length]; for (const w of m.wires) t.push(w.a[0] * k, w.a[1] * k, w.a[2] * k, w.b[0] * k, w.b[1] * k, w.b[2] * k, (w.thick * k) / 2, METALS[w.metal].sigma);
  t.push(m.feeds.length); m.feeds.forEach((f, i) => { const v = o.volts?.[i] ?? cx.at(f.volts, -f.late * D); t.push(f.wire, f.at, v[0], v[1]); }); t.push(m.parts.length); for (const p of m.parts) t.push(p.wire, p.at, p.ohm, p.nh * 1e-9, p.pf * 1e-12, p.side ? 1 : 0);
  const nt = o.nt ?? 0, np = o.np ?? 0; t.push(nt, np, o.near?.length ?? 0); for (const p of o.near ?? []) t.push(p[0] * k, p[1] * k, p[2] * k);
  const r = e.lend([t], (p) => e.out(G(e).wires_run(p, t.length))); let i = 5; const [n, nf, put, metal, parts] = r, zs: Cx[] = []; for (let f = 0; f < nf; f++, i += 4) zs.push(cx.div([r[i], r[i + 1]], [r[i + 2], r[i + 3]]));
  const pieces: Lit["pieces"] = []; for (let j = 0; j < n; j++, i += 12) pieces.push({ a: [r[i] * 1000, r[i + 1] * 1000, r[i + 2] * 1000], b: [r[i + 3] * 1000, r[i + 4] * 1000, r[i + 5] * 1000], r: r[i + 6] * 1000, from: r[i + 7], i: [[r[i + 8], r[i + 9]], [r[i + 10], r[i + 11]]] });
  let out: Lit["out"]; if (nt) { out = { watts: r[i], top: r[i + 1], down: r[i + 2], round: r[i + 3], field: r.slice(i + 4, i + 4 + (nt + 1) * np * 4), half: m.over !== "nothing", nt, np }; i += 4 + (nt + 1) * np * 4; } const near = (o.near ?? []).map((_, j) => ({ e: r[i + j * 2], h: r[i + j * 2 + 1] }));
  return { zs, put, metal, parts, pieces, out, near };
}
/** Volts for each feed so that every one gets its fair share of current, a quarter turn late or whatever was asked. This is what a real splitter tries to do, and rods beside each other pull on one another, so plain volts won't. */
function fair(e: Engine, m: Made, hz: number, long: number): Cx[] | undefined {
  const n = m.feeds.length; if (n < 2) return undefined; const run = (j: number) => { const t = light(e, m, hz, { long, volts: m.feeds.map((_, i) => (i === j ? [1, 0] : [1e-9, 0]) as Cx) }); return t.zs.map((z, i) => cx.div(i === j ? [1, 0] : [1e-9, 0], z)); }; const Y = Array.from({ length: n }, (_, j) => run(j)), want = m.feeds.map((f) => cx.at(f.volts, -f.late * D));
  // Solve Y v = i for the volts.
  const a = Array.from({ length: n }, (_, i) => [...Array.from({ length: n }, (_, j) => Y[j][i]), want[i]]); for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (cx.abs(a[r][c]) > cx.abs(a[p][c])) p = r; [a[c], a[p]] = [a[p], a[c]]; for (let r = 0; r < n; r++) if (r !== c) { const k = cx.div(a[r][c], a[c][c]); for (let q = c; q <= n; q++) a[r][q] = cx.sub(a[r][q], cx.mul(k, a[c][q])); } } return a.map((r, c) => cx.div(r[n], r[c]));
}

// ---- what a pattern says ----
/** Turns fields into dBi of what's put in. The strongest one is known exactly, so the rest are scaled from it. */
function shine(field: Float32Array, n: number, top: number, put: number): Float32Array { let big = 0; for (const v of field) big = Math.max(big, Math.abs(v)); for (let k = 0; k < field.length; k++) field[k] /= big || 1; const size = (k: number) => field[k * 4] ** 2 + field[k * 4 + 1] ** 2 + field[k * 4 + 2] ** 2 + field[k * 4 + 3] ** 2, dbi = new Float32Array(n); let most = 0; for (let k = 0; k < n; k++) most = Math.max(most, size(k)); const scale = (top * 4 * Math.PI) / put / Math.max(1e-30, most); for (let k = 0; k < n; k++) dbi[k] = clampDb(db(size(k) * scale)); return dbi; }
/** What the numbers in a pattern come to: where it's strongest, how wide, how quiet behind, and how the waves shake there. */
export function judge(b: Ball): Pick<Seen, "gain" | "up" | "to" | "wide" | "front" | "round" | "turns" | "lean"> {
  const { down, round: np, top } = b, at = (i: number, j: number) => b.dbi[i * np + (((j % np) + np) % np)]; let bi = 0, bj = 0, g = -Infinity; for (let i = 0; i <= down; i++) for (let j = 0; j < np; j++) { const v = at(i, j) + (i === down / (top > 91 ? 2 : 1) ? 1e-4 : 0); if (v > g + 1e-6) { g = v; bi = i; bj = j; } } g = at(bi, bj);
  const th = (bi / down) * top * D, ph = (bj / np) * 2 * Math.PI, ray: P3 = [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)], up: P3 = [Math.cos(th) * Math.cos(ph), Math.cos(th) * Math.sin(ph), -Math.sin(th)], side: P3 = [-Math.sin(ph), Math.cos(ph), 0];
  /** dBi in any direction, by blending the four nearest. */
  const look = (d: P3) => { const t = Math.acos(Math.max(-1, Math.min(1, d[2]))) / D; if (t > top + 1e-6) return -60; const i = (t / top) * down, i0 = Math.min(down - 1, Math.floor(i)), fi = i - i0, j = ((Math.atan2(d[1], d[0]) / D + 720) % 360 / 360) * np, j0 = Math.floor(j), fj = j - j0; return db(undb(at(i0, j0)) * (1 - fi) * (1 - fj) + undb(at(i0 + 1, j0)) * fi * (1 - fj) + undb(at(i0, j0 + 1)) * (1 - fi) * fj + undb(at(i0 + 1, j0 + 1)) * fi * fj); };
  /** How far either side it stays within 3 dB, turning about the beam. A beam lying along the horizon turns about the pole, so all round means all round. */
  const across = (v: P3) => { let w = 0; for (const s of [1, -1]) { let a = 1; for (; a <= 180; a++) if (look([0, 1, 2].map((k) => ray[k] * Math.cos(a * D) + v[k] * s * Math.sin(a * D)) as P3) < g - 3) break; w += a > 180 ? 180 : a - 0.5; } return Math.round(Math.min(360, w)); };
  const round1 = () => { let w = 0; for (const s of [1, -1]) { let a = 1; for (; a <= 180; a++) if (look([Math.sin(th) * Math.cos(ph + s * a * D), Math.sin(th) * Math.sin(ph + s * a * D), Math.cos(th)]) < g - 3) break; w += a > 180 ? 180 : a - 0.5; } return Math.round(Math.min(360, w)); };
  // Behind: the strongest within 30 degrees of straight behind. Over a ground it's the other way along the same height, except for a beam that points up, which has no behind.
  let behind = -60; if (top > 91) { for (let i = 0; i <= down; i++) for (let j = 0; j < np; j++) { const t = (i / down) * top * D, p = (j / np) * 2 * Math.PI, c = -(ray[0] * Math.sin(t) * Math.cos(p) + ray[1] * Math.sin(t) * Math.sin(p) + ray[2] * Math.cos(t)); if (c > Math.cos(30 * D)) behind = Math.max(behind, at(i, j)); } } else behind = th < 25 * D ? g - 40 : look([-ray[0], -ray[1], ray[2]]);
  const k = (bi * np + bj) * 4, a: Cx = [b.field[k], b.field[k + 1]], c: Cx = [b.field[k + 2], b.field[k + 3]], r = cx.abs(cx.add(a, cx.mul([0, 1], c))), l = cx.abs(cx.sub(a, cx.mul([0, 1], c))), ratio = 20 * Math.log10((r + l) / Math.max(1e-12, Math.abs(r - l))), cross = 2 * (a[0] * c[0] + a[1] * c[1]), lean = Math.abs(0.5 * Math.atan2(cross, a[0] ** 2 + a[1] ** 2 - c[0] ** 2 - c[1] ** 2)) / D;
  return { gain: g, up: 90 - th / D, to: ((ph / D + 180) % 360) - 180, wide: [across(up), Math.sin(th) > 0.5 ? round1() : across(side)], front: Math.min(40, g - behind), round: Math.min(40, ratio), turns: ratio > 15 ? "neither" : r > l ? "right" : "left", lean };
}
/** The band round a frequency where less than a tenth comes back, blending between the frequencies tried. Null if it isn't that good there. */
export function bandOf(sweep: { hz: number; z: Cx }[], ohms: number, at: number, limit = -10): [number, number] | null {
  const s = sweep.map((p) => ({ hz: p.hz, d: backDb(p.z, ohms) })); let k = 0; s.forEach((p, i) => { if (Math.abs(p.hz - at) < Math.abs(s[k].hz - at)) k = i; }); if (s[k].d > limit) return null; const edge = (d: 1 | -1) => { let i = k; while (s[i + d] && s[i + d].d <= limit) i += d; const a = s[i], b = s[i + d]; return b ? a.hz + ((b.hz - a.hz) * (limit - a.d)) / (b.d - a.d) : a.hz; }; return [edge(-1), edge(1)];
}
/** Works out any frequency between ones already tried, so one coarse sweep draws a smooth line. */
export function between(sweep: { hz: number; z: Cx }[], hz: number): Cx {
  const n = sweep.length; if (n < 4) return sweep.reduce((a, b) => (Math.abs(b.hz - hz) < Math.abs(a.hz - hz) ? b : a)).z; let i = sweep.findIndex((p) => p.hz >= hz); if (i < 0) i = n - 1; i = Math.max(2, Math.min(n - 2, i)); const p = sweep.slice(i - 2, i + 2), out: Cx = [0, 0];
  // Through what comes back, which is always tame, not through ohms, which can shoot off to infinity.
  for (const a of p) { let l = 1; for (const b of p) if (b !== a) l *= (hz - b.hz) / (a.hz - b.hz); const g = back(a.z, 50); out[0] += g[0] * l; out[1] += g[1] * l; } return cx.by(cx.div(cx.add([1, 0], out), cx.sub([1, 0], out)), 50);
}
export const best = (sweep: { hz: number; z: Cx }[], ohms: number) => sweep.reduce((a, b) => (backDb(b.z, ohms) < backDb(a.z, ohms) ? b : a)).hz;
const spread = (from: number, to: number, many: number) => Array.from({ length: many }, (_, i) => from + ((to - from) * i) / Math.max(1, many - 1));

const MORE = "The sums say it gives out more than goes in, which nothing can, so they aren't to be trusted here. ";
/** Stops if more comes out than went in, give or take what the sums are good to. */
const adds = (share: number, then: string): 1 => { if (!(share < 1.08)) throw new Error(MORE + then); return 1; };
/** The whole report for wires. It gives way between frequencies, saying how far it's got. */
export function* wires(e: Engine, m: Made, o: Effort = {}): Generator<number, Seen> {
  const t0 = performance.now(), { fine = 1, from = m.hz * 0.85, to = m.hz * 1.15, many = 31 } = o, hzs = spread(from, to, many), nt = 60, np = 72, sweep: Seen["sweep"] = []; let i = 0;
  const seen = (hz: number) => { const long = piece(m, Math.max(hz, m.hz), fine); return light(e, m, hz, { long, volts: fair(e, m, hz, long) }).zs; };
  for (const hz of hzs) { sweep.push({ hz, z: worst(seen(hz), m.ohms) }); yield (++i / (many + 2)) * 0.95; } const long = piece(m, m.hz, fine), l = light(e, m, m.hz, { long, nt, np, volts: fair(e, m, m.hz, long) }), f = l.out!, z = worst(l.zs, m.ohms); adds((f.watts + l.metal + l.parts) / l.put, "Lift it further off the ground, or move its wires apart."); const good = Math.max(0, Math.min(1, f.watts / l.put));
  const field = Float32Array.from(f.field), dbi = shine(field, (nt + 1) * np, f.top, l.put);
  const ball: Ball = { down: nt, round: np, top: f.half ? 90 : 180, dbi, field }, j = judge(ball), per = 1 / Math.sqrt(l.put);
  return { hz: m.hz, ohms: m.ohms, sweep, z, zs: l.zs, back: backDb(z, m.ohms), swr: swr(z, m.ohms), best: best(sweep, m.ohms), band: bandOf(sweep, m.ohms, m.hz), ...j, real: j.gain + db(1 - undb(backDb(z, m.ohms))), aim: j.gain - db(good), good, lost: { metal: l.metal / l.put, parts: l.parts / l.put, rest: Math.max(0, 1 - good - (l.metal + l.parts) / l.put) }, ball, amps: l.pieces.map((p) => ({ a: p.a, b: p.b, thick: p.r * 2, from: p.from, at: [cx.abs(p.i[0]) * per, cx.abs(p.i[1]) * per], late: [cx.arg(p.i[0]) / D, cx.arg(p.i[1]) / D] })), how: "wires", pieces: l.pieces.length, ms: performance.now() - t0 };
}
/** Of several feeds, the one that fits its cable worst. */
const worst = (zs: Cx[], ohms: number) => zs.reduce((a, b) => (cx.abs(back(b, ohms)) > cx.abs(back(a, ohms)) ? b : a));

// ---- boards ----
/** A sheet that's a plain rectangle, which the solver can place exactly. */
const plain = (f: Flat): [P3, P3] | null => { if (f.pts.length !== 4) return null; const x = f.pts.map((p) => p[0]), y = f.pts.map((p) => p[1]), lo: P3 = [Math.min(...x), Math.min(...y), f.z], hi: P3 = [Math.max(...x), Math.max(...y), f.z]; return f.pts.every((p) => (Math.abs(p[0] - lo[0]) < 1e-6 || Math.abs(p[0] - hi[0]) < 1e-6) && (Math.abs(p[1] - lo[1]) < 1e-6 || Math.abs(p[1] - hi[1]) < 1e-6)) ? [lo, hi] : null; };
/** The narrowest track, which sets how fine the boxes have to be. */
const narrow = (m: Made) => { let n = Infinity; for (const f of m.flats) { const p = plain(f); if (p) n = Math.min(n, p[1][0] - p[0][0], p[1][1] - p[0][1]); } return n; };
export function job(m: Made, o: Effort = {}): number[] {
  const { fine = 1, from = m.hz * 0.8, to = m.hz * 1.2 } = o, wave = (C0 / m.hz) * 1000, k = 0.001, b = m.board!, small = Math.max(wave / 400, Math.min(wave / 180, narrow(m) * 0.75)) / fine; const t: number[] = [Math.min(from, m.hz * 0.6), Math.max(to, m.hz * 1.45), m.hz, small * k, fine < 0.8 ? 14 : 18, fine < 0.8 ? 0.12 : 0.15, 5.8e7, 1, (-b.wide / 2) * k, (-b.long / 2) * k, 0, (b.wide / 2) * k, (b.long / 2) * k, b.thick * k, b.eps, b.tan];
  t.push(m.flats.length + m.posts.length); for (const f of m.flats) { const p = plain(f); if (p) t.push(0, ...p[0].map((v) => v * k), ...p[1].map((v) => v * k)); else t.push(1, f.z * k, f.pts.length, ...f.pts.flatMap((q) => [q[0] * k, q[1] * k])); } for (const p of m.posts) t.push(0, (p.at[0] - p.wide * 0.4) * k, (p.at[1] - p.wide * 0.4) * k, 0, (p.at[0] + p.wide * 0.4) * k, (p.at[1] + p.wide * 0.4) * k, b.thick * k);
  const q = m.port!; t.push(...q.lo.map((v) => v * k), ...q.hi.map((v) => v * k), q.axis, m.ohms); return t;
}
/** The whole report for a printed antenna. One burst covers the whole band. */
export function* waves(e: Engine, m: Made, o: Effort = {}): Generator<number, Seen> {
  const t0 = performance.now(), { from = m.hz * 0.8, to = m.hz * 1.2, many = 81 } = o, t = job(m, o), w = e.lend([t], (p) => G(e).waves_new(p, t.length)); if (!w) throw new Error(e.why());
  try {
    let done = 0, share = 1, step = 0; while (!done) { [step, share, done] = e.guard(() => e.out(G(e).waves_run(w, 100))); if (step > 80000) throw new Error("It rings for so long that its answer hasn't settled, so there's nothing here to trust. A thicker board, or one that loses a little more, settles sooner."); yield Math.min(0.97, Math.max(step / 40000, db(1 / Math.max(share, 1e-5)) / 42)); }
    const hzs = spread(from, to, many), ask = [...hzs, m.hz], r = e.lend([ask], (p) => e.out(G(e).waves_port(w, p, ask.length))), z1 = (i: number): Cx => cx.div([r[i * 4], r[i * 4 + 1]], [r[i * 4 + 2], r[i * 4 + 3]]), sweep = hzs.map((hz, i) => ({ hz, z: z1(i) })), z = z1(many); if (!(z[0] > 0)) throw new Error(MORE + "Try a thicker board.");
    const nt = 60, np = 72, blind = o.blind, f = blind ? null : e.guard(() => e.out(G(e).waves_far(w, nt, np))), base = { hz: m.hz, ohms: m.ohms, sweep, z, zs: [z], back: backDb(z, m.ohms), swr: swr(z, m.ohms), best: best(sweep, m.ohms), band: bandOf(sweep, m.ohms, m.hz), how: "waves" as const };
    const g = e.guard(() => e.out(G(e).waves_grid(w))), n = [g[0], g[1], g[2]], pieces = n[0] * n[1] * n[2]; if (!f) return { ...base, gain: 0, real: 0, aim: 0, good: 0, lost: { metal: 0, parts: 0, rest: 0 }, up: 0, to: 0, wide: [0, 0], front: 0, round: 40, turns: "neither", lean: 0, ball: { down: 0, round: 0, top: 180, dbi: new Float32Array(), field: new Float32Array() }, pieces, ms: performance.now() - t0 };
    const [put, warm, sum, top] = f, field = Float32Array.from(f.subarray(6)), dbi = shine(field, (nt + 1) * np, top, put);
    adds((sum + warm) / put, "Try a thicker board."); const good = Math.min(1, sum / put), ball: Ball = { down: nt, round: np, top: 180, dbi, field }, j = judge(ball), x: number[][] = []; let at = 4; for (const k of n) { x.push([...g.subarray(at, at + k + 1)].map((v) => v * 1000)); at += k + 1; }
    const s = e.guard(() => e.out(G(e).waves_skins(w))), cells = n[0] * n[1], sheets: { z: number; amps: Float32Array }[] = [], per = 1 / Math.sqrt(put); for (let i = 1, k = 0; k < s[0]; k++, i += cells + 1) sheets.push({ z: s[i] * 1000, amps: Float32Array.from(s.subarray(i + 1, i + 1 + cells), (v) => (v < 0 ? -1 : v * per)) });
    return { ...base, ...j, real: j.gain + db(1 - undb(base.back)), aim: j.gain - db(good), good, lost: { metal: warm / put, parts: 0, rest: Math.max(0, 1 - good - warm / put) }, ball, skins: { x: x[0], y: x[1], sheets }, pieces, ms: performance.now() - t0 };
  } finally { G(e).waves_free(w); }
}
/** Whichever solver suits it. */
export const see = (e: Engine, m: Made, o: Effort = {}): Generator<number, Seen> => (m.board ? waves(e, m, o) : wires(e, m, o));
/** Straight through, with nobody watching. */
export function all<T>(g: Generator<number, T>, tell?: (share: number) => void): T { for (;;) { const r = g.next(); if (r.done) return r.value; tell?.(r.value); } }
/** Only what the cable sees at a few frequencies, and optionally the pattern: what tuning needs, as fast as it can be had. */
export function glance(e: Engine, m: Made, hzs: number[], o: { fine?: number; far?: boolean } = {}): { zs: Cx[]; seen?: ReturnType<typeof judge> & { good: number } } {
  const long = piece(m, Math.max(...hzs), o.fine ?? 0.6), zs = hzs.map((hz) => worst(light(e, m, hz, { long, volts: fair(e, m, hz, long) }).zs, m.ohms)); if (!o.far) return { zs }; const nt = 30, np = 36, l = light(e, m, m.hz, { long, nt, np, volts: fair(e, m, m.hz, long) }), f = l.out!, field = Float32Array.from(f.field), dbi = shine(field, (nt + 1) * np, f.top, l.put); return { zs, seen: { ...judge({ down: nt, round: np, top: f.half ? 90 : 180, dbi, field }), good: f.watts / l.put } };
}
