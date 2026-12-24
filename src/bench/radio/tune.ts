// Turns an antenna's sizes until it does what's wanted. It knows nothing about any particular kind: it only turns numbers and looks at what the simulator says.
import type { Engine } from "../sim/engine";
import { limits, make, sizes, type Made, type Shape, type Sizes } from "./shape";
import { between, glance, light, piece, see, type Seen } from "./solve";
import { back, backDb, C0, cx, lowest, type Cx } from "./sums";

/** What's wanted of it. Each is worth so much, and only what's asked for counts. */
export type Goals = {
  hz: number; /** Good across this much either side, hertz in all. */ band?: number; ohms: number; /** Decibels that may come back: -14 is comfortable, -10 will do. */ back?: number;
  /** dBi it should reach, or "most" for as much as there is. */ gain?: number | "most"; /** Decibels quieter behind. */ front?: number; /** Waves that turn. */ circular?: boolean; /** Longest side allowed, mm. */ biggest?: number; /** Degrees up it should point. */ up?: number; /** Share that has to come out. */ good?: number;
};
/** How far off the goals it is. 0 is all met. */
export function off(g: Goals, m: Made, zs: Cx[], s?: { gain: number; front: number; round: number; up: number; good: number }): number {
  let t = 0; const want = g.back ?? -16; for (const z of zs) { const b = backDb(z, g.ohms); t += Math.max(0, (b - want) / 10) ** 2 * 3 + cx.abs(back(z, g.ohms)) * 0.25; } t /= zs.length;
  if (s) { if (g.gain !== undefined) t += g.gain === "most" ? (12 - s.gain) * 0.12 : Math.max(0, g.gain - s.gain) ** 2 * 0.6; if (g.front) t += Math.max(0, (g.front - s.front) / 6) ** 2; if (g.circular) t += Math.max(0, (s.round - 2) / 4) ** 2; if (g.up !== undefined) t += Math.max(0, (Math.abs(s.up - g.up) - 8) / 20) ** 2; if (g.good) t += Math.max(0, (g.good - s.good) * 5) ** 2; }
  if (g.biggest) t += (Math.max(0, long(m) - g.biggest) / (g.biggest * 0.05)) ** 2; return t;
}
export const long = (m: Made) => Math.max(...m.hi.map((v, k) => v - m.lo[k]));
const at = (g: Goals) => (g.band ? [g.hz - g.band / 2, g.hz, g.hz + g.band / 2] : [g.hz]);
export type Tuned = { set: Sizes; off: number; was: number; /** Simulations it took. */ goes: number; /** What was turned. */ turned: string[] };
/** Which sizes may be turned: everything that isn't fixed by its nature or by the person. */
export const free = (s: Shape, held: string[] = []) => s.sizes.filter((z) => !z.fixed && !z.whole && !held.includes(z.id)).map((z) => z.id);

/** A size that only sets a coil or a capacitor, not where any metal goes. */
const onlyPart = (s: Shape, id: string) => (s.parts?.length ?? 0) === 1 && (s.feeds?.length ?? 0) === 1 && !new RegExp(`\\b${id}\\b`).test(JSON.stringify([s.wires, s.feeds, s.sizes.map((z) => [z.is, z.low, z.high])]));
/** The best value for a coil or a capacitor, however sharp the tuning. The wires are solved once with the part taken out and its place treated as a second feed, and then every value is a line of sums instead of another simulation. */
export function trim(e: Engine, s: Shape, hz: number, set: Sizes, id: string): number {
  const m = make(s, hz, set), p = m.parts[0]; if (!p) return m.env[id]; const long2 = C(hz) / 40, two = { ...m, parts: [], feeds: [m.feeds[0], { wire: p.wire, at: p.at, volts: 0, late: 0, where: p.where }] }, run = (v: Cx[]) => light(e, two, hz, { long: long2, volts: v }).zs.map((z, i) => cx.div(v[i], z)), tiny: Cx = [1e-9, 0], a = run([[1, 0], tiny]), b = run([tiny, [1, 0]]), w = 2 * Math.PI * hz;
  const load = (v: number): Cx => { const q = make(s, hz, { ...set, [id]: v }).parts[0]; if (!q) return [0, 0]; const x = q.nh * 1e-9 * w, c = q.pf ? 1 / (w * q.pf * 1e-12) : 0; if (!q.side) return [q.ohm, x - c]; let y: Cx = [q.ohm ? 1 / q.ohm : 0, 0]; if (x) y = cx.sub(y, [0, 1 / x]); if (c) y = cx.add(y, [0, 1 / c]); return cx.div([1, 0], y); }, bad = (v: number) => { const yin = cx.sub(a[0], cx.div(cx.mul(b[0], a[1]), cx.add(b[1], cx.div([1, 0], load(v))))); return cx.abs(back(cx.div([1, 0], yin), m.ohms)); };
  // The only part of that which changes is the load, and it's smooth between close values, so a fine sweep can't miss a dip. Then close in on it.
  const [lo, hi] = limits(s, m.env, id), l0 = Math.log(Math.max(lo, hi * 1e-5)), l1 = Math.log(hi), n = 1500; let pick = l0, low = Infinity; for (let i = 0; i <= n; i++) { const l = l0 + ((l1 - l0) * i) / n, v = bad(Math.exp(l)); if (v < low) { low = v; pick = l; } } let h = (l1 - l0) / n; for (let k = 0; k < 40; k++) { for (const d of [-h, h]) { const v = bad(Math.exp(pick + d)); if (v < low) { low = v; pick += d; } } h *= 0.7; } return Math.exp(pick);
}
const C = (hz: number) => C0 / hz;

