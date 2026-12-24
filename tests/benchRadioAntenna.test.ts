// Antennas from words to a design: textbook answers from the engine the page really uses, tuning that lands, a person's own shape treated like any other, and charts that agree with the numbers beside them.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { danger } from "../src/bench/design";
import { transmit } from "../src/bench/radio/chain";
import { radioPicture } from "../src/bench/radio/draw";
import { madeOf, ownShape, radioKnobs, turnRadio, type AntennaPlan, type TransmitterPlan } from "../src/bench/radio/plan";
import { fitted, reportOf, transmitterReport, type AntennaReport, type Report } from "../src/bench/radio/report";
import { make, readShape } from "../src/bench/radio/shape";
import { all, glance } from "../src/bench/radio/solve";
import { STARTS } from "../src/bench/radio/starts";
import { backDb, timeSay } from "../src/bench/radio/sums";
import { sendOver, sweep, sweepable } from "../src/bench/radio/whatif";
import { heardRadio, saidRadio } from "../src/bench/radio/words";
import { Engine } from "../src/bench/sim/engine";
import { decodeRadio, encodeRadio, sameRadio, sanitizeRadio } from "../src/bench/studio/keep";
import { betterRadio, changeRadio, designRadio, drain, fitRadio, radioFiles, settleRadio, type RadioEvent } from "../src/bench/studio/radios";

let e: Engine; beforeAll(async () => { e = await Engine.load(readFileSync(new URL("../src/bench/sim/engine.wasm", import.meta.url))); });
const mind = { name: "nobody", ask: async (): Promise<Record<string, unknown>> => { throw new Error("no model"); } }, b = () => ({ mind, e }), start = (id: string) => STARTS.find((s) => s.id === id)!;
const design = async (ask: string) => { const seen: RadioEvent[] = [], plan = await drain(designRadio(b(), ask), (x) => seen.push(x)); return { plan: plan!, seen, report: (seen.findLast((x) => x.kind === "done") as { report: Report } | undefined)?.report as Report }; };
const num = (r: Report, id: string) => r.ms.find((m) => m.id === id)!.value;

describe("the textbook", () => {
  it("gives a thin half-wave dipole 73 ohms and 2.15 dBi", () => {
    /* The induced-EMF answer, 73.1 + j42.5 ohms and 2.15 dBi, is for a wire with no thickness and no loss. Real thickness adds a few ohms, less and less as it thins, in step with one over the log of its slimness. So it's followed down and carried on to nothing. */
    const wave = 299792.458 / 100, at = (slim: number) => { const g = glance(e, make({ about: "", ohms: 73, sizes: [], wires: [{ id: "a", name: "Arm", points: [[0, 0, `-${wave * 0.25}`], [0, 0, `${wave * 0.25}`]], thick: wave / slim, metal: "perfect" }], feeds: [{ on: "a", at: 0.5 }] } as never, 100e6), [100e6], { fine: 3, far: true }); return { z: g.zs[0], gain: g.seen!.gain, w: 1 / (2 * Math.log(slim)) }; }, l = [2e4, 2e6, 2e9, 2e13].map(at), [a, b] = l.slice(-2), none = (k: 0 | 1) => b.z[k] - ((a.z[k] - b.z[k]) / (a.w - b.w)) * b.w;
    for (let i = 1; i < l.length; i++) expect(l[i].z[0]).toBeLessThan(l[i - 1].z[0]); expect(Math.abs(none(0) - 73.1)).toBeLessThan(1); expect(Math.abs(none(1) - 42.5)).toBeLessThan(2); expect(b.gain).toBeCloseTo(2.15, 1);
  });
  it("works out every starting shape at a frequency it's for", () => { for (const s of STARTS.filter((x) => x.traits.made === "wire")) { const hz = Math.min(s.to, Math.max(s.from, 433e6)), g = glance(e, make(s.shape, hz), [hz], { fine: 0.6, far: true }); expect(g.zs[0].every(Number.isFinite), s.id).toBe(true); expect(g.zs[0][0], s.id).toBeGreaterThan(0); expect(g.seen!.good, s.id).toBeGreaterThan(0); expect(g.seen!.good, s.id).toBeLessThan(1.02); } });
});

