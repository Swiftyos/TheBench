// A body that stands, sits and climbs.
import { add, clamp, mul, pitchOf, sub, turned, unturned, type Vec } from "../../../sim/engine";
import type { Set } from "../../family";
import type { Job, Sim } from "../../play";
import type { Built } from "../../model";
import { bit } from "../../shelf";
import { ball, join, type Solid, type V2 } from "../../solid";
import type { Kit } from "../kit";
import { aside, G, headOf, HEFT, hipsOf, legs, limb, LIMB, reachLeg, SKIN, trunkOf, upper, type Clothes } from "../ride";
import { DEG } from "./common";
import { PELVIS, STANCE, smoothly } from "./stuff";

// ---- a body that stands, sits and climbs ----
/** Where a foot is, side on: `x` along the floor, `z` the height of what it stands on, `up` how far it's lifted, `tip` how far the heel is raised about the toe. Millimetres and radians. */
export type Foot = { x: number; z: number; up: number; tip: number };
/** A whole posture: where the body's weight is over the floor, how high the hips are, how far the back leans, and the feet, left first. */
export type Stance = { com: number; z: number; lean: number; feet: [Foot, Foot] };
/** Weight and middle of each part, side on and in its own frame: the back with all it carries, then thigh, shin and foot for left and right. */
export type Masses = { trunk: Vec; legs: Vec[][]; all: number };
export const ry = (x: number, z: number, a: number): V2 => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
/** The foot rolls forward on its ball as the heel comes up. */
export const ankleAt = (H: number, f: Foot): V2 => { const p = ry(0.108 * H, -0.024 * H, f.tip); return [f.x + (0.108 + 0.015 * f.tip) * H - p[0], f.z + f.up + 0.015 * H - p[1]]; };
export const legAt = (H: number, hip: V2, lean: number, f: Foot) => { const a = ankleAt(H, f), d = ry(a[0] - hip[0], a[1] - hip[1], -lean), [, a1, a2] = reachLeg(H, [0, 0, 0], [d[0], 0, d[1]]), t1 = lean + a1, k = ry(0, -LIMB.thigh * H, t1); return { d, ankle: a, bent: a2, t1, t2: t1 + a2, knee: [hip[0] + k[0], hip[1] + k[1]] as V2 }; };
export const middleOf = (H: number, w: Masses, hip: V2, s: Stance) => { let m = w.trunk[0] * (hip[0] + ry(w.trunk[1], w.trunk[2], s.lean)[0]); s.feet.forEach((f, i) => { const l = legAt(H, hip, s.lean, f), [th, sh, ft] = w.legs[i]; m += th[0] * (hip[0] + ry(th[1], th[2], l.t1)[0]) + sh[0] * (l.knee[0] + ry(sh[1], sh[2], l.t2)[0]) + ft[0] * (l.ankle[0] + ry(ft[1], ft[2], f.tip)[0]); }); return m / w.all; };
/** A trailing foot's heel comes up as far as the leg needs, so the knee never locks. */
const easeUp = (H: number, hip: V2, f: Foot): Foot => { let tip = f.tip; for (let i = 0; tip > 0.05 && i < 12; i++, tip += 0.06) { const a = ankleAt(H, { ...f, tip }); if (Math.hypot(a[0] - hip[0], a[1] - hip[1]) < 0.985 * (LIMB.thigh + LIMB.shank) * H) break; } return { ...f, tip }; };
/** Where the hips have to be for the weight to come where the posture wants it. */
export const hipFor = (H: number, w: Masses, s: Stance, shift = 0): V2 => { const hip: V2 = [s.com + shift, s.z]; for (let n = 0; n < 6; n++) hip[0] += s.com + shift - middleOf(H, w, hip, s); return hip; };
/** Before anything is weighed: a body with nothing on it (Dempster's shares). */
export const bare = (H: number, M: number): Masses => { const leg: Vec[] = [[HEFT.thigh * M, 0, -0.433 * LIMB.thigh * H], [HEFT.shank * M, 0, -0.433 * LIMB.shank * H], [HEFT.foot * M, 0.03 * H, -0.02 * H]], up = M * (1 - 2 * (HEFT.thigh + HEFT.shank + HEFT.foot)); return { trunk: [up, 0, 0.18 * H], legs: [leg, leg], all: M }; };
/** The same from the finished machine, braces and box and all. */
export function massesOf(b_: Built): Masses { const at = (n: string) => b_.m.links.findIndex((l) => l.name === n), R = b_.rest[at("trunk")], legs = ["l", "r"].map((q) => ["thigh-", "shank-", "foot-"].map((n) => at(n + q))), leg = new Set(legs.flat()); let kg = 0, x = 0, z = 0; b_.links.forEach((l, i) => { if (leg.has(i)) return; const p = unturned(R.turn, sub(add(b_.rest[i].at, turned(b_.rest[i].turn, mul(l.com, 1000))), R.at)); kg += l.kg; x += l.kg * p[0]; z += l.kg * p[2]; }); return { trunk: [kg, x / kg, z / kg], legs: legs.map((q) => q.map((i): Vec => { const l = b_.links[i]; return [l.kg, l.com[0] * 1000, l.com[2] * 1000]; })), all: b_.kg }; }
/** Postures to pass through and the seconds to take getting to each. */
export type Route = [number, Stance][];
export const back = (r: Route): Route => r.map((_, i): [number, Stance] => [i ? r[r.length - i][0] : 0, r[r.length - 1 - i][1]]);
const numbers = (s: Stance) => [s.com, s.z, s.lean, ...s.feet.flatMap((f) => [f.x, f.z, f.up, f.tip])], stanceOf = (v: number[]): Stance => ({ com: v[0], z: v[1], lean: v[2], feet: [3, 7].map((i) => ({ x: v[i], z: v[i + 1], up: v[i + 2], tip: v[i + 3] })) as [Foot, Foot] });
/** A smooth way through all of them that never swings past one (Fritsch and Carlson's rule). */
export function glide(r: Route): { secs: number; at(t: number): Stance } {
  const t = r.map(() => 0), v = r.map((x) => numbers(x[1])), n = r.length; for (let i = 1; i < n; i++) t[i] = t[i - 1] + r[i][0]; const rate = (i: number, c: number) => (v[i + 1][c] - v[i][c]) / (t[i + 1] - t[i]), slope = v.map((x, i) => x.map((_, c) => { if (!i || i === n - 1) return 0; const a = rate(i - 1, c), z = rate(i, c); return a * z <= 0 ? 0 : (2 * a * z) / (a + z); }));
  return { secs: t[n - 1], at(q) { let i = 0; while (i < n - 2 && q > t[i + 1]) i++; const h = t[i + 1] - t[i], u = clamp((q - t[i]) / h, 0, 1), a = (1 + 2 * u) * (1 - u) ** 2, b1 = u * (1 - u) ** 2 * h, d = u * u * (3 - 2 * u), e = u * u * (u - 1) * h; return stanceOf(v[i].map((x, c) => a * x + b1 * slope[i][c] + d * v[i + 1][c] + e * slope[i + 1][c])); } };
}
/** Standing, sitting on a chair, and going up one stair, for somebody this tall. The feet are drawn back and the back leans before getting up, as anyone does; on the stair the weight goes over the front foot before the back one leaves the floor. */
export function movesFor(H: number, w: Masses) {
  const flat_ = (x = 0, z = 0): Foot => ({ x, z, up: 0, tip: 0 }), STEP = 170, seat = Math.min(450, 0.257 * H), stand: Stance = { com: 0.035 * H, z: 0.527 * H, lean: 2 / DEG, feet: [flat_(), flat_()] }, zs = seat + 0.052 * H, l1 = LIMB.thigh * H, l2 = LIMB.shank * H, tilt = 26 / DEG, knee: V2 = [l2 * Math.sin(tilt), 0.039 * H + l2 * Math.cos(tilt)], xs = knee[0] - Math.sqrt(l1 * l1 - (zs - knee[1]) ** 2);
  const seated = (lean: number): Stance => { const s: Stance = { com: 0, z: zs, lean: lean / DEG, feet: [flat_(), flat_()] }; return { ...s, com: middleOf(H, w, [xs, zs], s) }; }, sit = seated(6), rise: Route = [[0, sit], [0.8, seated(39)], [0.45, { ...stand, com: 0.012 * H, z: zs + 0.02 * H, lean: 45 / DEG }], [1.1, { ...stand, com: 0.036 * H, z: 0.505 * H, lean: 9 / DEG }], [0.4, stand]];
  const xr = 0.182 * H, on = flat_(xr, STEP), s = (com: number, z: number, lean: number, l: Partial<Foot>, r: Partial<Foot>): Stance => ({ com: com * H, z, lean: lean / DEG, feet: [{ ...flat_(), ...l }, { ...flat_(), ...r }] }), up0 = 0.527 * H;
  const climb: Route = [[0, stand], [0.5, s(0.048, up0 - 0.004 * H, 5, {}, { tip: 0.35 })], [0.45, s(0.056, up0 - 0.004 * H, 6, {}, { x: 0.012 * H, up: STEP + 0.03 * H, tip: 0.2 })], [0.45, s(0.064, up0 - 0.002 * H, 9, {}, { x: xr, up: STEP + 0.018 * H })], [0.35, s(0.086, up0 - 0.01 * H, 12, {}, on)], [0.6, s(0.15, up0 - 0.006 * H, 17, { tip: 0.2 }, on)], [0.75, s(0.224, up0 + 0.016 * H, 21, { tip: 0.68 }, on)], [0.55, s(0.245, up0 + 0.034 * H, 21, { tip: 0.95 }, on)], [0.5, s(0.247, up0 + 0.5 * STEP + 0.012 * H, 17, { up: STEP + 0.03 * H, tip: 0.6 }, on)], [0.45, s(0.24, up0 + STEP - 0.022 * H, 11, { x: 0.11 * H, up: STEP + 0.035 * H, tip: 0.25 }, on)], [0.45, s(0.226, up0 + STEP - 0.004 * H, 5, { x: xr, up: STEP + 0.006 * H }, on)], [0.35, { ...stand, com: xr + 0.035 * H, z: up0 + STEP, feet: [on, on] }]];
  // What each knee holds: its share of the weight, times how far the knee is ahead of the middle of the push on its foot. Both feet share the chair. On the stair the front foot takes over as the weight comes forward, and has it all once the back one leaves.
  const worst = (r: Route, i: number, part: (s: Stance) => [number, number]) => { const g = glide(r); let most = 0; for (let t = 0; t <= g.secs; t += 0.02) { const q = g.at(t), [share, at] = part(q); if (share) most = Math.max(most, (share * w.all * G * (legAt(H, hipFor(H, w, q), q.lean, q.feet[i]).knee[0] - at)) / 1000); } return most; }, toe = 0.102 * H, mid = xr + 0.072 * H;
  const bent = (s: Stance, i: number) => legAt(H, hipFor(H, w, s), s.lean, s.feet[i]).bent;
  return { stand, sit, rise, climb, seat, step: STEP, riser: 0.142 * H, back: xs, /** How far the knee turns in each, radians. */ turns: [bent(sit, 1) - bent(stand, 1), bent(climb[4][1], 1) - bent(climb.at(-1)![1], 1)], chair: worst(rise, 0, (q) => [q.z > zs + 0.012 * H ? 0.5 : 0, q.com]), stair: worst(climb, 1, (q) => (q.feet[1].z < STEP - 1 ? [0, 0] : q.feet[0].up > 2 ? [1, q.com] : [clamp((q.com - toe) / (mid - toe), 0, 1), mid])) };
}
/** The links of a body that can lean, sit and climb. The wearer keeps their own balance from side to side, as if with a hand on the rail, so it moves only fore and aft and up and down. Everything that holds it up goes through the soles of its feet, or the seat. */
export function bodyLinks(k: Kit, H: number, M: number, first: Stance, w: Masses, c: Clothes, arms: { hands: [Vec, Vec]; elbows: Vec; look: number } | "hang", firm = 2) {
  const hip = hipFor(H, w, first), x = k.m.link("ahead", { on: 0, joint: "slide", axis: [1, 0, 0], q: hip[0] / 1000 }), z = k.m.link("up", { on: x, joint: "slide", axis: [0, 0, 1], q: hip[1] / 1000 }), trunk = k.m.link("trunk", { on: z, joint: "hinge", axis: [0, 1, 0], q: first.lean }), side = LIMB.hips * H * STANCE, l = first.feet.map((f) => legAt(H, hip, first.lean, f));
  const top: Vec = [0, 0, LIMB.back * H], body = 1 - 2 * (HEFT.thigh + HEFT.shank + HEFT.foot), arm = HEFT.upper + HEFT.fore + HEFT.hand; k.foot(0); aside(k, (i) => !!i.own);
  if (arms !== "hang") k.own(trunk, "wearer", "Person wearing it", upper(H, { hip: [0, 0, 0], chest: top, half: PELVIS, ...arms }, c), M * body);
  else {
    // Arms that swing at the shoulder and bend at the elbow, both together.
    k.own(trunk, "wearer", "Person wearing it", [bit(trunkOf(H, [0, 0, 0], top), c.top, "cloth"), bit(hipsOf(H, [0, 0, 0], 0, PELVIS), c.legs!, "cloth"), ...headOf(H, top, [0.196, 0, 0.98], 10, c).bits], M * (body - 2 * arm)); const sh = LIMB.shoulders * H, ye = sh + 0.006 * H, hand: Vec = [0, 0.1 * H, -0.193 * H], n = M / 75, U = k.m.link("arms", { on: trunk, joint: "hinge", axis: [0, 1, 0], at: [0, 0, top[2] - 0.02 * H], q: 6 / DEG, damping: 2 * n }), E = k.m.link("forearms", { on: U, joint: "hinge", axis: [0, 1, 0], at: [0, 0, -LIMB.upper * H], q: -70 / DEG, damping: n }), pair = (f: (s: number) => Solid[]) => join(...[1, -1].flatMap(f));
    k.own(U, "arms", "Upper arms", [bit(pair((s) => [ball(0.034 * H, [0, s * sh, 0]), limb([0, s * sh, 0], [0, s * ye, -LIMB.upper * H], 0.029 * H, 0.023 * H)]), c.top, "cloth")], 2 * HEFT.upper * M); k.own(E, "forearms", "Forearms and hands", [bit(pair((s) => [limb([0, s * ye, 0], [0, s * (0.18 * ye + 0.82 * hand[1]), 0.82 * hand[2]], 0.023 * H, 0.017 * H)]), c.top, "cloth"), bit(pair((s) => [ball(0.024 * H, [0, s * hand[1], hand[2]], [0.95, 0.8, 1.1]), limb([0, s * (0.2 * ye + 0.8 * hand[1]), 0.8 * hand[2]], [0, s * hand[1], hand[2]], 0.016 * H, 0.019 * H)]), SKIN)], 2 * (HEFT.fore + HEFT.hand) * M); k.m.drive("arms", U, { kp: 160 * n, kd: 16 * n, max: 80 * n, open: true }); k.m.drive("elbows", E, { kp: 70 * n, kd: 7 * n, max: 50 * n, open: true });
  } const probe = k.m.m.feet.length; for (const s of [1, -1]) k.m.foot(z, [-0.004 * H, s * 0.055 * H, 0], 0.052 * H, 0.6); // on the part that doesn't lean: flesh gives, so a seat doesn't make you roll
  const pose = legs(k, trunk, H, M, [0, 0, 0], [[l[0].d[0], side, l[0].d[1]], [l[1].d[0], -side, l[1].d[1]]], c, -first.lean, firm, STANCE, 0.05), named = (n: string) => k.m.m.links.findIndex((q) => q.name === n);
  return { trunk, side, probe, pose, thigh: [named("thigh-l"), named("thigh-r")], shank: [named("shank-l"), named("shank-r")], foot: [named("foot-l"), named("foot-r")] };
}
type Body = ReturnType<typeof bodyLinks>;
/** What one calf can hold, N·m for a 75 kg person: a brisk walk already takes about 120. */ const CALF = 135;
/** Moves the body from posture to posture the way a person does. On its feet, it works out which push from the ground would keep the weight over the soles, the hips at their height and the back at its lean, keeps that push within the soles, and gives every hip, knee and ankle the effort it takes. Sitting, the seat has whatever the feet don't: they take more as the back leans forward. A lifted foot just goes where it should. `helped` is what a brace adds at each knee and `sprung` at each hip: the muscles ease off by as much, about 0.15 s later. */
export function mover(sim: Sim, o: Body, H: number, first: Stance, sits: number) {
  const w = massesOf(sim.b), M = w.all, n = M / 75, h = H / 1000, x0 = sim.w.place(0)[0], motors = ["l", "r"].map((q) => ["thigh-", "shank-", "foot-"].map((x) => sim.motor(x + q))), parts = [0, 1].map((i) => [o.thigh[i], o.shank[i], o.foot[i]]), mode = [1, 1], ease = [0, 0], loose = [0, 0], body = w.trunk, reach_ = Math.hypot(body[1], body[2]) / 1000, heavy = body[0] * (reach_ ** 2 + (0.1 * h) ** 2); let now = first, was = first, c: V2 | undefined, hz = 0, more = 0, pre = [0, 0, 0], had = [0.5, 0.5]; const grown = [1, 1], sink = [0, 0]; let path: { g: ReturnType<typeof glide>; t0: number } | undefined; for (const m of motors) sim.w.set("motor", m[2], 2, (CALF + 15) * n);
  const middle = (i: number): Vec => add(sim.w.place(i), turned(sim.w.turn(i), sim.b.links[i].com)), whole = (): V2 => { let x = 0, z = 0; sim.b.links.forEach((l, i) => { if (!l.kg) return; const p = middle(i); x += l.kg * p[0]; z += l.kg * p[2]; }); return [x / M - x0, z / M]; }, set = (i: number, m: number) => { if (mode[i] !== m) for (const a of motors[i]) sim.w.set("motor", a, 3, m); mode[i] = m; };
  return {
    get now() { return now; }, set now(s: Stance) { now = s; },
    tick(dt: number, helped: number[] = [0, 0], sprung: number[] = [0, 0]) {
      const g = whole(), v = c ? (g[0] - c[0]) / dt : 0, p = sim.w.place(o.trunk), vz = c ? (p[2] - hz) / dt : 0, lean = pitchOf(sim.w.turn(o.trunk)), rate = sim.w.spin(o.trunk)[1]; c = g; hz = p[2]; for (const i of [0, 1]) { ease[i] += (helped[i] - ease[i]) * Math.min(1, dt / 0.15); loose[i] += (sprung[i] - loose[i]) * Math.min(1, dt / 0.15); }
      const pace = (a: number, b_: number, most: number) => (Math.abs(a - b_) / dt > most ? 0 : (a - b_) / dt), go = [pace(now.com, was.com, 2500) / 1000, pace(now.z, was.z, 2500) / 1000, pace(now.lean, was.lean, 7)], up_ = go.map((x, i) => clamp((x - pre[i]) / dt, -[2, 3, 8][i], [2, 3, 8][i])); was = now; pre = go; const seated = now.z < sits + 4 && now.feet.every((f) => f.z < 1);
      // Sitting further back than usual, you lean further before you can get up.
      more += ((seated ? clamp((now.com / 1000 - g[0]) / 0.17, -0.1, 0.35) * smoothly((now.lean - first.lean) / 0.35) : 0) - more) * Math.min(1, dt / (seated ? 0.12 : 0.4)); const tip = up_[2] + 90 * (now.lean + more - lean) + 16 * (go[2] - rate);
      const hip: V2 = [(p[0] - x0) * 1000, p[2] * 1000], feet = now.feet.map((f_, i) => {
        // A foot coming down reaches for the floor until it touches, then takes the weight over 0.15 s. From there on, everything is worked out from where it really is.
        const at = sim.w.place(o.foot[i]), is = pitchOf(sim.w.turn(o.foot[i])), down = f_.up < 1.5, touch = sim.w.probe(o.probe + 2 + i * 2) + sim.w.probe(o.probe + 3 + i * 2) > 4; if (!down) grown[i] = sink[i] = 0; else if (grown[i] || touch) grown[i] = Math.min(1, grown[i] + dt / 0.15); else sink[i] += 60 * dt;
        const on = grown[i] > 0, a = ankleAt(H, { ...f_, up: 0, tip: is }), g_ = { ...f_, x: f_.x + (on ? (at[0] - x0) * 1000 - a[0] : 0), z: f_.z + (on ? at[2] * 1000 - a[1] : -sink[i]) }, f = on ? easeUp(H, hip, g_) : g_, heel = smoothly(Math.max(f.tip, is) / 0.12), x = f.x / 1000, ball = 0.108 + 0.015 * is;
        return { f, i, off: x - f_.x / 1000, heel, l: legAt(H, hip, lean, f), on, floor: f_.z / 1000, lo: x + (-0.024 + (ball + 0.024) * heel) * h, hi: x + (0.1 + (ball - 0.1) * heel) * h, at: x + (0.072 + (ball - 0.072) * heel) * h, p: 0, fx: 0, fz: 0 };
      }), on = feet.filter((x) => x.on);
      for (const x of feet) if (!x.on) { set(x.i, 1); o.pose(sim, x.i as 0 | 1, [x.l.d[0], x.i ? -o.side : o.side, x.l.d[1]], x.f.tip - lean); } if (!on.length) return;
      if (seated) {
        // The feet push down with a share of the weight, as far along the soles as it takes to hold the back up. Only what's left over becomes a shove, or the body would slide off the seat.
        const share = (0.2 + 0.8 * smoothly((lean - first.lean) / 0.62)) / on.length, hold = (body[0] * G * reach_ * Math.sin(lean + Math.atan2(body[1], body[2])) - heavy * tip) / on.length; for (const x of on) { const j = sim.w.place(o.thigh[x.i]), below = parts[x.i].reduce((a, y) => a + sim.b.links[y].kg * G * (middle(y)[0] - j[0]), 0); x.fz = share * M * G; x.p = clamp(j[0] - x0 + (hold + below) / x.fz, x.lo, x.hi); x.fx = clamp((-hold - below + (x.p + x0 - j[0]) * x.fz) / (x.floor - j[2]), -0.5 * x.fz, 0.5 * x.fz); }
      } else {
        // The push from the ground: up for height, along for balance, and how far along the soles it acts for the lean of the back. Up on its toes, a foot takes no more than its calf can hold.
        const slid = on.reduce((a, x) => a + x.off * (on.length > 1 ? had[x.i] : 1), 0), Fz = M * (G + clamp(up_[1] + 90 * (now.z / 1000 - p[2]) + 19 * (go[1] - vz), -6, 6)), turn = 0.036 * M * h * h * tip, order = [...on].sort((a, b_) => a.at - b_.at), a = order[0], b_ = order.at(-1)!, holds = (x: (typeof on)[number]) => Math.min(grown[x.i], 1 - x.heel * (1 - Math.min(1, (CALF * n) / (Fz * 0.108 * h)))), A = holds(a), B = holds(b_), two = on.length > 1, least = two ? A * a.lo + (1 - A) * b_.lo : a.lo, most = two ? B * b_.hi + (1 - B) * a.hi : a.hi; let Fx = clamp(M * clamp(up_[0] + 30 * (now.com / 1000 + slid - g[0]) + 11 * (go[0] - v), -3, 3), -0.5 * Fz, 0.5 * Fz), s = two ? 0.5 : 1, floor = b_.floor;
        for (let q = 0; q < 3; q++) {
          const tall = g[1] - floor, P = clamp(g[0] - (tall * Fx + turn) / Fz, least, most), twist = (g[0] - P) * Fz - tall * Fx, top = 14 * n * h; if (Math.abs(twist - turn) > top) Fx = ((g[0] - P) * Fz - turn - Math.sign(twist - turn) * top) / tall;
          if (!two) { b_.p = P; continue; }
          // Two feet share by how close the push is to each. Each likes to press just behind the ball of the foot, which spares the knee.
          const apart = b_.at - a.at, k = smoothly((apart - 0.03 * h) / (0.05 * h)); s = clamp(0.5 * (1 - k) + k * clamp((P - a.at) / Math.max(1e-6, apart), 0, 1), 1 - A, B); b_.p = clamp((P - (1 - s) * (k * a.at + (1 - k) * P)) / Math.max(s, 0.02), b_.lo, b_.hi); a.p = clamp((P - s * b_.p) / Math.max(1 - s, 0.02), a.lo, a.hi); floor = s * b_.floor + (1 - s) * a.floor;
        } if (two) { a.fx = Fx * (1 - s); a.fz = Fz * (1 - s); } b_.fx = Fx * s; b_.fz = Fz * s; had = [0, 0]; had[a.i] = 1 - s; had[b_.i] = s;
      }
      // What each joint has to do to pass that push on, plus the weight of the leg below it.
      // With the foot flat the push settles the whole leg, and any more stiffness would lock a straight knee. Only a foot up on its toes has an angle left to hold, and a leg with nothing on it goes slack, or it would kick.
      for (const x of on) { set(x.i, 0); const taut = seated ? 1 : 0.1 + 0.5 * x.heel * (0.3 + 0.7 * smoothly(x.fz / (0.25 * M * G))), aim = [x.l.t1 - lean, x.l.bent, x.f.tip - x.l.t2], legs_ = parts[x.i]; legs_.forEach((link, j) => { const at = sim.w.place(link), m = motors[x.i][j], q = sim.w.joint(m), below = legs_.slice(j).reduce((a, y) => a + sim.b.links[y].kg * G * (middle(y)[0] - at[0]), 0), hold = -((x.floor - at[2]) * x.fx - (x.p + x0 - at[0]) * x.fz + below); sim.w.motor(m, hold + n * taut * (260 * (aim[j] - q.q) - 14 * q.v) + (j === 1 ? ease[x.i] : j === 0 ? -loose[x.i] : 0)); }); }
    },
    /** Moves through a route from wherever they are now. `finish` carries on with one that was cut short. */
    go(r: Route, says: string): Job { path = { g: glide([[0, now], ...r.slice(r[0][0] ? 0 : 1)]), t0: sim.w.t }; return this.finish(says); },
    *finish(says: string): Job { if (!path) return; const { g, t0 } = path; while (sim.w.t < t0 + g.secs) { now = g.at(sim.w.t - t0); yield says; } now = g.at(g.secs); path = undefined; },
  };
}
