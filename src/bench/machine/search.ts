// Looks for the best designs when every try costs a real build. The exploring is evolution in the style of NSGA-II: a design that works beats one that doesn't, the better goals win among those that do, the smaller miss wins among those that don't, and lonely designs on the front are kept.
// What makes it frugal is a cheap guess fitted through every try so far (cubic radial basis functions). Whole generations are bred on the guess for nothing and only the most promising child gets built. If the guess is poor, plain evolution still runs beside it.
/** `step` counts up from `min`, so the last one can fall short of `max`. Without it any number in the range will do. */
export type Var = { id: string; min: number; max: number; step?: number } | { id: string; pick: string[] };
export type X = Record<string, number | string>;
export type Goal = { id: string; better: "less" | "more" };
/** What one try came to. `limits`: how far over each limit, as a share of the limit. 0 or less is fine. null = it couldn't be built at all, and a goal or limit that isn't a proper number counts as that too. */
export type Outcome = { goals: number[]; limits: number[] } | null;
/** `over` is all the misses added up. `why` is only filled in for `Found.best`: "all" is the best all round, "other" a different way that's nearly as good, "closest" the nearest miss. Anything else is the id of the goal it's best at or, when nothing works, of the only limit it misses. */
export type Trial = { x: X; goals: number[]; limits: number[]; ok: boolean; over: number; why?: string[] };
/** `limits` are the names, in the order `try` gives them back. `start`: designs to try first, which may leave variables out. The same seed always gives the same search. */
export type Job = { vars: Var[]; goals: Goal[]; limits?: string[]; try: (x: X) => Outcome; start?: X[]; budget: number; seed?: number };
/** `since`: tries since the last one that made a real difference, so a page can offer to stop. */
export type Progress = { tried: number; budget: number; ok: number; best?: Trial; note: string; since: number };
export type Found = {
  /** Several goals: the best all round, then the best at each. One goal: the best, then up to three others that really differ. Nothing works: the closest miss, then for each limit that could be eased on its own, the design that needs the least easing. */
  best: Trial[];
  /** Every working design that no other beats on all goals. Settings that come to the same machine are listed once. */
  front: Trial[];
  /** `ok` of the `tried` met every limit, and `unbuilt` couldn't be built. `trouble` is the first error `try` threw, if it did. */
  tried: number; ok: number; unbuilt: number; trouble?: string;
  /** Variables whose range is what holds the best designs back. */
  stuck: { id: string; at: "min" | "max" }[];
  /** Filled in when nothing works, or under one try in twenty. `missed` counts the tries over that limit. When nothing works, `share` is the least it has to ease going by the tries made, so a short search can put it too high: enough by itself if `alone`, otherwise together with the others. When something does work, `share` is the usual miss. */
  blockers: { limit: string; missed: number; share: number; alone: boolean }[];
  /** Roughly how much of the change in the goals comes from each variable, over the whole of its range. Adds up to 1, unless nothing changed the goals at all. Empty if fewer than four could be built. */
  matters: { id: string; share: number }[];
};

type Gene = number[]; // one number a variable: 0 to 1 along its range, or which choice
/** A design, tried or guessed. `v` is every goal (turned so less is better) and then every limit. `y` is what's being made small just now and `over` the miss on everything else. */
type Point = { g: Gene; v: number[]; y: number[]; over: number; ok: boolean; near: number; trial?: Trial };
/** `FINE`: a miss this small is rounding. `OTHER`: how far apart two different choices count as, squared. */
const FINE = 1e-9, OTHER = 0.36, clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)), median = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];
const chance = (seed: number) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ---- variables ----
type Axis = { id: string; n: number; pick?: string[]; step: boolean; /** The value at a place. */ at(t: number): number | string; /** The place of a value. */ find(v: unknown): number; /** The nearest place it's allowed to be. `nudge` rounds by chance instead. */ snap(t: number, nudge?: number): number; /** The i-th value, for one that can be counted. */ nth(i: number): number | string };
/** Lays a variable out on 0 to 1. Sizes that span a wide range go on an eighth-root scale: nearly logarithmic, so doubling counts the same anywhere, without stretching the small end too far. */
function axis(v: Var): Axis {
  if ("pick" in v) return { id: v.id, n: v.pick.length, pick: v.pick, step: false, at: (t) => v.pick[t], find: (x) => Math.max(0, v.pick.indexOf(String(x))), snap: (t) => t, nth: (i) => v.pick[i] };
  const lo = Math.min(v.min, v.max), top = Math.max(v.min, v.max), s = v.step && v.step > 0 ? v.step : 0, n = top <= lo ? 1 : s ? Math.floor((top - lo) / s + 1e-9) + 1 : Infinity, hi = s ? lo + (n - 1) * s : top, bow = lo > 0 && hi > 3 * lo;
  const bend = (x: number) => (bow ? Math.sqrt(Math.sqrt(Math.sqrt(x))) : x), a = bend(lo), b = bend(hi) - a, up = (t: number) => { const r = a + b * t; if (!bow) return r; const q = r * r, p = q * q; return p * p; }, down = (x: number) => (n === 1 ? 0 : clamp((bend(x) - a) / b, 0, 1)), snap = (t: number, nudge = 0.5) => (n === 1 ? 0 : s ? down(lo + clamp(Math.floor((up(clamp(t, 0, 1)) - lo) / s + nudge), 0, n - 1) * s) : Math.round(clamp(t, 0, 1) * 1e8) / 1e8);
  return { id: v.id, n, step: s > 0 && n > 1, snap, nth: (i) => lo + i * s, at: (t) => (n === 1 ? lo : s ? +(lo + Math.round((up(t) - lo) / s) * s).toPrecision(12) : clamp(+up(t).toPrecision(7), lo, hi)), find: (x) => { const q = Number(x); return snap(Number.isFinite(q) ? down(clamp(q, lo, hi)) : 0.5); } };
}
const apart = (axes: Axis[], a: Gene, b: Gene) => { let d = 0; for (let j = 0; j < axes.length; j++) { const e = a[j] - b[j]; if (e !== 0) d += axes[j].pick ? OTHER : e * e; } return d; };