describe("reading what somebody asks for", () => {
  it("tells an antenna from a transmitter from neither", () => {
    for (const w of ["an antenna for my LoRa node", "a 3 element yagi for 433 MHz", "a rubber duck aerial for a scanner"]) expect(saidRadio(w)?.radio, w).toBe("antenna"); for (const w of ["a LoRa transmitter for a greenhouse", "an FM transmitter for my shop"]) expect(saidRadio(w)?.radio, w).toBe("transmitter"); for (const w of ["a flask that keeps tea hot", "a robot duck", "a walkie-talkie", "a chip that adds numbers"]) expect(saidRadio(w), w).toBeNull();
  });
  it("hears sizes, distances and how long it has to last", () => {
    expect(heardRadio("a 3 element antenna for 433 MHz")).toMatchObject({ rods: 3 }); expect(heardRadio("a three element yagi for 2 m").rods).toBe(3); expect(heardRadio("a short whip for the van on 433 MHz").start?.id).not.toBe("whip");
    expect(heardRadio("a LoRa transmitter that sends greenhouse temperature 2 km across fields and runs a year on batteries")).toMatchObject({ far: 2000, place: "ground", lasts: 8766 }); expect(heardRadio("a sensor heard 500 m away through trees")).toMatchObject({ far: 500, place: "town" });
    for (const [w, h] of [["lasts 6 months", 4383], ["runs for at least two years on a coin cell", 17532], ["ten days on two AA batteries", 240], ["batteries for years", 17532]] as const) expect(heardRadio(`a transmitter that ${w}`).lasts, w).toBeCloseTo(h, 0); for (const w of ["sends every hour", "sends once a day", "an antenna 2 m long"]) expect(heardRadio(w).lasts, w).toBeUndefined(); expect(heardRadio("an antenna 40 cm long").far).toBeUndefined();
  });
  it("won't make a jammer, whatever it's called", () => { for (const w of ["a jammer", "make me a jammer", "a drone jammer", "433 MHz jammer", "a jammer for GPS signals"]) expect(danger(w), w).toMatch(/against the law/); for (const w of ["a door jammer", "a jam jar opener", "a strawberry jam label"]) expect(danger(w), w).toBeUndefined(); });
  it("says times the way people do", () => { expect([8766, 17532, 240, 5, 0.5, 0.01].map(timeSay)).toEqual(["1 year", "2 years", "10 days", "5 hours", "30 minutes", "36 seconds"]); });
});

