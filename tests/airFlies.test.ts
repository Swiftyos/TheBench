// The sums that say how an aircraft behaves, against aircraft whose answers are published.
import { beforeAll, describe, expect, it } from "vitest";
import { airOf, flights, modesOf, swayOf, type Flyer } from "../src/bench/air/flies";
import type { Surface } from "../src/bench/machine/families/wings";
import type { Engine } from "../src/bench/sim/engine";
import { tools } from "./machineKit";

let e: Engine; beforeAll(async () => { ({ e } = await tools()); });
const near = (v: number, want: number, off: number, what: string) => { expect(v / want, `${what}: ${v.toPrecision(4)}, and it's published as ${want}`).toBeGreaterThan(1 - off); expect(v / want, `${what}: ${v.toPrecision(4)}, and it's published as ${want}`).toBeLessThan(1 + off); };

describe("modes of motion", () => {
  // Etkin and Reid, Dynamics of Flight, 3rd edition, chapter 6: a Boeing 747 at 40,000 ft and Mach 0.8, feet and seconds.
  const long = [[-0.006868, 0.01395, 0, -32.2], [-0.09055, -0.3151, 773.98, 0], [0.0001187, -0.001026, -0.4285, 0], [0, 0, 1, 0]], side = [[-0.0558, 0, -774, 32.2], [-0.003865, -0.4342, 0.4136, 0], [0.001086, -0.006112, -0.1458, 0], [0, 1, 0, 0]];
  it("finds the five ways a 747 wobbles", () => { const m = modesOf(long, side); near(m.nod[0].root[0], -0.3719, 0.01, "quick nod"); near(Math.abs(m.nod[0].root[1]), 0.8875, 0.01, "its swing"); near(m.swoop[0].root[0], -0.003289, 0.03, "slow swoop"); near(Math.abs(m.swoop[0].root[1]), 0.06723, 0.01, "its swing"); near(m.wag!.root[0], -0.033, 0.03, "tail wag"); near(Math.abs(m.wag!.root[1]), 0.9465, 0.01, "its swing"); near(m.roll.root[0], -0.5625, 0.01, "roll"); near(m.spiral.root[0], -0.0073, 0.03, "spiral"); });
});
describe("a Navion, which nothing here was fitted to", () => {
  // Outline off the three-view, answers from Nelson, Flight Stability and Automatic Control, Appendix B (Teper, NASA CR-96008). Its balance point is 29.5% back along the chord.
  const list: Surface[] = [
    { id: "wing", name: "Wing", lead: [640, 0, -350], span: 5090, chord: [2190, 1190], sweep: 260, rise: 670, twist: [2, -1], thick: 0.13, camber: 0.02, mat: "epp", flap: { from: 0.6, to: 0.97, share: 0.22, channel: 0, split: true, throw: 20, name: "Aileron" } },
    { id: "tail", name: "Tailplane", lead: [-4350, 0, 250], span: 2010, chord: [1230, 760], sweep: 170, twist: [-2, -2], thick: 0.1, mat: "epp", tail: true, flap: { from: 0.02, to: 1, share: 0.35, channel: 1, throw: 20, name: "Elevator" } },
    { id: "fin", name: "Fin", lead: [-4150, 0, 250], span: 1400, chord: [1350, 700], sweep: 600, fin: true, thick: 0.1, mat: "epp", flap: { from: 0, to: 1, share: 0.4, channel: 2, throw: 20, name: "Rudder" } }];
  const y: Flyer = { list, kg: 1247, com: [0, 0, 0], I: [1421, 4068, 4786, 0], v: 53.6, cd0: 0.035, pod: [7.2, 1.15, 1.35], full: 0.43 };
  it("has the published slopes", () => { const { S, c, b, d, clAlpha, steady } = airOf(e, y); expect(Math.abs(steady - 0.154), `balance margin ${steady.toFixed(3)} of the chord, published as 0.154`).toBeLessThan(0.08); near(S, 17.1, 0.03, "wing area"); near(clAlpha, 4.44, 0.2, "lift slope"); near(-d.alpha.m[1] / S / c, -0.683, 0.4, "righting in pitch"); near((d.q.m[1] * 2) / S / c / c, -9.96, 0.35, "damping in pitch"); near((d.p.m[0] * 2) / S / b / b, -0.41, 0.2, "damping in roll"); near(d.beta.m[2] / S / b, 0.071, 0.45, "righting in yaw"); near((d.r.m[2] * 2) / S / b / b, -0.125, 0.35, "damping in yaw"); near(Math.abs(d.pitch.m[1]) / S / c / ((20 * Math.PI) / 180), 0.923, 0.45, "elevator"); });
});
describe("a Cessna 172, from its outline alone", () => {
  // The outline is off the three-view in the handbook. The answers are Roskam's, Airplane Flight Dynamics, Appendix B, airplane A, measured in flight and in tunnels.
  const list: Surface[] = [
    { id: "wing", name: "Wing", lead: [406, 0, 900], span: 5500, chord: [1680, 1270], sweep: 90, rise: 166, twist: [1.5, -1.5], thick: 0.12, camber: 0.02, mat: "epp", flap: { from: 0.53, to: 0.96, share: 0.25, channel: 0, split: true, throw: 17, name: "Aileron" } },
    { id: "tail", name: "Tailplane", lead: [-4420, 0, 300], span: 1700, chord: [1180, 790], sweep: 200, twist: [-2, -2], thick: 0.09, mat: "epp", tail: true, flap: { from: 0.02, to: 1, share: 0.4, channel: 1, throw: 25, name: "Elevator" } },
    { id: "fin", name: "Fin", lead: [-4100, 0, 300], span: 1620, chord: [1500, 780], sweep: 900, fin: true, thick: 0.09, mat: "epp", flap: { from: 0, to: 1, share: 0.4, channel: 2, throw: 17, name: "Rudder" } }];
  const y: Flyer = { list, kg: 1202, com: [0, 0, 300], I: [1285, 1825, 2667, 0], v: 67, cd0: 0.031, pod: [7, 1.05, 1.25], full: 0.43 }; y.com = [0, 0, 0.3];
  it("has the published slopes", () => { const a = airOf(e, y), { S, c, b, d } = a; near(S, 16.2, 0.02, "wing area"); expect(Math.abs(a.steady - 0.173), `balance margin ${a.steady.toFixed(3)} of the chord, published as 0.173`).toBeLessThan(0.08); near(a.clAlpha, 5.143, 0.15, "lift slope"); near(-d.alpha.m[1] / S / c, -0.89, 0.35, "righting in pitch"); near((d.q.m[1] * 2) / S / c / c, -12.4, 0.3, "damping in pitch"); near((d.p.m[0] * 2) / S / b / b, -0.47, 0.15, "damping in roll"); near(d.beta.m[2] / S / b, 0.065, 0.4, "righting in yaw"); near((d.r.m[2] * 2) / S / b / b, -0.099, 0.3, "damping in yaw"); near(Math.abs(d.pitch.m[1]) / S / c / ((25 * Math.PI) / 180), 1.28, 0.3, "elevator"); near(Math.abs(d.roll.m[0]) / S / b / ((17 * Math.PI) / 180), 0.178, 0.35, "ailerons"); });
  it("passes its own checks, and stalls at the handbook's speed without flaps", () => { const { findings, air } = flights(e, y, { slow: 31 }); near(air.stall, 27.3, 0.12, "stall"); expect(findings.filter((f) => !f.ok).map((f) => f.says)).toEqual([]); });
  it("goes wrong when it's loaded too far back", () => { const { findings } = flights(e, { ...y, com: [-1.1, 0, 0.3] }); expect(findings.find((f) => f.id === "fly-balance")!.ok).toBe(false); expect(findings.find((f) => f.id === "fly-nod")!.ok).toBe(false); });
  it("agrees with the slow swoop Lanchester worked out in 1908, a bit longer because the tail resists nodding", () => { const { long } = swayOf({ ...y, cd0: 0.005 }, airOf(e, y)), m = modesOf(long, long); near((2 * Math.PI) / Math.abs(m.swoop[0].root[1]), (Math.SQRT2 * Math.PI * 67) / 9.81, 0.2, "seconds a swoop"); });
});
