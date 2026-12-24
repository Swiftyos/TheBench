// Rockets. Every sum is held to something published, or worked out a second way. Set OUT to a path to have the numbers written out.
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, test } from "vitest";
import { fits } from "../src/bench/lab/stack";
import { strength } from "../src/bench/lab/strength";
import { FAMILIES } from "../src/bench/machine";
import { RAIL } from "../src/bench/machine/brains/rocket";
import { settle, type Family } from "../src/bench/machine/family";
import { KEEP, LAUNCHER, airUp, best, carries, climb, designed, flightOf, orbitFrom, type Goal, type Row, type Vehicle } from "../src/bench/machine/families/launcher";
import { MOTORS, ROCKET, SHEAR, barrowman, burnt, choose, dragOf, flutter, fly, spent, thrustAt, type Hull, type Motor } from "../src/bench/machine/families/rocket";
import type { Machine } from "../src/bench/machine/model";
import { PLACES } from "../src/bench/machine/place";
import { Sim } from "../src/bench/machine/play";
import type { Engine } from "../src/bench/sim/engine";
import { study } from "../src/bench/studio/study";
import { make, tools } from "./machineKit";

const OUT = process.env.OUT, say = (...a: unknown[]) => { if (OUT) appendFileSync(OUT, a.join(" ") + "\n"); };
/** What somebody published, what we get, and how many per cent apart they may be. */
const held = (source: string, ...rows: [what: string, published: number, got: number, allow: number][]) => { for (const [what, published, got, allow] of rows) { const off = (got / published - 1) * 100; say(`${source}: ${what}`, "published", published, "got", Number(got.toPrecision(6)), "off", off.toFixed(2) + "%"); expect.soft(Math.abs(off), `${source}, ${what}: ${got} where it says ${published}`).toBeLessThanOrEqual(allow); } };
let e: Engine; beforeAll(async () => { e = (await tools()).e; if (OUT) writeFileSync(OUT, ""); });
const fact = (m: Machine, id: string) => m.facts.find((f) => f.id === id)!.value as number, G0 = 9.80665, FT = 0.3048, IN = 0.0254, LB = 0.45359237, RE = 6378137, MU = 3.986004418e14;
/** The note that says how far to trust the sums, and the most it says they came out under and over, per cent. */
const sure = (f: Family) => { const says = make(f, f.ready[0].set).m.notes.find((n) => n.title.startsWith("How sure"))!.detail, [, under, over] = /between (\d+)% under and (\d+)% over/.exec(says)!; return { says, within: (by: number) => by > -Number(under) - 0.5 && by < Number(over) + 0.5 }; };
const wordsOf = (m: Machine) => [...m.notes.flatMap((n) => [n.title, n.detail]), ...m.steps.flatMap((s) => [s.title, s.text]), ...m.facts.map((f) => f.label), ...m.items.flatMap((i) => [i.name, i.note ?? ""]), m.only ?? ""];

