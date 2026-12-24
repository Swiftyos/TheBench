// Staying up on two wheels.
import { add, clamp, mul, wrapAngle, type Vec } from "../../../sim/engine";
import { type Sim, creep, S, wait } from "../../play";
import type { Bit } from "../../model";
import { metal, tyre } from "../../shelf";
import { tube } from "../../solid";
import type { Kit } from "../kit";
import { G, KMH } from "./common";
import { give, type Car, thirst, km } from "./frames";

// ---- staying up on two wheels ----
/** What the rider on a two-wheeler needs to know. Feet are ankle places in the frame of the machine. */
type TwoWheels = { car: Car; base: number; head: number; /** Weight above the ground and ahead of the back tyre, metres. */ h: number; b: number; push: string; pose: (sim: Sim, i: 0 | 1, ankle: Vec, dip?: number) => void; ride: (i: 0 | 1, turn: number) => [Vec, number]; stand: [Vec, number][]; /** Which side they lean to when they stop, and the foot that only steps off if it has to. */ side?: number; spare?: [Vec, number]; /** Kicks off with the foot that is down, over this many millimetres. */ kick?: number; cut: number; hands: number; crank?: string; /** `pace` is how fast they like to pedal, rad/s. Their gears do the rest. */ pedals?: { drive: string; pace: number }; stop: [string, string] };
/** The rider steers toward the side they're falling to, which is how anyone stays up on two wheels. Nothing else holds the machine up: below walking pace they put their feet down, and those only push as hard as legs can. The body sits still, and the hands turn the bars with at most 30 N·m. */
export function rider2(sim: Sim, o: TwoWheels) {
  const c = o.car, L = o.base; let bend_ = 0, up = 0, kick = 0, level = 0, caught = 0, spare = 0, turn = 0, legs_ = 0, sum = 0, hold = -0.028, prop = 0; const trip = { wh: 0, far: 0, watts: 0 }, brake = o.stop.map((x) => sim.motor(x));
  const tick = (dt: number, want: Sim["want"]) => {
    const v = sim.going[0], roll = sim.roll, rate = sim.spin[0], volts = sim.w.pack(0).volts, wd = sim.joint(o.push).v, V2 = Math.max(0.5, v * v);
    // Lean first, then turn: the bars go to where they hold the lean the bend needs.
    bend_ = creep(bend_, clamp(want.r, -1, 1) * Math.min(0.4, (Math.tan(0.36) * G) / V2), dt * 0.5); const lean = -Math.atan((v * v * bend_) / G) - (o.side && v < 2 && want.x <= 0 ? o.side * 0.03 : 0), err = roll - lean; sum = clamp(sum + err * dt * 0.3, -0.05, 0.05) * (v > 1 ? 1 : 0.98);
    // Tyres and arms answer about 0.15 s late, so the reply to falling faster has to outweigh 0.15 times the reply to leaning. It does by three to one.
    const kp = Math.min(10, (1.8 * G * L) / V2), kd = Math.min(3.4, (8.5 * L * o.h) / V2), d = v > 0.35 ? (-(kp * (err + sum) + kd * rate) + bend_ * L) / Math.sin(o.head) : 0; sim.drive("steer", clamp(d, -0.75, 0.75));
    // Feet: on the ground when slow, up once it rolls well enough to steer. On a scooter the foot that is down first eases it upright, pushing less the faster it comes up, then sweeps back along the ground to get it rolling.
    if (o.kick) { if (want.x <= 0.02) { if (v < 0.4) kick = level = 0; } else if (kick || v > 0.5 || (level += dt) > 0.9 || (level > 0.15 && Math.abs(roll + 0.008) < 0.006 && Math.abs(rate) < 0.05)) kick += dt; } hold = creep(hold, want.x > 0.02 ? -0.008 : -0.028, dt * 0.06); /* Standing still, the leg pushes a little harder until it leans no further, whichever way the ground slopes. */ prop = v < 0.3 && up < 0.1 && !kick ? clamp(prop + (hold - roll) * dt * 0.6, 0, 0.09) : creep(prop, 0, dt * 0.2); const KICK = 0.5, down = o.kick && kick > KICK && want.x > 0.02 ? 1 : v < (want.x < -0.02 ? 2.6 : up > 0.5 ? 1 : 1.35) ? 0 : 1; if (o.spare && !down && (roll > 0.05 || rate > 0.5)) caught = 1; else if (down) caught = 0; spare = creep(spare, caught, dt / 0.2); up = creep(up, down, dt / 0.35); const s = up * up * (3 - 2 * up);
    const w = Math.max(0.5, v / c.r), helping = want.x > 0.02 && (!o.kick || kick > 0), room = clamp((o.cut + 0.05 - v) / 0.35, 0, 1), most = c.motor.amps * c.motor.kt * c.ratio, m = give(c.motor, c.ratio, helping ? want.x * most * room : 0, wd, volts); sim.drive(o.push, m.push); sim.w.drain(0, m.amps);
    legs_ = helping && o.pedals ? (c.legs ?? 0) * clamp(want.x * 1.6, 0, 1) : 0; if (o.pedals) sim.drive(o.pedals.drive, Math.min(42, legs_ / w)); if (helping && o.pedals) turn += Math.min(o.pedals.pace, Math.max(0, v) / c.r) * dt; if (o.crank) sim.w.put_(sim.link(o.crank), [wrapAngle(turn)]);
    for (const i of [0, 1] as const) { const [a, p] = o.ride(i, turn), [n0, q0] = o.stand[i], w1 = i && o.spare ? spare : 0, g = w1 ? add(mul(n0, 1 - w1), mul(o.spare![0], w1)) : !i && o.kick ? add(n0, [kick > KICK + 0.35 ? 0 : -o.kick * Math.min(1, kick / KICK) ** 2, 0, -n0[1] * (Math.sin(hold) + clamp(hold - roll - 0.25 * rate, -0.03, 0.06) + prop)]) : n0, q = w1 ? q0 * (1 - w1) + o.spare![1] * w1 : q0; o.pose(sim, i, add(mul(g, 1 - s), mul(a, s)), q * (1 - s) + p * s); }
    // Both levers, shared the way the weight shifts, and never so hard that the back wheel lifts. Nobody coasts to a dead stop: below a brisk walk they brake the last of it, or the foot that comes down would drag. The brake stays on while they stand, so a hill can't take it.
    const foot = want.x < -0.02 && v > 0.1 ? -want.x : (want.x <= 0.02 && v < 1.4) || (o.kick && !kick && v < 0.3) ? 0.25 : 0, a = Math.min(foot * o.hands, 0.86 * G * ((L - o.b) / o.h)), F = c.kg * a, front = clamp(o.b / L + (a * o.h) / (G * L), 0, 1); sim.w.set("motor", brake[0], 2, F * front * c.r); sim.w.set("motor", brake[1], 2, F * (1 - front) * c.r);
    trip.watts += (m.amps * volts - trip.watts) * Math.min(1, dt * 3); trip.wh += (m.amps * volts * dt) / 3600; trip.far += Math.max(0, v) * dt;
  };
  return { tick, ...outings(sim, { trip, top: o.cut, slow: 4.2, rider: o.pedals ? () => legs_ : undefined, reach: () => Math.min(0.4, (Math.tan(0.36) * G) / Math.max(1, sim.going[0] ** 2)) }) };
}
/** What anything that leans to steer can go and do. `reach` is the tightest bend it can hold at this speed. */
export function outings(sim: Sim, o: { trip: { wh: number; far: number; watts: number }; top: number; slow: number; reach: () => number; rider?: () => number }) {
  const { trip, top } = o, go = (v: number) => clamp((v - sim.going[0]) * 0.8, -1, 1), slope = () => Math.tan(-sim.pitch); let note = "";
  // Keeping to the road is done three or four times slower than keeping upright. Any quicker and the two feed each other into a weave.
  const road = () => { const v = Math.max(1.2, sim.going[0]), aim = clamp(-sim.at[1] / (9 * v), -0.3, 0.3), k = (aim - sim.yaw) / (3.4 * v); sim.want.r = clamp(k / o.reach(), -1, 1); };
  return {
    hud: (): [string, string][] => [["Speed", km(Math.max(0, sim.going[0]))], ["Motor", `${Math.round(Math.max(0, trip.watts))} W`], ...(o.rider ? ([["Rider", `${Math.round(o.rider())} W`]] as [string, string][]) : []), ["Battery", `${Math.round(sim.w.pack(0).soc * 100)}%`], note ? ["Test", note] : ["Slope", `${(slope() * 100).toFixed(0)}%`]] as [string, string][],
    skills: {
      *go(a: { n?: number }) { const end = sim.at[0] + (a.n ?? 500), t0 = sim.w.t; let slow = 99; const w0 = trip.wh, d0 = trip.far; note = ""; while (sim.at[0] < end && sim.w.t - t0 < 400) { sim.want.x = go(top + 0.6); road(); if (slope() > 0.06) slow = Math.min(slow, sim.going[0]); yield slope() > 0.03 ? `Climbing ${(slope() * 100).toFixed(0)}%` : slope() < -0.03 ? "Going down" : "Riding along"; } note = `${((trip.wh - w0) / ((trip.far - d0) / 1000)).toFixed(1)} Wh/km${slow < 90 ? `, slowest ${km(slow)}` : ""}`; },
      *stop() { const end = sim.w.t + 25; while (sim.w.t < end && sim.going[0] < top * 0.985) { sim.want.x = go(top + 0.6); road(); yield "Getting up to speed"; } const v0 = sim.going[0], p0 = sim.at, t0 = sim.w.t; while (sim.going[0] > 0.12 && sim.w.t < t0 + 15) { sim.want.x = -1; road(); yield "Braking"; } note = `${km(v0)} to nothing in ${Math.hypot(sim.at[0] - p0[0], sim.at[1] - p0[1]).toFixed(1)} m`; sim.want.x = 0; yield* wait(sim, 1.5, note); },
      *weave() { const v = Math.min(top, o.slow), end = sim.w.t + 16; while (sim.w.t < end - 13 && sim.going[0] < v * 0.95) { sim.want.x = go(v); road(); yield "Getting going"; } const t0 = sim.w.t; while (sim.w.t < t0 + 10) { sim.want.x = go(v); sim.want.r = Math.sin((sim.w.t - t0) * 1.25) * 0.75; yield "Weaving"; } while (sim.w.t < t0 + 13) { sim.want.x = go(v); road(); yield "Straightening up"; } } } };
}
export const twoSkills = (k: Kit) => { k.sticks.push(S.x("Go and brake"), S.r("Steer left")); k.skill({ id: "go", name: "Ride the hill", says: "ride along the road and up the hill", needs: "number", unit: "m", min: 50, max: 900, usual: 500 }); k.skill({ id: "stop", name: "Brake test", says: "get up to speed, then brake hard and measure it" }); k.skill({ id: "weave", name: "Weave", says: "swing from side to side to show it balancing" }); };
/** Hills for sums about range: every kilometre has this much climb, and going down gives nothing back. */
export const ROLLING = 0.03, mixed = (c: Car, v: number) => (thirst(c, v, ROLLING) + thirst(c, v, -ROLLING)) / 2;
/** Shortest stop: a rider squeezing both brakes firmly, limited by the back wheel lifting. */
export const halt = (v: number, L: number, b: number, h: number, hands: number) => (v * v) / (2 * Math.min(hands, 0.86 * G * ((L - b) / h)));
export const SAFE = 25 / KMH;
/** A tyre on a bare rim, for wheels with something of their own in the middle. */
export const rimmed = (R: number, w: number, rim: number): Bit[] => [tyre(R, w, rim, "", 0, 0).bits[0], metal(tube(rim + 1.5, rim - 7, w * 0.62, "y"))];