describe("designing one", () => {
  it("tunes a beam with the rods that were asked for", async () => {
    const { plan, report } = await design("a 3 element antenna for 433 MHz to reach a far gate"), p = plan as AntennaPlan; expect(p.ant.start).toBe("yagi"); expect(madeOf(p.ant).wires.filter((w) => w.id !== "boom").length).toBe(3); expect(num(report, "gain")).toBeGreaterThan(6.5); expect(num(report, "gain")).toBeLessThan(9); expect(num(report, "swr")).toBeLessThan(1.9); expect(report.checks.some((c) => c.state === "stop")).toBe(false); expect(p.name).not.toBe("");
    const back = decodeRadio(encodeRadio(p))!; expect(sameRadio(back, p)).toBe(true); expect(sanitizeRadio({ ...p, ant: { ...p.ant, hz: "lots" } })?.radio === "antenna" ? Number.isFinite((sanitizeRadio({ ...p, ant: { ...p.ant, hz: "lots" } }) as AntennaPlan).ant.hz) : true).toBe(true); expect(sanitizeRadio({ radio: "toaster" })).toBeNull();
    const { plan: q, r } = await (async () => { const seen: RadioEvent[] = [], plan = await drain(changeRadio(b(), p, "tune it to 868 MHz"), (x) => seen.push(x)); return { plan: plan as AntennaPlan, r: (seen.findLast((x) => x.kind === "done") as { report: Report }).report }; })(); expect(q.ant.hz / 1e6).toBeGreaterThan(860); expect(num(r, "size")).toBeLessThan(num(report, "size") * 0.6); expect(num(r, "swr")).toBeLessThan(1.9);
    const f = radioFiles(p, report, "https://example.test"); expect(Object.keys(f)).toEqual(expect.arrayContaining(["README.md", "pattern.csv"])); expect(Object.keys(f).some((x) => x.endsWith(".nec"))).toBe(true); expect(radioPicture(report, p.look)).toMatchObject({ w: 720, h: 510 });
  }, 120000);
  it("treats a shape of somebody's own like any other", async () => {
    const mine = ownShape({ about: "Two bent arms", ohms: 50, sizes: [{ id: "arm", name: "Each arm", is: "0.24*wave" }, { id: "bend", name: "Bend", is: 20, unit: "°", low: 0, high: 60 }], wires: [{ id: "l", name: "Left", points: [[0, 0, 0], ["-arm*cos(bend)", 0, "-arm*sin(bend)"]], thick: 2 }, { id: "r", name: "Right", points: [[0, 0, 0], ["arm*cos(bend)", 0, "-arm*sin(bend)"]], thick: 2 }], feeds: [{ on: "l", at: 0 }] }, 146e6), seen: RadioEvent[] = [], p = (await drain(designRadio(b(), "an antenna for 146 MHz", { shape: mine }), (x) => seen.push(x))) as AntennaPlan, r = (seen.findLast((x) => x.kind === "done") as { report: Report }).report; expect(p.ant.shape).toBeTruthy(); expect(num(r, "swr")).toBeLessThan(2); expect(num(r, "gain")).toBeGreaterThan(1); expect(num(r, "gain")).toBeLessThan(2.6);
    expect(readShape("no")).toBeNull(); for (const bad of [{ sizes: [{ id: "wave", is: 3 }], wires: [] }, { sizes: [], wires: [{ id: "a", points: [[0, 0, "process.exit()"], [0, 0, 1]], thick: 1 }], feeds: [{ on: "a", at: 0.5 }] }]) expect(() => { const s = ownShape(bad, 1e8); make(s, 1e8); }).toThrow();
  }, 90000);
  it("makes a transmitter that gets there, keeps the law and lasts as long as it was told to", async () => {
    const { plan, report } = await design("a LoRa transmitter that sends greenhouse temperature 2 km across fields and runs a year on batteries"), t = (plan as TransmitterPlan).tx; expect(t).toMatchObject({ far: 2000, place: "ground", mod: "lora", last: 365 }); expect(num(report, "life")).toBeGreaterThan(8760 * 0.99); expect(num(report, "reach")).toBeGreaterThanOrEqual(2000); expect(report.checks.filter((c) => c.state === "stop" || c.state === "warn").map((c) => c.id)).toEqual([]); expect(plan.locked).toEqual(expect.arrayContaining(["far", "last"])); expect(plan.log.some((l) => l.what === "Time spent sending")).toBe(true);
    /* Told to send all the time, it can't last, and says so. */ const hot = transmitterReport(e, { ...(plan as TransmitterPlan), tx: { ...t, busy: 1 } }); expect(hot.checks.find((c) => c.id === "life")).toMatchObject({ state: "warn" }); const l = await drain(fitRadio(b(), { ...plan, tx: { ...t, busy: 1 } } as TransmitterPlan)); expect(l.length).toBeGreaterThan(0);
  }, 60000);
  it("finds others with more of something, by trying them", async () => { const { plan } = await design("a dipole for 433 MHz"), r = all(reportOf(e, plan)), l = await drain(betterRadio(b(), plan, "gain", "more")); for (const x of l) expect(x.gain, x.name).toBeGreaterThan(0); expect(num(r, "gain")).toBeGreaterThan(1.5); }, 90000);
});

