// Keeps anything with upward rotors level, still and where it was told to be. Position, then speed, then tilt, then spin, then motors.
import { clamp, cross, dot, len, mul, sub, times, turned, unit, unturned, wrapAngle, type Mat, type Vec } from "../../sim/engine";
import { tableOf, type Built } from "../model";
import type { Guard } from "./dodge";
import { wait, type Arg, type Job, type Sim, type Skill, type Want } from "../play";

/** Least-squares inverse of a wide matrix (rows by columns, rows ≤ columns). */
export function pinv(a: number[][]): number[][] {
  const n = a.length, m = a[0].length, s = a.map((r, i) => a.map((q, j) => r.reduce((t, v, k) => t + v * q[k], 0) + (i === j ? 1e-9 : 0))), inv = s.map((_, i) => s.map((_, j) => (i === j ? 1 : 0)));
  for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(s[r][c]) > Math.abs(s[p][c])) p = r; [s[c], s[p]] = [s[p], s[c]]; [inv[c], inv[p]] = [inv[p], inv[c]]; const k = 1 / s[c][c]; for (let j = 0; j < n; j++) { s[c][j] *= k; inv[c][j] *= k; } for (let r = 0; r < n; r++) if (r !== c) { const f = s[r][c]; for (let j = 0; j < n; j++) { s[r][j] -= f * s[c][j]; inv[r][j] -= f * inv[c][j]; } } }
  return Array.from({ length: m }, (_, i) => Array.from({ length: n }, (_, j) => a.reduce((t, r, k) => t + r[i] * inv[k][j], 0)));
}
/** Weight, balance point and inertia (about x, y and z through it) of some links together, at rest, seen from the body. */
export function heft(b: Built, links = b.links.map((_, i) => i)) {
  const kg = links.reduce((a, i) => a + b.links[i].kg, 0), at = links.map((i) => { const c = turned(b.rest[i].turn, b.links[i].com); return [0, 1, 2].map((k) => b.rest[i].at[k] / 1000 + c[k]) as Vec; }), com = [0, 1, 2].map((k) => links.reduce((a, i, j) => a + b.links[i].kg * at[j][k], 0) / kg) as Vec;
  return { kg, com, I: [0, 1, 2].map((k) => links.reduce((a, i, j) => { const l = b.links[i], d = sub(at[j], com), r = b.rest[i].turn, own = [0, 1, 2].reduce((t, p) => t + r[k * 3 + p] ** 2 * l.spin[p], 0); return a + own + l.kg * (dot(d, d) - d[k] ** 2); }, 0)) };
}
/** How the wind over grass grows with height, m: the log law, set against the wind ten metres up. */
const calmer = (h: number) => Math.log(1 + (Math.max(0, h) + 0.3) / 0.05) / Math.log(1 + 10 / 0.05);
export type HoverPlan = { fast: number; rotors?: number[]; tilt?: number; /** Which links move with the body. */ links?: number[]; climb?: number; yaw?: number; firm?: number;
  /** For craft that don't steer by rotor speed alone: takes lift in newtons and turning moments about x, y and z. */ drive?(cmd: number[], dt: number): void; idle?(): void; /** Angular acceleration available about z. */ yawPower?: number; /** And about x and y, for craft that can only turn slowly. */ turnPower?: number; /** Seconds the lift takes to answer. */ lag?: number; /** Keeps it from hitting what its sensors see. */ guard?: Guard; /** It feels a gust through its accelerometer and leans into it at once, instead of waiting to be pushed off its spot. */ feels?: boolean };