// ---- model rocket: the sums ----
describe("model rocket sums", () => {
  test("motors give the push they are certified for", () => {
    // Each letter covers twice the push of the one before: B is over 2.5 and up to 5 newton seconds.
    const most: Record<string, number> = { B: 5, C: 10, D: 20, E: 40, F: 80, G: 160 }, off: Record<string, number> = { B4: 18.4, F50T: -10.6 };
    for (const m of MOTORS) {
      const n = 20000, h = burnt(m) / n; let sum = 0, was = 0; for (let i = 0; i < n; i++) { sum += ((thrustAt(m, i * h) + thrustAt(m, (i + 1) * h)) / 2) * h; const s = spent(m, (i + 1) * h); if (s < was - 1e-12) throw new Error(`${m.id} takes propellant back`); was = s; if (i % 500 === 0) expect(Math.abs(s - sum / m.ns), m.id).toBeLessThan(2e-3); }
      expect(sum / m.ns, m.id).toBeCloseTo(1, 3); expect(spent(m, 0)).toBe(0); expect(spent(m, 99)).toBe(1); expect(thrustAt(m, burnt(m) + 0.01)).toBe(0); expect(m.ns).toBeLessThanOrEqual(most[m.id[0]]); expect(m.ns).toBeGreaterThan(most[m.id[0]] / 2); expect(m.fuel).toBeLessThan(m.g);
      // The printed curve against the certified total, before it's stretched to match. Two of them disagree with themselves, by this much.
      let raw = 0, t = 0, f = 0; for (let k = 0; k < m.curve.length; k += 2) { raw += ((m.curve[k] - t) * (m.curve[k + 1] + f)) / 2; [t, f] = [m.curve[k], m.curve[k + 1]]; } const wide = (raw / m.ns - 1) * 100; say(m.id, "printed curve against certified total", wide.toFixed(1) + "%"); expect(Math.abs(wide - (off[m.id] ?? 0)), m.id).toBeLessThan(m.id in off ? 0.2 : 2.6);
    }
  });
  test("the balance of air on nose and fins follows Barrowman", () => {
    const b = barrowman({ d: 5.54, nose: 12.5, lift: 0.466, fins: { n: 3, cr: 10, ct: 0, s: 5.25, m: 9, t: 0.1, at: 27, lf: 6.5 } });
    held("Randall Culp's worked sheet for the MinieMagg, inches", ["pull of the fins", 5.491657106, b.fins, 1e-6], ["where the fins pull", 31.666666667, b.at, 1e-6], ["where it all pulls", 24.767881445, b.x, 1e-6]);
  });
  test("fins flutter where the newsletter says", () => {
    const at = (t: number) => flutter({ cr: 7.5 * IN, ct: 2.5 * IN, s: 3 * IN, m: 4.285 * IN, t: t * IN }, 600000 * 6894.757, 0.49, 1043.36 * FT) / FT;
    held("Apogee's Peak of Flight 615, feet a second", ["1/8 inch", 1425, at(0.125), 0.05], ["5/32 inch", 1991.7, at(0.15625), 0.05], ["3/16 inch", 2618.1, at(0.1875), 0.05]);
  });
  test("flying it on paper matches the closed form for a steady push", () => {
    // Fehskens and Malewicki: a steady push, a fixed weight and drag that grows with speed squared can be solved exactly.
    const F = 6, end = 1.8, kg = 0.12, d = 0.0416, cd = 0.6, m: Motor = { ...MOTORS[2], ns: F * end, fuel: 1e-9, curve: [1e-5, F, end - 1e-5, F, end, 0] }, hull = { d } as Hull, t = fly(hull, m, { kg, rail: 0, thick: true, drag: () => cd, dt: 0.0005 });
    const k = (0.5 * 1.225 * Math.PI * d ** 2 * cd) / 4, net = F - kg * 9.80665, v = Math.sqrt(net / k) * Math.tanh((end * Math.sqrt(net * k)) / kg), up = (kg / k) * Math.log(Math.cosh((end * Math.sqrt(net * k)) / kg)), on = (kg / (2 * k)) * Math.log(1 + (k * v * v) / (kg * 9.80665));
    held("Fehskens and Malewicki", ["top speed", v, t.top, 0.02], ["height", up + on, t.height, 0.02]);
  });
  test("known rockets go as high as they are said to", () => {
    /** A plain ogive rocket, sizes in mm. Fin sizes and weights are measured off pictures or assumed, so this is a fair test, not a sharp one. */
    const hull = (o: { d: number; len: number; nose: number; n: number; cr: number; ct: number; s: number; m: number; t: number; square?: boolean; bumps?: number }): Hull => { const R = o.d / 2, p = (R * R + o.nose ** 2) / (2 * R); let wet = 0, side = 0, was = 0; for (let i = 1; i <= 200; i++) { const r = Math.sqrt(p * p - (o.nose * (1 - i / 200)) ** 2) + R - p; wet += Math.PI * (r + was) * Math.hypot(r - was, o.nose / 200); side += ((r + was) * o.nose) / 200; was = r; } const tube = o.len - o.nose, k = 1e-3; return { d: o.d * k, len: o.len * k, nose: o.nose * k, lift: 0.466, fins: { n: o.n, cr: o.cr * k, ct: o.ct * k, s: o.s * k, m: o.m * k, t: o.t * k, at: (o.len - o.cr) * k }, wet: (wet + Math.PI * o.d * tube) * 1e-6, side: (side + o.d * tube) * 1e-6, mid: 0, mouth: 0.018, bumps: (o.bumps ?? 0) * 1e-6, rough: 60e-6, square: o.square }; };
    const M = Object.fromEntries(MOTORS.map((m) => [m.id, m]));
    // OpenRocket's own test rocket, flown with a height recorder. Its weight isn't given, so it's fitted to their B4-4 flight and tried on the C6-3.
    const note = sure(ROCKET), known = (what: string, published: number, got: number, off: number) => { const by = (got / published - 1) * 100; expect.soft(note.within(by), `${what}: ${by.toFixed(1)}%, but the note says ${note.says}`).toBe(true); say(what, "published", published.toFixed(1), "got", got.toFixed(1), by.toFixed(1) + "%"); expect.soft(Math.abs(by - off), `${what}: ${by.toFixed(2)}% off, where the notes were written for ${off}%`).toBeLessThan(0.3); };
    for (const [name, f, theirs, flight] of [["small", { n: 3, cr: 50, ct: 30, s: 35, m: 20, t: 3 }, -3.8, 2.5], ["middling", { n: 3, cr: 60, ct: 40, s: 50, m: 25, t: 3 }, -7.8, -1.7], ["large", { n: 4, cr: 70, ct: 45, s: 55, m: 25, t: 3 }, -13.3, -7.6]] as [string, { n: number; cr: number; ct: number; s: number; m: number; t: number }, number, number][]) { const h = hull({ d: 29, len: 560, nose: 100, square: true, ...f }), go = (kg: number, id: string, delay: number, ns: number) => fly(h, { ...M[id], ns }, { kg: kg + M[id].g / 1000, rail: 1, delay, chute: { d: 0.46, cd: 0.8 }, dt: 0.02 }).height; let lo = 0.02, hi = 0.4; for (let i = 0; i < 16; i++) { const k = (lo + hi) / 2; if (go(k, "B4", 4, 4.3) > 74.4) lo = k; else hi = k; } const up = go(lo, "C6", 3, 7.5); known(`OpenRocket's test rocket, ${name} fins, on a C6-3, against their simulator`, 161.4, up, theirs); known("the same against the flight", 151.5, up, flight); }
    const bertha = hull({ d: 41.6, len: 610, nose: 100, n: 4, cr: 76, ct: 57, s: 57, m: 38, t: 2.4, bumps: 30 }), alpha = hull({ d: 24.8, len: 311, nose: 70, n: 3, cr: 50, ct: 32, s: 42, m: 32, t: 2, bumps: 20 }), C6 = M.C6, big = (kg: number) => fly(bertha, C6, { kg: kg + C6.g / 1000, rail: 0.75, delay: 5, chute: { d: 0.46, cd: 0.8 } }).height;
    known("Estes Big Bertha on a C6-5, 500 ft, at the kit's weight", 500 * FT, big(0.0709), 15.1); known("the same, finished and painted, 85 g", 500 * FT, big(0.085), 2.8); known("Estes Alpha III on a C6-7, 1,150 ft", 1150 * FT, fly(alpha, C6, { kg: 0.034 + C6.g / 1000, rail: 0.75, delay: 7, chute: { d: 0.3, cd: 0.8 } }).height, 3.9);
  }, 30000);
});

