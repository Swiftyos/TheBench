// Control loops against sums done by hand, textbook loops, SciPy's answers, and the same joint played out step by step. Set CONTROL_TABLE to a path to have the comparison written out.
import { writeFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import * as C from "../src/bench/lab/control";
import type { Built } from "../src/bench/machine/model";
const HAND = "by hand", OGATA = "Ogata, Modern Control Engineering", ZN = "Ziegler and Nichols, 1942", SCIPY = "SciPy 1.13.1", { tf, times } = C, DEG = 180 / Math.PI;
/** What it should be, what we get, and how many per cent apart they may be. */
type Row = [check: string, want: number, got: number, allow: number, why?: string];
const table: Record<string, unknown>[] = [];
const held = (source: string, ...rows: Row[]) => { for (const [check, want, got, allow, why] of rows) { const off = want ? (got / want - 1) * 100 : got * 100; table.push({ source, check, want, got: Number(got.toPrecision(7)), off: Number(off.toPrecision(3)), allow, why }); expect(Math.abs(off), `${check}: wanted ${want}, got ${got}, ${off.toFixed(4)}% off`).toBeLessThanOrEqual(allow); } };
const timed = <T,>(what: string, f: () => T, n = 1): T => { const at = performance.now(), r = f(); table.push({ source: "time", check: what, ms: Number(((performance.now() - at) / n).toFixed(2)) }); return r; };
const dice = (seed: number) => { const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return { rnd, span: (a: number, b: number) => a * (b / a) ** rnd() }; };
/** Where something that only grows passes nought. */ const zero = (f: (x: number) => number, lo: number, hi: number) => { for (let i = 0; i < 90; i++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; } return (lo + hi) / 2; };
/** A 300 mm rod of 0.2 kg hinged at one end, 0.1 kg fixed to its tip, half a kilo on a lift, and a wheel under half the machine. */
const rig = (() => { const I = [1, 0, 0, 0, 1, 0, 0, 0, 1], link = (name: string, parent: number, joint: string, axis: number[], more = {}) => ({ name, parent, joint, axis, at: [0, 0, 0], turn: [0, 0, 0], lo: -1, hi: 1, damping: 0, friction: 0, armature: 0, q: 0, ...more }), drive = (name: string, n: number, mode = "angle") => ({ name, link: n, mode, kp: 9, kd: 0.3, max: 2, top: 10, rest: 0 }), rod = (0.2 * 0.09) / 12, still = [0, 0, 0, 0, 0, 0];
  return { m: { links: [link("base", -1, "free", [0, 0, 1]), link("rod", 0, "hinge", [0, 1, 0], { armature: 0.001, friction: 0.05 }), link("weight", 1, "fixed", [0, 0, 1]), link("lift", 0, "slide", [0, 0, 1]), link("wheel", 0, "hinge", [0, 1, 0])], drives: [drive("rod", 1), drive("lift", 3), drive("wheel", 4, "speed")], wheels: [{ link: 4, r: 50 }, { link: 9, r: 50 }], comps: [] }, links: [{ kg: 1, com: [0, 0, 0], spin: [1, 1, 1, 0, 0, 0] }, { kg: 0.2, com: [0.15, 0, 0], spin: [0, rod, rod, 0, 0, 0] }, { kg: 0.1, com: [0, 0, 0], spin: still }, { kg: 0.5, com: [0, 0, 0], spin: still }, { kg: 0.05, com: [0, 0, 0], spin: [0, 1e-4, 0, 0, 0, 0] }], rest: [[0, 0, 0], [0, 0, 300], [300, 0, 300], [0, 0, 100], [100, 0, 50]].map((at) => ({ at, turn: I })), kg: 1.85 } as unknown as Built; })();
afterAll(() => { if (process.env.CONTROL_TABLE) writeFileSync(process.env.CONTROL_TABLE, JSON.stringify(table, null, 1)); });

describe("the sums underneath", () => {
  it("finds roots, near and far, single and repeated", () => {
    const sorted = (p: number[]) => C.roots(p).sort((a, b) => a[0] - b[0] || a[1] - b[1]), far = sorted(C.fromRoots([[-1, 0], [-2, 0], [-3, 4], [-3, -4], [-10, 0], [-1000, 0]])); [[-1000, 0], [-10, 0], [-3, -4], [-3, 4], [-2, 0], [-1, 0]].forEach(([x, y], i) => { expect(far[i][0]).toBeCloseTo(x, 6); expect(far[i][1]).toBeCloseTo(y, 6); });
    const same = sorted([1, 6, 12, 8]); expect(same.length).toBe(3); for (const [x, y] of same) { expect(Math.abs(x + 2)).toBeLessThan(1e-4); expect(Math.abs(y)).toBeLessThan(1e-4); }
  });
  it("answers a step as the formulas say", () => {
    for (const z of [0.1, 0.2, 0.4, 0.5, 0.707, 0.9]) { const i = C.stepInfo(C.step(tf([1], [1, 2 * z, 1]), { until: 60 / z, points: 6000 }), { final: 1 }), r = Math.sqrt(1 - z * z); held(HAND, [`overshoot at damping ${z}, percent`, 100 * Math.exp((-Math.PI * z) / r), i.over, 0.01], [`   when it peaks`, Math.PI / r, i.peakAt, 0.5]); }
    const i = C.stepInfo(C.step(tf([1], [0.5, 1]), { until: 6, points: 3000 }), { final: 1 }); held(HAND, ["a lag of half a second, a tenth to nine tenths", 0.5 * Math.log(9), i.rise, 0.01], ["   within 2%", 0.5 * Math.log(50), i.settle, 0.01]);
  });
  it("gives the same numbers as SciPy", () => {
    const g = tf([3, 6], [1, 4, 9, 10]), s = C.step(g, { until: 3, points: 6 }), at = (t: number) => s.y[s.t.findIndex((x) => Math.abs(x - t) < 1e-9)], h = C.at(g, 2), z = C.sampled(g, 0.1), b = C.sampled(g, 0.1, "tustin");
    held(SCIPY, ["3(s+2)/(s³+4s²+9s+10), step at 0.5 s", 0.250260666123, at(0.5), 1e-8], ["   at 1.5 s", 0.723091871588, at(1.5), 1e-8], ["   at 3 s", 0.57549094533, at(3), 1e-8], ["   size at 2 rad/s", 0.727606875108999, Math.hypot(...h), 1e-10], ["   degrees there", -75.96375653207352, Math.atan2(h[1], h[0]) * DEG, 1e-10]);
    [0.0139904196258, 0.00163255126821, -0.0107146786569].forEach((v, i) => held(SCIPY, [`   held for 0.1 s, top ${i}`, v, z.num[z.num.length - 3 + i], 1e-7])); [-2.59233257667, 2.27083310977, -0.670320046036].forEach((v, i) => held(SCIPY, [`   held, bottom ${i + 1}`, v, z.den[i + 1] / z.den[0], 1e-7])); [0.00674157303371, 0.00796731358529, -0.00429009193054, -0.00551583248212].forEach((v, i) => held(SCIPY, [`   Tustin, top ${i}`, v, b.num[i] / b.den[0], 1e-7]));
  });
  it("samples and delays exactly", () => {
    const s = C.sampled(tf([1], [1, 1]), 0.1), d = C.sampled(tf([1], [1, 0, 0]), 0.1), r = C.closedStep(tf([1], [1, 0], { delay: 1 }), { until: 4, points: 800 }); held(HAND, ["a lag held 0.1 s, its root", Math.exp(-0.1), -s.den[1] / s.den[0], 1e-9], ["1/s² held 0.1 s, top", 0.005, d.num[d.num.length - 1] / d.den[0], 1e-7]);
    const y = (t: number) => { const x = t - 1; return x <= 0 ? 0 : x <= 1 ? x : x <= 2 ? x - (x - 1) ** 2 / 2 : x - (x - 1) ** 2 / 2 + (x - 2) ** 3 / 6; }; expect(Math.max(...r.t.map((t, i) => Math.abs(r.y[i] - y(t))))).toBeLessThan(1e-5);
    const g = tf([2, 3], [1, 5, 4]), back = C.toTf(C.toSs(g)); back.den.forEach((v, i) => expect(v / back.den[0]).toBeCloseTo(g.den[i], 9)); held(HAND, ["e to a matrix that turns: cosine of 1", Math.cos(1), C.expm([[0, 1], [-1, 0]])[0][0], 1e-10]);
  });
});

describe("margins, locus and rules for gains", () => {
  const g = tf([1], times([1, 1, 0], [1, 5]));
  it("gets the margins of a textbook loop", () => {
    for (const K of [10, 100]) { const m = C.margins(tf([K], g.den)), w = zero((x) => x * Math.hypot(x, 1) * Math.hypot(x, 5) - K, 0, 50), spare = 180 - 90 - (Math.atan(w) + Math.atan(w / 5)) * DEG; held(HAND, [`${K}/(s(s+1)(s+5)), gain to spare`, 30 / K, m.gain, 1e-6], ["   speed it would hum at", Math.sqrt(5), m.gainAt, 1e-6], ["   degrees to spare", spare, m.phase, 1e-6], ["   where the gain passes one", w, m.phaseAt, 1e-6]); expect(m.stable).toBe(K === 10); }
    const b = C.bode(tf([10], g.den), { from: 1, to: 10, each: 1 }); held(HAND, ["Bode, decibels at 1 rad/s", 20 * Math.log10(10 / Math.SQRT2 / Math.sqrt(26)), b.db[0], 1e-6], ["   degrees", -90 - 45 - Math.atan(0.2) * DEG, b.deg[0], 1e-6]);
  });
  it("tunes by Ziegler and Nichols", () => {
    const h = C.hums(g), z = C.ziegler(h.ku, h.tu); held(OGATA, ["gain that hums", 30, h.ku, 1e-6], ["seconds a hum", 2.8099, h.tu, 0.01], ["Kp", 18, z.PID.kp, 1e-6], ["Ti", 1.405, z.PID.kp / z.PID.ki!, 0.02], ["Td", 0.35124, z.PID.kd! / z.PID.kp, 0.02], ["overshoot, percent", 62, C.stepInfo(C.closedStep(C.series(C.pid(z.PID), g), { until: 20, points: 4000 }), { final: 1 }).over, 1]);
    const by = C.ziegler(10, 2), st = C.zieglerStep({ gain: 2, tau: 3, delay: 0.5, off: 0 }), a = 3 / (2 * 0.5); held(ZN, ["P", 5, by.P.kp, 1e-9], ["PI, kp", 4.5, by.PI.kp, 1e-9], ["PI, Ti", 2 / 1.2, by.PI.kp / by.PI.ki!, 1e-9], ["from a step, P", a, st.P.kp, 1e-9], ["   PI, kp", 0.9 * a, st.PI.kp, 1e-9], ["   PI, Ti", 0.5 / 0.3, st.PI.kp / st.PI.ki!, 1e-9], ["   PID, kp", 1.2 * a, st.PID.kp, 1e-9], ["   PID, Ti", 1, st.PID.kp / st.PID.ki!, 1e-9], ["   PID, Td", 0.25, st.PID.kd! / st.PID.kp, 1e-9]);
  });
  it("tunes by Skogestad", () => { const m: C.Fit = { gain: 2.5, tau: 1.2, delay: 0.3, off: 0 }, k = C.skogestad(m), x = C.margins(C.series(C.pid(k), tf([2.5], [1.2, 1], { delay: 0.3 }))); held("Skogestad, 2003", ["kp", 1.2 / 2.5 / 0.6, k.kp, 1e-9], ["degrees it promises", 61.4, x.phase, 0.2], ["gain it promises", 3.14, x.gain, 0.1]); });
  it("draws a root locus", () => { const l = timed("root locus", () => C.locus(tf([1], times([1, 1, 0], [1, 2])))), p = l.parts.find((x) => x.at > -1 && x.at < 0)!; held(`${OGATA}, exact`, ["K/(s(s+1)(s+2)), where two branches part", -1 + 1 / Math.sqrt(3), p.at, 1e-4], ["   at a gain of", 2 / 3 / Math.sqrt(3), p.k, 1e-4], ["   where they cross into humming, rad/s", Math.SQRT2, l.crosses[0].w, 1e-4], ["   at a gain of", 6, l.crosses[0].k, 1e-4]); });
  it("counts a wait against the loop", () => {
    const m = C.margins(tf([1], [1, 0], { delay: 1 })); held(HAND, ["e^-s/s, gain to spare", Math.PI / 2, m.gain, 1e-6], ["   degrees", 90 - DEG, m.phase, 1e-6], ["   seconds more it could wait", Math.PI / 2 - 1, m.delay, 1e-6]); expect(C.calms(tf([1.56], [1, 0], { delay: 1 }))).toBe(true); expect(C.calms(tf([1.58], [1, 0], { delay: 1 }))).toBe(false);
    for (const [T, L] of [[1, 0.1], [1, 1], [5, 2]]) { const w = zero((x) => x * L + Math.atan(x * T) - Math.PI, 0, Math.PI / L); held(HAND, [`lag ${T} s, wait ${L} s, gain that hums`, Math.hypot(1, w * T), C.margins(tf([1], [T, 1], { delay: L })).gain, 1e-6]); }
  });
  it("says rightly whether a loop calms down, whatever the loop", () => {
    const { rnd } = dice(11); let wrong = 0, near = 0; const n = 200; timed("margins of a loop with a wait", () => { for (let k = 0; k < n; k++) { const ps: C.Cx[] = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => [rnd() < 0.15 ? 0.3 * rnd() : rnd() < 0.2 ? 0 : -(10 ** (rnd() * 1.5 - 0.5)), 0]), g2 = tf([10 ** (rnd() * 2 - 1)], C.fromRoots(ps), { delay: 10 ** (rnd() * 1.6 - 1.3) }), m = C.margins(g2); if (C.stable(C.closed(C.sampled(g2, g2.delay! / 24))) !== m.stable) { if (Math.min(Math.abs(Math.log(m.gain)), Math.abs(m.phase) / 57) < 0.05) near++; else wrong++; } } }, n); table.push({ source: "200 random loops with a wait", check: "calm or not, against the same loop finely sampled", wrong, "too close to call": near }); expect(wrong).toBe(0);
  });
});