/** Tunes wires. Each look takes thousandths of a second, so it can afford hundreds: once for the frequency alone, then everything together. */
export function* tuneWires(e: Engine, s: Shape, g: Goals, set: Sizes, o: { held?: string[]; most?: number; only?: string[] } = {}): Generator<number, Tuned> {
  const every = (o.only ?? free(s, o.held)).slice(0, 8), part = every.find((id) => onlyPart(s, id)), ids = every.filter((id) => id !== part), far = g.gain !== undefined || !!g.front || !!g.circular || g.up !== undefined || !!g.good, start = sizes(s, g.hz, set); let goes = 0;
  // A long coil takes twenty times as long to solve as a dipole, so it gets fewer looks. Counted in pieces, not seconds, so the same design comes out on any computer.
  const m0 = make(s, g.hz, set), each1 = piece(m0, g.hz, 0.55) * 1000, bits = m0.wires.reduce((t, w) => t + Math.max(1, Math.ceil(Math.hypot(w.a[0] - w.b[0], w.a[1] - w.b[1], w.a[2] - w.b[2]) / each1)), 0), few = Math.min(1, (90 / bits) ** 1.5), most = Math.max(26, Math.round((o.most ?? 320) * few)), wide = most < 45 ? 3 : most < 100 ? 6 : 9;
  // Every size is turned in shares of itself, or of the room it has if it could be nothing.
  const room = Object.fromEntries(ids.map((id) => [id, limits(s, start, id)])), size = (id: string, x: number) => { const [lo, hi] = room[id], v = Math.abs(start[id]) > (hi - lo) * 1e-3 ? start[id] * (1 + x) : start[id] + x * (hi - lo); return Math.min(hi, Math.max(lo, v)); }, turned = (x: number[], which = ids): Sizes => ({ ...set, ...Object.fromEntries(which.map((id, i) => [id, size(id, x[i])])) });
  const own = { ...s, ohms: g.ohms }, fit = (v: Sizes): Sizes => (part ? { ...v, [part]: trim(e, own, g.hz, v, part) } : v), miss = (v: Sizes) => { goes++; try { const m = make(own, g.hz, fit(v)), r = glance(e, m, at(g), { far, fine: 0.55 }); return off(g, m, r.zs, r.seen); } catch { return 1e6; } }, was = part ? NaN : miss(set); let best: Sizes = turned(ids.map(() => 0)), is = miss(best);
  // First, ring at the right frequency: walk whichever size moves it, until what comes back is least.
  const first = s.sizes.filter((z) => z.does === "tunes" && ids.includes(z.id)).map((z) => z.id); if (first.length === 1) { const id = first[0]; let pick = 0; for (let i = -wide; i <= wide; i++) { const v = { ...best, [id]: size(id, (i * 0.4) / wide) }, q = i ? miss(v) : is; if (q < is) { is = q; pick = i; } yield ((i + wide + 1) / (wide * 2 + 2)) * 0.12; } best = { ...best, [id]: size(id, (pick * 0.4) / wide) }; }
  // A quick look round first, spread evenly over the room there is, so it starts in the right valley.
  const spots = ids.length && is > 0.05 ? Math.min(26, 6 + ids.length * 6, Math.floor(most / 4)) : 0, halton = (i: number, b: number) => { let f = 1, r = 0; for (let k = i; k > 0; k = Math.floor(k / b)) { f /= b; r += f * (k % b); } return r; }; for (let i = 1; i <= spots; i++) { const v: Sizes = { ...best }; ids.forEach((id, k) => { const [lo, hi] = room[id], b = best[id], u = halton(i, [2, 3, 5, 7, 11, 13, 17, 19][k]), narrow = first.length === 1 && id === first[0]; v[id] = narrow ? Math.min(hi, Math.max(lo, b * (0.94 + 0.12 * u))) : Math.max(lo, b * 0.6) + u * (Math.min(hi, Math.max(b * 1.7, lo + (hi - lo) * 0.3)) - Math.max(lo, b * 0.6)); }); const q = miss(v); if (q < is) { is = q; best = v; } yield 0.12 + (i / spots) * 0.13; }
  // Then everything at once, from there, and again from where that ends in case it stopped on a ledge.
  for (let k = 0; k < 3 && ids.length; k++) { const base = best, spin = (x: number[]): Sizes => ({ ...set, ...Object.fromEntries(ids.map((id, i) => { const [lo, hi] = room[id], b = base[id] ?? start[id]; return [id, Math.min(hi, Math.max(lo, Math.abs(b) > (hi - lo) * 1e-3 ? b * (1 + x[i]) : b + x[i] * (hi - lo)))]; })) }); const each = Math.ceil((most - goes) / (3 - k)); if (each < ids.length + 3) break; const r = lowest((x) => miss(spin(x)) + x.reduce((t, v) => t + Math.max(0, Math.abs(v) - 0.6) ** 2, 0), ids.map(() => 0), { step: k ? 0.025 : 0.06, most: each, near: 1e-4 }); if (r.is < is - 1e-9) { is = r.is; best = spin(r.x); } yield 0.25 + ((k + 1) / 3) * 0.75; if (is < 0.02) break; }
  best = neat(best, s, g.hz); return { set: part ? { ...best, ...neat(fit(best), s, g.hz) } : best, off: is, was: Number.isNaN(was) ? is : was, goes, turned: every };
}
/** Sizes somebody can actually cut: tenths of a millimetre for anything small, whole ones for anything over a metre. */
export function neat(v: Sizes, s: Shape, hz: number): Sizes { const e = sizes(s, hz, v); return Object.fromEntries(Object.entries(v).map(([k, x]) => { const z = s.sizes.find((q) => q.id === k); if (!z) return [k, x]; const y = e[k], a = Math.abs(y), to = z.whole ? 1 : z.unit === "°" ? 0.5 : z.unit === "" ? 10 ** (Math.floor(Math.log10(a || 1)) - 3) : a >= 2000 ? 1 : a >= 60 ? 0.1 : a >= 10 ? 0.05 : 0.01; return [k, Number((Math.round(y / to) * to).toPrecision(8))]; })); }