// ---- model rocket: the machine ----
describe("model rockets", () => {
  /** Every tube, fin count, look and load at eight heights: the sums alone, so none is left out. */
  test.each([25, 34, 42, 66] as const)("no %s mm rocket has fins that shake, a thin margin or a slow start", (tube) => {
    const least = { flutter: 99, margin: 99, rail: 99 }; let n = 0;
    for (const fins of [3, 4]) for (const style of ["classic", "dart", "retro"] as const) for (const height of [50, 80, 120, 150, 200, 300, 420, 600]) for (const carry of ["nothing", "recorder", "camera"]) {
      const r = choose({ height, carry, tube, fins, style }), f = fly(r.hull, r.motor, { kg: r.kg, rail: r.rail, wind: 3, dt: 0.01 }), shake = flutter(r.fins, SHEAR[r.mat as "ply"]) / f.top, who = `${height} m, ${carry}, ${tube} mm, ${fins} fins, ${style}`; n++;
      least.flutter = Math.min(least.flutter, shake); least.margin = Math.min(least.margin, r.margin); least.rail = Math.min(least.rail, f.off); expect.soft(shake, `${who}: fins shake`).toBeGreaterThan(1.45); expect.soft(r.margin, `${who}: margin`).toBeGreaterThan(1.48); expect.soft(f.off, `${who}: off the rail`).toBeGreaterThan(13.4);
    }
    say(n, `sets of sums, ${tube} mm, least:`, Object.entries(least).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(", "));
  }, 60000);
  // The fins are sized from weights worked out on paper. The nose's own note once asked for a thinner print than it's drawn as, so the finished one came out a quarter lighter and every rocket less steady than its sums said.
  test.each([["25", "recorder", "classic"], ["42", "nothing", "classic"], ["66", "camera", "dart"]])("a %s mm rocket with %s, %s, weighs what its sums say", (tube, carry, style) => {
    const set = { height: 200, tube, carry, fins: "3", style }, b = make(ROCKET, set), r = choose({ ...set, tube: Number(tube) as 25, fins: 3, style: style as "classic" });
    // The nose's wall is drawn at its real thickness, so it weighs its whole volume in PLA, 1.24 g a cubic centimetre.
    b.m.items.forEach((x, i) => { if (/^(nose|tip)$/.test(x.type)) expect(b.bulk[i].kg / (b.bulk[i].volume * 1.24e-6), `${x.type}, against solid plastic`).toBeCloseTo(1, 3); });
    expect(b.kg / r.kg, "whole rocket, built against on paper").toBeGreaterThan(0.98); expect(b.kg / r.kg).toBeLessThan(1.02); expect(Math.abs(b.com[2] * 1000 - r.cg) / r.D, "balance point, tube widths out").toBeLessThan(0.1);
  });
  test.each(["25", "34", "42", "66"])("every choice of a %s mm rocket is steady and lands softly", (tube) => {
    let n = 0; const seen = { margin: [9, 0], rail: [99, 0], land: [99, 0], flutter: [99, 0] }, keep = (k: keyof typeof seen, v: number) => { seen[k] = [Math.min(seen[k][0], v), Math.max(seen[k][1], v)]; };
    for (const fins of ["3", "4"]) for (const style of ["classic", "dart", "retro"]) for (const height of [80, 200, 420]) {
      const carry = ["nothing", "recorder", "camera"][(n + Math.floor(n / 3)) % 3], b = make(ROCKET, { height, carry, tube, fins, style }), m = b.m, who = `${height} m, ${carry}, ${tube} mm, ${fins} fins, ${style}`, f = (id: string) => fact(m, id); n++;
      keep("margin", f("margin")); keep("rail", f("rail")); keep("land", f("land")); keep("flutter", f("flutter") / f("top")); expect(m.facts.every((x) => typeof x.value !== "number" || Number.isFinite(x.value)), who).toBe(true);
      expect(f("margin"), who).toBeGreaterThan(1.4); expect(f("rail"), who).toBeGreaterThan(13.4); expect(f("land"), who).toBeLessThan(5.2); expect(f("flutter") / f("top"), who).toBeGreaterThan(1.25); expect(m.notes.filter((x) => x.level === "stop"), who).toEqual([]);
      // If it can't go as high as asked, or can't be held down, a note has to say so.
      const missed = f("height") < height * 0.93 || f("height") > height * 1.08; expect(m.notes.some((x) => x.title.startsWith("About ")), who).toBe(missed); expect(m.notes.some((x) => /certified, single use, from a model shop/.test(x.detail)), who).toBe(true); expect(m.notes.some((x) => /Safety Code/.test(x.detail)), who).toBe(true); expect(m.steps.length).toBeGreaterThan(9);
    }
    say(n, `model rockets, ${tube} mm:`, Object.entries(seen).map(([k, [a, b]]) => `${k} ${a.toFixed(2)} to ${b.toFixed(2)}`).join(", "));
  }, 60000);
  test("sums by hand, on paper and in the simulator agree on the height", () => {
    for (const r of ROCKET.ready) {
      const b = make(ROCKET, r.set), place = PLACES.launch(); place.wind = undefined; place.gust = 0; const s = new Sim(e, b, place), brain = s.brain as unknown as { mode: string; best: number; log: { t: number; h: number; v: number }[] }, plan = paper(r.set); s.run([{ do: "launch" }]); while (s.w.t < 40 && !s.broke && brain.mode !== "chute") s.go(0.02);
      // By hand: straight up, one small step after another, with nothing shared but the motor's curve and the drag number.
      const { hull, motor } = plan, kg = b.kg, front = (Math.PI * hull.d ** 2) / 4, rho = (h: number) => 1.225 * Math.exp(-h / 10400); let h = 0, v = 0, t = 0; const dt = 2e-4; while (t < burnt(motor) || v > 0) { const F = thrustAt(motor, t), m = kg - (motor.fuel / 1000) * spent(motor, t), a = (F - 0.5 * rho(h) * v * Math.abs(v) * front * dragOf(hull, Math.abs(v), F > 0, h)) / m - 9.80665; v = h <= 0 && a < 0 ? 0 : v + a * dt; h += v * dt; t += dt; }
      const still = fly(hull, motor, { kg, rail: plan.rail }).height; say(r.name, "by hand", h.toFixed(1), "on paper, still air", still.toFixed(1), "in the simulator", brain.best.toFixed(1), "shown, with a breeze", fact(b.m, "height").toFixed(1)); expect(Math.abs(still / h - 1), r.name).toBeLessThan(0.005); expect(Math.abs(brain.best / h - 1), r.name).toBeLessThan(0.02); s.free();
    }
  }, 60000);
  test.each(ROCKET.ready.map((r) => [r.name, r] as const))("%s flies, opens its parachute near the top and comes down softly", (_, r) => {
    const b = make(ROCKET, r.set), burn = burnt(paper(r.set).motor), s = new Sim(e, b), brain = s.brain as unknown as { mode: string; best: number; log: { t: number; h: number; v: number; far: number; tilt: number }[] }, f = (id: string) => fact(b.m, id); s.run([{ do: "launch" }]); let opened = 0; while (s.w.t < 150 && !s.broke && brain.mode !== "down") { s.go(0.05); if (!opened && brain.mode === "chute") opened = s.w.t; }
    const log = brain.log, top = log.reduce((a, x) => (x.h > a.h ? x : a)), low = log.filter((x) => x.h < 15 && x.t > top.t + 3 && x.h > 2), sink = (low[0].h - low.at(-1)!.h) / (low.at(-1)!.t - low[0].t), out = log.find((x) => x.t >= burn + f("delay"))!, off = log.find((x) => x.h >= 0.9)!;
    say(r.name, "highest", brain.best.toFixed(1), "shown", f("height").toFixed(1), "opens at", out.v.toFixed(1), "m/s,", (out.t - top.t).toFixed(1), "s from the top, sinks at", sink.toFixed(2), "shown", f("land").toFixed(2), "lands", log.at(-1)!.far.toFixed(0), "m off, shown", f("drift").toFixed(0));
    expect(s.broke, r.name).toBeFalsy(); expect(brain.mode, r.name).toBe("down"); expect(Math.abs(brain.best / f("height") - 1), r.name).toBeLessThan(0.05); expect(out.v, r.name).toBeLessThan(15); expect(Math.abs(out.t - top.t), r.name).toBeLessThan(1.6); expect(Math.abs(sink / f("land") - 1), r.name).toBeLessThan(0.12); expect(log.at(-1)!.far, r.name).toBeLessThan(f("field")); expect(off.v, r.name).toBeGreaterThan(12); s.free();
  }, 90000);
  test("the fins hold, and the rail in the sums is the rail on the field", () => {
    for (const r of ROCKET.ready) { const b = make(ROCKET, r.set), [f] = strength(e, b); say(r.name, f.name, f.value.toFixed(3), f.unit, "of", f.limit.toFixed(3), f.says); expect(f.ok, `${r.name}: ${f.says}`).toBe(true); }
    const hit = PLACES.launch().things.find((t) => t.id === "stand")!.hits[0] as unknown as { box: number[]; at: number[] }; expect((hit.at[2] + hit.box[2] / 2) / 1000).toBeCloseTo(RAIL.top, 6); expect(hit.box[2] / 1000).toBeCloseTo(RAIL.len, 6); expect(hit.box[0] / 2000).toBeCloseTo(RAIL.half, 6);
  }, 60000);
  test("nothing is drawn inside anything else, everything goes together, and every printed part prints", () => {
    let n = 0; for (const tube of ["25", "34", "42", "66"]) for (const carry of ["nothing", "recorder", "camera"]) for (const height of [80, 300]) { const style = ["classic", "dart", "retro"][n++ % 3], b = make(ROCKET, { height, carry, tube, fins: "3", style }), who = `${height} m, ${carry}, ${tube} mm, ${style}`; expect([...fits(b), ...study(e, b, "making").findings].filter((x) => !x.ok).map((x) => `${x.name}: ${x.says}`), who).toEqual([]); expect(b.m.drives, who).toEqual([]); }
    say(n, "rockets put through the fit and printing checks");
  }, 60000);
  test("the height recorder is wired up and logs a flight", () => {
    const m = make(ROCKET, ROCKET.ready[1].set).m, nets = new Map<string, string[]>(); for (const c of m.comps) for (const p of c.pins) if (p.net) nets.set(p.net, [...(nets.get(p.net) ?? []), c.ref]); expect([...nets].filter(([, on]) => on.length < 2), "wires that go nowhere").toEqual([]);
    // Its own program, run against a stand-in board: a flight to 300 m under a pressure that follows the standard atmosphere.
    const dir = mkdtempSync(join(tmpdir(), "recorder-")); try {
      writeFileSync(join(dir, "code.py"), m.code["code.py"]); writeFileSync(join(dir, "run.py"), STAND_IN); const said = JSON.parse(execFileSync("python3", ["-I", join(dir, "run.py"), dir], { encoding: "utf8", timeout: 30000 })) as { rows: [number, number][]; blinks: string }; const top = Math.max(...said.rows.map((r) => r[1])), last = said.rows.at(-1)!; say("recorder: logged", said.rows.length, "rows, highest", top, "blinked", said.blinks, "last row", last.join());
      expect(Math.abs(top - 300)).toBeLessThan(2); expect(Number(said.blinks)).toBe(Math.round(top)); expect(said.rows[0][0]).toBe(0); expect(said.rows[0][1]).toBeLessThan(5); expect(Math.abs(last[1])).toBeLessThan(3); expect(said.rows.every((r, i) => !i || r[0] > said.rows[i - 1][0])).toBe(true);
    } finally { rmSync(dir, { recursive: true }); }
  }, 40000);
});
/** The same choice the machine was built from: its shape in the air, its motor and how much rail guides it. */
const paper = (s: Record<string, unknown>) => choose({ height: Number(s.height), carry: String(s.carry), tube: Number(s.tube) as 42, fins: Number(s.fins), style: String(s.style) as "classic" });
const STAND_IN = `import builtins, io, json, os, sys, time, types
t = [0.0]; blinks = []; run = []; files = {}
time.monotonic = lambda: t[0]
def height(s):
    s -= 4
    if s < 0: return 0.0
    if s < 7: return 300 * (1 - (1 - s / 7) ** 2)
    return max(0.0, 300 - (s - 7) * 5)
class Done(Exception): pass
class Led:
    value_ = False
    def __init__(self, pin): pass
    def switch_to_output(self): pass
    @property
    def value(self): return self.value_
    @value.setter
    def value(self, v):
        if files and v and not self.value_: run.append(1)
        self.value_ = bool(v)
def sleep(s):
    t[0] += s
    if files and s >= 1:
        if run: blinks.append("0" if len(run) == 10 else str(len(run))); run.clear()
        if s >= 3: raise Done()
time.sleep = sleep
class Bmp:
    def __init__(self, bus): pass
    @property
    def pressure(self): t[0] += 0.002; return 1013.25 * (1 - height(t[0]) / 44330.77) ** 5.25588
sys.modules["board"] = types.SimpleNamespace(LED=1, I2C=lambda: None); sys.modules["digitalio"] = types.SimpleNamespace(DigitalInOut=Led); sys.modules["adafruit_bmp3xx"] = types.SimpleNamespace(BMP3XX_I2C=Bmp)
os.listdir = lambda p: ["flight1.csv"]
class File(io.StringIO):
    def __init__(self, name): super().__init__(); self.name_ = name
    def close(self): files[self.name_] = self.getvalue(); super().close()
real = builtins.open; code = real(sys.argv[1] + "/code.py").read(); builtins.open = lambda n, mode="r": File(n)
try: exec(compile(code, "code.py", "exec"), {"__name__": "__main__"})
except Done: pass
assert list(files) == ["/flight2.csv"], files.keys()
lines = files["/flight2.csv"].split("\\n"); assert lines[0] == "seconds,metres"
print(json.dumps({"rows": [[float(x) for x in l.split(",")] for l in lines[1:] if l], "blinks": "".join(blinks)}))
`;

