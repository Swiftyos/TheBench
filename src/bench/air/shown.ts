// The air round an aircraft, ready to look at: streams that show where it goes, the push and pull it puts on every part of the skin, and a slice through it at the wing. The engine works out the air (flow.ts asks it to); this picks out what's worth seeing, and says what it means.
import type { Shape as Solid } from "../geometry";
import { finding, type Finding } from "../lab/finding";
import type { Sheet } from "../lab/heat";
import type { Built } from "../machine/model";
import { euler, type Engine, type Flow, type Vec } from "../sim/engine";
import { judge, waysOf, type Took } from "./blown";
import { airOf, flyerOf } from "./flies";
import { blow, craftFrom, type Craft, type Settled, type Way } from "./flow";
import { air, G } from "./mission";

const RAD = Math.PI / 180, sq = (x: number) => x * x, clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export type Seen = Way & { says: string; /** The wind isn't the same on both sides, so both have to be worked out. */ both?: boolean };
/** Everything the airflow needs to know about one aircraft, once it's built. */
export type Airs = { craft: Craft; ways: Seen[]; took: Took; /** How far its pitch controls go, degrees. */ throw: number };
/** What gets drawn. Lengths are millimetres in the aircraft's own frame, where its first link is. */
export type Breeze = {
  way: string; v: number; mach: number;
  /** Streams of air: x, y, z and speed (m/s) for each point, one stream after another, and how many points each has. `step` is the seconds between points at the wind's own speed. */ lines: { at: Float32Array; n: number[]; step: number };
  /** The skin, one triangle after another in each part's own frame, with which way it faces and the pressure on it, Pa over the still air's. */ skin: { key: string; at: Float32Array; face: Float32Array; pa: Float32Array }[];
  press: { lo: number; hi: number }; speed: { lo: number; hi: number }; slice: Sheet & { calm: number; clear: readonly [number, number] }; /** How far the streams run, for the camera: lowest and highest corner. */ size: number;
};

/** Which ways of flying there are to look at. Only names, so that a list can be made before anything has been worked out. */
export const WAYS = { cruise: ["Air in the cruise", "Level, at the speed it was made for"], slow: ["Air in slow flight", "Near the ground, a quarter above the speed where the wing lets go"], side: ["Air in a side wind", "The wind comes from ten degrees off its nose"], hard: ["Air in a hard turn", "Pulling more than its own weight, with the wing bending"], fast: ["Air flat out", "As fast as it's ever allowed to go"], sonic: ["Air near the speed of sound", "Faster than it should go, to see the shock waves"] } as const;
export type WayId = keyof typeof WAYS;
/** The ones this machine has. Anything with wings gets them, whoever drew it. */
export function waysFor(b: Built): WayId[] { if (b.m.airs) return b.m.airs.ways as WayId[]; const o = flown(b); return o && (b.m.surfaces ?? []).some((x) => !x.s.tail && !x.s.fin) ? waysOf(undefined, o).map((w) => w.id as WayId) : []; }
/** How fast a machine says it flies, for one whose family says nothing about its air. */
function flown(b: Built) { const fact = (id: string) => b.m.facts.find((f) => f.id === id)?.value, v = (fact("cruise") ?? 0) / 3.6; return v > 1 ? { v, high: 0, stall: (fact("stall") ?? v * 1.98) / 3.6, pull: 4, fast: v * 1.5 } : null; }
const known = new WeakMap<Built["shapes"], Airs | null>();
/** What a machine's own family says about its air, or for one that says nothing, what its wings, weight and speeds say. */
export function airsOf(e: Engine, b: Built): Airs | null {
  const had = known.get(b.shapes); if (had !== undefined) return had; const keep = (x: Airs | null) => { known.set(b.shapes, x); return x; }; if (b.m.airs) return keep(b.m.airs.of(b, e));
  const o = flown(b), y = o && flyerOf(b, o.v); if (!o || !y) return keep(null); const a = airOf(e, y), box = y.pod, ring = (x: number, k: number): [number, number, number, number, number] => [x * 1000, (box?.[1] ?? 0) * k * 1000, (box?.[2] ?? 0) * k * 1000, 0, 2.4];
  const mid = b.m.hits.find((h) => h.box)?.at[0] ?? 0, L = box?.[0] ?? 0, body = box ? [ring(mid / 1000 + L / 2, 0.12), ring(mid / 1000 + L * 0.4, 0.7), ring(mid / 1000 + L * 0.2, 1), ring(mid / 1000 - L * 0.15, 1), ring(mid / 1000 - L * 0.5, 0.35)] : undefined;
  const craft = craftFrom({ surfaces: y.list, body, kg: y.kg, com: y.com, S: a.S, b: a.b, c: a.c, slope: a.clAlpha, steady: a.steady }); return keep({ craft, ways: waysOf(craft, o), took: { k: 1 / (Math.PI * 0.85 * (sq(a.b) / a.S)), cd0: 0.04, wave: 0, half: a.b / 2, jet: false, crewed: false, wired: false, slender: false }, throw: throwOf(craft) });
}
export const throwOf = (c: Craft) => Math.max(...c.surfaces.filter((s) => s.flap?.channel === 1 || s.vee).map((s) => s.flap?.throw ?? 0), 0) || 25;