describe("what a change does", () => {
  it("keeps a size's range where it was while it's turned", async () => { const { plan } = await design("a 3 element yagi for 433 MHz"), at = (p: AntennaPlan) => { const k = radioKnobs(p).find((x) => x.key === "thick")! as { min: number; max: number }; return [k.min, k.max]; }, p = plan as AntennaPlan, was = at(p); expect(at(turnRadio(p, { thick: was[1] * 0.8 }) as AntennaPlan)).toEqual(was); }, 60000);
  it("leaves the other sizes alone, and the sweep says what turning it will do", async () => {
    const { plan, report } = await design("a 3 element antenna for 433 MHz"), p = plan as AntennaPlan, k = sweepable(p).find((x) => /behind/i.test(x.name) && !/gap/i.test(x.name))!, s = all(sweep(e, p, k.key)), gain = s.readings.findIndex((q) => q.id === "gain"), swr = s.readings.findIndex((q) => q.id === "swr"); expect(s.rows.length).toBeGreaterThan(8); const now = s.rows.find((r) => Number(r.v) === Number(s.now))!; expect(now.got[gain]).toBeCloseTo(num(report, "gain"), 1); expect(now.got[swr]).toBeCloseTo(num(report, "swr"), 1);
    const last = s.rows.at(-1)!, q = (await drain(settleRadio(b(), turnRadio(p, { [k.key]: last.v })))) as AntennaPlan, others = (x: AntennaPlan) => madeOf(x.ant).env; for (const z of Object.keys(others(p)).filter((z) => z !== k.key)) expect(others(q)[z], z).toBeCloseTo(others(p)[z], 2); const r = all(reportOf(e, q)); if (!(r as AntennaReport).fits.length) expect(num(r, "gain")).toBeCloseTo(last.got[gain]!, 1);
  }, 90000);
  it("draws what the numbers say, matching parts and all", async () => {
    const { plan } = await design("a 3 element antenna for 433 MHz"), p = plan as AntennaPlan, fed = radioKnobs(p).find((k) => /fed rod/i.test(k.name))!, r = all(reportOf(e, turnRadio(p, { [fed.key]: Number(fed.now) * 1.5 }))) as AntennaReport; expect(r.fits.length).toBeGreaterThan(0); const f = fitted(r).seen; expect(f.gain).toBeCloseTo(num(r, "gain"), 2); expect(Math.max(...f.ball.dbi)).toBeCloseTo(num(r, "gain"), 1); expect(f.good * 100).toBeCloseTo(num(r, "good"), 0); expect(f.good + f.lost.metal + f.lost.parts + f.lost.rest).toBeCloseTo(1, 2); expect(backDb(f.z, f.ohms)).toBeLessThan(-9); expect(f.band ? (f.band[1] - f.band[0]) / 1e6 : 0).toBeCloseTo(num(r, "band"), 1); expect(fitted(r)).toBe(fitted(r)); expect(r.seen.gain).toBeGreaterThan(f.gain);
  }, 90000);
  it("sweeps a transmitter's settings, and loses a message sent too far", async () => {
    const { plan } = await design("a LoRa transmitter heard 2 km away over open ground"), p = plan as TransmitterPlan, s = all(sweep(e, p, "dbm")), reach = s.readings.findIndex((q) => q.id === "reach"), got = s.rows.map((r) => r.got[reach]!); expect(got.at(-1)!).toBeGreaterThan(got[0] * 3); expect(s.rows.at(-1)!.bad ?? s.rows.at(-2)!.bad).toBeTruthy(); for (const k of sweepable(p)) expect(all(sweep(e, p, k.key, 3)).rows.length, k.key).toBeGreaterThan(1);
    const t = transmit(e, p.tx), near = sendOver(e, t, 100, "ground"), off = sendOver(e, t, 9000, "town"); expect(near.wrong).toBe(0); expect(near.spare).toBeGreaterThan(10); expect(off.spare).toBeLessThan(0); expect(off.wrong! / off.of!).toBeGreaterThan(0.05); expect(sendOver(e, t, 200000, "ground").hidden, "behind the horizon").toBeLessThan(11000);
  }, 60000);
});