// ---- who's better ----
const beats = (a: number[], b: number[]) => { let won = false; for (let k = 0; k < a.length; k++) { if (a[k] > b[k]) return false; if (a[k] < b[k]) won = true; } return won; };
const frontOf = <T extends Point>(all: T[]) => { const out: T[] = []; for (const p of all.filter((p) => p.ok).sort((a, b) => { for (let k = 0; k < a.y.length; k++) if (a.y[k] !== b.y[k]) return a.y[k] - b.y[k]; return 0; })) if (!out.some((q) => beats(q.y, p.y))) out.push(p); return out; };
/** Best first: the working ones layer by layer, lonely ones first in each layer, then the rest by how far they miss. */
function order<T extends Point>(all: T[], want = all.length): T[] {
  const bad = all.filter((p) => !p.ok).sort((a, b) => a.over - b.over); let left = all.filter((p) => p.ok); const out: T[] = [], G = all[0]?.y.length ?? 1; if (G === 1) return [...left.sort((a, b) => a.y[0] - b.y[0]), ...bad].slice(0, want);
  while (left.length && out.length < want) { const layer = frontOf(left), room = new Map<T, number>(layer.map((p) => [p, 0])), last = layer.length - 1; for (let k = 0; k < G; k++) { const s = [...layer].sort((a, b) => a.y[k] - b.y[k]), span = s[last].y[k] - s[0].y[k] || 1; s.forEach((p, i) => room.set(p, room.get(p)! + (i === 0 || i === last ? 1e9 : (s[i + 1].y[k] - s[i - 1].y[k]) / span))); } out.push(...layer.sort((a, b) => room.get(b)! - room.get(a)!)); left = left.filter((p) => !room.has(p)); }
  return [...out, ...bad].slice(0, want);
}