// ---- the skin ----
/** What's outside and what isn't, by the names parts go by. Only what the wind touches is painted. */
const OUTSIDE = /wing|outer|middle|inner|tail|fin|elev|rudder|ailer|flap|fuselage|hatch|door|canard|nacelle|engine|cowl|pod|skin|body|hull|nose|canopy|boom$/, INSIDE = /servo|rod|spar|joiner|bolt|mount|foot|clamp|motor|bracket|screw|plate|horn|battery|prop|rotor|tilt-arm|servo|wheel|leg/;
/** Pressures at the places the sums know them, to look up from anywhere near. */
class Felt {
  private box = new Map<string, number[]>(); constructor(private s: Float64Array, private r: number) { for (let i = 0; i < s.length; i += 9) { const k = this.key(s[i], s[i + 1], s[i + 2]); (this.box.get(k) ?? this.box.set(k, []).get(k)!).push(i); } }
  private key(x: number, y: number, z: number) { return `${Math.floor(x / this.r)},${Math.floor(y / this.r)},${Math.floor(z / this.r)}`; }
  /** Pressure over the wind's own, from the samples that face the same way, nearest first. Nothing if there are none. */
  at(p: Vec, n: Vec): number { const { s, r } = this; let sum = 0, all = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const i of this.box.get(this.key(p[0] + a * r, p[1] + b * r, p[2] + c * r)) ?? []) { const f = s[i + 3] * n[0] + s[i + 4] * n[1] + s[i + 5] * n[2]; if (f < 0.15) continue; const x = p[0] - s[i], y = p[1] - s[i + 1], z = p[2] - s[i + 2], out = x * n[0] + y * n[1] + z * n[2], d = x * x + y * y + z * z - out * out * 0.85; if (d > r * r) continue; const w = (f * f * s[i + 6]) / (d + 0.004 * r * r) ; sum += w * s[i + 7]; all += w; } return all ? sum / all : NaN; }
}
/** A part's faces cut up small enough to carry a smooth picture, with rounded shading where faces nearly line up. Neighbours cut a shared edge the same way, so nothing gapes. */
export function fine(s: Solid, most: number): { at: number[]; face: number[] } {
  const P = s.positions, T = s.triangles, id = new Int32Array(P.length / 3), seen = new Map<string, number>(); for (let i = 0; i < id.length; i++) { const k = `${Math.round(P[i * 3] * 50)},${Math.round(P[i * 3 + 1] * 50)},${Math.round(P[i * 3 + 2] * 50)}`; let q = seen.get(k); if (q === undefined) seen.set(k, (q = seen.size)); id[i] = q; }
  const n = T.length / 3, N = new Float64Array(n * 3), on: number[][] = Array.from({ length: seen.size }, () => []); for (let t = 0; t < n; t++) { const [a, b, c] = [T[t * 3] * 3, T[t * 3 + 1] * 3, T[t * 3 + 2] * 3], u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]; N[t * 3] = u[1] * v[2] - u[2] * v[1]; N[t * 3 + 1] = u[2] * v[0] - u[0] * v[2]; N[t * 3 + 2] = u[0] * v[1] - u[1] * v[0]; for (let k = 0; k < 3; k++) on[id[T[t * 3 + k]]].push(t); }
  const size = (t: number) => Math.hypot(N[t * 3], N[t * 3 + 1], N[t * 3 + 2]) || 1e-12, at: number[] = [], face: number[] = [];
  type P6 = [number, number, number, number, number, number]; const mid = (a: P6, b: P6): P6 => { const m = a.map((x, i) => (x + b[i]) / 2) as P6, l = Math.hypot(m[3], m[4], m[5]) || 1; m[3] /= l; m[4] /= l; m[5] /= l; return m; }, long = (a: P6, b: P6) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > most;
  const put = (a: P6, b: P6, c: P6, deep: number): void => { const x = deep < 9 && long(a, b), y = deep < 9 && long(b, c), z = deep < 9 && long(c, a), k = Number(x) + Number(y) + Number(z); if (!k) { for (const p of [a, b, c]) { at.push(p[0], p[1], p[2]); face.push(p[3], p[4], p[5]); } return; } const d = deep + 1;
    if (k === 3) { const p = mid(a, b), q = mid(b, c), r = mid(c, a); put(a, p, r, d); put(p, b, q, d); put(r, q, c, d); put(p, q, r, d); return; } if (k === 1) { if (x) { const p = mid(a, b); put(a, p, c, d); put(p, b, c, d); } else if (y) { const p = mid(b, c); put(b, p, a, d); put(p, c, a, d); } else { const p = mid(c, a); put(c, p, b, d); put(p, a, b, d); } return; }
    const [u, v, w] = !z ? [a, b, c] : !x ? [b, c, a] : [c, a, b], p = mid(u, v), q = mid(v, w); /* the edge from w to u stays whole */ put(p, v, q, d); put(u, p, q, d); put(u, q, w, d); };
  for (let t = 0; t < n; t++) { const s0 = size(t), corner = (k: number): P6 => { const i = T[t * 3 + k], m = [0, 0, 0]; for (const o of on[id[i]]) if ((N[o * 3] * N[t * 3] + N[o * 3 + 1] * N[t * 3 + 1] + N[o * 3 + 2] * N[t * 3 + 2]) / size(o) / s0 > 0.72) for (let q = 0; q < 3; q++) m[q] += N[o * 3 + q]; const l = Math.hypot(...m) || 1; return [P[i * 3], P[i * 3 + 1], P[i * 3 + 2], m[0] / l, m[1] / l, m[2] / l]; }; if (s0 > 1e-9) put(corner(0), corner(1), corner(2), 0); }
  return { at, face };
}
/** The pressure on every part of the skin. `q` is the wind's own pressure, Pa, times whatever puts slow air right. */
function painted(b: Built, c: Craft, flow: Flow, q: number): Breeze["skin"] {
  const raw = flow.skin(), n = raw.length / 9, all = new Float64Array(raw.length * (flow.half ? 2 : 1)); all.set(raw); if (flow.half) for (let i = 0; i < n; i++) { const o = (n + i) * 9; for (let k = 0; k < 9; k++) all[o + k] = raw[i * 9 + k]; all[o + 1] *= -1; all[o + 4] *= -1; }
  const felt = new Felt(all, Math.max(0.3 * c.c, 0.02 * c.b)), home = b.rest[0], out: Breeze["skin"] = [], back = (v: Vec): Vec => [0, 1, 2].map((k) => home.turn[k] * v[0] + home.turn[3 + k] * v[1] + home.turn[6 + k] * v[2]) as Vec;
  b.m.items.forEach((item, i) => {
    if (!OUTSIDE.test(item.type) || INSIDE.test(item.type)) return; const L = b.rest[item.link], R = euler(item.turn), turn = (m: ArrayLike<number>, v: Vec): Vec => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
    const { at, face } = fine(b.shapes[i][0], (c.c * 1000) / 13), pa = new Float32Array(at.length / 3); let hit = 0;
    for (let k = 0; k < pa.length; k++) { const p = turn(R, [at[k * 3], at[k * 3 + 1], at[k * 3 + 2]]), w = turn(L.turn, [p[0] + item.at[0], p[1] + item.at[1], p[2] + item.at[2]]), g = back([w[0] + L.at[0] - home.at[0], w[1] + L.at[1] - home.at[1], w[2] + L.at[2] - home.at[2]]), f = back(turn(L.turn, turn(R, [face[k * 3], face[k * 3 + 1], face[k * 3 + 2]]))), v = felt.at([g[0] / 1000, g[1] / 1000, g[2] / 1000], f); pa[k] = Number.isFinite(v) ? v * q : NaN; if (Number.isFinite(v)) hit++; }
    if (hit < pa.length * 0.35) return; /* A corner the sums have nothing for takes after the rest of its own face, or calm air. */ for (let t = 0; t < pa.length; t += 3) { const l = [pa[t], pa[t + 1], pa[t + 2]].filter(Number.isFinite), m = l.length ? l.reduce((a, x) => a + x, 0) / l.length : 0; for (let k = 0; k < 3; k++) if (!Number.isFinite(pa[t + k])) pa[t + k] = m; }
    out.push({ key: item.key, at: new Float32Array(at), face: new Float32Array(face), pa });
  }); return out;
}