// ---- space rocket: the sums ----
/** Real rockets, from what their makers and owners publish. Electron's stage weights are the ones its followers worked out. */
const F9: Vehicle = { d: 5.2, g: 5, fairing: 1700, load: 20000, stages: [{ dry: 22200, prop: 410900, sea: 7607e3, vac: 8227e3, isp: 311, least: 0.4 }, { dry: 4000, prop: 107500, vac: 934e3, isp: 348, least: 0.39 }] };
const ELECTRON: Vehicle = { d: 1.2, g: 7, fairing: 44, load: 300, stages: [{ dry: 950, prop: 9250, sea: 190e3, vac: 234e3, isp: 311, least: 0.6 }, { dry: 250, prop: 2050, vac: 25.8e3, isp: 343, least: 0.6 }] };
const ATLAS: Vehicle = { d: 4.2, g: 5, fairing: 2127, load: 9800, stages: [{ dry: 21054, prop: 284089, sea: 3827e3, vac: 4152e3, isp: 337.8, least: 0.47 }, { dry: 2316, prop: 20830, vac: 99.2e3, isp: 450.5, least: 1 }] };
/** Apollo 11 as weighed on the pad (NASA SP-4029), with the engines' published figures. */
const APOLLO: Vehicle = { d: 10.1, g: 4, press: 60000, fairing: 8910 * LB, load: (109646 - 8910) * LB, stages: [{ dry: (287531 + 5442 + 11477) * LB, prop: (3305786 + 1424889) * LB, sea: 5 * 6770e3, vac: 5 * 7770e3, isp: 304, least: 0.8 }, { dry: (79714 + 1260 + 8076) * LB, prop: (819050 + 158116) * LB, vac: 5 * 1033.1e3, isp: 421, least: 0.8 }, { dry: (24852 + 1656 + 4275) * LB, prop: (192497 + 43608) * LB, vac: 1033.1e3, isp: 421, least: 0.8 }] };
const kept = (R: Vehicle): Vehicle => ({ ...R, stages: R.stages.map((s) => ({ ...s, dry: s.dry + s.prop * KEEP, prop: s.prop * (1 - KEEP) })) }), flown = (R: Vehicle, goal: Goal) => { const b = best(R, goal)!, rows: Row[] = []; return { c: climb(R, goal, b.kick, b.law, rows)!, rows }; };
describe("space rocket sums", () => {
  test("the air thins like the standard atmosphere", () => {
    // U.S. Standard Atmosphere, 1976: kilometres, pascals, kilograms a cubic metre.
    for (const [z, p, rho] of [[0, 101325, 1.225], [5, 54048, 0.73643], [10, 26500, 0.41351], [20, 5529.3, 0.08891], [30, 1197, 0.01841], [40, 287.14, 3.9957e-3], [50, 79.779, 1.0269e-3], [60, 21.958, 3.0968e-4], [70, 5.2209, 8.2829e-5], [80, 1.0524, 1.8458e-5]]) held("Standard atmosphere", [`pressure at ${z} km`, p, airUp(z * 1000).p, 0.2], [`thickness at ${z} km`, rho, airUp(z * 1000).rho, 0.2]);
    held("Standard atmosphere", ["speed of sound at the ground", 340.294, airUp(0).a, 0.01], ["at 11 km", 295.07, airUp(11019).a, 0.01], ["thickness at 100 km, where it hardly matters", 5.604e-7, airUp(100000).rho, 6]);
  });
  test("what the climb costs is what the rocket equation says is missing", () => {
    // The equation gives the speed the propellant was worth. Take off the speed it ended up with, and what's left must be what the climb added up along the way.
    for (const [name, R, goal] of [["Falcon 9", F9, orbitFrom(28.5, 28.5, 200)], ["Electron", ELECTRON, orbitFrom(39.26, 39.3, 200)]] as [string, Vehicle, Goal][]) {
      const { c, rows } = flown(R, goal), at = rows.findIndex((r) => r.now === "orbit"), arrived = rows[at], last = R.stages.length; let worth = 0; R.stages.forEach((s, i) => { const mine = rows.slice(0, at + 1).filter((r) => r.stage === i + 1 && r.now === "up"), drop = i === last - 1 && mine.some((r) => r.height < 110000) && mine.some((r) => r.height > 110000) ? R.fairing : 0, before = mine[0].mass, after = i < last - 1 ? before - s.prop : arrived.mass; if (!drop) worth += G0 * s.isp * Math.log(before / after); else { const cut = mine.findIndex((r) => r.height >= 110000); worth += G0 * s.isp * (Math.log(before / (mine[cut].mass + drop)) + Math.log(mine[cut].mass / after)); } });
      const spin = 7.2921159e-5 * RE * Math.cos((goal.tilt * Math.PI) / 180), cost = Object.values(c.lost).reduce((a, x) => a + x, 0); say(name, "propellant worth", worth.toFixed(0), "ends at", goal.v.toFixed(0), "starts at", spin.toFixed(0), "costs added up", cost.toFixed(0)); expect(Math.abs(worth - (goal.v - spin) - cost), name).toBeLessThan(25);
    }
  }, 30000);
  test("orbits come out at the right height and stay there", () => {
    const goal = orbitFrom(28.5, 51.6, 200, 420, "round"), { c, rows } = flown({ ...F9, load: 14000 }, goal), again = c.events.find((x) => x.name === "again")!, end = rows.at(-1)!, energy = (r: Row) => r.orbital ** 2 / 2 - MU / (RE + r.height), coast = rows.filter((r) => r.now === "orbit" && r.push === 0 && r.t < again.t);
    held("Falling round the Earth", ["height at the far side, km", 420, again.h / 1000, 0.1], ["speed once round, m/s", Math.sqrt(MU / (RE + 420e3)), end.orbital, 0.05]); expect(Math.max(...coast.map(energy)) - Math.min(...coast.map(energy))).toBeLessThan(1000); expect(Math.abs(end.height - 420e3)).toBeLessThan(500);
    const far = orbitFrom(28.5, 28.5, 185, 35786, "away"), out = flown({ ...F9, load: 8000 }, far).rows.at(-1)!, a = -MU / (2 * energy(out)); held("On the way out", ["far end of the path, km", 35786, (2 * a - (RE + 185e3) - RE) / 1000, 1]);
  }, 30000);
  // How far off each real rocket comes out, per cent. The notes on the screen quote these, so they may not wander.
  test.each([["Falcon 9 to low orbit", F9, orbitFrom(28.5, 28.5, 200), 22800, 3.5], ["Falcon 9 towards 36,000 km", F9, orbitFrom(28.5, 28.5, 185, 35786, "away"), 8300, 6], ["Electron to low orbit", ELECTRON, orbitFrom(39.26, 39.3, 200), 300, -9.7], ["Electron over the poles", ELECTRON, orbitFrom(39.26, 97.4, 200, 500, "round"), 200, -13.7], ["Atlas V 401 to low orbit", ATLAS, orbitFrom(28.5, 28.5, 185), 9797, 3.1], ["Atlas V 401 towards 36,000 km", ATLAS, orbitFrom(28.5, 28.5, 185, 35786, "away"), 4750, 3.9], ["Saturn V to the Moon, Apollo 11", APOLLO, orbitFrom(28.6, 32.521, 185, 378022, "away"), 45693, 8.1]] as [string, Vehicle, Goal, number, number][])("%s carries what it really carries", (name, R, goal, real, off) => {
    const kg = carries(R, goal), by = (kg / real - 1) * 100; say(name, "published", real, "got", kg.toFixed(0), by.toFixed(1) + "%"); expect(Math.abs(by - off), name).toBeLessThan(0.3);
    const note = sure(LAUNCHER), quoted = { "Falcon 9 to low orbit": `${(kg / 1000).toFixed(1)} tonnes`, "Electron to low orbit": `${kg.toFixed(0)} kg`, "Saturn V to the Moon, Apollo 11": `${(kg / 1000).toFixed(1)} tonnes` }[name]; expect(note.within(by), `${name}: ${by.toFixed(1)}%, but the note says ${note.says}`).toBe(true); if (quoted) expect(note.says, name).toContain(quoted);
  }, 30000);
  test("Apollo 11's climb passes each mark when it did", () => {
    const { c } = flown(kept(APOLLO), orbitFrom(28.6, 32.521, 185, 378022, "away")), drop = c.events.find((x) => x.name === "drop")!;
    // It flew a gentler path than the best one, and its second stage ran weaker near the end, so it took longer to reach orbit.
    held("NASA SP-4029, Apollo 11", ["passes the speed of sound, s", 66.3, c.sound!.t, 5], ["height then, m", 7844, c.sound!.h, 5], ["air presses hardest, s", 83, c.press.t, 5], ["how hard, kPa", 35.2, c.press.q / 1000, 13], ["height then, m", 13567, c.press.h, 20], ["first stage away, s", 162.3, drop.t, 2], ["speed then, m/s", 2402.7, drop.v, 3], ["in orbit, s", 709.33, c.t, 10]);
  }, 30000);
});