describe("a model from a recording", () => {
  const mean = (a: number[]) => a.reduce((s, v) => s + v / a.length, 0), record = (g: C.Tf, until: number, dirt: number, seed = 1) => { const { rnd } = dice(seed), noise = () => (rnd() + rnd() + rnd() + rnd() - 2) * Math.sqrt(3), s = C.step(g, { until, points: 200 }); return { t: s.t, y: s.y.map((v) => 20 + 2 * v + noise() * dirt * 2 * C.settlesAt({ ...g, delay: 0 })) }; };
  const twenty = (g: C.Tf, until: number) => Array.from({ length: 20 }, (_, k) => { const r = record(g, until, 0.02, k + 1), f = C.fitStep(r.t, r.y, { by: 2 }); expect(f.off, "closer to the readings than the noise in them").toBeLessThan(0.0225); return f; });
  it("finds a lag and its wait, clean and noisy", () => { const g = tf([2.5], [1.2, 1], { delay: 0.3 }), r = record(g, 8, 0), f = timed("fitting a recording", () => C.fitStep(r.t, r.y, { by: 2 })), many = twenty(g, 8); held("the model it was recorded from", ["gain", 2.5, f.gain, 1e-4], ["lag, s", 1.2, f.tau, 1e-4], ["wait, s", 0.3, f.delay, 1e-4], ["gain, average of 20 with 2% noise", 2.5, mean(many.map((x) => x.gain)), 1], ["   lag", 1.2, mean(many.map((x) => x.tau)), 1.5], ["   wait", 0.3, mean(many.map((x) => x.delay)), 3]); expect(many.every((x) => x.w === undefined)).toBe(true); });
  it("finds a ringing one", () => { const g = tf([54], [1, 3, 36], { delay: 0.05 }), r = record(g, 6, 0), f = C.fitStep(r.t, r.y, { by: 2 }), many = twenty(g, 6); held("the model it was recorded from", ["ringing, rad/s", 6, f.w!, 1e-4], ["   damping", 0.25, f.zeta!, 1e-4], ["ringing, average of 20 with 2% noise", 6, mean(many.map((x) => x.w!)), 0.5], ["   damping", 0.25, mean(many.map((x) => x.zeta!)), 1.5], ["   gain", 1.5, mean(many.map((x) => x.gain)), 1]); });
});