/** Where an antenna works, and what it looks like there: the middle of the band around its best frequency. The middle, because two dips close together make one wide band, and the lower of them can swap over with the smallest change. */
export function rings(sweep: Seen["sweep"], hz: number, ohms: number): { hz: number; z: Cx } {
  const lo = sweep[0].hz, hi = sweep[sweep.length - 1].hz, n = 240, f = (i: number) => lo + ((hi - lo) * i) / n, d = Array.from({ length: n + 1 }, (_, i) => backDb(between(sweep, f(i)), ohms)); let k = 0; d.forEach((v, i) => { if (v < d[k]) k = i; }); const level = Math.max(-9.5, d[k] + 2); let a = k, b = k; while (a > 0 && d[a - 1] <= level) a--; while (b < n && d[b + 1] <= level) b++; const at = d[k] > -0.02 ? hz : (f(a) + f(b)) / 2; return { hz: at, z: between(sweep, at) };
}
/** Tunes a board. Each look takes seconds, so it learns as much as it can from each one: how far off the frequency is, and which side of the wanted ohms. It starts from a guess of how each size moves those and corrects the guess as it goes. */
export function* tuneBoard(e: Engine, s: Shape, g: Goals, set: Sizes, o: { held?: string[]; most?: number; fine?: number; said?: (says: string) => void } = {}): Generator<number, Tuned & { seen?: Seen }> {
  const held = o.held ?? [], one = s.sizes.find((z) => z.does === "tunes" && !held.includes(z.id)), two = s.sizes.find((z) => z.does === "fits" && !held.includes(z.id)), ids = [one, two].flatMap((z) => (z ? [z.id] : [])), most = o.most ?? 7, start = sizes(s, g.hz, set); if (!ids.length) return { set, off: 0, was: 0, goes: 0, turned: [] };
  let x = ids.map((id) => start[id]), goes = 0, best: { x: number[]; is: number }, was = 0; const room = ids.map((id) => limits(s, start, id)), into = (v: number, i: number) => Math.min(room[i][1], Math.max(room[i][0], v)), span = (i: number) => Math.max(Math.abs(start[ids[i]]), (room[i][1] - room[i][0]) * 0.1);
  const look = function* (at: number[]): Generator<number, { r: number[]; b: number }> { goes++; const m = make({ ...s, ohms: g.ohms }, g.hz, { ...set, ...Object.fromEntries(ids.map((id, i) => [id, at[i]])) }), k = goes, it = see(e, m, { fine: o.fine ?? 0.7, blind: true, from: g.hz * 0.6, to: g.hz * 1.45, many: 90 }); let n = it.next(); while (!n.done) { yield Math.min(0.99, (k - 1 + n.value) / most); n = it.next(); } const seen = n.value, f = rings(seen.sweep, g.hz, g.ohms), b = Math.max(...at3(seen, g)), over = Math.log(Math.max(1, Math.hypot(f.z[0], f.z[1])) / g.ohms); o.said?.(`rings at ${(f.hz / 1e6).toFixed(0)} MHz, ${f.z[0].toFixed(0)} ohms`); return { r: [Math.log(f.hz / g.hz), over], b }; };
  const at3 = (seen: Seen, q: Goals) => at(q).map((hz) => backDb(between(seen.sweep, hz), q.ohms));
  const good = g.back ?? -14, F = one ? 0 : -1, M = two ? ids.length - 1 : -1, share = (a: number[], b: number[]) => a.map((v, i) => (v - b[i]) / span(i)); let now = yield* look(x); was = now.b; best = { x: [...x], is: now.b };
  const go = function* (step: number[]): Generator<number, number[] | null> { const next = x.map((v, i) => into(v + Math.max(-0.3, Math.min(0.3, step[i])) * span(i), i)), real = share(next, x); if (Math.hypot(...real) < 4e-4) return null; const then = yield* look(next), d = [0, 1].map((k) => then.r[k] - now.r[k]); if (then.b < best.is) best = { x: [...next], is: then.b }; x = next; now = then; return [...real, ...d]; };
  // The frequency first, with the one size that moves it. It falls about as fast as that grows, less the part of the antenna that isn't being turned, and each look says better how fast.
  let slope = -0.6; const ring = function* (looks: number): Generator<number, void> { for (let k = 0; k < looks && F >= 0 && goes < most && best.is > good && Math.abs(now.r[0]) > 0.006; k++) { const r = yield* go(x.map((_, i) => (i === F ? -now.r[0] / slope : 0))); if (!r) return; const s1 = r[ids.length] / (r[F] || 1); if (s1 < -0.1 && s1 > -3) slope = s1; } }; yield* ring(3);
  // Then, if it still doesn't fit, see what the feed does and turn both at once.
  if (M >= 0 && goes < most && best.is > good) { const r = yield* go(x.map((_, i) => (i === M ? Math.max(-0.2, Math.min(0.2, -now.r[1] * 0.7 || 0.1)) : 0))); if (r) { let J = [r[ids.length] / r[M], r[ids.length + 1] / r[M]]; while (goes < most && best.is > good) { const m = Math.abs(J[1]) < 0.15 ? 0 : -now.r[1] / J[1], f = -(now.r[0] + J[0] * m) / slope, t = yield* go(x.map((_, i) => (i === M ? m : f))); if (!t) break; if (Math.abs(t[M]) > 0.02) J = [J[0], (t[ids.length + 1] / t[M] + J[1]) / 2]; } } }
  return { set: neat({ ...set, ...Object.fromEntries(ids.map((id, i) => [id, best.x[i]])) }, s, g.hz), off: Math.max(0, best.is - good), was, goes, turned: ids };
}