// ---- space rocket: the machine ----
describe("space rockets", () => {
  const all = [50, 300, 1000, 4000, 12000, 30000].flatMap((payload, i) => ["low", "station", "poles", "far", "moon"].map((orbit, j) => ({ payload, orbit, stages: ["best", "two", "three"][(i + j) % 3], fuel: ["kerosene", "hydrogen"][(i * 2 + j) % 2] })));
  test("whatever is asked for, the weights add up and it arrives with some left", () => {
    let slow = 0; for (const ask of [...all, ...LAUNCHER.ready.map((r) => r.set)]) {
      const set = settle(LAUNCHER, ask), t0 = performance.now(), m = LAUNCHER.build(set, { color: "#fff", accent: "#f00", label: "T" }, e), rows = flightOf(m), who = JSON.stringify(set); slow = Math.max(slow, performance.now() - t0);
      const kg = m.items.reduce((a, i) => a + (i.kg ?? 0), 0), end = rows.at(-1)!, high = { low: 200, station: 420, poles: 500 }[set.orbit as "low"], L = designed({ load: Number(set.payload), orbit: set.orbit as "low", stages: ({ best: "best", two: "2", three: "3" } as const)[set.stages as "best"], fuel: set.fuel as "kerosene" });
      expect(Math.abs(kg / rows[0].mass - 1), who).toBeLessThan(1e-6); expect(fact(m, "mass") * 1000, who).toBeCloseTo(rows[0].mass, 0); expect(rows.every((r, i) => Object.values(r).every((v) => typeof v === "string" || Number.isFinite(v)) && (!i || (r.t >= rows[i - 1].t && r.mass <= rows[i - 1].mass + 1e-6 && r.stage >= rows[i - 1].stage))), who).toBe(true); expect(new Set(rows.map((r) => r.stage)).size, who).toBe(fact(m, "stages")); expect(Number(set.payload), who).toBeLessThan(end.mass);
      // The hundredth kept back in every tank is still there at the end, and nobody was given a different rocket from the one they asked for.
      expect(L, who).not.toBeNull(); expect(L!.climb.left, who).toBeGreaterThan(-0.002 * Number(set.payload) - 1); if (high) expect(Math.abs(end.height / 1000 - high), who).toBeLessThan(0.5); expect(fact(m, "push"), who).toBeGreaterThan(1.15); expect(fact(m, "press"), who).toBeLessThan(40); expect(m.only, who).toBeTruthy(); expect(m.notes.some((n) => n.level === "stop" && n.title === "Simulator only"), who).toBe(true); expect(m.steps, who).toEqual([]); expect(m.tests, who).toEqual([]); expect(m.notes.some((n) => n.title === "A rough ride"), who).toBe(fact(m, "g") > 9);
    }
    say(all.length + 3, "space rockets, slowest", slow.toFixed(0), "ms"); expect(slow).toBeLessThan(4000);
  }, 60000);
  test("a choice that can't work isn't offered", () => {
    expect(settle(LAUNCHER, { payload: 100, orbit: "moon", stages: "two", fuel: "kerosene" }).stages).toBe("best"); expect(settle(LAUNCHER, { payload: 2000, orbit: "moon", stages: "two", fuel: "kerosene" }).stages).toBe("two"); expect(FAMILIES.launcher).toBe(LAUNCHER); expect(FAMILIES.rocket).toBe(ROCKET);
  });
  test("on screen the stages come apart in order and the payload ends up on its own", () => {
    for (const r of LAUNCHER.ready) {
      const b = make(LAUNCHER, r.set), s = new Sim(e, b), rows = flightOf(b.m), brain = s.brain as unknown as { mode: string; now: Row; joined: string[]; rows: Row[] }, n = fact(b.m, "stages"), order: string[] = []; let was = "", still = 0, far = 0; s.run(b.m.play.self);
      while (s.w.t < 200 && !s.broke && still < 200) { s.go(0.05); const on = brain.joined.join(); if (on !== was) order.push((was = on)); if (brain.mode === "there") still++; b.m.links.forEach((_, i) => { if (!s.w.place(i).every(Number.isFinite)) throw new Error("a part has no place"); });
        // The numbers on the screen are the worked-out ones, whatever size the picture is.
        const i = rows.findIndex((x) => x.t > brain.now.t); if (i > 0) { const [a, c] = [rows[i - 1], rows[i]]; expect(brain.now.height).toBeGreaterThanOrEqual(Math.min(a.height, c.height) - 1e-6); expect(brain.now.height).toBeLessThanOrEqual(Math.max(a.height, c.height) + 1e-6); }
        // While joined, a stage sits exactly under the next one.
        if (brain.joined.includes("s2") && brain.joined.includes("s1")) { const p = s.w.place(s.link("s1")), q = s.w.place(s.link("s2")), gap = b.m.links[s.link("s2")].at[2] / 1000; far = Math.max(far, Math.abs(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) - gap)); } }
      say(r.name, "on screen for", s.w.t.toFixed(0), "s:", order.join(" | "), "joint opens by at most", far.toExponential(1), "m"); const want = n === 3 ? ["s1,s2,s3,cover", "s2,s3,cover", "s2,s3", "s3", ""] : ["s1,s2,cover", "s2,cover", "s2", ""]; expect(order, r.name).toEqual(want); expect(s.broke, r.name).toBeFalsy(); expect(brain.mode).toBe("there"); expect(far).toBeLessThan(1e-3); expect(s.w.t).toBeLessThan(180); s.free();
    }
  }, 60000);
  test("the flight can be plotted, and saved as a table", () => {
    const m = make(LAUNCHER, LAUNCHER.ready[1].set).m, rows = flightOf(m), [head, ...lines] = m.code["flight.csv"].trim().split("\n"), last = lines.at(-1)!.split(",").map(Number); expect(head).toBe("seconds,height_m,speed_m_s,mass_kg,stage,push_n,air_pressure_pa,distance_m"); expect(lines.length).toBeGreaterThan(100); expect(last[1]).toBeCloseTo(rows.at(-1)!.height, -1); expect(last[4]).toBe(2); for (const k of ["t", "height", "speed", "mass", "stage"] as const) expect(typeof rows[0][k]).toBe("number");
  });
});