// ---- the guess ----
type Bend = { to(v: number): number; from(v: number): number };
/** Weights and costs are mostly sizes multiplied together, which a logarithm turns into something nearly straight. Others are left alone up to the middling value and flattened above it, or left alone altogether. The search finds out which guesses best. */
function goalBends(v: number[]): Bend[] {
  const lo = Math.min(...v), hi = Math.max(...v), m = median(v), s = Math.max(m - lo, 1e-12), c = 0.01 * Math.abs(m), soft: Bend = { to: (x) => (x <= m ? x / s : m / s + Math.log1p((x - m) / s)), from: (x) => (x * s <= m ? x * s : m + s * Math.expm1(x - m / s)) };
  return [lo > 0 ? { to: (x) => Math.log(Math.max(x, 0) + c), from: (x) => Math.exp(x) - c } : hi < 0 ? { to: (x) => -Math.log(Math.max(-x, 0) + c), from: (x) => c - Math.exp(-x) } : soft, soft, { to: (x) => x / s, from: (x) => x * s }];
}
/** A limit is a share, so value / limit is 1 + v for "at most" and 1 - v for "at least". The logarithm of the right one is nearly straight for the same reason, and 0 stays 0 either way. */
function limitBends(v: number[]): Bend[] {
  const soft: Bend = { to: (x) => (x > 1 ? 1 + Math.log(x) : x < -1 ? -1 - Math.log(-x) : x), from: (x) => (x > 1 ? Math.exp(x - 1) : x < -1 ? -Math.exp(-x - 1) : x) }, most: Bend = { to: (x) => Math.log(Math.max(1 + x, 0.05)), from: (x) => Math.expm1(x) }, least: Bend = { to: (x) => -Math.log(Math.max(1 - x, 0.05)), from: (x) => -Math.expm1(-x) }, up = Math.min(...v) >= -1, down = Math.max(...v) <= 1;
  return [up ? most : down ? least : soft, down ? least : soft, soft];
}
/** Solves n equations in place by elimination with row swaps. Each row is n numbers and then the right-hand sides. */
function solve(M: Float64Array, n: number, w: number): boolean {
  for (let c = 0; c < n; c++) {
    let p = c, top = Math.abs(M[c * w + c]); for (let r = c + 1; r < n; r++) { const v = Math.abs(M[r * w + c]); if (v > top) { top = v; p = r; } } if (!(top > 1e-15)) return false; if (p !== c) for (let k = c; k < w; k++) { const t = M[c * w + k]; M[c * w + k] = M[p * w + k]; M[p * w + k] = t; }
    const d = 1 / M[c * w + c]; for (let r = c + 1; r < n; r++) { const f = M[r * w + c] * d; if (f !== 0) for (let k = c + 1, a = r * w + c + 1, b = c * w + c + 1; k < w; k++, a++, b++) M[a] -= f * M[b]; }
  }
  for (let c = n - 1; c >= 0; c--) { const d = 1 / M[c * w + c]; for (let k = n; k < w; k++) { let s = M[c * w + k]; for (let j = c + 1; j < n; j++) s -= M[c * w + j] * M[j * w + k]; M[c * w + k] = s * d; } }
  return true;
}
type Guess = { /** Every goal and limit at a design, and how far it is from the nearest try. `lost` is true where designs can't be built. */ at(g: Gene): { v: number[]; near: number; lost: boolean }; /** The same before unbending, with its slopes. */ slope(g: Gene): { v: Float64Array; J: Float64Array }; bend: Bend[]; /** What each way of bending says about each goal and limit. */ each(g: Gene): number[][] };
/** Fits the guess through some tries. `size` is how far apart they are, so a close-up is as sharp as a wide view. */
function learn(from: Point[], gone: Gene[], axes: Axis[], G: number, size: number, taste: number[]): Guess | undefined {
  const N = from.length, V = axes.length, K = from[0].v.length, z = 1 / size, zz = z * z, mid = from[0].g, spot: number[] = []; let T = 1; for (const a of axes) { spot.push(T); T += a.pick ? a.n : 1; }
  const bends = Array.from({ length: K }, (_, k) => { const v = from.map((p) => p.v[k]); return k < G ? goalBends(v) : limitBends(v); }), flat = bends.flatMap((b, k) => b.map((bend) => ({ k, bend }))), F = flat.length, use = bends.map((_, k) => 3 * k + (taste[k] ?? 0)), n = N + T, w = n + F, M = new Float64Array(n * w), C = new Float64Array(N * V); from.forEach((p, i) => C.set(p.g, i * V));
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < i; k++) { let d = 0; for (let j = 0; j < V; j++) { const e = C[i * V + j] - C[k * V + j]; if (e !== 0) d += axes[j].pick ? OTHER : e * e * zz; } M[i * w + k] = M[k * w + i] = d * Math.sqrt(d); } M[i * w + i] = 1e-9; M[i * w + N] = M[N * w + i] = 1;
    for (let j = 0; j < V; j++) { const pick = axes[j].pick, a = N + spot[j] + (pick ? C[i * V + j] : 0); M[i * w + a] = M[a * w + i] = pick ? 1 : (C[i * V + j] - mid[j]) * z; } flat.forEach((f, k) => { M[i * w + n + k] = f.bend.to(from[i].v[f.k]); });
  }
  for (let t = N; t < n; t++) M[t * w + t] = -1e-6; if (!solve(M, n, w)) return; const all = new Float64Array(n * F), W = new Float64Array(n * K); for (let i = 0; i < n; i++) { for (let k = 0; k < F; k++) if (!Number.isFinite((all[i * F + k] = M[i * w + n + k]))) return; for (let k = 0; k < K; k++) W[i * K + k] = all[i * F + use[k]]; }
  const sum = (g: Gene, W: Float64Array, K: number, out: Float64Array) => {
    out.fill(0); let near = Infinity, live = 0; for (let i = 0; i < N; i++) { let d = 0; for (let j = 0, a = i * V; j < V; j++, a++) { const e = g[j] - C[a]; if (e !== 0) d += axes[j].pick ? OTHER : e * e * zz; } if (d < near) near = d; if (gone.length) live += 1 / (d * d + 1e-12); const f = d * Math.sqrt(d); for (let k = 0, a = i * K; k < K; k++, a++) out[k] += W[a] * f; }
    for (let k = 0; k < K; k++) out[k] += W[N * K + k]; for (let j = 0; j < V; j++) { const pick = axes[j].pick, a = (N + spot[j] + (pick ? g[j] : 0)) * K, v = pick ? 1 : (g[j] - mid[j]) * z; for (let k = 0; k < K; k++) out[k] += W[a + k] * v; } return { near, live };
  }, o1 = new Float64Array(K), oF = new Float64Array(F), bend = use.map((i) => flat[i].bend);
  return {
    bend, at(g) { let { near, live } = sum(g, W, K, o1), dead = 0; for (const q of gone) { let d = 0; for (let j = 0; j < V; j++) { const e = g[j] - q[j]; if (e !== 0) d += axes[j].pick ? OTHER : e * e * zz; } if (d < near) near = d; dead += 1 / (d * d + 1e-12); } return { v: Array.from(o1, (x, k) => bend[k].from(x)), near: Math.sqrt(near) * size, lost: dead > live }; },
    slope(g) {
      const v = new Float64Array(K), J = new Float64Array(K * V), dt = new Float64Array(V); for (let i = 0; i < N; i++) { let d = 0; for (let j = 0, a = i * V; j < V; j++, a++) { const e = g[j] - C[a]; if (axes[j].pick) { dt[j] = 0; if (e !== 0) d += OTHER; } else { dt[j] = e * zz; d += e * e * zz; } } const r = Math.sqrt(d); for (let k = 0; k < K; k++) { const q = W[i * K + k], s = 3 * r * q; v[k] += q * d * r; for (let j = 0, a = k * V; j < V; j++, a++) J[a] += s * dt[j]; } }
      for (let k = 0; k < K; k++) { v[k] += W[N * K + k]; for (let j = 0; j < V; j++) { const pick = axes[j].pick, q = W[(N + spot[j] + (pick ? g[j] : 0)) * K + k]; if (pick) v[k] += q; else { v[k] += q * (g[j] - mid[j]) * z; J[k * V + j] += q * z; } } } return { v, J };
    },
    each(g) { sum(g, all, F, oF); return bends.map((b, k) => b.map((f, i) => f.from(oF[3 * k + i]))); },
  };
}
/** Walks downhill on the guess from g, numbers only: output `k` gets as low as it can while each output in `caps` stays under its cap. Every step is a small quadratic problem solved through its multipliers, and the curvature is learnt on the way (BFGS). */
function sharpen(m: Guess, g: Gene, k: number, caps: [row: number, cap: number][], axes: Axis[], lo: Gene, hi: Gene, unit: number): Gene {
  const at = axes.flatMap((a, j) => (a.pick || a.n < 2 ? [] : [j])), n = at.length, V = axes.length, R = caps.length, Q = R + 2 * n; if (!n) return g; let t = g, now = m.slope(t), fails = 0;
  const size = Math.hypot(...at.map((j) => now.J[k * V + j] * unit)) || 1, c = new Float64Array(n), A = new Float64Array(Q * n), AB = new Float64Array(Q * n), S = new Float64Array(Q * Q), b = new Float64Array(Q), base = new Float64Array(Q), lam = new Float64Array(Q), rho = new Float64Array(R), B = new Float64Array(n * n); for (let i = 0; i < n; i++) B[i * n + i] = 1;
  const merit = (v: Float64Array) => caps.reduce((s, [r, cap], i) => s + rho[i] * Math.max(0, v[r] - cap), v[k] / size);
  for (let it = 0; it < 30 && fails < 6; it++) {
    for (let i = 0; i < n; i++) { const j = at[i]; c[i] = (now.J[k * V + j] * unit) / size; for (let r = 0; r < R; r++) A[r * n + i] = now.J[caps[r][0] * V + j] * unit; A[(R + 2 * i) * n + i] = 1; b[R + 2 * i] = (hi[j] - t[j]) / unit; A[(R + 2 * i + 1) * n + i] = -1; b[R + 2 * i + 1] = (t[j] - lo[j]) / unit; } for (let r = 0; r < R; r++) b[r] = caps[r][1] - now.v[caps[r][0]];
    for (let r = 0; r < Q; r++) { let e = -b[r]; for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < n; j++) s += A[r * n + j] * B[j * n + i]; AB[r * n + i] = s; e -= s * c[i]; } base[r] = e; for (let q = 0; q <= r; q++) { let s = 0; for (let i = 0; i < n; i++) s += AB[r * n + i] * A[q * n + i]; S[r * Q + q] = S[q * Q + r] = s; } }
    lam.fill(0); for (let sweep = 0; sweep < 80; sweep++) { let most = 0; for (let r = 0; r < Q; r++) { let s = base[r]; for (let q = 0; q < Q; q++) s -= S[r * Q + q] * lam[q]; const d = S[r * Q + r] + 1e-12, next = clamp(lam[r] + s / d, 0, 1e6); most = Math.max(most, Math.abs(next - lam[r]) * Math.sqrt(d)); lam[r] = next; } if (most < 1e-7) break; }
    const push = Array.from(c, (v, i) => { for (let r = 0; r < Q; r++) v += A[r * n + i] * lam[r]; return v; }), d = push.map((_, i) => push.reduce((s, p, j) => s - B[i * n + j] * p, 0)); if (Math.hypot(...d) < 1e-7) break; for (let r = 0; r < R; r++) rho[r] = Math.max(rho[r], 1.5 * lam[r] + 1e-3);
    const next = t.slice(); at.forEach((j, i) => { next[j] = clamp(t[j] + d[i] * unit, lo[j], hi[j]); }); const then = m.slope(next); if (!(merit(then.v) < merit(now.v) - 1e-12)) { fails++; for (let i = 0; i < n * n; i++) B[i] *= 0.2; continue; }
    const s = at.map((j) => (next[j] - t[j]) / unit), y = at.map((j) => caps.reduce((a, [r], i) => a + lam[i] * (then.J[r * V + j] - now.J[r * V + j]) * unit, ((then.J[k * V + j] - now.J[k * V + j]) * unit) / size)), sy = s.reduce((a, v, i) => a + v * y[i], 0); t = next; now = then; fails = 0;
    if (sy > 1e-8 * Math.hypot(...s) * Math.hypot(...y)) { const By = y.map((_, i) => y.reduce((a, v, j) => a + B[i * n + j] * v, 0)), q = 1 + By.reduce((a, v, i) => a + v * y[i], 0) / sy; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) B[i * n + j] += (q * s[i] * s[j] - By[i] * s[j] - s[i] * By[j]) / sy; } else for (let i = 0; i < n * n; i++) B[i] *= 2;
  }
  return t;
}