// ---- does it matter if it's cut badly? ----
export type Slip = { id: string; name: string; /** Megahertz it moves for each millimetre (or other unit) longer. */ moves: number; unit: string };
/** Which sizes need care. A little more frequency and a little more size each move what comes back, and the trade between the two is how far one shifts the other, however wide the band is. */
export function care(e: Engine, s: Shape, hz: number, set: Sizes): Slip[] {
  const base = make(s, hz, set), at = (m: Made, f: number) => back(glance(e, m, [f], { fine: 1 }).zs[0], m.ohms), df = hz * 0.004, a = at(base, hz - df), b = at(base, hz + df), f = cx.by(cx.sub(b, a), 1 / (2 * df)), ff = f[0] ** 2 + f[1] ** 2;
  return s.sizes.filter((z) => !z.whole && !z.fixed && /* A ratio or an angle has no ruler to it. */ (z.unit ?? "mm") === "mm").map((z) => { const v = base.env[z.id], step = Math.max(0.02, Math.abs(v) * 0.006), unit = z.unit ?? "mm"; try { const g = cx.by(cx.sub(at(make(s, hz, { ...set, [z.id]: v + step }), hz), at(make(s, hz, { ...set, [z.id]: v - step }), hz)), 1 / (2 * step)); return { id: z.id, name: z.name, moves: -(f[0] * g[0] + f[1] * g[1]) / ff / 1e6, unit }; } catch { return { id: z.id, name: z.name, moves: 0, unit }; } }).sort((x, y) => Math.abs(y.moves * base.env[y.id]) - Math.abs(x.moves * base.env[x.id]));
}