// ---- the words ----
test("the words are plain, British and safe", () => {
  const said = [...ROCKET.ready.map((r) => make(ROCKET, r.set).m), ...LAUNCHER.ready.map((r) => make(LAUNCHER, r.set).m)].flatMap(wordsOf).concat([ROCKET, LAUNCHER].flatMap((f) => [f.name, f.what, f.only ?? "", ...f.ready.flatMap((r) => [r.ask, r.name, r.blurb]), ...f.slots.flatMap((s) => [s.name, s.says ?? "", ...("pick" in s ? Object.values(s.pick!) : [])])]));
  for (const t of said) { expect(t).not.toMatch(/!|[\u{1F300}-\u{1FAFF}]|undefined|NaN|\[object/u); expect(t).not.toMatch(/\b(color|center|meter|meters|liter|fiber|aluminum|gray)\b/i); expect(t).not.toMatch(/\b(leverage|seamless|robust|cutting-edge|stunning|unlock)\b/i); }
  // Nothing here may explain how to make a motor, its filling or its starter.
  for (const t of said) expect(t).not.toMatch(/potassium|nitrate|perchlorate|sugar|black powder|sorbitol|grain geometry|nichrome|mix (the|your)|homemade|home-made/i); expect(readFileSync(new URL("../src/bench/machine/families/rocket.ts", import.meta.url), "utf8")).not.toMatch(/perchlorate|nitrate|sorbitol/i);
});