describe("a joint", () => {
  it("moves as the pen-and-paper answers say", () => {
    const J = 0.002, kp = 9, kd = 0.2, z = kd / 2 / Math.sqrt(kp * J), i = C.stepInfo(C.move({ inertia: J, stall: 1e6, top: 1e6, driver: "torque", kp, kd, rate: 1e5 }, { by: 0.01, until: 0.3 }), { goal: 0.01, final: 0.01 }); held(HAND, ["overshoot of a small move, percent", 100 * Math.exp((-Math.PI * z) / Math.sqrt(1 - z * z)), i.over, 1]);
    const m = C.move({ inertia: 0.01, stall: 2, top: 20, kp: 1e6, kd: 0, rate: 1000 }, { by: 1e3, until: 0.1 }), t = m.t[50], tau = (0.01 * 20) / 2; held(HAND, ["flat out, radians after 50 ms", 20 * (t - tau * (1 - Math.exp(-t / tau))), m.y[50], 0.01]);
  });
  it("hums at the very gain its margin says", () => {
    for (const [name, j] of Object.entries({ "200 sums a second": { inertia: 0.002, stall: 1e12, top: 1e12, driver: "torque", kp: 9, kd: 0.2, rate: 200 }, "100 a second, 5 ms late": { inertia: 0.01, stall: 1e12, top: 1e12, kp: 9, kd: 0.6, rate: 100, delay: 0.005 }, "a speed loop, 10 ms late": { inertia: 0.004, stall: 2e12, top: 4e12, mode: "speed", kp: 0, kd: 0.05, rate: 50, delay: 0.01 } } as Record<string, C.Joint>)) {
      const m = C.margins(C.openLoop(j)), play = (k: number) => C.move({ ...j, kp: j.kp * k, kd: j.kd * k }, { by: 1e-3, until: 1800 / j.rate }), grows = (k: number) => { const { y } = play(k), s = (a: number, b: number) => { const p = y.slice(Math.floor(a * y.length), Math.floor(b * y.length)); return Math.max(...p) - Math.min(...p); }; return s(0.3, 0.4) > s(0.15, 0.25); };
      expect(grows(m.gain * 1.002), `${name}, just over`).toBe(true); expect(grows(m.gain * 0.998), `${name}, just under`).toBe(false); held("the same joint, played out", [`${name}: hertz it hums at`, m.gainAt / 2 / Math.PI, C.humOf(play(m.gain))!.hz, 0.5]); }
  });
  it("hunts when ki meets rubbing, and only then", () => { const j: C.Joint = { inertia: 0.02, stall: 2.4, top: 15.7, kp: 4, ki: 10, kd: 0.3, rate: 200, rub: 0.4 }, l = C.loopOf(j, { quick: true }); expect(l.hum).toBeDefined(); expect(l.margins.stable).toBe(true); expect(C.loopOf({ ...j, ki: 0 }, { quick: true }).hum).toBeUndefined(); expect(C.loopOf({ ...j, rub: 0 }, { quick: true }).hum).toBeUndefined(); });
  it("picks calm gains for any machine", () => {
    const { rnd, span } = dice(3); let low = 180, over = 0, ms = 0, humming = 0; const n = 160; for (let k = 0; k < n; k++) { const mode = k % 2 ? ("speed" as const) : ("angle" as const), stall = span(0.05, 50), top = span(3, 200), rate = span(50, 2000), j = { inertia: (stall / top) * span(0.005, 0.5), stall, top, rate, delay: rnd() < 0.5 ? 0 : (rnd() * 3) / rate, mode, driver: rnd() < 0.5 ? ("volts" as const) : ("torque" as const) }, at = performance.now(), l = C.loopOf({ ...j, ...C.tune(j, { hold: rnd() < 0.3 }) }, { quick: true, by: mode === "speed" ? top * 0.3 : 0.12 }); ms += performance.now() - at; expect(l.margins.stable, JSON.stringify(j)).toBe(true); low = Math.min(low, Math.abs(l.margins.phase)); over = Math.max(over, l.step.over); if (l.hum && l.hum.size > (mode === "speed" ? 0.006 * top : 0.0087)) humming++; }
    table.push({ source: `${n} random machines, tuned`, check: "least degrees to spare, most overshoot", low, over, humming, ms: ms / n }); expect(low).toBeGreaterThan(45); expect(over).toBeLessThan(25); expect(humming).toBe(0);
  });
  it("judges a drive as the Bench describes it, and mends one that hums", () => {
    const servo = { name: "arm", link: 1, mode: "angle" as const, kp: 9.1, kd: 0.2, max: 1, top: 10, rest: 0 }, good = timed("one joint, with its fixes", () => C.loopOfDrive(servo, 0.002)); expect(good.margins.stable).toBe(true); const slow = C.loopOfDrive(servo, 0.002, { rate: 50 }), bad = slow.findings.filter((f) => !f.ok); expect(slow.margins.stable).toBe(false); expect(bad.length).toBeGreaterThan(0); expect(bad[0].fixes?.length).toBeGreaterThan(0); table.push({ source: "a servo at 50 sums a second", check: bad[0].id, says: bad[0].says, fix: bad[0].fixes![0].says });
    const fixed = C.loopOfDrive(servo, 0.002, { rate: 50, ...(bad[0].fixes![0].change as Partial<C.Joint>) }); expect(fixed.margins.stable, JSON.stringify(bad[0].fixes![0].change)).toBe(true); expect(slow.slowest).toBeGreaterThan(50); expect(C.loopOfDrive(servo, 0.002, { rate: slow.slowest * 1.02 }).margins.stable).toBe(true); expect(C.loopOfDrive(servo, 0.002, { rate: slow.slowest * 0.98 }).margins.stable).toBe(false);
  });
  it("adds up what each joint of a machine carries", () => {
    const [r, l, w] = C.jointsOf(rig); held(HAND, ["rod and weight, kg·m²", 0.006 + 0.009 + 0.001, r.inertia, 1e-9], ["   what holds it up, N·m", 9.81 * (0.2 * 0.15 + 0.1 * 0.3), r.load, 1e-9], ["the lift, kg", 0.5, l.inertia, 1e-9], ["   N", 4.905, l.load, 1e-9], ["the wheel with half the machine on it", 1e-4 + (1.85 / 2) * 0.05 ** 2, w.inertia, 1e-9]); const f = C.loopsOf(rig); expect(f.length).toBeGreaterThan(0); expect(new Set(f.map((x) => x.id)).size).toBe(f.length); for (const x of f) expect(x.says).not.toMatch(/NaN|undefined|Infinity|!/);
  });
});

