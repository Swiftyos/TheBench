// The geometry of a six-joint arm whose wrist is stepped, not all in one point: turn, shoulder, elbow, then three wrist joints each set to one side of the last.
// It's how nearly every arm that works beside people is laid out, because each joint can then be one plain round module and turn right round.
// Joints and signs follow Universal Robots' own published tables, so their numbers drop straight in and tests/benchCobot.test.ts can hold this against them. Metres and radians.
import { add, cross, dot, flip, mul, sub, times, turned, wrapAngle, type Mat, type Vec } from "../sim/engine";

/** Heights and lengths, all positive. `d1` table to shoulder, `a2` upper arm, `a3` forearm, `d4` `d5` `d6` the three steps of the wrist, the last ending at the tool plate. */
export type Six = { d1: number; a2: number; a3: number; d4: number; d5: number; d6: number };
export type Q = [number, number, number, number, number, number];
/** Where a tool is and how it's turned. Its z points out of the plate. */
export type Pose = { at: Vec; R: Mat };
/** How far it reaches from the middle of its base, the way makers of these arms count it: both long bones and the one wrist step that lies along them. */
export const reachOf = (a: Six) => a.a2 + a.a3 + a.d5;

const Rz = (t: number): Mat => { const c = Math.cos(t), s = Math.sin(t); return [c, -s, 0, s, c, 0, 0, 0, 1]; }, TIP: Mat = [1, 0, 0, 0, 0, -1, 0, 1, 0], TOP: Mat = [1, 0, 0, 0, 0, 1, 0, -1, 0];
export const axisOf = (R: Mat, n: 0 | 1 | 2): Vec => [R[n], R[3 + n], R[6 + n]];
/** Every joint's own frame once it has turned (its z is what it turns about), and the tool plate. */
export function chain(a: Six, q: Q): { joints: Pose[]; tool: Pose } {
  const joints: Pose[] = []; let at: Vec = [0, 0, 0], R: Mat = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const step = (n: number, move: Vec, tip?: Mat) => { R = times(R, Rz(q[n])); joints.push({ at, R }); at = add(at, turned(R, move)); if (tip) R = times(R, tip); };
  step(0, [0, 0, a.d1], TIP); step(1, [-a.a2, 0, 0]); step(2, [-a.a3, 0, 0]); step(3, [0, 0, a.d4], TIP); step(4, [0, 0, a.d5], TOP); step(5, [0, 0, a.d6]); return { joints, tool: { at, R } };
}
/** Every way of holding the tool like that: arm to the left or right, elbow up or down, wrist over or under. Up to eight, worked out exactly. `last` settles the last joint when the wrist is in line and it could be anything. */
export function solve(a: Six, p: Pose, last = 0): Q[] {
  const z6 = axisOf(p.R, 2), x6 = axisOf(p.R, 0), y6 = axisOf(p.R, 1), p5 = sub(p.at, mul(z6, a.d6)), rho = Math.hypot(p5[0], p5[1]), out: Q[] = []; if (rho < a.d4) return out;
  const face = Math.atan2(p5[1], p5[0]), side = Math.acos(Math.min(1, a.d4 / rho));
  for (const s1 of [1, -1]) {
    const q1 = face + s1 * side + Math.PI / 2, x1: Vec = [Math.cos(q1), Math.sin(q1), 0], z1: Vec = [Math.sin(q1), -Math.cos(q1), 0], c5 = Math.max(-1, Math.min(1, dot(z6, z1)));
    for (const s5 of [1, -1]) {
      const q5 = s5 * Math.acos(c5), n5 = Math.sin(q5), q6 = Math.abs(n5) < 1e-7 ? last : Math.atan2(-dot(y6, z1) / n5, dot(x6, z1) / n5), R4 = times(p.R, flip(times(times(Rz(q5), TOP), Rz(q6)))), wrist = sub(sub(p5, mul(axisOf(R4, 2), a.d5)), mul(z1, a.d4));
      const x = dot(wrist, x1), y = wrist[2] - a.d1, c3 = (x * x + y * y - a.a2 ** 2 - a.a3 ** 2) / (2 * a.a2 * a.a3); if (Math.abs(c3) > 1 + 1e-9) continue; const x4 = axisOf(R4, 0), all = Math.atan2(x4[2], dot(x4, x1));
      for (const s3 of [1, -1]) { const q3 = s3 * Math.acos(Math.max(-1, Math.min(1, c3))), q2 = Math.atan2(y, x) - Math.atan2(-a.a3 * Math.sin(q3), -a.a2 - a.a3 * Math.cos(q3)); out.push([q1, q2, q3, all - q2 - q3, q5, q6].map(wrapAngle) as Q); if (Math.abs(c3) > 1 - 1e-12) break; }
    }
  }
  return out;
}
/** The same shape, with each joint a whole turn on or back so that it's as near as it can be to where it is now, and inside its travel. */
export const nearest = (q: Q, now: Q, most = 2 * Math.PI): Q => q.map((v, i) => { const n = now[i] + wrapAngle(v - now[i]); return n > most ? n - 2 * Math.PI : n < -most ? n + 2 * Math.PI : n; }) as Q;
/** The way of holding it that takes least turning from where it is, big joints counting for more, among those that are `clear`. */
export function closest(a: Six, p: Pose, now: Q, clear: (q: Q) => boolean = () => true): Q | undefined { let best: Q | undefined, least = Infinity; for (const s of solve(a, p, now[5])) { const q = nearest(s, now), far = q.reduce((t, v, i) => t + Math.abs(v - now[i]) * [3, 3, 2, 1, 1, 0.6][i], 0); if (far < least && clear(q)) { least = far; best = q; } } return best; }

/** Weights along the arm: which joint each rides on (0 to 5), and where its middle is in that joint's own frame. */
export type Load = { j: number; kg: number; at: Vec };
/** Newton metres each joint has to hold against gravity. `up` is which way is up as the arm's own foot sees it, for an arm on a wall or a ceiling. */
export function holding(a: Six, l: Load[], q: Q, up: Vec = [0, 0, 1], g = 9.80665): Q { const c = chain(a, q), all = l.map((x) => ({ ...x, w: add(c.joints[x.j].at, turned(c.joints[x.j].R, x.at)) })); return c.joints.map((J, i) => { const t = all.filter((x) => x.j >= i).reduce((s, x) => add(s, cross(sub(x.w, J.at), mul(up, -g * x.kg))), [0, 0, 0] as Vec); return -dot(t, axisOf(J.R, 2)); }) as Q; }
/** Kilograms times metres squared each joint has to swing with the arm in that shape. */
export function swinging(a: Six, l: Load[], q: Q): Q { const c = chain(a, q); return c.joints.map((J, i) => { const z = axisOf(J.R, 2); return l.filter((x) => x.j >= i).reduce((s, x) => { const r = sub(add(c.joints[x.j].at, turned(c.joints[x.j].R, x.at)), J.at), along = dot(r, z); return s + x.kg * (dot(r, r) - along * along); }, 0); }) as Q; }
/** Straight out sideways, wrist and all: the hardest thing to hold. */
export const OUT: Q = [0, 0, 0, -Math.PI / 2, -Math.PI / 2, 0];
