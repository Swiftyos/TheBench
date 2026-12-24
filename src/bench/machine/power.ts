// Matching motors, propellers and batteries. Uses the engine's propeller theory, so the sizing and the flying agree.
import type { Engine, Prop } from "../sim/engine";
import type { Brushless } from "./shelf";

export const G = 9.80665, RHO = 1.225, inch = (v: number) => v * 0.0254;
const keOf = (kv: number) => 60 / (2 * Math.PI * kv);
export type Spinup = { n: number; thrust: number; torque: number; amps: number; volts: number; watts: number };
/** How far out the power of a propeller known only by its label typically is, as a share: engine/examples/fit_props.py leaves each measured one out in turn and guesses it. Small ones differ most. A battery is picked to last even so. */
export const unsure = (d: number) => { const k = Math.min(1, Math.max(0, Math.log(d / inch(5)) / Math.log(8 / 5))); return 0.25 + (0.07 - 0.25) * k; };
/** What it takes to make this much thrust, standing still or moving at `v`. */
export function pull(e: Engine, p: Prop, m: Pick<Brushless, "kv" | "ohm" | "i0">, thrust: number, v = 0): Spinup {
// Standing still, thrust goes with the square of the speed, near enough that a few steps of putting that right land on it.
  if (v === 0 && thrust > 0) { let n = 100; for (let i = 0; i < 14; i++) { const t = e.prop(p, n, 0).thrust; if (!(t > 0)) break; const k = Math.sqrt(thrust / t); n *= k; if (!(n < 1900)) break; if (Math.abs(k - 1) < 1e-7) return run(e, p, m, n, 0); } }
  let lo = 0, hi = Math.max(20, v / Math.max(0.02, p.pitch)); while (e.prop(p, hi, v).thrust < thrust && hi < 2000) { lo = hi; hi *= 1.4; } for (let i = 0; i < 22; i++) { const n = (lo + hi) / 2; if (e.prop(p, n, v).thrust < thrust) lo = n; else hi = n; }
  return run(e, p, m, hi, v);
}
export function run(e: Engine, p: Prop, m: Pick<Brushless, "kv" | "ohm" | "i0">, n: number, v = 0): Spinup { const r = e.prop(p, n, v), ke = keOf(m.kv), amps = Math.max(0, r.torque / ke) + m.i0, volts = 2 * Math.PI * n * ke + amps * m.ohm; return { n, thrust: r.thrust, torque: r.torque, amps, volts, watts: (volts * amps) / 0.95 }; }
/** Everything it can give at this voltage, or at its current limit if that comes first. */
export function flatOut(e: Engine, p: Prop, m: Pick<Brushless, "kv" | "ohm" | "i0" | "imax">, volts: number, v = 0): Spinup { let lo = 5, hi = (volts / keOf(m.kv) / (2 * Math.PI)) * 1.02; const over = (n: number) => { const r = run(e, p, m, n, v); return Math.max(r.volts / volts, r.amps / m.imax) - 1; };
  let a = over(lo), b = over(hi), side = 0; if (!(a < 0) || !(b > 0)) return run(e, p, m, a < 0 ? hi : lo, v);
  // A straight line between the two ends says where to look next, with a nudge when one end sticks.
  for (let i = 0; i < 40 && hi - lo > hi * 1e-7; i++) { const n = i > 24 ? (lo + hi) / 2 : (lo * b - hi * a) / (b - a), f = over(n); if (f > 0) { hi = n; b = f; if (side === 1) a /= 2; side = 1; } else { lo = n; a = f; if (side === -1) b /= 2; side = -1; } if (Math.abs(f) < 1e-7) return run(e, p, m, n, v); } return run(e, p, m, lo, v); }
/** Spin inertia of a propeller and the part of the motor that turns. */
export const spinOf = (d: number, blades: number, grams: number, r = d * 0.09) => 0.0023 * (d / 0.127) ** 2.4 * blades / 3 * 1.8 * (d * 0.25) ** 2 * 0.75 + grams * 0.00055 * r * r;
/** Amps a hobby LiPo really gives for each amp-hour: all day, and for a few seconds. The numbers printed on packs are wishful. */
export const LIPO = { steady: 45, burst: 90 };
/** Amps a flight controller should hold a pack to: a tenth under its burst, to the nearest five below. */
export const holdTo = (mah: number) => Math.max(5, Math.floor(((mah / 1000) * LIPO.burst * 0.9) / 5) * 5);
/** Speed controllers are sold in these sizes. A tenth over what the motor can pull. */
export const escFor = (amps: number) => [10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 80, 100, 120, 150].find((x) => x >= amps * 1.1) ?? 200;
export const packOhm = (cells: number, ah: number, chem: "lipo" | "cells" | "lfp" = "lipo") => (cells * (chem === "lipo" ? 0.0075 : chem === "lfp" ? 0.02 : 0.03)) / Math.max(0.3, ah) + 0.004;