describe("the rare ones", () => {
  it("follows a delayed loop with a part far faster than the delay", () => {
    for (const [den, delay] of [[[0.0001, 1, 0], 0.1], [[0.001, 1, 0], 0.05], [[1e-9, 1, 0], 0.1]] as [number[], number][]) { const r = C.closedStep(tf([1], den, { delay }), { until: 20 }); expect(r.y.every(Number.isFinite)).toBe(true); expect(r.y[r.y.length - 1]).toBeCloseTo(1, 4);
      // With the fast part gone it's 1/s and a wait: 1 - (t - wait) and so on, a wait at a time. Three waits in, by hand.
      const at = (t: number) => { let v = 0, f = 1; for (let k = 1; t - k * delay > 0; k++) { f *= k; v -= (-1) ** k * (t - k * delay) ** k / f; } return v; }, k = r.t.findIndex((t) => t > 2.9 * delay); expect(Math.abs(r.y[k] - at(r.t[k]))).toBeLessThan(2 * den[0] + 1e-6); } });
  it("takes a wait too short to see for what it is", () => { const r = C.closedStep(tf([1], [1, 1, 0], { delay: 1e-9 }), { until: 10, points: 1000 }), q = C.step(C.closed(tf([1], [1, 1, 0])), { until: 10, points: 1000 }); for (let i = 0; i <= 1000; i += 50) expect(r.y[i]).toBeCloseTo(q.y[i], 7); });
  it("finds where the gain passes one on a peak a ten-thousandth wide", () => { const m = C.margins(tf([8], C.times([0.001, 1], [1, 0.04, 1e4]))); expect(m.phase).toBeGreaterThan(23.5); expect(m.phase).toBeLessThan(25.5); expect(m.phaseAt).toBeCloseTo(100.034, 2); expect(Number.isFinite(m.delay)).toBe(true); });
  it("catches the top of a swing that hardly dies", () => { for (const z of [0.001, 0.01, 0.1]) expect(C.stepInfo(C.step(tf([1], [1, 2 * z, 1])), { final: 1 }).over).toBeCloseTo(100 * Math.exp((-Math.PI * z) / Math.sqrt(1 - z * z)), 1); });
  it("doesn't measure overshoot from nothing", () => { const m = C.METHODS.find((x) => x.id === "step")!, f = m.run({ num: "1 0", den: "1 1" } as never)[0]; expect(f.says).toMatch(/dies away to nothing/); });
});

