// What the others in this folder share.
import { add, clamp, cross, dot, len, mul, sub, times, turned, wrapAngle, type Mat, type Vec } from "../../../sim/engine";
import { foldRoom, sizesOf } from "../../limbs";
import type { Built } from "../../model";
import type { Servo } from "../../shelf";
import type { Kit } from "../kit";

export const G = 9.80665, DARK = "#23221f", W = "#f4f1e8", RUB = "#26272a", DEG = Math.PI / 180;
// ---- where the hand goes ----
/** Metres: shoulder above the base, shoulder to elbow, elbow to wrist, wrist to the point between the fingers. */
export type Bones = { high: number; up: number; fore: number; hand: number; joints: number };
/** Turn, shoulder, elbow, forearm roll, wrist, hand twist. An arm that lacks a joint keeps it at 0, but for a wrist that belts keep level: that undoes what the shoulder and elbow do. */
export type Six = [number, number, number, number, number, number];
export type Span = [number, number];
/** Where the hand is, which way the fingers point, and which way they open. */
export type Pose = { at: Vec; way: Vec; across: Vec };
export const Ry = (a: number): Mat => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }, Rz = (a: number): Mat => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
/** Every joint's place and turn, from the base up. */
export function chain(b: Bones, q: Six): Pose & { at: Vec; joints: { at: Vec; R: Mat; axis: Vec }[] } {
  const R0 = Rz(q[0]), R1 = times(R0, Ry(q[1])), R2 = times(R1, Ry(q[2])), R3 = times(R2, Rz(q[3])), R4 = times(R3, Ry(q[4])), R5 = times(R4, Rz(q[5])), s: Vec = [0, 0, b.high], e = add(s, turned(R1, [0, 0, b.up])), w = add(e, turned(R2, [0, 0, b.fore])), y = (R: Mat): Vec => [R[1], R[4], R[7]], z = (R: Mat): Vec => [R[2], R[5], R[8]];
  return { at: add(w, mul(z(R5), b.hand)), way: z(R5), across: y(R5), joints: [{ at: [0, 0, 0], R: R0, axis: [0, 0, 1] }, { at: s, R: R1, axis: y(R0) }, { at: e, R: R2, axis: y(R1) }, { at: e, R: R3, axis: z(R2) }, { at: w, R: R4, axis: y(R3) }, { at: w, R: R5, axis: z(R4) }] };
}
/** Joint angles that put the hand there, elbow up out of the table's way. Worked out exactly, no searching. `off` is how far it misses, in metres. */
export function reachFor(b: Bones, p: Pose, lim: Span[], now?: Six): { q: Six; ok: boolean; off: number } {
  const w = sub(p.at, mul(p.way, b.hand)), six = b.joints > 5, a = six ? w : p.at, turn = Math.hypot(a[0], a[1]) < 1e-6 ? now?.[0] ?? 0 : Math.atan2(a[1], a[0]), r = w[0] * Math.cos(turn) + w[1] * Math.sin(turn), z = w[2] - b.high, d2 = r * r + z * z;
  const elbow = Math.acos(clamp((d2 - b.up ** 2 - b.fore ** 2) / (2 * b.up * b.fore), -1, 1)), shoulder = Math.atan2(r, z) - Math.atan2(b.fore * Math.sin(elbow), b.up + b.fore * Math.cos(elbow)), x = cross(p.across, p.way), N = unturnedAll(times(Rz(turn), Ry(shoulder + elbow)), [x[0], p.across[0], p.way[0], x[1], p.across[1], p.way[1], x[2], p.across[2], p.way[2]]);
  let ways: Six[];
  if (six) { const c = Math.hypot(N[2], N[5]), roll = c > 1e-6 ? Math.atan2(N[5], N[2]) : now?.[3] ?? 0, one: Six = [turn, shoulder, elbow, roll, Math.atan2(c, N[8]), c > 1e-6 ? Math.atan2(N[7], -N[6]) : Math.atan2(N[3], N[4]) - roll], two: Six = [turn, shoulder, elbow, wrapAngle(roll + Math.PI), -one[4], wrapAngle(one[5] + Math.PI)]; ways = [one, two]; }
  else ways = [[turn, shoulder, elbow, 0, Math.atan2(N[2], N[8]), b.joints > 4 ? Math.atan2(N[3], N[4]) : 0]];
  const from = now ?? [0, 0, 0, 0, 0, 0], fits = (q: Six) => q.every((v, i) => v >= lim[i][0] - 1e-9 && v <= lim[i][1] + 1e-9), far = (q: Six) => Math.abs(q[3] - from[3]) + Math.abs(q[4] - from[4]) + Math.abs(q[5] - from[5]), q = ways.sort((m, n) => Number(fits(n)) - Number(fits(m)) || far(m) - far(n))[0], got = chain(b, q), off = len(sub(got.at, p.at));
  return { q, off, ok: fits(q) && off < 5e-4 && dot(got.way, p.way) > 0.9999 };
}
/** The same angles with the hand hanging straight down, which is all a hand on level belts can do. */
export const hung = (q: Six): Six => [q[0], q[1], q[2], 0, Math.PI - q[1] - q[2], 0];
const unturnedAll = (a: Mat, b: Mat): Mat => times([a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]], b);
/** Weights hanging on the arm: which joint they turn with, kilograms, and where they sit in that joint's frame. */
export type Heft = { j: number; kg: number; at: Vec }[];
/** The hand pose for a point: fingers `tilt` from straight up (π is straight down), jaws turned `turn` from square across the arm. Fewer joints get as near as they can. */
export function poseAt(b: Bones, at: Vec, turn: number, tilt: number): Pose {
  if (b.joints < 4) tilt = Math.PI; const a = Math.atan2(at[1], at[0]), out: Vec = [Math.cos(a), Math.sin(a), 0], side: Vec = [-Math.sin(a), Math.cos(a), 0], s = Math.sin(tilt), c = Math.cos(tilt);
  if (b.joints > 5) { const n: Vec = [Math.cos(a + turn), Math.sin(a + turn), 0]; return { at, way: [n[0] * s, n[1] * s, c], across: [-n[1], n[0], 0] }; }
  const t = b.joints < 5 ? 0 : Math.atan2((c > 0 ? 1 : -1) * Math.sin(turn), Math.max(0.35, Math.abs(c)) * Math.cos(turn)), x: Vec = [out[0] * c, out[1] * c, -s]; return { at, way: [out[0] * s, out[1] * s, c], across: add(mul(x, -Math.sin(t)), mul(side, Math.cos(t))) };
}
// ---- how big and how strong ----
export type Choice = { v: Servo; n: [number, number]; sprung: boolean };
export type Ask = { reach: number; lift: number; joints: number; open: number; tool: string; eye: boolean; speed: number };
export type Plan = Ask & Choice & { up: number; fore: number; mid: number; hand: number; twistAt: number; palm: number; high: number; lt: number; lim: Span[]; bones: Bones; heft: Heft; hold: Six; spring: number; share: [number, number, number]; pick: number; fix: number; can: number; grow: boolean; /** On a robot: millimetres from its deck to the floor, and from its axis to clear of the robot. Known once a pass has been built. */ deck?: number; out?: number; /** How far its lowest parts swing out when it turns on the spot. */ /** Radius it sweeps when it turns on the spot about a point this far ahead of its middle, mm. */ rim?: (x: number) => number; /** Half its width near the floor, wheels or feet and all, mm. */ wide?: number; /** Something stands in front of it, so it works at the robot's left side. */ aside: boolean };
/** Two servos back to back drive one joint from both sides, so for fitting they're one servo twice as thick with a driven horn on each side. */
export const apart = (v: Servo) => v.size[2] / 2 + (v.under ?? 0) + 0.1, twin = (v: Servo, n: number): Servo => (n > 1 ? { ...v, size: [v.size[0], v.size[1], v.size[2] + 2 * apart(v)], under: v.rise } : v);
/** How far past its joint a fork reaches, when it has to fold nearly 120°, and where the horn is of a servo that stands on it. */
export const topOf = (v: Servo) => foldRoom(v, FOLD) + sizesOf(v).floor, onEnd = (v: Servo) => topOf(v) + 1.4 + v.size[2] + v.rise;
export const RING = (v: Servo) => (v.size[1] < 22 ? { type: "bearing-6807", D: 47, d: 35, kg: 0.029, price: 6 } : { type: "bearing-6810", D: 65, d: 50, kg: 0.052, price: 8 });
export const MOST = 0.45, FOLD = 2.05, /** Furthest a 3-joint arm's shoulder leans. */ LEAN = 1.7, RATED: Record<string, number> = { sts3215: 0.49, sts3215x: 0.98 };
/** Two toothed belts keep a 3-joint arm's hand level, as the two rods of a desk lamp do its shade. Equal wheels sit at the shoulder, the elbow and the wrist, and the first one never turns, so the last can't either. Here are their teeth, the wheels' radius over the tips, the hub at the elbow, and how far out to the right each belt runs. */
export const beltsOf = (p: { v: Servo; n: [number, number] }) => { const f = sizesOf(p.v), small = p.v.size[1] < 22, teeth = small ? 40 : 48; return { teeth, tip: teeth / Math.PI - 0.254, hub: small ? 9.4 : 11.3, near: f.C + 5, far: Math.max(f.C + 13, sizesOf(twin(p.v, p.n[0])).C + 7.7) }; };
/** Where the arm that holds the first wheel still bolts to the shoulder: how far to each side, how far out and how high. */
export const footOf = (p: { v: Servo; n: [number, number]; high: number }) => { const f = sizesOf(p.v); return { x: f.T + 7, y: Math.max(sizesOf(twin(p.v, p.n[0])).C - 2, RING(p.v).D / 2 + (p.v.size[1] < 22 ? 1 : -5)), z: p.high - f.T * Math.sin(LEAN) + topOf(p.v) * Math.cos(LEAN) - 7.5 }; };
// ---- the jointed arm ----
export const IDS = ["arm-turn", "arm-shoulder", "arm-elbow", "arm-roll", "arm-wrist", "arm-twist"], COLOURS: [string, string][] = [["red", "#d8402f"], ["blue", "#3f7cff"], ["yellow", "#ffcb2e"], ["green", "#2f9e62"], ["purple", "#8d6be0"], ["orange", "#ff8a1f"]];
/** What a camera calls a colour: the nearest name by hue, or no name for greys. */
export function colourOf(hex: string): string { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), hue = (x: number, y: number, z: number) => { const hi = Math.max(x, y, z), d = hi - Math.min(x, y, z); return d < 0.12 ? -1 : (60 * (hi === x ? ((y - z) / d + 6) % 6 : hi === y ? (z - x) / d + 2 : (x - y) / d + 4)) % 360; }, h = hue(r, g, b); if (h < 0) return Math.max(r, g, b) > 0.7 ? "white" : "grey"; const away = (a: number, c: number) => Math.abs(((a - c + 540) % 360) - 180); return [["red", 6], ["orange", 28], ["yellow", 46], ["green", 145], ["blue", 221], ["purple", 262]].reduce((a, c) => (away(h, c[1] as number) < away(h, a[1] as number) ? c : a))[0] as string; }
/** The angles it starts at: hand down in front of it, or tucked up small on a robot. */
/** How it stands when it's switched on: upright and a little bent, where any one joint can swing right through its travel without touching the rest of it. */
export const standing = (p: Plan): Six => { const side = p.aside ? Math.PI / 2 : 0; return p.joints < 4 ? hung([side, ...((p.up < 125 && p.out === undefined ? [0.85, 1.15] : [0.35, 1.1]) as [number, number]), 0, 0, 0]) /* a short one waits further out, where its hand has room to swing past its own base */ : [side, -0.4, 0.75, 0, 0.35, 0]; };
/** Folded up small with its hand down, for driving about or switching off. */
export function folded(p: Plan): Six { const side = p.aside ? 2.6 : 0, r0 = p.v.size[1] < 22 ? 0.075 : 0.1, z = 0.03; for (let r = r0; r < p.reach / 1000; r += 0.005) for (let t = 0; t < 1; t += 0.05) { const g = reachFor(p.bones, poseAt(p.bones, [r, 0, z], 0, Math.PI - t), p.lim); if (g.ok) return [side, g.q[1], g.q[2], g.q[3], g.q[4], g.q[5]]; } return p.joints < 4 ? hung([side, -0.4, 1.95, 0, 0, 0]) : [side, -0.4, 1.7, 0, 1.2, 0]; }
export const bodyX = (b: Built) => { const own = b.links.map((l, i) => ({ l, i })).filter(({ i }) => !/^(arm-|jaw-)/.test(b.m.links[i].name)), kg = own.reduce((a, o) => a + o.l.kg, 0); return own.reduce((a, o) => a + o.l.kg * (b.rest[o.i].at[0] / 1000 + turned(b.rest[o.i].turn, o.l.com)[0]), 0) / kg; };
// ---- how it moves ----
/** The hand in the arm's own frame: where, how far the jaws are turned from square across, and its tilt from straight up. */
export type Hand = { at: Vec; turn: number; tilt: number };
/** Nearest hand pose the arm can really take up, giving way on tilt before place. Nothing if it can't get there at all. */
export function fit(b: Bones, h: Hand, lim: Span[], now?: Six, clear: (q: Six) => boolean = () => true, give = 26): { q: Six; tilt: number } | null { if (b.joints < 4) { const r = reachFor(b, poseAt(b, h.at, 0, Math.PI), lim, now); return r.ok && clear(r.q) ? { q: r.q, tilt: Math.PI } : null; } for (let i = 0; i <= give; i++) for (const s of i ? [-1, 1] : [1]) { const tilt = h.tilt + s * i * 0.05; if (tilt < 0.2 || tilt > Math.PI + 0.5) continue; const r = reachFor(b, poseAt(b, h.at, h.turn, tilt), lim, now); if (r.ok && clear(r.q)) return { q: r.q, tilt }; } return null; }
/** Nearest and furthest the hand gets, pointing within `lean` of straight down, `z` metres from its base. */
export function handDown(b: Bones, lim: Span[], z: number, lean = 0): Span | null { let lo = 0, hi = 0; for (let r = 0.03; r < b.up + b.fore + b.hand; r += 0.004) if (fit(b, { at: [r, 0, z], turn: 0, tilt: Math.PI }, lim, undefined, undefined, Math.round(lean / 0.05))) { lo ||= r; hi = r; } return lo ? [lo, hi] : null; }
export const onBuilt = (k: Kit, f: (b: Built) => void) => k.later.push(() => { const was = k.m.m.after; k.m.m.after = (b) => { was?.(b); f(b); }; });
export const pc = (x: number) => `${Math.round(x * 100)}%`, says_ = (x: string) => x[0].toUpperCase() + x.slice(1);