// ---- streams and slices ----
/** Where the streams start: a row across the wing just over it and just under it, closer together at the tips where the air rolls up, and a ring round the nose. */
function starts(c: Craft, at: Settled, both: boolean): { from: number[]; back: number } {
  const wings = c.surfaces.filter((s) => !s.tail && !s.fin), half = c.b / 2, noses = c.hulls.filter((h) => !h.y).map((h) => h.rings[0]), front = Math.max(...wings.map((s) => s.lead[0] / 1000), ...noses.map((r) => r[0])), back = Math.min(...c.surfaces.map((s) => Math.min(s.lead[0] - s.chord[0], s.lead[0] - (s.sweep ?? 0) - s.chord[1]) / 1000), ...c.hulls.map((h) => h.rings.at(-1)![0])), x = front + 0.7 * c.c, from: number[] = [], slip = at.way.slip ?? 0;
  const high = (y: number): [number, number] => { const s = wings.find((w) => Math.abs(y) * 1000 <= w.lead[1] + w.span + 1) ?? wings.at(-1)!, f = clamp((Math.abs(y) * 1000 - s.lead[1]) / s.span, 0, 1); return [(s.lead[0] - (s.sweep ?? 0) * f) / 1000, (s.lead[2] + (s.rise ?? 0) * f) / 1000]; }, put = (y: number, z: number, to: number) => { /* The wind comes up at it, so a stream has to start low to meet the wing. A little way ahead of what it's for, so that a long nose doesn't push the start of it underground. */ const run = Math.min(x - to, 1.4 * c.c); from.push(to + run, y - Math.tan(slip) * run * (both ? 1 : 0), z - Math.tan(at.alpha) * run); };
  const N = 30; for (let i = 0; i < N; i++) { const t = (i + 0.5) / N, f = Math.sin((t * Math.PI) / 2) ** 0.85 * 1.05; for (const side of [1, -1]) { const y = side * f * half, [le, z] = high(y); for (const k of i % 2 ? [0.045] : [-0.02]) put(y, z + k * c.c, le); } }
  for (const s of c.surfaces.filter((q) => q.tail)) for (const f of [0.35, 0.75, 1.02]) for (const side of [1, -1]) put(side * (s.lead[1] + f * s.span * (s.vee ? Math.sin(Math.abs(s.lean ?? 0) * RAD) : 1)) / 1000, (s.lead[2] + f * (s.vee ? s.span * Math.cos((s.lean ?? 0) * RAD) : s.rise ?? 0)) / 1000 + 0.03 * c.c, s.lead[0] / 1000);
  for (const h of c.hulls.filter((q) => !q.y)) { const big = h.rings.reduce((a, r) => (r[1] > a[1] ? r : a)), n = 12; for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * 2 * Math.PI; put(0.17 * big[1] * Math.cos(a), h.rings[0][3] + 0.17 * big[2] * Math.sin(a), h.rings[0][0]); } }
  return { from, back };
}
const speedOf = (mach: number, wind: number, v: number) => (mach / wind) * v * Math.sqrt((1 + 0.2 * wind * wind) / (1 + 0.2 * mach * mach));
function look(b: Built, c: Craft, flow: Flow, at: Settled, both: boolean): Omit<Breeze, "skin" | "press"> {
  const { from, back } = starts(c, at, both), v = at.way.v, floor = -b.rest[0].at[2] / 1000, step = c.c / 9, x0 = Math.max(...from.filter((_, i) => i % 3 === 0)), far = x0 - back + Math.max(0.9 * c.b, 2.5 * c.c), raw = flow.lines(from, step, Math.ceil(far / step)), n: number[] = [], pts: number[] = [];
  for (const l of raw) { let k = 0; for (let i = 0; i < l.length; i += 4) { if (l[i + 2] < floor + 0.004 * c.b) { if (k) break; continue; } pts.push(l[i] * 1000, l[i + 1] * 1000, l[i + 2] * 1000, l[i + 3] * v); k++; } if (k > 3) n.push(k); else pts.length -= k * 4; }
  // A slice standing along the wind, through the wing out where nothing else is in the way.
  const wings = c.surfaces.filter((s) => !s.tail && !s.fin), y = c.b * 0.2, s = wings.find((w) => y * 1000 <= w.lead[1] + w.span) ?? wings[0], f = clamp((y * 1000 - s.lead[1]) / s.span, 0, 1), chord = (s.chord[0] + (s.chord[1] - s.chord[0]) * f) / 1000, le = (s.lead[0] - (s.sweep ?? 0) * f) / 1000, mid = (s.lead[2] + (s.rise ?? 0) * f) / 1000, X0 = le - chord * 2.6, X1 = le + chord * 1.1, Z0 = Math.max(floor + 0.003 * c.b, mid - chord * 1.1), Z1 = mid + chord * 1.3, w = 260, h = Math.max(20, Math.round((w * (Z1 - Z0)) / (X1 - X0))), grid = new Float64Array(w * h * 3), data = new Float32Array(w * h), hole = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (i + w * j) * 3; grid[k] = X0 + ((i + 0.5) / w) * (X1 - X0); grid[k + 1] = y; grid[k + 2] = Z0 + ((j + 0.5) / h) * (Z1 - Z0); } const got = flow.look(grid); for (let i = 0; i < data.length; i++) { const m = got[i * 2]; if (!Number.isFinite(m) || m < 0) { hole[i] = 1; data[i] = v; continue; } data[i] = speedOf(m, flow.mach, v); }
  const quick: number[] = []; for (let i = 3; i < pts.length; i += 4) quick.push(pts[i]); quick.sort((p, q) => p - q); const hi = Math.max(quick[Math.floor(quick.length * 0.985)] ?? v, v * 1.08), lo = Math.min(quick[Math.floor(quick.length * 0.03)] ?? v, v * 0.92);
  /* A gentle cruise only stirs the air by a tenth or so, and a fighter's turn by far more, so the colours are set by the most it's stirred here. */ const most = Math.max(hi / v - 1, 1 - lo / v, 0.01);
  return { way: at.way.id, v, mach: at.mach, lines: { at: new Float32Array(pts), n, step: step / v }, speed: { lo, hi }, slice: { w, h, data, hole, lo, hi, calm: v, clear: [0.1 * most, 0.3 * most], unit: "m/s", name: "Speed of the air", size: [(X1 - X0) * 1000, (Z1 - Z0) * 1000], place: { at: [((X0 + X1) / 2) * 1000, y * 1000, ((Z0 + Z1) / 2) * 1000] } }, size: Math.max(c.b, x0 - back) * 1000 };
}

