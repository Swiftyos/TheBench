// Matching motors, propellers and batteries. Uses the engine's propeller theory, so the sizing and the flying agree.
import type { Engine, Prop } from "../sim/engine";
import type { Brushless } from "./shelf";

export const G = 9.80665, RHO = 1.225, inch = (v: number) => v * 0.0254;
const keOf = (kv: number) => 60 / (2 * Math.PI * kv);
export type Spinup = { n: number; thrust: number; torque: number; amps: number; volts: number; watts: number };
/** What it takes to make this much thrust, standing still or moving at `v`. */
export function pull(e: Engine, p: Prop, m: Pick<Brushless, "kv" | "ohm" | "i0">, thrust: number, v = 0): Spinup {
let lo = 0, hi = Math.max(20, v / Math.max(0.02, p.pitch)); while (e.prop(p, hi, v).thrust < thrust && hi < 2000) { lo = hi; hi *= 1.4; } for (let i = 0; i < 22; i++) { const n = (lo + hi) / 2; if (e.prop(p, n, v).thrust < thrust) lo = n; else hi = n; }
  return run(e, p, m, hi, v);
}
export function run(e: Engine, p: Prop, m: Pick<Brushless, "kv" | "ohm" | "i0">, n: number, v = 0): Spinup { const r = e.prop(p, n, v), ke = keOf(m.kv), amps = Math.max(0, r.torque / ke) + m.i0, volts = 2 * Math.PI * n * ke + amps * m.ohm; return { n, thrust: r.thrust, torque: r.torque, amps, volts, watts: (volts * amps) / 0.95 }; }
/** Everything it can give at this voltage, or at its current limit if that comes first. */
export function flatOut(e: Engine, p: Prop, m: Pick<Brushless, "kv" | "ohm" | "i0" | "imax">, volts: number, v = 0): Spinup { let lo = 5, hi = (volts / keOf(m.kv) / (2 * Math.PI)) * 1.02; for (let i = 0; i < 26; i++) { const n = (lo + hi) / 2, r = run(e, p, m, n, v); if (r.volts > volts || r.amps > m.imax) hi = n; else lo = n; } return run(e, p, m, lo, v); }
/** Spin inertia of a propeller and the part of the motor that turns. */
export const spinOf = (d: number, blades: number, grams: number, r = d * 0.09) => 0.0023 * (d / 0.127) ** 2.4 * blades / 3 * 1.8 * (d * 0.25) ** 2 * 0.75 + grams * 0.00055 * r * r;
/** Amps a hobby LiPo really gives for each amp-hour: all day, and for a few seconds. The numbers printed on packs are wishful. */
export const LIPO = { steady: 45, burst: 90 };
/** Amps a flight controller should hold a pack to: a tenth under its burst, to the nearest five below. */
export const holdTo = (mah: number) => Math.max(5, Math.floor(((mah / 1000) * LIPO.burst * 0.9) / 5) * 5);
/** Speed controllers are sold in these sizes. A tenth over what the motor can pull. */
export const escFor = (amps: number) => [10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 80, 100, 120, 150].find((x) => x >= amps * 1.1) ?? 200;
export const packOhm = (cells: number, ah: number, chem: "lipo" | "cells" | "lfp" = "lipo") => (cells * (chem === "lipo" ? 0.0075 : chem === "lfp" ? 0.02 : 0.03)) / Math.max(0.3, ah) + 0.004;