export function hoverBrain(s: Sim, o: HoverPlan) {
  const { b, w } = s, m = b.m, use = o.drive ? [] : o.rotors ?? m.rotors.map((_, i) => i), most = o.tilt ?? (o.fast > 12 ? 0.9 : 0.6), firm = o.firm ?? 1, ease = Math.min(1, firm), /** The steady push it may hold against the wind, m/s². One that may lean further can hold more. */ hang = Math.max(4, most > 0.6 ? 9.81 * Math.tan(most) * 0.85 : 0), /** Feeling gusts leaves next to nothing to learn from drifting. */ trim = o.feels ? 1 : hang;
  // Everything that depends on what it's carrying. Let go of a parcel and it has to be worked out again, or it flies like something three times as heavy.
  const learn = (links: number[]) => { const { kg, com, I } = heft(b, links); const rot = use.map((i) => { const r = m.rotors[i], base = b.rest[r.link], p = turned(base.turn, r.at).map((v, k) => (v + base.at[k]) / 1000) as Vec, t = r.table ?? tableOf(s.e, r.prop, r.at_n), k = Math.max(0, Math.round(-t.j0 / t.dj)), ct = t.ct[k], cq = t.cq[k], ax = unit(turned(base.turn, r.axis)); return { i, r, ax, arm: sub(p, com), k: ct * 1.225 * r.prop.d ** 4 / (4 * Math.PI ** 2), q: (cq / ct) * r.prop.d, ke: 60 / (2 * Math.PI * r.kv) }; });
    const mix = o.drive ? [] : pinv([0, 1, 2, 3].map((row) => rot.map(({ ax, arm, r, q }) => (row === 0 ? ax[2] : cross(arm, ax)[row - 1] - ax[row - 1] * r.dir * q))));
    const yawPower = o.yawPower ?? rot.reduce((a, r) => a + Math.abs(r.q * r.r.dir * r.ax[2] - cross(r.arm, r.ax)[2]), 0) * (kg * 9.81 / rot.length) / I[2], rate = [26, 26, clamp(yawPower * 0.35, 1.2, 9)].map((v) => v * firm), lean = [9 * firm, 9 * firm, clamp(yawPower * 0.12, 0.8, 3.5)]; return { kg, com, I, rot, mix, yawPower, rate, lean }; };
  let { kg, com, I, rot, mix, yawPower, rate, lean } = learn(o.links ?? b.links.map((_, i) => i));
  const kz = Math.min(4.5, 0.75 / (o.lag ?? 0.01)), iz = Math.min(2.2, kz * 0.4); let seeking = false, flying = false, landing = false, goal: Vec | null = null, face: number | null = null, heading = s.yaw, sum: Vec = [0, 0, 0], drift: Vec = [0, 0, 0], floor = s.at[2], lifted = 0, low = 0, was = 1, /** The wind's push, m/s², and what it takes to know it: how fast it was going and how hard its motors were told to push. */ gust: Vec = [0, 0, 0], before: Vec | null = null, told = 0;
  const ready = () => { flying = true; landing = false; heading = s.yaw; sum = [0, 0, 0]; drift = [0, 0, 0]; gust = [0, 0, 0]; before = null; low = 0; lifted = w.t; };
  const api = {
    get flying() { return flying; }, get floor() { return floor; }, get kg() { return kg; }, get com() { return com; }, get goal() { return goal; },
    /** Tells it which links it's flying with from now on. */
    carry(links: number[]) { ({ kg, com, I, rot, mix, yawPower, rate, lean } = learn(links)); },
    fly(z: number) { seeking = false; if (!flying) { floor = s.at[2]; ready(); } goal = [s.at[0], s.at[1], z]; face = null; }, go(to: Vec, look = true, yaw?: number) { if (!flying) { floor = s.at[2]; ready(); } landing = false; seeking = false; goal = to; if (yaw !== undefined) face = yaw; else if (look && Math.hypot(to[0] - s.at[0], to[1] - s.at[1]) > 1) face = Math.atan2(to[1] - s.at[1], to[0] - s.at[0]); },
    /** Comes down on the spot it was sent to, if it's there, and not on wherever the wind had pushed it. */
    land() { if (!landing) was = calmer(s.at[2] - floor); if (goal && Math.hypot(goal[0] - s.at[0], goal[1] - s.at[1]) < 2) hold = [...goal]; landing = true; goal = null; seeking = false; }, free() { goal = null; seeking = false; },
    /** Goes there with only its sensors to tell it what's in the way. */
    seek(to: Vec) { api.go(to, false); seeking = true; },
    /** Holds this speed (world frame) and heading. Used directly by craft that change shape in flight. */
    hold(dt: number, v: Vec, spin: number, R: Mat = s.turn, extra: { push?: Vec; most?: number } = {}) {
      const now = w.speed(0), err = sub(v, now), kv = 2.6 * ease; for (let k = 0; k < 3; k++) drift[k] = clamp(drift[k] + err[k] * dt * (k === 2 ? iz : 0.7 * ease * ease), -trim, trim);
      // It leans no further than it's allowed to. As it starts to drop it has less lift to lean with, so the same push sideways would tip it twice as far.
      let a: Vec = [err[0] * kv + drift[0], err[1] * kv + drift[1], err[2] * kz + drift[2]]; if (o.feels) { if (before && w.t - lifted > 1) for (let k = 0; k < 3; k++) gust[k] = clamp(gust[k] + ((now[k] - before[k]) / dt - (R[k * 3 + 2] * told - (k === 2 ? 9.80665 : 0)) - gust[k]) * Math.min(1, dt / 0.12), -30, 30); before = now; a = sub(a, gust); } const cap = Math.tan(extra.most ?? most) * clamp(a[2] + 9.80665, 2, /* What it feels includes what its propellers lose in fast air, which takes more push and no more lean. */ o.feels ? 40 : 9.80665), side = Math.hypot(a[0], a[1]); if (side > cap) a = [(a[0] * cap) / side, (a[1] * cap) / side, a[2]]; if (extra.push) a = sub(a, extra.push);
      api.lean(dt, [a[0], a[1], Math.max(2, a[2] + 9.80665)], spin, R);
    },
    /** Tips over until its push points along \`f\`, m/s², and pushes that hard. */
    lean(dt: number, f: Vec, spin: number, R: Mat = s.turn) {
      const up = unit(f); heading = wrapAngle(heading + spin * dt); if (Math.abs(wrapAngle(heading - s.yaw)) > 0.6) heading = wrapAngle(s.yaw + Math.sign(wrapAngle(heading - s.yaw)) * 0.6);
      const fwd: Vec = [Math.cos(heading), Math.sin(heading), 0], y = unit(cross(up, fwd)), x = cross(y, up), want: Mat = [x[0], y[0], up[0], x[1], y[1], up[1], x[2], y[2], up[2]];
      const E = times([R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]], want), e: Vec = [(E[7] - E[5]) / 2, (E[2] - E[6]) / 2, (E[3] - E[1]) / 2]; api.roll(dt, [0, 1, 2].map((k) => e[k] * lean[k]) as Vec, kg * len(f) * clamp(dot([R[2], R[5], R[8]], up), 0.4, 1), R);
    },
    /** Turns at these rates about its own three axes, radians a second, pushing with this many newtons. */
    roll(dt: number, rates: Vec, lift: number, R: Mat = s.turn) {
      const om = unturned(R, w.spin(0)), torque = [0, 1, 2].map((k) => { const r = rates[k] - om[k]; const most = k === 2 ? yawPower * 0.4 : o.turnPower ?? 1e9; sum[k] = clamp(sum[k] + r * dt * rate[k] * 1.8, -Math.min(14, most), Math.min(14, most)); return I[k] * clamp(r * rate[k] + sum[k], -most, most); }); told = lift / kg;
      api.spinUp(dt, [lift, ...torque]);
    },
    /** Flown by the sticks alone, each -1 to 1: right, forward, up and turn right. In the middle it pushes just hard enough to stay up, and nothing else holds its height or its place. It levels itself, unless it's flown \`byRate\`. */
    fist(dt: number, o1: { roll: number; pitch: number; lift: number; yaw: number }, byRate = false) {
      goal = null; hold = null; landing = seeking = false; if (!flying) { if (o1.lift <= 0.05) return api.idle(); floor = s.at[2]; ready(); }
      const still = o1.lift < -0.5 && w.t - lifted > 1 && len(w.speed(0)) < 0.08; low = still ? low + dt : 0; if (low > 0.5) { flying = false; return api.idle(); }
      const push = 9.80665 * (1 + o1.lift), R = s.turn, turn = -o1.yaw * (o.yaw ?? 1.8); if (byRate) { heading = s.yaw; return api.roll(dt, [o1.roll * 6.3 * ease, o1.pitch * 6.3 * ease, turn * 1.6], kg * push, R); }
      const c = Math.cos(s.yaw), n = Math.sin(s.yaw), x = Math.tan(o1.pitch * most), y = -Math.tan(o1.roll * most); api.lean(dt, mul(unit([x * c - y * n, x * n + y * c, 1]), Math.max(0.4, push)), turn, R);
    },
    /** It has got lighter or heavier, kg, and nothing else about it has changed. */ weigh(now: number) { kg = Math.max(0.05, now); },
    spinUp(dt: number, cmd: number[]) { if (o.drive) return o.drive(cmd, dt); for (const [j, r] of rot.entries()) { const T = Math.max(kg * 0.04, cmd.reduce((a, c, k) => a + mix[j][k] * c, 0)), wNow = w.rotor(r.i).omega, wGo = Math.sqrt(T / r.k), pack = w.pack(r.r.pack).volts || 1, amps = (T * r.q) / r.ke + r.r.i0 + ((r.r.inertia * (wGo - Math.abs(wNow))) / 0.02) / r.ke; w.throttle(r.i, clamp((wGo * r.ke + amps * r.r.ohm) / pack, 0, 1)); } },
    idle() { if (o.idle) return o.idle(); for (const r of rot) w.throttle(r.i, 0.06); },
    tick(dt: number, want: Want) {
      const push = Math.abs(want.x) + Math.abs(want.y) + Math.abs(want.z) + Math.abs(want.r) > 0.02;
      if (!flying) { if (want.z > 0.05) { floor = s.at[2]; ready(); goal = null; } else return api.idle(); }
      const at = s.at, yaw = s.yaw, c = Math.cos(yaw), n = Math.sin(yaw); let v: Vec = [0, 0, 0], spin = 0;
      if (push) { goal = null; face = null; landing = false; v = [(want.x * c - want.y * n) * o.fast, (want.x * n + want.y * c) * o.fast, want.z * (o.climb ?? 2.5)]; spin = want.r * (o.yaw ?? 1.8); if (!want.x && !want.y) { hold ??= [at[0], at[1], at[2]]; v[0] = clamp((hold[0] - at[0]) * 1.4 * ease, -3, 3); v[1] = clamp((hold[1] - at[1]) * 1.4 * ease, -3, 3); /* let go, and it stays at the height it has got to */ if (want.z) hold[2] = at[2]; } else hold = null; if (want.z < 0 && at[2] - floor < 0.6) v[2] = -0.35; }
      else if (landing) { hold ??= [at[0], at[1], at[2]]; const h = at[2] - floor; /* There's less wind lower down, so it leans into it less and less. Waiting to be pushed off its spot first is too slow for a big one. */ { const now = calmer(h), k = Math.min(1, now / was); was = now; drift[0] *= k; drift[1] *= k; } v = [clamp((hold[0] - at[0]) * 1.2 * ease, -1, 1), clamp((hold[1] - at[1]) * 1.2 * ease, -1, 1), h > 3 ? -1.6 : h > 0.7 ? -0.8 : -0.32]; }
      else { if (goal) hold = null; const to = goal ?? (hold ??= [at[0], at[1], at[2]]), d = sub(to, at), far = Math.hypot(d[0], d[1]), top = Math.min(o.fast, Math.sqrt(2 * 2.2 * ease * far), far * 1.5 * ease); v = [far > 1e-3 ? (d[0] / far) * top : 0, far > 1e-3 ? (d[1] / far) * top : 0, clamp(d[2] * Math.min(1.5, kz * 0.6), -1.8, o.climb ?? 2.5)]; if (face !== null) spin = clamp(wrapAngle(face - heading) * 2, -(o.yaw ?? 2), o.yaw ?? 2); }
      const sinking = (landing || want.z < -0.02) && w.t - lifted > 1.5 && at[2] - floor < 0.35 && Math.abs(w.speed(0)[2]) < 0.06; low = sinking ? low + dt : 0; if (low > 0.5) { flying = false; landing = false; hold = null; goal = null; return api.idle(); }
      // Flown by hand, it stops short of things. Finding its own way, it goes round them, and looks where it's going.
      const { guard } = o; if (guard?.sees && !landing && (seeking || (guard.on && push && (want.x || want.y)))) { const g = guard.steer(v, dt, { round: seeking, far: goal ? len(sub(goal, at)) : undefined, floor: seeking ? floor + 1.4 : undefined }); v = g.v; if (g.face !== undefined && Math.hypot(v[0], v[1]) > 0.1 && (!goal || Math.hypot(goal[0] - at[0], goal[1] - at[1]) > 1)) { const top = o.yaw ?? 2; spin = clamp(wrapAngle(g.face - heading) * 2, -top, top); } }
      api.hold(dt, v, spin);
    } };
  let hold: Vec | null = null;
  return api;
}
type Hover = ReturnType<typeof hoverBrain>;
/** What anything that can hover can be told to do. It climbs over whatever is in the way. */
export function hoverJobs(s: Sim, h: Hover, o: { height: number; fast: number; round: number; up?: () => string; down?: number }) {
  const far = (at: Vec) => len(sub(at, s.at)), home = s.at, room = 1.2 + (s.b.hi[1] - s.b.lo[1]) / 1000;
  const lift = function* (z = o.height): Job { const t = s.w.t; h.fly(z); while (Math.abs(s.at[2] - z) > 0.3 && s.w.t - t < 60) yield o.up?.() ?? "Taking off"; };
  const to = function* (at: Vec, says: string, r = 0.35, face = true): Job { if (!h.flying) yield* lift(); h.go(at, face); const t = s.w.t, most = 15 + (far(at) / o.fast) * 3; while (far(at) > r && s.w.t - t < most) yield says; };
  const over = function* (at: Vec, says: string, r = 0.35): Job { if (!h.flying) yield* lift(); const top = s.tall(s.at, at, room), z = Math.max(at[2], s.at[2], top ? top + room : 0); if (z > s.at[2] + 0.6) yield* to([s.at[0], s.at[1], z], "Climbing over what's in the way", 0.6, false); yield* to([at[0], at[1], z], says, r); };
  const land = function* (): Job { h.land(); const t = s.w.t; while (h.flying && s.w.t - t < 90) yield "Landing"; };
  /** Low down, where things are, and never looking at the map. */
  const seek = function* (a: Arg): Job { const at = a.at ?? home, low = (h.floor ?? 0) + Math.max(2.2, -s.b.lo[2] / 1000 + 1.6), z = Math.max(low, at[2] > low ? at[2] : 0), goal: Vec = [at[0], at[1], z]; if (!h.flying) yield* lift(z); h.seek(goal); const t = s.w.t, most = 30 + (far(goal) / Math.min(o.fast, 4)) * 4; while (Math.hypot(goal[0] - s.at[0], goal[1] - s.at[1]) > 0.8 && s.w.t - t < most) yield "Finding its own way"; if (Math.hypot(goal[0] - s.at[0], goal[1] - s.at[1]) > 0.8) { h.go([...s.at]); yield* wait(s, 2, "It couldn't find a way through"); return; } yield* to([goal[0], goal[1], s.at[2]], "It got there", 0.5, false); };
  const jobs: Record<string, (a: Arg) => Job> = { takeoff: () => lift(), seek, land, climb: (a) => to([s.at[0], s.at[1], clamp(a.n ?? o.height * 2, 1, 40)], "Changing height", 0.35, false),
    *goto(a) { const at = a.at ?? home; yield* over([at[0], at[1], Math.max(o.height, s.at[2])], "Flying there"); },
    *home() { yield* over([home[0], home[1], Math.max(o.height, s.at[2])], "Coming home"); yield* to([home[0], home[1], (h.floor ?? 0) + (o.down ?? 1.2)], "Coming down", 0.2, false); yield* land(); },
    *circle(a) { const c = a.at ?? home, r = o.round, top = s.tall([c[0] - r, c[1], 0], [c[0] + r, c[1], 0], r + room), z = Math.max(o.height, top ? top + room : 0), b = Math.atan2(s.at[1] - c[1], s.at[0] - c[0]), on = (f: number): Vec => [c[0] + r * Math.cos(b + f), c[1] + r * Math.sin(b + f), z], pace = Math.min(o.fast * 0.5, 4.5) * s.b.m.play.dt * s.b.m.play.every; yield* over(on(0), "Getting into place", 0.5); for (let f = 0; f < 2 * Math.PI; f += pace / r) { const at = on(f); h.go(at, false, Math.atan2(c[1] - s.at[1], c[0] - s.at[0])); yield "Circling"; } } };
  return { lift, to, over, land, jobs };
}
export const HOVERS: Skill[] = [{ id: "takeoff", name: "Take off", says: "lift off and hover" }, { id: "goto", name: "Fly to", says: "fly to a named place", needs: "spot" }, { id: "circle", name: "Circle", says: "fly a circle around a place, looking at it", needs: "spot" }, { id: "climb", name: "Go up to", says: "climb or drop to a height", needs: "number", unit: "m", min: 1, max: 40, usual: 5 }, { id: "home", name: "Come home", says: "return to the pad and land" }, { id: "land", name: "Land", says: "land here" }];
export { mul, wait };