// ---- what it means ----
const HOW = "Air pressures worked out in thousands of boxes round the whole aircraft (the Euler equations), with the wing bending under them and the tail holding it level", LIMITS = "The air here has no stickiness, so skin friction isn't in it and neither is a true stall. Shock waves come out spread over a few boxes.", /* Measured on a V of two plates a tenth as thick as they're long: 0.72 of the lift of a flat one at 43 degrees, where the lattice says 0.60. Thin ones come out within 6%. */ CREASE = "Where the two halves of a V-shaped tail meet, it pushes up to a fifth too hard here, so the tail may have to work a little harder than this says.", kmh = (v: number) => `${Math.round(v * 3.6)} km/h`, deg = (r: number) => `${Math.abs(r / RAD).toFixed(1)}°`;
/** Near enough to look at. Sums that ran away, or that never got the lift right, say nothing about the aircraft, good or bad. */
export const worth = (at: Pick<Settled, "ok" | "left" | "cm" | "way">, /** Lift over what it needs. */ lift: number) => at.ok || (at.left < 0.05 && Math.abs(lift - 1) < 0.05 && (!!at.way.slip || Math.abs(at.cm) < 0.03));
/** Blows at it one way, and hands back the picture and what it says. Throws if the air never settles, because then there's no answer. */
export function seen(e: Engine, b: Built, id: string, tell: (share: number, says: string) => void = () => {}): { findings: Finding[]; flow?: Breeze } {
  const a = airsOf(e, b), way = a?.ways.find((w) => w.id === id); if (!a || !way) return { findings: [] }; const c = { ...a.craft }, both = !!way.both, name = WAYS[id as WayId]?.[0] ?? way.name; let n = 0;
  const { wind, at } = blow(e, c, way, { both, seen: (x) => tell(Math.min(0.92, (x.level ? 0.25 : 0.02) + 0.045 * (x.level ? x.round : x.round / 3)), n++ < 3 ? "Letting the wind settle" : x.level ? "Bending the wing and holding it level" : "A rough look first") });
  try {
    const back = (at.cl * at.q * c.S) / Math.max(1e-9, c.kg * G * (way.pull ?? 1)); if (!worth(at, back)) throw new Error("The air never settled down flying like this, so there's no answer. That's a limit of the sums, and says nothing about the design.");
    tell(0.95, "Drawing the air"); const put = (f: Omit<Finding, "ok" | "margin" | "how" | "limits">) => finding({ ...f, how: HOW, limits: c.surfaces.some((s) => s.vee) ? `${LIMITS} ${CREASE}` : LIMITS }), stick = Math.abs(at.stick / RAD), press = painted(b, c, wind.flow, at.q), all: number[] = []; for (const p of press) for (let i = 0; i < p.pa.length; i += 5) all.push(p.pa[i]); all.sort((p, q) => p - q); const lo = Math.min(all[Math.floor(all.length * 0.01)] ?? -at.q, -0.2 * at.q), hi = Math.max(all[Math.floor(all.length * 0.995)] ?? at.q, 0.2 * at.q);
    const out: Finding[] = [], where = `At ${kmh(way.v)}${way.high > 300 ? `, ${Math.round(way.high / 100) / 10} km up,` : ""}`, pulls = way.pull ? ` pulling ${way.pull.toFixed(1)} times its weight` : "";
    if (id === "cruise" && at.ok) out.push(...judge(at, a.took).findings);
    else { out.push(put({ id: `held-${id}`, name: `${name}: held up`, value: back * 100, limit: 96, unit: "% of what it needs", better: "more", says: `${where}${pulls} it sits ${deg(at.alpha)} nose ${at.alpha < 0 ? "down" : "up"}, and the air holds up ${back >= 0.96 ? "all" : `only ${Math.round(back * 100)}%`} of ${way.pull ? "what that takes" : "its weight"}.${Number.isFinite(at.peak) && at.peak > 1.02 ? ` Over the wing the air reaches Mach ${at.peak.toFixed(2)}.` : ""}${at.up > 0.004 * c.b ? ` The wing tips rise ${at.up < 1 ? `${Math.round(at.up * 1000)} mm` : `${at.up.toFixed(1)} m`}.` : ""}${at.ok ? "" : " The air was still moving a little at the end, so take this as a rough picture."}` }));
      if (!c.pumps && !way.slip && stick > 0.05) out.push(put({ id: `level-${id}`, name: `${name}: held level`, value: stick, limit: a.throw * 0.9, unit: "° of elevator", better: "less", says: `The elevator holds it there with ${stick.toFixed(1)}° of its ${Math.round(a.throw)}.` })); }
    return { findings: out, flow: { ...look(b, c, wind.flow, at, both), skin: press, press: { lo, hi } } };
  } finally { wind.free(); }
}