describe("the methods table", () => {
  it("has one plain row for each job", () => { expect(new Set(C.METHODS.map((m) => m.id)).size).toBe(C.METHODS.length); for (const m of C.METHODS) { for (const s of [m.name, m.tells, m.cannot]) { expect(s.length).toBeGreaterThan(5); expect(s).not.toMatch(/!|NaN|undefined/); } expect(Object.keys(m.needs).length).toBeGreaterThan(0); for (const k of Object.keys(m.usual)) expect(k in m.needs || k in m.may, `${m.id}: ${k}`).toBe(true); } });
  for (const m of C.METHODS) it(`"${m.name}" runs on its own example`, () => { const f = timed(`method: ${m.id}`, () => m.run(m.usual, m.id === "joints" ? rig : undefined)); expect(f.length).toBeGreaterThan(0); for (const x of f) { expect(Number.isFinite(x.value) && Number.isFinite(x.limit), x.id).toBe(true); expect(x.says).not.toMatch(/NaN|undefined|Infinity/); expect(x.ok).toBe(x.margin >= 1); } });
  it("says what's wrong with a bad question", () => { const run = (id: string, i: Record<string, unknown>) => () => C.METHODS.find((m) => m.id === id)!.run(i as never); expect(run("joint", { inertia: 0, stall: 1, top: 1, kp: 1, kd: 1 })).toThrow(/more than nought/); expect(run("joint", { inertia: "heavy", stall: 1, top: 1, kp: 1, kd: 1 })).toThrow(/has to be a number/); });
});