// ---- the search ----
type Idea = { g: Gene; mood: number; arm?: number; from?: Gene; said?: Point; each?: number[][] };
/** The moods (1 is the wide look). `CAP`: the most tries a guess is fitted through, which keeps it to a few milliseconds. `SPACE`: how far a new design must keep from the old ones once a mood starts repeating itself. */
const NEAR = 0, FAR = 2, PLAIN = 3, CAP = 140, SPACE = [0.1, 0.02];
/** Runs the search a try at a time. Send `true` back through `next` to stop early and still get the answer. */
export function* searching(job: Job): Generator<Progress, Found> {
  const bare = job.vars.find((v) => ("pick" in v ? !v.pick.length : !Number.isFinite(v.min) || !Number.isFinite(v.max))); if (bare) throw new Error(`${bare.id} has nothing to choose from.`);
  const rnd = chance(job.seed ?? 1), axes = job.vars.map(axis), V = axes.length, G = Math.max(1, job.goals.length), budget = Math.max(0, Math.floor(job.budget)), free = axes.filter((a) => a.n > 1).length, dice = (n: number) => Math.floor(rnd() * n), any = (): Gene => axes.map((a) => (a.pick ? dice(a.n) : a.snap(rnd())));
  const seen = new Set<string>(), done: Point[] = [], gone: Gene[] = [], key = (g: Gene) => axes.map((a, j) => a.at(g[j])).join("\n"), known = (g: Gene) => seen.has(key(g)), shuffle = <T>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const k = dice(i + 1); [a[i], a[k]] = [a[k], a[i]]; } return a; };
  let tried = 0, works = 0, since = 0, aim = -1, pool: Point[] = [], reach = 0.25, trouble: string | undefined;
  /** Fills in what counts as good just now: normally the goals with every limit held. */
  const judge = (p: Point, care?: number[], need = 0, lost = false): Point => { let over = lost ? 1e3 : 0; for (let k = G; k < p.v.length; k++) if (k !== aim) { const m = p.v[k] + (care ? care[k] * p.near : 0); if (m > FINE) over += m; } if (p.near < need) over += 1 + need - p.near; p.y = aim < 0 ? p.v.slice(0, G) : [p.v[aim]]; p.over = over; p.ok = over === 0; return p; };
  const attempt = (g: Gene): Point | undefined => {
    seen.add(key(g)); tried++; since++; const x: X = Object.fromEntries(axes.map((a, j) => [a.id, a.at(g[j])])); let r: Outcome = null; try { r = job.try(x); } catch (e) { trouble ??= e instanceof Error ? e.message : String(e); }
    if (!r || job.goals.some((_, k) => !Number.isFinite(r.goals[k])) || r.limits.some(Number.isNaN)) { gone.push(g); return; }
    const lim = r.limits.map((v) => clamp(v, -1e9, 1e9)), over = lim.reduce((s, v) => s + (v > FINE ? v : 0), 0), p = judge({ g, v: [...Array.from({ length: G }, (_, k) => (!job.goals[k] ? 0 : job.goals[k].better === "less" ? r.goals[k] : -r.goals[k])), ...lim], y: [], over: 0, ok: false, near: 0, trial: { x, goals: r.goals, limits: r.limits, ok: over === 0, over } }); if (over === 0) works++; done.push(p); return p;
  };
  /** One child: moves numbers by the difference between two others and towards a good one, swaps choices, and now and then does something wild. */
  const breed = (pop: Gene[], i: number, top: number, lo?: Gene, hi?: Gene): Gene => {
    const a = pop[i], b = pop[dice(top)], c = pop[dice(pop.length)], d = pop[dice(pop.length)], F = 0.4 + 0.5 * rnd(), H = 0.3 + 0.7 * rnd(), mix = 0.5 + 0.5 * rnd(), must = dice(V);
    return a.map((v, j) => { const x = axes[j]; if (x.n === 1 || (j !== must && rnd() > mix)) return v; if (x.pick) { const q = rnd(); return q < 0.1 ? dice(x.n) : q < 0.5 ? b[j] : q < 0.75 ? c[j] : v; } const L = lo ? lo[j] : 0, U = hi ? hi[j] : 1, t = rnd() < 0.05 ? L + rnd() * (U - L) : v + H * (b[j] - v) + F * (c[j] - d[j]); return x.snap(t < L ? (rnd() < 0.5 ? L : L + (v - L) * rnd()) : t > U ? (rnd() < 0.5 ? U : U - (U - v) * rnd()) : t); });
  };
  /** Cuts every range into n slices and uses each slice once, shuffled. Of a few shuffles, the one whose closest pair is furthest apart wins. */
  const spread = (n: number): Gene[] => { let best: Gene[] = [], top = -1; for (let s = 0; s < 20; s++) { const deck = axes.map(() => shuffle(Array.from({ length: n }, (_, i) => i))), set = Array.from({ length: n }, (_, i) => axes.map((a, j) => { const t = (deck[j][i] + rnd()) / n; return a.pick ? Math.floor(t * a.n) : a.snap(t); })); let least = Infinity; for (let i = 0; i < n; i++) for (let k = 0; k < i; k++) least = Math.min(least, apart(axes, set[i], set[k])); if (least > top) { top = least; best = set; } } return best; };
  /** Every design there is, for when that's no more than we may try. The search still goes first, so whoever stops early has probably seen the best, and the rest are gone through after. */
  const every = () => shuffle(axes.reduce<Gene[]>((all, a) => all.flatMap((g) => Array.from({ length: a.n }, (_, i) => [...g, a.pick ? i : a.n === 1 ? 0 : a.snap(a.find(a.nth(i)))])), [[]]));
  const queue = (job.start ?? []).map((s) => axes.map((a) => a.find(s[a.id]))), given = queue.length, size = axes.reduce((n, a) => n * a.n, 1), all = size <= budget, rest = all ? every() : [], pay = [1, 1, 1, 1], due = [0, 0, 0, 0], tight = [false, false, false, false], rate: number[][] = [[], [], [], []], miss: number[][] = [], taste: number[] = []; let round = 0; const stepped = axes.some((a) => a.step), whole = axes.every((a) => a.n < Infinity); // nothing but steps and choices, so designs already tried have to be kept out of the guessing or it finds little else
  queue.push(...(all && size <= 60 ? rest.splice(0) : spread(Math.min(budget, Math.max(Math.min(free + 3, 12), Math.round(Math.min(5 * free + 10, budget * 0.15)))))));
  /** The next design worth building. Four moods take turns, the ones that have been paying off more often: a close-up around a good design, a wide look, somewhere far from every try, and plain evolution without the guess. The last tenth is all close-up, to finish the best ones off. */
  const think = (): Idea | undefined => {
    for (let go = 0; go < 40 && done.length > 3; go++) {
      let mood = 0, sum = 0; if (go > 2 || tried < budget * 0.9) { pay.forEach((p, i) => { const w = Math.max(0.15, p); sum += w; due[i] += w; if (due[i] > due[mood]) mood = i; }); due[mood] -= sum; } round++;
      if (mood === PLAIN) { const pop = pool.slice(0, clamp(3 * V + 6, 10, 40)).map((p) => p.g); for (let k = 0; k < 20; k++) { const g = breed(pop, dice(pop.length), Math.max(2, Math.ceil(pop.length * 0.2))); if (!known(g)) return { g, mood }; } continue; }
      const lead = pool[0], front = lead.ok ? frontOf(pool) : [], close = mood === NEAR, hub = close && front.length ? front[dice(front.length)] : lead, arm = !close ? 1 : rnd() < 0.4 ? reach ** rnd() * 0.5 ** rnd() : reach; let from = done, size = 1;
      if (close) { const by = done.map((p) => ({ p, d: apart(axes, p.g, hub.g) })).sort((a, b) => a.d - b.d); let n = Math.min(CAP, by.length, Math.max(3 * V + 10, (V + 1) * (V + 2))); while (n < Math.min(CAP, by.length) && by[n].d < 4 * arm * arm) n++; from = by.slice(0, n).map((q) => q.p); size = clamp(Math.sqrt(by[n >> 1].d), 1e-6, 1); }
      else if (done.length > CAP) { const keep = new Set(pool.slice(0, Math.round(CAP * 0.7))); for (const p of done) { if (keep.size >= CAP) break; keep.add(p); } from = [...keep]; }
      const m = learn(from, gone.slice(-CAP), axes, G, size, taste); if (!m) continue; const care = lead.v.map((_, k) => [0, 0.5, 1.5][round % 3] * (rate[mood][k] ?? 0));
      const need = mood === FAR ? 0.6 * Math.max(...Array.from({ length: 60 }, () => m.at(any()).near)) * rnd() ** 1.5 : !tight[mood] ? (whole ? 1e-7 : 0) : close ? SPACE[0] * arm : SPACE[1] * Math.sqrt(free), guess = (g: Gene): Point => { const r = m.at(g); return judge({ g, v: r.v, y: [], over: 0, ok: false, near: r.near }, care, need, r.lost); };
      const lo = axes.map((a, j) => (a.pick || !close ? 0 : Math.min(a.snap(hub.g[j] - arm), a.step ? a.snap(hub.g[j], -0.5) : 1))), hi = axes.map((a, j) => (a.pick ? 0 : !close ? 1 : Math.max(a.snap(hub.g[j] + arm), a.step ? a.snap(hub.g[j], 1.5) : 0))), inside = (g: Gene) => !close || g.every((t, j) => axes[j].pick || (t >= lo[j] && t <= hi[j]));
      const P = G > 1 && aim < 0 ? 48 : 30, some = () => (close ? axes.map((a, j) => (a.pick ? (rnd() < 0.15 ? dice(a.n) : hub.g[j]) : a.snap(lo[j] + rnd() * (hi[j] - lo[j])))) : any()), first = (close ? [hub, ...from.filter((p) => p !== hub && inside(p.g))] : pool).slice(0, Math.round(P * 0.6)).map((p) => p.g); let pop = [...first, ...Array.from({ length: P - first.length }, some)].map(guess);
      for (let i = 0; i < 30; i++) { pop = order(pop); const genes = pop.map((p) => p.g), kids = genes.map((_, i) => guess(breed(genes, i, Math.ceil(P * 0.2), lo, hi))); pop = P > 30 ? order([...pop, ...kids], P) : pop.map((a, i) => { const b = kids[i]; return a.ok !== b.ok ? (b.ok ? b : a) : (b.ok ? b.y[0] <= a.y[0] : b.over <= a.over) ? b : a; }); }
      const unit = close ? Math.max(arm, 1e-6) : 0.2, run = (g: Gene, k: number, room: number, still = false) => { const now = m.slope(g).v; return sharpen(m, g, k, lead.v.flatMap((_, r): [number, number][] => (r === k || (aim >= 0 && r < G) ? [] : [[r, r < G ? now[r] : m.bend[r].to(-care[r] * room - 1e-6)]])), axes, still ? lo.map((v, j) => (axes[j].step ? g[j] : v)) : lo, still ? hi.map((v, j) => (axes[j].step ? g[j] : v)) : hi, unit); };
      if (mood !== FAR) { // the last bit of the way downhill, for one goal at a time while the others hold
        pop = order(pop); const ok = pop.filter((p) => p.ok), s = ok.length ? ok[P > 30 ? dice(ok.length) : 0] : pop[0], k = aim < 0 ? dice(G) : aim; let end = run(s.g, k, 0); const q = guess(end); if (q.over > 0 && q.over < 100) end = run(end, k, q.near); const kids = [axes.map((a, j) => a.snap(end[j]))];
        if (stepped) { for (let i = 0; i < P; i++) kids.push(axes.map((a, j) => a.snap(end[j], rnd()))); if (!whole) for (const g of kids.slice(0, 4)) kids.push(run(g, k, 0, true).map((t, j) => axes[j].snap(t))); } pop.push(...kids.map(guess)); // steps are rounded up or down by chance, then the free numbers are tuned again to suit
      }
      const fresh = order(pop).filter((p) => !known(p.g)); if (!fresh.length) { pay[mood] *= 0.8; if (close) reach = Math.max(1e-5, reach * 0.5); continue; } let said = fresh[0];
      if (front.length && said.ok && P > 30) { const gain = gainOver(front); let top = -Infinity; for (const p of fresh) if (p.ok) { const v = gain(p.y); if (v > top) { top = v; said = p; } } for (let k = 0; k < G && mood !== FAR; k++) { const p = guess(run(said.g, k, 0).map((t, j) => axes[j].snap(t))); if (p.ok && !known(p.g) && gain(p.y) > top) { top = gain(p.y); said = p; } } }
      return { g: said.g, mood, arm, from: hub.g, said, each: m.each(said.g) };
    }
    // Too little built to guess from, so go where it's emptiest.
    let best: Gene | undefined, top = -1; for (let i = 0, n = 0; i < 400 && n < 20; i++) { const g = any(); if (known(g)) continue; n++; const d = Math.min(9, ...gone.map((q) => apart(axes, g, q)), ...done.map((p) => apart(axes, g, p.g))); if (d > top) { top = d; best = g; } } return best && { g: best, mood: -1 };
  };
  /** How much ground a design wins over the front, goal by goal. For one goal that's simply how much better it is. */
  const gainOver = (front: Point[]) => { const span = front[0].y.map((_, k) => { const v = (front.length > 2 ? front : pool).map((p) => p.y[k]); return Math.max(...v) - Math.min(...v) || 1; }); return (y: number[]) => Math.min(...front.map((f) => Math.max(...f.y.map((v, k) => (v - y[k]) / span[k])))); };
  /** Learns from how an idea turned out: how far off the guess was, whether the mood paid, and how far to reach next time. */
  const weigh = ({ mood, arm, from, said, each }: Idea, p: Point | undefined) => {
    const lead = pool[0] as Point | undefined, better = !!p && (!lead || (p.ok !== lead.ok ? p.ok : !p.ok ? p.over < lead.over : p.y.length > 1 ? gainOver(frontOf(pool))(p.y) > 1e-3 : p.y[0] < lead.y[0])), real = better && (!lead?.ok || p!.y.length > 1 || lead.y[0] - p!.y[0] > 1e-4 * Math.abs(lead.y[0])); if (real) since = 0; if (p) pool = order([...pool, p], 240); if (mood < 0) return; pay[mood] = 0.85 * pay[mood] + (real ? 0.15 : 0);
    if (p && said) for (let k = G; k < p.v.length; k++) { const q = Math.min(10, Math.min(1, Math.abs(said.v[k] - p.v[k])) / Math.max(said.near, 1e-6)); rate[mood][k] = rate[mood][k] === undefined ? q : 0.6 * rate[mood][k] + 0.4 * q; }
    if (p && each) each.forEach((says, k) => { const old = miss[k]; miss[k] = says.map((s, b) => { const e = k < G ? Math.abs(s - p.v[k]) / (Math.abs(p.v[k]) + 1e-12) : Math.min(2, Math.abs(s - p.v[k])); return old ? 0.7 * old[b] + 0.3 * e : e; }); taste[k] = miss[k].indexOf(Math.min(...miss[k])); });
    if (said && mood < FAR) tight[mood] = said.near < (mood === NEAR ? SPACE[0] * arm! : SPACE[1] * Math.sqrt(free)); if (mood !== NEAR || arm !== reach) return; const far = p ? Math.max(...p.g.map((t, j) => (axes[j].pick ? 0 : Math.abs(t - from![j])))) : 0; reach = !better || far < 0.2 * reach ? Math.max(1e-5, reach * 0.5) : far > 0.7 * reach ? Math.min(0.5, reach * 2) : reach;
  };
  /** While nothing works, from half way on: take one limit at a time, hold all the others, and see how little it would have to give. That finds a design that works if there is one, and says what to ease if there isn't. Limits take short turns, and after two each only those that easing alone can fix get more. */
  const had: number[] = [], reaches: number[] = []; let turn = Math.max(queue.length, budget * 0.5); const name = (k: number) => job.limits?.[k - G] ?? `limit ${k - G + 1}`, pc = (v: number) => (v >= 0.1 ? `${Math.round(v * 100)}%` : v >= 0.001 ? `${+(v * 100).toPrecision(1)}%` : "under 0.1%"), closest = () => done.reduce((a, b) => (b.trial!.over < a.trial!.over ? b : a));
  const face = (k: number) => { reaches[aim + 1] = reach; aim = k; pool = order(done.map((p) => judge(p)), 240); reach = Math.max(0.05, reaches[k + 1] ?? 0.25); tight.fill(false); };
  const alone = (p: Point, k: number) => p.v.every((v, q) => q < G || (q === k ? v > FINE : v <= FINE)), ask = () => { turn = tried + Math.max(6, budget * 0.08); const v = closest().v, open = v.map((_, k) => k).filter((k) => k >= G && v[k] > -0.25 && ((had[k] ?? 0) < 2 || done.some((p) => alone(p, k)))).sort((a, b) => (had[a] ?? 0) - (had[b] ?? 0) || v[b] - v[a]), k = open[0] ?? -1; had[k] = (had[k] ?? 0) + 1; face(k); };
  /** The best all round: nearest the corner where every goal is as good as it gets, each goal scaled by how much it varies along the front. */
  const middle = (f: Point[]) => { const low = f[0].y.map((_, k) => Math.min(...f.map((p) => p.y[k]))), span = low.map((l, k) => Math.max(...f.map((p) => p.y[k])) - l || 1), far = (p: Point) => Math.hypot(...p.y.map((v, k) => (v - low[k]) / span[k])); return f.reduce((a, b) => (far(b) < far(a) ? b : a)); };
  const note = () => { if (tried <= given) return "Trying the designs it was given"; if (all) return "Few enough to try them all, likeliest first"; if (queue.length) return "Trying a spread of designs"; if (!done.length) return "Nothing could be built yet"; if (works) return tried < budget * 0.9 ? "Improving on the best" : "Finishing off the best"; if (aim >= 0) return `Nothing works yet. Seeing how far ${name(aim)} would have to ease`; const v = closest().v; let k = G; for (let i = G; i < v.length; i++) if (v[i] > v[k]) k = i; return `Nothing works yet. The closest misses ${name(k)} by ${pc(v[k])}`; };
  while (tried < budget) {
    if (!works && !all && !queue.length && done.length > 3 && tried >= turn) ask(); const next = queue.shift() ?? (all && tried > size / 2 ? rest.pop() : undefined), idea = next ? { g: next, mood: -1 } : all && tried > size / 2 ? undefined : think() ?? (rest.length ? { g: rest.pop()!, mood: -1 } : undefined); if (!idea) break; if (known(idea.g)) continue;
    const p = attempt(idea.g); if (p?.trial!.ok && aim >= 0) { done.pop(); face(-1); done.push(judge(p)); } weigh(idea, p); if (yield { tried, budget, ok: works, best: done.length ? (works ? middle(frontOf(pool)) : closest()).trial : undefined, note: note(), since }) break;
  }
  // ---- summing up ----
  // Different settings can come to the same machine, like two flying times that end up with the same battery. Those are listed once.
  if (aim >= 0) face(-1); const met = new Set<string>(), distinct = done.filter((p) => { const k = p.v.map((v) => v.toPrecision(10)).join(); return !met.has(k) && met.add(k); }), front = frontOf(distinct), found: Found = { best: [], front: front.map((p) => p.trial!), tried, ok: works, unbuilt: gone.length, stuck: [], blockers: [], matters: [], trouble }; if (!done.length) return found;
  /** How much of the swing in each goal and limit comes from each variable: change them one at a time on the guess, all over the ranges, and add up the squares (Jansen's estimate of the total effect). */
  const L = done[0].v.length, sway = Array.from({ length: L }, () => Array(V).fill(0) as number[]), low = sway.map((_, k) => Math.min(...done.map((p) => p.v[k]))), high = sway.map((_, k) => Math.max(...done.map((p) => p.v[k])));
  const lead = works ? middle(front) : closest(), wide = done.map((p) => ({ p, d: apart(axes, p.g, lead.g) })).sort((a, b) => a.d - b.d).slice(0, 40).map((q) => q.p), gap = done.map((p) => Math.min(...wide.map((q) => apart(axes, p.g, q.g)))); while (wide.length < Math.min(CAP, done.length)) { const i = gap.indexOf(Math.max(...gap)); wide.push(done[i]); done.forEach((p, k) => (gap[k] = Math.min(gap[k], apart(axes, p.g, done[i].g)))); }
  const m = done.length > 3 ? learn(wide, gone.slice(-CAP), axes, G, 1, taste) : undefined;
  const hits = axes.map(() => 1e-9); if (m) for (let i = 0, n = 0; i < 4000 && n < 6000 / (V + 1); i++) { const g = any(), a = m.at(g); if (a.lost) continue; n++; for (let j = 0; j < V; j++) { if (axes[j].n === 1) continue; const h = g.slice(); h[j] = axes[j].pick ? dice(axes[j].n) : axes[j].snap(rnd()); const b = m.at(h); if (b.lost) continue; hits[j]++; for (let k = 0; k < L; k++) sway[k][j] += (clamp(a.v[k], low[k], high[k]) - clamp(b.v[k], low[k], high[k])) ** 2; } }
  const share = sway.map((r) => { const s = r.map((v, j) => v / hits[j]), t = s.reduce((a, v) => a + v, 0); return s.map((v) => (t > 0 ? v / t : 0)); }), counts = axes.map((a, j) => a.n > 1 && (!m || share.some((s) => s[j] > 0.02))); if (m) found.matters = axes.map((a, j) => ({ id: a.id, share: share.slice(0, G).reduce((s, v) => s + v[j], 0) / G })).sort((a, b) => b.share - a.share);
  const chosen = new Map<Point, string[]>(), add = (p: Point, why: string) => chosen.set(p, [...(chosen.get(p) ?? []), why]), differ = (p: Point, q: Point) => axes.some((a, j) => counts[j] && (a.pick ? p.g[j] !== q.g[j] : Math.abs(p.g[j] - q.g[j]) > 0.15));
  if (works && G > 1) { add(lead, "all"); job.goals.forEach((goal, k) => add(front.reduce((a, b) => (b.y[k] < a.y[k] ? b : a)), goal.id)); }
  else if (works) { const ok = order(distinct.filter((p) => p.ok)), y = ok[0].y[0], most = y + 0.1 * Math.max(Math.abs(y), ok[ok.length >> 1].y[0] - y); add(lead, "all"); for (const p of ok) { if (chosen.size > 3 || p.y[0] > most) break; if ([...chosen.keys()].every((q) => differ(p, q))) add(p, "other"); } }
  else add(lead, "closest");
  if (works < tried * 0.05) { // each limit's own fix is the design that misses nothing else, by as little as possible
    const names = Array.from({ length: L - G }, (_, i) => i + G), rows = names.flatMap((k) => { const over = done.filter((p) => p.v[k] > FINE), fix = works ? undefined : over.filter((p) => alone(p, k)).sort((a, b) => a.v[k] - b.v[k])[0], share = works ? (over.length ? median(over.map((p) => p.v[k])) : 0) : (fix ?? lead).v[k]; return share > (works || fix ? FINE : 0.01 * lead.trial!.over) ? [{ limit: name(k), missed: over.length, share, alone: !!fix, fix }] : []; });
    rows.sort((a, b) => (works ? b.missed - a.missed : a.alone !== b.alone ? (a.alone ? -1 : 1) : a.alone ? a.share - b.share : b.share - a.share)); found.blockers = rows.map(({ fix, ...row }) => { if (fix) add(fix, row.limit); return row; });
  }
  found.best = [...chosen].map(([p, why]) => ({ ...p.trial!, why })); const group = works && G > 1 ? front : [lead], end = (p: Point, j: number) => (p.g[j] < 0.01 ? "min" : p.g[j] > 0.99 ? "max" : undefined);
  // Sitting on an end can be luck. The range is only what holds a design back if a shorter one would make it worse, so ask the guess that.
  const worst = works ? 0 : lead.v.reduce((b, v, k) => (k > G && v > lead.v[b] ? k : b), G), top = lead.v.map((v, k) => (k < G ? v : Math.max(v, 0))), caps = (m: Guess) => top.flatMap((t, k): [number, number][] => (k === worst || (!works && k < G) ? [] : [[k, m.bend[k].to(t)]]));
  const held = (j: number, at: string) => { if (!m) return true; const a = axes[j], cut = a.step ? a.snap(lead.g[j], at === "max" ? -0.5 : 1.5) : at === "max" ? 0.9 : 0.1, lo = axes.map((_, i) => (i === j && at === "min" ? cut : 0)), hi = axes.map((_, i) => (i === j && at === "max" ? cut : 1)), { v, lost } = m.at(sharpen(m, lead.g.map((t, i) => (i === j ? cut : t)), worst, caps(m), axes, lo, hi, 0.1)); return lost || v.some((v, k) => (works || k >= G) && v - top[k] > (k < G ? Math.max(3e-3 * Math.abs(top[k]), 3e-5 * (high[k] - low[k])) : 3e-3)); };
  found.stuck = axes.flatMap((a, j) => { const at = a.pick || a.n < 2 ? undefined : end(lead, j); return at && group.filter((p) => end(p, j) === at).length * 2 >= group.length && held(j, at) ? [{ id: a.id, at }] : []; }); return found;
}
export function search(job: Job): Found { const run = searching(job); for (;;) { const r = run.next(); if (r.done) return r.value; } }
